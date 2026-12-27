<template>
  <view class="hms-page">
    <view class="hms-card">
      <view class="hms-title">下载模式</view>
      <view class="hms-sub">与 Web 后台、团体端共用同一后台配置；异常指标标红高亮</view>
      <view class="modes">
        <view class="mode" :class="{ selected: pdfMode === '实时生成' }" @tap="setMode('实时生成')">实时生成</view>
        <view class="mode" :class="{ selected: pdfMode === '预生成' }" @tap="setMode('预生成')">预生成</view>
      </view>
      <view class="hms-btn" style="margin-top:24rpx" @tap="downloadPdf">下载 PDF</view>
      <view class="hms-btn-ghost" style="margin-top:14rpx" @tap="goBack">返回报告列表</view>
    </view>

    <view class="sheet-wrap"><ReportSheet :report="data" /></view>
  </view>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ReportSheet from '@/components/ReportSheet.vue'
import { report as baseReport, reports } from '@/utils/mock'
import { configApi } from '@/utils/api'
import { reportHtml } from '@/utils/reportHtml'

const data = ref({ ...baseReport })
const pdfMode = ref('实时生成')

onLoad((options) => {
  const row = reports.find((r) => r.id === options?.id)
  if (row) data.value = { ...baseReport, visitNo: row.visitNo, examDate: row.examDate, packageName: row.packageName, name: '体检客户' }
})
onMounted(async () => {
  pdfMode.value = (await configApi.get('report.pdf.mode')) || '实时生成'
})
async function setMode(v) {
  pdfMode.value = v
  await configApi.save({ key: 'report.pdf.mode', value: v })
  uni.showToast({ title: `下载模式：${v}`, icon: 'none' })
}
async function downloadPdf() {
  const tip = `已按「${pdfMode.value}」模式生成 PDF`
  // #ifdef H5
  // H5：隐藏 iframe 调起打印，可在打印对话框「另存为 PDF」；不依赖 window.open，不会被弹窗拦截
  const { printHtml } = await import('@/utils/print')
  await printHtml(reportHtml(data.value, 'PDF'), { title: '健康体检报告' })
  uni.showToast({ title: tip + '，可另存为 PDF', icon: 'none' })
  // #endif
  // #ifdef MP-WEIXIN
  // 小程序端：后端返回 PDF 地址后 uni.downloadFile + uni.openDocument 打开
  uni.showToast({ title: tip + '，请使用后端下发文件打开', icon: 'none' })
  // #endif
}
function goBack() { uni.navigateBack({ delta: 1 }) }
</script>
<style scoped>
.modes { display:flex; gap:16rpx; margin-top:20rpx; }
.mode { flex:1; text-align:center; padding:18rpx 0; border:2rpx solid #e5e9f0; border-radius:10rpx; font-size:26rpx; }
.mode.selected { border-color:#1668dc; background:#eef6ff; color:#1668dc; }
.sheet-wrap { background:#fff; border-radius:16rpx; }
</style>
