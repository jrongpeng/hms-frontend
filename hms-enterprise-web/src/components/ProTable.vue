<template>
  <div class="pro-table">
    <!-- V4：所有筛选统一由列头双击下拉完成，页面不再提供独立搜索框 -->
    <!-- V2.0 列头筛选：已生效条件以标签展示，可单个清除 -->
    <div v-if="activeFilters.length" class="active-filters">
      <span class="af-label">列头筛选</span>
      <el-tag v-for="f in activeFilters" :key="f.prop" closable size="small" @close="clearFilter(f.prop)">
        {{ f.label }}：{{ f.value }}
      </el-tag>
      <el-button link type="primary" size="small" @click="clearAllFilters">全部清空</el-button>
    </div>

    <div class="toolbar">
      <slot name="toolbar" />
      <div class="toolbar-right">
        <el-dropdown trigger="click">
          <el-button :icon="Setting">列设置</el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-for="c in columns" :key="c.prop">
                <el-checkbox v-model="visibleCols[c.prop]" @change="persistCols">{{ c.label }}</el-checkbox>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button :icon="Download" @click="$emit('export')">导出</el-button>
      </div>
    </div>

    <el-table :data="rows" v-loading="loading" border stripe row-key="id" @selection-change="onSelection">
      <el-table-column v-if="selectable" type="selection" width="46" />
      <template v-for="c in columns" :key="c.prop">
        <el-table-column v-if="visibleCols[c.prop]" :prop="c.prop" :label="c.label"
          :width="c.width" :min-width="c.minWidth || 110">
          <!-- V2.0：双击列头弹出筛选框；排序按钮与筛选入口分离，互不干扰 -->
          <template #header>
            <div class="th-wrap" :class="{ 'th-disabled': isFilterDisabled(c.prop) }"
              @dblclick.stop="onHeaderDblClick(c, $event)">
              <span class="th-text">{{ c.label }}</span>
              <span v-if="c.sortable" class="th-sort" :class="{ 'th-sort-on': query.orderBy === c.prop }" @click.stop="toggleSort(c)" title="点击切换排序">
                <el-icon><Sort /></el-icon>
              </span>
              <el-icon v-if="columnFilters[c.prop]" class="th-filtered" title="该列已筛选"><Filter /></el-icon>
            </div>
          </template>
          <template #default="scope">
            <slot :name="`col-${c.prop}`" :row="scope.row" :value="scope.row[c.prop]">
              <span :class="{ abnormal: c.abnormal && scope.row[c.prop] }">{{ display(scope.row, c) }}</span>
            </slot>
          </template>
        </el-table-column>
      </template>
      <el-table-column v-if="actions" label="操作" fixed="right" :width="actionWidth">
        <template #default="scope"><slot name="actions" :row="scope.row" /></template>
      </el-table-column>
      <template #empty><div class="empty-tip">暂无数据</div></template>
    </el-table>

    <!-- 列头双击弹出的下拉筛选框，右侧带清空 × -->
    <div v-if="filterPanel.show" class="column-filter" :style="{ left: filterPanel.x + 'px', top: filterPanel.y + 'px' }">
      <div class="cf-head">
        <span>筛选：{{ filterPanel.label }}</span>
        <button class="cf-clear" title="清空该列筛选" @click="clearFilter(filterPanel.prop)">× 清空</button>
      </div>
      <el-input v-model="filterPanel.value" size="small" clearable placeholder="输入关键字后回车" @keyup.enter="applyFilter" />
      <div class="cf-tip">支持模糊匹配；操作列、序号列及后台禁用列不响应双击</div>
      <div class="cf-foot">
        <el-button size="small" @click="filterPanel.show = false">取消</el-button>
        <el-button size="small" type="primary" @click="applyFilter">筛选</el-button>
      </div>
    </div>

    <div class="pager">
      <el-pagination background layout="total,sizes,prev,pager,next,jumper" :total="total"
        v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10,20,50,100]"
        @size-change="load" @current-change="load" />
    </div>
  </div>
