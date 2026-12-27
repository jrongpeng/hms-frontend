<template>
  <div class="dual-side">
    <div class="ds-head">
      <div class="ds-title">{{ title }} <el-tag size="small" type="info">{{ paged.length }}/{{ filtered.length }}</el-tag></div>
      <div v-if="activeFilters.length" class="ds-filters">
        <el-tag v-for="f in activeFilters" :key="f.prop" closable size="small" @close="clearFilter(f.prop)">
          {{ f.label }}：{{ f.value }}
        </el-tag>
        <el-button link type="primary" size="small" @click="clearAllFilters">全部清空</el-button>
      </div>
      <div class="ds-actions">
        <el-button v-if="mode === 'add'" type="primary" size="small" :disabled="!selection.length"
          @click="$emit('batch-add', selection)">添加所选{{ selection.length ? `（${selection.length}）` : '' }}</el-button>
        <el-button v-else type="danger" plain size="small" :disabled="!selection.length"
          @click="$emit('batch-remove', selection)">移除所选{{ selection.length ? `（${selection.length}）` : '' }}</el-button>
      </div>
    </div>

    <el-table :data="paged" v-loading="loading" border size="small" height="100%" row-key="rowKey"
      :empty-text="emptyText" @selection-change="v => selection = v" @row-dblclick="onDblClick"
      @sort-change="onSortChange">
      <el-table-column type="selection" width="42" />
      <el-table-column v-for="c in columns" :key="c.prop" :prop="c.prop" :label="c.label"
        :width="c.width" :min-width="c.minWidth || 110" :sortable="c.sortable === false ? false : 'custom'">
        <template #header>
          <div class="th-wrap" @click.stop="onHeaderDblClick(c, $event)">
            <span class="th-text">{{ c.label }}</span>
            <el-icon v-if="filters[c.prop]" class="th-filtered" title="该列已筛选"><Filter /></el-icon>
          </div>
        </template>
        <template #default="s">
          <span v-if="c.prop === rowKey" class="code-cell">{{ s.row[c.prop] }}</span>
          <span v-else-if="c.prop === 'name' || c.prop === 'comboName' || c.prop === 'itemName'" class="name-cell">
            {{ s.row[c.prop] }}
            <el-tag v-if="mode === 'add' && addedSet.has(String(s.row[rowKey]))" type="warning" size="small" effect="plain">已添加</el-tag>
            <el-tag v-if="mode === 'selected' && s.row.sourceName" type="success" size="small" effect="plain">{{ s.row.sourceName }}</el-tag>
          </span>
          <span v-else>{{ display(s.row, c) }}</span>
        </template>
      </el-table-column>
    </el-table>

    <div class="ds-foot">
      <el-pagination background layout="prev, pager, next" :total="filtered.length"
        :page-size="pageSize" :current-page="page" @current-change="p => page = p" small />
      <span class="ds-tip">{{ tip }}</span>
    </div>

    <!-- 列头双击弹出的筛选框（与系统 ProTable 交互一致） -->
    <div v-if="filterPanel.show" class="column-filter"
      :style="{ left: filterPanel.x + 'px', top: filterPanel.y + 'px' }">
      <div class="cf-title">
        <span>筛选：{{ filterPanel.label }}</span>
        <button class="cf-clear" title="清空该列筛选" @click="clearFilter(filterPanel.prop)">× 清空</button>
      </div>
      <el-input v-model="filterPanel.value" size="small" placeholder="输入关键字" @keyup.enter="applyFilter" />
      <div class="cf-btns">
        <el-button size="small" @click="filterPanel.show = false">取消</el-button>
        <el-button size="small" type="primary" @click="applyFilter">筛选</el-button>
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { Filter } from '@element-plus/icons-vue'

const props = defineProps({
  title: { type: String, default: '列表' },
  columns: { type: Array, required: true },
  data: { type: Array, default: () => [] },
  mode: { type: String, default: 'add' },       // add=候选侧 / selected=已选侧
  rowKey: { type: String, default: 'id' },
  addedSet: { type: Set, default: () => new Set() },
  pageSize: { type: Number, default: 8 },
  loading: { type: Boolean, default: false },
  tip: { type: String, default: '双击行可操作' }
})
const emit = defineEmits(['add', 'remove', 'batch-add', 'batch-remove'])

