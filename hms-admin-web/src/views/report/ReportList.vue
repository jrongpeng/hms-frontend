<template>
  <div class="page">
    <div class="page-card mode-bar">
      <div>
        <strong>PDF 下载模式</strong>
        <span class="text-muted">（读取后台配置，与小程序保持一致）</span>
      </div>
      <el-radio-group v-model="pdfMode" @change="saveMode">
        <el-radio-button value="实时生成">实时生成</el-radio-button>
        <el-radio-button value="预生成">预生成</el-radio-button>
      </el-radio-group>
      <ExportButton :rows="rows" :columns="columns" file-name="体检报告清单" :operator="user.username" :real-name="user.username" />
    </div>

    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions action-width="260" storage-key="hms-cols-report" @selection-change="onSelect" @export="exportAll">
      <template #toolbar>
        <span class="text-muted">个人 / 团体报告均由 PDF 模板填充生成</span>
        <el-button type="primary" plain @click="openGenerate">生成报告</el-button>
        <el-button type="warning" plain :disabled="!selected.length" @click="batchPublish">批量发放</el-button>
        <el-button type="success" plain :loading="groupDownloading" @click="downloadGroupReport">下载团体报告 PDF</el-button>
        <ExportButton ref="exportRef" :rows="selected.length ? selected : rows" :columns="columns" file-name="体检报告清单" :operator="user.username" :real-name="user.username" />
      </template>
      <template #col-abnormalCount="{ row }"><span :class="{ abnormal: row.abnormalCount > 0 }">{{ row.abnormalCount }} 项</span></template>
      <template #col-status="{ row }"><el-tag size="small" :type="row.reportStatus >= 3 ? 'success' : 'warning'">{{ row.statusText }}</el-tag></template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="preview(row)">预览</el-button>
        <el-button v-if="row.reportStatus < 3" link type="success" @click="publish(row)">发放</el-button>
        <el-button link type="primary" :loading="downloading === row.id" @click="download(row)">下载 PDF</el-button>
        <el-button v-perm="'report:export:batch'" link @click="download(row, 'Word')">导出 Word</el-button>
      </template>
    </ProTable>

    <!-- 生成报告弹窗：输入体检号从主干生成 -->
    <el-dialog v-model="genDlg" title="生成体检报告" width="460px">
      <el-form label-width="90px">
        <el-form-item label="体检号" required>
          <el-input v-model="genVisitNo" placeholder="输入已总审通过的体检号" @keyup.enter="doGenerate" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="genDlg = false">取消</el-button>
        <el-button type="primary" :loading="genLoading" @click="doGenerate">生成</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import ExportButton from '@/components/ExportButton.vue'
