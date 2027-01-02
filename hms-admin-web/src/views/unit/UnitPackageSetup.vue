<template>
  <div class="page">
<div class="page-card">
      <div class="card-title">
        单位套餐
        <el-button link type="primary" size="small" @click="$router.push('/unit-register-1')">返回单位登记</el-button>
        <el-input v-model="keyword" class="top-search" clearable placeholder="套餐名称 / 编号检索" style="width:200px;margin-left:8px"
          @keyup.enter="reload" @clear="reload" />
        <el-select v-model="orgFilter" class="top-search" clearable filterable remote reserve-keyword :remote-method="loadOrgs"
          :loading="orgLoading" placeholder="按单位筛选" style="width:200px;margin-left:8px" @change="onFilterOrgChange">
          <el-option v-for="o in orgOptions" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
        <el-select v-model="contractFilter" class="top-search" clearable filterable placeholder="按合同筛选"
          :disabled="!orgFilter" style="width:200px;margin-left:8px" @change="reload">
          <el-option v-for="c in contractOptions" :key="c.value" :label="c.label" :value="c.value" />
        </el-select>
        <el-button type="primary" :icon="Plus" style="margin-left:8px" @click="openCreate">新增套餐</el-button>
        <el-button :icon="Download" style="margin-left:8px" @click="exportMain">导出</el-button>
      </div>
<el-table class="exp-main mt12" :data="rows" border size="small" v-loading="loading" row-key="orgComboId"
        :expand-row-keys="expandedKeys" @expand-change="onExpandChange">
        <el-table-column type="expand">
          <template #default="{ row }">
            <div class="detail-wrap">
              <div class="card-title">
                组合项目明细 · {{ row.comboName || row.unitPackageCode }}
                <el-tag size="small" type="info">{{ detailOf(row.orgComboId).length }} 项</el-tag>
                <el-button size="small" type="primary" plain :icon="Plus" @click="openComboPicker(row)">新增组合项目</el-button>
              </div>
              <el-table :data="detailOf(row.orgComboId)" border size="small" v-loading="detailLoadingOf(row.orgComboId)">
                <el-table-column type="index" label="#" width="46" align="center" />
                <el-table-column prop="refName" label="组合项目名称" min-width="220" show-overflow-tooltip />
                <el-table-column label="原价" width="120" align="right">
                  <template #default="s"><span class="num">{{ money(s.row.price) }}</span></template>
                </el-table-column>
                <el-table-column label="折扣价" width="120" align="right">
                  <template #default="s"><span class="price">{{ money(discountPrice(s.row)) }}</span></template>
                </el-table-column>
                <el-table-column label="折扣率" width="120" align="right">
                  <template #default="s"><span class="num">{{ Number(s.row.discount ?? 1).toFixed(2) }}</span></template>
                </el-table-column>
                <el-table-column label="操作" width="140" align="center">
                  <template #default="s">
                    <el-button link type="primary" size="small" @click="openDetailEdit(row, s.row)">修改</el-button>
                    <el-button link type="danger" size="small" @click="removeDetail(row, s.row)">删除</el-button>
                  </template>
                </el-table-column>
                <template #empty><div class="empty-tip">暂无明细，点击「新增组合项目」添加</div></template>
              </el-table>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="unitPackageCode" label="套餐编号" width="130" show-overflow-tooltip />
        <el-table-column prop="comboName" label="套餐名称" min-width="180" show-overflow-tooltip />
        <el-table-column label="所属合同" min-width="190" show-overflow-tooltip>
          <template #default="s">
            <span v-if="s.row.contractNo || s.row.contractName">
              <span class="code-text">{{ s.row.contractNo || '-' }}</span>
              <span class="text-muted"> · {{ s.row.contractName || '' }}</span>
            </span>
            <el-tag v-else size="small" type="warning">未挂合同</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="原价" width="110" align="right">
          <template #default="s"><span class="price">{{ money(s.row.originalPrice) }}</span></template>
        </el-table-column>
        <el-table-column prop="memo" label="备用" min-width="140" show-overflow-tooltip>
          <template #default="s"><span class="text-muted">{{ s.row.memo || '-' }}</span></template>
        </el-table-column>
        <el-table-column label="启用状态" width="100" align="center">
          <template #default="s"><el-tag size="small" :type="Number(s.row.activeFlag) === 1 ? 'success' : 'info'">{{ Number(s.row.activeFlag) === 1 ? '启用' : '停用' }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="170" fixed="right" align="center">
          <template #default="s">
            <el-button link type="primary" size="small" @click.stop="openEdit(s.row)">修改</el-button>
            <el-button link type="danger" size="small" @click.stop="remove(s.row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty><div class="empty-tip">暂无单位套餐，点击「新增套餐」开始配置</div></template>
      </el-table>
    </div>
