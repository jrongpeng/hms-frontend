<template>
  <div class="page">
    <!-- 唯一主表格：下方明细全部收进每行的展开子表格 -->
    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" actions action-width="300"
      storage-key="hms-cols-inspect" expandable selectable clickFilter
      @selection-change="onSelectionChange" @expand-change="onExpandChange">
      <template #toolbar>
        <div class="print-group">
          <el-button type="primary" :icon="Printer" :loading="previewPrinting" :disabled="!selectedRows.length || !printTypes.length"
            @click="doPrint">打印<span v-if="printTypes.length" class="print-count">{{ printTypes.length }}</span></el-button>
          <el-popover v-model:visible="printMenuVisible" placement="bottom-end" :width="210" trigger="click" popper-class="print-type-popover">
            <template #reference>
              <el-button type="primary" class="print-caret" :icon="CaretBottom" title="选择打印单据类型" />
            </template>
            <div class="print-type-title">选择单据类型（可多选）</div>
            <el-checkbox-group v-model="printTypes" class="print-type-list">
              <el-checkbox v-for="t in printTypeOptions" :key="t.value" :value="t.value">{{ t.label }}</el-checkbox>
            </el-checkbox-group>
            <div class="print-type-foot">
              <el-button link type="primary" size="small" @click="printTypes = printTypeOptions.map(x => x.value)">全选</el-button>
              <el-button link size="small" @click="printTypes = []">清空</el-button>
            </div>
          </el-popover>
        </div>
        <span class="print-tip">已选 {{ selectedRows.length }} 人 · {{ printTypeLabel }}</span>
        <el-checkbox v-model="todayOnly" @change="reload">仅看今天登记</el-checkbox>
        <span class="today-count">今日登记 {{ todayCount }} 人</span>
        <el-button :icon="RefreshRight" @click="reload">刷新</el-button>
        <el-button :icon="RefreshLeft" @click="resetFilters">重置</el-button>
      </template>
      <template #col-name="{ row }"><span class="person-name" :style="{ color: colorOfRow(row) }">{{ row.name }}</span></template>
      <template #col-statusText="{ row }"><el-tag size="small" :style="{ color: colorOfRow(row), borderColor: colorOfRow(row) }" effect="plain">{{ row.statusText }}</el-tag></template>
      <template #actions="{ row }">
        <el-button v-if="!row.examDate" link type="success" size="small" @click="confirmArrival(row)">来检确认</el-button>
        <el-button link type="primary" size="small" @click="openDetail(row, 'combo')">组合项目</el-button>
        <el-button link type="primary" size="small" @click="openDetail(row, 'settle')">结算收费</el-button>
        <el-button link type="primary" size="small" @click="openDetail(row, 'result')">检项结果</el-button>
      </template>

      <template #expand="{ row }">
        <div class="detail-wrap">
          <el-tabs v-model="activeTab[row.visitNo]" class="detail-tabs" @tab-click="() => {}">
            <el-tab-pane label="所选组合项目" name="combo">
              <div class="detail-head">
                <span class="detail-title">{{ row.name || '-' }}（{{ row.visitNo }}）· 本次所选组合项目</span>
                <el-button link type="primary" size="small" @click="loadDetail(row.visitNo, true)">刷新</el-button>
              </div>
              <el-table :data="panelOf(row.visitNo).combos" border size="small" v-loading="panelOf(row.visitNo).loading"
                max-height="280">
                <el-table-column prop="comboCode" label="组合编码" width="110" />
                <el-table-column prop="comboName" label="组合名称" min-width="150" show-overflow-tooltip />
                <el-table-column prop="deptName" label="科室" width="104" show-overflow-tooltip />
                <el-table-column label="状态" width="76" align="center">
                  <template #default="{ row: r }">
                    <span class="combo-status" :class="'st-' + (r.status ?? '0')">{{ r.statusName || statusText(r.status) }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="原价" width="100" align="right">
                  <template #default="{ row: r }"><span class="num">{{ money(r.originPrice) }}</span></template>
                </el-table-column>
                <el-table-column label="折扣" width="74" align="right">
                  <template #default="{ row: r }"><span class="num">{{ fmtDiscount(r.discount) }}</span></template>
                </el-table-column>
                <el-table-column label="折扣价" width="100" align="right">
                  <template #default="{ row: r }"><span class="num strong">{{ money(r.finalPrice ?? r.unitPrice) }}</span></template>
                </el-table-column>
                <el-table-column prop="qty" label="数量" width="62" align="center" />
                <template #empty><div class="empty-tip">该体检号暂无组合项目</div></template>
              </el-table>
            </el-tab-pane>

            <el-tab-pane name="settle">
              <template #label>
                结算收费
                <el-tag size="small" :type="hasPaid(row.visitNo) ? 'success' : 'warning'" effect="plain" class="ml4">
                  {{ hasPaid(row.visitNo) ? '已付费' : '未付费' }}
                </el-tag>
              </template>
              <div class="detail-head">
                <span class="detail-title">{{ row.name || '-' }}（{{ row.visitNo }}）· 结算收费</span>
                <el-button link type="primary" size="small" @click="loadDetail(row.visitNo, true)">刷新</el-button>
              </div>
              <el-table :data="panelOf(row.visitNo).settlements" border size="small"
                v-loading="panelOf(row.visitNo).loading" max-height="280">
                <el-table-column prop="settlementNo" label="结算编号" width="150" show-overflow-tooltip />
                <el-table-column label="应收金额" width="100" align="right">
                  <template #default="{ row: r }"><span class="num">{{ money(r.receivable) }}</span></template>
                </el-table-column>
                <el-table-column label="实收金额" width="100" align="right">
                  <template #default="{ row: r }"><span class="num strong">{{ money(r.received) }}</span></template>
                </el-table-column>
                <el-table-column label="折扣率" width="86" align="right">
                  <template #default="{ row: r }"><span class="num">{{ Number(r.discountRate ?? 100).toFixed(2) }}%</span></template>
                </el-table-column>
                <el-table-column label="结算时间" width="150">
                  <template #default="{ row: r }">{{ fmtTime(r.settleTime) }}</template>
                </el-table-column>
                <el-table-column label="是否付费" width="92" align="center">
                  <template #default="{ row: r }">
                    <el-tag size="small" :type="r.reversed ? 'info' : (r.paid ? 'success' : 'warning')" effect="plain">
                      {{ r.reversed ? '已退费' : (r.paid ? '是' : '否') }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="付费时间" width="150">
                  <template #default="{ row: r }">{{ fmtTime(r.payTime) }}</template>
                </el-table-column>
                <el-table-column label="操作（正/逆）" width="176" align="center">
                  <template #default="{ row: r }">
                    <el-button link type="primary" size="small" :disabled="hasPaid(row.visitNo) || r.reversed" @click="doPay(row.visitNo, r)">正操作·收费</el-button>
                    <el-button link type="danger" size="small" :disabled="!r.paid || r.reversed" @click="doReverse(row.visitNo)">逆操作·退费</el-button>
                  </template>
                </el-table-column>
                <template #empty><div class="empty-tip">该体检号暂无结算记录</div></template>
              </el-table>
              <div class="settle-tip">正操作 = 按应收金额收费并记录付费时间；逆操作 = 退费反结算，恢复为未付费。</div>
            </el-tab-pane>

            <el-tab-pane name="result">
              <template #label>
                检项结果
                <el-tag size="small" type="info" effect="plain" class="ml4">{{ panelOf(row.visitNo).results.length }}</el-tag>
              </template>
              <div class="detail-head">
                <span class="detail-title">{{ row.name || '-' }}（{{ row.visitNo }}）· 检项结果</span>
                <el-button link type="primary" size="small" @click="$router.push({ path: '/dept-result', query: { visitNo: row.visitNo } })">去科室录结果 →</el-button>
                <el-button link type="primary" size="small" @click="loadDetail(row.visitNo, true)">刷新</el-button>
              </div>
              <el-table :data="panelOf(row.visitNo).results" border size="small" max-height="280"
                v-loading="panelOf(row.visitNo).loading">
                <el-table-column prop="deptName" label="科室" width="100" />
                <el-table-column prop="itemName" label="项目名称" min-width="150">
                  <template #default="s"><span :class="{ entered: s.row.entered }">{{ s.row.itemName }}</span></template>
                </el-table-column>
                <el-table-column prop="rawText" label="原始文本" width="140">
                  <template #default="s"><span :class="{ abnormal: s.row.abnormal && s.row.abnormal !== '正常' }">{{ s.row.rawText || '' }}</span></template>
                </el-table-column>
                <el-table-column prop="unit" label="单位" width="100" />
                <el-table-column prop="refRange" label="参考区间" width="130" />
                <el-table-column prop="abnormal" label="判定" width="110">
                  <template #default="s"><el-tag v-if="s.row.entered && s.row.abnormal && s.row.abnormal !== '正常'" size="small" type="danger">{{ s.row.abnormal }}</el-tag><span v-else-if="s.row.entered">正常</span><span v-else>-</span></template>
                </el-table-column>
                <el-table-column prop="level" label="阳性等级" width="100">
                  <template #default="s"><el-tag v-if="s.row.level" size="small" :type="s.row.level === 'A' || s.row.level === 'B' ? 'danger' : 'warning'">{{ s.row.level }}</el-tag></template>
                </el-table-column>
              </el-table>
            </el-tab-pane>
          </el-tabs>
        </div>
      </template>
    </ProTable>

    <!-- 单据预览（不写打印任务） -->
    <el-dialog v-model="previewVisible" :title="`单据预览 · ${printTypeLabel}`" width="900px" top="4vh"
      class="slip-preview-dlg">
      <div class="preview-toolbar">
        <span class="preview-tip">共 {{ previewCount }} 份单据（{{ printTypeLabel }}）· 仅预览，不生成打印任务</span>
        <el-button type="primary" :icon="Printer" :loading="previewPrinting" @click="doPreviewPrint">打印预览内容</el-button>
      </div>
      <iframe v-if="previewPdfUrl" :src="previewPdfUrl" class="preview-frame" title="单据 PDF 预览"></iframe>
      <el-empty v-else description="未生成 PDF 预览" :image-size="60" />
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="failDrawer" title="解析失败汇总" size="520px">
      <el-alert type="info" :closable="false" title="解析失败不阻塞业务，已降级为文本匹配，可在科室录结果页人工修正" />
      <el-table :data="failed" border class="fail-table">
        <el-table-column prop="deptName" label="科室" width="100" />
        <el-table-column prop="itemName" label="项目" min-width="140" />
        <el-table-column prop="rawText" label="原始文本" min-width="140" />
        <el-table-column prop="refRange" label="区间表达式" width="140" />
      </el-table>
    </el-drawer>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onBeforeUnmount } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { RefreshRight, RefreshLeft, Printer, CaretBottom } from '@element-plus/icons-vue'
import ProTable from '@/components/ProTable.vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'
import { money } from '@/utils/md'
import { buildPreviewPdfBlob } from '@/utils/slipPreview'
import { pdfUrl, revokePdfUrl, printPdfBlob } from '@/utils/pdfTemplate'
import { colorOfRow, initStatusDict } from '@/utils/personStatus'
import { sortCombos } from '@/utils/sortText'

const tableRef = ref()
const todayOnly = ref(true)
const todayCount = ref(0)
const failDrawer = ref(false)
const panels = reactive({})
const activeTab = reactive({})
const expandedKeys = reactive({})
const selectedRows = ref([])
const printMenuVisible = ref(false)
const printTypeOptions = [
  { value: 1, label: '导检单' },
  { value: 2, label: '条码单' },
  { value: 4, label: '检查单' },
  { value: 6, label: '电子申请单' }
]
const printTypes = ref([1])
const printTypeLabel = computed(() => printTypeOptions.filter((t) => printTypes.value.includes(t.value)).map((t) => t.label).join('、') || '未选单据类型')
const previewVisible = ref(false)
const previewPdfUrl = ref('')
const previewPdfBlob = ref(null)
const previewPrinting = ref(false)
const previewCount = computed(() => selectedRows.value.length * printTypes.value.length)
function onSelectionChange(rows) { selectedRows.value = rows || [] }

const statusText = (v) => ({ '0': '未检', '1': '已检', '2': '弃检' }[String(v ?? '0')] || '未检')
const fmtTime = (v) => (v ? String(v).replace('T', ' ').slice(0, 19) : '-')
const fmtDiscount = (v) => {
  const n = Number(v ?? 1)
  if (!Number.isFinite(n)) return '-'
  return n <= 1 ? n.toFixed(2) : (n / 100).toFixed(2)
}
const emptyPanel = () => ({ combos: [], settlements: [], results: [], loading: false })
function panelOf(visitNo) {
  if (!panels[visitNo]) panels[visitNo] = emptyPanel()
  return panels[visitNo]
}
const hasPaid = (visitNo) => panelOf(visitNo).settlements.some((s) => s.paid && !s.reversed)
const failed = computed(() => Object.values(panels).flatMap((p) => p.results).filter((r) => r.abnormal === '未解析'))

const columns = [
  { prop: 'visitNo', label: '体检号', width: 175, search: true, filterType: 'range' },
  { prop: 'name', label: '姓名', width: 100, search: true },
  { prop: 'gender', label: '性别', width: 70, filterOptions: ['男', '女'] },
  { prop: 'age', label: '年龄', width: 70 },
  { prop: 'orgName', label: '单位名称', minWidth: 160, search: true },
  { prop: 'packageName', label: '套餐名称', minWidth: 140, search: true },
  { prop: 'registerDate', label: '登记日期', width: 130, filterType: 'date' },
  { prop: 'examDate', label: '体检日期', width: 130, filterType: 'date' },
  { prop: 'statusText', label: '状态', width: 100 },
  { prop: 'campusName', label: '院区', width: 110, filterOptions: ['总院区', '东院区', '西院区'] },
  { prop: 'checkinTime', label: '到检时间', width: 170 }
]

async function listInspect(params) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const list = await v2Api.inspectList(params)
      if (Array.isArray(list)) return list
    } catch (e) { /* 重试 */ }
  }
  return []
}
async function fetch(params = {}) {
  // ProTable 列头筛选：range/date 已被 buildParams 拆成 xxxStart/xxxEnd
  const filters = {
    keyword: params.keyword || '',
    visitNo: Array.isArray(params.visitNo) ? '' : (params.visitNo || ''),
    name: params.name || '',
    gender: params.gender || '',
    statusText: params.statusText || '',
    campusName: params.campusName || '',
    orgName: params.orgName || '',
    packageName: params.packageName || '',
    visitNoStart: params.visitNoStart || '',
    visitNoEnd: params.visitNoEnd || '',
    examDateStart: params.examDateStart || '',
    examDateEnd: params.examDateEnd || '',
    registerDateStart: params.registerDateStart || '',
    registerDateEnd: params.registerDateEnd || ''
  }
  const hasRange = !!(filters.visitNo || filters.visitNoStart || filters.visitNoEnd ||
    filters.examDateStart || filters.examDateEnd ||
    filters.registerDateStart || filters.registerDateEnd)
  const query = { ...filters, todayOnly: hasRange ? false : todayOnly.value }
  const list = await listInspect(query)
  const all = await listInspect({ keyword: '', todayOnly: true })
  todayCount.value = all.length
  return { list, total: list.length }
}
function reload() { tableRef.value?.load?.() }
function resetFilters() {
  todayOnly.value = true
  tableRef.value?.clearAllFilters?.() // 内部 load() 会用已重置的 todayOnly 重新加载
  ElMessage.success('已清空所有筛选条件')
  logAction('inspect', 'inspect.filter.reset', '重置：清空所有列头筛选条件')
}

