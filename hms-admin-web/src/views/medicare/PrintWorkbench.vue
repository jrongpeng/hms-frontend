<template>
  <div class="page">
<div class="page-card">
      <div class="card-title">
        待打印人员
        <el-tag size="small" type="primary">共 {{ pending.length }} 人</el-tag>
      </div>
      <el-form :inline="true" :model="query" class="filter-form">
        <el-form-item label="体检号/姓名">
          <el-input v-model="query.keyword" clearable placeholder="请输入体检号或姓名" style="width:210px" @keyup.enter="reloadPending" />
        </el-form-item>
        <el-form-item label="体检日期">
          <el-date-picker v-model="query.examDate" type="date" value-format="YYYY-MM-DD" placeholder="请选择日期" style="width:180px" />
        </el-form-item>
        <el-form-item label="单位">
          <el-select v-model="query.orgId" clearable filterable remote reserve-keyword
            :remote-method="loadOrgs" :loading="orgLoading" placeholder="输入单位名称检索" style="width:230px">
            <el-option v-for="o in orgs" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="reloadPending">查询</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
          <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
<div class="print-bar">
        <span class="bar-label">打印设置</span>
        <el-radio-group v-model="printForm.printType">
          <el-radio-button :value="1">导检单</el-radio-button>
          <el-radio-button :value="2">条码单</el-radio-button>
        </el-radio-group>
        <el-input v-model="printForm.printerName" clearable placeholder="打印机（可选）" style="width:180px" />
        <el-input v-model="printForm.templateName" clearable placeholder="模板名称（可选）" style="width:180px" />
        <el-button type="primary" :icon="Printer" :loading="printing" :disabled="!selected.length" @click="batchPrint">生成打印任务</el-button>
        <el-button :icon="View" :disabled="!selected.length" @click="previewSelected">预览选中单据</el-button>
        <span class="text-muted">已选 {{ selected.length }} 人</span>
      </div>
<el-table class="exp-main" :data="pending" border size="small" v-loading="pendingLoading" row-key="orderId"
        @selection-change="(rows) => selected = rows">
        <el-table-column type="selection" width="46" />
        <el-table-column prop="peNo" label="体检号" width="170" />
        <el-table-column label="姓名" width="100">
          <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        </el-table-column>
        <el-table-column prop="sexFlag" label="性别" width="70">
          <template #default="s">{{ sexText(s.row.sexFlag) }}</template>
        </el-table-column>
        <el-table-column prop="age" label="年龄" width="70" />
        <el-table-column prop="orgName" label="单位" min-width="180" show-overflow-tooltip />
        <el-table-column prop="packageName" label="套餐" min-width="150" show-overflow-tooltip />
        <el-table-column prop="registerTime" label="登记时间" width="170" />
        <el-table-column prop="printCount" label="已打印次数" width="100" />
        <el-table-column label="操作" width="120">
          <template #default="s">
            <el-button link type="primary" @click="previewOne(s.row)">预览</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!pending.length && !pendingLoading" description="暂无待打印人员" :image-size="60" />
    </div>
<div class="page-card">
      <div class="card-title">
        打印记录
        <el-button :icon="Refresh" link type="primary" @click="reloadRecords">刷新</el-button>
      </div>
      <el-form :inline="true" :model="recordQuery" class="filter-form">
        <el-form-item label="关键字">
          <el-input v-model="recordQuery.keyword" clearable placeholder="体检号/姓名" style="width:180px" @keyup.enter="reloadRecords" />
        </el-form-item>
        <el-form-item label="单据类型">
          <el-select v-model="recordQuery.printType" clearable style="width:130px">
            <el-option label="导检单" :value="1" />
            <el-option label="条码单" :value="2" />
            <el-option label="检验条码" :value="3" />
            <el-option label="检查单" :value="4" />
          </el-select>
        </el-form-item>
        <el-form-item label="补打">
          <el-select v-model="recordQuery.reprintFlag" clearable style="width:110px">
            <el-option label="是" :value="1" />
            <el-option label="否" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" @click="reloadRecords">查询</el-button></el-form-item>
      </el-form>
      <el-table :data="records" border size="small" v-loading="recordLoading">
        <el-table-column prop="printTaskId" label="任务ID" width="130" />
        <el-table-column prop="examNo" label="体检号" width="170" />
        <el-table-column label="姓名" width="100">
          <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        </el-table-column>
        <el-table-column prop="printTypeName" label="单据类型" width="110" />
        <el-table-column prop="templateName" label="模板" min-width="130" show-overflow-tooltip />
        <el-table-column prop="printCount" label="打印次数" width="90" />
        <el-table-column prop="printerName" label="打印机" width="140" show-overflow-tooltip />
        <el-table-column prop="operatorName" label="操作人" width="100" />
        <el-table-column prop="printTime" label="打印时间" width="170" />
        <el-table-column label="操作" width="190">
          <template #default="s">
            <el-button link type="primary" @click="openItems(s.row)">明细</el-button>
            <el-button link type="warning" @click="openReprint(s.row)">补打</el-button>
            <el-button link type="primary" @click="printRecord(s.row)">打印</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination class="pager" background layout="total,prev,pager,next"
        :total="recordTotal" v-model:current-page="recordQuery.current" v-model:page-size="recordQuery.size"
        @current-change="reloadRecords" @size-change="reloadRecords" />
    </div>
