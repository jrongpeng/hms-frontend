<template>
  <div class="page">
<div class="page-card">
      <div class="card-title">
        单位人员导入
        <el-tag size="small" type="info">{{ currentUnit || '未选择单位' }}</el-tag>
        <el-tag v-if="contractName" size="small" type="warning">{{ contractName }}</el-tag>
        <el-button link type="primary" size="small" @click="$router.push('/unit-register-1')">返回单位登记</el-button>
      </div>
      <div class="import-bar">
        <el-select v-model="contractId" clearable filterable placeholder="选择导入到的合同" style="width:240px"
          @change="onContractChange">
          <el-option v-for="c in contractOptions" :key="c.contractId" :label="c.contractName" :value="c.contractId" />
        </el-select>
        <el-button :icon="Download" @click="downloadTemplate">下载 Excel 模板</el-button>
        <input ref="fileInput" type="file" accept=".xlsx,.xls,.csv" style="display:none" @change="onFileInputChange" />
        <el-button :icon="FolderOpened" @click="chooseFile">选择 Excel 文件</el-button>
        <el-button type="primary" :icon="Upload" :disabled="!unitId || !contractId || !validCount" @click="importExcel">
          导入 Excel{{ invalidCount ? `（跳过 ${invalidCount} 行错误）` : '' }}
        </el-button>
        <span class="file-tip text-muted" v-if="fileName">已选择 {{ fileName }}，解析 {{ rows.length }} 行（可导入 {{ validCount }} 行<template v-if="invalidCount">，身份证号错误 {{ invalidCount }} 行不导入</template>）</span>
      </div>
<el-table :data="rows" border size="small" v-if="rows.length" class="mt8" max-height="300">
        <el-table-column label="姓名" width="100"><template #default="s"><span :style="{ color: colorOfRow(s.row) }">{{ s.row.personName }}</span></template></el-table-column>
        <el-table-column label="身份证号" width="200"><template #default="s"><span class="idno">{{ s.row.idCard || '—' }}</span></template></el-table-column>
        <el-table-column label="性别" width="70"><template #default="s">{{ sexText(s.row.sex) || '—' }}</template></el-table-column>
        <el-table-column label="年龄" width="70"><template #default="s">{{ s.row.age || '—' }}</template></el-table-column>
        <el-table-column prop="phone" label="手机号" width="130" />
        <el-table-column prop="department" label="部门" width="130" show-overflow-tooltip />
        <el-table-column prop="comboName" label="套餐名称" min-width="150" show-overflow-tooltip />
        <el-table-column label="校验" width="160">
          <template #default="s">
            <el-tag v-if="s.row.valid === false" size="small" type="danger">{{ s.row.err }}</el-tag>
            <el-tag v-else-if="s.row.idCard" size="small" type="success">有效</el-tag>
            <el-tag v-else size="small" type="info">无证件号</el-tag>
          </template>
        </el-table-column>
      </el-table>
      <el-alert v-if="importResult" class="mt8" :type="importResult.fail ? 'warning' : 'success'" :closable="false"
        :title="`导入完成：成功 ${importResult.success || 0} 行，失败 ${importResult.fail || 0} 行，批次 ${importResult.batchNo || ''}`" />
<div class="card-title mt12">人员信息（单击列头筛选，展开查看套餐组合项目明细）</div>
      <ProTable ref="rosterTableRef" :columns="rosterColumns" :fetch="fetchRosters" expandable accordion
        row-key="rosterId" storage-key="hms-cols-unit-roster" :page-size="500" :page-sizes="[100,500,1000]">
        <template #expand="{ row }"><RosterCombo :row="row" /></template>
        <template #col-personName="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        <template #col-sex="{ row }">{{ sexText(row.sex) }}</template>
        <template #col-rosterStatusName="{ row }">
          <el-tag size="small" :type="row.rosterStatusName === '已作废' ? 'danger' : 'info'">{{ row.rosterStatusName || '-' }}</el-tag>
        </template>
      </ProTable>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import * as XLSX from 'xlsx'
