<template>
  <div class="page">
    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" actions selectable :action-width="250" storage-key="hms-cols-chief" @selection-change="onSelectionChange">
      <template #toolbar>
        <span class="text-muted">待总检记录（默认体检日期当天，可点「历史数据」放宽区间）</span>
        <el-checkbox v-model="historyData" size="small" style="margin-left:auto">历史数据</el-checkbox>
        <el-checkbox v-model="rangeSearch" size="small">范围检索</el-checkbox>
        <el-button size="small" @click="revokeBatch">撤销总检总审</el-button>
        <el-button size="small" @click="openNoPass">审核不通过</el-button>
      </template>
      <template #actions="{ row }">
        <el-button link @click="openArchive(row)">档案</el-button>
        <el-button link type="primary" @click="start(row)">总检</el-button>
        <el-button link type="warning" @click="revokeOne(row)">撤销</el-button>
      </template>
    </ProTable>

    <!-- 列表下方：体检结果明细（按科室页签） -->
    <div class="page-card detail-card">
      <div class="card-head">
        <span class="card-title">体检结果明细</span>
        <span class="text-muted">{{ current?.name || '请先选中人员' }} · 字体
          <el-radio-group v-model="fontSize" size="small">
            <el-radio-button value="large">大</el-radio-button>
            <el-radio-button value="default">中</el-radio-button>
            <el-radio-button value="small">小</el-radio-button>
          </el-radio-group>
        </span>
      </div>
      <el-tabs v-model="detailDept" size="small" v-if="current">
        <el-tab-pane v-for="d in detailDepts" :key="d" :label="d" :name="d">
          <el-table :data="detailRows" size="small" border max-height="200" :row-class-name="() => `font-${fontSize}`">
            <el-table-column prop="groupName" label="组合项目" min-width="150" />
            <el-table-column prop="itemName" label="项目" min-width="120" />
            <el-table-column prop="rawText" label="结果" width="100" />
            <el-table-column prop="abnormal" label="状态" width="90">
              <template #default="{row}"><el-tag size="small" :type="row.abnormal === '正常' ? 'success' : 'danger'" effect="plain">{{ row.abnormal }}</el-tag></template>
            </el-table-column>
            <el-table-column label="标识" width="90">
              <template #default="{row}"><span v-if="row.abnormal !== '正常'" class="abnormal">D</span><span v-if="row.images" class="img-flag"> C 图片</span></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
      <el-empty v-else description="选中人员后按科室页签展示组合项目结果" :image-size="50" />
      <div v-if="noPassReason" class="no-pass">总审不通过原因（按体检类别）：{{ noPassReason }}</div>
    </div>

    <!-- 总检诊台覆盖层：点击「总检」后替换界面 -->
    <ChiefWorkbench v-if="workbenchVisitNo" :visit-no="workbenchVisitNo" @close="workbenchVisitNo = ''" @submitted="onSubmitted" />

    <!-- 审核不通过弹窗 -->
    <el-dialog v-model="noPassDlg" title="总审不通过人员" width="720px">
      <el-table :data="noPassList" size="small" border max-height="420">
        <el-table-column prop="visitNo" label="体检号" width="160" />
        <el-table-column prop="name" label="姓名" width="90" />
        <el-table-column prop="examType" label="体检类别" width="110" />
        <el-table-column prop="reason" label="不通过原因" min-width="200" show-overflow-tooltip />
        <el-table-column prop="time" label="时间" width="150" />
      </el-table>
      <template #footer><el-button type="primary" @click="noPassDlg = false">关闭</el-button></template>
    </el-dialog>

    <!-- 人员档案：与「在检管理1」档案按钮同一版式 -->
    <ArchiveDrawer v-model="arcOpen" :row="arcRow" />
  </div>
</template>
<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import ChiefWorkbench from './ChiefWorkbench.vue'
import ArchiveDrawer from '@/components/reg/ArchiveDrawer.vue'
import { v2Api, v2Try, logAction, currentUser } from '@/utils/v2'
import { flowApi } from '@/api'

const tableRef = ref()
const current = ref(null)
const selected = ref([])
const workbenchVisitNo = ref('')
const historyData = ref(false)
const rangeSearch = ref(false)
const fontSize = ref('default')
const detailDept = ref('')
const detailRows = ref([])
const noPassDlg = ref(false)
const noPassList = ref([])
const noPassReason = ref('')
/* 人员档案弹窗（与在检管理1 的【档案】一致） */
const arcOpen = ref(false)
const arcRow = ref({})

