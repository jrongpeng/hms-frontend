<template>
  <div class="page">
    <div class="page-card switch-bar">
      <div><strong>告警总开关</strong> <span class="text-muted">A/B 级推送站内 + 短信 + 小程序（医生、管理员、健康管理师、客户）；C/D 级仅站内提醒</span></div>
      <el-switch v-model="alertEnabled" active-text="开启" inactive-text="关闭" @change="saveSwitch" />
      <ExportButton :rows="selected.length ? selected : (tableRef ? tableRef.rows : [])" :columns="columns" file-name="阳性告警清单" :operator="user.username" :real-name="user.username" />
    </div>
    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions action-width="220" storage-key="hms-cols-positive" hide-export @selection-change="onSelect">
      <template #toolbar>
        <el-button :icon="Bell" :disabled="!selected.length" @click="notifySelected">批量通知</el-button>
        <el-button v-perm="'exam:result'" :icon="Refresh" @click="tableRef.load()">重新计算分级</el-button>
      </template>
      <template #col-level="{ row }"><el-tag size="small" :type="levelType(row.level)">{{ row.level }} 级</el-tag></template>
      <template #col-notify="{ row }"><span :class="{ muted: row.level === 'C' || row.level === 'D' }">{{ row.notify }}</span></template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row)">详情</el-button>
        <el-button link type="warning" @click="openDowngrade(row)">等级下调</el-button>
        <el-button link @click="notify(row)">通知</el-button>
      </template>
    </ProTable>

    <el-drawer v-model="detailVisible" title="阳性告警详情" size="520px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="体检号">{{ current.visitNo }}</el-descriptions-item>
        <el-descriptions-item label="姓名">{{ current.name }}</el-descriptions-item>
        <el-descriptions-item label="分级">{{ current.level }}</el-descriptions-item>
        <el-descriptions-item label="发现时间">{{ current.foundTime }}</el-descriptions-item>
        <el-descriptions-item label="异常项目">{{ current.itemName }}</el-descriptions-item>
        <el-descriptions-item label="结果">{{ current.rawText }}</el-descriptions-item>
      </el-descriptions>
      <h4>通知对象与渠道</h4>
      <el-checkbox-group v-model="channels" :disabled="current.level === 'C' || current.level === 'D'">
        <el-checkbox v-for="c in ['站内消息','短信','小程序通知','医生','管理员','健康管理师','客户']" :key="c" :value="c">{{ c }}</el-checkbox>
      </el-checkbox-group>
      <el-alert v-if="current.level === 'C' || current.level === 'D'" type="info" :closable="false" title="C/D 级仅站内提醒，不触达短信与小程序" class="tip" />
      <h4>留痕记录</h4>
      <el-timeline>
        <el-timeline-item timestamp="2026-12-05 09:32" type="danger">系统判定 {{ current.level }} 级阳性</el-timeline-item>
        <el-timeline-item timestamp="2026-12-05 09:33">按模板生成通知内容并投递 MQ</el-timeline-item>
      </el-timeline>
    </el-drawer>

    <el-dialog v-model="downDlg" title="等级下调" width="480px">
      <el-form label-width="100px">
        <el-form-item label="当前等级"><el-tag>{{ current.level }}</el-tag></el-form-item>
        <el-form-item label="调整为"><el-select v-model="toLevel" style="width:100%"><el-option v-for="l in ['B','C','D']" :key="l" :label="`${l} 级`" :value="l" /></el-select></el-form-item>
        <el-form-item label="下调理由" required><el-input v-model="downReason" type="textarea" :rows="3" placeholder="等级下调必须填写理由并留痕" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="downDlg = false">取消</el-button><el-button type="primary" @click="doDowngrade">确认下调</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { Bell, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import ExportButton from '@/components/ExportButton.vue'
import { fetchList, configApi, safeCall } from '@/api'
import { levelOptions } from '@/api/mock'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const user = store.userInfo || {}
const tableRef = ref()
const selected = ref([])
const alertEnabled = ref(true)
const detailVisible = ref(false)
const current = ref({})
const channels = ref(['站内消息', '短信', '小程序通知'])
const downDlg = ref(false)
const toLevel = ref('C')
const downReason = ref('')

const columns = [
  { prop: 'visitNo', label: '体检号', width: 175, search: true },
  { prop: 'name', label: '姓名', width: 90, search: true },
  { prop: 'level', label: '分级', width: 90, search: true, searchType: 'select', options: levelOptions },
  { prop: 'itemName', label: '异常项目', minWidth: 140 },
  { prop: 'rawText', label: '结果', width: 150, abnormal: true },
  { prop: 'notify', label: '通知渠道', width: 170 },
  { prop: 'foundTime', label: '发现时间', width: 165 },
  { prop: 'status', label: '状态', width: 100 }
]
const fetch = (params) => fetchList('/admin/positive/list', params, [])
onMounted(async () => {
  const cfg = await safeCall(configApi.get('alert.enabled'), null)
  if (cfg?.value != null) alertEnabled.value = String(cfg.value) !== 'false'
})
async function saveSwitch(v) {
  await safeCall(configApi.save({ key: 'alert.enabled', value: String(v) }))
  ElMessage.success(`告警总开关已${v ? '开启' : '关闭'}`)
}
function levelType(l) { return l === 'A' || l === 'B' ? 'danger' : l === 'C' ? 'warning' : 'info' }
function onSelect(v) { selected.value = v }
function openDetail(row) { current.value = row; detailVisible.value = true; channels.value = row.level === 'C' || row.level === 'D' ? ['站内消息'] : ['站内消息', '短信', '小程序通知'] }
function openDowngrade(row) { current.value = row; downReason.value = ''; toLevel.value = 'C'; downDlg.value = true }
async function doDowngrade() {
  if (!downReason.value.trim()) return ElMessage.warning('等级下调必须填写理由')
  const old = current.value.level
  current.value.level = toLevel.value
  current.value.notify = toLevel.value === 'C' || toLevel.value === 'D' ? '站内' : '站内+短信+小程序'
  await safeCall(configApi.save({ key: 'positive.downgrade.log', from: old, to: toLevel.value, reason: downReason.value, visitNo: current.value.visitNo }))
  ElMessage.success(`已由 ${old} 级下调为 ${toLevel.value} 级，理由已留痕`)
  downDlg.value = false; tableRef.value?.load()
}
async function notify(row) {
  if (!alertEnabled.value) return ElMessage.warning('告警总开关已关闭')
  if (row.level === 'C' || row.level === 'D') return ElMessage.info('C/D 级仅站内提醒')
  await safeCall(configApi.save({ key: 'positive.notify', visitNo: row.visitNo }))
  ElMessage.success(`已发送站内消息、短信与小程序通知（${row.name}）`)
}
async function notifySelected() { for (const r of selected.value) await notify(r) }
</script>
<style scoped lang="scss">
.switch-bar { display:flex; align-items:center; gap:18px; margin-bottom:12px; }
.switch-bar > :last-child { margin-left:auto; }
.muted { color:#6b7280; }
.tip { margin:14px 0; }
</style>
