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

    <!-- 工具条：页面按钮 + 导出 排一行（导出与查询按钮齐平），右侧只留页面自定义按钮 -->
    <div class="toolbar" v-if="!compact">
      <div class="toolbar-left">
        <slot name="toolbar" />
        <el-button v-if="!mdExportHost && !hideExport" :icon="Download" @click="doExport">导出</el-button>
      </div>
      <div class="toolbar-right">
        <!-- 页面自定义工具按钮（如打印/预览） -->
        <slot name="toolbar-extra" />
      </div>
    </div>

    <el-table ref="tableRef" :data="rows" v-loading="loading" border stripe
      :max-height="maxHeight || undefined"
      :row-key="keyOfRow" :expand-row-keys="expandedRowKeys" :accordion="accordion"
      @selection-change="onSelection" @expand-change="onExpandChange">
      <!-- 列设置：齿轮固定在最左边列头，点开勾选显隐 / 拖动排序（与在检管理一致） -->
      <el-table-column width="40" fixed="left" class-name="pt-colset-col" label-class-name="pt-colset-col">
        <template #header>
          <el-popover placement="bottom-start" :width="272" trigger="click" popper-class="colset-pop">
            <template #reference>
              <button class="pt-gear" type="button" title="列设置"><el-icon><Setting /></el-icon></button>
            </template>
            <div class="colset">
              <div class="colset-head">
                <span class="colset-tip">勾选显示 · 按住 ⋮⋮ 拖动调顺序</span>
                <button class="colset-reset" @click="resetCols">恢复默认</button>
              </div>
              <!-- 列设置按「当前操作人员」存库：换人登录各看各的，换机器也照样带回来 -->
              <div class="colset-owner" v-if="operatorName" title="列设置按当前登录的操作人员保存，换人登录互不影响">
                <span class="colset-owner-dot" />
                <span class="colset-owner-name">操作人员：<b>{{ operatorName }}</b></span>
                <span class="colset-owner-state">{{ colPrefSaving ? '保存中…' : (colPrefSaved ? '已保存' : '本表按本人保存') }}</span>
              </div>
              <div class="colset-list">
                <div v-for="(c, i) in orderedColumns" :key="c.prop" class="colset-row"
                  :class="{ 'colset-dragging': dragColIndex === i }"
                  draggable="true"
                  @dragstart="onColDragStart(i, $event)"
                  @dragover.prevent="onColDragOver(i, $event)"
                  @drop.prevent="onColDrop(i, $event)"
                  @dragend="onColDragEnd">
                  <span class="colset-grip" title="拖动排序">⋮⋮</span>
                  <el-checkbox v-model="visibleCols[c.prop]" @change="persistCols">{{ c.label }}</el-checkbox>
                </div>
              </div>
            </div>
          </el-popover>
        </template>
      </el-table-column>
      <el-table-column v-if="selectable" type="selection" width="46" />
      <el-table-column v-if="expandable" type="expand" width="46">
        <template #default="scope"><slot name="expand" :row="scope.row" /></template>
      </el-table-column>
      <template v-for="c in orderedColumns" :key="c.prop">
        <el-table-column v-if="visibleCols[c.prop]" :prop="c.prop" :label="c.label"
          :width="c.width" :min-width="c.minWidth || 110">
          <!-- V2.0：双击列头弹出筛选框；clickFilter 模式下单击列名弹出；排序按钮与筛选入口分离 -->
          <template #header>
            <div class="th-wrap" :class="{ 'th-disabled': isFilterDisabled(c.prop), 'th-clickable': props.clickFilter }"
              @click.stop="onHeaderClick(c, $event)"
              @dblclick.stop="onHeaderDblClick(c, $event)"
              @mouseenter="onHeaderHover(c, $event)">
              <span class="th-text">{{ c.label }}</span>
              <span v-if="c.sortable" class="th-sort" :class="{ 'th-sort-on': query.orderBy === c.prop }" @click.stop="toggleSort(c)" title="点击切换排序">
                <el-icon><Sort /></el-icon>
              </span>
              <!-- 有筛选条件时常驻筛选徽标：hover 展示完整条件，旁边 × 清空 -->
              <span v-if="hasFilter(c.prop)" class="th-filter-chip">
                <span class="th-filter-chip-text" :title="`当前筛选：${filterLabelText(c.prop, columnFilters[c.prop])}`">{{ shortFilterLabel(c.prop, columnFilters[c.prop]) }}</span>
                <button class="th-filter-clear" title="清空该列筛选" @click.stop="clearFilter(c.prop)">×</button>
              </span>
              <el-icon v-else-if="!isFilterDisabled(c.prop)" class="th-filter-hint" :title="props.clickFilter ? '单击列名筛选' : '双击列名筛选'"><Filter /></el-icon>
            </div>
          </template>
          <template #default="scope">
            <slot :name="`col-${c.prop}`" :row="scope.row" :value="scope.row[c.prop]">
              <span :class="{ abnormal: c.abnormal && scope.row[c.prop] }"
                :style="personCellStyle(scope.row, c.prop)">{{ display(scope.row, c) }}</span>
            </slot>
          </template>
        </el-table-column>
      </template>
      <el-table-column v-if="actions" label="操作" fixed="right" :width="actionWidth">
        <template #default="scope"><slot name="actions" :row="scope.row" /></template>
      </el-table-column>
      <template #empty>
        <div class="empty-tip">{{ loadError ? `数据加载失败：${loadError}` : '暂无数据' }}</div>
        <div v-if="loadError" class="empty-retry">
          <el-button size="small" type="primary" plain @click="load">重新加载</el-button>
        </div>
      </template>
    </el-table>

    <!-- 列头弹出的下拉筛选框（hover 或双击触发），右侧带清空 × -->
    <div v-if="filterPanel.show" class="column-filter"
      :style="{ left: filterPanel.x + 'px', top: filterPanel.y + 'px', width: filterPanel.type === 'range' || filterPanel.type === 'date' ? '292px' : '252px' }"
      @mouseenter="filterPanel.inPanel = true" @mouseleave="filterPanel.inPanel = false">
      <div class="cf-head">
        <span>筛选：{{ filterPanel.label }}</span>
        <button class="cf-clear" title="清空该列筛选" @click="clearFilter(filterPanel.prop)">× 清空</button>
      </div>
      <template v-if="filterPanel.type === 'date'">
        <el-date-picker v-model="filterPanel.range" type="daterange" value-format="YYYY-MM-DD"
          range-separator="至" start-placeholder="起始日期" end-placeholder="截止日期"
          size="small" style="width:100%" />
        <div class="cf-tip">按起止日期范围筛选（含边界）</div>
      </template>
      <template v-else-if="filterPanel.type === 'range'">
        <el-input v-model="filterPanel.start" size="small" clearable placeholder="起始值（含）" />
        <div class="cf-sep">至</div>
        <el-input v-model="filterPanel.end" size="small" clearable placeholder="截止值（含）" />
        <div class="cf-tip">按起止范围筛选，如两个体检号之间</div>
      </template>
      <template v-else-if="filterPanel.single">
        <!-- 大值域字典列（科室等）：面板内嵌「搜索 + 单选列表」，不再用 el-select 弹层——
             弹层会飘到表格上把科室列压住，也会把面板的提示与按钮切成两截 -->
        <!-- 检索框用原生 input：这里是面板内的小筛选框，不是表单字段，不参与全站浮动标签，避免标签与输入值叠在框线上 -->
        <input v-model="filterPanel.kw" class="cf-single-search" type="text" placeholder="输入关键字筛选" />
        <div class="cf-single-list">
          <div v-for="it in singleItems" :key="String(it.value)" class="cf-single-item"
            :class="{ on: String(filterPanel.value) === String(it.value) }" @click="pickSingle(it)">
            <span class="cf-single-text">{{ it.label }}</span>
            <span v-if="String(filterPanel.value) === String(it.value)" class="cf-single-tick">✓</span>
          </div>
          <div v-if="!singleItems.length" class="cf-single-empty">没有匹配的选项</div>
        </div>
        <div class="cf-tip">字典列按所选值精确筛选；再点一次可取消选择</div>
      </template>
      <template v-else-if="filterPanel.select">
        <!-- 小值域：面板内折叠式复选框下拉（自绘，不用 el-select 弹层，避免遮挡「筛选」按钮），可多选 -->
        <div class="cf-dd" :class="{ 'cf-dd-on': filterPanel.dropOpen }" @click="filterPanel.dropOpen = !filterPanel.dropOpen">
          <span class="cf-dd-text">{{ filterPanelSummary() }}</span>
          <i class="cf-dd-arrow" />
        </div>
        <div v-if="filterPanel.dropOpen" class="cf-dd-list">
          <label v-for="it in filterPanel.items" :key="String(it.value)" class="cf-check">
            <input type="checkbox" :value="it.value" v-model="filterPanel.values" />
            <span class="cf-check-box" />
            <span class="cf-check-label">{{ it.label }}</span>
          </label>
        </div>
        <div class="cf-tip">该列值域在 5 个以内，可勾选多个；不勾选表示不筛选</div>
      </template>
      <template v-else>
        <el-input v-model="filterPanel.value" size="small" clearable placeholder="输入关键字近似搜索，回车生效" @keyup.enter="applyFilter" />
        <div class="cf-tip">支持模糊匹配；操作列、序号列及后台禁用列不响应</div>
      </template>
      <div class="cf-foot">
        <el-button size="small" @click="filterPanel.show = false">取消</el-button>
        <el-button size="small" type="primary" @click="applyFilter">筛选</el-button>
      </div>
    </div>

    <div class="pager" v-if="!compact">
      <el-pagination background layout="total,sizes,prev,pager,next,jumper" :total="total"
        v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="pageSizes"
        @size-change="load" @current-change="load" />
    </div>
  </div>
