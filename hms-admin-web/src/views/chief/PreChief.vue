<template>
  <div class="page">
    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions action-width="200" storage-key="hms-cols-prechief" @selection-change="onSelect">
      <template #toolbar>
        <el-button v-perm="'exam:chief:pre'" type="primary" :icon="Check" :disabled="!selected.length" @click="batchPre">批量预总检</el-button>
        <span class="text-muted">已选 {{ selected.length }} 条</span>
      </template>
      <template #col-abnormalCount="{ row }"><span :class="{ abnormal: row.abnormalCount > 0 }">{{ row.abnormalCount }}</span></template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row)">异常汇总</el-button>
        <el-button v-perm="'exam:chief:pre'" link type="primary" @click="doPre([row])">通过预总检</el-button>
      </template>
    </ProTable>

    <el-drawer v-model="drawer" title="预总检异常汇总" size="560px">
      <el-descriptions :column="2" border class="desc">
        <el-descriptions-item label="体检号">{{ current.visitNo }}</el-descriptions-item>
        <el-descriptions-item label="姓名">{{ current.name }}</el-descriptions-item>
        <el-descriptions-item label="异常项数">{{ current.abnormalCount }}</el-descriptions-item>
        <el-descriptions-item label="解析失败">{{ failed.length }} 项（不阻塞）</el-descriptions-item>
      </el-descriptions>
      <h4>异常明细</h4>
      <el-table :data="abnormalRows" border size="small">
        <el-table-column prop="itemName" label="项目" />
        <el-table-column prop="rawText" label="结果"><template #default="s"><span class="abnormal">{{ s.row.rawText }}</span></template></el-table-column>
        <el-table-column prop="refRange" label="参考范围" />
        <el-table-column prop="abnormal" label="判定" />
      </el-table>
      <template #footer><el-button type="primary" @click="doPre([current])">通过预总检并流转至总检</el-button></template>
    </el-drawer>
  </div>
</template>
<script setup>
import { ref } from 'vue'
import { Check } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, flowApi } from '@/api'

const tableRef = ref()
const selected = ref([])
const drawer = ref(false)
const current = ref({})
const abnormalRows = ref([])
const failed = ref([])

const rows = []
const columns = [
  { prop: 'visitNo', label: '体检号', width: 175, search: true },
  { prop: 'name', label: '姓名', width: 100, search: true },
  { prop: 'statusText', label: '状态', width: 100 },
  { prop: 'packageName', label: '套餐', minWidth: 140 },
  { prop: 'abnormalCount', label: '异常项', width: 90, sortable: true },
  { prop: 'campusName', label: '院区', width: 110 },
  { prop: 'checkinTime', label: '到检时间', width: 170 }
]
/** 读主干：预总检候选（在检/登记人员），无演示兜底（BUG-001/002 修复）。 */
const fetch = async (params) => {
  try {
    const data = await flowApi.chiefList('pre', params?.keyword || '')
    const list = Array.isArray(data) ? data : []
    return { list, total: list.length }
  } catch (e) { return { list: [], total: 0 } }
}
function onSelect(v) { selected.value = v }
function openDetail(row) { current.value = row; drawer.value = true }
async function batchPre() { await doPre(selected.value) }
async function doPre(list) {
  if (!list.length) return
  await ElMessageBox.confirm(`确认对 ${list.length} 条记录执行预总检并流转至「总检」？`, '状态流转确认', { type: 'warning' })
  const results = await Promise.all(list.map((r) => flowApi.transition({ visitNo: r.visitNo, target: '40' }).catch(() => null)))
  const ok = results.filter((x) => x && x.ok).length
  if (ok !== list.length) ElMessage.warning(`预总检完成 ${ok}/${list.length} 条，部分流转失败`)
  else ElMessage.success(`预总检完成，${list.length} 条记录已流转至总检`)
  drawer.value = false; tableRef.value?.load()
}
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
.desc { margin-bottom:18px; }
</style>
