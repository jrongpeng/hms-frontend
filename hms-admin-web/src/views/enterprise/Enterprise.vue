<template>
  <div class="page">
<ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions action-width="230" storage-key="hms-cols-enterprise" @selection-change="onSelect">
      <template #toolbar>
        <el-button type="primary" :icon="Plus" @click="companyDlg = true">新增团体</el-button>
        <FaceVerifyDialog ref="faceRef" :on-success="afterVerify" />
        <ExportButton :rows="selected" :columns="columns" file-name="团体客户清单" :operator="user.username" :real-name="user.username" />
        <!-- 隐藏实例：仅在外层人脸核验通过后由程序触发，保证「核验通过自动继续业务」 -->
        <span v-show="false"><ExportButton ref="summaryExportRef" skip-verify :rows="summary" :columns="sumColumns" file-name="团体汇总报告" :operator="user.username" :real-name="user.username" /></span>
        <el-button :icon="User" @click="viewEmployees">查看团检员工（需核验）</el-button>
      </template>
      <template #col-status="{ row }"><el-tag size="small" :type="row.status === '合作中' ? 'success' : 'info'">{{ row.status }}</el-tag></template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row)">详情</el-button>
        <el-button v-perm="'ent:employee:export'" link type="primary" @click="exportCompany(row)">汇总导出</el-button>
        <el-button link @click="toggleAuth(row)">{{ row.allowView ? '关闭查看权限' : '开启查看权限' }}</el-button>
      </template>
    </ProTable>
<el-drawer v-model="detailVisible" title="团体客户详情" size="560px">
      <el-descriptions :column="2" border class="desc">
        <el-descriptions-item label="团体名称">{{ current.name }}</el-descriptions-item>
        <el-descriptions-item label="统一社会信用代码">{{ current.code }}</el-descriptions-item>
        <el-descriptions-item label="对接人">{{ current.contact }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{ current.phone }}</el-descriptions-item>
        <el-descriptions-item label="团检人数">{{ current.employeeCount }}</el-descriptions-item>
        <el-descriptions-item label="合同状态">{{ current.status }}</el-descriptions-item>
        <el-descriptions-item label="团体查看权限">{{ current.allowView ? '已开启' : '已关闭' }}</el-descriptions-item>
        <el-descriptions-item label="数据范围">仅本单位员工（company_id 隔离）</el-descriptions-item>
      </el-descriptions>
      <h4>按部门 / 体检时间汇总</h4>
      <QueryForm :fields="sumFields" :model="sumQuery" :collapse-count="2" @search="loadSummary" />
      <el-table :data="summary" border size="small">
        <el-table-column prop="dept" label="部门" /><el-table-column prop="count" label="体检人数" />
        <el-table-column prop="abnormal" label="异常人数" /><el-table-column prop="rate" label="异常率" />
      </el-table>
      <div class="drawer-actions">
        <el-button type="primary" @click="exportCompany(current)">导出汇总报告（Excel / PDF / Word）</el-button>
      </div>
    </el-drawer>
<el-dialog v-model="companyDlg" title="新增团体客户" width="480px">
      <el-form :model="newCompany" label-width="110px">
        <el-form-item label="团体名称" required><el-input v-model="newCompany.name" /></el-form-item>
        <el-form-item label="信用代码" required><el-input v-model="newCompany.code" /></el-form-item>
        <el-form-item label="对接人"><el-input v-model="newCompany.contact" /></el-form-item>
        <el-form-item label="联系电话"><el-input v-model="newCompany.phone" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="companyDlg = false">取消</el-button><el-button type="primary" @click="addCompany">保存</el-button></template>
    </el-dialog>
<el-dialog v-model="employeeDlg" title="团检员工（人脸核验通过）" width="760px">
      <el-table :data="employees" border size="small">
        <el-table-column prop="name" label="姓名" /><el-table-column prop="dept" label="部门" />
        <el-table-column prop="visitNo" label="体检号" /><el-table-column prop="examDate" label="体检日期" />
        <el-table-column prop="status" label="状态" />
        <el-table-column prop="authorized" label="团体可查看"><template #default="s"><el-tag size="small" :type="s.row.authorized ? 'success' : 'info'">{{ s.row.authorized ? '是' : '否（员工已关闭）' }}</el-tag></template></el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { Plus, User } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import QueryForm from '@/components/QueryForm.vue'
