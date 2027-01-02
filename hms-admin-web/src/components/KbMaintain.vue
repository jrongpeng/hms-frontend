<template>
  <div class="page">
    <el-alert type="info" :closable="false" show-icon class="mb12"
      :title="`知识库维护 · ${title}（V2.0 二级菜单）`"
      description="按院区权限过滤，只返回当前用户院区可见的数据；沿用分院独享与全院共享配置。父菜单为「知识库维护」，二级为体检项目、组合项目、套餐维护、体检科室。V3 起体检项目/组合项目增加科室名称字段，组合项目支持导检单排序与报告单排序。" />

    <ProTable ref="tableRef" :columns="columns" :fetch="fetchRows" :page-code="`kb-${type}`" :actions="true" :action-width="150">
      <template #toolbar>
        <el-button type="primary" @click="openEdit()">新增{{ title }}</el-button>
        <el-button v-if="type === 'combo-items'" @click="openSort">排序设置</el-button>
        <el-tag type="info">当前可见 {{ totalCount }} 条</el-tag>
      </template>
      <template #col-examType="s">{{ examTypeName(s.row.examType) }}</template>
      <template #col-includeCodes="s">
        <el-tooltip :content="s.row.includeCodes || ''" placement="top" :disabled="!s.row.includeCodes">
          <span>{{ truncateInclude(s.row.includeCodes) }}</span>
        </el-tooltip>
      </template>
      <template #col-shareScopeName="s">
        <el-tag :type="s.row.shareScope === 1 ? 'warning' : 'success'" size="small">{{ s.row.shareScopeName }}</el-tag>
      </template>
      <template #actions="s">
        <el-button link type="primary" size="small" @click="type === 'packages' ? openPkgEdit(s.row) : openEdit(s.row)">编辑</el-button>
      </template>
    </ProTable>

    <el-dialog v-model="editDlg" :title="`${editForm.id ? '编辑' : '新增'}${title}`" width="520px">
      <el-form label-width="110px">
        <el-form-item label="名称"><el-input v-model="editForm.name" /></el-form-item>
        <el-form-item v-if="type !== 'packages'" label="科室名称">
          <el-select v-model="editForm.deptName" filterable clearable allow-create style="width:100%"
            placeholder="选择或输入科室名称">
            <el-option v-for="o in deptOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="体检类型">
          <el-select v-model="editForm.examType" style="width:100%">
            <el-option v-for="t in examTypes" :key="t.itemCode" :label="t.itemName" :value="t.itemCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="价格(¥)"><el-input-number v-model="editForm.price" :min="0" :precision="2" /></el-form-item>
        <el-form-item label="共享范围">
          <el-radio-group v-model="editForm.shareScope">
            <el-radio :value="2">全院共享</el-radio>
            <el-radio :value="1">分院独享</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="所属院区">
          <el-select v-model="editForm.campusName" style="width:100%">
            <el-option label="总院" value="总院" /><el-option label="东院" value="东院" /><el-option label="西院" value="西院" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="type !== 'exam-items'" label="包含项编码">
          <el-input v-model="editForm.children" placeholder="逗号分隔，如 ITEM-001,ITEM-002" />
        </el-form-item>
        <template v-if="type === 'combo-items'">
          <el-divider content-position="left">单据排序</el-divider>
          <el-form-item label="导检单排序">
            <el-input-number v-model="editForm.guideSortNo" :min="0" :max="999" />
            <span class="text-muted ml8">导检单按此顺序显示组合项目</span>
          </el-form-item>
          <el-form-item label="报告单排序">
            <el-input-number v-model="editForm.reportSortNo" :min="0" :max="999" />
            <span class="text-muted ml8">报告单按此顺序显示组合项目</span>
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="editDlg = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <!-- V5：套餐编辑右侧抽屉（基础信息 + 组合项目双表格） -->
    <el-drawer v-model="pkgDlg" :title="`编辑套餐 · ${pkgEdit.name || pkgEdit.packageCode}`"
      direction="rtl" size="82%" class="pkg-edit-drawer" :close-on-click-modal="false">
      <el-alert type="info" :closable="false" show-icon class="mb12"
        title="套餐编辑（基础信息 + 组合项目双表格）"
        description="左侧为全部可用组合项目（按院区过滤、仅启用），右侧为当前套餐已绑定组合项目。双击行或勾选增删，重复绑定自动拦截。保存仅更新套餐模板绑定关系，不影响已生成的历史体检订单。" />
      <el-form label-width="110px" class="pkg-base-form">
        <el-row :gutter="14">
          <el-col :span="12"><el-form-item label="套餐名称"><el-input v-model="pkgEdit.name" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="套餐编码"><el-input :model-value="pkgEdit.packageCode" disabled /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="价格(¥)"><el-input-number v-model="pkgEdit.price" :min="0" :precision="2" style="width:100%" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="适用院区">
            <el-select v-model="pkgEdit.campusName" style="width:100%">
              <el-option label="总院" value="总院" /><el-option label="东院" value="东院" /><el-option label="西院" value="西院" />
            </el-select>
          </el-form-item></el-col>
          <el-col :span="8"><el-form-item label="院区适用">
            <el-radio-group v-model="pkgEdit.shareScope">
              <el-radio :value="2">全院共享</el-radio><el-radio :value="1">分院独立</el-radio>
            </el-radio-group>
          </el-form-item></el-col>
          <el-col :span="24"><el-form-item label="套餐说明"><el-input v-model="pkgEdit.description" type="textarea" :rows="2" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <div class="pkg-dual-wrap">
        <DualTable :columns="pkgDualColumns" :candidates="pkgCandidates" :selecteds="pkgSelected"
          candidate-title="全部可用组合项目" selected-title="已绑定组合项目" height="100%"
          :loading="pkgDualLoading" @add="addPkgCombo" @remove="removePkgCombo" />
      </div>
      <template #footer>
        <el-button @click="pkgDlg = false">取消</el-button>
        <el-button type="primary" :loading="pkgSaving" @click="savePkgEdit">保存绑定关系</el-button>
      </template>
    </el-drawer>

    <!-- 组合项目双排序批量设置 -->
    <el-dialog v-model="sortDlg" title="组合项目排序（导检单 / 报告单）" width="720px">
      <el-alert type="info" :closable="false" show-icon class="mb12"
        title="两个排序互相独立"
        description="导检单排序控制组合项目在导检单上的显示顺序；报告单排序控制报告单上的显示顺序。保存后立即作用于导检单打印。" />
      <el-table :data="sortRows" border size="small" max-height="420">
        <el-table-column prop="comboName" label="组合项目" min-width="180" />
        <el-table-column label="导检单排序" width="170">
          <template #default="s"><el-input-number v-model="s.row.guideSortNo" :min="0" :max="999" size="small" /></template>
        </el-table-column>
        <el-table-column label="报告单排序" width="170">
          <template #default="s"><el-input-number v-model="s.row.reportSortNo" :min="0" :max="999" size="small" /></template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="sortDlg = false">取消</el-button>
        <el-button type="primary" :loading="sortSaving" @click="saveSort">保存排序</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import DualTable from '@/components/DualTable.vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'
