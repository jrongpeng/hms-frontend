<template>
  <div class="page">
<ProTable ref="tableRef" :columns="columns" :fetch="fetchContracts" page-code="group-contract" :actions="true" :action-width="230">
      <template #toolbar>
        <el-button type="primary" @click="openEdit()">新建合同</el-button>
        <el-tag type="info">共 {{ totalCount }} 份合同</el-tag>
      </template>
      <template #col-statusName="scope">
        <el-tag :type="statusTag(scope.row.status)" size="small">{{ scope.row.statusName }}</el-tag>
      </template>
      <template #col-examType="scope">{{ examTypeName(scope.row.examType) }}</template>
      <template #col-period="scope">{{ periodText(scope.row) }}</template>
      <template #actions="scope">
        <el-button link type="primary" size="small" @click="openDetail(scope.row)">详情 / 名单</el-button>
        <el-button link type="warning" size="small" :disabled="scope.row.status === 3" @click="toggleStatus(scope.row, 2)">冻结</el-button>
        <el-button link type="success" size="small" :disabled="scope.row.status === 1 || scope.row.status === 3" @click="toggleStatus(scope.row, 1)">启用</el-button>
        <el-button link type="danger" size="small" :disabled="scope.row.status === 3" @click="toggleStatus(scope.row, 3)">作废</el-button>
      </template>
    </ProTable>
<!-- 新建 / 编辑合同 -->
    <el-dialog v-model="editDlg" :title="editForm.id ? '编辑团体合同' : '新建团体合同'" width="560px">
      <el-form label-width="110px">
        <el-form-item label="合同名称"><el-input v-model="editForm.contractName" /></el-form-item>
        <el-form-item label="团体客户">
          <el-select v-model="editForm.companyName" style="width:100%">
            <el-option label="星辰科技有限公司" value="星辰科技有限公司" />
            <el-option label="明德教育集团" value="明德教育集团" />
            <el-option label="远航集团" value="远航集团" />
          </el-select>
        </el-form-item>
        <el-form-item label="有效期">
          <el-date-picker v-model="dateRange" type="daterange" value-format="YYYY-MM-DD" start-placeholder="开始" end-placeholder="结束" style="width:100%" />
        </el-form-item>
        <el-form-item label="体检类型">
          <el-select v-model="editForm.examType" style="width:100%">
            <el-option v-for="t in examTypes" :key="t.itemCode" :label="t.itemName" :value="t.itemCode" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDlg = false">取消</el-button>
        <el-button type="primary" @click="saveContract">保存</el-button>
      </template>
    </el-dialog>
<!-- 合同详情：套餐 + 名单 + 导入 + 手工配对 -->
    <el-dialog v-model="detailDlg" title="团体合同详情" width="900px" top="5vh">
      <el-descriptions :column="3" border size="small" class="mb12">
        <el-descriptions-item label="合同编号">{{ current?.contractNo }}</el-descriptions-item>
        <el-descriptions-item label="合同名称">{{ current?.contractName }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ current?.statusName }}</el-descriptions-item>
        <el-descriptions-item label="有效期起">{{ current?.startDate }}</el-descriptions-item>
        <el-descriptions-item label="有效期止">{{ current?.endDate }}</el-descriptions-item>
        <el-descriptions-item label="体检类型">{{ examTypeName(current?.examType) }}</el-descriptions-item>
      </el-descriptions>
<div class="card-title">合同套餐 <span class="text-muted">名单套餐名称与此完全一致时自动分配</span>
        <el-button size="small" type="primary" @click="openAddPackage">＋ 配套餐</el-button>
      </div>
      <el-table :data="packages" border size="small" class="mb12" max-height="200">
        <el-table-column prop="packageName" label="套餐名称" min-width="180" />
        <el-table-column prop="examType" label="体检类型" width="120"><template #default="s">{{ examTypeName(s.row.examType) }}</template></el-table-column>
        <el-table-column prop="price" label="价格(¥)" width="110" />
        <el-table-column prop="shareScope" label="共享范围" width="120"><template #default="s">{{ s.row.shareScope === 1 ? '分院独享' : '全院共享' }}</template></el-table-column>
        <el-table-column label="操作" width="80">
          <template #default="s"><el-button link type="danger" size="small" @click="removePackage(s.row)">移除</el-button></template>
        </el-table-column>
      </el-table>
