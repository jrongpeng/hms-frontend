<template>
  <div class="page unit-workbench">
<ProTable ref="tableRef" :columns="columns" :fetch="fetch" actions action-width="230"
      storage-key="hms-cols-unit-workbench" expandable accordion
      row-key="organizationArchivesId" @expand-change="onExpandChange">
      <template #toolbar>
        <el-input v-model="keyword" class="top-search" placeholder="按单位名称 / 编码检索" clearable style="width:260px"
          @keyup.enter="reload" @clear="reload" />
        <el-button type="primary" class="top-search" @click="reload">检索</el-button>
        <el-button type="primary" plain @click="openCreate">新增单位</el-button>
      </template>
      <template #col-name="{ row }">
        <div class="unit-name">{{ row.name }}</div>
        <div class="unit-sub">{{ row.organizationStructureCode || row.creditCode || '' }}</div>
      </template>
      <template #col-hideFlagName="{ row }">
        <el-tag size="small" :type="Number(row.hideFlag) === 1 ? 'warning' : 'success'">{{ row.hideFlagName || '否' }}</el-tag>
      </template>
      <template #expand="{ row }">
        <ContractPanel :row="row" :revision="contractRevision"
          @roster="goRoster(row, $event)" @package="goPackage(row)"
          @assign="openAssign(row)" @settle="openSettle(row, $event)"
          @edit-contract="openContractEdit(row, $event)" @delete-contract="deleteContract(row, $event)" />
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" size="small" @click="openContractCreate(row)">新增合同</el-button>
        <el-button link type="primary" size="small" @click="openEdit(row)">修改</el-button>
        <el-button link type="danger" size="small" @click="remove(row)">删除单位</el-button>
      </template>
    </ProTable>
<el-dialog v-model="editVisible" :title="isCreate ? '新增单位' : '编辑单位'" width="720px"
      :close-on-click-modal="false">
      <el-form :model="form" label-width="120px">
        <el-row :gutter="12">
          <el-col :span="12"><el-form-item label="单位名称" required><el-input v-model="form.name" @input="onNameInput" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="单位编码"><el-input v-model="form.organizationCode" placeholder="留空由系统生成" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="统一社会信用代码"><el-input v-model="form.creditCode" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="单位类型">
            <el-select v-model="form.organizationType" style="width:100%" @change="onTypeChange">
              <el-option v-for="o in typeOptions" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="地区"><el-input v-model="form.area" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="法人"><el-input v-model="form.legalPerson" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="联系人"><el-input v-model="form.contactName" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="联系人手机号"><el-input v-model="form.contactPhone" maxlength="11" /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="地址"><el-input v-model="form.address" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="隐藏标记">
            <el-select v-model="form.hideFlag" style="width:100%"><el-option label="否" :value="0" /><el-option label="是" :value="1" /></el-select>
          </el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
<!-- 单位合同新增 / 修改 -->
    <el-dialog v-model="contractVisible" :title="contractForm.contractId ? '修改单位合同' : '新增单位合同'"
      width="680px" :close-on-click-modal="false">
      <el-form :model="contractForm" label-width="128px">
        <el-row :gutter="12">
          <el-col :span="24">
            <el-form-item label="合同名称" required>
              <el-input v-model="contractForm.contractName" placeholder="单位名称 + 年份 + 体检" />
            </el-form-item>
          </el-col>
          <el-col :span="12"><el-form-item label="合同编号"><el-input v-model="contractForm.contractNo" placeholder="留空自动生成" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="体检类型"><el-input v-model="contractForm.examTypeName" placeholder="健康体检" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="合同起始时间"><el-date-picker v-model="contractForm.startDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="合同结束时间"><el-date-picker v-model="contractForm.endDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="联系人"><el-input v-model="contractForm.contactName" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="联系人手机号"><el-input v-model="contractForm.contactPhone" maxlength="11" /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="备注"><el-input v-model="contractForm.remark" type="textarea" :rows="2" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="contractVisible = false">取消</el-button>
        <el-button type="primary" :loading="contractSaving" @click="saveContract">保存</el-button>
      </template>
    </el-dialog>
