<template>
  <div class="page">
<el-row :gutter="14">
      <el-col :span="14">
        <div class="page-card">
          <div class="card-title">体检类型字典
            <el-button type="primary" size="small" @click="openEdit()">新增类型</el-button>
            <el-button size="small" :icon="Download" @click="exportMain">导出</el-button>
          </div>
          <el-table class="exp-main" :data="types" border highlight-current-row @current-change="selectType" size="small">
            <el-table-column prop="itemCode" label="编码" width="130" />
            <el-table-column prop="itemName" label="名称" min-width="140" />
            <el-table-column prop="itemValue" label="数字编码" width="100" />
            <el-table-column label="扩展项" min-width="180">
              <template #default="s">
                <el-tag v-if="s.row.itemCode === 'OCCUP'" type="warning" size="small">职业危害因素</el-tag>
                <el-tag v-else-if="s.row.itemCode === 'CERT'" type="success" size="small">发证标记</el-tag>
                <span v-else class="text-muted">无</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="90">
              <template #default="s"><el-button link type="primary" size="small" @click.stop="openEdit(s.row)">编辑</el-button></template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
<el-col :span="10">
        <div class="page-card">
          <div class="card-title">报告模板联动 <span class="text-muted">按所选体检类型过滤</span></div>
          <el-alert v-if="!current" type="info" :closable="false" description="点击左侧类型查看可用报告模板" />
          <template v-else>
            <div class="mb12">当前类型：<b>{{ current.itemName }}</b>（{{ current.itemCode }}）</div>
            <el-table :data="templates" border size="small">
              <el-table-column prop="templateId" label="模板ID" min-width="140" />
              <el-table-column prop="templateName" label="模板名称" min-width="160" />
              <el-table-column prop="templateVersion" label="版本" width="90" />
            </el-table>
            <div class="text-muted mt8">报告生成时记录模板 ID 与版本，切换体检类型自动重新匹配。</div>
          </template>
        </div>
      </el-col>
    </el-row>
<el-dialog v-model="editDlg" :title="`${isNew ? '新增' : '编辑'}体检类型`" width="540px">
      <el-form label-position="top">
        <el-form-item label="编码"><el-input v-model="editForm.itemCode" :disabled="!isNew" /></el-form-item>
        <el-form-item label="名称"><el-input v-model="editForm.itemName" /></el-form-item>
        <el-form-item label="数字编码"><el-input v-model="editForm.itemValue" /></el-form-item>
        <template v-if="showExt">
          <el-divider>职业病 / 健康证扩展项</el-divider>
          <el-form-item label="职业危害因素">
            <el-select v-model="editForm.hazardFactors" multiple style="width:100%">
              <el-option v-for="h in hazardOptions" :key="h" :label="h" :value="h" />
            </el-select>
          </el-form-item>
          <el-form-item label="发证标记"><el-switch v-model="editForm.certificateMark" /></el-form-item>
          <el-form-item v-if="editForm.certificateMark" label="证件有效期(月)"><el-input-number v-model="editForm.validMonths" :min="1" :max="60" /></el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="editDlg = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '体检类型字典_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { v2Api, v2Try, logAction } from '@/utils/v2'

const PAGE = 'exam-type'
const types = ref([])
const current = ref(null)
const templates = ref([])
const hazardOptions = ['粉尘', '噪声', '化学毒物', '放射线', '高温', '振动']
const editDlg = ref(false)
const isNew = ref(true)
const editForm = reactive({
  itemCode: '', itemName: '', itemValue: '5', hazardFactors: [], certificateMark: false, validMonths: 12
})
const showExt = computed(() => editForm.itemCode === 'OCCUP' || editForm.itemCode === 'CERT')

async function selectType(row) {
  if (!row) return
  current.value = row
  templates.value = await v2Try(v2Api.reportTemplates(row.itemCode), [])
  logAction(PAGE, 'examtype.template', `按体检类型 ${row.itemCode} 联动过滤报告模板`)
}
function openEdit(row) {
  isNew.value = !row
  const ext = row?.extJson || {}
  Object.assign(editForm, {
    itemCode: row?.itemCode || '', itemName: row?.itemName || '', itemValue: row?.itemValue || '5',
    hazardFactors: ext.hazardFactors ? [...ext.hazardFactors] : [],
    certificateMark: !!ext.certificateMark, validMonths: ext.validMonths || 12
  })
  editDlg.value = true
}
async function save() {
  if (!editForm.itemCode || !editForm.itemName) return ElMessage.warning('请填写编码与名称')
  const extJson = showExt.value ? {
    hazardFactors: editForm.hazardFactors, certificateMark: editForm.certificateMark,
    ...(editForm.certificateMark ? { validMonths: editForm.validMonths } : {})
  } : null
  const row = {
    itemCode: editForm.itemCode, itemName: editForm.itemName, itemValue: editForm.itemValue,
    sortNo: 99, extJson
  }
  await v2Try(v2Api.saveExamType(row), {})
  const idx = types.value.findIndex((t) => t.itemCode === row.itemCode)
  if (idx >= 0) types.value[idx] = row
  else types.value.push(row)
  logAction(PAGE, 'examtype.save', `保存体检类型 ${row.itemCode} ${row.itemName}`)
  ElMessage.success('体检类型已保存')
  editDlg.value = false
  await selectType(row)
}
onMounted(async () => {
  const remote = await v2Try(v2Api.examTypes(), [])
  if (Array.isArray(remote) && remote.length) types.value = remote
  logAction(PAGE, 'page.open', '打开体检类型维护页')
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.mt8 { margin-top:8px; }
.card-title { font-weight:600; margin-bottom:14px; display:flex; align-items:center; justify-content:space-between; }
</style>