import { sortCombos } from '@/utils/sortText'

const props = defineProps({
  type: { type: String, required: true },
  title: { type: String, required: true }
})
const PAGE = `kb-${props.type}`
const tableRef = ref()
const totalCount = ref(0)
const examTypes = ref([])
const columns = [
  { prop: 'id', label: '编码', minWidth: 140 },
  { prop: 'name', label: '名称', minWidth: 170, search: true },
  ...(props.type !== 'packages' ? [{ prop: 'deptName', label: '科室名称', minWidth: 130 }] : []),
  { prop: 'examType', label: '体检类型', width: 130 },
  ...(props.type !== 'exam-items' ? [{ prop: 'includeCodes', label: '包含项', minWidth: 180 }] : []),
  ...(props.type === 'combo-items' ? [
    { prop: 'guideSortNo', label: '导检单排序', width: 120 },
    { prop: 'reportSortNo', label: '报告单排序', width: 120 }
  ] : []),
  { prop: 'price', label: '价格(¥)', width: 110 },
  { prop: 'shareScopeName', label: '共享范围', width: 120 },
  { prop: 'campusName', label: '院区', width: 100 }
]
const examTypeName = (c) => examTypes.value.find((t) => t.itemCode === c)?.itemName || c || '-'
// 包含项可能几十个组合名，列表里截断显示，完整内容走 tooltip
function truncateInclude(text) {
  const t = String(text || '')
  if (t.length <= 24) return t
  return `${t.slice(0, 24)}…（共 ${t.split('、').length} 项）`
}