<!-- 单位套餐分配 -->
    <el-drawer v-model="assignVisible" title="单位套餐分配" size="760px">
      <div class="drawer-bar">
        <span class="drawer-unit">{{ assignUnit?.name || '' }}</span>
        <el-select v-model="assignForm.orgComboId" filterable placeholder="选择单位套餐" style="width:280px"
          @change="onAssignComboChange">
          <el-option v-for="o in assignCombos" :key="o.orgComboId" :label="`${o.comboName}（${o.unitPackageCode || o.comboCode || ''}）`" :value="String(o.orgComboId)" />
        </el-select>
        <el-button type="primary" :loading="assignSaving" @click="submitAssign">分配并写回名单</el-button>
      </div>
      <div class="drawer-tip">已分配记录</div>
      <ProTable ref="assignListTableRef" class="assign-record-table" compact :max-height="220" :columns="assignListColumns" :fetch="fetchAssignList"
        page-code="unit-assign-list" storage-key="hms-assign-list" row-key="assignId" />
      <div class="drawer-tip">选择名单人员（勾选后写回其套餐名称；单击列头筛选，年龄按区间筛选）</div>
      <ProTable ref="assignRosterTableRef" class="assign-roster-table" compact selectable :max-height="560" :columns="assignRosterColumns" :fetch="fetchAssignRosters"
        page-code="unit-assign-roster" storage-key="hms-assign-roster" row-key="rosterId" @selection-change="assignSelected = $event">
        <template #col-personName="{ row }">
          <span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span>
        </template>
      </ProTable>
    </el-drawer>
<!-- 合同结算：人员主表格 + 组合项目明细子表格 -->
    <ContractSettlementDrawer v-model="settleDrawerVisible" :org-id="settleOrgId" :org-name="settleOrgName"
      :contracts="settleContracts" />
  </div>
