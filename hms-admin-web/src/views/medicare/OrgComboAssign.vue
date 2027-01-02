<template>
  <div class="page">
<div class="page-card">
      <div class="card-title">分配条件</div>
      <el-form :inline="true" :model="assignForm" class="filter-form keep-form">
        <el-form-item label="受检单位" required>
          <el-select v-model="assignForm.orgId" clearable filterable remote reserve-keyword
            :remote-method="loadOrgs" :loading="orgLoading" placeholder="输入单位名称检索" style="width:260px" @change="onOrgChange">
            <el-option v-for="o in orgs" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="单位套餐" required>
          <el-select v-model="assignForm.orgComboId" filterable placeholder="请先选择单位" style="width:260px" @change="onComboChange">
            <el-option v-for="c in combos" :key="c.orgComboId" :label="`${c.comboName}（¥${money(c.agreementPrice)}）`" :value="c.orgComboId" />
          </el-select>
        </el-form-item>
        <el-form-item label="部门"><el-input v-model="assignForm.department" clearable placeholder="留空表示全单位" style="width:170px" @keyup.enter="loadRoster" /></el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="loadRoster">筛选名单</el-button>
          <el-button :icon="Refresh" @click="reset">重置</el-button>
          <el-button :icon="Download" @click="exportRoster">导出名单</el-button>
        </el-form-item>
      </el-form>
      <el-form :inline="true" :model="assignForm" class="filter-form keep-form">
        <el-form-item label="生效日期"><el-date-picker v-model="assignForm.effectiveDate" type="date" value-format="YYYY-MM-DD" style="width:160px" /></el-form-item>
        <el-form-item label="失效日期"><el-date-picker v-model="assignForm.expireDate" type="date" value-format="YYYY-MM-DD" style="width:160px" /></el-form-item>
        <el-form-item label="状态"><el-select v-model="assignForm.activeFlag" style="width:110px"><el-option label="启用" :value="1" /><el-option label="停用" :value="0" /></el-select></el-form-item>
        <el-form-item label="备注"><el-input v-model="assignForm.memo" clearable placeholder="分配备注" style="width:220px" /></el-form-item>
        <el-form-item>
          <el-button type="success" :icon="Check" :loading="assigning" :disabled="!selected.length || !assignForm.orgComboId" @click="submitAssign">分配套餐（{{ selected.length }}）</el-button>
        </el-form-item>
      </el-form>
<el-table :data="rosters" class="exp-roster" border size="small" v-loading="rosterLoading" row-key="rosterId" max-height="430"
        @selection-change="(v) => selected = v">
        <el-table-column type="selection" width="46" />
        <el-table-column label="姓名" width="100">
          <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        </el-table-column>
        <el-table-column prop="sex" label="性别" width="70"><template #default="s">{{ sexText(s.row.sex) }}</template></el-table-column>
        <el-table-column prop="department" label="部门" width="140" />
        <el-table-column prop="idCard" label="身份证号" width="200" show-overflow-tooltip />
        <el-table-column prop="comboName" label="已分配套餐" min-width="170" show-overflow-tooltip />
        <el-table-column prop="examNo" label="体检号" width="150" />
        <el-table-column prop="rosterStatusName" label="名单状态" width="100">
          <template #default="s"><el-tag size="small" :type="statusTagType(s.row.rosterStatus)">{{ s.row.rosterStatusName }}</el-tag></template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!rosters.length && !rosterLoading" description="请选择单位并筛选名单" :image-size="55" />
    </div>
<div class="page-card">
      <div class="card-title">
        分配记录
        <el-tag size="small">共 {{ historyTotal }} 条</el-tag>
        <el-button size="small" :icon="Download" style="float:right" @click="exportHist">导出记录</el-button>
      </div>
      <el-table :data="history" class="exp-hist" border size="small" v-loading="historyLoading">
        <el-table-column prop="assignId" label="ID" width="110" />
        <el-table-column prop="orgName" label="单位" min-width="170" show-overflow-tooltip />
        <el-table-column prop="department" label="部门" width="130" />
        <el-table-column prop="comboName" label="套餐" min-width="170" show-overflow-tooltip />
        <el-table-column prop="personCount" label="人数" width="80" />
        <el-table-column prop="effectiveDate" label="生效日期" width="120" />
        <el-table-column prop="expireDate" label="失效日期" width="120" />
        <el-table-column prop="activeFlag" label="状态" width="90">
          <template #default="s"><el-tag size="small" :type="Number(s.row.activeFlag) === 1 ? 'success' : 'info'">{{ Number(s.row.activeFlag) === 1 ? '启用' : '停用' }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="createTime" label="分配时间" width="170" />
      </el-table>
      <el-empty v-if="!history.length && !historyLoading" description="暂无分配记录" :image-size="55" />
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Refresh, Check, Download } from '@element-plus/icons-vue'
import { medApi, medTry, logAction, money, sexText, statusTagType } from '@/utils/medicare'
import { exportElTableCsv } from '@/utils/exportTable'
import { colorOfRow } from '@/utils/personStatus'