const selection = ref([])
const page = ref(1)
const filters = reactive({})
const filterPanel = reactive({ show: false, prop: '', label: '', value: '', x: 300, y: 200, openedAt: 0 })
const sortState = reactive({ prop: '', order: '' })

const activeFilters = computed(() => Object.keys(filters)
  .filter((k) => filters[k] !== '' && filters[k] != null)
  .map((k) => ({ prop: k, label: props.columns.find((c) => c.prop === k)?.label || k, value: filters[k] })))

const filtered = computed(() => {
  let rows = (props.data || []).filter((r) => Object.keys(filters).every((k) => {
    const v = filters[k]
    if (!v) return true
    return String(r[k] ?? '').toLowerCase().includes(String(v).toLowerCase())
  }))
  if (sortState.prop && sortState.order) {
    const dir = sortState.order === 'ascending' ? 1 : -1
    rows = [...rows].sort((a, b) => {
      const av = a[sortState.prop], bv = b[sortState.prop]
      const an = Number(av), bn = Number(bv)
      if (!isNaN(an) && !isNaN(bn)) return (an - bn) * dir
      return String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN') * dir
    })
  }
  return rows
})
const paged = computed(() => filtered.value.slice((page.value - 1) * props.pageSize, page.value * props.pageSize))
const emptyText = computed(() => (props.data || []).length === 0 ? '暂无数据' : '筛选无结果，请调整筛选条件')

function display(row, c) {
  if (c.formatter) return c.formatter(row)
  const v = row[c.prop]
  return v == null || v === '' ? '-' : v
}
function onDblClick(row) {
  if (props.mode === 'add') emit('add', row)
  else emit('remove', row)
}
function onSortChange({ prop, order }) { sortState.prop = prop; sortState.order = order || ''; page.value = 1 }

function onHeaderDblClick(c, event) {
  if (!c.prop || c.prop === props.rowKey && c.noFilter) return
  filterPanel.prop = c.prop
  filterPanel.label = c.label
  filterPanel.value = filters[c.prop] || ''
  filterPanel.x = Math.min(event?.clientX || 320, window.innerWidth - 280)
  filterPanel.y = Math.min((event?.clientY || 200) + 10, window.innerHeight - 205)
  filterPanel.openedAt = Date.now()
  filterPanel.show = true
}
function applyFilter() {
  const { prop, value } = filterPanel
  if (!prop) return
  if (!value) delete filters[prop]
  else filters[prop] = value
  filterPanel.show = false
  page.value = 1
}
function clearFilter(prop) { delete filters[prop]; filterPanel.show = false; page.value = 1 }
function clearAllFilters() { Object.keys(filters).forEach((k) => delete filters[k]); page.value = 1 }
function onDocClick(e) {
  if (!filterPanel.show || Date.now() - filterPanel.openedAt < 260) return
  if (e.target?.closest?.('.column-filter')) return
  filterPanel.show = false
}
watch(() => props.data.length, () => { page.value = 1; selection.value = [] })
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))
</script>
<style scoped lang="scss">
.dual-side { display: flex; flex-direction: column; min-height: 0; height: 100%; background: #fff; border: 1px solid #e5e9f0; border-radius: 8px; padding: 10px; }
.ds-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.ds-title { font-weight: 600; color: #1f2937; display: flex; align-items: center; gap: 6px; }
.ds-filters { display: flex; gap: 4px; flex-wrap: wrap; flex: 1; }
.ds-actions { margin-left: auto; }
.ds-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 8px; }
.ds-tip { color: #9aa3b2; font-size: 12px; }
.th-wrap { display: flex; align-items: center; gap: 3px; cursor: pointer; user-select: none; }
.th-filtered { color: #1668dc; }
.code-cell { font-family: Consolas, monospace; font-size: 12px; color: #6b7280; }
.name-cell { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.column-filter { position: fixed; z-index: 3000; width: 240px; background: #fff; border: 1px solid #dcdfe6; border-radius: 8px; box-shadow: 0 8px 28px rgba(0,0,0,.16); padding: 12px; }
.cf-title { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 13px; font-weight: 600; }
.cf-clear { border: none; background: transparent; color: #909399; cursor: pointer; font-size: 12px; }
.cf-clear:hover { color: #1668dc; }
.cf-btns { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
</style>
