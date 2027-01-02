<template>
  <div class="page">
<el-drawer v-model="contractDrawer" title="合同结算" size="1080px">
      <el-descriptions :column="4" border size="small" class="mb12">
        <el-descriptions-item label="单位">{{ contractOrgName }}</el-descriptions-item>
        <el-descriptions-item label="合同数">{{ selectedContracts.length }}</el-descriptions-item>
        <el-descriptions-item label="人员数">{{ contractPersons.length }}</el-descriptions-item>
        <el-descriptions-item label="结算口径">{{ settlementMode === 'package' ? '按套餐结算' : '按项目结算' }}</el-descriptions-item>
      </el-descriptions>
<div class="settlement-toolbar">
        <el-radio-group v-model="settlementMode" size="small" @change="onSettleModeChange">
          <el-radio-button value="package">按套餐结算</el-radio-button>
          <el-radio-button value="item">按项目结算</el-radio-button>
        </el-radio-group>
        <el-radio-group v-model="viewStatus" size="small">
          <el-radio-button value="all">全部</el-radio-button>
          <el-radio-button value="unsettled">未结算人员</el-radio-button>
          <el-radio-button value="settled">已结算明细</el-radio-button>
        </el-radio-group>
        <el-button size="small" :loading="contractPersonLoading" @click="reloadContractPersons">刷新</el-button>
        <span class="text-muted">展开每行可查看该人员套餐 / 项目结算明细</span>
      </div>