const apiOf = () => props.type === 'exam-items' ? v2Api.kbExamItems : props.type === 'combo-items' ? v2Api.kbComboItems : v2Api.kbPackages

async function fetchRows(params = {}) {
  const remote = await v2Try(apiOf()(), [])
  // el-table 把 children 视为树形子节点，字符串 children 会触发 WeakMap 异常；统一改名 includeCodes
  const normalize = (list) => list.map((r) => {
    const { children, ...rest } = r
    return { ...rest, includeCodes: children ?? r.includeCodes ?? '' }
  })
  let rows = Array.isArray(remote) ? normalize(remote) : []
  // 统一排序：科室名称升序 → 组合项目/项目名称升序（套餐无科室列，按名称）
  rows = sortCombos(rows)
  // V4：院区等筛选统一由列头双击下拉完成（params 逐列过滤），不再叠加独立筛选控件
  const ignore = new Set(['pageNum', 'pageSize', 'orderBy', 'orderType', '_t'])
  rows = rows.filter((r) => Object.keys(params).every((k) => {
    if (ignore.has(k)) return true
    const v = params[k]
    if (v === '' || v == null || typeof v === 'object') return true
    return String(r[k] ?? '').includes(String(v))
  }))
  totalCount.value = rows.length
  const pn = Number(params.pageNum) || 1
  const ps = Number(params.pageSize) || 10
  return { list: rows.slice((pn - 1) * ps, pn * ps), total: rows.length }
}

const editDlg = ref(false)
const editForm = reactive({
  id: '', name: '', deptName: '', examType: 'HEALTH', price: 0, shareScope: 2,
  campusName: '总院', children: '', guideSortNo: 0, reportSortNo: 0
})
const deptOptions = ref([])
const sortDlg = ref(false)
const sortRows = ref([])
const sortSaving = ref(false)

// ===== V5：套餐编辑抽屉（基础信息 + 组合项目双表格） =====
const pkgDlg = ref(false)
const pkgSaving = ref(false)
const pkgDualLoading = ref(false)
const pkgEdit = reactive({ packageCode: '', name: '', price: 0, campusName: '总院', shareScope: 2, description: '' })
const pkgCandidates = ref([])
const pkgSelected = ref([])
const pkgDualColumns = [
  { prop: 'id', label: '组合编码', minWidth: 120 },
  { prop: 'name', label: '组合项目名称', minWidth: 160 },
  { prop: 'deptName', label: '科室名称', width: 120 },
  { prop: 'price', label: '单价(¥)', width: 100 },
  { prop: 'sortNo', label: '排序', width: 80 }
]
function openEdit(row) {
  Object.assign(editForm, row ? {
    id: row.id, name: row.name, deptName: row.deptName || '', examType: row.examType || 'HEALTH',
    price: Number(row.price) || 0, shareScope: Number(row.shareScope) || 2,
    campusName: row.campusName || '总院', children: row.includeCodes || '',
    guideSortNo: Number(row.guideSortNo) || 0, reportSortNo: Number(row.reportSortNo) || 0
  } : {
    id: '', name: '', deptName: '', examType: 'HEALTH', price: 0, shareScope: 2,
    campusName: '总院', children: '', guideSortNo: 0, reportSortNo: 0
  })
  editDlg.value = true
}
async function save() {
  if (!editForm.name) return ElMessage.warning('请填写名称')
  const data = {
    type: props.type, code: editForm.id || '', name: editForm.name, deptName: editForm.deptName,
    examType: editForm.examType, price: editForm.price, shareScope: editForm.shareScope,
    campusName: editForm.campusName, children: editForm.children,
    guideSortNo: editForm.guideSortNo, reportSortNo: editForm.reportSortNo
  }
  await v2Try(v2Api.kbSave(data), {})
  logAction(PAGE, 'kb.save', `保存${props.title}：${editForm.name}（科室 ${editForm.deptName || '-'}）`)
  ElMessage.success(`${props.title}已保存（按院区权限过滤）`)
  editDlg.value = false
  tableRef.value?.load()
}

