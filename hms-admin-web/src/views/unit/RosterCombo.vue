<template>
  <div class="roster-combo">
    <div class="rc-bar">
      <span class="rc-title"><span :style="{ color: colorOfRow(row) }">{{ row.personName }}</span> · {{ row.comboName || '未指定套餐' }} 的组合项目明细</span>
      <el-button link type="primary" size="small" :loading="loading" @click="load">刷新</el-button>
        <el-button link type="primary" size="small" :icon="Download" @click="exportMain">导出</el-button>
    </div>
    <el-table class="exp-main" :data="items" border size="small" max-height="260" v-loading="loading">
      <el-table-column type="index" label="#" width="44" align="center" />
      <el-table-column prop="comboCode" label="组合编码" width="120" />
      <el-table-column prop="comboName" label="组合项目名称" min-width="180" show-overflow-tooltip />
      <el-table-column label="单价" width="100" align="right">
        <template #default="{ row: r }">{{ money(r.price) }}</template>
      </el-table-column>
      <el-table-column label="折扣" width="80" align="right">
        <template #default="{ row: r }">{{ Number(r.discount ?? 1).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column label="必选" width="70" align="center">
        <template #default="{ row: r }">{{ Number(r.requiredFlag) === 1 ? '是' : '否' }}</template>
      </el-table-column>
      <template #empty><div class="empty-tip">该人员套餐暂无组合项目明细</div></template>
    </el-table>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { medApi, medTry, money } from '@/utils/medicare'
import { colorOfRow } from '@/utils/personStatus'
import { sortCombos } from '@/utils/sortText'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '单位组合_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
const props = defineProps({ row: { type: Object, required: true } })
const loading = ref(false)
const items = ref([])
async function load() {
  loading.value = true
  try {
    items.value = sortCombos(await medTry(medApi.rosterComboItems({ rosterId: props.row.rosterId, comboName: props.row.comboName }), []) || [])
  } finally { loading.value = false }
}
onMounted(load)
</script>
<style scoped lang="scss">
.roster-combo { padding: 6px 12px; }
.rc-bar { display: flex; align-items: center; gap: 12px; margin-bottom: 6px; }
.rc-title { font-size: 12px; font-weight: 600; color: #1f2937; }
.empty-tip { color: #9ca3af; font-size: 12px; padding: 10px 0; text-align: center; }
</style>
