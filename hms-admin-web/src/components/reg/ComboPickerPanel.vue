<template>
  <!-- 科室 + 组合项目选择器主体：弹窗模式与「视图替换」模式共用这一份 -->
  <div class="cp-main" :class="{ fill, 'rail-top': railTop }" ref="rootRef">
    <!-- 左：科室导航（全部 / 各科室，带条数）；窄的时候自动变成顶部一条横排 -->
    <div class="cp-rail" :style="!fill && railH && !railTop ? { height: railH + 'px' } : null">
      <div class="cp-rail-head">科室</div>
      <div class="cp-rail-list">
        <div class="cp-rail-item" :class="{ on: !curDept }" @click="pickDept('')">
          <span class="cp-rail-name">全部</span><em>{{ deptStats.all }}</em>
        </div>
        <div v-for="d in deptStats.list" :key="d.name" class="cp-rail-item" :class="{ on: curDept === d.name }"
          @click="pickDept(d.name)">
          <span class="cp-rail-name" :title="d.name">{{ d.name }}</span><em>{{ d.count }}</em>
        </div>
      </div>
    </div>
    <!-- 右：组合项目列表 -->
    <div class="cp-list" ref="listRef">
      <div class="cp-tools">
        <el-input v-model="keyword" placeholder="名称 / 简码 / 拼音码 / 科室" clearable class="cp-search" @input="debounce">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <span class="cp-tools-tip">
          共 <b>{{ total }}</b> 个组合项目 · 勾选即选中
          <el-button v-if="errMsg" link type="primary" size="small" @click="loadAll">重新加载</el-button>
        </span>
      </div>
      <div class="cp-table" ref="tableBoxRef">
        <el-table ref="tableRef" :data="pageRows" :height="fill ? '100%' : tableH" size="small" border row-key="comboCode"
          :row-class-name="rowClass" :empty-text="emptyText">
        <el-table-column width="40" align="center">
          <template #default="{ row }">
            <el-checkbox :model-value="basketSet.has(row.comboCode)"
              :disabled="alreadySet.has(row.comboCode) || sexBlocked(row)"
              @change="(v) => toggleRow(row, v)" />
          </template>
        </el-table-column>
        <el-table-column label="组合项目" :min-width="nameMin" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="cp-name" :class="{ on: basketSet.has(row.comboCode) }" @click="toggleRow(row)">{{ row.comboName }}</span>
            <span v-if="alreadySet.has(row.comboCode)" class="cp-flag on">已添加</span>
            <span v-else-if="sexBlocked(row)" class="cp-flag bad">性别不符</span>
          </template>
        </el-table-column>
        <el-table-column prop="deptName" label="科室" :width="deptW" show-overflow-tooltip>
          <template #default="{ row }"><span class="cp-dept">{{ row.deptName || '未分科' }}</span></template>
        </el-table-column>
        <el-table-column label="性别" :width="sexW" align="center">
          <template #default="{ row }">{{ sexLabelOf(row.sexFlag) }}</template>
        </el-table-column>
        <el-table-column v-if="showCode" prop="comboCode" label="编码" width="96" show-overflow-tooltip>
          <template #default="{ row }"><span class="cp-code">{{ row.comboCode }}</span></template>
        </el-table-column>
        <el-table-column label="单价" :width="priceW" align="right">
          <template #default="{ row }"><span class="cp-price">{{ money(row.price) }}</span></template>
        </el-table-column>
        </el-table>
      </div>
      <div class="cp-pager">
        <span v-if="!narrow" class="cp-pager-tip">每页 {{ rowsPerPage }} 条 · {{ curDept || '全部科室' }}</span>
        <el-pagination v-if="total > rowsPerPage" small background layout="prev, pager, next" :pager-count="narrow ? 5 : 7"
          :total="total" :page-size="rowsPerPage" :current-page="page" @current-change="onPage" />
        <span v-else class="cp-pager-tip">共 {{ total }} 条</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { regApi, money } from '@/utils/reg'
import { dupByItemCode, dupBlockHtml } from '@/utils/comboDup'
import { cmpText, cmpCombo } from '@/utils/sortText'