<!-- 套餐主表新增/修改 -->
    <el-dialog v-model="dlg" :title="editing ? '修改单位套餐' : '新增单位套餐'" width="560px" :close-on-click-modal="false">
      <el-form :model="form" label-width="100px" size="small">
        <el-form-item label="套餐编号">
          <el-input v-model="form.unitPackageCode" readonly class="code-input">
            <template #append><el-button :disabled="editing" @click="nextCode">重新生成</el-button></template>
          </el-input>
        </el-form-item>
        <el-form-item label="受检单位" required>
          <el-select v-model="form.orgId" filterable remote reserve-keyword :remote-method="loadOrgs"
            :loading="orgLoading" placeholder="选择单位" style="width:100%" @change="onOrgChange">
            <el-option v-for="o in orgOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属合同" required>
          <div class="contract-row">
            <el-select v-model="form.contractId" filterable clearable placeholder="先选单位，再选合同"
              :disabled="!form.orgId" :loading="contractLoading" style="flex:1" @change="onContractChange">
              <el-option v-for="c in contractOptions" :key="c.value" :label="c.label" :value="c.value" />
            </el-select>
            <el-button v-if="form.orgId && !contractLoading && !contractOptions.length" type="primary" plain
              :loading="contractCreating" @click="createYearContract">新建年度合同</el-button>
          </div>
          <div v-if="form.orgId && !contractLoading && !contractOptions.length" class="form-tip">
            该单位还没有合同，点「新建年度合同」按 HT 规则自动建一份（如 HT260001），套餐即可挂到该合同下。
          </div>
        </el-form-item>
        <el-form-item label="套餐名称" required><el-input v-model="form.comboName" maxlength="100" /></el-form-item>
        <el-form-item label="原价"><el-input-number v-model="form.originalPrice" :min="0" :precision="2" style="width:100%" /></el-form-item>
        <el-form-item label="备用"><el-input v-model="form.memo" maxlength="200" placeholder="备用信息（备注）" /></el-form-item>
        <el-form-item label="启用状态">
          <el-select v-model="form.activeFlag" style="width:100%"><el-option label="启用" :value="1" /><el-option label="停用" :value="0" /></el-select>
        </el-form-item>
        <el-form-item label="生效日期"><el-date-picker v-model="form.effectiveDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
        <el-form-item label="失效日期"><el-date-picker v-model="form.expireDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
        <el-form-item label="人数上限"><el-input-number v-model="form.personLimit" :min="0" style="width:140px" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
<!-- 明细修改 -->
    <el-dialog v-model="detailDlg" title="修改组合项目明细" width="480px" append-to-body :close-on-click-modal="false">
      <el-form :model="detailForm" label-width="100px" size="small">
        <el-form-item label="组合项目"><el-input v-model="detailForm.refName" readonly /></el-form-item>
        <el-form-item label="原价"><el-input-number v-model="detailForm.price" :min="0" :precision="2" style="width:100%" /></el-form-item>
        <el-form-item label="折扣率"><el-input-number v-model="detailForm.discount" :min="0.01" :max="1" :step="0.05" :precision="2" style="width:100%" /></el-form-item>
        <el-form-item label="折扣价"><span class="price">{{ money(discountPrice(detailForm)) }}</span></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="detailDlg = false">取消</el-button>
        <el-button type="primary" :loading="detailSaving" @click="submitDetail">保存</el-button>
      </template>
    </el-dialog>
