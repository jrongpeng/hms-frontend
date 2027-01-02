<template>
  <div class="page">
<div class="page-card">
      <div class="card-title">
        单位套餐列表
        <el-button type="primary" :icon="Plus" @click="openNew">新建单位套餐</el-button>
      </div>
      <el-form :inline="true" class="filter-form keep-form">
        <el-form-item label="受检单位">
          <el-select v-model="orgId" clearable filterable remote reserve-keyword
            :remote-method="loadOrgs" :loading="orgLoading" placeholder="输入单位名称检索" style="width:260px" @change="reload">
            <el-option v-for="o in orgs" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button :icon="Refresh" @click="reload">刷新</el-button>
      <el-button :icon="Download" @click="exportMain">导出</el-button></el-form-item>
      </el-form>
      <el-table class="exp-main" :data="list" border size="small" v-loading="loading" row-key="orgComboId">
        <el-table-column prop="orgName" label="单位" min-width="180" show-overflow-tooltip />
        <el-table-column prop="comboName" label="单位套餐名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="comboCode" label="基础套餐编码" width="140" />
        <el-table-column prop="originalPrice" label="原价" width="100" />
        <el-table-column prop="discount" label="折扣" width="90" />
        <el-table-column prop="agreementPrice" label="协议价" width="100" />
        <el-table-column prop="effectiveDate" label="生效日期" width="120" />
        <el-table-column prop="expireDate" label="失效日期" width="120" />
        <el-table-column prop="personLimit" label="人数上限" width="100" />
        <el-table-column prop="activeFlagName" label="状态" width="90">
          <template #default="s"><el-tag size="small" :type="Number(s.row.activeFlag) === 1 ? 'success' : 'info'">{{ s.row.activeFlagName }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="140">
          <template #default="s">
            <el-button link type="primary" @click="openEdit(s.row)">编辑</el-button>
            <el-button link type="danger" @click="remove(s.row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!list.length && !loading" description="暂无单位套餐" :image-size="60" />
    </div>
<el-drawer v-model="drawer" :title="master.orgComboId ? '编辑单位套餐' : '新建单位套餐'" size="860px">
      <el-form :model="master" label-width="100px" class="drawer-form">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="受检单位" required>
              <el-select v-model="master.orgId" filterable remote reserve-keyword
                :remote-method="loadOrgs" placeholder="选择单位" style="width:100%" @change="onOrgSelect">
                <el-option v-for="o in orgs" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="基础套餐" required>
              <el-select v-model="master.comboCode" filterable remote reserve-keyword
                :remote-method="loadBaseOptions" placeholder="选择基础套餐带入明细" style="width:100%" @change="onBaseChange">
                <el-option v-for="o in baseOptions" :key="o.value" :label="`${o.label}（¥${money(o.price)}）`" :value="o.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12"><el-form-item label="套餐名称"><el-input v-model="master.comboName" placeholder="单位套餐名称" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="原价"><el-input-number v-model="master.originalPrice" :min="0" :precision="2" style="width:100%" @change="calcAgreement" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="折扣"><el-input-number v-model="master.discount" :min="0.01" :max="1" :step="0.05" :precision="2" style="width:100%" @change="calcAgreement" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="协议价"><el-input-number v-model="master.agreementPrice" :min="0" :precision="2" style="width:100%" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="生效日期"><el-date-picker v-model="master.effectiveDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="失效日期"><el-date-picker v-model="master.expireDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="人数上限"><el-input-number v-model="master.personLimit" :min="0" style="width:100%" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="状态"><el-select v-model="master.activeFlag" style="width:100%"><el-option label="启用" :value="1" /><el-option label="停用" :value="0" /></el-select></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="备注"><el-input v-model="master.memo" type="textarea" :rows="2" /></el-form-item></el-col>
        </el-row>
      </el-form>
