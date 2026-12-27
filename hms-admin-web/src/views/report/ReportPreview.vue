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
    <el-alert type="info" :closable="false" class="tip" title="预览样式与小程序、团体端完全一致（共用 rs-* 报告模板），异常指标标红高亮；下载模式读取后台配置" />
    <ReportSheet :report="report" />
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, Printer, Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ReportSheet from '@/components/ReportSheet.vue'
import { configApi, safeCall, flowApi } from '@/api'
import { reportHtml } from '@/utils/reportHtml'
import { printHtml } from '@/utils/print'

const route = useRoute()
const report = ref({})
const pdfMode = ref(localStorage.getItem('hms_pdf_mode') || '实时生成')
const generating = ref(false)

onMounted(async () => {
  try {
    const d = await flowApi.reportDetail(route.params.id)
    if (d) report.value = d
    else ElMessage.warning('该人员尚无已出报告，无法预览')
  } catch (e) {
    ElMessage.error(e?.message || '报告数据获取失败')
  }
  const cfg = await safeCall(configApi.get('report.pdf.mode'), null)
  if (cfg?.value) pdfMode.value = cfg.value
})
async function saveMode(v) {
  localStorage.setItem('hms_pdf_mode', v)
  await safeCall(configApi.save({ key: 'report.pdf.mode', value: v }))
  ElMessage.success(`下载模式：${v}`)
}
/** 隐藏 iframe 打印：不受弹窗拦截，可在打印对话框选择「另存为 PDF」 */
function printReport() {
  return printHtml(reportHtml(report.value, 'PDF'), { title: '健康体检报告' })
}
function print() {
  printReport().catch((e) => ElMessage.error(e.message || '报告打印失败'))
}
async function downloadPdf() {
  generating.value = true
  try {
    if (pdfMode.value === '实时生成') {
      await safeCall(configApi.save({ key: 'report.generate', visitNo: report.value.visitNo }))
      await new Promise((r) => setTimeout(r, 450))
    }
    await printReport()
    ElMessage.success(`已按「${pdfMode.value}」模式生成，可在打印窗口另存为 PDF`)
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