<!-- 新增组合项目：只从组合项目库挑（统一采用现场登记的 ComboPicker 面板） -->
    <ComboPicker :visible="comboPickerVisible" title="新增组合项目"
      :dept-tree="[]" :already-codes="[...detailCodes]" :dup-extra="dupExtra"
      :load-combos="loadCombosForPicker" :load-depts="loadDeptsForPicker"
      @confirm="confirmComboPick" @cancel="comboPickerVisible = false" @closed="comboClosed" />
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '单位套餐_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Plus, Download } from '@element-plus/icons-vue'
import { medApi, medTry, logAction, money } from '@/utils/medicare'
import { regApi } from '@/utils/reg'
import ComboPicker from '@/components/reg/ComboPicker.vue'
import { sortCombos } from '@/utils/sortText'

const route = useRoute()
const rows = ref([])
const loading = ref(false)
const expandedKeys = ref([])
const detailsMap = reactive({})
const detailLoadingMap = reactive({})
const keyword = ref('')
const orgFilter = ref(String(route.query.unitId || ''))
const contractFilter = ref(String(route.query.contractId || ''))
const orgOptions = ref([])
const orgLoading = ref(false)
const contractOptions = ref([])
const contractLoading = ref(false)
const contractCreating = ref(false)

const dlg = ref(false)
const editing = ref(false)
const saving = ref(false)
const form = ref(blankForm())
function blankForm() {
  return {
    orgComboId: '', orgId: '', orgName: '', contractId: '', contractNo: '', contractName: '',
    comboId: '', comboCode: '', comboName: '',
    unitPackageCode: '', packageType: 'unit', originalPrice: 0, agreementPrice: 0, discount: 1,
    memo: '', activeFlag: 1, effectiveDate: '', expireDate: '', personLimit: null
  }
}

const detailDlg = ref(false)
const detailSaving = ref(false)
const detailForm = ref({})
let detailOwner = null

// 组合项目选择弹窗（统一「浏览全部项目」）
const comboPickerVisible = ref(false)
const comboSaving = ref(false)
let comboOwner = null
const detailCodes = computed(() => new Set((comboOwner ? detailOf(comboOwner.orgComboId) : []).map((d) => String(d.refCode || d.refId))))
/** 页面里已存在的组合：一起参与「按体检项目编号」查重 */
const dupExtra = computed(() => (comboOwner ? detailOf(comboOwner.orgComboId) : [])
  .map((d) => ({ comboCode: String(d.refCode || d.refId), comboName: d.refName || String(d.refCode || d.refId) })))
const loadCombosForPicker = (params) => regApi.combos(params)
const loadDeptsForPicker = () => regApi.deptTree()

function detailOf(id) { return detailsMap[id] || [] }
function detailLoadingOf(id) { return !!detailLoadingMap[id] }
function discountPrice(item) {
  return Number((Number(item?.price || 0) * Number(item?.discount ?? 1)).toFixed(2))
}

async function loadOrgs(k) {
  orgLoading.value = true
  try {
    const data = await medTry(medApi.orgOptions(k), [])
    orgOptions.value = (Array.isArray(data) ? data : []).map((o) => ({ ...o, label: o.label || o.name, value: o.value || o.organizationArchivesId }))
  } finally { orgLoading.value = false }
}
function onOrgChange(v) {
  form.value.orgName = orgOptions.value.find((o) => String(o.value) === String(v))?.label || form.value.orgName
  form.value.contractId = ''
  form.value.contractNo = ''
  form.value.contractName = ''
  loadContracts(v)
}
function onContractChange(v) {
  const c = contractOptions.value.find((x) => String(x.value) === String(v))
  form.value.contractNo = c?.contractNo || ''
  form.value.contractName = c?.contractName || ''
}
async function onFilterOrgChange() {
  contractFilter.value = ''
  await loadContracts(orgFilter.value)
  await reload()
}