</template>
<script setup>
import { computed, reactive, ref, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { Setting, Download, Filter, Sort } from '@element-plus/icons-vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'

const props = defineProps({
  columns: { type: Array, required: true },
  fetch: { type: Function, required: true },
  selectable: Boolean,
  actions: Boolean,
  actionWidth: { type: Number, default: 180 },
  storageKey: { type: String, default: 'pro-table-cols' },
  pageCode: { type: String, default: '' }
})
const emit = defineEmits(['selection-change', 'sort-change', 'export'])
const route = useRoute()
const pageKey = computed(() => props.pageCode || route.path.replace(/[^\w-]/g, '-') || 'page')

const query = reactive({ pageNum: 1, pageSize: 10 })
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const selected = ref([])
const visibleCols = reactive({})
props.columns.forEach((c) => { visibleCols[c.prop] = true })

/** V2.0 列头筛选状态 */
const columnFilters = reactive({})
const disabledColumns = ref(['selection', 'index', 'actions', 'operation'])
const remember = ref(true)
const filterPanel = reactive({ show: false, prop: '', label: '', value: '', x: 300, y: 200, openedAt: 0 })

const isFilterDisabled = (prop) => !prop || disabledColumns.value.includes(prop)
const activeFilters = computed(() => Object.keys(columnFilters)
  .filter((k) => columnFilters[k] !== '' && columnFilters[k] != null)
  .map((k) => ({ prop: k, label: props.columns.find((c) => c.prop === k)?.label || k, value: columnFilters[k] })))

function onHeaderDblClick(c, event) {
  if (isFilterDisabled(c.prop)) {
    logAction(pageKey.value, 'table.filter.disabled', `禁用列 ${c.prop} 未响应双击筛选`)
    return
  }
  filterPanel.prop = c.prop
  filterPanel.label = c.label
  filterPanel.value = columnFilters[c.prop] || ''
  filterPanel.x = Math.min(event?.clientX || 320, window.innerWidth - 280)
  filterPanel.y = Math.min((event?.clientY || 200) + 10, window.innerHeight - 210)
  filterPanel.openedAt = Date.now()
  filterPanel.show = true
  logAction(pageKey.value, 'table.filter.open', `双击列头打开筛选：${c.label}`)
}
function applyFilter() {
  const { prop, value } = filterPanel
  if (!prop) return
  if (value === '' || value == null) {
    clearFilter(prop)
  } else {
    columnFilters[prop] = value
    query[prop] = value
    persistFilters()
    logAction(pageKey.value, 'table.filter.apply', `列筛选 ${prop}=${value}`)
  }
  filterPanel.show = false
  query.pageNum = 1
  load()
}
function clearFilter(prop) {
  delete columnFilters[prop]
  delete query[prop]
  persistFilters()
  filterPanel.show = false
  query.pageNum = 1
  load()
}
function clearAllFilters() {
  Object.keys(columnFilters).forEach((k) => { delete columnFilters[k]; delete query[k] })
  persistFilters()
  filterPanel.show = false
  load()
}
function persistFilters() {
  if (!remember.value) return
  v2Api.saveFilterConditions(pageKey.value, { ...columnFilters }).catch(() => {})
  try { localStorage.setItem(`hms_v2_filter_${pageKey.value}`, JSON.stringify(columnFilters)) } catch (e) { /* 忽略 */ }
}
function restoreFilters() {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(`hms_v2_filter_${pageKey.value}`) || '{}') } catch (e) { /* 忽略 */ }
  Object.keys(saved).forEach((k) => { if (saved[k]) { columnFilters[k] = saved[k]; query[k] = saved[k] } })
}
function onDocClick(e) {
  if (!filterPanel.show || Date.now() - filterPanel.openedAt < 260) return
  if (e.target?.closest?.('.column-filter')) return
  filterPanel.show = false
}

function display(row, c) {
  const v = row[c.prop]
  if (c.formatter) return c.formatter(row, c, v)
  return v ?? '-'
}
function persistCols() { localStorage.setItem(props.storageKey, JSON.stringify(visibleCols)) }

