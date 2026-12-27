<template>
  <div class="page">
    <div class="page-card tool-bar">
      <el-button :icon="ArrowLeft" @click="$router.back()">返回</el-button>
      <el-divider direction="vertical" />
      <span class="text-muted">下载模式</span>
      <el-radio-group v-model="pdfMode" size="small" @change="saveMode">
        <el-radio-button value="实时生成">实时生成</el-radio-button>
        <el-radio-button value="预生成">预生成</el-radio-button>
      </el-radio-group>
      <div class="tool-right">
        <el-button :icon="Printer" @click="print">打印</el-button>
        <el-button type="primary" :icon="Download" :loading="generating" @click="downloadPdf">下载 PDF</el-button>
      </div>
    </div>

    <el-alert v-if="!authorized" type="error" :closable="false" show-icon class="tip" title="该员工已在小程序关闭「允许团体查看本人报告」，报告内容不可展示" />
    <el-alert v-else type="info" :closable="false" show-icon class="tip" title="报告样式与 Web 后台、小程序完全一致（共用 rs-* 模板），异常指标标红；下载模式读取后台配置" />
    <ReportSheet v-if="authorized" :report="report" />
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, Printer, Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ReportSheet from '@/components/ReportSheet.vue'
import { configApi, safeCall } from '@/api'
import { records, report as baseReport } from '@/api/mock'
import { reportHtml } from '@/utils/reportHtml'
import { printHtml } from '@/utils/print'

const route = useRoute()
const report = ref({ ...baseReport })
const authorized = ref(true)
const pdfMode = ref(localStorage.getItem('hms_pdf_mode') || '实时生成')
const generating = ref(false)

onMounted(async () => {
  const row = records.find((r) => r.id === route.params.id || r.employeeId === route.params.id)
  if (row) {
    authorized.value = row.authorized !== false
    report.value = { ...baseReport, name: row.name, visitNo: row.visitNo, examDate: row.examDate, packageName: row.packageName }
  }
  const cfg = await safeCall(configApi.get('report.pdf.mode'), null)
  if (cfg?.value) pdfMode.value = cfg.value
})
async function saveMode(v) {
  localStorage.setItem('hms_pdf_mode', v)
  await safeCall(configApi.save({ key: 'report.pdf.mode', value: v }))
  ElMessage.success(`下载模式：${v}`)
}
/** 隐藏 iframe 调起打印；员工关闭授权时阻断。不依赖 window.open，不会被弹窗拦截 */
async function printReport(successMsg) {
  if (!authorized.value) { ElMessage.error('员工已关闭团体查看权限，无法打印或下载'); return }
  await printHtml(reportHtml(report.value, 'PDF'), { title: '健康体检报告' })
  if (successMsg) ElMessage.success(successMsg)
}
function print() {
  printReport().catch((e) => ElMessage.error(e.message || '报告打印失败'))
}
async function downloadPdf() {
  if (!authorized.value) return
  generating.value = true
  try {
    if (pdfMode.value === '实时生成') {
      await safeCall(configApi.save({ key: 'report.generate', visitNo: report.value.visitNo }))
      await new Promise((r) => setTimeout(r, 450))
    }
    await printReport(`已按「${pdfMode.value}」模式生成，可在打印窗口另存为 PDF`)
  } catch (e) {
    ElMessage.error(e.message || '报告生成失败')
  } finally { generating.value = false }
}
</script>
<style scoped lang="scss">
.tool-bar { display:flex; align-items:center; gap:12px; margin-bottom:12px; }
.tool-right { margin-left:auto; display:flex; gap:8px; }
.tip { margin-bottom:12px; }
</style>