</template>
<script setup>
import { computed, reactive, ref, onMounted, onBeforeUnmount, inject, useAttrs } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Setting, Download, Filter, Sort } from '@element-plus/icons-vue'
import { exportElTableCsv } from '@/utils/exportTable'
import { v2Api, v2Try, logAction, currentUser } from '@/utils/v2'
import { colorOfRow } from '@/utils/personStatus'

const props = defineProps({
  columns: { type: Array, required: true },
  fetch: { type: Function, required: true },
  selectable: Boolean,
  expandable: Boolean,
  actions: Boolean,
  actionWidth: { type: Number, default: 180 },
  storageKey: { type: String, default: 'pro-table-cols' },
  pageCode: { type: String, default: '' },
  accordion: { type: Boolean, default: false },
  /** 数据加载后默认展开首行（列表首次进入时对齐参考界面） */
  defaultExpandFirst: { type: Boolean, default: false },
  hoverFilter: { type: Boolean, default: false },
  clickFilter: { type: Boolean, default: true },
  pageSize: { type: Number, default: 10 },
  pageSizes: { type: Array, default: () => [10, 20, 50, 100] },
  rowKey: { type: [String, Function], default: 'id' },
  compact: { type: Boolean, default: false },  // 抽屉内嵌：隐藏工具栏/分页，数据由 fetch 全量返回
  hideExport: { type: Boolean, default: false },  // 页面自己已经在最上面放了导出按钮：工具条里不再重复
  maxHeight: { type: [Number, String], default: 0 }
})
const emit = defineEmits(['selection-change', 'sort-change', 'export', 'expand-change', 'load-error'])

