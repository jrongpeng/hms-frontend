<template>
  <div class="md-sub-panel">
    <div class="panel-head">
      <span class="panel-title">套餐明细 · 组合项目</span>
      <el-tag size="small" type="info">共 {{ rows.length }} 个组合项目</el-tag>
      <span class="panel-sum">原价合计 <b>{{ money(total) }}</b></span>
      <el-button link type="primary" size="small" :loading="loading" @click="load">刷新</el-button>
    </div>
    <el-table :data="rows" v-loading="loading" border size="small" max-height="320" row-key="comboCode">
      <el-table-column type="index" label="#" width="46" align="center" />
      <el-table-column prop="comboCode" label="组合编码" width="120" />
      <el-table-column prop="comboName" label="组合名称" min-width="180" show-overflow-tooltip />
      <el-table-column prop="deptName" label="执行科室" width="110" show-overflow-tooltip />
      <el-table-column label="单价" width="110" align="right">
        <template #default="{ row }">{{ money(row.unitPrice) }}</template>
      </el-table-column>
      <el-table-column prop="qty" label="数量" width="68" align="center" />
      <el-table-column label="小计" width="110" align="right">
        <template #default="{ row }">{{ money(Number(row.unitPrice || 0) * Number(row.qty || 1)) }}</template>
      </el-table-column>
      <el-table-column label="可选" width="76" align="center">
        <template #default="{ row }">
          <el-tag size="small" :type="Number(row.optionalFlag) === 1 ? 'warning' : 'info'" effect="plain">
            {{ Number(row.optionalFlag) === 1 ? '可选' : '必选' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="sortNo" label="排序" width="64" align="center" />
      <template #empty><div class="empty-tip">该套餐暂无组合项目明细</div></template>
    </el-table>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { mdApi, money } from '@/utils/md'
import { sortCombos } from '@/utils/sortText'

const props = defineProps({ row: { type: Object, required: true } })
const loading = ref(false)
const rows = ref([])
const total = computed(() => rows.value.reduce((s, r) => s + Number(r.unitPrice || 0) * Number(r.qty || 1), 0))

async function load() {
  const code = props.row?.packageCode
  if (!code) { rows.value = []; return }
  loading.value = true
  try {
    const d = await mdApi.detail('package', code)
    rows.value = sortCombos(Array.isArray(d?.details) ? d.details : [])
  } catch (e) {
    rows.value = []
  } finally { loading.value = false }
}
onMounted(load)
watch(() => props.row?.packageCode, load)
</script>

<style scoped lang="scss">
.md-sub-panel { padding: 10px 12px 12px; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 6px; }
.panel-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.panel-title { font-weight: 600; font-size: 13px; color: #1f2937; }
.panel-sum { font-size: 12px; color: #6b7280; }
.panel-sum b { color: #1668dc; font-family: Consolas, monospace; }
.empty-tip { color: #9ca3af; font-size: 12px; padding: 12px 0; text-align: center; }
</style>