function openArchive(row) {
  arcRow.value = {
    no: row.visitNo,
    name: row.name,
    sex: row.gender,
    age: row.age,
    pkgName: row.packageName,
    unit: row.companyName,
    examTypeName: row.examTypeName,
    statusText: row.generalStatusText
  }
  arcOpen.value = true
}

const columns = [
  { prop: 'visitNo', label: '体检号', width: 165, search: true },
  { prop: 'name', label: '姓名', width: 90, search: true },
  { prop: 'gender', label: '性别', width: 60 },
  { prop: 'generalStatusText', label: '总检状态', width: 110 },
  { prop: 'examTypeName', label: '体检类别', width: 110 },
  { prop: 'packageName', label: '套餐名称', minWidth: 140 },
  { prop: 'hazardFactors', label: '危害因素', width: 110 },
  { prop: 'checkinTime', label: '到检时间', width: 165 }
]
/** 读主干：待总检人员（预总检通过/总检中），无演示兜底（BUG-001/002 修复）。 */
const fetch = async (params) => {
  try {
    const data = await flowApi.chiefList('chief', params?.keyword || '')
    const list = (Array.isArray(data) ? data : []).map((r) => ({
      ...r,
      generalStatusText: r.statusText || '未总检',
      examTypeName: r.examType === 'OCCUPATION' ? '职业体检' : '健康体检',
      gender: r.genderText || r.gender || '男',
      hazardFactors: r.hazardFactors || '-'
    }))
    return { list, total: list.length }
  } catch (e) { return { list: [], total: 0 } }
}

const detailDepts = computed(() => [...new Set(detailRows.value.map(r => r.deptName).filter(Boolean))])

function onSelectionChange(rows) {
  selected.value = rows || []
  if (rows?.length === 1) {
    current.value = rows[0]
    loadDetail(rows[0].visitNo)
  } else if (!rows?.length) {
    current.value = null
    detailRows.value = []
  }
}
async function loadDetail(visitNo) {
  detailRows.value = await v2Try(v2Api.generalResults(visitNo), [])
  detailDept.value = detailDepts.value[0] || ''
  const tip = await v2Try(v2Api.generalTip(visitNo), {})
  noPassReason.value = tip?.auditReason || ''
}
function start(row) {
  current.value = row
  workbenchVisitNo.value = row.visitNo
  logAction('general-check', 'list.start', '开始总检：' + row.visitNo)
}
function onSubmitted() { tableRef.value?.load() }
async function revokeOne(row) {
  try {
    const reason = await ElMessageBox.prompt(`撤销 ${row.name} 的总检总审，请填写原因`, '提示', {
      inputValue: '结论需复核', inputPattern: /\S+/, inputErrorMessage: '原因不能为空'
    })
    const r = await v2Try(v2Api.generalRevoke({ visitNo: row.visitNo, recheck: false, reason: reason.value, userId: currentUser().username || 'admin', userName: currentUser().realName || '总检医生' }), null)
    if (r) { ElMessage.success('已撤销'); tableRef.value?.load() }
  } catch (e) { /* 取消 */ }
}
async function revokeBatch() {
  if (!selected.value.length) return ElMessage.warning('请先勾选人员')
  try { await ElMessageBox.confirm(`确认撤销选中 ${selected.value.length} 人的总检总审？`, '提示', { type: 'warning' }) } catch (e) { return }
  for (const row of selected.value) {
    await v2Try(v2Api.generalRevoke({ visitNo: row.visitNo, recheck: false, reason: '批量撤销', userId: currentUser().username || 'admin' }), null)
  }
  ElMessage.success('已批量撤销')
  tableRef.value?.load()
}
async function openNoPass() {
  noPassList.value = await v2Try(v2Api.generalAuditNoPass(50), [])
  noPassDlg.value = true
}
onMounted(() => { logAction('general-check', 'page.open', '打开总检列表页') })
</script>
<style scoped lang="scss">
.page { padding: 12px; }
.card-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.card-title { font-weight: 600; border-left: 3px solid #1668dc; padding-left: 8px; }
.text-muted { color: #94a3b8; font-size: 12px; }
.detail-card { margin-top: 12px; background: #fff; border-radius: 6px; padding: 14px; }
.no-pass { color: #d9001b; font-size: 12px; margin-top: 8px; }
.abnormal { color: #d9001b; font-weight: 700; }
.img-flag { color: #1668dc; font-size: 12px; }
:deep(.font-large) { font-size: 15px; } :deep(.font-small) { font-size: 11px; }
</style>
