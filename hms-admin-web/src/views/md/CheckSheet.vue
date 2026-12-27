<template>
  <MdShell class="sheet-page" title="检查单">
    <template #tags>
      <el-tag type="info" size="small" effect="plain">主数据·检查单</el-tag>
      <el-tag type="info" size="small" effect="plain">共 {{ total }} 条</el-tag>
    </template>
    <template #sub>主表维护检查单名称、编号、试管颜色、试管价格；点行首箭头展开，在下方维护该检查单的组合项目明细</template>
    <template #actions>
      <el-button type="primary" :icon="Plus" @click="openCreate()">新增检查单</el-button>
      <el-button :icon="Refresh" @click="reload()">刷新</el-button>
    </template>

    <div class="md-card">
      <ProTable ref="tableRef" :columns="columns" :fetch="fetchRows" :expandable="true" :actions="true"
        :action-width="200" row-key="sheetId" page-code="md-check-sheet" storage-key="md-cols-check-sheet"
        :page-size="20" @expand-change="onExpandChange" @export="exportCsv">
        <template #toolbar>
          <span class="tb-tip">单击列头筛选（类型、状态等小值域列自动变下拉）；点行首箭头展开组合项目明细</span>
        </template>
        <template #expand="s">
          <div class="detail-wrap">
            <div class="card-title">
              组合项目明细 · {{ s.row.sheetName || s.row.sheetCode }}
              <el-tag size="small" type="info">{{ detailOf(s.row.sheetId).length }} 项</el-tag>
              <el-button size="small" type="primary" plain :icon="Plus" @click="openComboPicker(s.row)">新增明细</el-button>
            </div>
            <el-table :data="detailOf(s.row.sheetId)" border size="small" v-loading="detailLoadingOf(s.row.sheetId)">
              <el-table-column type="index" label="#" width="46" align="center" />
              <el-table-column prop="comboCode" label="组合项目编码" width="140" show-overflow-tooltip />
              <el-table-column prop="comboName" label="组合项目名称" min-width="220" show-overflow-tooltip />
              <el-table-column prop="pinyinCode" label="拼音简码" width="150" show-overflow-tooltip />
              <el-table-column prop="sortNo" label="排序" width="80" align="center" />
              <el-table-column label="操作" width="140" align="center">
                <template #default="d">
                  <el-button link type="primary" size="small" @click="openDetailEdit(s.row, d.row)">修改</el-button>
                  <el-button link type="danger" size="small" @click="removeDetail(s.row, d.row)">删除</el-button>
                </template>
              </el-table-column>
              <template #empty><div class="empty-tip">暂无明细，点击「新增明细」添加组合项目</div></template>
            </el-table>
          </div>
        </template>
        <template #col-sheetType="{ row }">
          <el-tag size="small" :type="row.sheetType === '条码检查单' ? 'primary' : 'info'" effect="plain">{{ row.sheetType }}</el-tag>
        </template>
        <template #col-tubeColorText="{ row }">
          <span v-if="row.tubeColor" class="tube-color"><i :style="{ background: colorOf(row.tubeColor) }" />{{ row.tubeColor }}</span>
          <span v-else class="text-muted">-</span>
        </template>
        <template #col-tubePriceText="{ row }"><span class="price">¥{{ Number(row.tubePrice || 0).toFixed(2) }}</span></template>
        <template #col-statusText="{ row }">
          <el-tag size="small" :type="Number(row.statusFlag) === 1 ? 'success' : 'info'">{{ row.statusText }}</el-tag>
        </template>
        <template #actions="{ row }">
          <el-button link type="primary" size="small" @click="openEdit(row)">修改</el-button>
          <el-button link type="primary" size="small" @click="openCreate(row)">新增</el-button>
          <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
        </template>
      </ProTable>
    </div>

    <!-- 检查单新增/修改 -->
    <el-drawer v-model="dlg" :title="editing ? '修改检查单' : '新增检查单'" size="min(640px, 94vw)" :close-on-click-modal="false">
      <el-form :model="form" label-position="top" size="default" class="md-drawer-form">
        <el-row :gutter="18">
          <el-col :span="12"><el-form-item label="检查单编号"><el-input v-model="form.sheetCode" :disabled="editing" placeholder="留空自动生成 JCD 编号" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="检查单名称" required><el-input v-model="form.sheetName" maxlength="128" placeholder="如：血常规检查单" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="类型">
            <el-select v-model="form.sheetType" style="width:100%"><el-option v-for="t in types" :key="t" :label="t" :value="t" /></el-select>
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="试管颜色">
            <el-input v-model="form.tubeColor" maxlength="40" placeholder="如：红色 / 紫色 / 黄色" />
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="试管价格">
            <el-input-number v-model="form.tubePrice" :min="0" :precision="2" :step="0.5" style="width:100%" />
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="拼音简码">
            <el-input v-model="form.alphabet" maxlength="40" placeholder="如：XJCJD" />
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="排序">
            <el-input-number v-model="form.sortNo" :min="0" style="width:100%" />
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="状态">
            <el-switch v-model="form.statusFlag" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
          </el-form-item></el-col>
          <el-col :span="24"><el-form-item label="备注">
            <el-input v-model="form.remark" type="textarea" :rows="3" maxlength="255" show-word-limit />
          </el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-drawer>

    <!-- 明细修改（组合项目来源只读，排序可调） -->
    <el-drawer v-model="detailDlg" title="修改明细" size="min(520px, 94vw)" :close-on-click-modal="false" append-to-body>
      <el-form :model="detailForm" label-position="top" size="default" class="md-drawer-form">
        <el-form-item label="组合项目编码"><el-input v-model="detailForm.comboCode" maxlength="32" placeholder="如：ZH100001" /></el-form-item>
        <el-form-item label="组合项目名称" required><el-input v-model="detailForm.comboName" maxlength="128" /></el-form-item>
        <el-form-item label="拼音简码"><el-input v-model="detailForm.pinyinCode" maxlength="64" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="detailForm.sortNo" :min="0" style="width:160px" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="detailDlg = false">取消</el-button>
        <el-button type="primary" :loading="detailSaving" @click="submitDetail">保存</el-button>
      </template>
    </el-drawer>

    <!-- 新增明细：只从组合项目库挑（统一采用现场登记的 ComboPicker 面板） -->
    <ComboPicker :visible="comboPickerVisible" title="新增明细"
      :dept-tree="[]" :already-codes="[...detailCodes]"
      :load-combos="loadCombosForPicker" :load-depts="loadDeptsForPicker"
      @confirm="confirmComboPick" @cancel="comboPickerVisible = false" @closed="comboClosed" />
  </MdShell>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import MdShell from '@/components/md/MdShell.vue'