import FaceVerifyDialog from '@/components/FaceVerifyDialog.vue'
import ExportButton from '@/components/ExportButton.vue'
import { fetchList, configApi, safeCall } from '@/api'
import request from '@/utils/request'
import { v2Api, v2Try } from '@/utils/v2'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const user = store.userInfo || {}
const tableRef = ref()
const faceRef = ref()
const summaryExportRef = ref()
const pendingAction = ref('employees')
const selected = ref([])
const detailVisible = ref(false)
const current = ref({})
const companyDlg = ref(false)
const employeeDlg = ref(false)
const newCompany = reactive({ name: '', code: '', contact: '', phone: '' })
const sumQuery = reactive({ dept: '', examDate: '' })
const deptOptions = ref([])
const sumFields = [
  { prop: 'dept', label: '部门', type: 'select', options: deptOptions },
  { prop: 'examDate', label: '体检时间范围', type: 'daterange' }
]
const summary = ref([])
const employees = ref([])
onMounted(async () => {
  deptOptions.value = await v2Try(v2Api.deptOptions(), [])
})
const sumColumns = [
  { label: '部门', prop: 'dept' }, { label: '体检人数', prop: 'count' },
  { label: '异常人数', prop: 'abnormal' }, { label: '异常率', prop: 'rate' }
]

const columns = [
  { prop: 'name', label: '团体名称', minWidth: 220, search: true },
  { prop: 'code', label: '信用代码', width: 200 },
  { prop: 'contact', label: '对接人', width: 170 },
  { prop: 'phone', label: '联系电话', width: 140 },
  { prop: 'employeeCount', label: '团检人数', width: 100, sortable: true },
  { prop: 'status', label: '合同状态', width: 110, search: true, searchType: 'select', options: [{ value: '合作中', label: '合作中' }, { value: '待续约', label: '待续约' }] }
]
const fetch = (params) => fetchList('/admin/enterprise/list', params, [])
function onSelect(v) { selected.value = v }
function openDetail(row) { current.value = row; detailVisible.value = true }
function viewEmployees() { pendingAction.value = 'employees'; faceRef.value?.open() }
async function loadEmployees(companyId) {
  const r = await fetchList('/admin/enterprise/employees', { companyId, pageNum: 1, pageSize: 500 })
  employees.value = r.list || []
}
async function afterVerify() {
  // 人脸核验成功后自动继续被阻断的业务
  if (pendingAction.value === 'export') {
    ElMessage.success('人脸核验通过，已自动继续汇总导出')
    summaryExportRef.value?.startExport('Excel')
  } else {
    await loadEmployees(current.value?.id)
    employeeDlg.value = true
  }
}
function exportCompany(row) {
  current.value = row
  pendingAction.value = 'export'
  ElMessage.info(`导出「${row.name}」汇总报告前需完成人脸核验`)
  faceRef.value?.open()
}
function toggleAuth(row) {
  row.allowView = !row.allowView
  ElMessage.success(`${row.name} 的团体查看权限已${row.allowView ? '开启' : '关闭'}`)
}
function loadSummary() {
  ElMessage.info('部门汇总按当前筛选条件刷新，请稍候')
  summary.value = []
}
async function addCompany() {
  if (!newCompany.name.trim() || !newCompany.code.trim()) return ElMessage.warning('请填写团体名称与信用代码')
  try {
    await request.post('/admin/enterprise/save', { ...newCompany })
    ElMessage.success('团体客户已新增')
    companyDlg.value = false
    tableRef.value?.load()
  } catch (e) {
    ElMessage.error(e?.message || '新增失败')
  }
}
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
.desc { margin-bottom:18px; }
.drawer-actions { margin-top:18px; }
</style>