<el-dialog v-model="previewVisible" title="单据预览" width="720px">
      <div class="preview-sheet" v-html="printHtml"></div>
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
        <el-button type="primary" :icon="Printer" @click="printHtmlContent">打印</el-button>
      </template>
    </el-dialog>
<el-dialog v-model="reprintVisible" title="补打登记" width="440px">
      <el-form label-width="90px">
        <el-form-item label="打印任务">{{ reprintForm.examNo }}（{{ reprintForm.printTypeName }}）</el-form-item>
        <el-form-item label="补打原因" required>
          <el-input v-model="reprintForm.reason" type="textarea" :rows="3" placeholder="请填写补打原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reprintVisible = false">取消</el-button>
        <el-button type="primary" :loading="reprinting" @click="submitReprint">确认补打</el-button>
      </template>
    </el-dialog>
<el-drawer v-model="itemsVisible" title="打印任务明细" size="620px">
      <el-table :data="taskItems" border size="small">
        <el-table-column prop="refCode" label="项目编码" width="120" />
        <el-table-column prop="refName" label="项目名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="hospitalDepartmentName" label="科室" width="120" />
        <el-table-column prop="barcode" label="条码内容" min-width="180" show-overflow-tooltip />
      </el-table>
      <el-empty v-if="!taskItems.length" description="暂无明细" :image-size="60" />
    </el-drawer>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格（打印待办） */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '打印待办_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Search, Refresh, Printer, View, Download } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { medApi, medTry, logAction, sexText } from '@/utils/medicare'
import { colorOfRow } from '@/utils/personStatus'

const query = reactive({ keyword: '', examDate: dayjs().format('YYYY-MM-DD'), orgId: '' })
const printForm = reactive({ printType: 1, printerName: '', templateName: '' })
const pending = ref([])
const selected = ref([])
const pendingLoading = ref(false)
const printing = ref(false)
const orgs = ref([])
const orgLoading = ref(false)
const records = ref([])
const recordTotal = ref(0)
const recordLoading = ref(false)
const recordQuery = reactive({ current: 1, size: 20, keyword: '', printType: null, reprintFlag: null })
const previewVisible = ref(false)
const printHtml = ref('')
const reprintVisible = ref(false)
const reprinting = ref(false)
const reprintForm = reactive({ printTaskId: '', examNo: '', printTypeName: '', reason: '' })
const itemsVisible = ref(false)
const taskItems = ref([])

