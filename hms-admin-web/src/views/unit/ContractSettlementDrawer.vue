<template>
  <el-drawer :model-value="modelValue" title="合同结算" size="1080px"
    @update:model-value="onVisibleChange">
    <el-descriptions :column="4" border size="small" class="mb12">
      <el-descriptions-item label="单位">{{ contractOrgName || '-' }}</el-descriptions-item>
      <el-descriptions-item label="合同数">{{ contracts.length }}</el-descriptions-item>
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
      <el-button size="small" type="primary" :disabled="!selectedPersons.length" :loading="batchSettleBusy"
        @click="batchSettle">批量结算</el-button>
      <el-tag v-if="selectedPersons.length" size="small" type="warning">已选 {{ selectedPersons.length }} 人</el-tag>
      <span class="text-muted">勾选人员可批量结算；展开每行查看该人员组合项目明细</span>
    </div>

    <div class="contract-table-wrap">
      <el-table :data="filteredPersons" border size="small" v-loading="contractPersonLoading"
        row-key="visitNo" @expand-change="onPersonExpand" @selection-change="onPersonSelectionChange">
        <el-table-column type="selection" width="46" />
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
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { medApi, medTry, logAction, money } from '@/utils/medicare'
import { colorOfRow } from '@/utils/personStatus'
import { sortCombos } from '@/utils/sortText'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  orgId: { type: [String, Number], default: '' },
  orgName: { type: String, default: '' },
  contracts: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue'])

const contractPersons = ref([])
const contractPersonLoading = ref(false)
const settlementMode = ref('package')
const viewStatus = ref('all')
const detailMap = ref({})
const detailLoading = ref({})
const expandedVisitNos = ref([])
const settleBusy = ref('')
const selectedPersons = ref([])
const batchSettleBusy = ref(false)
function onPersonSelectionChange(rows) { selectedPersons.value = rows || [] }

const filteredPersons = computed(() => {
  const list = contractPersons.value || []
  if (viewStatus.value === 'unsettled') return list.filter((r) => r.settleStatus !== '已结算')
  if (viewStatus.value === 'settled') return list.filter((r) => r.settleStatus === '已结算')
  return list
})
const contractOrgName = computed(() => props.orgName || '')

function onVisibleChange(v) {
  emit('update:modelValue', v)
}

async function reloadContractPersons() {
  if (!props.orgId || !props.contracts.length) {
    contractPersons.value = []
    return
  }
  contractPersonLoading.value = true
  try {
    contractPersons.value = await medTry(medApi.settlementContractPersons({
      orgId: props.orgId,
      contractIds: props.contracts.map((c) => c.contractId || c.id)
    }), [])
    detailMap.value = {}
    detailLoading.value = {}
    expandedVisitNos.value = []
    selectedPersons.value = []
  } catch (e) {
    ElMessage.error(e?.message || '读取合同结算人员失败')
  } finally {
    contractPersonLoading.value = false
  }
}

async function loadPersonDetails(row) {
  const key = String(row?.visitNo || '')
  if (!key || detailMap.value[key]) return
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

async function batchSettle() {
  const targets = selectedPersons.value.filter((r) => r.settleStatus !== '已结算')
  if (!targets.length) { ElMessage.warning('所选人员均已结算'); return }
  try {
    await ElMessageBox.confirm(`确认对所选 ${targets.length} 人按${settlementMode.value === 'package' ? '套餐' : '项目'}批量结算？`, '批量结算', { type: 'warning' })
  } catch (e) { return }
  batchSettleBusy.value = true
  let ok = 0
  try {
    for (const row of targets) {
      try {
        await medApi.settlementPersonSettle({
          visitNo: row.visitNo, mode: settlementMode.value,
          personName: row.personName, packageName: row.packageName
        })
        ok++
      } catch (e) { /* 单人失败不阻断其余 */ }
    }
    ElMessage.success(`已批量结算 ${ok}/${targets.length} 人`)
    logAction('medicare-settlement', 'settlement.batchSettle', `${ok}人 ${settlementMode.value}`)
    await reloadContractPersons()
  } finally { batchSettleBusy.value = false }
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

watch(() => props.modelValue, (visible) => {
  if (!visible) return
  settlementMode.value = 'package'
  viewStatus.value = 'all'
  detailMap.value = {}
  detailLoading.value = {}
  expandedVisitNos.value = []
  reloadContractPersons()
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.settlement-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.contract-table-wrap { width: 100%; max-width: 100%; overflow-x: auto; overflow-y: hidden; }
.settlement-detail-wrap { width: 100%; max-width: 100%; overflow-x: auto; overflow-y: hidden; padding: 4px 8px 8px; }
.text-muted { color: #9ca3af; font-size: 12px; }
.detail-empty { color: #9ca3af; font-size: 12px; padding: 8px 0; text-align: center; }
</style>
