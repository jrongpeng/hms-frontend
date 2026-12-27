<template>
  <div class="contract-panel">
    <div class="contract-bar">
      <span class="contract-title">合同信息 · {{ row.name }}</span>
      <el-tag size="small" type="info">共 {{ contracts.length }} 份合同</el-tag>
      <el-button link type="primary" size="small" @click="emit('assign')">分配套餐</el-button>
      <el-button link type="primary" size="small" @click="emit('settle', selectedContracts)">合同结算</el-button>
      <el-tag v-if="selectedContracts.length" size="small" type="warning">已选 {{ selectedContracts.length }} 份合同</el-tag>
      <el-button link type="primary" size="small" :loading="loading" @click="load">刷新</el-button>
    </div>
    <el-table ref="tableRef" :data="contracts" border size="small" v-loading="loading" max-height="260"
      :row-key="(r) => String(r.contractId || r.id || '')" @selection-change="onSelectionChange">
      <el-table-column type="selection" width="46" />
      <el-table-column prop="contractName" label="合同名称" min-width="210" show-overflow-tooltip />
      <el-table-column prop="contractNo" label="合同编号" width="150" show-overflow-tooltip />
      <el-table-column label="本次体检总人数" width="110" align="center">
        <template #default="{ row: r }"><b class="num">{{ r.examTotalCount ?? 0 }}</b></template>
      </el-table-column>
      <el-table-column label="男性人数" width="90" align="center">
        <template #default="{ row: r }"><span class="male">{{ r.maleCount ?? 0 }}</span></template>
      </el-table-column>
      <el-table-column label="女性人数" width="90" align="center">
        <template #default="{ row: r }"><span class="female">{{ r.femaleCount ?? 0 }}</span></template>
      </el-table-column>
      <el-table-column label="合同起始时间" width="120">
        <template #default="{ row: r }">{{ fmtDate(r.startDate) }}</template>
      </el-table-column>
      <el-table-column label="合同结束时间" width="120">
        <template #default="{ row: r }">{{ fmtDate(r.endDate) }}</template>
      </el-table-column>
      <el-table-column prop="contactName" label="联系人" width="100">
        <template #default="{ row: r }">{{ r.contactName || '-' }}</template>
      </el-table-column>
      <el-table-column prop="contactPhone" label="联系人手机号" width="130">
        <template #default="{ row: r }">{{ r.contactPhone || '-' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="80" align="center">
        <template #default="{ row: r }"><el-tag size="small" :type="Number(r.status) === 1 ? 'success' : 'info'">{{ Number(r.status) === 1 ? '生效' : '其他' }}</el-tag></template>
      </el-table-column>
      <el-table-column label="操作" width="240" fixed="right" align="center">
        <template #default="{ row: r }">
          <el-button link type="primary" size="small" @click="emit('roster', r)">导入人员</el-button>
          <el-button link type="primary" size="small" @click="emit('edit-contract', r)">修改</el-button>
          <el-button link type="danger" size="small" @click="emit('delete-contract', r)">删除</el-button>
          <el-button link type="primary" size="small" @click="emit('package')">单位套餐</el-button>
        </template>
      </el-table-column>
      <template #empty><div class="empty-tip">该单位暂无合同记录</div></template>
    </el-table>
  </div>
</template>
<script setup>
import { ref, nextTick, onMounted, watch } from 'vue'
import { medApi, medTry } from '@/utils/medicare'

const props = defineProps({ row: { type: Object, required: true }, revision: { type: Number, default: 0 } })
const emit = defineEmits(['roster', 'package', 'assign', 'settle', 'edit-contract', 'delete-contract'])
const tableRef = ref()
const loading = ref(false)
const contracts = ref([])
const selectedContracts = ref([])
const fmtDate = (v) => (v ? String(v).replace('T', ' ').slice(0, 10) : '-')
function onSelectionChange(rows) { selectedContracts.value = rows || [] }
async function load() {
  if (!props.row?.organizationArchivesId) { contracts.value = []; selectedContracts.value = []; return }
  loading.value = true
  try {
    contracts.value = await medTry(medApi.unitContracts(props.row.organizationArchivesId), []) || []
    selectedContracts.value = []
    await nextTick()
    tableRef.value?.clearSelection?.()
  } finally { loading.value = false }
}
onMounted(load)
watch(() => props.revision, () => { load() })
</script>
<style scoped lang="scss">
.contract-panel { width: 100%; padding: 4px 2px 8px; }
.contract-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.contract-title { font-weight: 600; font-size: 12px; color: #1f2937; }
.num { color: #1668dc; font-family: Consolas, monospace; }
.male { color: #2563b8; }
.female { color: #d14343; }
.empty-tip { color: #9ca3af; font-size: 12px; padding: 10px 0; text-align: center; }
</style>
