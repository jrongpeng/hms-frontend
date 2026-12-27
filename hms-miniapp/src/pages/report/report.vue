<template>
  <view class="hms-page">
    <view class="hms-card">
      <view class="hms-title">体检报告</view>
      <view class="hms-sub">报告样式与 Web 后台、团体端一致；异常指标标红高亮。PDF 下载模式：{{ pdfMode }}（读取后台配置）</view>
      <view class="hms-divider"></view>
      <view class="hms-row">
        <view class="hms-value">查看报告前人脸核验</view>
        <view class="hms-tag" :class="{ 'hms-tag-red': faceRequired }">{{ faceRequired ? '已开启' : '未开启' }}</view>
      </view>
    </view>

    <view class="hms-card report-card" v-for="r in list" :key="r.id" @tap="open(r)">
      <view class="hms-row" style="border-bottom:none;padding-top:0">
        <view><view class="hms-value" style="font-weight:700">{{ r.packageName }}</view><view class="hms-sub">{{ r.visitNo }} · {{ r.campusName }}</view></view>
        <view class="hms-tag">{{ r.status }}</view>
      </view>
      <view class="hms-row">
        <view class="hms-label">体检日期 {{ r.examDate }}</view>
        <view :class="r.abnormalCount ? 'hms-danger' : 'hms-muted'">{{ r.abnormalCount ? `${r.abnormalCount} 项异常` : '全部正常' }}</view>
      </view>
      <view class="hms-btn-ghost" style="margin-top:16rpx">查看报告详情 ›</view>
    </view>
    <view v-if="!list.length" class="hms-empty">暂无体检报告</view>
  </view>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { reports } from '@/utils/mock'
import { bizApi, configApi } from '@/utils/api'

const list = ref(reports)
const pdfMode = ref('实时生成')
const faceRequired = ref(false)
let pending = null

onMounted(async () => {
  const r = await bizApi.reports()
  list.value = Array.isArray(r) && r.length ? r : reports
  pdfMode.value = (await configApi.get('report.pdf.mode')) || '实时生成'
  faceRequired.value = !!(await configApi.get('face.verify.report'))
})
async function open(row) {
  if (!faceRequired.value) return goDetail(row)
  pending = row
  uni.showModal({
    title: '人脸核验', content: '查看报告前需完成人脸核验（后台可配置开关），确认后将进行核验并抓拍留存。',
    success: async (res) => {
      if (!res.confirm) return
      const v = await bizApi.faceVerify({ bizType: 'REPORT_VIEW', reportId: row.id })
      if (v?.verified) { uni.showToast({ title: '核验通过', icon: 'success' }); goDetail(pending) }
      else uni.showToast({ title: '核验失败，操作已阻断', icon: 'none' })
    }
  })
}
function goDetail(row) { uni.navigateTo({ url: `/pages/report-detail/report-detail?id=${row.id}` }) }
</script>
<style scoped>
.report-card { padding:24rpx 28rpx; }
</style>