<div class="card-title mt8">
        套餐明细（组合项目）
        <el-button type="primary" plain :icon="Plus" size="small" @click="openComboPicker">组合项目</el-button>
        <el-button :icon="Refresh" link type="primary" :disabled="!master.comboCode" @click="loadBaseItems">重新带入基础套餐明细</el-button>
        <el-tag size="small">{{ items.length }} 项</el-tag>
      </div>
      <el-table :data="items" border size="small" max-height="380">
        <el-table-column prop="refCode" label="组合编码" width="140" />
        <el-table-column prop="refName" label="组合项目名称" min-width="200" show-overflow-tooltip />
        <el-table-column prop="deptName" label="科室" width="120" show-overflow-tooltip />
        <el-table-column label="单价" width="130">
          <template #default="s"><el-input-number v-model="s.row.price" :min="0" :precision="2" size="small" controls-position="right" style="width:110px" /></template>
        </el-table-column>
        <el-table-column label="明细折扣" width="120">
          <template #default="s"><el-input-number v-model="s.row.discount" :min="0.01" :max="1" :step="0.05" :precision="2" size="small" controls-position="right" style="width:100px" /></template>
        </el-table-column>
        <el-table-column label="必检" width="80">
          <template #default="s"><el-checkbox v-model="s.row.requiredFlag" :true-value="1" :false-value="0" /></template>
        </el-table-column>
        <el-table-column label="操作" width="80">
          <template #default="s"><el-button link type="danger" @click="items.splice(s.$index, 1)">移除</el-button></template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!items.length" description="选择基础套餐带入，或点击「组合项目」手动添加" :image-size="55" />
      <template #footer>
        <el-button @click="drawer = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存单位套餐</el-button>
      </template>
    </el-drawer>
<!-- 组合项目弹窗：只从组合项目库挑（统一采用现场登记的 ComboPicker 面板） -->
    <ComboPicker :visible="comboPickerVisible" title="选择组合项目"
      :dept-tree="[]" :already-codes="alreadyComboCodes" :dup-extra="dupExtra"
      :load-combos="loadCombosForPicker" :load-depts="loadDeptsForPicker"
      @confirm="addCombosToItems" @cancel="comboPickerVisible = false" @closed="comboClosed" />
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '机构组合设置_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Plus, Refresh, Search, Download } from '@element-plus/icons-vue'
import { medApi, medTry, logAction, money } from '@/utils/medicare'
import { regApi } from '@/utils/reg'
import ComboPicker from '@/components/reg/ComboPicker.vue'
import { sortCombos } from '@/utils/sortText'

const orgId = ref('')
const orgs = ref([])
const orgLoading = ref(false)
const list = ref([])
const loading = ref(false)
const drawer = ref(false)
const saving = ref(false)
const baseOptions = ref([])
const items = ref([])
const comboPickerVisible = ref(false)
const alreadyComboCodes = computed(() => items.value.map((it) => String(it.refCode || it.refId)))
/** 已加入的组合：一起参与「按体检项目编号」查重 */
const dupExtra = computed(() => items.value.map((it) => ({
  comboCode: String(it.refCode || it.refId),
  comboName: it.refName || String(it.refCode || it.refId)
})))
const loadCombosForPicker = (params) => regApi.combos(params)
const loadDeptsForPicker = () => regApi.deptTree()
const master = reactive({
  orgComboId: '', orgId: '', orgName: '', comboId: '', comboCode: '', comboName: '',
  originalPrice: 0, discount: 1, agreementPrice: 0, effectiveDate: '', expireDate: '',
  personLimit: null, activeFlag: 1, memo: ''
})

async function loadOrgs(keyword = '') {
  orgLoading.value = true
  try {
    const data = await medTry(medApi.orgOptions(keyword), [])
    orgs.value = data.map((o) => ({ ...o, label: o.label || o.name, value: o.value || o.organizationArchivesId }))
  } finally { orgLoading.value = false }
}
async function loadBaseOptions(keyword = '') {
  const data = await medTry(medApi.baseComboOptions(keyword), [])
  baseOptions.value = data.map((o) => ({ ...o, value: o.value || o.packageCode, label: o.label || o.packageName }))
}
async function reload() {
  loading.value = true
  try {
    const data = await medTry(medApi.orgComboPage({ orgId: orgId.value, current: 1, size: 200 }), { records: [] })
    list.value = data.records || []
  } finally { loading.value = false }
}
function resetMaster() {
  Object.assign(master, {
    orgComboId: '', orgId: orgId.value, orgName: (orgs.value.find((o) => String(o.value) === String(orgId.value)) || {}).label || '',
    comboId: '', comboCode: '', comboName: '', originalPrice: 0, discount: 1, agreementPrice: 0,
    effectiveDate: '', expireDate: '', personLimit: null, activeFlag: 1, memo: ''
  })
  items.value = []
}
function openNew() { resetMaster(); drawer.value = true; loadBaseOptions() }
function onOrgSelect(id) { master.orgName = (orgs.value.find((o) => String(o.value) === String(id)) || {}).label || '' }
async function onBaseChange(code) {
  const opt = baseOptions.value.find((o) => String(o.value) === String(code)) || {}
  master.comboId = code
  master.comboCode = code
  master.comboName = opt.label || ''
  master.originalPrice = Number(opt.price || 0)
  calcAgreement()
  await loadBaseItems(code)
}
function calcAgreement() {
  const d = Number(master.discount || 1)
  master.agreementPrice = Number((Number(master.originalPrice || 0) * d).toFixed(2))
}
async function loadBaseItems(code = master.comboCode) {
  if (!code) return
  const data = await medTry(medApi.orgComboBaseItems(code), [])
  // 套餐明细只保留组合项目（itemType=1），体检项目明细不作为套餐明细展示
  items.value = sortCombos((Array.isArray(data) ? data : [])
    .filter((r) => Number(r.itemType) === 1)
    .map((r) => ({
      itemType: 1, refId: r.refId || r.refCode, refCode: r.refCode,
      refName: r.refName, deptName: r.deptName || '', price: Number(r.price || 0), discount: Number(r.discount || 1),
      requiredFlag: Number(r.requiredFlag == null ? 1 : r.requiredFlag)
    })))
}