async function loadOrgs(keyword = '') {
  orgLoading.value = true
  try { orgs.value = await medTry(medApi.orgOptions(keyword), []) } finally { orgLoading.value = false }
}
async function reloadPending() {
  pendingLoading.value = true
  try {
    const list = await medTry(medApi.printPending({ ...query }), [])
    pending.value = Array.isArray(list) ? list : []
    selected.value = []
  } finally { pendingLoading.value = false }
}
function resetQuery() {
  query.keyword = ''
  query.examDate = dayjs().format('YYYY-MM-DD')
  query.orgId = ''
  reloadPending()
}
async function reloadRecords() {
  recordLoading.value = true
  try {
    const data = await medTry(medApi.printPage({ ...recordQuery }), { records: [], total: 0 })
    records.value = data.records || []
    recordTotal.value = Number(data.total || 0)
  } finally { recordLoading.value = false }
}
function personsPayload(rows) {
  return rows.map((r) => ({
    orderId: r.orderId, personId: r.personId, personName: r.personName,
    examNo: r.peNo, peNo: r.peNo
  }))
}
async function batchPrint() {
  if (!selected.value.length) return ElMessage.warning('请先勾选待打印人员')
  printing.value = true
  try {
    const res = await medApi.printBatch({
      persons: personsPayload(selected.value),
      printType: Number(printForm.printType),
      printerName: printForm.printerName,
      templateName: printForm.templateName,
      templateId: printForm.templateName
    })
    ElMessage.success(`生成成功 ${res.success || 0} 人${res.fail ? `，失败 ${res.fail} 人：${res.failReason}` : ''}`)
    logAction('medicare-print', 'print.batch', `批量打印 ${selected.value.length} 人，类型 ${printForm.printType}`)
    await Promise.all([reloadPending(), reloadRecords()])
  } catch (e) {
    ElMessage.error(e.message || '生成打印任务失败')
  } finally { printing.value = false }
}
function typeName(t) { return Number(t) === 1 ? '导检单' : Number(t) === 2 ? '条码单' : '其他单据' }
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
function buildHtml(rows, type) {
  const title = typeName(type)
  const body = rows.map((r) => {
    const no = esc(r.peNo || r.examNo)
    const name = esc(r.personName)
    if (Number(type) === 2) {
      return `<div class="item"><div class="barcode">${no}</div><div>体检号：${no}　姓名：${name}　科室/项目：${esc(r.packageName || '')}</div></div>`
    }
    return `<div class="item"><h3>${title}</h3><div>体检号：${no}　姓名：${name}　性别：${esc(sexText(r.sexFlag))}　年龄：${esc(r.age || '')}</div><div>单位：${esc(r.orgName || '')}　套餐：${esc(r.packageName || '')}</div><div>请按导检顺序完成体检，结果与条码号一一对应。</div></div>`
  }).join('')
  return `<div><h2>${title}（${rows.length} 份）</h2>${body || '<p>无数据</p>'}</div>`
}
function previewSelected() {
  printHtml.value = buildHtml(selected.value, printForm.printType)
  previewVisible.value = true
}
function previewOne(row) {
  printHtml.value = buildHtml([row], 1)
  previewVisible.value = true
}
function printRecord(row) {
  const res = medTry(medApi.printItems(row.printTaskId), [])
  res.then((items) => {
    printHtml.value = buildHtml([{ peNo: row.examNo, personName: row.personName, sexFlag: '', packageName: (items || []).map((i) => i.refName).join('、') }], row.printType)
    previewVisible.value = true
  })
}
function printHtmlContent() {
  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;border:0'
  document.body.appendChild(iframe)
  const doc = iframe.contentWindow.document
  doc.write(`<html><head><title>打印</title><style>body{font-family:SimSun,Arial;padding:18px}.item{border:1px solid #333;margin:10px 0;padding:12px;page-break-inside:avoid}.barcode{font-family:Code39,Consolas,monospace;font-size:24px;letter-spacing:2px;margin-bottom:6px}h2,h3{margin:4px 0 10px}</style></head><body>${printHtml.value}</body></html>`)
  doc.close()
  setTimeout(() => { iframe.contentWindow.focus(); iframe.contentWindow.print(); setTimeout(() => document.body.removeChild(iframe), 1500) }, 200)
}
function openReprint(row) {
  Object.assign(reprintForm, { printTaskId: row.printTaskId, examNo: row.examNo, printTypeName: row.printTypeName, reason: '' })
  reprintVisible.value = true
}
async function submitReprint() {
  if (!reprintForm.reason.trim()) return ElMessage.warning('补打原因必填')
  reprinting.value = true
  try {
    await medApi.printReprint({ printTaskId: reprintForm.printTaskId, reprintReason: reprintForm.reason })
    ElMessage.success('补打登记成功')
    reprintVisible.value = false
    logAction('medicare-print', 'print.reprint', `补打 ${reprintForm.examNo}`)
    reloadRecords()
  } catch (e) { ElMessage.error(e.message || '补打失败') } finally { reprinting.value = false }
}
async function openItems(row) {
  taskItems.value = await medTry(medApi.printItems(row.printTaskId), [])
  itemsVisible.value = true
}
onMounted(() => { loadOrgs(); reloadPending(); reloadRecords() })
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.filter-form { padding:8px 0; }
.print-bar { display:flex; align-items:center; gap:10px; padding:10px 0 14px; border-top:1px solid #eef2f7; flex-wrap:wrap; }
.bar-label { font-weight:600; }
.pager { margin-top:12px; justify-content:flex-end; }
.preview-sheet { background:#fff; border:1px solid #dcdfe6; padding:16px; max-height:520px; overflow:auto; }
</style>
