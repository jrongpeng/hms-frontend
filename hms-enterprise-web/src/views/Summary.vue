<template>
  <div class="page">
    <QueryForm :fields="fields" :model="query" :collapse-count="3" @search="load" @reset="load" />
    <div class="stat-grid">
      <div class="stat-card" v-for="s in cards" :key="s.label"><div class="label">{{ s.label }}</div><div class="value">{{ s.value }}</div><div class="foot">{{ s.foot }}</div></div>
    </div>
    <div class="chart-row">
      <div class="page-card"><div class="card-title">各部门异常率</div><div ref="barRef" class="chart"></div></div>
      <div class="page-card"><div class="card-title">高危等级分布</div><div ref="pieRef" class="chart"></div></div>
    </div>
    <div class="page-card">
      <div class="card-title">部门汇总明细（按部门 / 体检时间筛选）</div>
      <el-table :data="filtered" border>
        <el-table-column prop="dept" label="部门" />
        <el-table-column prop="count" label="体检人数" sortable />
        <el-table-column prop="abnormal" label="异常人数"><template #default="s"><span class="abnormal">{{ s.row.abnormal }}</span></template></el-table-column>
        <el-table-column prop="rate" label="异常率" />
        <el-table-column prop="aCount" label="A 级" /><el-table-column prop="bCount" label="B 级" />
      </el-table>
      <div class="export-row">
        <span class="text-muted">导出前触发人脸核验；导出进度可见；失败日志记录 IP、工号、姓名、时间</span>
        <ExportButton label="导出汇总报告" :rows="filtered" :columns="exportCols" file-name="团体汇总报表"
          :operator="store.userInfo.username" :job-no="store.userInfo.jobNo" :real-name="store.userInfo.realName" />
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import QueryForm from '@/components/QueryForm.vue'
import ExportButton from '@/components/ExportButton.vue'
import { deptOptions, campusOptions, summary } from '@/api/mock'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const query = reactive({ dept: '', examDate: '', campus: '' })
const fields = [
  { prop: 'dept', label: '部门', type: 'select', options: deptOptions },
  { prop: 'examDate', label: '体检时间', type: 'daterange' },
  { prop: 'campus', label: '院区', type: 'select', options: campusOptions }
]
const filtered = computed(() => query.dept ? summary.filter((s) => s.dept === query.dept) : summary)
const cards = computed(() => [
  { label: '体检人数', value: filtered.value.reduce((a, b) => a + b.count, 0), foot: '按筛选条件统计' },
  { label: '异常人数', value: filtered.value.reduce((a, b) => a + b.abnormal, 0), foot: '含 C/D 级' },
  { label: 'A 级危急', value: filtered.value.reduce((a, b) => a + b.aCount, 0), foot: '已通知团体' },
  { label: 'B 级高危', value: filtered.value.reduce((a, b) => a + b.bCount, 0), foot: '需重点关注' }
])
const exportCols = [
  { label: '部门', prop: 'dept' }, { label: '体检人数', prop: 'count' }, { label: '异常人数', prop: 'abnormal' },
  { label: '异常率', prop: 'rate' }, { label: 'A 级', prop: 'aCount' }, { label: 'B 级', prop: 'bCount' }
]
const barRef = ref(); const pieRef = ref()
let barChart = null; let pieChart = null
function render() {
  barChart = echarts.init(barRef.value)
  barChart.setOption({
    tooltip: { trigger: 'axis' }, grid: { left: 45, right: 20, top: 20, bottom: 30 },
    xAxis: { type: 'category', data: filtered.value.map((s) => s.dept) }, yAxis: { type: 'value', max: 50 },
    series: [{ type: 'bar', data: filtered.value.map((s) => parseFloat(s.rate)), itemStyle: { color: '#0d9488' }, barWidth: '45%' }]
  })
  pieChart = echarts.init(pieRef.value)
  pieChart.setOption({
    tooltip: { trigger: 'item' }, legend: { bottom: 0 },
    series: [{ type: 'pie', radius: '60%', center: ['50%', '44%'], data: [
      { value: filtered.value.reduce((a, b) => a + b.aCount, 0), name: 'A 级危急' },
      { value: filtered.value.reduce((a, b) => a + b.bCount, 0), name: 'B 级高危' },
      { value: filtered.value.reduce((a, b) => a + b.abnormal - b.aCount - b.bCount, 0), name: 'C/D 级' }
    ] }]
  })
}
function renderCharts() { barChart?.dispose(); pieChart?.dispose(); nextTick(render) }
function resize() { barChart?.resize(); pieChart?.resize() }
function load() { renderCharts(); ElMessage.success('汇总数据已按部门与体检时间刷新') }
onMounted(async () => { await nextTick(); render(); window.addEventListener('resize', resize) })
onBeforeUnmount(() => { window.removeEventListener('resize', resize); barChart?.dispose(); pieChart?.dispose() })
</script>
<style scoped lang="scss">
.stat-card .foot { color:#6b7280; font-size:12px; margin-top:8px; }
.chart-row { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:14px; }
.card-title { font-weight:600; margin-bottom:14px; }
.chart { height:260px; }
.export-row { display:flex; align-items:center; gap:16px; margin-top:16px; }
.export-row > :last-child { margin-left:auto; }
@media (max-width:1100px) { .chart-row { grid-template-columns:1fr; } }
</style>
