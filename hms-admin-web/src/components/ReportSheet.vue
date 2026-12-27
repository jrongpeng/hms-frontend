<template>
  <!-- 三端（Web 后台 / 团体端 / 小程序）共用同一套报告结构与 rs-* 样式，保证预览完全一致 -->
  <div class="rs-sheet" :class="{ 'rs-print': printable }">
    <div class="rs-header">
      <div class="rs-org">{{ report.orgName || '多院区体检中心' }}</div>
      <div class="rs-title">健 康 体 检 报 告</div>
      <div class="rs-sub">HEALTH EXAMINATION REPORT</div>
    </div>
    <div class="rs-info">
      <div><span>体检号</span>{{ report.visitNo || '-' }}</div>
      <div><span>档案号</span>{{ report.archiveNo || '-' }}</div>
      <div><span>姓名</span>{{ report.name || '-' }}</div>
      <div><span>性别</span>{{ report.gender || '-' }}</div>
      <div><span>年龄</span>{{ report.age ?? '-' }}</div>
      <div><span>体检日期</span>{{ report.examDate || '-' }}</div>
      <div><span>套餐</span>{{ report.packageName || '-' }}</div>
      <div><span>报告日期</span>{{ report.reportDate || '-' }}</div>
    </div>
    <div v-for="sec in report.sections || []" :key="sec.name" class="rs-section">
      <div class="rs-section-title">{{ sec.name }}</div>
      <table class="rs-table">
        <thead><tr><th>项目名称</th><th>检查结果</th><th>单位</th><th>参考范围</th><th>提示</th></tr></thead>
        <tbody>
          <tr v-for="(it, i) in sec.items || []" :key="i" :class="{ 'rs-abnormal': !!it.abnormal }">
            <td>{{ it.itemName }}</td>
            <td class="rs-value">{{ it.rawText }}</td>
            <td>{{ it.unit || '-' }}</td>
            <td>{{ it.refRange || '-' }}</td>
            <td>{{ it.abnormal || '正常' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="rs-section">
      <div class="rs-section-title">总检结论</div>
      <div class="rs-text">{{ report.conclusion || '暂无总检结论' }}</div>
    </div>
    <div class="rs-section">
      <div class="rs-section-title">健康建议</div>
      <div class="rs-text">{{ report.advice || '暂无健康建议' }}</div>
    </div>
    <div class="rs-footer">
      <span>总检医师：{{ report.doctor || '-' }}</span>
      <span>本报告仅供健康参考，不作为临床诊断依据</span>
    </div>
  </div>
</template>
<script setup>
defineProps({
  report: { type: Object, required: true },
  printable: { type: Boolean, default: false }
})
</script>
<style scoped>
/* 与 hms-enterprise-web / hms-miniapp 的 report.css 内容完全一致，三端预览统一 */
.rs-sheet { background:#fff; color:#1f2937; padding:32px 36px; max-width:820px; margin:0 auto; font-size:14px; line-height:1.7; }
.rs-header { text-align:center; border-bottom:2px solid #1668dc; padding-bottom:14px; margin-bottom:18px; }
.rs-org { font-size:16px; font-weight:600; letter-spacing:2px; }
.rs-title { font-size:26px; font-weight:700; letter-spacing:6px; margin-top:6px; }
.rs-sub { font-size:11px; color:#6b7280; letter-spacing:2px; margin-top:4px; }
.rs-info { display:grid; grid-template-columns:repeat(4,1fr); gap:8px 16px; margin-bottom:20px; }
.rs-info div { font-size:13px; }
.rs-info span { display:inline-block; color:#6b7280; margin-right:8px; min-width:56px; }
.rs-section { margin-bottom:20px; }
.rs-section-title { font-size:15px; font-weight:700; border-left:4px solid #1668dc; padding-left:10px; margin-bottom:10px; }
.rs-table { width:100%; border-collapse:collapse; font-size:13px; }
.rs-table th, .rs-table td { border:1px solid #e5e9f0; padding:7px 10px; text-align:left; }
.rs-table th { background:#f4f7fb; font-weight:600; }
.rs-value { font-weight:600; }
.rs-abnormal .rs-value, .rs-abnormal td:last-child { color:#d93026; font-weight:700; }
.rs-abnormal { background:#fff7f6; }
.rs-text { padding:10px 12px; background:#f9fafb; border:1px solid #e5e9f0; border-radius:4px; white-space:pre-wrap; }
.rs-footer { display:flex; justify-content:space-between; border-top:1px dashed #d1d5db; padding-top:14px; color:#6b7280; font-size:12px; margin-top:24px; }
@media print {
  .rs-print { max-width:none; padding:0; }
  .rs-section { break-inside:avoid; }
}
</style>