const props = defineProps({
  /** 每次打开（true）时清空已选并重新拉数据 */
  visible: { type: Boolean, default: true },
  alreadyCodes: { type: Array, default: () => [] },
  loadCombos: { type: Function, default: null },
  /** 受检人性别：'1' 男 / '2' 女；传入后与其性别冲突的组合置灰且不可选 */
  sexFlag: { type: String, default: '' },
  /** true = 高度铺满父容器（视图替换模式）；false = 按视口算高度（弹窗模式） */
  fill: { type: Boolean, default: false },
  /** 打开时预置勾选（视图替换切换页签后回显） */
  initialBasket: { type: Array, default: () => [] },
  /** 勾选组合时校验明细重复：与已选组合存在相同「体检项目编号」则弹提醒并阻止加入（不看名称） */
  dupCheck: { type: Boolean, default: false },
  /** 额外参与重复校验的组合（[{comboCode, comboName}]，如套餐里已添加的组合） */
  dupExtra: { type: Array, default: () => [] }
})
const emit = defineEmits(['confirm', 'change'])

const keyword = ref('')
const curDept = ref('')
const allCombos = ref([])
const basket = ref((props.initialBasket || []).map((x) => ({ ...x })))
const page = ref(1)
const loading = ref(false)
const errMsg = ref('')
let timer = null
const alreadySet = computed(() => new Set(props.alreadyCodes))
const basketSet = computed(() => new Set(basket.value.map((x) => x.comboCode)))
const basketSum = computed(() => basket.value.reduce((a, b) => a + Number(b.price || 0), 0))

/* ===== 组合明细缓存 + 重复明细校验（按体检项目编号判定，编号相同才提醒并阻止加入） ===== */
const subsCache = new Map()
async function subsOf(code) {
  const key = String(code || '')
  if (subsCache.has(key)) return subsCache.get(key)
  let arr = []
  try {
    const list = (await regApi.comboSubs(key)) || []
    arr = (list || []).map((i) => ({
      code: String(i.subCode ?? i.code ?? i.itemCode ?? '').trim(),
      name: i.subName || i.name || ''
    })).filter((i) => i.code)
  } catch (e) { arr = [] }
  subsCache.set(key, arr)
  return arr
}
/** 待加组合与「已勾选 + dupExtra 里的组合」按体检项目编号重复的：返回冲突块 */
async function dupHits(code, name) {
  const others = [
    ...basket.value.map((b) => ({ comboCode: String(b.comboCode), comboName: b.comboName || String(b.comboCode) })),
    ...(props.dupExtra || []).map((b) => ({ comboCode: String(b.comboCode), comboName: b.comboName || String(b.comboCode) }))
  ]
  const all = [{ comboCode: String(code), comboName: name || String(code) }, ...others]
  const blocked = await dupByItemCode(all, subsOf)
  // 只关心「待加的这个组合」和谁重复
  return blocked.filter((b) => b.comboCode === String(code))
}
function showDupTip(blocked) {
  ElMessageBox.alert(dupBlockHtml(blocked), '组合项目明细重复（按体检项目编号）',
    { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' }).catch(() => {})
}
// 勾选变化实时回传父组件（父页面顶部/底部「已选 N 项 · 合计」靠它刷新）
watch([basket, basketSum], () => {
  emit('change', { count: basket.value.length, sum: basketSum.value })
}, { deep: true, immediate: true })

// 高度：表头/行高实测后取整行，避免最后一行被切半
const rootRef = ref(null)
const listRef = ref(null)
const tableRef = ref(null)
const tableBoxRef = ref(null)
const headerH = ref(33)
const rowH = ref(33)
const vpHeight = ref(typeof window !== 'undefined' ? window.innerHeight : 900)
const vpWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1400)
const rootH = ref(0)
const tableH = ref(420)
const rowsPerPage = ref(13)
const railH = ref(0)
let ro = null

/** 弹窗模式的表格目标高度（按视口算，避免弹窗超出屏幕） */
function baseH() {
  return Math.max(240, Math.min(560, vpHeight.value - 300))
}
/** 表格可用高度：铺满模式量表格容器（flex 撑满，最准），弹窗模式按视口高度算 */
function fitRows() {
  nextTick(() => {
    const box = listRef.value
    const root = tableRef.value?.$el
    if (root) {
      const th = root.querySelector('.el-table__header th')
      const tr = root.querySelector('.el-table__body tr')
      if (th) { const h = th.getBoundingClientRect().height; if (h > 16) headerH.value = h }
      if (tr) { const h = tr.getBoundingClientRect().height; if (h > 16) rowH.value = h }
    }
    let avail
    if (props.fill) {
      avail = Math.max(160, tableBoxRef.value?.clientHeight || 0)
    } else {
      const railTopH = railTop.value
        ? (rootRef.value?.querySelector('.cp-rail')?.getBoundingClientRect().height || 0) + 8
        : 0
      avail = Math.max(160, baseH() - railTopH)
    }
    const n = Math.max(3, Math.floor((avail - headerH.value) / rowH.value))
    if (n !== rowsPerPage.value) rowsPerPage.value = n
    if (!props.fill) tableH.value = Math.round(headerH.value + n * rowH.value)
    nextTick(() => {
      if (railTop.value) { railH.value = 0; return }
      const tH = box?.querySelector('.cp-tools')?.getBoundingClientRect().height || 0
      railH.value = props.fill
        ? Math.round((listRef.value?.clientHeight || 0) + 0) || Math.round(tableH.value + tH)
        : Math.round(tableH.value + tH)
    })
  })
}
const narrow = computed(() => cw.value > 0 && cw.value < 430)
/** 表格区域实测宽度：列宽按它自适应，避免编码/单价被挤出可视区（要横向滚动才能看全） */
const cw = ref(0)
/** 面板整体宽度：窄于 600 时科室导航改到顶部横排，把宽度全留给表格，避免单价被裁 */
const pw = ref(0)
const railTop = computed(() => pw.value > 0 && pw.value < 600)
const showCode = computed(() => cw.value === 0 || cw.value >= 600)
const nameMin = computed(() => (cw.value >= 760 ? 200 : cw.value >= 560 ? 170 : 132))
const deptW = computed(() => (cw.value >= 620 ? 92 : cw.value >= 470 ? 74 : 66))
const sexW = computed(() => (cw.value >= 620 ? 62 : 60))
const priceW = computed(() => (cw.value >= 620 ? 96 : 90))
const onVpResize = () => {
  vpHeight.value = window.innerHeight
  vpWidth.value = window.innerWidth
  if (rootRef.value) rootH.value = rootRef.value.clientHeight
  fitRows()
  const maxPage = Math.max(1, Math.ceil(total.value / rowsPerPage.value))
  if (page.value > maxPage) page.value = maxPage
}
onMounted(() => {
  window.addEventListener('resize', onVpResize)
  if (rootRef.value) {
    rootH.value = rootRef.value.clientHeight
    pw.value = rootRef.value.clientWidth
    ro = new ResizeObserver(() => {
      const h = rootRef.value?.clientHeight || 0
      const p = rootRef.value?.clientWidth || 0
      const w = listRef.value?.clientWidth || 0
      const sizeChanged = Math.abs(h - rootH.value) > 2 || Math.abs(p - pw.value) > 2
      const colChanged = Math.abs(w - cw.value) > 2
      rootH.value = h; pw.value = p; cw.value = w
      if (sizeChanged || colChanged) fitRows()
    })
    ro.observe(rootRef.value)
    if (listRef.value) ro.observe(listRef.value)
    if (tableBoxRef.value) ro.observe(tableBoxRef.value)
  }
  if (listRef.value) cw.value = listRef.value.clientWidth
  fitRows()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onVpResize)
  if (ro) { ro.disconnect(); ro = null }
})