<div class="card-title">名单与套餐配对
        <div class="inline-actions">
          <el-button size="small" @click="downloadTemplate">下载导入模板</el-button>
          <el-upload :auto-upload="false" :show-file-list="false" accept=".csv,.txt" :on-change="onFileChange" style="display:inline-block;margin:0 8px">
            <el-button size="small" type="primary">Excel / CSV 导入名单</el-button>
          </el-upload>
          <el-button size="small" @click="pasteDlg = true">粘贴名单导入</el-button>
        </div>
      </div>
      <el-alert v-if="importResult" type="success" :closable="false" class="mb12"
        :description="`导入 ${importResult.total} 行：自动匹配 ${importResult.autoMatched} 行，待配对 ${importResult.pending} 行，复用已有档案 ${importResult.reused} 行`" />
      <el-table :data="rosters" border size="small" max-height="260">
        <el-table-column prop="name" label="姓名" width="90" />
        <el-table-column prop="idCard" label="证件号" min-width="160" />
        <el-table-column prop="deptName" label="部门" width="110" />
        <el-table-column prop="packageName" label="名单套餐" min-width="150" />
        <el-table-column label="匹配结果" width="130">
          <template #default="s"><el-tag :type="s.row.matchStatus === 1 ? 'success' : s.row.matchStatus === 2 ? 'primary' : 'warning'" size="small">{{ s.row.matchStatusName }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="archiveNo" label="档案" width="110" />
        <el-table-column label="操作" width="150">
          <template #default="s">
            <el-button v-if="s.row.matchStatus === 3" link type="primary" size="small" @click="openMatch(s.row)">手工配对</el-button>
            <span v-else class="text-muted">{{ s.row.matchUserName || '自动分配' }}</span>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
<!-- 合同配套餐 -->
    <el-dialog v-model="pkgDlg" title="合同配套餐" width="520px" append-to-body>
      <el-form label-width="96px">
        <el-form-item label="套餐">
          <el-select v-model="pkgForm.packageId" filterable clearable style="width:100%" placeholder="从全院套餐选择" @change="onPickPackage">
            <el-option v-for="p in packageOptions" :key="p.packageId"
              :label="`${p.packageName}（¥${p.price ?? '-'}）`" :value="p.packageId" />
          </el-select>
        </el-form-item>
        <el-form-item label="套餐名称"><el-input v-model="pkgForm.packageName" /></el-form-item>
        <el-form-item label="价格(¥)"><el-input v-model="pkgForm.price" /></el-form-item>
        <el-form-item label="共享范围">
          <el-radio-group v-model="pkgForm.shareScope">
            <el-radio :label="2">全院共享</el-radio>
            <el-radio :label="1">分院独享</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pkgDlg = false">取消</el-button>
        <el-button type="primary" @click="savePackage">保存</el-button>
      </template>
    </el-dialog>
<!-- 粘贴名单导入 -->
    <el-dialog v-model="pasteDlg" title="粘贴名单导入（CSV）" width="560px" append-to-body>
      <el-alert type="info" :closable="false" class="mb12" description="每行：姓名,证件号,手机号,部门,套餐名称。套餐名称与合同套餐完全一致时自动分配，不一致进入待配对。" />
      <el-input v-model="pasteText" type="textarea" :rows="7" placeholder="张三,330101199001011234,13800000001,研发部,入职体检套餐" />
      <template #footer>
        <el-button @click="pasteDlg = false">取消</el-button>
        <el-button type="primary" @click="importFromText">开始导入</el-button>
      </template>
    </el-dialog>
