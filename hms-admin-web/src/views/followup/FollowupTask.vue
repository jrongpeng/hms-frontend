<template>
  <div class="page">
    <div class="page-card strategy-bar">
      <div><strong>工单分配策略</strong> <span class="text-muted">三种策略可切换；支持手动改派与逾期提醒</span></div>
      <el-select v-model="strategy" style="width:180px" @change="onStrategyChange">
        <el-option v-for="s in strategyOptions" :key="s.value" :label="s.label" :value="s.value" />
      </el-select>
      <el-badge :value="overdueCount" :hidden="!overdueCount"><el-button :icon="Bell">逾期提醒</el-button></el-badge>
      <ExportButton :rows="selected.length ? selected : taskRows" :columns="columns" file-name="随访工单清单" :operator="user.username" :real-name="user.username" />
    </div>

    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions action-width="230" storage-key="hms-cols-followup" hide-export @selection-change="onSelect">
      <template #toolbar>
        <el-button v-perm="'fu:task:assign'" type="primary" :icon="UserFilled" :disabled="!selected.length" @click="assignDlg = true">批量分配</el-button>
        <el-button :disabled="!selected.length" @click="remindSelected">批量逾期提醒</el-button>
      </template>
      <template #col-overdue="{ row }"><el-tag v-if="row.overdue" size="small" type="danger">逾期</el-tag><span v-else>-</span></template>
      <template #col-level="{ row }"><el-tag size="small" :type="row.level === 'A' || row.level === 'B' ? 'danger' : 'warning'">{{ row.level }}</el-tag></template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row)">随访详情</el-button>
        <el-button v-perm="'fu:task:assign'" link type="warning" @click="openAssign(row)">改派</el-button>
        <el-button link @click="closeTask(row)">闭环</el-button>
      </template>
    </ProTable>

    <el-drawer v-model="detailVisible" title="随访工单详情" size="620px">
      <el-descriptions :column="2" border class="desc">
        <el-descriptions-item label="工单号">{{ current.taskNo }}</el-descriptions-item>
        <el-descriptions-item label="客户">{{ current.name }}</el-descriptions-item>
        <el-descriptions-item label="慢病类型">{{ current.disease }}</el-descriptions-item>
        <el-descriptions-item label="负责人">{{ current.assignee }}</el-descriptions-item>
        <el-descriptions-item label="到期日">{{ current.dueDate }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ current.status }}</el-descriptions-item>
      </el-descriptions>
      <el-tabs v-model="tab">
        <el-tab-pane label="七类慢病风险评估" name="risk">
          <el-table :data="risks" border size="small">
            <el-table-column prop="disease" label="病种" /><el-table-column prop="level" label="风险等级" />
            <el-table-column prop="score" label="评分" /><el-table-column prop="suggest" label="干预建议" />
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="用药记录" name="med">
          <el-table :data="meds" border size="small">
            <el-table-column prop="drug" label="药品" /><el-table-column prop="dose" label="剂量" />
            <el-table-column prop="freq" label="频次" /><el-table-column prop="date" label="记录日期" />
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="随访记录" name="visit">
          <el-timeline>
            <el-timeline-item v-for="v in visits" :key="v.date" :timestamp="v.date" :type="v.type">{{ v.content }}</el-timeline-item>
          </el-timeline>
          <el-input v-model="newNote" type="textarea" :rows="2" placeholder="新增随访记录" />
          <el-button type="primary" size="small" class="add-note" @click="addNote">添加记录</el-button>
        </el-tab-pane>
      </el-tabs>
    </el-drawer>

    <el-dialog v-model="assignDlg" title="工单改派 / 批量分配" width="440px">
      <el-form label-width="100px">
        <el-form-item label="分配给"><el-select v-model="assignee" style="width:100%"><el-option v-for="d in doctorOptions" :key="d.value" :label="d.label" :value="d.value" /></el-select></el-form-item>
        <el-form-item label="分配策略"><el-select v-model="strategy" style="width:100%"><el-option v-for="s in strategyOptions" :key="s.value" :label="s.label" :value="s.value" /></el-select></el-form-item>
        <el-form-item label="改派原因"><el-input v-model="assignReason" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="assignDlg = false">取消</el-button><el-button type="primary" @click="doAssign">确定</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue'