// ===== V5：套餐编辑抽屉方法 =====
async function openPkgEdit(row) {
  const code = String(row.id ?? row.code ?? '')
  Object.assign(pkgEdit, {
    packageCode: code,
    name: row.name ?? '',
    price: Number(row.price ?? 0),
    campusName: row.campusName ?? '总院',
    shareScope: Number(row.shareScope ?? 2),
    description: row.description ?? ''
  })
  pkgDlg.value = true
  pkgDualLoading.value = true
  const [all, bound] = await Promise.all([
    v2Try(v2Api.packageComboCandidates(pkgEdit.campusName), []),
    v2Try(v2Api.packageCombos(code), { combos: [] })
  ])
  pkgCandidates.value = Array.isArray(all) ? all.map((x) => ({ ...x })) : []
  pkgSelected.value = Array.isArray(bound?.combos) ? bound.combos.map((x) => ({ ...x })) : []
  pkgDualLoading.value = false
  logAction(PAGE, 'package.edit.open', `打开套餐编辑抽屉 ${code}`)
}
function addPkgCombo(row) {
  pkgSelected.value.push({ ...row, sortNo: pkgSelected.value.length + 1 })
  logAction(PAGE, 'package.combo.add', `绑定组合项目 ${row.id || row.name}`)
}
function removePkgCombo(row) {
  pkgSelected.value = pkgSelected.value.filter((x) => String(x.id ?? x.code) !== String(row.id ?? row.code))
  pkgSelected.value.forEach((x, i) => { x.sortNo = i + 1 })
  logAction(PAGE, 'package.combo.remove', `解绑组合项目 ${row.id || row.name}`)
}
async function savePkgEdit() {
  if (!pkgEdit.name) return ElMessage.warning('请填写套餐名称')
  pkgSaving.value = true
  try {
    const combos = pkgSelected.value.map((x, i) => ({ comboCode: String(x.id ?? x.code ?? ''), comboName: x.name, sortNo: i + 1 }))
    const r = await v2Api.packageCombosSave({
      packageCode: pkgEdit.packageCode, name: pkgEdit.name, price: pkgEdit.price,
      campusName: pkgEdit.campusName, shareScope: pkgEdit.shareScope, remark: pkgEdit.description, combos
    })
    ElMessage.success(`已保存绑定关系（${combos.length} 项），历史订单不受影响。${r.diff || ''}`)
    pkgDlg.value = false
    tableRef.value?.load()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    pkgSaving.value = false
  }
}

async function openSort() {
  const rows = await v2Try(v2Api.comboSortList(), [])
  sortRows.value = (Array.isArray(rows) ? rows : []).map((r) => ({ ...r }))
  sortDlg.value = true
  logAction(PAGE, 'combo.sort.open', '打开组合项目双排序设置')
}
async function saveSort() {
  sortSaving.value = true
  try {
    const r = await v2Api.comboSortSave(sortRows.value)
    logAction(PAGE, 'combo.sort.save', `保存组合项目双排序 ${sortRows.value.length} 条`)
    ElMessage.success(`排序已保存（${r?.saved ?? sortRows.value.length} 条），导检单与报告单将按新顺序输出`)
    sortDlg.value = false
    tableRef.value?.load()
  } catch (e) {
    ElMessage.error(e?.message || '排序保存失败')
  } finally {
    sortSaving.value = false
  }
}
onMounted(async () => {
  examTypes.value = await v2Try(v2Api.examTypes(), [])
  const localDepts = await v2Try(v2Api.examDeptList(), [])
  const catalogDepts = await v2Try(v2Api.deptOptions(), [])
  const merged = new Map()
  ;[...(Array.isArray(localDepts) ? localDepts : []), ...(Array.isArray(catalogDepts) ? catalogDepts : [])]
    .forEach((d) => {
      const v = d.deptName || d.value || d.label
      if (v) merged.set(v, { value: v, label: v })
    })
  deptOptions.value = [...merged.values()]
  logAction(PAGE, 'page.open', `打开知识库维护-${props.title}`)
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.ml8 { margin-left:8px; }
.text-muted { color:#8a94a6; font-size:12px; }
.pkg-base-form { padding: 4px 6px 0; }
.pkg-dual-wrap { height: calc(100vh - 400px); min-height: 320px; margin-top: 6px; }
</style>