<!-- 手工配对 -->
    <el-dialog v-model="matchDlg" title="手工配对套餐" width="440px" append-to-body>
      <el-form label-width="110px">
        <el-form-item label="名单姓名">{{ matchRow?.name }}</el-form-item>
        <el-form-item label="名单套餐名">{{ matchRow?.packageName }}</el-form-item>
        <el-form-item label="配对到">
          <el-select v-model="matchPackage" filterable style="width:100%">
            <el-option v-for="p in matchOptions()" :key="p" :label="p" :value="p" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="matchDlg = false">取消</el-button>
        <el-button type="primary" @click="submitMatch">确认配对</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'

const PAGE = 'group-contract'
const tableRef = ref()
const totalCount = ref(0)
const examTypes = ref([])
const columns = [
  { prop: 'contractNo', label: '合同编号', width: 134, search: true },
  { prop: 'contractName', label: '合同名称', minWidth: 150, search: true },
  { prop: 'companyName', label: '团体客户', minWidth: 100, search: true },
  { prop: 'period', label: '有效期', width: 152 },
  { prop: 'statusName', label: '状态', width: 70 },
  { prop: 'examType', label: '体检类型', width: 100 }
]
// 有效期同一年时省略结束年份，避免列内折行
function periodText(row) {
  const s = row.startDate || '-'
  const e = row.endDate || '-'
  if (s.length >= 10 && e.length >= 10 && s.slice(0, 4) === e.slice(0, 4)) return `${s}~${e.slice(5)}`
  return `${s}~${e}`
}
const statusTag = (s) => s === 1 ? 'success' : s === 2 ? 'warning' : 'info'
const examTypeName = (c) => examTypes.value.find((t) => t.itemCode === c)?.itemName || c || '-'

async function fetchContracts(params = {}) {
  // S2-P1-1：改服务端分页（列头逐列筛选一并交给后端，分页与筛选不再互相打架）
  const pn = Number(params.pageNum) || 1
  const ps = Number(params.pageSize) || 10
  const clean = (v) => (v === '' || v == null || typeof v === 'object' ? '' : String(v))
  const query = { current: pn, size: ps }
  if (clean(params.contractNo)) query.contractNo = clean(params.contractNo)
  if (clean(params.contractName)) query.contractName = clean(params.contractName)
  if (clean(params.companyName)) query.companyName = clean(params.companyName)
  const res = await v2Try(v2Api.contractPage(query), null)
  if (res && Array.isArray(res.records)) {
    totalCount.value = Number(res.total) || 0
    return { list: res.records, total: totalCount.value }
  }
  // 接口异常时回退旧全量接口 + 前端切片，保证页面能用
  let rows = await v2Try(v2Api.contractList(), [])
  const ignore = new Set(['pageNum', 'pageSize', 'orderBy', 'orderType', '_t'])
  rows = rows.filter((r) => Object.keys(params).every((k) => {
    if (ignore.has(k)) return true
    const v = params[k]
    if (v === '' || v == null || typeof v === 'object') return true
    return String(r[k] ?? '').includes(String(v))
  }))
  totalCount.value = rows.length
  return { list: rows.slice((pn - 1) * ps, pn * ps), total: rows.length }
}

const editDlg = ref(false)
const dateRange = ref([])
const editForm = reactive({ id: '', contractName: '', companyName: '星辰科技有限公司', examType: 'HEALTH' })
function openEdit(row) {
  Object.assign(editForm, row ? {
    id: row.id, contractName: row.contractName, companyName: row.companyName, examType: row.examType
  } : { id: '', contractName: '', companyName: '星辰科技有限公司', examType: 'HEALTH' })
  dateRange.value = row ? [row.startDate, row.endDate] : ['2026-01-01', '2026-12-31']
  editDlg.value = true
}
async function saveContract() {
  const data = {
    ...editForm, startDate: dateRange.value?.[0] || '', endDate: dateRange.value?.[1] || '',
    companyId: editForm.companyName === '明德教育集团' ? '1000000000000000102' : '1000000000000000101'
  }
  await v2Try(v2Api.contractSave(data), {})
  logAction(PAGE, 'contract.save', `保存团体合同 ${data.contractName}`)
  ElMessage.success('合同已保存')
  editDlg.value = false
  tableRef.value?.load()
}
async function toggleStatus(row, status) {
  await v2Try(v2Api.contractStatus({ id: row.id, status }), true)
  row.status = status
  row.statusName = status === 1 ? '启用' : status === 2 ? '冻结' : '作废'
  logAction(PAGE, 'contract.status', `合同 ${row.contractNo} 状态变更为 ${row.statusName}`)
  ElMessage.success(`合同状态已变更为「${row.statusName}」`)
}