import { Download, Upload, FolderOpened } from '@element-plus/icons-vue'
import { parseIdCard } from '@/utils/idcard'
import { medApi, medTry, logAction, sexText } from '@/utils/medicare'
import { v2Api, v2Try } from '@/utils/v2'
import ProTable from '@/components/ProTable.vue'
import RosterCombo from './RosterCombo.vue'
import { colorOfRow } from '@/utils/personStatus'

const route = useRoute()
const router = useRouter()
const fileInput = ref(null)
const rosterTableRef = ref()
const unitId = ref(String(route.query.unitId || ''))
const currentUnit = ref(String(route.query.unitName || ''))
const contractId = ref(String(route.query.contractId || ''))
const contractName = ref(String(route.query.contractName || ''))
const contractOptions = ref([])
const rows = ref([])
const fileName = ref('')
const importResult = ref(null)
const validCount = computed(() => rows.value.filter((r) => r.valid !== false).length)
const invalidCount = computed(() => rows.value.filter((r) => r.valid === false).length)

const rosterColumns = [
  { prop: 'personName', label: '姓名', width: 110 },
  { prop: 'sex', label: '性别', width: 80 },
  { prop: 'idCard', label: '身份证号', width: 190 },
  { prop: 'phone', label: '手机号', width: 130 },
  { prop: 'department', label: '部门', width: 140 },
  { prop: 'comboName', label: '套餐名称', minWidth: 170 },
  { prop: 'examNo', label: '体检号', width: 150 },
  { prop: 'rosterStatusName', label: '状态', width: 110 }
]

