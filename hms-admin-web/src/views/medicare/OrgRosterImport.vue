<template>
  <div class="page">
<div class="page-card">
      <div class="card-title">导入设置</div>
      <el-form :inline="true" :model="form" class="filter-form keep-form">
        <el-form-item label="受检单位" required>
          <el-select v-model="form.orgId" clearable filterable remote reserve-keyword
            :remote-method="loadOrgs" :loading="orgLoading" placeholder="输入单位名称或拼音检索" style="width:280px" @change="onOrgChange">
            <el-option v-for="o in orgs" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="批次名称"><el-input v-model="form.batchName" clearable placeholder="如：2026年员工体检" style="width:220px" /></el-form-item>
        <el-form-item>
          <el-upload :auto-upload="false" :show-file-list="false" accept=".xlsx,.xls,.csv" :on-change="onFileChange">
            <el-button type="primary" :icon="Upload">选择名单文件</el-button>
          </el-upload>
        </el-form-item>
        <el-form-item><el-button :icon="Download" @click="downloadTemplate">下载模板</el-button></el-form-item>
        <el-form-item><el-button type="success" :icon="Check" :loading="importing" :disabled="!form.orgId || !rows.length" @click="submitImport">导入名单</el-button></el-form-item>
      </el-form>
      <div class="file-tip text-muted" v-if="fileName">已选择：{{ fileName }}，解析 {{ rows.length }} 行</div>
<el-table :data="rows.slice(0, 12)" border size="small" class="mt8">
        <el-table-column label="姓名" width="100">
          <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        </el-table-column>
        <el-table-column prop="sex" label="性别" width="80"><template #default="s">{{ sexText(s.row.sex) }}</template></el-table-column>
        <el-table-column prop="idCard" label="身份证号" width="200" show-overflow-tooltip />
        <el-table-column prop="phone" label="手机号" width="130" />
        <el-table-column prop="department" label="部门" width="140" show-overflow-tooltip />
        <el-table-column prop="birthday" label="出生日期" width="120" />
        <el-table-column prop="comboName" label="套餐名称" min-width="160" show-overflow-tooltip />
        <el-table-column prop="examNo" label="体检号" width="150" />
      </el-table>
      <el-empty v-if="!rows.length" description="请先选择 Excel/CSV 名单文件" :image-size="60" />
<el-alert v-if="result" class="mt12" :type="result.fail ? 'warning' : 'success'" :closable="false" show-icon
        :title="`导入完成：成功 ${result.success || 0} 行，失败 ${result.fail || 0} 行，批次号 ${result.batchNo || ''}`"
        :description="(result.failRows || []).map((r) => `${r.personName || r.name || '未知姓名'}：${r.failReason}`).join('；')" />
    </div>
<div class="page-card">
      <div class="card-title">
        导入批次
        <el-button link type="primary" :icon="Refresh" @click="loadBatches">刷新</el-button>
      </div>
      <el-table :data="batches" border size="small" highlight-current-row v-loading="batchLoading" @row-click="selectBatch">
        <el-table-column prop="batchNo" label="批次号" width="210" />
        <el-table-column prop="batchName" label="批次名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="orgName" label="单位" min-width="180" show-overflow-tooltip />
        <el-table-column prop="totalCount" label="总行数" width="90" />
        <el-table-column prop="successCount" label="成功" width="80" />
        <el-table-column prop="failCount" label="失败" width="80" />
        <el-table-column prop="importStatusName" label="状态" width="110">
          <template #default="s"><el-tag size="small" :type="statusTagType(s.row.importStatus)">{{ s.row.importStatusName }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="operatorName" label="导入人" width="100" />
        <el-table-column prop="createTime" label="导入时间" width="170" />
      </el-table>
      <el-empty v-if="!batches.length && !batchLoading" description="暂无导入批次" :image-size="55" />
    </div>
