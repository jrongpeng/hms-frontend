<template>
  <div class="page">
    <el-alert type="info" :closable="false" show-icon class="tip" title="查看员工报告前须人脸核验；员工已关闭团体查看权限时报告自动不可见。报告样式与 Web 后台、小程序完全一致，异常指标标红。" />
    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions action-width="200" storage-key="hms-ent-cols-record" @selection-change="onSelect">
      <template #toolbar>
        <ExportButton :rows="selected.length ? selected : records" :columns="columns" file-name="团体员工体检记录" :operator="store.userInfo.username" :job-no="store.userInfo.jobNo" :real-name="store.userInfo.realName" />
        <span class="text-muted">已选 {{ selected.length }} 条</span>
      </template>
      <template #col-authorized="{ row }"><el-tag size="small" :type="row.authorized ? 'success' : 'info'">{{ row.authorized ? '可查看' : '员工已关闭授权' }}</el-tag></template>
      <template #col-abnormalCount="{ row }"><span :class="{ abnormal: row.abnormalCount > 0 }">{{ row.abnormalCount }} 项</span></template>
      <template #actions="{ row }">
        <el-button v-perm="'ent:report:view'" link type="primary" @click="viewReport(row)">查看报告</el-button>
        <el-button link @click="showDetail(row)">记录详情</el-button>
      </template>
    </ProTable>

    <FaceVerifyDialog ref="faceRef" :on-success="afterVerify" />
    <el-drawer v-model="detailVisible" title="体检记录详情" size="500px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="员工">{{ current.name }}</el-descriptions-item>
        <el-descriptions-item label="部门">{{ current.dept }}</el-descriptions-item>
        <el-descriptions-item label="体检号">{{ current.visitNo }}</el-descriptions-item>
        <el-descriptions-item label="体检日期">{{ current.examDate }}</el-descriptions-item>
        <el-descriptions-item label="院区">{{ current.campusName }}</el-descriptions-item>
        <el-descriptions-item label="套餐">{{ current.packageName }}</el-descriptions-item>
        <el-descriptions-item label="异常项">{{ current.abnormalCount }} 项</el-descriptions-item>
        <el-descriptions-item label="报告状态">{{ current.status }}</el-descriptions-item>
      </el-descriptions>
      <h4>异常指标</h4>
      <el-table :data="abnormalItems" border size="small">
        <el-table-column prop="itemName" label="项目" /><el-table-column prop="rawText" label="结果"><template #default="s"><span class="abnormal">{{ s.row.rawText }}</span></template></el-table-column>
        <el-table-column prop="refRange" label="参考范围" /><el-table-column prop="abnormal" label="提示" />
      </el-table>
    </el-drawer>
  </div>
</template>
<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import ExportButton from '@/components/ExportButton.vue'
import FaceVerifyDialog from '@/components/FaceVerifyDialog.vue'
import { fetchList, enterpriseApi, safeCall } from '@/api'
import { records, report, deptOptions, statusOptions } from '@/api/mock'
import { useUserStore } from '@/store/user'

const router = useRouter()
const store = useUserStore()
const tableRef = ref()
const faceRef = ref()
const selected = ref([])
const pending = ref({})
const detailVisible = ref(false)
const current = ref({})
const abnormalItems = report.sections.flatMap((s) => s.items).filter((i) => i.abnormal)

const columns = [
  { prop: 'name', label: '员工', width: 100, search: true },
  { prop: 'dept', label: '部门', width: 110, search: true, searchType: 'select', options: deptOptions },
  { prop: 'visitNo', label: '体检号', width: 175, search: true },
  { prop: 'examDate', label: '体检日期', width: 130, search: true, searchType: 'daterange' },
  { prop: 'campusName', label: '院区', width: 110 },
  { prop: 'packageName', label: '套餐', minWidth: 140 },
  { prop: 'status', label: '报告状态', width: 110, search: true, searchType: 'select', options: statusOptions },
  { prop: 'abnormalCount', label: '异常指标', width: 100, sortable: true },
  { prop: 'authorized', label: '查看权限', width: 140 }
]
const fetch = (params) => fetchList('/enterprise/employees/records', { ...params, companyId: store.companyId }, records)
function onSelect(v) { selected.value = v }
function showDetail(row) { current.value = row; detailVisible.value = true }
function viewReport(row) {
  if (!row.authorized) return ElMessage.error('该员工已在小程序关闭「允许团体查看本人报告」，团体端不可查看')
  pending.value = row
  faceRef.value?.open()
}
async function afterVerify() {
  // 核验通过后自动继续业务，并把核验动作与审计信息回写后端
  await safeCall(enterpriseApi.viewReport({ companyId: store.companyId, archiveId: pending.value.visitNo }))
  ElMessage.success('人脸核验通过，正在打开报告')
  router.push(`/records/preview/${pending.value.id}`)
}
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
</style>