/* 导出按钮统一跟页面最上面那排按钮放一起：
   页面骨架（MdShell）右上角按钮组接管导出后，表格工具条里就不再重复一个。 */
const mdExportHost = inject('mdExportHost', null)
if (mdExportHost) {
  mdExportHost.has = true
  mdExportHost.run = () => doExport()
}
onBeforeUnmount(() => {
  if (mdExportHost && mdExportHost.run) { mdExportHost.has = false; mdExportHost.run = null }
})

/* 「导出」不是死按钮：页面自己写了 @export 就走页面实现（自定义列 / 后端导出任务），
   没写就按当前页表格 DOM 兜底导 CSV —— 全站 50 多个 ProTable 页面共用这一条逻辑。 */
const attrs = useAttrs()
function exportFileName () {
  const d = new Date()
  const ymd = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0')
  const key = (props.pageCode || route.path).replace(/^\/+|\/+$/g, '').replace(/[^\w\u4e00-\u9fa5-]/g, '-')
  return `${key || '列表'}_${ymd}`
}
function doExport () {
  if (typeof attrs.onExport === 'function') { emit('export'); return }
  const el = tableRef.value && (tableRef.value.$el || tableRef.value.el)
  if (!el) { ElMessage.warning('表格还没准备好'); return }
  const r = exportElTableCsv({ selector: el, fileName: exportFileName() })
  if (!r.ok) ElMessage.warning(r.msg || '导出失败')
  else ElMessage.success(`已导出当前页 ${r.rows} 行`)
}
const route = useRoute()
const pageKey = computed(() => props.pageCode || route.path.replace(/[^\w-]/g, '-') || 'page')

/** 涉及人员信息的页面：姓名文字统一跟随 11 种体检状态色（由后端字典提供）。 */
const PERSON_PAGES = new Set(['/register', '/inspect', '/dept-result', '/pre-chief', '/chief',
  '/audit', '/report', '/positive', '/critical', '/followup', '/personal-register'])
function personCellStyle(row, prop) {
  if (!PERSON_PAGES.has(route.path)) return {}
  if (prop !== 'name' && prop !== 'personName') return {}
  return { color: colorOfRow(row), fontWeight: 600 }
}

const query = reactive({ pageNum: 1, pageSize: props.pageSize })
const tableRef = ref()
const rows = ref([])
const total = ref(0)
const loading = ref(false)
/** 列表加载失败信息：失败时不再静默显示「暂无数据」，空态里给出原因并可自动重试 */
const loadError = ref('')
let retryTimer = null
let retryLeft = 0
const selected = ref([])
const expandedRowKeys = ref([])
/** 行唯一键：优先用 rowKey 指定字段，缺失时回落到 __key（数据加载时按下标补齐）。
 *  这样即使后端某行没有 id，也不会让多行共用 undefined 键而出现「点一行全部展开」。 */
function keyOfRow(row) {
  if (!row) return ''
  const v = typeof props.rowKey === 'function' ? props.rowKey(row) : row[props.rowKey]
  return String(v ?? row.__key ?? '')
}
const visibleCols = reactive({})
props.columns.forEach((c) => { visibleCols[c.prop] = !c.defaultHidden })

