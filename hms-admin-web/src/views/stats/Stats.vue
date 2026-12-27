<template>
  <div class="page">
    <QueryForm :fields="fields" :model="query" ref="queryRef" :collapse-count="3" @search="load" @reset="load" />
    <div class="stat-grid">
      <div class="stat-card" v-for="s in cards" :key="s.label"><div class="label">{{ s.label }}</div><div class="value">{{ s.value }}</div><div class="foot">{{ s.foot }}</div></div>
    </div>
    <div class="chart-row">
      <div class="page-card"><div class="card-title">各院区登记量</div><div ref="barRef" class="chart"></div></div>
      <div class="page-card"><div class="card-title">阳性分级趋势</div><div ref="lineRef" class="chart"></div></div>
      <div class="page-card"><div class="card-title">套餐分布</div><div ref="pieRef" class="chart"></div></div>
    </div>
    <div class="page-card">
      <div class="card-title">科室异常统计</div>
      <el-table :data="deptStats" border>
        <el-table-column prop="dept" label="科室" /><el-table-column prop="total" label="检查项次" />
        <el-table-column prop="abnormal" label="异常项次"><template #default="s"><span class="abnormal">{{ s.row.abnormal }}</span></template></el-table-column>
        <el-table-column prop="rate" label="异常率" /><el-table-column prop="top" label="最高频异常项目" />
      </el-table>
      <div class="export-row">
        <ExportButton :rows="deptStats" :columns="exportCols" file-name="统计报表" :operator="user.username" :real-name="user.username" />
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import QueryForm from '@/components/QueryForm.vue'
import ExportButton from '@/components/ExportButton.vue'
import { campusOptions } from '@/api/mock'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const user = store.userInfo || {}
const queryRef = ref()
const query = reactive({ campus: '', examDate: '', dept: '' })
const fields = [
  { prop: 'campus', label: '院区', type: 'select', options: campusOptions },
  { prop: 'examDate', label: '体检时间', type: 'daterange' },
  { prop: 'dept', label: '科室', type: 'select', options: [
    { value: '检验科', label: '检验科' }, { value: '影像科', label: '影像科' }, { value: '心电室', label: '心电室' }
  ] }
]
const cards = [
  { label: '体检人次', value: 1286, foot: '本统计周期' },
  { label: '异常检出', value: 327, foot: '异常率 25.4%' },
  { label: 'AB 级阳性', value: 18, foot: '均已通知' },
  { label: '报告出具', value: 1104, foot: '出具率 85.8%' }
]
const deptStats = [
  { dept: '检验科', total: 642, abnormal: 168, rate: '26.2%', top: '空腹血糖偏高' },
  { dept: '生化室', total: 388, abnormal: 92, rate: '23.7%', top: '总胆固醇偏高' },
  { dept: '影像科', total: 214, abnormal: 41, rate: '19.2%', top: '甲状腺结节' },
  { dept: '心电室', total: 198, abnormal: 26, rate: '13.1%', top: '窦性心律不齐' }
]
const exportCols = [
  { label: '科室', prop: 'dept' }, { label: '检查项次', prop: 'total' },
  { label: '异常项次', prop: 'abnormal' }, { label: '异常率', prop: 'rate' }, { label: '最高频异常项目', prop: 'top' }
]
const barRef = ref(); const lineRef = ref(); const pieRef = ref()
let barChart = null; let lineChart = null; let pieChart = null
function render() {
  barChart = echarts.init(barRef.value)
  barChart.setOption({
    tooltip: { trigger: 'axis' }, grid: { left: 45, right: 20, top: 20, bottom: 30 },
    xAxis: { type: 'category', data: ['总院区', '东院区', '西院区'] }, yAxis: { type: 'value' },
    series: [{ type: 'bar', data: [612, 398, 276], itemStyle: { color: '#1668dc' }, barWidth: '45%' }]
  })
  lineChart = echarts.init(lineRef.value)
  lineChart.setOption({
    tooltip: { trigger: 'axis' }, legend: { data: ['A/B', 'C/D'], bottom: 0 }, grid: { left: 40, right: 20, top: 20, bottom: 40 },
    xAxis: { type: 'category', data: ['11-29', '11-30', '12-01', '12-02', '12-03', '12-04', '12-05'] }, yAxis: { type: 'value' },
    series: [
      { name: 'A/B', type: 'line', smooth: true, data: [2, 3, 1, 4, 2, 5, 3], itemStyle: { color: '#d93026' } },
      { name: 'C/D', type: 'line', smooth: true, data: [12, 15, 9, 18, 14, 21, 17], itemStyle: { color: '#f59e0b' } }
    ]
  })
  pieChart = echarts.init(pieRef.value)
  pieChart.setOption({
    tooltip: { trigger: 'item' }, legend: { bottom: 0, type: 'scroll' },
    series: [{ type: 'pie', radius: '58%', center: ['50%', '44%'], data: [
      { value: 486, name: '入职体检套餐' }, { value: 312, name: '中青年精选' }, { value: 264, name: '中老年深度' },
      { value: 138, name: '女性专项' }, { value: 86, name: '高管尊享' }
    ] }]
  })
}
function resize() { barChart?.resize(); lineChart?.resize(); pieChart?.resize() }
function load(q) { renderCharts(); ElMessage.success('统计数据已按筛选条件刷新') }
function renderCharts() { barChart?.dispose(); lineChart?.dispose(); pieChart?.dispose(); nextTick(render) }
onMounted(async () => { await nextTick(); render(); window.addEventListener('resize', resize) })
onBeforeUnmount(() => { window.removeEventListener('resize', resize); barChart?.dispose(); lineChart?.dispose(); pieChart?.dispose() })
</script>
<style scoped lang="scss">
.stat-card .foot { color:#6b7280; font-size:12px; margin-top:8px; }
.chart-row { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; margin-bottom:14px; }
.card-title { font-weight:600; margin-bottom:14px; }
.chart { height:260px; }
.export-row { display:flex; justify-content:flex-end; margin-top:14px; }
@media (max-width:1200px) { .chart-row { grid-template-columns:1fr; } }
</style>