const detailDlg = ref(false)
const current = ref(null)
const packages = ref([])
const rosters = ref([])
const importResult = ref(null)
const packageOptions = ref([])
async function loadPackageOptions() {
  if (!packageOptions.value.length) {
    packageOptions.value = await v2Try(v2Api.contractPackageOptions(), [])
  }
  return packageOptions.value
}
async function refreshDetail() {
  if (!current.value) return
  const d = await v2Try(v2Api.contractDetail(current.value.id), null)
  packages.value = Array.isArray(d?.packages) ? d.packages : []
  rosters.value = Array.isArray(d?.rosters) ? d.rosters : []
}
async function openDetail(row) {
  current.value = row
  const d = await v2Try(v2Api.contractDetail(row.id), null)
  packages.value = Array.isArray(d?.packages) ? d.packages : []
  rosters.value = Array.isArray(d?.rosters) ? d.rosters : []
  importResult.value = null
  detailDlg.value = true
  loadPackageOptions()
  logAction(PAGE, 'contract.detail', `查看合同详情 ${row.contractNo}`)
}

// 合同配套餐
const pkgDlg = ref(false)
const pkgSaving = ref(false)
const pkgForm = reactive({ packageId: '', packageName: '', price: '', shareScope: 2 })
function openAddPackage() {
  pkgForm.packageId = ''; pkgForm.packageName = ''; pkgForm.price = ''; pkgForm.shareScope = 2
  pkgDlg.value = true
}
function onPickPackage(pid) {
  const hit = packageOptions.value.find((p) => String(p.packageId) === String(pid))
  if (hit) { pkgForm.packageName = hit.packageName; pkgForm.price = hit.price != null ? String(hit.price) : '' }
}
async function savePackage() {
  if (!pkgForm.packageName) return ElMessage.warning('请选择或填写套餐名称')
  if (pkgSaving.value) return
  pkgSaving.value = true
  // 同名套餐已在该合同里时按覆盖保存，避免重复行
  const exist = packages.value.find((p) => p.packageName === pkgForm.packageName)
  const res = await v2Try(v2Api.contractPackageSave({
    id: exist?.id || '', contractId: current.value.id, packageId: pkgForm.packageId || 0,
    packageName: pkgForm.packageName, examType: exist?.examType || current.value.examType || 'HEALTH',
    price: pkgForm.price || 0, shareScope: pkgForm.shareScope
  }), null)
  pkgSaving.value = false
  if (!res) return
  pkgDlg.value = false
  await refreshDetail()
  logAction(PAGE, 'contract.package.save', `合同 ${current.value.contractNo} 配套餐 ${pkgForm.packageName}`)
  ElMessage.success('套餐已加入合同，名单套餐名与此一致时自动分配')
}
async function removePackage(row) {
  await v2Try(v2Api.contractPackageDelete({ id: row.id }), true)
  await refreshDetail()
  logAction(PAGE, 'contract.package.delete', `移除合同套餐 ${row.packageName}`)
  ElMessage.success('已移除')
}
async function downloadTemplate() {
  const tpl = await v2Try(v2Api.rosterTemplate(), {
    fileName: '团体名单导入模板.csv',
    content: '姓名,证件号,手机号,部门,套餐名称\n'
  })
  const blob = new Blob(['\ufeff' + tpl.content], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = tpl.fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  logAction(PAGE, 'roster.template', '下载名单导入模板')
}
function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim())
  if (!lines.length) return []
  // 自动识别表头：首行含「姓名/证件号/套餐」等列名时才跳过，避免用户直接粘贴数据行被吞掉第一行
  const hasHeader = /姓名|证件号|手机号|部门|套餐/.test(lines[0]) && /[,，\t]/.test(lines[0])
  const body = hasHeader ? lines.slice(1) : lines
  return body.map((line) => {
    const c = line.split(/[,，\t]/)
    return { name: c[0]?.trim() || '', idCard: c[1]?.trim() || '', phone: c[2]?.trim() || '', deptName: c[3]?.trim() || '', packageName: c[4]?.trim() || '' }
  })
}
async function onFileChange(uf) {
  const file = uf.raw
  if (!file) return
  const text = await file.text()
  await doImport(parseCsv(text))
}
const pasteDlg = ref(false)
const pasteText = ref('')
async function importFromText() { await doImport(parseCsv(pasteText.value)) }
async function doImport(rows) {
  if (!rows.length) return ElMessage.warning('未解析到名单行')
  await loadPackageOptions()
  const names = packages.value.length
    ? packages.value.map((p) => p.packageName)
    : packageOptions.value.map((p) => p.packageName)
  const existing = rosters.value.slice()
  const cards = new Set(existing.map((r) => r.idCard))
  let auto = 0, pending = 0, reused = 0
  const added = rows.map((r) => {
    const exact = !!r.packageName && names.includes(r.packageName)
    if (exact) auto++; else pending++
    const isReuse = cards.has(r.idCard)
    if (isReuse) reused++
    cards.add(r.idCard)
    return {
      id: 'R-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      ...r, matchStatus: exact ? 1 : 3, matchStatusName: exact ? '自动匹配' : '待配对',
      matchedPackageId: exact ? r.packageName : null,
      archiveNo: isReuse ? '复用档案' : 'DA' + Math.random().toString(36).slice(2, 8),
      matchUserName: null
    }
  })
  const res = await v2Try(v2Api.rosterImport({ contractId: current.value.id, rows }), null)
  importResult.value = res || { total: rows.length, autoMatched: auto, pending, reused }
  rosters.value = res?.rows?.length ? res.rows : [...existing, ...added]
  pasteDlg.value = false
  logAction(PAGE, 'roster.import', `导入名单 ${rows.length} 行：自动匹配 ${auto}，待配对 ${pending}`)
  ElMessage.success(`导入完成：自动匹配 ${auto} 行，待配对 ${pending} 行`)
}

