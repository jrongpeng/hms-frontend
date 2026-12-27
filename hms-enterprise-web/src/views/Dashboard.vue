<template>
  <div class="page">
    <div class="stat-grid">
      <div class="stat-card" v-for="s in stats" :key="s.label"><div class="label">{{ s.label }}</div><div class="value">{{ s.value }}</div><div class="foot">{{ s.foot }}</div></div>
    </div>
    <div class="chart-row">
      <div class="page-card"><div class="card-title">各部门体检完成率</div><div ref="barRef" class="chart"></div></div>
      <div class="page-card"><div class="card-title">异常指标分布</div><div ref="pieRef" class="chart"></div></div>
    </div>
    <div class="chart-row">
      <div class="page-card">
        <div class="card-title">本团体高危告警</div>
        <el-table :data="alerts" border size="small">
          <el-table-column prop="level" label="级别" width="80"><template #default="s"><el-tag size="small" :type="s.row.level === 'A' ? 'danger' : 'warning'">{{ s.row.level }}</el-tag></template></el-table-column>
          <el-table-column prop="name" label="员工" width="90" />
          <el-table-column prop="content" label="告警内容" />
          <el-table-column prop="time" label="时间" width="140" />
        </el-table>
      </div>
      <div class="page-card">
        <div class="card-title">快捷入口</div>
        <div class="quick-grid">
          <el-button v-for="q in quicks" :key="q.path" size="large" @click="$router.push(q.path)">{{ q.label }}</el-button>
        </div>
        <el-divider />
        <div class="text-muted">数据范围：仅 {{ store.userInfo.companyName || '本团体' }} 员工；员工关闭授权后其报告对本端不可见。</div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as echarts from 'echarts'
import { useUserStore } from '@/store/user'
import { summary, messages } from '@/api/mock'

const store = useUserStore()
const stats = [
  { label: '在册员工', value: 128, foot: '本团体范围内' },
  { label: '本年体检', value: 114, foot: '完成率 89.1%' },
  { label: '异常检出', value: 32, foot: '异常率 28.1%' },
  { label: 'AB 级高危', value: 4, foot: '需重点关注' }
]
const alerts = messages.map((m) => ({ level: m.level, name: m.name, content: m.title, time: m.time }))
const quicks = [
  { label: '员工列表', path: '/employees' }, { label: '体检记录', path: '/records' },
  { label: '汇总报表', path: '/summary' }, { label: '消息通知', path: '/message' }
]
const barRef = ref(); const pieRef = ref()
let barChart = null; let pieChart = null
function render() {
  barChart = echarts.init(barRef.value)
  barChart.setOption({
    tooltip: { trigger: 'axis' }, grid: { left: 45, right: 20, top: 20, bottom: 30 },
    xAxis: { type: 'category', data: summary.map((s) => s.dept) }, yAxis: { type: 'value', max: 100 },
    series: [{ type: 'bar', data: [92, 86, 100, 78, 81], itemStyle: { color: '#0d9488' }, barWidth: '45%' }]
  })
  pieChart = echarts.init(pieRef.value)
  pieChart.setOption({
    tooltip: { trigger: 'item' }, legend: { bottom: 0, type: 'scroll' },
    series: [{ type: 'pie', radius: ['40%', '66%'], center: ['50%', '44%'], data: [
      { value: 13, name: '血压/血糖' }, { value: 8, name: '血脂' }, { value: 5, name: '心电图' },
      { value: 4, name: '影像' }, { value: 2, name: '其他' }
    ] }]
  })
}
function resize() { barChart?.resize(); pieChart?.resize() }
onMounted(async () => { await nextTick(); render(); window.addEventListener('resize', resize) })
onBeforeUnmount(() => { window.removeEventListener('resize', resize); barChart?.dispose(); pieChart?.dispose() })
</script>
<style scoped lang="scss">
.stat-card .foot { color:#6b7280; font-size:12px; margin-top:8px; }
.chart-row { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:14px; }
.card-title { font-weight:600; margin-bottom:14px; }
.chart { height:270px; }
.quick-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:10px; }
@media (max-width:1100px) { .chart-row { grid-template-columns:1fr; } }
</style>