</template>
<script setup>
import { ref, reactive, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { unitApi, pinyinInitials, dictCached } from '@/utils/unit'
import { medApi, medTry } from '@/utils/medicare'
import { colorOfRow } from '@/utils/personStatus'
import { emptyForm, payload } from './unitConfig'
import ContractPanel from './ContractPanel.vue'
import ContractSettlementDrawer from './ContractSettlementDrawer.vue'

const router = useRouter()
const tableRef = ref()
const keyword = ref('')
const editVisible = ref(false)
const isCreate = ref(true)
const saving = ref(false)
const form = reactive(emptyForm())
form.contactName = ''
form.contactPhone = ''
const typeOptions = ref([])

// 合同子表格刷新计数与展开状态跟踪
const contractRevision = ref(0)
const expandedKeys = ref([])
function onExpandChange(row, expanded) {
  const key = String(row?.organizationArchivesId || '')
  if (!key) return
  const set = new Set(expandedKeys.value.map(String))
  if (expanded) set.add(key); else set.delete(key)
  expandedKeys.value = [...set]
}
function ensureExpanded(row) {
  const key = String(row?.organizationArchivesId || '')
  if (key && !expandedKeys.value.includes(key)) tableRef.value?.toggleExpand?.(row)
}

const columns = [
  { prop: 'organizationCode', label: '单位编码', minWidth: 110 },
  { prop: 'name', label: '单位名称', minWidth: 190 },
  { prop: 'organizationTypeName', label: '单位类型', minWidth: 100 },
  { prop: 'area', label: '地区', minWidth: 100 },
  { prop: 'legalPerson', label: '法人', minWidth: 90 },
  { prop: 'contactName', label: '联系人', minWidth: 90 },
  { prop: 'hideFlagName', label: '隐藏', minWidth: 80 }
]

onMounted(async () => {
  try {
    const d = await dictCached()
    typeOptions.value = (d?.organizationType || []).map((x) => ({ label: x.dictName, value: x.dictCode }))
  } catch (e) { typeOptions.value = [] }
})

async function fetch(params) {
  const res = await unitApi.page({ current: params.pageNum || 1, size: params.pageSize || 20, name: keyword.value })
  return { records: res?.records || [], total: Number(res?.total || 0) }
}
function reload() { expandedKeys.value = []; tableRef.value?.load?.() }
function onNameInput(v) { form.alphabet = pinyinInitials(v || '') }
function onTypeChange(v) {
  form.organizationTypeName = typeOptions.value.find((x) => x.value === v)?.label || ''
}
function openCreate() {
  isCreate.value = true
  Object.assign(form, emptyForm(), { contactName: '', contactPhone: '' })
  editVisible.value = true
}
function openEdit(row) {
  isCreate.value = false
  Object.assign(form, emptyForm(), row, { contactName: row.contactName || '', contactPhone: row.contactPhone || '' })
  form.hideFlag = Number(row.hideFlag || 0)
  form.hideFlagName = form.hideFlag === 1 ? '是' : '否'
  editVisible.value = true
}
async function save() {
  if (!form.name?.trim()) { ElMessage.warning('请填写单位名称'); return }
  saving.value = true
  try {
    const data = payload(form)
    let unitId = form.organizationArchivesId || ''
    if (isCreate.value) {
      await unitApi.create(data)
      const found = await unitApi.page({ current: 1, size: 20, name: form.name })
      unitId = found?.records?.[0]?.organizationArchivesId || ''
    } else await unitApi.update(data)
    // 联系人随单位一起落库，供合同子表格展示
    await medTry(medApi.unitContactSave({
      unitId, unitName: form.name,
      contactName: form.contactName || '', contactPhone: form.contactPhone || ''
    }), {})
    ElMessage.success('单位已保存')
    editVisible.value = false
    reload()
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { saving.value = false }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确认删除单位「${row.name}」？`, '删除单位', { type: 'warning' })
  } catch (e) { return }
  try {
    await unitApi.remove(row.organizationArchivesId)
    ElMessage.success('单位已删除')
    reload()
  } catch (e) { ElMessage.error(e?.message || '删除失败') }
}
// ---------------- 单位合同：新增（主表格）/ 修改、删除（合同子表格） ----------------
const contractVisible = ref(false)
const contractSaving = ref(false)
const contractUnit = ref(null)
const contractForm = reactive({
  contractId: '', contractNo: '', contractName: '', examTypeName: '健康体检',
  startDate: '', endDate: '', contactName: '', contactPhone: '', remark: ''
})

function openContractCreate(row) {
  contractUnit.value = row
  const y = new Date().getFullYear()
  Object.assign(contractForm, {
    contractId: '', contractNo: '', contractName: `${row.name || ''}${y}年度体检`,
    examTypeName: '健康体检', startDate: `${y}-01-01`, endDate: `${y}-12-31`,
    contactName: row.contactName || '', contactPhone: row.contactPhone || '', remark: ''
  })
  contractVisible.value = true
}
function openContractEdit(row, c) {
  contractUnit.value = row
  Object.assign(contractForm, {
    contractId: String(c?.contractId || c?.id || ''),
    contractNo: c?.contractNo || '', contractName: c?.contractName || '',
    examTypeName: c?.examTypeName || c?.examType || '健康体检',
    startDate: c?.startDate ? String(c.startDate).slice(0, 10) : '',
    endDate: c?.endDate ? String(c.endDate).slice(0, 10) : '',
    contactName: c?.contactName || row.contactName || '',
    contactPhone: c?.contactPhone || row.contactPhone || '',
    remark: c?.remark || ''
  })
  contractVisible.value = true
}
async function saveContract() {
  if (!contractForm.contractName?.trim()) { ElMessage.warning('请填写合同名称'); return }
  contractSaving.value = true
  try {
    await medApi.unitContractSave({
      ...contractForm,
      unitId: String(contractUnit.value?.organizationArchivesId || ''),
      unitName: contractUnit.value?.name || ''
    })
    ElMessage.success('合同已保存')
    contractVisible.value = false
    contractRevision.value++
    ensureExpanded(contractUnit.value)
  } catch (e) { ElMessage.error(e?.message || '合同保存失败') }
  finally { contractSaving.value = false }
}
async function deleteContract(row, c) {
  const cid = String(c?.contractId || c?.id || '')
  if (!cid || cid === '0') { ElMessage.warning('该合同没有合同ID（未落库），无需删除'); return }
  try {
    await ElMessageBox.confirm(`确认删除合同「${c.contractName || ''}」？`, '删除合同', { type: 'warning' })
  } catch (e) { return }
  try {
    await medApi.unitContractDelete({ contractId: cid })
    ElMessage.success('合同已删除')
    contractRevision.value++
    ensureExpanded(row)
  } catch (e) { ElMessage.error(e?.message || '删除失败') }
}

function goRoster(row, contract) {
  router.push({
    path: '/unit-register/roster',
    query: {
      unitId: row.organizationArchivesId,
      unitName: row.name,
      contractId: String(contract?.contractId || contract?.id || '') === '0'
        ? '' : String(contract?.contractId || contract?.id || ''),
      contractName: contract?.contractName || ''
    }
  })
}
function goPackage(row) {
  router.push({ path: '/unit-register/package', query: { unitId: row.organizationArchivesId, unitName: row.name } })
}

// ---------------- 单位套餐分配 / 单位结算（并入单位登记） ----------------
const assignVisible = ref(false)
const assignUnit = ref(null)
const assignCombos = ref([])
const assignList = ref([])
const assignRosters = ref([])
const assignListTableRef = ref()
const assignRosterTableRef = ref()
const assignSelected = ref([])
const assignForm = reactive({ orgComboId: '', comboName: '' })

// 从身份证号计算年龄
function ageFromIdCard(idCard) {
  const s = String(idCard || '')
  const m = /^\d{6}(\d{4})(\d{2})(\d{2})/.exec(s)
  if (!m) return null
  const birth = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (isNaN(birth.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const md = now.getMonth() - birth.getMonth()
  if (md < 0 || (md === 0 && now.getDate() < birth.getDate())) age--
  return age >= 0 && age < 150 ? age : null
}
const assignListColumns = [
  { prop: 'comboName', label: '套餐名称', minWidth: 170 },
  { prop: 'department', label: '部门', width: 140 },
  { prop: 'personCount', label: '人数', width: 80 },
  { prop: 'createTime', label: '分配时间', width: 160 }
]
const assignRosterColumns = [
  { prop: 'personName', label: '姓名', width: 100 },
  { prop: 'age', label: '年龄', width: 80, filterType: 'range' },
  { prop: 'idCard', label: '证件号', width: 190 },
  { prop: 'department', label: '部门', width: 130 },
  { prop: 'comboName', label: '当前套餐', minWidth: 150 }
]
function fetchAssignList() {
  return { records: assignList.value || [], total: (assignList.value || []).length }
}
function fetchAssignRosters(params = {}) {
  let list = (assignRosters.value || []).map((r) => ({ ...r, age: ageFromIdCard(r.idCard) }))
  const fieldOf = (key) => ({ personName: 'personName', idCard: 'idCard', department: 'department', comboName: 'comboName' })[key] || key
  for (const key of ['personName', 'idCard', 'department', 'comboName']) {
    const kw = String(params[key] || '').trim().toLowerCase()
    if (kw) list = list.filter((r) => String(r[fieldOf(key)] ?? '').toLowerCase().includes(kw))
  }
  const a = params.ageStart ?? params.age?.[0]
  const b = params.ageEnd ?? params.age?.[1]
  if (a !== undefined && a !== '' && a != null) list = list.filter((r) => r.age != null && r.age >= Number(a))
  if (b !== undefined && b !== '' && b != null) list = list.filter((r) => r.age != null && r.age <= Number(b))
  return { records: list, total: list.length }
}
const assignSaving = ref(false)
const settleDrawerVisible = ref(false)
const settleOrgId = ref('')
const settleOrgName = ref('')
const settleContracts = ref([])

async function openAssign(row) {
  assignUnit.value = row
  const unitId = String(row.organizationArchivesId)
  const [combos, assigned, rosters] = await Promise.all([
    medTry(medApi.orgComboPage({ orgId: unitId, current: 1, size: 1000 }), { records: [] }),
    medTry(medApi.assignPage({ orgId: unitId, current: 1, size: 1000 }), { records: [] }),
    medTry(medApi.rosterPage({ orgId: unitId, current: 1, size: 5000 }), { records: [] })
  ])
  assignCombos.value = combos?.records || []
  assignList.value = assigned?.records || []
  assignRosters.value = rosters?.records || []
  assignSelected.value = []
  // 数据就绪后再打开抽屉，保证内嵌 ProTable 挂载时即可读到全量名单
  assignVisible.value = true
  await nextTick()
  assignListTableRef.value?.load?.()
  assignRosterTableRef.value?.load?.()
}
function onAssignComboChange(id) {
  assignForm.comboName = assignCombos.value.find((o) => String(o.orgComboId) === String(id))?.comboName || ''
}
async function submitAssign() {
  if (!assignForm.orgComboId) { ElMessage.warning('请选择单位套餐'); return }
  if (!assignSelected.value.length) { ElMessage.warning('请勾选名单人员'); return }
  assignSaving.value = true
  try {
    await medApi.orgComboAssign({
      orgId: String(assignUnit.value?.organizationArchivesId || ''),
      orgName: assignUnit.value?.name || '',
      orgComboId: assignForm.orgComboId,
      comboName: assignForm.comboName,
      department: '',
      rosterIds: assignSelected.value.map((r) => String(r.rosterId)),
      personCount: assignSelected.value.length
    })
    ElMessage.success(`已为 ${assignSelected.value.length} 人分配套餐`)
    await openAssign(assignUnit.value)
  } catch (e) { ElMessage.error(e?.message || '分配失败') }
  finally { assignSaving.value = false }
}
function openSettle(row, selected) {
  const contracts = Array.isArray(selected) ? selected : []
  if (!contracts.length) { ElMessage.warning('请先勾选合同'); return }
  settleOrgId.value = String(row?.organizationArchivesId || '')
  settleOrgName.value = row?.name || ''
  settleContracts.value = contracts.map((c) => ({ ...c }))
  settleDrawerVisible.value = true
}
</script>
<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.unit-name { font-weight: 600; color: #1f2937; }
.unit-sub { font-size: 11px; color: #9ca3af; }
.drawer-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.drawer-unit { font-weight: 600; font-size: 13px; color: #1f2937; }
.drawer-tip { font-size: 12px; color: #4b5563; font-weight: 600; margin: 12px 0 6px; }
</style>