const matchDlg = ref(false)
const matchRow = ref(null)
const matchPackage = ref('')
function matchOptions() {
  const list = packages.value.map((p) => p.packageName)
  packageOptions.value.forEach((p) => { if (p.packageName && !list.includes(p.packageName)) list.push(p.packageName) })
  return list
}
async function openMatch(row) {
  await loadPackageOptions()
  matchRow.value = row
  matchPackage.value = matchOptions()[0] || ''
  matchDlg.value = true
}
async function submitMatch() {
  if (!matchPackage.value) return ElMessage.warning('请选择要配对的套餐')
  await v2Try(v2Api.rosterMatch({ contractId: current.value.id, rowId: matchRow.value.id, packageName: matchPackage.value, userName: '管理员' }), null)
  const r = rosters.value.find((x) => x.id === matchRow.value.id)
  if (r) {
    r.packageName = matchPackage.value; r.matchStatus = 2; r.matchStatusName = '手工配对'
    r.matchedPackageId = matchPackage.value; r.matchUserName = '管理员'; r.matchTime = new Date().toLocaleString()
  }
  matchDlg.value = false
  logAction(PAGE, 'roster.match', `手工配对 ${matchRow.value.name} -> ${matchPackage.value}（记录配对人与时间）`)
  ElMessage.success('手工配对成功，已记录配对人与时间')
}

onMounted(async () => {
  examTypes.value = await v2Try(v2Api.examTypes(), [])
  logAction(PAGE, 'page.open', '打开团体合同页')
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.card-title { font-weight:600; margin:14px 0 10px; display:flex; align-items:center; gap:12px; }
.inline-actions { display:inline-flex; align-items:center; gap:4px; }
</style>