async function fetchRosters(params = {}) {
  if (!unitId.value) return { records: [], total: 0 }
  const query = { ...params, orgId: unitId.value, current: params.pageNum || 1, size: params.pageSize || 500 }
  if (contractId.value) query.contractId = contractId.value
  const data = await medTry(medApi.rosterPage(query), { records: [], total: 0 })
  return { records: data?.records || [], total: Number(data?.total || 0) }
}
function reload() { rosterTableRef.value?.load?.() }
function onContractChange() {
  contractName.value = contractOptions.value.find((c) => c.contractId === contractId.value)?.contractName || ''
  reload()
}
async function loadContracts() {
  if (!unitId.value) { contractOptions.value = []; return }
  const list = await medTry(medApi.unitContracts(unitId.value), [])
  contractOptions.value = (list || []).map((c) => ({
    ...c,
    contractId: String(c.contractId || c.id || '')
  })).filter((c) => c.contractId && c.contractId !== '0')
  if (contractId.value && !contractOptions.value.some((c) => c.contractId === contractId.value)) {
    contractId.value = ''
    contractName.value = ''
  }
  if (contractId.value && !contractName.value) {
    contractName.value = contractOptions.value.find((c) => c.contractId === contractId.value)?.contractName || ''
  }
}
async function downloadTemplate() {
  try {
    const tpl = await v2Try(v2Api.rosterTemplate(), {})
    const columns = tpl?.columns || ['姓名', '证件号', '手机号', '部门', '套餐名称']
    const ws = XLSX.utils.aoa_to_sheet([columns, ['张三', '330101199001011234', '13800000001', '研发部', '入职体检套餐']])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '单位人员')
    XLSX.writeFile(wb, '单位人员导入模板.xlsx')
    ElMessage.success('Excel 模板已下载')
  } catch (e) { ElMessage.error('模板下载失败') }
}
function chooseFile() { fileInput.value?.click() }
function onFileInputChange(e) {
  const file = e.target.files?.[0]
  if (!file) return
  fileName.value = file.name
  const reader = new FileReader()
  reader.onload = (ev) => {
    try {
      const wb = XLSX.read(ev.target.result, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const json = XLSX.utils.sheet_to_json(sheet, { defval: '' })
      rows.value = json.map((r) => {
        const info = parseIdCard(r['证件号'] || r.idCard || r['身份证号'] || '')
        const sexCol = String(r['性别'] || r.sex || '').trim()
        return {
          personName: String(r['姓名'] || r.name || '').trim(),
          idCard: info.id,
          sex: info.sex || (sexCol === '1' ? '男' : sexCol === '2' ? '女' : sexCol),
          age: info.age || '',
          birthday: info.birthday || String(r['出生日期'] || r.birthday || '').trim(),
          phone: String(r['手机号'] || r.phone || '').trim(),
          department: String(r['部门'] || r.department || '').trim(),
          comboName: String(r['套餐名称'] || r.comboName || '').trim(),
          valid: info.valid,
          err: info.err
        }
      }).filter((r) => r.personName)
      const bad = rows.value.filter((r) => r.valid === false).length
      ElMessage.success(`已解析 ${rows.value.length} 行${bad ? `，其中 ${bad} 行身份证号错误（不会导入）` : '，请点击「导入 Excel」'}`)
    } catch (err) { ElMessage.error('Excel 解析失败：' + (err?.message || '')) }
    e.target.value = ''
  }
  reader.readAsArrayBuffer(file)
}
async function importExcel() {
  if (!unitId.value) { ElMessage.warning('请先选择单位'); return }
  if (!contractId.value) { ElMessage.warning('请先选择要导入的合同，名单按合同隔离'); return }
  const sendRows = rows.value.filter((r) => r.valid !== false)
  if (!sendRows.length) { ElMessage.error(`没有可导入的行：${invalidCount.value} 行身份证号有问题，请先修正`); return }
  try {
    const unitName = currentUnit.value || '受检单位'
    const cName = contractName.value || contractOptions.value.find((c) => c.contractId === contractId.value)?.contractName || ''
    importResult.value = await medApi.rosterImport({
      orgId: unitId.value,
      orgName: unitName,
      contractId: contractId.value,
      contractName: cName,
      batchName: `${unitName}${cName}人员导入`,
      rows: sendRows
    })
    const okN = Number(importResult.value?.success || 0)
    const failN = Number(importResult.value?.fail || 0)
    const failRows = importResult.value?.failRows || []
    // 后端也判失败的行留在预览里，标记原因；成功的行不再重复提交
    const failKey = new Set(failRows.map((x) => `${x.idCard || ''}|${x.personName || x.name || ''}`))
    const remain = rows.value
      .filter((r) => r.valid === false || failKey.has(`${r.idCard || ''}|${r.personName}`))
      .map((r) => {
        if (r.valid === false) return r
        const hit = failRows.find((x) => `${x.idCard || ''}|${x.personName || x.name || ''}` === `${r.idCard || ''}|${r.personName}`)
        return { ...r, valid: false, err: hit?.failReason || '后端校验未通过' }
      })
    rows.value = remain
    if (remain.length) ElMessage.warning(`成功导入 ${okN} 行；${remain.length} 行未导入，留在下方列表待修正`)
    else ElMessage.success(`导入完成：成功 ${okN} 行${failN ? `，失败 ${failN} 行` : ''}`)
    logAction('unit-roster', 'roster.import', `${unitName} / ${cName} 导入 ${sendRows.length} 行`)
    reload()
  } catch (e) { ElMessage.error(e?.message || '导入失败') }
}

watch(unitId, async () => {
  await loadContracts()
  reload()
})

watch(() => [route.query.unitId, route.query.unitName, route.query.contractId, route.query.contractName], async () => {
  const qUnitId = String(route.query.unitId || '')
  const qUnitName = String(route.query.unitName || '')
  const qContractId = String(route.query.contractId || '')
  const qContractName = String(route.query.contractName || '')
  if (qUnitId && qUnitId !== unitId.value) {
    unitId.value = qUnitId
    currentUnit.value = qUnitName
  }
  if (qContractId) contractId.value = qContractId
  if (qContractName) contractName.value = qContractName
  await loadContracts()
  reload()
})

onMounted(async () => {
  if (!unitId.value) {
    ElMessage.warning('请先从单位登记的合同进入人员导入')
    router.replace('/unit-register-1')
    return
  }
  await loadContracts()
  reload()
})
</script>

<style scoped>
.idno { font-family: ui-monospace, Menlo, Consolas, monospace; letter-spacing: .2px; white-space: nowrap; }
</style>