const orgs = ref([])
const orgLoading = ref(false)
const combos = ref([])
const rosters = ref([])
const selected = ref([])
const rosterLoading = ref(false)
const assigning = ref(false)
const history = ref([])
const historyTotal = ref(0)
const historyLoading = ref(false)
const assignForm = reactive({
  orgId: '', orgName: '', orgComboId: '', comboName: '', department: '',
  effectiveDate: '', expireDate: '', activeFlag: 1, memo: ''
})

async function loadOrgs(keyword = '') {
  orgLoading.value = true
  try {
    const data = await medTry(medApi.orgOptions(keyword), [])
    orgs.value = data.map((o) => ({ ...o, label: o.label || o.name, value: o.value || o.organizationArchivesId }))
  } finally { orgLoading.value = false }
}
function onOrgChange(id) {
  assignForm.orgName = (orgs.value.find((o) => String(o.value) === String(id)) || {}).label || ''
  assignForm.orgComboId = ''
  assignForm.comboName = ''
  selected.value = []
  Promise.all([loadCombos(), loadRoster(), loadHistory()])
}
async function loadCombos() {
  const data = await medTry(medApi.orgComboPage({ orgId: assignForm.orgId, current: 1, size: 200 }), { records: [] })
  combos.value = (data.records || []).filter((c) => Number(c.activeFlag) === 1)
  if (!combos.value.some((c) => String(c.orgComboId) === String(assignForm.orgComboId))) {
    assignForm.orgComboId = ''
    assignForm.comboName = ''
  }
}
function onComboChange(id) {
  assignForm.comboName = (combos.value.find((c) => String(c.orgComboId) === String(id)) || {}).comboName || ''
}
async function loadRoster() {
  if (!assignForm.orgId) { rosters.value = []; return }
  rosterLoading.value = true
  try {
    const data = await medTry(medApi.rosterPage({
      orgId: assignForm.orgId, keyword: '', current: 1, size: 500
    }), { records: [] })
    let list = data.records || []
    if (assignForm.department) list = list.filter((r) => String(r.department || '').includes(assignForm.department))
    rosters.value = list.filter((r) => Number(r.rosterStatus) !== 9)
    selected.value = []
  } finally { rosterLoading.value = false }
}
function reset() {
  assignForm.department = ''
  assignForm.effectiveDate = ''
  assignForm.expireDate = ''
  assignForm.activeFlag = 1
  assignForm.memo = ''
  selected.value = []
  loadRoster()
}
async function submitAssign() {
  if (!assignForm.orgId) return ElMessage.warning('请选择受检单位')
  if (!assignForm.orgComboId) return ElMessage.warning('请选择单位套餐')
  if (!selected.value.length) return ElMessage.warning('请勾选需要分配的人员')
  assigning.value = true
  try {
    const res = await medApi.orgComboAssign({
      ...assignForm,
      rosterIds: selected.value.map((r) => r.rosterId)
    })
    ElMessage.success(`分配成功，已写回 ${res.rosterUpdated || 0} 人`)
    logAction('medicare-org-combo', 'orgCombo.assign', `${assignForm.orgName} ${assignForm.comboName} 分配 ${selected.value.length} 人`)
    await Promise.all([loadRoster(), loadHistory()])
  } catch (e) { ElMessage.error(e.message || '分配失败') } finally { assigning.value = false }
}
async function loadHistory() {
  historyLoading.value = true
  try {
    const data = await medTry(medApi.assignPage({ orgId: assignForm.orgId, current: 1, size: 50 }), { records: [], total: 0 })
    history.value = data.records || []
    historyTotal.value = Number(data.total || 0)
  } finally { historyLoading.value = false }
}
function exportRoster() {
  if (!rosters.value.length) return ElMessage.warning('当前没有可导出的名单，请先选择受检单位并筛选')
  const r = exportElTableCsv({ selector: '.exp-roster', fileName: '单位套餐分配名单_当前页' })
  r.ok ? ElMessage.success(`已导出当前页 ${r.rows} 行`) : ElMessage.warning(r.msg)
}
function exportHist() {
  const r = exportElTableCsv({ selector: '.exp-hist', fileName: '单位套餐分配记录_当前页' })
  r.ok ? ElMessage.success(`已导出当前页 ${r.rows} 行`) : ElMessage.warning(r.msg)
}
onMounted(() => { loadOrgs(); loadHistory() })
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.filter-form { padding:8px 0; flex-wrap:wrap; }
</style>