/** 列顺序：默认取 columns 声明顺序；在「列设置」里勾选/拖动后按操作人员存库并本地兜底 */
const colOrder = ref(props.columns.map((c) => c.prop))
const dragColIndex = ref(-1)
/** 列设置归属的操作人员（显示名）与保存状态 */
const operatorName = ref('')
const colPrefSaving = ref(false)
const colPrefSaved = ref(false)
/** 列设置的服务端键：优先用表格自己的 storageKey（同页多表互不覆盖） */
const serverKey = computed(() => props.storageKey || pageKey.value)
/** localStorage 兜底也按账号隔离，同一浏览器换人登录不会串用 */
const lsKey = computed(() => {
  const u = currentUser().username || 'anonymous'
  return `${props.storageKey}::${u}`
})
/** 把服务端/本地读到的列设置套到当前表格上（忽略已删除的列） */
function applyColPref(cfg) {
  if (!cfg || typeof cfg !== 'object') return false
  const known = new Set(props.columns.map((c) => c.prop))
  let hit = false
  if (cfg.visible && typeof cfg.visible === 'object') {
    Object.keys(cfg.visible).forEach((k) => {
      if (k in visibleCols) { visibleCols[k] = cfg.visible[k] !== false; hit = true }
    })
  }
  if (Array.isArray(cfg.order)) {
    const list = cfg.order.filter((p) => known.has(p))
    if (list.length) { colOrder.value = list; hit = true }
  }
  return hit
}
/** 按保存的顺序排列表格列；本地记录里没有的列（后续新增的）按声明位置插回原处 */
const orderedColumns = computed(() => {
  const map = new Map(props.columns.map((c) => [c.prop, c]))
  const out = []
  colOrder.value.forEach((p) => {
    const c = map.get(p)
    if (c) { out.push(c); map.delete(p) }
  })
  map.forEach((c, p) => {
    const declaredAt = props.columns.findIndex((x) => x.prop === p)
    let insertAt = out.length
    for (let i = declaredAt + 1; i < props.columns.length; i++) {
      const at = out.findIndex((o) => o.prop === props.columns[i].prop)
      if (at >= 0) { insertAt = at; break }
    }
    out.splice(insertAt, 0, c)
  })
  return out
})
function onColDragStart(i, e) {
  dragColIndex.value = i
  if (e?.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    try { e.dataTransfer.setData('text/plain', String(i)) } catch (err) { /* 部分浏览器限制，忽略 */ }
  }
}
function onColDrop(i) {
  const from = dragColIndex.value
  dragColIndex.value = -1
  if (from < 0 || from === i) return
  const list = colOrder.value.slice()
  const [moved] = list.splice(from, 1)
  list.splice(i, 0, moved)
  colOrder.value = list
  persistCols()
}
function onColDragEnd() { dragColIndex.value = -1 }
/** 恢复默认：显示全部列 + 回到声明顺序，同时删除本人在后端保存的这份列设置 */
async function resetCols() {
  clearTimeout(colSaveTimer)
  colOrder.value = props.columns.map((c) => c.prop)
  props.columns.forEach((c) => { visibleCols[c.prop] = true })
  try { localStorage.removeItem(lsKey.value) } catch (e) { /* 忽略 */ }
  colPrefSaved.value = false
  await v2Try(v2Api.columnPrefReset({ pageCode: serverKey.value }), false)
}

/** V2.0 列头筛选状态 */
const columnFilters = reactive({})
const disabledColumns = ref(['selection', 'index', 'seqNo', 'actions', 'operation'])
const remember = ref(true)
/** 列值域缓存：值域数量 ≤ SMALL_DOMAIN_MAX 时，列头筛选改用下拉选择。 */
const SMALL_DOMAIN_MAX = 5
const columnOptions = reactive({})
// 一旦某列在某次加载中出现超过 5 个不同值，就永久标记为大值域，避免筛选后错误地收窄成下拉
const largeDomainColumns = reactive({})
const allRows = ref([])
const filterPanel = reactive({ show: false, prop: '', label: '', type: 'text', value: '', start: '', end: '', range: null,
  select: false, single: false, multi: false, values: [], dropOpen: false, options: [], items: [], kw: '', x: 300, y: 200, openedAt: 0, inPanel: false })

const isFilterDisabled = (prop) => !prop || disabledColumns.value.includes(prop)
function filterText(v) {
  if (Array.isArray(v)) return v.filter((x) => x !== '' && x != null).join(' ~ ')
  return v
}
// 列名上常驻的筛选条件摘要（过长截断，完整条件走 title tips）
function shortFilterText(v) {
  const t = String(filterText(v) ?? '')
  return t.length > 16 ? t.slice(0, 15) + '…' : t
}
// 条件文案：列定义了 filterOptionText 时把原始值翻成业务文案（如 0/1 → 停用/启用）
// 多选（无 filterType 的数组）用「、」连接，区间/日期仍用「~」
function filterLabelText(prop, v) {
  const col = props.columns.find((c) => c.prop === prop)
  const map = col?.filterOptionText
  const one = (x) => (map ? (map[String(x)] ?? String(x)) : String(x))
  if (Array.isArray(v)) {
    const list = v.filter((x) => x !== '' && x != null).map(one)
    return list.join(col?.filterType ? ' ~ ' : '、')
  }
  return (v === '' || v == null) ? '' : one(v)
}
// 复选框下拉的当前摘要
function filterPanelSummary() {
  const { values, items } = filterPanel
  if (!values.length) return '全部'
  if (items.length && values.length === items.length) return `已选全部 ${values.length} 项`
  const labels = items.filter((it) => values.some((v) => String(v) === String(it.value))).map((it) => it.label)
  const t = labels.join('、')
  return t.length > 18 ? t.slice(0, 17) + '…' : t
}
function shortFilterLabel(prop, v) {
  const t = String(filterLabelText(prop, v) ?? '')
  return t.length > 16 ? t.slice(0, 15) + '…' : t
}
function hasFilter(prop) {
  const v = columnFilters[prop]
  return v !== '' && v != null && !(Array.isArray(v) && v.every((x) => !x))
}
const activeFilters = computed(() => Object.keys(columnFilters)
  .filter((k) => hasFilter(k))
  .map((k) => ({ prop: k, label: props.columns.find((c) => c.prop === k)?.label || k, value: filterLabelText(k, columnFilters[k]) })))