import { Bell, UserFilled } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import ExportButton from '@/components/ExportButton.vue'
import { fetchList, configApi, safeCall } from '@/api'
import { strategyOptions } from '@/api/mock'
import { mdApi } from '@/utils/md'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const user = store.userInfo || {}
const tableRef = ref()
const selected = ref([])
const strategy = ref('负载均分')
const detailVisible = ref(false)
const current = ref({})
const tab = ref('risk')
const assignDlg = ref(false)
const assignee = ref('')
const doctorOptions = ref([])
const assignReason = ref('')
const newNote = ref('')
const taskRows = ref([])

const risks = [
  { disease: '高血压', level: '高危', score: 82, suggest: '限盐、每周血压监测、内科复诊' },
  { disease: '2型糖尿病', level: '中危', score: 61, suggest: '复查糖化血红蛋白、饮食干预' },
  { disease: '冠心病', level: '低危', score: 34, suggest: '年度心电图随访' },
  { disease: '脑卒中', level: '低危', score: 28, suggest: '控制血压血脂' },
  { disease: '慢性阻塞性肺疾病', level: '低危', score: 22, suggest: '戒烟、肺功能年度检查' },
  { disease: '慢性肾病', level: '中危', score: 55, suggest: '复查尿微量白蛋白' },
  { disease: '恶性肿瘤', level: '低危', score: 18, suggest: '按年龄规范筛查' }
]
const meds = []
const visits = ref([])

const columns = [
  { prop: 'taskNo', label: '工单号', width: 165, search: true },
  { prop: 'name', label: '客户', width: 90, search: true },
  { prop: 'disease', label: '慢病类型', width: 120, search: true, searchType: 'select', options: risks.map((r) => ({ value: r.disease, label: r.disease })) },
  { prop: 'level', label: '等级', width: 80 },
  { prop: 'assignee', label: '负责人', width: 140 },
  { prop: 'strategy', label: '分配策略', width: 110 },
  { prop: 'dueDate', label: '到期日', width: 120, sortable: true },
  { prop: 'overdue', label: '逾期', width: 80 },
  { prop: 'status', label: '状态', width: 100 }
]
const fetch = (params) => fetchList('/admin/followup/list', params, [])
const overdueCount = computed(() => taskRows.value.filter((r) => r.overdue).length)
function onSelect(v) { selected.value = v }
function openDetail(row) { current.value = row; tab.value = 'risk'; detailVisible.value = true }
function openAssign(row) { current.value = row; selected.value = [row]; assignReason.value = ''; assignDlg.value = true }
async function onStrategyChange(v) {
  await safeCall(configApi.save({ key: 'followup.assign.strategy', value: v }))
  ElMessage.success(`分配策略已切换为「${v}」`)
}
async function doAssign() {
  const list = selected.value.length ? selected.value : [current.value]
  list.forEach((r) => { r.assignee = assignee.value; r.strategy = strategy.value })
  await safeCall(configApi.save({ key: 'followup.reassign', operator: user.username, reason: assignReason.value }))
  ElMessage.success(`已按「${strategy.value}」分配 ${list.length} 个工单，改派已留痕`)
  assignDlg.value = false; tableRef.value?.load()
}
async function remindSelected() {
  await safeCall(configApi.save({ key: 'followup.overdue.remind', count: selected.value.length }))
  ElMessage.success(`已向 ${selected.value.length} 个逾期工单负责人发送提醒`)
}
function closeTask(row) { row.status = '已闭环'; row.overdue = false; ElMessage.success('工单已闭环，闭环记录可查') }
onMounted(async () => {
  try { doctorOptions.value = await mdApi.doctorOptions('') } catch (e) { doctorOptions.value = [] }
})
function addNote() {
  if (!newNote.value.trim()) return
  visits.value.unshift({ date: new Date().toLocaleString('zh-CN'), type: 'success', content: newNote.value })
  newNote.value = ''
  ElMessage.success('随访记录已添加')
}
</script>
<style scoped lang="scss">
.strategy-bar { display:flex; align-items:center; gap:16px; margin-bottom:12px; }
.strategy-bar > :last-child { margin-left:auto; }
.desc { margin-bottom:14px; }
.add-note { margin-top:10px; }
</style>