import { fetchList, configApi, safeCall, flowApi } from '@/api'
import { ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'
import { reportHtml } from '@/utils/reportHtml'
import { printHtml } from '@/utils/print'
import { renderPdf, downloadPdfBlob } from '@/utils/pdfTemplate'

const router = useRouter()
const store = useUserStore()
const user = store.userInfo || {}
const tableRef = ref()
const exportRef = ref()
const selected = ref([])
const downloading = ref('')
const groupDownloading = ref(false)
const pdfMode = ref(localStorage.getItem('hms_pdf_mode') || '实时生成')
const rows = ref([])
const genDlg = ref(false)
const genVisitNo = ref('')
const genLoading = ref(false)

const columns = [
  { prop: 'visitNo', label: '体检号', width: 175, search: true },
  { prop: 'name', label: '姓名', width: 100, search: true },
  { prop: 'examDate', label: '体检日期', width: 130, search: true, searchType: 'daterange' },
  { prop: 'status', label: '报告状态', width: 110, search: true, searchType: 'select', options: [{ value: '已出报告', label: '已出报告' }, { value: '待出报告', label: '待出报告' }] },
  { prop: 'abnormalCount', label: '异常指标', width: 100, sortable: true },
  { prop: 'archiveNo', label: '档案号', width: 140 },
  { prop: 'printMode', label: '生成方式', width: 110 }
]
/** 读主干：报告列表（已生成报告的人员），无演示兜底（BUG-004 修复）。 */
const fetch = async (params) => {
  try {
    const data = await flowApi.reportList({ keyword: params?.keyword || '', pageNum: params?.pageNum || 1, pageSize: params?.pageSize || 20 })
    const list = Array.isArray(data) ? data : (data?.list || [])
    rows.value = list
    return { list, total: Number(data?.total ?? list.length) }
  } catch (e) { rows.value = []; return { list: [], total: 0 } }
}
function openGenerate() { genVisitNo.value = ''; genDlg.value = true }
async function doGenerate() {
  if (!genVisitNo.value.trim()) return ElMessage.warning('请输入体检号')
  genLoading.value = true
  try {
    const r = await flowApi.reportGenerate({ visitNo: genVisitNo.value.trim(), userName: user.username })
    ElMessage.success(`报告已生成（${r.reportNo} v${r.version}）`)
    genDlg.value = false; tableRef.value?.load()
  } catch (e) { ElMessage.error(e?.message || '生成失败') }
  finally { genLoading.value = false }
}
async function publish(row) {
  await ElMessageBox.confirm(`确认发放 ${row.name}（${row.visitNo}）的报告？`, '发放确认', { type: 'warning' })
  try {
    await flowApi.reportPublish({ visitNo: row.visitNo, userName: user.username })
    ElMessage.success('报告已发放'); tableRef.value?.load()
  } catch (e) { ElMessage.error(e?.message || '发放失败') }
}
async function batchPublish() {
  await ElMessageBox.confirm(`确认发放选中 ${selected.value.length} 份报告？`, '批量发放', { type: 'warning' })
  let ok = 0
  for (const r of selected.value) {
    try { await flowApi.reportPublish({ visitNo: r.visitNo, userName: user.username }); ok++ } catch (e) { /* 跳过失败 */ }
  }
  ElMessage.success(`已发放 ${ok}/${selected.value.length} 份`); tableRef.value?.load()
}
onMounted(async () => {
  const cfg = await safeCall(configApi.get('report.pdf.mode'), null)
  if (cfg?.value) { pdfMode.value = cfg.value; localStorage.setItem('hms_pdf_mode', cfg.value) }
})
async function saveMode(v) {
  localStorage.setItem('hms_pdf_mode', v)
  await safeCall(configApi.save({ key: 'report.pdf.mode', value: v }))
  ElMessage.success(`下载模式已切换为「${v}」`)
}
function onSelect(v) { selected.value = v }
function preview(row) { router.push(`/report/preview/${row.id}`) }
function exportAll() { exportRef.value?.chooseFormat('Excel') }
async function download(row, format = 'PDF') {
  downloading.value = row.id
  try {
    if (pdfMode.value === '实时生成') {
      await safeCall(configApi.save({ key: 'report.generate', visitNo: row.visitNo }))
      await new Promise((r) => setTimeout(r, 500))
    }
    const report = await flowApi.reportDetail(row.visitNo)
    if (!report) throw new Error('该人员尚无已出报告，无法下载')
    if (format === 'PDF') {
      const results = (report.sections || []).flatMap((sec) => (sec.items || []).map((it) => ({ ...it, deptName: sec.name })))
      const fileName = `个人体检报告-${row.visitNo}`
      const blob = await renderPdf('PERSONAL_REPORT', { person: report, results, conclusion: report.conclusion }, { download: true, fileName })
      downloadPdfBlob(blob, fileName)
    } else {
      await printHtml(reportHtml(report, format), { title: '健康体检报告' })
    }
    ElMessage.success(`${format} 已按「${pdfMode.value}」模式生成`)
  } catch (e) {
    ElMessage.error(e.message || `${format} 生成失败`)
  } finally { downloading.value = '' }
}

async function downloadGroupReport() {
  groupDownloading.value = true
  try {
    const list = selected.value
    if (!list.length) { ElMessage.warning('请先勾选要合并的团体报告人员'); return }
    const orgName = list[0]?.orgName || list[0]?.unitName || '受检单位'
    const fileName = `团体体检报告-${new Date().toISOString().slice(0, 10)}`
    const blob = await renderPdf('GROUP_REPORT', {
      org: { orgName },
      persons: list,
      period: `${list[0]?.examDate || ''} 起`,
      conclusion: '本次团体体检结果详见人员汇总，异常指标请结合个人报告随访。'
    }, { download: true, fileName })
    downloadPdfBlob(blob, fileName)
    ElMessage.success('团体报告 PDF 已生成')
  } catch (e) { ElMessage.error(e.message || '团体报告生成失败') }
  finally { groupDownloading.value = false }
}
</script>
<style scoped lang="scss">
.mode-bar { display:flex; align-items:center; gap:18px; margin-bottom:12px; }
.mode-bar > :last-child { margin-left:auto; }
</style>
