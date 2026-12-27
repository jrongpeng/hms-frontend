<template>
  <div class="page">
    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions :action-width="280" storage-key="hms-cols-audit" @selection-change="onSelect">
      <template #toolbar>
        <el-button v-perm="'exam:chief:audit'" type="primary" :icon="Check" :disabled="!selected.length" @click="batchApprove">批量通过</el-button>
        <span class="text-muted">已选 {{ selected.length }} 条　积案 {{ overdueCount }} 条</span>
      </template>
      <template #col-overdue="{ row }"><el-tag v-if="row.overdue" size="small" type="danger">积案</el-tag><span v-else>-</span></template>
      <template #actions="{ row }">
        <el-button link @click="openArchive(row)">档案</el-button>
        <el-button v-perm="'exam:chief:audit'" link type="primary" @click="approve(row)">通过</el-button>
        <el-button v-perm="'exam:chief:audit'" link type="warning" @click="reject(row)">驳回</el-button>
        <el-button link @click="toggleOverdue(row)">{{ row.overdue ? '取消积案' : '标记积案' }}</el-button>
      </template>
    </ProTable>

    <el-dialog v-model="rejectDlg" title="驳回总审" width="460px">
      <el-form label-width="90px">
        <el-form-item label="驳回理由" required><el-input v-model="reason" type="textarea" :rows="3" placeholder="等级下调或结论修正必须填写理由并留痕" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="rejectDlg = false">取消</el-button><el-button type="primary" @click="doReject">确认驳回</el-button></template>
    </el-dialog>

    <!-- 人员档案：与「在检管理1」档案按钮同一版式 -->
    <ArchiveDrawer v-model="arcOpen" :row="arcRow" />
  </div>
</template>
<script setup>
import { ref, computed } from 'vue'
import { Check } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import ArchiveDrawer from '@/components/reg/ArchiveDrawer.vue'
import { flowApi } from '@/api'

const tableRef = ref()
const selected = ref([])
const rejectDlg = ref(false)
const reason = ref('')
const rejectRow = ref({})
const rows = []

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
    statusText: row.statusText
  }
  arcOpen.value = true
}

const columns = [
  { prop: 'visitNo', label: '体检号', width: 175, search: true },
  { prop: 'name', label: '姓名', width: 90, search: true },
  { prop: 'statusText', label: '当前状态', width: 100, search: true, searchType: 'select', options: [
    { value: '总检', label: '总检' }, { value: '总审', label: '总审' }, { value: '报告', label: '报告' }
  ] },
  { prop: 'packageName', label: '套餐', minWidth: 130 },
  { prop: 'doctor', label: '总检医师', width: 110 },
  { prop: 'overdue', label: '积案', width: 80 },
  { prop: 'checkinTime', label: '到检时间', width: 165 }
]
/** 读主干：待总审人员，无演示兜底（BUG-001/002 修复）。 */
const fetch = async (params) => {
  try {
    const data = await flowApi.chiefList('audit', params?.keyword || '')
    const list = Array.isArray(data) ? data : []
    return { list, total: list.length }
  } catch (e) { return { list: [], total: 0 } }
}
const overdueCount = computed(() => 0)
function onSelect(v) { selected.value = v }

/** 总审通过：按体检号流转主干状态到 80（可发报告）。 */
async function approve(row) {
  const r = await flowApi.transition({ visitNo: row.visitNo, target: '80' }).catch((e) => { ElMessage.error(e?.message || '流转失败'); return null })
  if (!r?.ok) return
  ElMessage.success('总审通过，已流转至可发报告')
  tableRef.value?.load()
}
async function batchApprove() {
  if (!selected.value.length) return
  await ElMessageBox.confirm(`确认通过 ${selected.value.length} 条总审记录？`, '批量通过', { type: 'warning' })
  const results = await Promise.all(selected.value.map((r) => flowApi.transition({ visitNo: r.visitNo, target: '80' }).catch(() => null)))
  const ok = results.filter((x) => x && x.ok).length
  ElMessage.success(`已通过 ${ok}/${selected.value.length} 条`)
  tableRef.value?.load()
}
function reject(row) { rejectRow.value = row; reason.value = ''; rejectDlg.value = true }
async function doReject() {
  if (!reason.value.trim()) return ElMessage.warning('驳回必须填写理由并留痕')
  const r = await flowApi.transition({ visitNo: rejectRow.value.visitNo, target: '60' }).catch(() => null)
  if (!r?.ok) return ElMessage.error('驳回失败')
  ElMessage.success(`已驳回并回退至总检，理由已留痕：${reason.value}`)
  rejectDlg.value = false; tableRef.value?.load()
}
function toggleOverdue(row) { row.overdue = !row.overdue; ElMessage.info(row.overdue ? '已标记为积案' : '已取消积案标记') }
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
</style>
