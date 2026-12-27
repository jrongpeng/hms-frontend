<template>
  <div class="dual-table" :style="{ height: height }">
    <div class="dt-grid" :class="{ 'reverse': selectedOnLeft }">
      <!-- 候选侧（左侧，或现场登记时在右侧） -->
      <DualTableSide class="dt-col" mode="add" :title="candidateTitle" :columns="columns"
        :data="candRows" :row-key="rowKey" :added-set="addedSet" :page-size="pageSize"
        :loading="loading" tip="双击行或勾选后点「添加所选」加入右侧"
        @add="onAdd" @batch-add="onBatchAdd" />
      <!-- 已选侧 -->
      <DualTableSide class="dt-col" mode="selected" :title="selectedTitle" :columns="columns"
        :data="selRows" :row-key="rowKey" :page-size="pageSize" :loading="loading"
        :tip="removeTip" @remove="onRemove" @batch-remove="onBatchRemove" />
    </div>
  </div>
</template>
<script setup>
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import DualTableSide from '@/components/DualTableSide.vue'
import { sortCombos } from '@/utils/sortText'
const props = defineProps({
  columns: { type: Array, required: true },
  candidates: { type: Array, default: () => [] },   // 候选数据
  selecteds: { type: Array, default: () => [] },    // 已选数据
  candidateTitle: { type: String, default: '全部项目' },
  selectedTitle: { type: String, default: '已选项目' },
  rowKey: { type: String, default: 'id' },
  pageSize: { type: Number, default: 8 },
  height: { type: String, default: '420px' },
  loading: { type: Boolean, default: false },
  selectedOnLeft: { type: Boolean, default: false }, // true=已选侧在左（现场登记：表格一已选在左）
  removeTip: { type: String, default: '双击行或勾选后点「移除所选」移除' }
})
const emit = defineEmits(['add', 'remove', 'duplicate'])

const addedSet = computed(() => new Set(props.selecteds.map((r) => String(r[props.rowKey]))))

function isDuplicate(row) {
  return addedSet.value.has(String(row[props.rowKey]))
}
function onAdd(row) {
  if (isDuplicate(row)) {
    ElMessage.warning(`「${row.name || row.comboName || row.itemName || row[props.rowKey]}」已添加，请勿重复`)
    emit('duplicate', row)
    return
  }
  emit('add', row)
}
function onBatchAdd(rows) {
  let added = 0
  for (const row of rows) {
    if (isDuplicate(row)) continue
    emit('add', row)
    added++
  }
  if (added < rows.length) ElMessage.warning(`已跳过 ${rows.length - added} 条重复项`)
}
function onRemove(row) { emit('remove', row) }
function onBatchRemove(rows) { rows.forEach((r) => emit('remove', r)) }
// 全站统一：候选与已选都按「科室升序 → 名称升序」展示（父组件不必各自排序）
const candRows = computed(() => sortCombos(props.candidates))
const selRows = computed(() => sortCombos(props.selecteds))
</script>
<style scoped lang="scss">
.dual-table { width: 100%; }
.dt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; height: 100%; }
.dt-grid.reverse .dt-col:first-child { order: 2; }
.dt-grid.reverse .dt-col:last-child { order: 1; }
.dt-col { min-width: 0; }
@media (max-width: 1100px) {
  .dt-grid { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; }
}
</style>