async function doPrint() {
  if (!selectedRows.value.length) return ElMessage.warning('请先勾选要预览单据的人员')
  if (!printTypes.value.length) return ElMessage.warning('请先选择单据类型')
  previewPrinting.value = true
  printMenuVisible.value = false
  try {
    const persons = selectedRows.value.map((r) => ({
      visitNo: r.visitNo, name: r.name, gender: r.gender, age: r.age,
      idCard: r.idCard || '', phone: r.phone || '', orgName: r.orgName || '',
      packageName: r.packageName || '', campusName: r.campusName || '', examDate: r.examDate || ''
    }))
    const blob = await buildPreviewPdfBlob(persons, printTypes.value.slice())
    if (!blob) return ElMessage.warning('未生成可预览的单据内容')
    revokePdfUrl(previewPdfUrl.value)
    previewPdfBlob.value = blob
    previewPdfUrl.value = pdfUrl(blob)
    previewVisible.value = true
    logAction('inspect', 'inspect.print.preview', `PDF 模板预览 ${selectedRows.value.length} 人单据：${printTypeLabel.value}`)
  } catch (e) {
    ElMessage.error(e?.message || 'PDF 单据预览生成失败')
  } finally { previewPrinting.value = false }
}
async function doPreviewPrint() {
  if (!previewPdfBlob.value) return
  previewPrinting.value = true
  try {
    await printPdfBlob(previewPdfBlob.value, `单据预览-${printTypeLabel.value}`)
    logAction('inspect', 'inspect.print.doprint', `打印 PDF 预览单据：${printTypeLabel.value}`)
  } catch (e) { ElMessage.error(e?.message || '打印失败') }
  finally { previewPrinting.value = false }
}
onBeforeUnmount(() => revokePdfUrl(previewPdfUrl.value))