function openComboPicker() { comboPickerVisible.value = true }
function comboClosed() { comboPickerVisible.value = false }
function addCombosToItems(picked) {
  comboPickerVisible.value = false
  if (!picked || !picked.length) return
  const exists = new Set(items.value.map((it) => String(it.refCode)))
  let added = 0
  for (const c of picked) {
    if (exists.has(String(c.comboCode))) continue
    items.value.push({
      itemType: 1, refId: c.comboCode, refCode: c.comboCode, refName: c.comboName,
      deptName: c.deptName || '', price: Number(c.price || 0), discount: Number(master.discount || 1), requiredFlag: 1
    })
    exists.add(String(c.comboCode))
    added++
  }
  if (added) items.value = sortCombos(items.value)
  if (added) ElMessage.success(`已加入 ${added} 个组合项目`)
}
async function openEdit(row) {
  resetMaster()
  Object.assign(master, {
    orgComboId: row.orgComboId, orgId: row.orgId, orgName: row.orgName || '',
    comboId: row.comboId || row.comboCode, comboCode: row.comboCode, comboName: row.comboName || '',
    originalPrice: Number(row.originalPrice || 0), discount: Number(row.discount || 1),
    agreementPrice: Number(row.agreementPrice || 0), effectiveDate: row.effectiveDate || '',
    expireDate: row.expireDate || '', personLimit: row.personLimit == null ? null : Number(row.personLimit),
    activeFlag: Number(row.activeFlag), memo: row.memo || ''
  })
  await loadBaseOptions()
  if (row.comboCode && !baseOptions.value.some((o) => String(o.value) === String(row.comboCode))) {
    baseOptions.value.push({ value: row.comboCode, label: row.comboName || row.comboCode, price: row.originalPrice })
  }
  const detail = await medTry(medApi.orgComboDetail(row.orgComboId), { items: [] })
  items.value = sortCombos((detail.items || []).filter((r) => Number(r.itemType) === 1).map((r) => ({
    itemType: 1, refId: r.refId || r.refCode, refCode: r.refCode, refName: r.refName,
    deptName: r.deptName || '', price: Number(r.price || 0), discount: Number(r.discount || 1),
    requiredFlag: Number(r.requiredFlag == null ? 1 : r.requiredFlag)
  })))
  drawer.value = true
}
async function save() {
  if (!master.orgId) return ElMessage.warning('请选择受检单位')
  if (!master.comboCode) return ElMessage.warning('请选择基础套餐')
  if (!items.value.length) return ElMessage.warning('套餐明细不能为空')
  saving.value = true
  try {
    const res = await medApi.orgComboSave({ master: { ...master }, items: items.value })
    ElMessage.success(master.orgComboId ? '单位套餐已更新' : '单位套餐已创建')
    logAction('medicare-org-combo', 'orgCombo.save', `${master.orgName} ${master.comboName}`)
    drawer.value = false
    reload()
    return res
  } catch (e) { ElMessage.error(e.message || '保存失败') } finally { saving.value = false }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确认删除单位套餐「${row.comboName}」？已被分配的套餐不可删除。`, '提示', { type: 'warning' })
    await medApi.orgComboDelete(row.orgComboId)
    ElMessage.success('删除成功')
    logAction('medicare-org-combo', 'orgCombo.delete', `删除 ${row.comboName}`)
    reload()
  } catch (e) { if (e !== 'cancel' && e?.message) ElMessage.error(e.message) }
}
onMounted(() => { loadOrgs(); loadBaseOptions(); reload() })
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.filter-form { padding:8px 0; }
.drawer-form { padding-right:12px; }
.mt8 { margin-top:8px; }
.picker-filter { display:flex; align-items:center; gap:10px; margin-bottom:12px; }
.picker-tip { font-size:12px; color:#6b7280; margin-left:auto; }
.num { font-family:Consolas,monospace; }
</style>