<div class="contract-table-wrap">
        <el-table :data="filteredPersons" border size="small" v-loading="contractPersonLoading"
          row-key="visitNo" @expand-change="onPersonExpand">
          <el-table-column type="expand">
            <template #default="{ row }">
              <div class="settlement-detail-wrap">
                <el-table :data="detailMap[row.visitNo] || []" border size="small"
                  v-loading="detailLoading[row.visitNo]" max-height="260">
                  <template v-if="settlementMode === 'package'">
                    <el-table-column prop="nameSnapshot" label="组合项目" min-width="180" show-overflow-tooltip />
                    <el-table-column prop="sourceId" label="组合编码" width="130" />
                    <el-table-column prop="qty" label="数量" width="70" align="center" />
                    <el-table-column label="原价" width="100" align="right">
                      <template #default="s">¥{{ money(s.row.originPrice) }}</template>
                    </el-table-column>
                    <el-table-column label="单价" width="100" align="right">
                      <template #default="s">¥{{ money(s.row.unitPrice) }}</template>
                    </el-table-column>
                    <el-table-column label="折扣" width="80" align="right">
                      <template #default="s">{{ s.row.discount }}%</template>
                    </el-table-column>
                    <el-table-column label="实价" width="100" align="right">
                      <template #default="s">¥{{ money(s.row.finalPrice) }}</template>
                    </el-table-column>
                  </template>
                  <template v-else>
                    <el-table-column prop="subName" label="体检项目" min-width="180" show-overflow-tooltip />
                    <el-table-column prop="comboName" label="所属组合" min-width="150" show-overflow-tooltip />
                    <el-table-column prop="deptName" label="执行科室" width="120" />
                    <el-table-column label="价格" width="100" align="right">
                      <template #default="s">¥{{ money(s.row.price) }}</template>
                    </el-table-column>
                    <el-table-column prop="barcode" label="条码" width="150" show-overflow-tooltip />
                    <el-table-column prop="execStatus" label="执行状态" width="100" />
                  </template>
                  <template #empty><div class="detail-empty">暂无明细</div></template>
                </el-table>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="contractName" label="所属合同" min-width="170" show-overflow-tooltip />
          <el-table-column prop="visitNo" label="体检号" width="150" />
          <el-table-column label="姓名" width="95">
            <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
          </el-table-column>
          <el-table-column prop="gender" label="性别" width="65" />
          <el-table-column prop="packageName" label="套餐名称" min-width="170" show-overflow-tooltip />
          <el-table-column prop="examDate" label="体检日期" width="110" />
          <el-table-column label="原价" width="95" align="right">
            <template #default="s">¥{{ money(s.row.originalPrice) }}</template>
          </el-table-column>
          <el-table-column label="协议价" width="95" align="right">
            <template #default="s">¥{{ money(s.row.agreementPrice) }}</template>
          </el-table-column>
          <el-table-column prop="settlementNo" label="结算编号" width="170" show-overflow-tooltip />
          <el-table-column prop="settleTime" label="结算时间" width="160" show-overflow-tooltip />
          <el-table-column label="结算状态" width="100" align="center">
            <template #default="s">
              <el-tag size="small" :type="s.row.settleStatus === '已结算' ? 'success' : 'info'">{{ s.row.settleStatus }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="110" fixed="right" align="center">
            <template #default="{ row }">
              <el-button v-if="row.settleStatus !== '已结算'" link type="primary" size="small"
                :loading="settleBusy === row.visitNo" @click="personSettle(row)">结算</el-button>
              <el-button v-else link type="warning" size="small"
                :loading="settleBusy === row.visitNo" @click="personReverse(row)">反结算</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-empty v-if="!filteredPersons.length && !contractPersonLoading" description="所选合同暂无符合条件的体检人员" :image-size="55" />
    </el-drawer>
<div class="page-card">
      <div class="card-title">
        合同合并结算
        <el-select v-model="contractOrgId" clearable filterable remote reserve-keyword
          :remote-method="loadOrgs" :loading="orgLoading" placeholder="选择单位后勾选合同"
          style="width:260px;margin-left:12px" @change="loadContracts">
          <el-option v-for="o in orgs" :key="o.value" :label="o.label || o.name" :value="o.value || o.organizationArchivesId" />
        </el-select>
        <el-button type="primary" size="small" style="margin-left:8px" :disabled="!contractOrgId || !selectedContracts.length"
          @click="openContractDrawer">查看所选合同人员（{{ selectedContracts.length }}）</el-button>
        <span class="text-muted ml8">同一单位下可勾选多份合同</span>
      </div>
      <el-table :data="contracts" border size="small" v-loading="contractLoading" row-key="contractId"
        @selection-change="onContractSelect">
        <el-table-column type="selection" width="50" />
        <el-table-column prop="contractNo" label="合同编号" width="180" />
        <el-table-column prop="contractName" label="合同名称" min-width="220" show-overflow-tooltip />
        <el-table-column prop="startDate" label="开始日期" width="120" />
        <el-table-column prop="endDate" label="结束日期" width="120" />
        <el-table-column prop="contactName" label="联系人" width="120" />
        <el-table-column prop="contactPhone" label="联系电话" width="140" />
        <el-table-column prop="examTotalCount" label="体检人数" width="100" />
      </el-table>
      <el-empty v-if="!contracts.length && !contractLoading" description="请选择单位加载合同" :image-size="55" />
    </div>
<div class="page-card">
      <div class="card-title">生成结算单</div>
      <el-form :inline="true" :model="form" class="filter-form keep-form">
        <el-form-item label="受检单位" required>
          <el-select v-model="form.orgId" clearable filterable remote reserve-keyword
            :remote-method="loadOrgs" :loading="orgLoading" placeholder="输入单位名称检索" style="width:260px">
            <el-option v-for="o in orgs" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="周期起" required><el-date-picker v-model="form.periodStart" type="date" value-format="YYYY-MM-DD" style="width:160px" /></el-form-item>
        <el-form-item label="周期止" required><el-date-picker v-model="form.periodEnd" type="date" value-format="YYYY-MM-DD" style="width:160px" /></el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Plus" :loading="creating" @click="createSettlement">生成结算单</el-button>
          <el-button :icon="Refresh" @click="resetForm">重置</el-button>
        </el-form-item>
      </el-form>
      <el-alert v-if="created" class="mb12" type="success" :closable="false" show-icon
        :title="`结算单 ${created.settlementNo} 已生成，共 ${created.personCount} 人，金额 ¥${money(created.totalAmount)}`" />
    </div>
<div class="page-card">
      <div class="card-title">
        结算单列表
        <el-tag size="small">共 {{ total }} 条</el-tag>
      </div>
      <el-form :inline="true" :model="query" class="filter-form">
        <el-form-item label="单位">
          <el-select v-model="query.orgId" clearable filterable remote reserve-keyword
            :remote-method="loadOrgs" placeholder="输入单位名称检索" style="width:240px" @change="reload">
            <el-option v-for="o in orgs" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="结算状态">
          <el-select v-model="query.settleStatus" clearable style="width:140px" @change="reload">
            <el-option label="待结算" :value="0" />
            <el-option label="部分结算" :value="1" />
            <el-option label="已结算" :value="2" />
            <el-option label="已作废" :value="3" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" @click="reload">查询</el-button>
      <el-button :icon="Download" @click="exportMain">导出</el-button></el-form-item>
      </el-form>
      <el-table class="exp-main" :data="list" border size="small" v-loading="loading" row-key="settlementId">
        <el-table-column prop="settlementNo" label="结算单号" width="190" />
        <el-table-column prop="orgName" label="单位" min-width="180" show-overflow-tooltip />
        <el-table-column label="结算周期" width="210">
          <template #default="s">{{ s.row.periodStart }} ~ {{ s.row.periodEnd }}</template>
        </el-table-column>
        <el-table-column prop="personCount" label="人数" width="80" />
        <el-table-column prop="totalAmount" label="应收合计" width="110"><template #default="s">¥{{ money(s.row.totalAmount) }}</template></el-table-column>
        <el-table-column prop="agreementAmount" label="协议优惠" width="110"><template #default="s">¥{{ money(s.row.discountAmount) }}</template></el-table-column>
        <el-table-column prop="receivableAmount" label="应收净额" width="110"><template #default="s">¥{{ money(s.row.receivableAmount) }}</template></el-table-column>
        <el-table-column prop="receivedAmount" label="已收金额" width="110"><template #default="s">¥{{ money(s.row.receivedAmount) }}</template></el-table-column>
        <el-table-column prop="unpaidAmount" label="未收金额" width="110"><template #default="s">¥{{ money(s.row.unpaidAmount) }}</template></el-table-column>
        <el-table-column prop="settleStatusName" label="状态" width="100">
          <template #default="s"><el-tag size="small" :type="statusType(s.row.settleStatus)">{{ s.row.settleStatusName }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="190">
          <template #default="s">
            <el-button link type="primary" @click="openDetail(s.row)">明细</el-button>
            <el-button link type="success" :disabled="Number(s.row.settleStatus) >= 2" @click="openReceive(s.row)">收款</el-button>
            <el-button link type="danger" :disabled="Number(s.row.receivedAmount) > 0 || Number(s.row.settleStatus) === 3" @click="voidSettlement(s.row)">作废</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination class="pager" background layout="total,prev,pager,next" :total="total"
        v-model:current-page="query.current" v-model:page-size="query.size"
        @current-change="reload" @size-change="reload" />
      <el-empty v-if="!list.length && !loading" description="暂无结算单" :image-size="60" />
    </div>
<el-drawer v-model="detailVisible" title="结算单明细" size="780px">
      <el-descriptions :column="3" border size="small" class="mb12">
        <el-descriptions-item label="结算单号">{{ current.settlementNo }}</el-descriptions-item>
        <el-descriptions-item label="单位">{{ current.orgName }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ current.settleStatusName }}</el-descriptions-item>
        <el-descriptions-item label="周期">{{ current.periodStart }} ~ {{ current.periodEnd }}</el-descriptions-item>
        <el-descriptions-item label="人数">{{ current.personCount }}</el-descriptions-item>
        <el-descriptions-item label="应收净额">¥{{ money(current.receivableAmount) }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="items" border size="small">
        <el-table-column prop="examNo" label="体检号" width="170" />
        <el-table-column label="姓名" width="100">
          <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        </el-table-column>
        <el-table-column prop="department" label="部门" width="130" />
        <el-table-column prop="comboName" label="套餐" min-width="170" show-overflow-tooltip />
        <el-table-column prop="examDate" label="体检日期" width="120" />
        <el-table-column prop="amount" label="应结金额" width="110"><template #default="s">¥{{ money(s.row.amount) }}</template></el-table-column>
      </el-table>
      <el-empty v-if="!items.length" description="暂无结算明细" :image-size="55" />
    </el-drawer>
<el-dialog v-model="receiveVisible" title="结算收款" width="460px">
      <el-form label-width="100px">
        <el-form-item label="结算单">{{ current.settlementNo }}</el-form-item>
        <el-form-item label="未收金额">¥{{ money(current.unpaidAmount) }}</el-form-item>
        <el-form-item label="收款金额" required><el-input-number v-model="receiveForm.amount" :min="0.01" :precision="2" style="width:100%" /></el-form-item>
        <el-form-item label="结算方式">
          <el-select v-model="receiveForm.settleMethod" style="width:100%">
            <el-option label="现金" :value="1" />
            <el-option label="转账" :value="2" />
            <el-option label="挂账" :value="3" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="receiveVisible = false">取消</el-button>
        <el-button type="primary" :loading="receiving" @click="submitReceive">确认收款</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格（结算单） */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '集采结算单_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Plus, Refresh, Search, Download } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { medApi, medTry, logAction, money } from '@/utils/medicare'
import { colorOfRow } from '@/utils/personStatus'
import { sortCombos } from '@/utils/sortText'

const orgs = ref([])
const orgLoading = ref(false)
const form = reactive({ orgId: '', orgName: '', periodStart: dayjs().startOf('month').format('YYYY-MM-DD'), periodEnd: dayjs().format('YYYY-MM-DD') })
const query = reactive({ current: 1, size: 20, orgId: '', settleStatus: null })
const list = ref([])
const total = ref(0)
const loading = ref(false)
const creating = ref(false)
const created = ref(null)
const detailVisible = ref(false)
const current = ref({})
const items = ref([])
const receiveVisible = ref(false)
const receiving = ref(false)
const receiveForm = reactive({ amount: 0, settleMethod: 2 })

// 合同合并结算
const contractOrgId = ref('')
const contracts = ref([])
const selectedContracts = ref([])
const contractLoading = ref(false)
const contractDrawer = ref(false)
const contractPersons = ref([])
const contractPersonLoading = ref(false)
const settlementMode = ref('package')
const viewStatus = ref('all')
const detailMap = ref({})
const detailLoading = ref({})
const expandedVisitNos = ref([])
const settleBusy = ref('')
const filteredPersons = computed(() => {
  const list = contractPersons.value || []
  if (viewStatus.value === 'unsettled') return list.filter((r) => r.settleStatus !== '已结算')
  if (viewStatus.value === 'settled') return list.filter((r) => r.settleStatus === '已结算')
  return list
})
const contractOrgName = computed(() => orgs.value.find((o) => String(o.value || o.organizationArchivesId) === String(contractOrgId.value))?.label
  || orgs.value.find((o) => String(o.value || o.organizationArchivesId) === String(contractOrgId.value))?.name || '')

async function loadOrgs(keyword = '') {
  orgLoading.value = true
  try {
    const data = await medTry(medApi.orgOptions(keyword), [])
    orgs.value = data.map((o) => ({ ...o, label: o.label || o.name, value: o.value || o.organizationArchivesId }))
  } finally { orgLoading.value = false }
}
function orgName(id) { return (orgs.value.find((o) => String(o.value) === String(id)) || {}).label || '' }

async function loadContracts() {
  selectedContracts.value = []
  if (!contractOrgId.value) { contracts.value = []; return }
  contractLoading.value = true
  try {
    contracts.value = await medTry(medApi.unitContracts(contractOrgId.value), [])
  } finally { contractLoading.value = false }
}
function onContractSelect(rows) { selectedContracts.value = rows || [] }
async function reloadContractPersons() {
  if (!contractOrgId.value || !selectedContracts.value.length) return
  contractPersonLoading.value = true
  try {
    contractPersons.value = await medTry(medApi.settlementContractPersons({
      orgId: contractOrgId.value,
      contractIds: selectedContracts.value.map((c) => c.contractId || c.id)
    }), [])
    detailMap.value = {}
    detailLoading.value = {}
    expandedVisitNos.value = []
  } catch (e) { ElMessage.error(e?.message || '读取合同结算人员失败') }
  finally { contractPersonLoading.value = false }
}
async function openContractDrawer() {
  if (!selectedContracts.value.length) return ElMessage.warning('请先勾选合同')
  contractDrawer.value = true
  await reloadContractPersons()
}
async function loadPersonDetails(row) {
  const key = String(row?.visitNo || '')
  if (!key) return
  if (detailMap.value[key]) return
  detailLoading.value = { ...detailLoading.value, [key]: true }
  try {
    const data = await medTry(medApi.settlementPersonDetails({ visitNo: key, mode: settlementMode.value }), [])
    detailMap.value = { ...detailMap.value, [key]: sortCombos(data || []) }
  } finally {
    detailLoading.value = { ...detailLoading.value, [key]: false }
  }
}
function onPersonExpand(row, expanded) {
  const key = String(row?.visitNo || '')
  if (!key) return
  const set = new Set(expandedVisitNos.value)
  if (expanded) {
    set.add(key)
    loadPersonDetails(row)
  } else set.delete(key)
  expandedVisitNos.value = [...set]
}
async function onSettleModeChange() {
  detailMap.value = {}
  await Promise.all(expandedVisitNos.value.map((visitNo) => {
    const row = contractPersons.value.find((r) => String(r.visitNo) === String(visitNo))
    return row ? loadPersonDetails(row) : Promise.resolve()
  }))
}
async function personSettle(row) {
  if (!row?.visitNo) return
  settleBusy.value = row.visitNo
  try {
    await medApi.settlementPersonSettle({
      visitNo: row.visitNo,
      mode: settlementMode.value,
      personName: row.personName,
      packageName: row.packageName
    })
    ElMessage.success(`${row.personName} 已按${settlementMode.value === 'package' ? '套餐' : '项目'}结算`)
    logAction('medicare-settlement', 'settlement.personSettle', `${row.visitNo} ${settlementMode.value}`)
    await reloadContractPersons()
  } catch (e) { ElMessage.error(e?.message || '结算失败') }
  finally { settleBusy.value = '' }
}
async function personReverse(row) {
  if (!row?.visitNo) return
  try {
    await ElMessageBox.confirm(`确认对「${row.personName}（${row.visitNo}）」反结算？`, '反结算', { type: 'warning' })
  } catch (e) { return }
  settleBusy.value = row.visitNo
  try {
    await medApi.settlementPersonReverse({ visitNo: row.visitNo })
    ElMessage.success('反结算成功')
    logAction('medicare-settlement', 'settlement.personReverse', row.visitNo)
    await reloadContractPersons()
  } catch (e) { ElMessage.error(e?.message || '反结算失败') }
  finally { settleBusy.value = '' }
}
function resetForm() {
  form.orgId = ''
  form.orgName = ''
  form.periodStart = dayjs().startOf('month').format('YYYY-MM-DD')
  form.periodEnd = dayjs().format('YYYY-MM-DD')
  created.value = null
}
async function createSettlement() {
  if (!form.orgId) return ElMessage.warning('请选择受检单位')
  if (!form.periodStart || !form.periodEnd) return ElMessage.warning('请选择结算周期')
  creating.value = true
  try {
    const selected = selectedContracts.value || []
    const payload = {
      ...form,
      orgName: orgName(form.orgId),
      contractIds: selected.map((c) => c.contractId || c.id),
      contractNames: selected.map((c) => c.contractName || '').join('、')
    }
    created.value = await medApi.settlementCreate(payload)
    ElMessage.success(`结算单 ${created.value.settlementNo} 生成成功`)
    logAction('medicare-settlement', 'settlement.create', `${form.orgName || orgName(form.orgId)} ${form.periodStart} 至 ${form.periodEnd}`)
    reload()
  } catch (e) { ElMessage.error(e.message || '生成结算单失败') } finally { creating.value = false }
}
async function reload() {
  loading.value = true
  try {
    const data = await medTry(medApi.settlementPage({ ...query }), { records: [], total: 0 })
    list.value = data.records || []
    total.value = Number(data.total || 0)
  } finally { loading.value = false }
}
function statusType(status) {
  const n = Number(status)
  if (n === 2) return 'success'
  if (n === 3) return 'info'
  if (n === 1) return 'warning'
  return 'primary'
}
async function openDetail(row) {
  current.value = row
  items.value = sortCombos(await medTry(medApi.settlementItems(row.settlementId), []))
  detailVisible.value = true
}
function openReceive(row) {
  current.value = row
  receiveForm.amount = Number(row.unpaidAmount || 0)
  receiveForm.settleMethod = 2
  receiveVisible.value = true
}
async function submitReceive() {
  if (Number(receiveForm.amount) <= 0) return ElMessage.warning('收款金额必须大于0')
  receiving.value = true
  try {
    const res = await medApi.settlementReceive({
      settlementId: current.value.settlementId,
      amount: receiveForm.amount,
      settleMethod: receiveForm.settleMethod
    })
    ElMessage.success(`收款成功，未收金额 ¥${money(res.unpaid)}`)
    receiveVisible.value = false
    logAction('medicare-settlement', 'settlement.receive', `${current.value.settlementNo} 收款 ${receiveForm.amount}`)
    reload()
  } catch (e) { ElMessage.error(e.message || '收款失败') } finally { receiving.value = false }
}
async function voidSettlement(row) {
  try {
    const { value } = await ElMessageBox.prompt('请输入作废原因', '结算单作废', {
      inputPlaceholder: '如：重复生成', inputType: 'textarea'
    })
    await medApi.settlementVoid({ settlementId: row.settlementId, reason: value || '人工作废' })
    ElMessage.success('结算单已作废')
    logAction('medicare-settlement', 'settlement.void', `${row.settlementNo} 作废`)
    reload()
  } catch (e) { if (e !== 'cancel' && e?.message) ElMessage.error(e.message) }
}
onMounted(() => { loadOrgs(); reload() })
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.filter-form { padding:8px 0; flex-wrap:wrap; }
.pager { margin-top:12px; justify-content:flex-end; }
.contract-table-wrap { width:100%; max-width:100%; overflow-x:auto; overflow-y:hidden; }
.settlement-toolbar { display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px; }
.settlement-detail-wrap { width:100%; max-width:100%; overflow-x:auto; overflow-y:hidden; padding:4px 8px 8px; }
.detail-empty { color:#9ca3af; font-size:12px; padding:8px 0; text-align:center; }
</style>