/** 单位合同下拉：合同编号 + 合同名称，供单位套餐归属。 */
/** 单位暂无合同时，按 HT 规则一键新建当年年度合同，套餐直接挂上去。 */
async function createYearContract() {
  if (!form.value.orgId) return ElMessage.warning('请先选择受检单位')
  contractCreating.value = true
  try {
    const year = new Date().getFullYear()
    const res = await medApi.unitContractSave({
      unitId: form.value.orgId,
      unitName: form.value.orgName,
      contractName: `${form.value.orgName}${year}年度体检`,
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`
    })
    ElMessage.success(`已新建合同 ${res?.contractNo || ''}`)
    await loadContracts(form.value.orgId)
    if (res?.contractId) {
      form.value.contractId = String(res.contractId)
      onContractChange(form.value.contractId)
      if (!contractOptions.value.some((c) => String(c.value) === String(res.contractId))) {
        contractOptions.value.push({
          value: String(res.contractId), contractNo: res.contractNo || '',
          contractName: `${form.value.orgName}${year}年度体检`,
          label: `${res.contractNo || '无编号'} · ${form.value.orgName}${year}年度体检`
        })
      }
    }
  } catch (e) { ElMessage.error(e?.message || '新建合同失败') }
  finally { contractCreating.value = false }
}

async function loadContracts(orgId) {
  if (!orgId) { contractOptions.value = []; return }
  contractLoading.value = true
  try {
    const list = await medTry(medApi.unitContracts(orgId), [])
    contractOptions.value = (Array.isArray(list) ? list : [])
      .filter((c) => c && String(c.contractId || c.id || '') !== '0')
      .map((c) => {
        const value = String(c.contractId || c.id || '')
        const no = c.contractNo || ''
        const name = c.contractName || ''
        return { value, contractNo: no, contractName: name, label: `${no || '无编号'} · ${name || '未命名合同'}` }
      })
  } finally { contractLoading.value = false }
}

async function reload(expandId) {
  loading.value = true
  try {
    const data = await medTry(medApi.orgComboPage({ orgId: orgFilter.value, contractId: contractFilter.value, current: 1, size: 200 }), { records: [] })
    let list = data.records || []
    if (keyword.value.trim()) {
      const kw = keyword.value.trim().toLowerCase()
      list = list.filter((r) => String(r.comboName || '').toLowerCase().includes(kw) || String(r.unitPackageCode || '').toLowerCase().includes(kw))
    }
    rows.value = list
    if (expandId) expandedKeys.value = [String(expandId)]
  } finally { loading.value = false }
}
async function loadDetails(id) {
  if (!id) return
  detailLoadingMap[id] = true
  try {
    const d = await medTry(medApi.orgComboDetail(id), { items: [] })
    detailsMap[id] = sortCombos((d.items || []).map((r) => ({
      orgComboItemId: r.orgComboItemId, itemType: Number(r.itemType || 1), refId: r.refId || r.refCode,
      refCode: r.refCode, refName: r.refName, deptName: r.deptName || '', price: Number(r.price || 0), discount: Number(r.discount ?? 1),
      requiredFlag: Number(r.requiredFlag == null ? 1 : r.requiredFlag), sort: r.sort || 0
    })))
  } finally { detailLoadingMap[id] = false }
}
function onExpandChange(row, expandedRows) {
  const expanded = Array.isArray(expandedRows) && expandedRows.some((r) => String(r.orgComboId) === String(row.orgComboId))
  if (expanded) loadDetails(row.orgComboId)
}

async function nextCode() {
  const r = await medTry(medApi.nextUnitPackageCode(), {})
  form.value.unitPackageCode = r?.packageCode || ''
}
async function openCreate() {
  editing.value = false
  form.value = blankForm()
  if (orgFilter.value) {
    form.value.orgId = orgFilter.value
    form.value.orgName = orgOptions.value.find((o) => String(o.value) === String(orgFilter.value))?.label || ''
    await loadContracts(orgFilter.value)
    if (contractFilter.value) {
      form.value.contractId = contractFilter.value
      onContractChange(contractFilter.value)
    }
  }
  await nextCode()
  dlg.value = true
}
async function openEdit(row) {
  editing.value = true
  form.value = {
    orgComboId: row.orgComboId, orgId: row.orgId, orgName: row.orgName || '',
    contractId: row.contractId == null ? '' : String(row.contractId),
    contractNo: row.contractNo || '', contractName: row.contractName || '',
    comboId: row.comboId || row.unitPackageCode, comboCode: row.comboCode || '', comboName: row.comboName || '',
    unitPackageCode: row.unitPackageCode || '', packageType: row.packageType || 'unit',
    originalPrice: Number(row.originalPrice || 0), agreementPrice: Number(row.agreementPrice || 0),
    discount: Number(row.discount || 1), memo: row.memo || '', activeFlag: Number(row.activeFlag),
    effectiveDate: row.effectiveDate || '', expireDate: row.expireDate || '',
    personLimit: row.personLimit == null ? null : Number(row.personLimit)
  }
  dlg.value = true
  if (form.value.orgId) await loadContracts(form.value.orgId)
}
async function submit() {
  if (!form.value.orgId) return ElMessage.warning('请选择受检单位')
  if (!form.value.contractId) return ElMessage.warning('请选择所属合同：单位套餐必须挂在合同下')
  if (!form.value.comboName.trim()) return ElMessage.warning('请填写套餐名称')
  if (!/^DT\d{6}$/.test(form.value.unitPackageCode)) return ElMessage.warning('套餐编号应自动生成（DT+6位数字）')
  saving.value = true
  try {
    const res = await medApi.orgComboSave({ master: { ...form.value }, items: editing.value ? (detailsMap[form.value.orgComboId] || []) : [] })
    ElMessage.success(editing.value ? '单位套餐已修改' : '单位套餐已新增')
    dlg.value = false
    const newId = res?.orgComboId || form.value.orgComboId
    logAction('unit-package', editing.value ? 'package.update' : 'package.create', `${form.value.orgName} ${form.value.unitPackageCode}`)
    await reload(newId)
    if (newId) await loadDetails(newId)
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { saving.value = false }
}
async function remove(row) {
  await ElMessageBox.confirm(`确认删除单位套餐「${row.comboName}」？已被分配的套餐不可删除。`, '删除确认', { type: 'warning' }).catch(() => {})
  try {
    await medApi.orgComboDelete(row.orgComboId)
    ElMessage.success('已删除')
    delete detailsMap[row.orgComboId]
    expandedKeys.value = expandedKeys.value.filter((k) => String(k) !== String(row.orgComboId))
    await reload()
  } catch (e) { ElMessage.error(e?.message || '删除失败') }
}

function openDetailEdit(row, detail) { detailOwner = row; detailForm.value = { ...detail }; detailDlg.value = true }
async function submitDetail() {
  if (!detailOwner) return
  detailSaving.value = true
  try {
    const items = detailOf(detailOwner.orgComboId).map((it) =>
      String(it.orgComboItemId) === String(detailForm.value.orgComboItemId) ? { ...detailForm.value } : { ...it })
    await saveItems(detailOwner, items)
    ElMessage.success('明细已修改')
    detailDlg.value = false
    await loadDetails(detailOwner.orgComboId)
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { detailSaving.value = false }
}
async function removeDetail(row, detail) {
  await ElMessageBox.confirm(`确认删除明细「${detail.refName}」？`, '删除确认', { type: 'warning' }).catch(() => {})
  try {
    const items = detailOf(row.orgComboId).filter((it) => String(it.orgComboItemId) !== String(detail.orgComboItemId))
    await saveItems(row, items)
    ElMessage.success('已删除')
    await loadDetails(row.orgComboId)
  } catch (e) { ElMessage.error(e?.message || '删除失败') }
}
async function saveItems(row, items) {
  const master = {
    orgComboId: row.orgComboId, orgId: row.orgId, orgName: row.orgName || '',
    contractId: row.contractId == null ? '' : String(row.contractId),
    contractNo: row.contractNo || '', contractName: row.contractName || '',
    comboId: row.comboId || row.unitPackageCode, comboCode: row.comboCode || '', comboName: row.comboName || '',
    unitPackageCode: row.unitPackageCode || '', packageType: row.packageType || 'unit',
    originalPrice: Number(row.originalPrice || 0), agreementPrice: Number(row.agreementPrice || 0),
    discount: Number(row.discount || 1), memo: row.memo || '', activeFlag: Number(row.activeFlag),
    effectiveDate: row.effectiveDate || '', expireDate: row.expireDate || '',
    personLimit: row.personLimit == null ? null : Number(row.personLimit)
  }
  await medApi.orgComboSave({ master, items })
}

function openComboPicker(row) { comboOwner = row; comboPickerVisible.value = true }
function comboClosed() { comboPickerVisible.value = false }
async function confirmComboPick(picked) {
  comboPickerVisible.value = false
  if (!comboOwner || !picked || !picked.length) return
  comboSaving.value = true
  try {
    const existing = detailOf(comboOwner.orgComboId)
    const items = existing.map((it) => ({ ...it }))
    const exists = new Set(items.map((it) => String(it.refCode || it.refId)))
    let added = 0
    for (const c of picked) {
      const code = String(c.comboCode || '')
      if (!code || exists.has(code)) continue
      items.push({
        itemType: 1, refId: c.comboCode, refCode: c.comboCode, refName: c.comboName,
        price: Number(c.price || 0), discount: Number(comboOwner.discount || 1), requiredFlag: 1,
        sort: items.length
      })
      exists.add(code)
      added++
    }
    if (!added) { ElMessage.warning('所选组合项目均已存在'); return }
    await saveItems(comboOwner, items)
    ElMessage.success(`已加入 ${added} 个组合项目`)
    await loadDetails(comboOwner.orgComboId)
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { comboSaving.value = false }
}

onMounted(async () => {
  await Promise.all([loadOrgs(''), reload()])
  if (orgFilter.value && !orgOptions.value.some((o) => String(o.value) === String(orgFilter.value))) {
    orgOptions.value.push({ value: orgFilter.value, label: String(route.query.unitName || orgFilter.value) })
  }
  if (orgFilter.value) await loadContracts(orgFilter.value)
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.mt12 { margin-top: 12px; }
.card-title { display: flex; align-items: center; gap: 10px; font-weight: 600; flex-wrap: wrap; }
.detail-wrap { padding: 4px 12px 12px 48px; }
.code-input :deep(.el-input__inner) { font-family: Consolas, monospace; font-weight: 600; color: #1668dc; }
.price { color: #2563b8; font-variant-numeric: tabular-nums; }
.num { font-family: Consolas, monospace; }
.text-muted { color: #9ca3af; }
.code-text { font-family: Consolas, monospace; color: #1668dc; }
.contract-row { display: flex; align-items: center; gap: 8px; width: 100%; }
.form-tip { font-size: 12px; color: #9ca3af; line-height: 1.5; margin-top: 4px; }
.empty-tip { color: #9ca3af; font-size: 12px; padding: 12px 0; text-align: center; }
.picker-filter { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.picker-tip { font-size: 12px; color: #6b7280; margin-left: auto; }
</style>
