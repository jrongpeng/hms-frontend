<template>
  <div class="page">
<div class="page-card">
      <ProTable ref="tableRef" :columns="columns" :fetch="fetchRows" page-code="exam-department"
        storage-key="hms-cols-exam-dept" actions action-width="150">
        <template #toolbar>
          <el-button type="primary" :icon="Plus" @click="openEdit()">新增科室</el-button>
          <el-tag type="info">共 {{ total }} 个科室</el-tag>
        </template>
        <template #col-generalFlag="s">
          <el-tag :type="s.row.generalFlag === '是' ? 'success' : 'info'" size="small">{{ s.row.generalFlag || '否' }}</el-tag>
        </template>
        <template #col-diseaseHistory="s"><HistoryTag :v="s.row.diseaseHistory" /></template>
        <template #col-familyHistory="s"><HistoryTag :v="s.row.familyHistory" /></template>
        <template #col-surgeryHistory="s"><HistoryTag :v="s.row.surgeryHistory" /></template>
        <template #actions="s">
          <el-button link type="primary" size="small" @click="openEdit(s.row)">编辑科室</el-button>
          <el-button link type="danger" size="small" @click="remove(s.row)">删除</el-button>
        </template>
      </ProTable>
    </div>
<!-- 图一：编辑科室弹窗（字段与顺序完全一致） -->
    <el-dialog v-model="editDlg" :title="form.id ? '编辑科室' : '新增科室'" width="720px" top="6vh" class="dept-dialog"
      :close-on-click-modal="false">
      <el-form label-width="120px" class="dept-form">
        <el-form-item label="科室编码">
          <el-input :model-value="form.id ? (form.deptCode || '-') : '保存后自动生成（KS + 6 位数字）'" disabled />
        </el-form-item>
        <el-form-item label="科室名称" required>
          <el-input v-model="form.deptName" placeholder="如：一般检查" />
        </el-form-item>
        <el-form-item label="排序号" required>
          <el-input v-model="form.sortNo" placeholder="如：1" />
        </el-form-item>
        <el-form-item label="科室备注">
          <el-input v-model="form.remark" placeholder="选填" />
        </el-form-item>
        <el-form-item label="全科体检标记" required>
          <el-radio-group v-model="form.generalFlag">
            <el-radio value="否">否</el-radio>
            <el-radio value="是">是</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="疾病史">
          <el-radio-group v-model="form.diseaseHistory">
            <el-radio value="无">无</el-radio>
            <el-radio value="有">有</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="家族史">
          <el-radio-group v-model="form.familyHistory">
            <el-radio value="无">无</el-radio>
            <el-radio value="有">有</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="手术史">
          <el-radio-group v-model="form.surgeryHistory">
            <el-radio value="无">无</el-radio>
            <el-radio value="有">有</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, h, onMounted } from 'vue'
import { ElMessage, ElMessageBox, ElTag } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import ProTable from '@/components/ProTable.vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'

const HistoryTag = (props) => h(ElTag, { size: 'small', type: props.v === '有' ? 'warning' : 'info' }, props.v || '无')
const PAGE = 'exam-department'
const tableRef = ref()
const total = ref(0)
const rows = ref([])
const columns = [
  { prop: 'deptCode', label: '科室编码', width: 130 },
  { prop: 'deptName', label: '科室名称', minWidth: 150, search: true },
  { prop: 'sortNo', label: '排序号', width: 100 },
  { prop: 'remark', label: '科室备注', minWidth: 200 },
  { prop: 'generalFlag', label: '全科体检标记', width: 130 },
  { prop: 'diseaseHistory', label: '疾病史', width: 100 },
  { prop: 'familyHistory', label: '家族史', width: 100 },
  { prop: 'surgeryHistory', label: '手术史', width: 100 }
]
async function fetchRows(params = {}) {
  const list = await v2Try(v2Api.examDeptList(), [])
  let data = (Array.isArray(list) ? list : []).map((r) => ({ ...r }))
  rows.value = data
  total.value = data.length
  data.sort((a, b) => Number(a.sortNo || 0) - Number(b.sortNo || 0))
  // 只对本页已知列做关键字过滤；分页、排序、筛选器等内部参数不参与，避免误把行全部过滤掉
  const known = new Set(['deptCode', 'deptName', 'sortNo', 'remark', 'generalFlag',
    'diseaseHistory', 'familyHistory', 'surgeryHistory'])
  data = data.filter((r) => Object.keys(params).every((k) => {
    if (!known.has(k)) return true
    const v = params[k]
    if (v === '' || v == null || Array.isArray(v)) return true
    return String(r[k] ?? '').includes(String(v))
  }))
  const pn = Number(params.pageNum) || 1
  const ps = Number(params.pageSize) || 10
  return { list: data.slice((pn - 1) * ps, pn * ps), total: data.length }
}
function reload() { tableRef.value?.load() }

const editDlg = ref(false)
const saving = ref(false)
const form = reactive({
  id: '', deptCode: '', deptName: '', sortNo: '', remark: '', generalFlag: '否',
  diseaseHistory: '无', familyHistory: '无', surgeryHistory: '无'
})
function openEdit(row) {
  Object.assign(form, row ? {
    id: row.id || '', deptCode: row.deptCode || '', deptName: row.deptName || '', sortNo: row.sortNo ?? '', remark: row.remark || '',
    generalFlag: row.generalFlag || '否', diseaseHistory: row.diseaseHistory || '无',
    familyHistory: row.familyHistory || '无', surgeryHistory: row.surgeryHistory || '无'
  } : {
    id: '', deptCode: '', deptName: '', sortNo: String(rows.value.length + 1), remark: '', generalFlag: '否',
    diseaseHistory: '无', familyHistory: '无', surgeryHistory: '无'
  })
  editDlg.value = true
}
async function save() {
  if (!form.deptName.trim()) return ElMessage.warning('请填写科室名称')
  if (String(form.sortNo).trim() === '') return ElMessage.warning('请填写排序号')
  saving.value = true
  try {
    await v2Api.examDeptSave({
      ...form, sortNo: Number(form.sortNo) || 0
    })
    logAction(PAGE, 'exam.dept.save', `${form.id ? '编辑' : '新增'}体检科室：${form.deptName}`)
    ElMessage.success(`科室「${form.deptName}」已保存`)
    editDlg.value = false
    reload()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除科室「${row.deptName}」吗？`, '删除确认', { type: 'warning' })
  } catch (e) { return }
  try {
    await v2Api.examDeptDelete(row.id)
    logAction(PAGE, 'exam.dept.delete', `删除体检科室：${row.deptName}`)
    ElMessage.success('已删除')
    reload()
  } catch (e) {
    ElMessage.error(e?.message || '删除失败')
  }
}
onMounted(() => logAction(PAGE, 'page.open', '打开体检科室维护'))
</script>
<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.dept-form { padding: 12px 12px 0; }
.dept-form :deep(.el-form-item) { margin-bottom: 20px; }
.dept-dialog :deep(.el-dialog__header) { background: #3aa9a0; margin-right: 0; padding: 16px 20px; }
.dept-dialog :deep(.el-dialog__title) { color: #fff; font-size: 18px; }
.dept-dialog :deep(.el-dialog__headerbtn .el-dialog__close) { color: #fff; }
</style>
