<template>
  <div class="page">
<ProTable ref="tableRef" :columns="columns" :fetch="fetch" actions action-width="220" storage-key="hms-cols-kbaudit">
      <template #toolbar><span class="text-muted">待审核 {{ pending.length }} 条</span></template>
      <template #col-visibility="{ row }"><el-tag size="small" type="warning">{{ row.visibility }}</el-tag></template>
      <template #actions="{ row }">
        <el-button v-perm="'kb:conclusion:audit'" link type="primary" @click="approve(row)">通过</el-button>
        <el-button v-perm="'kb:conclusion:audit'" link type="warning" @click="openReject(row)">驳回</el-button>
        <el-button v-perm="'kb:conclusion:delete'" link type="danger" @click="remove(row)">删除</el-button>
      </template>
    </ProTable>
<el-drawer v-model="detailVisible" title="结论审核详情" size="560px">
      <el-descriptions :column="2" border class="desc">
        <el-descriptions-item label="标题" :span="2">{{ current.title }}</el-descriptions-item>
        <el-descriptions-item label="科室">{{ current.dept }}</el-descriptions-item>
        <el-descriptions-item label="提交医生">{{ current.source }}</el-descriptions-item>
        <el-descriptions-item label="可见性">{{ current.visibility }}</el-descriptions-item>
        <el-descriptions-item label="提交时间">{{ current.updatedAt }}</el-descriptions-item>
      </el-descriptions>
      <h4>结论正文</h4><div class="body-box">{{ current.body }}</div>
      <h4>分享范围</h4><div class="text-muted">{{ current.sharedTo?.length ? current.sharedTo.join('、') : '未分享（私有）' }}</div>
      <h4>操作留痕</h4>
      <el-timeline>
        <el-timeline-item v-for="l in current.logs || []" :key="l.time" :timestamp="l.time" :type="l.type">{{ l.content }}</el-timeline-item>
      </el-timeline>
      <template #footer>
        <el-button @click="openReject(current)">驳回</el-button>
        <el-button type="primary" @click="approve(current)">审核通过并转公共</el-button>
      </template>
    </el-drawer>
<el-dialog v-model="rejectDlg" title="驳回结论" width="460px">
      <el-form label-width="90px">
        <el-form-item label="驳回理由" required><el-input v-model="reason" type="textarea" :rows="3" placeholder="驳回后退回提交人修改，理由将留痕" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="rejectDlg = false">取消</el-button><el-button type="primary" @click="doReject">确认驳回</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, configApi, safeCall } from '@/api'

const tableRef = ref()
const rows = ref([])
const detailVisible = ref(false)
const current = ref({})
const rejectDlg = ref(false)
const reason = ref('')

const columns = [
  { prop: 'title', label: '结论标题', minWidth: 230, search: true },
  { prop: 'dept', label: '科室', width: 100 },
  { prop: 'source', label: '提交医生', width: 110, search: true },
  { prop: 'visibility', label: '当前可见性', width: 110 },
  { prop: 'auditStatus', label: '审核状态', width: 110 },
  { prop: 'updatedAt', label: '提交时间', width: 165, sortable: true }
]
const fetch = (params) => fetchList('/admin/kb/audit/list', params, rows.value)
const pending = computed(() => rows.value.filter((r) => r.auditStatus === '待审核'))
function log(row, content, type = 'primary') {
  row.logs = [...(row.logs || []), { time: new Date().toLocaleString('zh-CN').replace(/\//g, '-'), type, content }]
}
async function approve(row) {
  if (!row.id) return
  row.auditStatus = '已通过'; row.visibility = '公共'
  log(row, `管理员审核通过，结论转为公共`, 'success')
  await safeCall(configApi.save({ key: 'kb.audit.log', action: 'APPROVE', id: row.id }))
  ElMessage.success(`「${row.title}」已通过审核并转为公共结论`)
  detailVisible.value = false; tableRef.value?.load()
}
function openReject(row) { current.value = row; reason.value = ''; rejectDlg.value = true }
async function doReject() {
  if (!reason.value.trim()) return ElMessage.warning('驳回必须填写理由')
  current.value.auditStatus = '已驳回'; current.value.visibility = '私有'
  log(current.value, `管理员驳回：${reason.value}`, 'warning')
  await safeCall(configApi.save({ key: 'kb.audit.log', action: 'REJECT', id: current.value.id, reason: reason.value }))
  ElMessage.success('已驳回并退回提交人修改，理由已留痕')
  rejectDlg.value = false; detailVisible.value = false; tableRef.value?.load()
}
async function remove(row) {
  await ElMessageBox.confirm(`确认删除结论「${row.title}」？删除留痕可查。`, '删除确认', { type: 'warning' })
  await safeCall(configApi.save({ key: 'kb.audit.log', action: 'DELETE', id: row.id, title: row.title }))
  rows.value = rows.value.filter((r) => r.id !== row.id)
  ElMessage.success('已删除，删除留痕已记录')
  tableRef.value?.load()
}
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
.desc { margin-bottom:16px; }
.body-box { padding:12px; background:#f9fafb; border:1px solid #e5e9f0; border-radius:4px; white-space:pre-wrap; margin-bottom:16px; }
</style>