import ProTable from '@/components/ProTable.vue'
import { v2Api, v2Try } from '@/utils/v2'
import { medApi, medTry, money } from '@/utils/medicare'
import { regApi } from '@/utils/reg'
import ComboPicker from '@/components/reg/ComboPicker.vue'

const tableRef = ref()
const total = ref(0)
const types = ref(['条码检查单', '其他检查单'])
const detailsMap = reactive({})
const detailLoadingMap = reactive({})

// 列定义：试管颜色/价格/状态用派生文本列，保证列头筛选值域可读
const columns = [
  { prop: 'sheetCode', label: '检查单编号', width: 150 },
  { prop: 'sheetName', label: '检查单名称', minWidth: 240 },
  { prop: 'sheetType', label: '类型', width: 150 },
  { prop: 'tubeColorText', label: '试管颜色', width: 130 },
  { prop: 'tubePriceText', label: '试管价格', width: 120, align: 'right' },
  { prop: 'alphabet', label: '拼音简码', width: 130 },
  { prop: 'statusText', label: '状态', width: 90, align: 'center' }
]

const dlg = ref(false)
const editing = ref(false)
const saving = ref(false)
const form = ref(blankForm())
function blankForm() { return { sheetId: null, sheetCode: '', sheetName: '', sheetType: '条码检查单', tubeColor: '', tubePrice: 0, alphabet: '', statusFlag: 1, sortNo: 10, remark: '' } }