/** 组合 sex_flag：''/null/'0' 不限；'1' 男；'2' 女 */
function sexBlocked(r) {
  const me = props.sexFlag
  const lim = r && r.sexFlag != null ? String(r.sexFlag) : ''
  if (!me || !lim || lim === '0') return false
  return lim !== String(me)
}
function sexLabelOf(code) { return String(code) === '1' ? '男' : String(code) === '2' ? '女' : '不限' }
function rowClass({ row }) {
  if (sexBlocked(row)) return 'cp-sexbad'
  return basketSet.value.has(row.comboCode) ? 'cp-picked' : ''
}

/** 全部组合项目一次拉齐（关键词、科室都在前端筛，切科室不用再等接口） */
async function loadAll() {
  loading.value = true
  errMsg.value = ''
  const SIZE = 100 // 后端分页 size 上限 100
  const base = { keyword: '', deptId: '', current: 1, size: SIZE }
  try {
    const call = (p) => (props.loadCombos ? props.loadCombos(p) : regApi.combos(p))
    const first = await call(base)
    let recs = first?.records || []
    const tot = Number(first?.total || recs.length)
    // 剩余页并行拉取，6 页约 0.4s（串行要 2s）
    const pages = Math.min(24, Math.ceil(tot / SIZE))
    if (recs.length && pages > 1) {
      const rest = await Promise.all(
        Array.from({ length: pages - 1 }, (_, i) => call({ ...base, current: i + 2 }).catch(() => null))
      )
      for (const rr of rest) if (rr?.records?.length) recs = recs.concat(rr.records)
    }
    const seen = new Set()
    allCombos.value = recs.filter((c) => {
      const k = c.comboCode || c.id
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    if (!allCombos.value.length) errMsg.value = '后端没有返回组合项目，可点「重新加载」再试'
  } catch (e) {
    allCombos.value = []
    errMsg.value = `组合项目加载失败：${e?.message || e || '未知错误'}`
  } finally {
    loading.value = false
    fitRows()
  }
}

const emptyText = computed(() => {
  if (loading.value) return '正在加载组合项目…'
  if (errMsg.value) return errMsg.value
  return '没有匹配的组合项目'
})

/** 左侧科室导航：全部 + 各科室条数（按科室名 zh 排序） */
const deptStats = computed(() => {
  const m = new Map()
  for (const c of allCombos.value) {
    const k = c.deptName || '未分科'
    m.set(k, (m.get(k) || 0) + 1)
  }
  const list = [...m.entries()].map(([name, count]) => ({ name, count }))
    .sort((a, b) => cmpText(a.name, b.name))
  return { all: allCombos.value.length, list }
})

/** 表格数据：左侧科室 + 关键词过滤后按「科室 + 组合项目编码」排平 */
const flat = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const list = []
  for (const c of allCombos.value) {
    if (curDept.value && (c.deptName || '未分科') !== curDept.value) continue
    if (kw) {
      const hay = `${c.comboName || ''} ${c.comboCode || ''} ${c.shortCode || ''} ${c.pinyin || ''} ${c.pyCode || ''} ${c.deptName || ''}`.toLowerCase()
      if (!hay.includes(kw)) continue
    }
    list.push(c)
  }
  return list.sort(cmpCombo)
})
const total = computed(() => flat.value.length)
const pageRows = computed(() => flat.value.slice((page.value - 1) * rowsPerPage.value, page.value * rowsPerPage.value))

