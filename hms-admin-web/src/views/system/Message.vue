<template>
  <div class="page">
    <div class="page-card config-bar">
      <div><strong>消息重试配置</strong> <span class="text-muted">RabbitMQ 异步；失败落库并支持手动重发</span></div>
      <el-form :inline="true" :model="retry" class="inline-form">
        <el-form-item label="最大重试次数"><el-input-number v-model="retry.max" :min="1" :max="5" size="small" /></el-form-item>
        <el-form-item label="间隔（秒）"><el-input v-model="retry.interval" size="small" style="width:180px" placeholder="10,30,60,120,300" /></el-form-item>
        <el-form-item><el-button type="primary" size="small" @click="saveRetry">保存</el-button></el-form-item>
      </el-form>
    </div>

    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions action-width="180" storage-key="hms-cols-message" @selection-change="onSelect">
      <template #toolbar>
        <el-button type="primary" :icon="RefreshRight" :disabled="!selected.length" @click="batchRetry">批量重发</el-button>
        <el-button :icon="Bell" @click="tplDlg = true">消息模板</el-button>
        <el-button :icon="Timer" @click="jobDlg = true">定时任务开关</el-button>
      </template>
      <template #col-retryCount="{ row }"><el-tag size="small" :type="Number(row.retryCount) >= 5 ? 'danger' : 'warning'">{{ row.retryCount }} / 5</el-tag></template>
      <template #actions="{ row }"><el-button link type="primary" @click="retryOne(row)">手动重发</el-button></template>
    </ProTable>

    <el-dialog v-model="tplDlg" title="消息模板配置" width="620px">
      <el-form :model="tpl" label-position="top">
        <el-form-item label="A/B 阳性通知"><el-input v-model="tpl.ab" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="C/D 站内提醒"><el-input v-model="tpl.cd" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="随访逾期提醒"><el-input v-model="tpl.overdue" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="复查提醒"><el-input v-model="tpl.recheck" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="tplDlg = false">取消</el-button><el-button type="primary" @click="saveTpl">保存模板</el-button></template>
    </el-dialog>

    <el-dialog v-model="jobDlg" title="定时任务（可开关、可手动触发、保存执行日志）" width="520px">
      <div v-for="j in jobList" :key="j.key" class="job-row">
        <span>{{ j.label }}</span>
        <el-switch v-model="j.enabled" active-text="启用" inactive-text="停用" />
        <el-button size="small" @click="trigger(j)">手动触发</el-button>
      </div>
      <template #footer><el-button type="primary" @click="saveJobs">保存开关</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { RefreshRight, Bell, Timer } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, messageApi, configApi, safeCall } from '@/api'

const tableRef = ref()
const selected = ref([])
const rows = ref([])
const retry = reactive({ max: 5, interval: '10,30,60,120,300', operatorId: '100' })
const tplDlg = ref(false)
const jobDlg = ref(false)
const tpl = reactive({
  ab: '【{org}】{name}，{item} 结果 {level} 级阳性，请及时复查（站内+短信+小程序）',
  cd: '【{org}】{name}，{item} 结果异常，仅站内提醒',
  overdue: '您有 {count} 条随访工单已逾期，请及时处理',
  recheck: '{name} 您好，{item} 需在 {date} 前复查'
})
const jobList = reactive([
  { key: 'recheck', label: '复查提醒', enabled: true }, { key: 'overdue', label: '随访逾期提醒', enabled: true },
  { key: 'assign', label: '工单自动分配', enabled: true }, { key: 'summary', label: '统计汇总', enabled: false }
])
const columns = [
  { prop: 'title', label: '消息标题', minWidth: 220, search: true },
  { prop: 'type', label: '渠道', width: 100, search: true, searchType: 'select', options: [
    { value: '短信', label: '短信' }, { value: '小程序', label: '小程序' }, { value: '站内', label: '站内' }
  ] },
  { prop: 'retryCount', label: '已重试', width: 100 },
  { prop: 'lastError', label: '失败原因', minWidth: 180, abnormal: true },
  { prop: 'createdAt', label: '失败时间', width: 165, sortable: true },
  { prop: 'status', label: '状态', width: 100 }
]
const fetch = (params) => fetchList('/admin/message/fail/list', params, rows.value)
function onSelect(v) { selected.value = v }
async function retryOne(row) {
  await safeCall(messageApi.retry(row.id, retry.operatorId))
  rows.value = rows.value.filter((m) => m.id !== row.id)
  ElMessage.success('已重新投递消息，可从失败列表移除')
  tableRef.value?.load()
}
async function batchRetry() {
  await safeCall(messageApi.retryBatch(selected.value.map((r) => r.id), retry.operatorId))
  const ids = new Set(selected.value.map((r) => r.id))
  rows.value = rows.value.filter((m) => !ids.has(m.id))
  ElMessage.success(`已批量重发 ${selected.value.length} 条消息`)
  tableRef.value?.load()
}
async function saveRetry() {
  await safeCall(messageApi.retryConfig({ maxRetry: retry.max, intervalSeconds: retry.interval }))
  ElMessage.success('重试配置已保存（最多 5 次，间隔可配）')
}
async function saveTpl() { await safeCall(configApi.save({ key: 'message.templates', value: { ...tpl } })); tplDlg.value = false; ElMessage.success('消息模板已保存') }
async function saveJobs() { await safeCall(configApi.save({ key: 'job.switches', value: jobList.map((j) => ({ key: j.key, enabled: j.enabled })) })); ElMessage.success('定时任务开关已保存') }
async function trigger(j) { await safeCall(configApi.save({ key: 'job.trigger', job: j.key })); ElMessage.success(`已手动触发「${j.label}」，执行日志已保存`) }
</script>
<style scoped lang="scss">
.config-bar { display:flex; align-items:center; gap:20px; flex-wrap:wrap; margin-bottom:12px; }
.inline-form { margin-left:auto; }
.inline-form :deep(.el-form-item) { margin-bottom:0; }
.job-row { display:flex; align-items:center; gap:16px; padding:10px 0; border-bottom:1px solid #eee; }
.job-row > span:first-child { width:140px; }
</style>