function openFilterPanel(c, event) {
  if (isFilterDisabled(c.prop)) {
    logAction(pageKey.value, 'table.filter.disabled', `禁用列 ${c.prop} 未响应筛选`)
    return
  }
  const saved = columnFilters[c.prop]
  filterPanel.prop = c.prop
  filterPanel.label = c.label
  filterPanel.type = c.filterType || 'text'
  // 列定义显式给定 filterOptions 时优先使用（固定字典列，如性别/院区/科室），
  // 其次 filterOptionText 的键（字典值域固定，如启停用 0/1），最后从数据值域推断
  let options = (Array.isArray(c.filterOptions) && c.filterOptions.length) ? c.filterOptions : []
  const explicitOptions = options.length > 0
  if (!options.length && c.filterOptionText) options = Object.keys(c.filterOptionText)
  if (!options.length) options = columnOptions[c.prop] || []
  // 显式字典列且值域较大（如科室几十个）→ 可检索单选下拉；小值域仍走复选框多选
  filterPanel.single = filterPanel.type === 'text' && explicitOptions && options.length > SMALL_DOMAIN_MAX
  filterPanel.select = filterPanel.type === 'text' && !filterPanel.single && options.length > 0 && options.length <= SMALL_DOMAIN_MAX
  filterPanel.options = (filterPanel.select || filterPanel.single) ? options : []
  // 选项显示文案：列定义可给 filterOptionText（value→文案），否则原值
  const textMap = c.filterOptionText || {}
  filterPanel.items = (filterPanel.select || filterPanel.single)
    ? options.map((o) => ({ value: o, label: textMap[String(o)] ?? String(o) }))
    : []
  filterPanel.value = Array.isArray(saved) ? '' : (saved || '')
  // 复选框下拉：多选值以数组保存在 columnFilters 里
  filterPanel.multi = filterPanel.select
  filterPanel.values = filterPanel.select
    ? (Array.isArray(saved) ? saved.map(String) : (saved ? [String(saved)] : []))
    : []
  filterPanel.dropOpen = false
  filterPanel.kw = ''
  if (Array.isArray(saved) && filterPanel.type === 'date') filterPanel.range = [...saved]
  else if (Array.isArray(saved)) { filterPanel.start = saved[0] || ''; filterPanel.end = saved[1] || '' }
  else { filterPanel.start = ''; filterPanel.end = ''; filterPanel.range = null }
  filterPanel.x = Math.max(8, Math.min(event?.clientX || 320, window.innerWidth - 300))
  filterPanel.y = Math.max(8, Math.min((event?.clientY || 200) + 10, window.innerHeight - 380))
  filterPanel.openedAt = Date.now()
  filterPanel.show = true
}
function onHeaderDblClick(c, event) {
  if (props.clickFilter) return // 单击模式由 onHeaderClick 统一处理，避免双击干扰
  openFilterPanel(c, event)
  logAction(pageKey.value, 'table.filter.open', `双击列头打开筛选：${c.label}`)
}
// 大值域字典列的内嵌单选列表：按关键字过滤后渲染，选中即精确筛选，再点一次取消
const singleItems = computed(() => {
  const kw = String(filterPanel.kw || '').trim().toLowerCase()
  const list = filterPanel.items || []
  if (!kw) return list
  return list.filter((it) => String(it.label).toLowerCase().includes(kw) || String(it.value).toLowerCase().includes(kw))
})
function pickSingle(it) {
  filterPanel.value = String(filterPanel.value) === String(it.value) ? '' : it.value
}
function onHeaderClick(c, event) {
  if (!props.clickFilter) return
  // 点在该列已存在的筛选徽标/清空按钮上时，由对应处理器负责，不重复开面板
  if (event?.target?.closest?.('.th-filter-clear')) return
  openFilterPanel(c, event)
  logAction(pageKey.value, 'table.filter.open', `单击列名打开筛选：${c.label}`)
}
function onHeaderHover(c, event) {
  if (!props.hoverFilter) return
  if (filterPanel.show && filterPanel.prop === c.prop) return
  openFilterPanel(c, event)
}
function applyFilter() {
  const { prop, type, value, start, end, range } = filterPanel
  if (!prop) return
  let next = ''
  if (type === 'date') {
    next = Array.isArray(range) ? [range[0] || '', range[1] || ''] : ['', '']
  } else if (type === 'range') {
    next = [String(start || '').trim(), String(end || '').trim()]
  } else if (filterPanel.multi) {
    next = filterPanel.values.length ? [...filterPanel.values].map(String) : ''
  } else {
    next = value
  }
  const empty = next === '' || next == null || (Array.isArray(next) && next.every((x) => !x))
  if (empty) {
    clearFilter(prop)
  } else {
    columnFilters[prop] = next
    query[prop] = next
    persistFilters()
    logAction(pageKey.value, 'table.filter.apply', `列筛选 ${prop}=${filterText(next)}`)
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
/** 日期选择器弹层挂载在 body 上，点击选日期时不能关闭筛选面板 */
function inDatePopper(e) {
  return !!(e.target?.closest?.('.el-picker__popper, .el-picker-panel, .el-date-range-picker, .el-date-picker'))
}
/** 字典下拉（科室等）的弹层同样挂在 body 上，点选项时不能把筛选面板关掉 */
function inSelectPopper(e) {
  return !!(e.target?.closest?.('.cf-select-popper, .el-select__popper'))
}
function onDocClick(e) {
  if (!filterPanel.show || Date.now() - filterPanel.openedAt < 260) return
  if (e.target?.closest?.('.column-filter')) return
  if (inDatePopper(e)) return
  if (inSelectPopper(e)) return
  filterPanel.show = false
}
function onDocMouseOver(e) {
  if (!props.hoverFilter || !filterPanel.show || filterPanel.inPanel) return
  if (e.target?.closest?.('.column-filter')) return
  if (e.target?.closest?.('.th-wrap')) return
  if (inDatePopper(e)) return
  if (inSelectPopper(e)) return
  if (Date.now() - filterPanel.openedAt < 400) return
  filterPanel.show = false
}

function display(row, c) {
  const v = row[c.prop]
  if (c.formatter) return c.formatter(row, c, v)
  return v ?? '-'
}
function persistCols() {
  const payload = { visible: { ...visibleCols }, order: colOrder.value.slice() }
  try { localStorage.setItem(lsKey.value, JSON.stringify(payload)) } catch (e) { /* 忽略配额异常 */ }
  saveColPref(payload)
}
/** 落到后端（防抖，连续勾选/拖动只写一次），失败静默留给本地兜底 */
let colSaveTimer = null
function saveColPref(payload) {
  clearTimeout(colSaveTimer)
  colPrefSaving.value = true
  colSaveTimer = setTimeout(async () => {
    const ok = await v2Try(v2Api.columnPrefSave({
      pageCode: serverKey.value,
      visible: payload.visible,
      order: payload.order
    }), false)
    colPrefSaving.value = false
    colPrefSaved.value = ok !== false
    if (ok === false) colPrefSaved.value = false
  }, 400)
}

onMounted(async () => {
  // 先用本地缓存上屏（避免闪一下默认列），随后以服务端该操作人员的设置为准
  try {
    const saved = JSON.parse(localStorage.getItem(lsKey.value) || '{}')
    if (!applyColPref(saved)) {
      const legacy = JSON.parse(localStorage.getItem(props.storageKey) || '{}')
      if (legacy && typeof legacy === 'object' && !legacy.visible) {
        // 兼容旧格式：{ prop: true/false }
        Object.keys(legacy).forEach((k) => { if (k in visibleCols && typeof legacy[k] === 'boolean') visibleCols[k] = legacy[k] })
      } else {
        applyColPref(legacy)
      }
    }
  } catch (e) { /* 忽略损坏的本地配置 */ }
  document.addEventListener('click', onDocClick)
  document.addEventListener('mouseover', onDocMouseOver)
  // 列设置：按当前登录的操作人员从后端读回
  const cp = await v2Try(v2Api.columnPrefGet(serverKey.value), null)
  if (cp) {
    if (cp.realName || cp.userName) operatorName.value = cp.realName || cp.userName
    if (cp.saved && cp.columns) {
      applyColPref(cp.columns)
      try { localStorage.setItem(lsKey.value, JSON.stringify(cp.columns)) } catch (e) { /* 忽略 */ }
      colPrefSaved.value = true
    }
  }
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
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('mouseover', onDocMouseOver)
  clearTimeout(retryTimer)
  clearTimeout(colSaveTimer)
})

/** 从全量数据收集值域；超过 5 个不同值的列不做下拉，仍走文本近似搜索。
 *  采用「累积」策略：筛选后后端只返回命中行，若直接重建会把下拉收窄成当前值（无法再切回其它值），
 *  因此把历次见到的值合并保留；一旦某列出现过 >5 个不同值则永久判定为大值域。 */
function rebuildColumnOptions() {
  for (const c of props.columns) {
    if (isFilterDisabled(c.prop) || c.filterType) continue
    if (Array.isArray(c.filterOptions) && c.filterOptions.length) continue // 固定字典列无需从数据推断
    if (largeDomainColumns[c.prop]) continue
    const seen = new Set()
    for (const r of allRows.value) {
      const v = r?.[c.prop]
      if (v === null || v === undefined || v === '') continue
      seen.add(String(v))
      if (seen.size > SMALL_DOMAIN_MAX) break
    }
    if (seen.size > SMALL_DOMAIN_MAX) {
      largeDomainColumns[c.prop] = true
      delete columnOptions[c.prop]
      continue
    }
    // 与历史值合并，保证筛选后仍能切换其它值
    const merged = new Set([...(columnOptions[c.prop] || []).map(String), ...seen])
    if (merged.size > SMALL_DOMAIN_MAX) {
      largeDomainColumns[c.prop] = true
      delete columnOptions[c.prop]
    } else {
      columnOptions[c.prop] = [...merged]
    }
  }
}

/** 前端兜底过滤：后端未处理的列也能正确生效，避免只显示筛选标签但结果不变。 */
function matchRowByFilter(row, prop, expected) {
  const actual = row?.[prop]
  if (actual === null || actual === undefined) return false
  const col = props.columns.find((c) => c.prop === prop)
  if (Array.isArray(expected)) {
    // 多选复选框（无 filterType）：命中其中任一值即保留
    if (!col?.filterType) return expected.some((x) => String(x) === String(actual))
    const [a, b] = expected
    if (!a && !b) return true
    const text = String(actual)
    if (col?.filterType === 'date') return (!a || text >= a) && (!b || text <= b)
    const na = Number(a), nb = Number(b), nv = Number(text)
    if (Number.isFinite(na) && Number.isFinite(nb) && Number.isFinite(nv)) {
      return (!a || nv >= na) && (!b || nv <= nb)
    }
    return (!a || text >= a) && (!b || text <= b)
  }
  const text = String(actual).trim().toLowerCase()
  const target = String(expected).trim().toLowerCase()
  if (!target) return true
  // 小值域下拉是精确筛选；文本输入保持近似搜索。
  if (columnOptions[prop]?.some((o) => String(o) === String(expected))) return text === target
  return text.includes(target)
}
function applyClientFilters(raw) {
  const entries = Object.keys(columnFilters)
    .filter((k) => hasFilter(k))
    .map((k) => [k, columnFilters[k]])
  if (!entries.length) return raw
  return raw.filter((row) => entries.every(([prop, expected]) => matchRowByFilter(row, prop, expected)))
}

async function load() {
  loading.value = true
  expandedRowKeys.value = []
  try {
    const data = await props.fetch(buildParams())
    const raw = data?.list || data?.records || (Array.isArray(data) ? data : []) || []
    allRows.value = raw
    rebuildColumnOptions()
    const visibleRaw = applyClientFilters(raw)
    // 防御：el-table 把 children 视为树形子节点；后端若返回字符串 children 会触发 WeakMap 异常
    rows.value = visibleRaw.map((r, i) => {
      const base = (r && typeof r === 'object') ? r : {}
      // 序号列（seqNo）：后端按排序给出的编号优先，缺省按当前页位置补，保证序号列不空
      const seqNo = base.seqNo ?? ((query.pageNum - 1) * props.pageSize + i + 1)
      const withKey = base.__key !== undefined && base.seqNo !== undefined ? base
        : { ...base, ...(base.__key !== undefined ? {} : { __key: '__row_' + i }), seqNo }
      if (base && typeof base === 'object' && 'children' in base && !Array.isArray(base.children)) {
        const { children, ...rest } = withKey
        return { ...rest, includeCodes: children ?? base.includeCodes ?? '' }
      }
      return withKey
    })
    total.value = Number(data?.total) || rows.value.length
    loadError.value = ''
    retryLeft = 0
    if (props.defaultExpandFirst && rows.value.length) {
      const first = rows.value[0]
      const key = keyOfRow(first)
      if (key) expandedRowKeys.value = [key]
    }
  } catch (e) {
    // 失败时保留上一次的数据，不清空成「暂无数据」；提示原因并在稍后自动重试两次
    loadError.value = e?.message || e?.code || '接口异常'
    emit('load-error', e)
    if (!allRows.value.length) { rows.value = []; total.value = 0 }
    if (retryLeft < 2) {
      retryLeft++
      clearTimeout(retryTimer)
      retryTimer = setTimeout(() => { load() }, 2500)
    }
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
  // 同时把完整筛选对象透传，页面 fetch 可按需把小值域列交给后端精确过滤。
  p.filters = { ...columnFilters }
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
function toggleExpand(row) { tableRef.value?.toggleRowExpansion(row) }
function onExpandChange(row, expandedRows) {
  const expanded = Array.isArray(expandedRows) ? expandedRows.includes(row) : !!expandedRows
  const key = keyOfRow(row)
  const set = new Set(expandedRowKeys.value.map(String))
  if (expanded) {
    if (props.accordion) set.clear()
    if (key) set.add(key)
  } else set.delete(key)
  expandedRowKeys.value = [...set]
  emit('expand-change', row, expanded)
}
defineExpose({ load, rows, query, selected, columnFilters, clearAllFilters, toggleExpand, doExport })
</script>
<style scoped lang="scss">
.toolbar { display:flex; align-items:center; gap:8px; flex-wrap:wrap; background:#fff; padding:0 16px 12px; border-radius:8px; margin-bottom:12px; }
/* 左侧一组：页面按钮 + 查询 + 导出 同一行、同高对齐；右侧只留页面自定义按钮 */
.toolbar-left { display:flex; align-items:center; gap:8px; flex-wrap:wrap; min-width:0; }
.toolbar-right { display:flex; align-items:center; gap:8px; margin-left:auto; flex-wrap:wrap; }
/* 列最左边的列设置齿轮：只画一个图标，点开是列设置面板 */
.pt-gear { display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; padding:0;
  border:0; border-radius:4px; background:transparent; color:#697586; cursor:pointer; }
.pt-gear:hover { color:#1668dc; background:#f2f6fd; }
.pt-gear .el-icon { font-size:15px; }
.pager { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px 0; padding:16px; background:#fff; border-radius:8px; }
/* 分页条本身比卡片还宽时会向左溢出，把「共 n 条」挤到卡片外面；允许换行并限制在卡片内 */
.pager :deep(.el-pagination) { flex-wrap:wrap; justify-content:flex-end; row-gap:6px; max-width:100%; }
.active-filters { background:#fff; padding:10px 16px; margin-bottom:12px; border-radius:8px; display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.af-label { font-size:12px; color:#6b7280; }
.th-wrap { display:inline-flex; align-items:center; gap:4px; cursor:default; user-select:none; }
.th-wrap:not(.th-disabled) { cursor:cell; }
.th-wrap.th-clickable:not(.th-disabled) { cursor:pointer; }
.th-sort { display:inline-flex; color:#9ca3af; cursor:pointer; padding:2px; }
.th-sort:hover, .th-sort-on { color:#1668dc; }
.th-filtered { color:#1668dc; }
.th-filter-hint { color:#c0c6cf; font-size:12px; }
.th-filter-chip { display:inline-flex; align-items:center; max-width:118px; gap:2px; padding:1px 3px 1px 6px; border-radius:10px; background:#e8f3ff; color:#1668dc; font-size:11px; line-height:16px; }
.th-filter-chip-text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; cursor:help; }
.th-filter-clear { border:none; background:transparent; color:#1668dc; cursor:pointer; font-size:13px; line-height:14px; padding:0 2px; }
.th-filter-clear:hover { color:#e5484d; }
.column-filter { position:fixed; z-index:3000; width:252px; background:#fff; border:1px solid #dcdfe6; border-radius:8px; box-shadow:0 8px 28px rgba(0,0,0,.16); padding:12px; }
.cf-head { display:flex; align-items:center; justify-content:space-between; font-weight:600; font-size:13px; margin-bottom:10px; }
.cf-clear { border:none; background:transparent; color:#909399; cursor:pointer; font-size:12px; }
.cf-clear:hover { color:#1668dc; }
.cf-tip { font-size:11px; color:#9ca3af; margin-top:8px; line-height:1.5; }
.cf-sep { text-align:center; color:#9ca3af; font-size:12px; margin:6px 0; }
.cf-dd { display:flex; align-items:center; gap:8px; border:1px solid #dcdfe6; border-radius:6px; padding:6px 10px;
  font-size:12px; color:#374151; cursor:pointer; background:#fff; }
.cf-dd:hover { border-color:#c2d5f0; }
.cf-dd-on { border-color:#1668dc; box-shadow:0 0 0 2px rgba(22,104,220,.08); }
.cf-dd-text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cf-dd-arrow { flex:none; width:0; height:0; border-left:4px solid transparent; border-right:4px solid transparent;
  border-top:5px solid #909399; transition:transform .15s; }
.cf-dd-on .cf-dd-arrow { transform:rotate(180deg); }
.cf-single-search { width:100%; box-sizing:border-box; height:30px; border:1px solid #dcdfe6; border-radius:6px; padding:0 9px;
  font-size:12px; color:#374151; background:#fff; outline:none; transition:border-color .15s, box-shadow .15s; }
.cf-single-search:focus { border-color:#1668dc; box-shadow:0 0 0 2px rgba(22,104,220,.08); }
.cf-single-search::placeholder { color:#b3bac5; }
.cf-single-list { margin-top:8px; border:1px solid #ebeef5; border-radius:6px; padding:4px; max-height:168px; overflow:auto; background:#fff; }
.cf-single-item { display:flex; align-items:center; gap:8px; padding:5px 8px; border-radius:4px; font-size:12px; color:#374151; cursor:pointer; }
.cf-single-item:hover { background:#f5f8ff; }
.cf-single-item.on { background:#eef4ff; color:#1668dc; font-weight:600; }
.cf-single-text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cf-single-tick { flex:none; font-size:11px; color:#1668dc; }
.cf-single-empty { padding:12px 8px; text-align:center; color:#9ca3af; font-size:12px; }
.cf-dd-list { margin-top:6px; border:1px solid #ebeef5; border-radius:6px; padding:4px; max-height:190px; overflow:auto; background:#fff; }
.cf-check { display:flex; align-items:center; gap:8px; padding:5px 8px; border-radius:4px; font-size:12px; color:#374151; cursor:pointer; position:relative; }
.cf-check:hover { background:#f5f8ff; }
.cf-check input { position:absolute; opacity:0; width:0; height:0; pointer-events:none; }
.cf-check-box { flex:none; width:14px; height:14px; border:1px solid #c8cdd6; border-radius:3px; background:#fff; position:relative; }
.cf-check input:checked + .cf-check-box { background:#1668dc; border-color:#1668dc; }
.cf-check input:checked + .cf-check-box::after { content:''; position:absolute; left:4px; top:1px; width:3px; height:7px;
  border:2px solid #fff; border-top:0; border-left:0; transform:rotate(42deg); }
.cf-check-label { line-height:1.4; }
.cf-foot { display:flex; justify-content:flex-end; gap:8px; margin-top:12px; }
/* 加载失败空态：给出原因 + 重新加载按钮，不再只显示「暂无数据」 */
/* 列设置面板：勾选显示 + 拖动排序 */
.colset { padding:2px 2px 0; }
.colset-head { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:0 2px 8px;
  border-bottom:1px solid #eef1f6; margin-bottom:6px; }
.colset-tip { font-size:11.5px; color:#8a93a0; }
.colset-reset { border:0; background:none; padding:0; font-size:12px; color:#1668dc; cursor:pointer; }
.colset-reset:hover { text-decoration:underline; }
/* 列设置归属的操作人员条：说明这份设置只对本人生效 */
.colset-owner { display:flex; align-items:center; gap:6px; font-size:11.5px; color:#5b6472;
  background:#f4f8ff; border:1px solid #e2ebfb; border-radius:6px; padding:5px 8px; margin-bottom:8px; }
.colset-owner b { color:#1668dc; font-weight:600; }
.colset-owner-dot { width:6px; height:6px; border-radius:50%; background:#16a34a; flex:none; }
.colset-owner-name { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.colset-owner-state { margin-left:auto; color:#8a93a0; white-space:nowrap; flex:none; }
.colset-list { max-height:340px; overflow:auto; }
.colset-row { display:flex; align-items:center; gap:8px; padding:4px 6px; border-radius:6px; background:#fff;
  border:1px solid transparent; cursor:default; }
.colset-row:hover { background:#f5f8ff; }
.colset-row.colset-dragging { opacity:.5; border-color:#1668dc; background:#eef4ff; }
.colset-grip { flex:none; font-size:12px; line-height:1; color:#b6bdc8; cursor:grab; letter-spacing:-1px; user-select:none; }
.colset-grip:active { cursor:grabbing; }
.colset-row :deep(.el-checkbox) { flex:1; min-width:0; height:24px; }
.colset-row :deep(.el-checkbox__label) { font-size:12.5px; color:#374151; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.empty-retry { margin-top:10px; }
</style>