const detailDlg = ref(false)
const detailEditing = ref(false)
const detailSaving = ref(false)
const detailForm = ref(blankDetail())
function blankDetail() { return { detailId: null, sheetId: null, comboCode: '', comboName: '', pinyinCode: '', sortNo: 10 } }

// 组合项目选择弹窗（统一「浏览全部项目」）
const comboPickerVisible = ref(false)
const comboSaving = ref(false)
let comboOwner = null
const detailCodes = computed(() => new Set((comboOwner ? detailOf(comboOwner.sheetId) : []).map((d) => String(d.comboCode))))
// 注入 ComboPicker：把现场登记 regApi 的分页结果转为 { records, total }
const loadCombosForPicker = (params) => regApi.combos(params)
const loadDeptsForPicker = () => regApi.deptTree()

function detailOf(sheetId) { return detailsMap[sheetId] || [] }
function detailLoadingOf(sheetId) { return !!detailLoadingMap[sheetId] }

function decorate(r) {
  return {
    ...r,
    tubeColorText: r.tubeColor || '-',
    tubePriceText: `¥${Number(r.tubePrice || 0).toFixed(2)}`,
    statusText: Number(r.statusFlag) === 1 ? '启用' : '停用'
  }
}
// 列头筛选条件翻译成后端参数：类型→sheetType，编号/名称/简码→keyword（其余列由 ProTable 前端兜底过滤）
async function fetchRows(p = {}) {
  const f = p.filters || {}
  const r = await v2Try(v2Api.checkSheetList({
    sheetType: f.sheetType || undefined,
    keyword: f.sheetCode || f.sheetName || f.alphabet || undefined
  }), { rows: [], types: types.value }) || {}
  if (r?.types?.length) types.value = r.types
  const list = (r?.rows || []).map(decorate)
  total.value = list.length
  return { list, total: list.length }
}
async function reload(expandSheetId) {
  await tableRef.value?.load()
  if (expandSheetId) {
    const row = (tableRef.value?.rows || []).find((x) => String(x.sheetId) === String(expandSheetId))
    if (row) tableRef.value?.toggleExpand(row)
  }
}
// 导出当前页（列头筛选生效后的行）
function exportCsv() {
  const list = tableRef.value?.rows || []
  if (!list.length) return ElMessage.warning('当前页没有可导出的数据')
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'
  const csv = '\ufeff' + [
    columns.map((c) => esc(c.label)).join(','),
    ...list.map((r) => columns.map((c) => esc(r[c.prop])).join(','))
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = '检查单主数据.csv'
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
async function loadDetails(sheetId) {
  if (!sheetId) return
  detailLoadingMap[sheetId] = true
  try { detailsMap[sheetId] = await v2Try(v2Api.checkSheetDetails(sheetId), []) || [] }
  finally { detailLoadingMap[sheetId] = false }
}
function onExpandChange(row, expanded) {
  if (expanded) loadDetails(row.sheetId)
}

async function openCreate(copyFrom) {
  editing.value = false
  form.value = blankForm()
  if (copyFrom) {
    form.value = { ...copyFrom, sheetId: null, sheetCode: '', sheetName: copyFrom.sheetName + '（副本）' }
  } else {
    const r = await v2Try(v2Api.checkSheetNextCode(), { code: '' })
    form.value.sheetCode = r?.code || ''
  }
  dlg.value = true
}
function openEdit(row) { editing.value = true; form.value = { ...row }; dlg.value = true }
async function submit() {
  if (!form.value.sheetName.trim()) return ElMessage.warning('请填写检查单名称')
  saving.value = true
  try {
    const r = await v2Api.checkSheetSave({ ...form.value })
    ElMessage.success(editing.value ? '检查单已修改' : '检查单已新增')
    dlg.value = false
    const newId = r?.sheetId || (editing.value ? form.value.sheetId : null)
    await reload(newId)
    if (newId) await loadDetails(newId)
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { saving.value = false }
}
async function remove(row) {
  await ElMessageBox.confirm(`确认删除检查单「${row.sheetName}」及其全部明细？`, '删除确认', { type: 'warning' }).catch(() => {})
  try {
    await v2Api.checkSheetDelete({ sheetId: row.sheetId })
    ElMessage.success('已删除')
    delete detailsMap[row.sheetId]
    await reload()
  } catch (e) { ElMessage.error(e?.message || '删除失败') }
}

let detailOwner = null
function openDetailEdit(row, detail) { detailOwner = row; detailEditing.value = true; detailForm.value = { ...detail, sheetId: row.sheetId }; detailDlg.value = true }
async function submitDetail() {
  if (!detailForm.value.comboName.trim()) return ElMessage.warning('请填写组合项目名称')
  detailSaving.value = true
  try {
    await v2Api.checkSheetDetailSave({ ...detailForm.value })
    ElMessage.success('明细已修改')
    detailDlg.value = false
    if (detailOwner) await loadDetails(detailOwner.sheetId)
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { detailSaving.value = false }
}

function openComboPicker(row) {
  comboOwner = row
  comboPickerVisible.value = true
}
function comboClosed() { comboPickerVisible.value = false }
async function confirmComboPick(picked) {
  if (!comboOwner || !picked || !picked.length) { comboPickerVisible.value = false; return }
  comboSaving.value = true
  try {
    let added = 0
    const exists = new Set(detailOf(comboOwner.sheetId).map((d) => String(d.comboCode)))
    for (const c of picked) {
      const code = String(c.comboCode || '')
      if (!code || exists.has(code)) continue
      await v2Api.checkSheetDetailSave({
        sheetId: comboOwner.sheetId,
        comboCode: c.comboCode,
        comboName: c.comboName,
        pinyinCode: c.pinyinCode || '',
        sortNo: 10 + added
      })
      exists.add(code)
      added++
    }
    comboPickerVisible.value = false
    ElMessage.success(added ? `已加入 ${added} 个组合项目` : '所选项目均已存在')
    await loadDetails(comboOwner.sheetId)
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { comboSaving.value = false }
}
async function removeDetail(row, detail) {
  await ElMessageBox.confirm(`确认删除明细「${detail.comboName}」？`, '删除确认', { type: 'warning' }).catch(() => {})
  try {
    await v2Api.checkSheetDetailDelete({ detailId: detail.detailId })
    ElMessage.success('已删除')
    await loadDetails(row.sheetId)
  } catch (e) { ElMessage.error(e?.message || '删除失败') }
}

const COLOR_MAP = { '红': '#ef4444', '红色': '#ef4444', '紫': '#8b5cf6', '紫色': '#8b5cf6', '黄': '#eab308', '黄色': '#eab308', '绿': '#22c55e', '绿色': '#22c55e', '蓝': '#3b82f6', '蓝色': '#3b82f6' }
function colorOf(name) { return COLOR_MAP[String(name || '')] || '#94a3b8' }

onMounted(() => { /* 列表由 ProTable 挂载时自动加载 */ })
</script>
<style scoped lang="scss">
.sheet-page :deep(.pro-table .toolbar) { padding: 0 0 10px; margin-bottom: 8px; background: transparent; border-radius: 0; }
.sheet-page :deep(.pro-table .active-filters) { padding: 0 0 10px; margin-bottom: 8px; background: transparent; border-radius: 0; }
.sheet-page :deep(.pro-table .pager) { padding: 10px 0 0; background: transparent; border-radius: 0; }
.card-title { display: flex; align-items: center; gap: 10px; font-weight: 600; margin-bottom: 10px; }
.detail-wrap { padding: 4px 12px 12px 48px; }
.tube-color { display: inline-flex; align-items: center; gap: 5px; }
.tube-color i { display: inline-block; width: 10px; height: 10px; border-radius: 50%; border: 1px solid rgba(0,0,0,.1); }
.price { color: #2563b8; font-variant-numeric: tabular-nums; }
.text-muted { color: #9ca3af; }
.empty-tip { color: #9ca3af; font-size: 12px; padding: 12px 0; text-align: center; }
.picker-filter { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.picker-tip { font-size: 12px; color: #6b7280; margin-left: auto; }
.num { font-family: Consolas, monospace; }
.md-drawer-form :deep(.el-form-item) { margin-bottom: 14px; }
.md-drawer-form :deep(.el-form-item__label) { font-size: 12px; color: #4b5563; padding-bottom: 4px; line-height: 1.4; }
</style>
