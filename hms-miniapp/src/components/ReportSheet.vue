<template>
  <!-- 与 Web 后台 / 团体端共用 rs-* 样式类名，三端报告预览视觉一致；异常指标标红 -->
  <view class="rs-sheet">
    <view class="rs-header">
      <view class="rs-org">{{ report.orgName || '多院区体检中心' }}</view>
      <view class="rs-title">健 康 体 检 报 告</view>
      <view class="rs-sub">HEALTH EXAMINATION REPORT</view>
    </view>
    <view class="rs-info">
      <view class="rs-info-item"><text class="rs-label">体检号</text>{{ report.visitNo || '-' }}</view>
      <view class="rs-info-item"><text class="rs-label">档案号</text>{{ report.archiveNo || '-' }}</view>
      <view class="rs-info-item"><text class="rs-label">姓名</text>{{ report.name || '-' }}</view>
      <view class="rs-info-item"><text class="rs-label">性别</text>{{ report.gender || '-' }}</view>
      <view class="rs-info-item"><text class="rs-label">年龄</text>{{ report.age ?? '-' }}</view>
      <view class="rs-info-item"><text class="rs-label">体检日期</text>{{ report.examDate || '-' }}</view>
      <view class="rs-info-item"><text class="rs-label">套餐</text>{{ report.packageName || '-' }}</view>
      <view class="rs-info-item"><text class="rs-label">报告日期</text>{{ report.reportDate || '-' }}</view>
    </view>
    <view class="rs-section" v-for="sec in report.sections || []" :key="sec.name">
      <view class="rs-section-title">{{ sec.name }}</view>
      <view class="rs-table">
        <view class="rs-tr rs-th">
          <view class="rs-td">项目名称</view><view class="rs-td">检查结果</view><view class="rs-td">单位</view><view class="rs-td">参考范围</view><view class="rs-td">提示</view>
        </view>
        <view class="rs-tr" :class="{ 'rs-abnormal': !!it.abnormal }" v-for="(it, i) in sec.items || []" :key="i">
          <view class="rs-td">{{ it.itemName }}</view>
          <view class="rs-td rs-value">{{ it.rawText }}</view>
          <view class="rs-td">{{ it.unit || '-' }}</view>
          <view class="rs-td">{{ it.refRange || '-' }}</view>
          <view class="rs-td">{{ it.abnormal || '正常' }}</view>
        </view>
      </view>
    </view>
    <view class="rs-section"><view class="rs-section-title">总检结论</view><view class="rs-text">{{ report.conclusion || '暂无总检结论' }}</view></view>
    <view class="rs-section"><view class="rs-section-title">健康建议</view><view class="rs-text">{{ report.advice || '暂无健康建议' }}</view></view>
    <view class="rs-footer">
      <text>总检医师：{{ report.doctor || '-' }}</text>
      <text>本报告仅供健康参考</text>
    </view>
  </view>
</template>
<script setup>
defineProps({ report: { type: Object, required: true } })
</script>