<div class="page-card">
      <div class="card-title">
        名单人员
        <el-tag size="small" v-if="rosterFilter.batchId">已按批次过滤</el-tag>
        <el-button link type="primary" @click="clearBatch">查看全部</el-button>
      </div>
      <el-form :inline="true" :model="rosterFilter" class="filter-form">
        <el-form-item label="关键字"><el-input v-model="rosterFilter.keyword" clearable placeholder="姓名/身份证" style="width:200px" @keyup.enter="loadRoster" /></el-form-item>
        <el-form-item><el-button type="primary" @click="loadRoster">查询</el-button>
      <el-button :icon="Download" @click="exportMain">导出</el-button></el-form-item>
      </el-form>
      <el-table class="exp-main" :data="rosters" border size="small" v-loading="rosterLoading" row-key="rosterId">
        <el-table-column prop="rosterId" label="ID" width="110" />
        <el-table-column label="姓名" width="100">
          <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        </el-table-column>
        <el-table-column prop="sex" label="性别" width="70"><template #default="s">{{ sexText(s.row.sex) }}</template></el-table-column>
        <el-table-column prop="idCard" label="身份证号" width="200" show-overflow-tooltip />
        <el-table-column prop="phone" label="手机号" width="130" />
        <el-table-column prop="department" label="部门" width="130" />
        <el-table-column prop="comboName" label="套餐" min-width="150" show-overflow-tooltip />
        <el-table-column prop="examNo" label="体检号" width="150" />
        <el-table-column prop="rosterStatusName" label="状态" width="100">
          <template #default="s"><el-tag size="small" :type="statusTagType(s.row.rosterStatus)">{{ s.row.rosterStatusName }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="failReason" label="失败原因" min-width="150" show-overflow-tooltip />
        <el-table-column label="操作" width="90">
          <template #default="s"><el-button link type="danger" :disabled="Number(s.row.rosterStatus) === 9" @click="openVoid(s.row)">作废</el-button></template>
        </el-table-column>
      </el-table>
      <div class="text-muted mt8" v-if="rosterTotal > rosters.length">共 {{ rosterTotal }} 条，当前展示前 {{ rosters.length }} 条。</div>
      <el-empty v-if="!rosters.length && !rosterLoading" description="暂无名单数据" :image-size="55" />
    </div>
<el-dialog v-model="voidVisible" title="名单作废" width="420px">
      <el-form label-width="80px">
        <el-form-item label="姓名"><span :style="{ color: colorOfRow(voidRow), fontWeight: 600 }">{{ voidRow.personName }}</span></el-form-item>
        <el-form-item label="作废原因"><el-input v-model="voidReason" type="textarea" :rows="3" placeholder="请输入作废原因" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="voidVisible = false">取消</el-button>
        <el-button type="danger" @click="submitVoid">确认作废</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格（已导入名册） */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '导入名册_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import * as XLSX from 'xlsx'
import { Upload, Download, Check, Refresh } from '@element-plus/icons-vue'
import { medApi, medTry, logAction, sexText, statusTagType } from '@/utils/medicare'
import { colorOfRow } from '@/utils/personStatus'

const form = reactive({ orgId: '', orgName: '', batchName: '' })
const orgs = ref([])
const orgLoading = ref(false)
const fileName = ref('')
const rows = ref([])
const importing = ref(false)
const result = ref(null)
const batches = ref([])
const batchLoading = ref(false)
const rosterFilter = reactive({ batchId: '', keyword: '' })
const rosters = ref([])
const rosterTotal = ref(0)
const rosterLoading = ref(false)
const voidVisible = ref(false)
const voidRow = ref({})
const voidReason = ref('')

const headerMap = {
  personname: 'personName', name: 'personName', '姓名': 'personName',
  sex: 'sex', gender: 'sex', '性别': 'sex',
  idcard: 'idCard', idnumber: 'idCard', '身份证号': 'idCard', '身份证': 'idCard',
  phone: 'phone', mobile: 'phone', tel: 'phone', '手机号': 'phone', '手机': 'phone', '电话': 'phone',
  department: 'department', dept: 'department', '部门': 'department',
  birthday: 'birthday', '出生日期': 'birthday', '生日': 'birthday',
  comboname: 'comboName', package: 'comboName', packagename: 'comboName', '套餐名称': 'comboName', '套餐': 'comboName',
  examno: 'examNo', visitno: 'examNo', '体检号': 'examNo'
}
const normalizeKey = (v) => String(v || '').replace(/[\s_\-（）()：:]/g, '').toLowerCase()