function pickDept(name) { curDept.value = name; page.value = 1; fitRows() }
function onPage(p) { page.value = p; fitRows() }
function debounce() { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; fitRows() }, 260) }

async function toggleRow(c, forced) {
  if (sexBlocked(c)) { ElMessage.error(`「${c.comboName}」限${sexLabelOf(c.sexFlag)}，与受检人性别不符，不能添加`); return }
  if (alreadySet.value.has(c.comboCode)) { ElMessage.warning('该组合项目已添加，不可重复添加'); return }
  const k = basket.value.findIndex((x) => x.comboCode === c.comboCode)
  const want = forced === undefined ? k < 0 : !!forced
  if (want && k < 0) {
    if (props.dupCheck) {
      const hits = await dupHits(c.comboCode, c.comboName)
      if (hits.length) { showDupTip(hits); return }
    }
    basket.value.push({ ...c })
  } else if (!want && k >= 0) basket.value.splice(k, 1)
  // 立即把已选数量/合计同步给外层：只靠 watch(basketSum) 时，勾一个 0 元组合（合计不变）不会触发，
  // 外层按钮一直停在「确定并带回（0）」且禁用，点下去就像没反应
  emitChange()
}
function emitChange() {
  emit('change', { count: basket.value.length, sum: basketSum.value })
}
function confirm() {
  if (!basket.value.length) { ElMessage.warning('还没有勾选组合项目'); return }
  emit('confirm', basket.value.slice())
  basket.value = []
}
function reset() {
  basket.value = (props.initialBasket || []).map((x) => ({ ...x }))
  keyword.value = ''; curDept.value = ''; page.value = 1
  loadAll()
}

watch(() => props.visible, (v) => { if (v) reset() }, { immediate: true })

defineExpose({ basket, basketSum, confirm, reset, reload: loadAll })
</script>