async function confirmArrival(row) {
  if (!row?.visitNo) return
  try {
    const r = await v2Api.examDateConfirm({ visitNo: row.visitNo, source: 'ARRIVE_CONFIRM' })
    row.examDate = r?.examDate || ''
    row.statusText = '在检'
    row.personStatus = '20'
    ElMessage.success(`来检确认成功，体检日期 ${r?.examDate || '已更新'}`)
    logAction('inspect', 'inspect.arrive.confirm', `来检确认：${row.visitNo}`)
    reload()
  } catch (e) { ElMessage.error(e?.message || '来检确认失败') }
}

function onExpandChange(row, expanded) {
  expandedKeys[row.visitNo] = expanded
  if (expanded) loadDetail(row.visitNo)
}
function openDetail(row, tab) {
  activeTab[row.visitNo] = tab
  if (!expandedKeys[row.visitNo]) tableRef.value?.toggleExpand?.(row)
  else loadDetail(row.visitNo)
}
async function loadDetail(visitNo, force = false) {
  if (!visitNo) return
  const p = panelOf(visitNo)
  if (p.loading) return
  p.loading = true
  try {
    const [cs, ss, rs] = await Promise.all([
      v2Try(v2Api.inspectCombos(visitNo), []),
      v2Try(v2Api.inspectSettlements(visitNo), []),
      v2Try(v2Api.deptResultVisitItems(visitNo), [])
    ])
    p.combos = sortCombos(Array.isArray(cs) ? cs : [])
    p.settlements = Array.isArray(ss) ? ss : []
    p.results = Array.isArray(rs) ? rs : []
  } finally { p.loading = false }
}