async function loadOrgs(keyword = '') {
  orgLoading.value = true
  try {
    const list = await medTry(medApi.orgOptions(keyword), [])
    orgs.value = list.map((o) => ({ ...o, label: o.label || o.name, value: o.value || o.organizationArchivesId }))
  } finally { orgLoading.value = false }
}
function onOrgChange(id) {
  form.orgName = (orgs.value.find((o) => String(o.value) === String(id)) || {}).label || ''
  loadBatches()
  loadRoster()
}
async function onFileChange(file) {
  const raw = file.raw
  if (!raw) return
  fileName.value = file.name
  try {
    const data = await raw.arrayBuffer()
    const wb = XLSX.read(data, { type: 'array' })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' })
    if (matrix.length < 2) return ElMessage.warning('文件中没有数据行')
    const heads = matrix[0].map(normalizeKey)
    const out = []
    for (let r = 1; r < matrix.length; r++) {
      const row = {}
      matrix[r].forEach((cell, c) => {
        const field = headerMap[heads[c]]
        if (field) row[field] = String(cell == null ? '' : cell).trim()
      })
      if (Object.values(row).some((v) => v !== '')) out.push(row)
    }
    rows.value = out
    result.value = null
    ElMessage.success(`已解析 ${out.length} 行名单`)
  } catch (e) { ElMessage.error('文件解析失败：' + e.message) }
}
function downloadTemplate() {
  const headers = ['姓名', '性别', '身份证号', '手机号', '部门', '出生日期', '套餐名称', '体检号']
  const ws = XLSX.utils.aoa_to_sheet([headers])
  ws['!cols'] = headers.map((h) => ({ wch: h.length > 4 ? 20 : 12 }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '单位名单')
  XLSX.writeFile(wb, '单位名单导入模板.xlsx')
}
async function submitImport() {
  if (!form.orgId) return ElMessage.warning('请先选择受检单位')
  if (!rows.value.length) return ElMessage.warning('请先选择名单文件')
  importing.value = true
  try {
    result.value = await medApi.rosterImport({
      orgId: form.orgId, orgName: form.orgName, batchName: form.batchName || fileName.value.replace(/\.[^.]+$/, ''),
      rows: rows.value
    })
    ElMessage.success(`导入完成，成功 ${result.value.success || 0} 行`)
    logAction('medicare-roster', 'roster.import', `${form.orgName} 导入 ${rows.value.length} 行`)
    await Promise.all([loadBatches(), loadRoster()])
  } catch (e) { ElMessage.error(e.message || '导入失败') } finally { importing.value = false }
}
async function loadBatches() {
  batchLoading.value = true
  try {
    const data = await medTry(medApi.rosterBatchPage({ orgId: form.orgId, current: 1, size: 50 }), { records: [] })
    batches.value = data.records || []
  } finally { batchLoading.value = false }
}
function selectBatch(row) {
  rosterFilter.batchId = row.batchId
  loadRoster()
}
function clearBatch() { rosterFilter.batchId = ''; loadRoster() }
async function loadRoster() {
  rosterLoading.value = true
  try {
    const data = await medTry(medApi.rosterPage({ ...rosterFilter, orgId: form.orgId, current: 1, size: 500 }), { records: [], total: 0 })
    rosters.value = data.records || []
    rosterTotal.value = Number(data.total || 0)
  } finally { rosterLoading.value = false }
}
function openVoid(row) { voidRow.value = row; voidReason.value = ''; voidVisible.value = true }
async function submitVoid() {
  try {
    await medApi.rosterVoid({ rosterId: voidRow.value.rosterId, reason: voidReason.value || '人工作废' })
    ElMessage.success('名单已作废')
    voidVisible.value = false
    logAction('medicare-roster', 'roster.void', `作废 ${voidRow.value.personName}`)
    loadRoster()
  } catch (e) { ElMessage.error(e.message || '作废失败') }
}
onMounted(() => { loadOrgs(); loadBatches(); loadRoster() })
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.filter-form { padding:8px 0; flex-wrap:wrap; }
.file-tip { margin-top:4px; }
.mt8 { margin-top:8px; }
.mt12 { margin-top:12px; }
</style>