onMounted(async () => {
  try {
    const saved = JSON.parse(localStorage.getItem(props.storageKey) || '{}')
    Object.keys(saved).forEach((k) => { if (k in visibleCols) visibleCols[k] = saved[k] })
  } catch (e) { /* 忽略损坏的本地配置 */ }
  document.addEventListener('click', onDocClick)
  // V2.0：读取后台列筛选配置（禁用列 / 是否记忆）与用户+页面维度的条件记忆
  const cfg = await v2Try(v2Api.filterConfig(pageKey.value), { remember: true, disabledColumns: [] })
  remember.value = cfg?.remember !== false
  if (Array.isArray(cfg?.disabledColumns)) {
    disabledColumns.value = Array.from(new Set([...disabledColumns.value, ...cfg.disabledColumns]))
  }
  if (remember.value) {
    const mem = await v2Try(v2Api.filterConditions(pageKey.value), { enabled: false, conditions: {} })
    if (mem?.enabled && mem.conditions && typeof mem.conditions === 'object') {
      Object.keys(mem.conditions).forEach((k) => {
        if (mem.conditions[k]) { columnFilters[k] = mem.conditions[k]; query[k] = mem.conditions[k] }
      })
    }
    restoreFilters()
  }
  load()
})
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

async function load() {
  loading.value = true
  try {
    const data = await props.fetch(buildParams())
    const raw = data?.list || data?.records || (Array.isArray(data) ? data : []) || []
    // 防御：el-table 把 children 视为树形子节点；后端若返回字符串 children 会触发 WeakMap 异常
    rows.value = raw.map((r) => {
      if (r && typeof r === 'object' && 'children' in r && !Array.isArray(r.children)) {
        const { children, ...rest } = r
        return { ...rest, includeCodes: children ?? r.includeCodes ?? '' }
      }
      return r
    })
    total.value = Number(data?.total) || rows.value.length
  } catch (e) {
    rows.value = []; total.value = 0
  } finally { loading.value = false }
}
function buildParams() {
  const p = {}
  Object.keys(query).forEach((k) => {
    const v = query[k]
    if (v === '' || v == null) return
    if (Array.isArray(v)) {
      p[k + 'Start'] = v[0]
      p[k + 'End'] = v[1]
    } else {
      p[k] = v
    }
  })
  return p
}
function toggleSort(c) {
  if (query.orderBy === c.prop && query.orderType === 'ascending') query.orderType = 'descending'
  else if (query.orderBy === c.prop) { query.orderBy = undefined; query.orderType = undefined }
  else { query.orderBy = c.prop; query.orderType = 'ascending' }
  emit('sort-change', { prop: c.prop, order: query.orderType })
  load()
}
function onSelection(v) { selected.value = v; emit('selection-change', v) }
defineExpose({ load, rows, query, selected, columnFilters, clearAllFilters })
</script>
<style scoped lang="scss">
.toolbar { background:#fff; padding:0 16px 12px; border-radius:8px; margin-bottom:12px; }
.pager { display:flex; justify-content:flex-end; padding:16px; background:#fff; border-radius:8px; }
.active-filters { background:#fff; padding:10px 16px; margin-bottom:12px; border-radius:8px; display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.af-label { font-size:12px; color:#6b7280; }
.th-wrap { display:inline-flex; align-items:center; gap:4px; cursor:default; user-select:none; }
.th-wrap:not(.th-disabled) { cursor:cell; }
.th-sort { display:inline-flex; color:#9ca3af; cursor:pointer; padding:2px; }
.th-sort:hover, .th-sort-on { color:#1668dc; }
.th-filtered { color:#1668dc; }
.column-filter { position:fixed; z-index:3000; width:252px; background:#fff; border:1px solid #dcdfe6; border-radius:8px; box-shadow:0 8px 28px rgba(0,0,0,.16); padding:12px; }
.cf-head { display:flex; align-items:center; justify-content:space-between; font-weight:600; font-size:13px; margin-bottom:10px; }
.cf-clear { border:none; background:transparent; color:#909399; cursor:pointer; font-size:12px; }
.cf-clear:hover { color:#1668dc; }
.cf-tip { font-size:11px; color:#9ca3af; margin-top:8px; line-height:1.5; }
.cf-foot { display:flex; justify-content:flex-end; gap:8px; margin-top:12px; }
</style>