async function doPay(visitNo, row) {
  if (!visitNo) return
  try {
    await ElMessageBox.confirm(`确认收取 ${money(row.receivable)}？`, '正操作 · 收费结算',
      { type: 'info', confirmButtonText: '确认收费', cancelButtonText: '取消' })
  } catch (e) { return }
  try {
    const r = await v2Api.inspectSettlementPay({ visitNo, amount: row.receivable, payType: '1' })
    panelOf(visitNo).settlements = Array.isArray(r?.settlements) ? r.settlements : panelOf(visitNo).settlements
    ElMessage.success('收费成功，已记录付费时间')
    logAction('inspect', 'inspect.settlement.pay', `正操作收费：${visitNo}，应收 ${row.receivable}`)
  } catch (e) { ElMessage.error(e?.message || '收费失败') }
}
async function doReverse(visitNo) {
  if (!visitNo) return
  try {
    await ElMessageBox.confirm('确认执行退费（逆操作）？退费后恢复为未付费。', '逆操作 · 退费反结算',
      { type: 'warning', confirmButtonText: '确认退费', cancelButtonText: '取消' })
  } catch (e) { return }
  try {
    const r = await v2Api.inspectSettlementReverse({ visitNo })
    panelOf(visitNo).settlements = Array.isArray(r?.settlements) ? r.settlements : panelOf(visitNo).settlements
    ElMessage.success('已退费（逆操作完成）')
    logAction('inspect', 'inspect.settlement.reverse', `逆操作退费：${visitNo}`)
  } catch (e) { ElMessage.error(e?.message || '退费失败') }
}
</script>
<style scoped>
.warn { margin-bottom: 12px; }
.print-group { display:inline-flex; align-items:stretch; }
.print-group :deep(.el-button--primary:first-child) { border-top-right-radius:0; border-bottom-right-radius:0; }
.print-caret { width:44px; margin-left:-1px; border-top-left-radius:0; border-bottom-left-radius:0; }
.print-count { display:inline-block; min-width:16px; height:16px; line-height:16px; margin-left:6px; padding:0 4px; border-radius:8px; background:rgba(255,255,255,.28); font-size:11px; text-align:center; }
.print-tip { font-size:12px; color:#6b7280; margin-left:4px; }
:global(.print-type-popover) { padding:12px !important; }
.print-type-title { font-size:12px; font-weight:600; color:#374151; margin-bottom:8px; }
.print-type-list { display:flex; flex-direction:column; gap:6px; }
.print-type-foot { display:flex; justify-content:flex-end; gap:12px; margin-top:10px; border-top:1px solid #f0f0f0; padding-top:8px; }
.preview-toolbar { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:10px; }
.preview-tip { font-size:12px; color:#6b7280; }
.preview-frame { width:100%; height:70vh; border:0; background:#fff; }
.preview-scroll { max-height:70vh; overflow:auto; background:#f5f7fa; padding:12px; }
.preview-scroll :deep(.page) { background:#fff; margin:0 auto 12px; box-shadow:0 1px 6px rgba(0,0,0,.12); }
.preview-scroll :deep(.sheet) { background:#fff; }
.person-name { font-weight: 600; }
.detail-wrap { width: 100%; max-width: 100%; overflow-x: auto; overflow-y: hidden; padding: 2px 4px 8px; }
.detail-tabs { width: 100%; }
.detail-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 6px; }
.detail-title { font-size: 12px; color: #4b5563; font-weight: 600; }
.ml4 { margin-left: 4px; }
.combo-status { font-weight: 600; }
.combo-status.st-0 { color: #909399; }
.combo-status.st-1 { color: #16a34a; }
.combo-status.st-2 { color: #e5484d; }
.settle-tip { margin-top: 8px; font-size: 11px; color: #9ca3af; }
.entered { color: #1668dc; }
.abnormal { color: #e5484d; }
.empty-tip { color: #9ca3af; font-size: 12px; padding: 12px 0; text-align: center; }
</style>