<style scoped>
.cp-main { display: grid; grid-template-columns: 168px minmax(0, 1fr); gap: 12px; min-width: 0; align-items: start; }
/* 铺满模式：改成 flex，让表格吃掉剩余高度（不用算像素）；窄时导航横排到顶部 */
.cp-main.fill { height: 100%; display: flex; gap: 12px; align-items: stretch; }
.cp-main.fill .cp-rail { flex: 0 0 168px; min-height: 0; }
.cp-main.fill.rail-top { flex-direction: column; gap: 8px; }
.cp-main.fill.rail-top .cp-rail { flex: 0 0 auto; }
.cp-main.fill .cp-list { display: flex; flex-direction: column; height: 100%; min-height: 0; flex: 1 1 auto; }
.cp-main.fill .cp-table { flex: 1 1 auto; min-height: 0; }
.cp-main.fill .cp-tools, .cp-main.fill .cp-pager { flex: 0 0 auto; }
.cp-table { min-width: 0; }
.cp-rail { border: 1px solid #e6edf5; border-radius: 8px; background: #fbfdff; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }
.cp-rail-head { font-size: 12px; font-weight: 600; color: #64748b; padding: 8px 12px 6px; flex: 0 0 auto; }
.cp-rail-list { overflow-y: auto; padding: 0 6px 6px; min-height: 0; }
.cp-rail-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 30px; padding: 0 8px; border-radius: 6px; cursor: pointer; font-size: 13px; color: #33475b; }
.cp-rail-item:hover { background: #f1f6fc; }
.cp-rail-item.on { background: #e8f1fd; color: #1d64b8; font-weight: 600; }
.cp-rail-name { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.cp-rail-item em { font-style: normal; font-size: 12px; color: #94a3b8; }
.cp-rail-item.on em { color: #1d64b8; }
.cp-list { min-width: 0; }
.cp-tools { display: flex; align-items: center; gap: 12px; padding: 2px 0 8px; }
.cp-tools .cp-search { flex: 0 1 300px; min-width: 150px; }
.cp-tools-tip { margin-left: auto; font-size: 12px; color: #94a3b8; white-space: nowrap; }
.cp-tools-tip b { color: #1f2d3d; font-variant-numeric: tabular-nums; }
.cp-dept { color: #64748b; }
.cp-code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; color: #8a9bb0; }
.cp-price { color: #1d64b8; font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
.cp-name { cursor: pointer; }
.cp-name:hover { color: #1d64b8; text-decoration: underline; text-underline-offset: 2px; }
.cp-name.on { color: #1d64b8; font-weight: 600; }
.cp-flag { margin-left: 6px; font-size: 11px; padding: 0 5px; border-radius: 4px; line-height: 16px; display: inline-block; }
.cp-flag.on { color: #1d64b8; background: #eef5fd; }
.cp-flag.bad { color: #c94242; background: #fdeeee; }
:deep(.cp-sexbad) td { color: #b6bcc4; }
:deep(.cp-sexbad) .cp-price, :deep(.cp-sexbad) .cp-code { color: #b6bcc4; }
:deep(.cp-picked) td { background: #f5faff; }
:deep(.cp-picked) td:first-child { box-shadow: inset 3px 0 0 #1d64b8; }
:deep(.el-table .el-table__cell) { vertical-align: middle; }
:deep(.el-table td.el-table__cell .cell) { line-height: 20px; white-space: nowrap; }
:deep(.el-table--small .el-table__cell) { padding: 4px 8px; }
:deep(.el-table .el-checkbox) { height: 20px; }
:deep(.el-table th.el-table__cell) { background: #f7fafc; color: #64748b; font-weight: 500; }
:deep(.el-table th.el-table__cell .cell) { white-space: nowrap; }
:deep(.el-table .el-table__row:hover > td) { background: #f4f9ff !important; }
.cp-pager { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 2px 4px; flex-wrap: nowrap; min-width: 0; }
.cp-pager-tip { font-size: 12px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
:deep(.cp-pager .el-pagination) { flex: 0 0 auto; }
/* 面板偏窄（如 800 宽窗口 + 左侧菜单）：科室导航横排到顶部，宽度全留给表格，单价/性别不再被裁 */
.cp-main.rail-top { grid-template-columns: minmax(0, 1fr); gap: 8px; }
.cp-main.rail-top .cp-rail { flex-direction: row; align-items: center; height: auto !important; overflow: hidden; }
.cp-main.rail-top .cp-rail-head { display: none; }
.cp-main.rail-top .cp-rail-list { display: flex; gap: 4px; overflow-x: auto; padding: 4px 6px; flex: 1 1 auto; }
.cp-main.rail-top .cp-rail-item { flex: 0 0 auto; gap: 6px; height: 26px; }
@media (max-width: 760px) {
  .cp-main { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .cp-rail { flex-direction: row; align-items: center; overflow-x: auto; height: auto !important; }
  .cp-rail-head { display: none; }
  .cp-rail-list { display: flex; gap: 4px; overflow: visible; padding: 4px 6px; }
  .cp-rail-item { flex: 0 0 auto; gap: 6px; }
}
</style>
