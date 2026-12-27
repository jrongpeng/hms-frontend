<template>
  <div class="page">
    <el-alert type="info" :closable="false" show-icon class="mb12"
      :title="`${title} · 基础数据清单（共 ${total} 条）`"
      :description="desc" />

    <template v-if="loadError">
      <el-alert type="error" :closable="false" class="mb12"
        title="清单数据加载失败" :description="loadErrorMsg" />
      <div class="mb12">
        <el-button size="small" type="danger" plain :icon="Refresh" @click="reload">重新加载</el-button>
      </div>
    </template>

    <ProTable v-if="columns.length" ref="tableRef" :columns="columns" :fetch="fetchRows"
      :page-code="`catalog-${type}`" :storage-key="`catalog-cols-${type}`"
      :selectable="true" :actions="true" :action-width="deletedMode ? 210 : 200"
      :expandable="type === 'diagnosis'"
      @selection-change="onSelection" @export="exportCsv">
      <template #toolbar>
        <el-button :icon="Refresh" @click="reload">刷新</el-button>
        <el-button v-if="type === 'combo-item'" :icon="Sort" @click="openComboSort">排序设置</el-button>

        <template v-if="!deletedMode">
          <el-button type="primary" :icon="Plus" @click="openCreate">新增</el-button>
          <el-button type="danger" plain :icon="Delete" :disabled="!selected.length"
            @click="deleteRows(selected)">批量删除{{ selected.length ? `（${selected.length}）` : '' }}</el-button>
        </template>
        <template v-else>
          <el-button type="success" plain :icon="RefreshLeft" :disabled="!selected.length"
            @click="restoreRows(selected)">批量恢复{{ selected.length ? `（${selected.length}）` : '' }}</el-button>
          <el-button type="danger" :icon="Delete" :disabled="!selected.length"
            @click="purgeRows(selected)">彻底删除</el-button>
        </template>
        <el-switch v-model="deletedMode" inline-prompt active-text="回收站" inactive-text="在用"
          @change="switchMode" style="margin-left:6px" />
        <el-tag :type="deletedMode ? 'warning' : 'info'">共 {{ total }} 条</el-tag>
      </template>

      <template #col-status="s">
        <el-tag :type="Number(s.row.status) === 1 ? 'success' : 'info'" size="small">
          {{ Number(s.row.status) === 1 ? '启用' : '停用' }}
        </el-tag>
      </template>
      <template #col-print_flag="s">
        <el-tag :type="Number(s.row.print_flag) === 1 ? 'success' : 'info'" size="small">
          {{ Number(s.row.print_flag) === 1 ? '是' : '否' }}
        </el-tag>
      </template>
      <template #col-dept_ids="s">
        <span class="json-cell" :title="String(s.row.dept_ids || '')">{{ shortJson(s.row.dept_ids) }}</span>
      </template>
      <template #col-id="s"><span class="id-cell">{{ s.row.id }}</span></template>

      <template #expand="s">
        <DiagnosisConditions v-if="type === 'diagnosis'" :row="s.row" />
      </template>

      <template #actions="s">
        <el-button v-if="type === 'diagnosis'" link type="primary" size="small" @click="tableRef?.toggleExpand?.(s.row)">判断条件</el-button>
        <el-button link type="primary" size="small" @click="openDetail(s.row)">详情</el-button>
        <template v-if="!deletedMode">
          <el-button link type="primary" size="small" @click="type === 'combo-item' ? openComboEdit(s.row) : openEdit(s.row)">编辑</el-button>
          <el-button link type="danger" size="small" @click="deleteRows([s.row])">删除</el-button>
        </template>
        <template v-else>
          <el-button link type="success" size="small" @click="restoreRows([s.row])">恢复</el-button>
          <el-button link type="danger" size="small" @click="purgeRows([s.row])">彻底删除</el-button>
        </template>
      </template>
    </ProTable>

    <!-- 详情：显示全部字段 -->
    <el-drawer v-model="detailDlg" :title="`${title}详情`" size="46%">
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item v-for="c in columns" :key="c.prop" :label="c.label">
          <span class="detail-value">{{ displayValue(detailRow[c.prop]) }}</span>
        </el-descriptions-item>
      </el-descriptions>
    </el-drawer>

    <!-- V5：组合项目编辑右侧抽屉（基础信息 + 子项目双表格） -->
    <el-drawer v-model="comboEditDlg" :title="`编辑组合项目 · ${comboEdit.comboName || comboEdit.comboCode}`"
      direction="rtl" size="82%" class="combo-edit-drawer" :close-on-click-modal="false">
      <el-alert type="info" :closable="false" show-icon class="mb12"
        title="组合项目编辑（基础信息 + 子项目双表格）"
        description="顶部维护基础信息；中部左侧为全部启用体检项目、右侧为当前组合项目包含的子项目。双击行或勾选后在按钮区增删，重复项目自动拦截。保存时基础信息与子项目集合一并提交，并记录变更前后明细。" />
      <el-form label-width="110px" class="combo-base-form">
        <el-row :gutter="14">
          <el-col :span="12"><el-form-item label="组合项目名称"><el-input v-model="comboEdit.name" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="组合项目编码"><el-input :model-value="comboEdit.comboCode" disabled /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="单价(¥)"><el-input-number v-model="comboEdit.price" :min="0" :precision="2" style="width:100%" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="所属科室">
            <el-select v-model="comboEdit.deptName" filterable clearable allow-create style="width:100%" placeholder="选择或输入科室">
              <el-option v-for="o in deptOptions" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item></el-col>
          <el-col :span="8"><el-form-item label="启用状态">
            <el-select v-model="comboEdit.status" style="width:100%"><el-option label="启用" value="1" /><el-option label="停用" value="0" /></el-select>
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="院区适用">
            <el-radio-group v-model="comboEdit.shareScope">
              <el-radio :value="2">全院共享</el-radio><el-radio :value="1">分院独立</el-radio>
            </el-radio-group>
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="所属院区">
            <el-select v-model="comboEdit.campusName" style="width:100%">
              <el-option label="总院" value="总院" /><el-option label="东院" value="东院" /><el-option label="西院" value="西院" />
            </el-select>
          </el-form-item></el-col>
          <el-col :span="24"><el-form-item label="备注"><el-input v-model="comboEdit.remark" type="textarea" :rows="2" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <div class="combo-dual-wrap">
        <DualTable :columns="comboDualColumns" :candidates="comboCandidates" :selecteds="comboSelected"
          candidate-title="全部体检项目（启用）" selected-title="已选子项目" height="100%"
          :loading="comboDualLoading" @add="addComboChild" @remove="removeComboChild" />
      </div>
      <template #footer>
        <el-button @click="comboEditDlg = false">取消</el-button>
        <el-button type="primary" :loading="comboSaving" @click="saveComboEdit">保存（含子项目）</el-button>
      </template>
    </el-drawer>

    <!-- V3：组合项目导检单 / 报告单双排序 -->
    <el-dialog v-model="sortDlg" title="组合项目排序（导检单 / 报告单）" width="720px">
      <el-alert type="info" :closable="false" show-icon class="mb12"
        title="两个排序互相独立"
        description="导检单排序控制组合项目在导检单上的显示顺序，报告单排序控制报告单上的显示顺序；保存后立即作用于导检单打印。清单表格中的「导检单排序 / 报告单排序」两列也会同步。" />
      <el-table :data="sortRows" border size="small" max-height="420">
        <el-table-column prop="comboName" label="组合项目" min-width="190" />
        <el-table-column label="导检单排序" width="170">
          <template #default="s"><el-input-number v-model="s.row.guideSortNo" :min="0" :max="999" size="small" /></template>
        </el-table-column>
        <el-table-column label="报告单排序" width="170">
          <template #default="s"><el-input-number v-model="s.row.reportSortNo" :min="0" :max="999" size="small" /></template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="sortDlg = false">取消</el-button>
        <el-button type="primary" :loading="sortSaving" @click="saveComboSort">保存排序</el-button>
      </template>
    </el-dialog>

    <!-- 新增 / 编辑共用动态表单：字段完全来自后端列定义 -->
    <el-dialog v-model="formDlg" :title="`${formMode === 'create' ? '新增' : '编辑'}${title}`"
      width="640px" top="6vh" :close-on-click-modal="false">
      <el-form label-width="130px">
        <el-form-item v-for="c in editableColumns" :key="c.prop" :label="c.label"
          :required="isRequired(c.prop)">
          <!-- V4：体检项目 / 组合项目新增时编码由后端自动生成，不再手填 -->
          <el-input v-if="formMode === 'create' && c.prop === autoCodeProp" :model-value="autoCodeHint" disabled />
          <el-select v-else-if="c.prop === 'status'" v-model="form[c.prop]" style="width:100%">
            <el-option label="启用" value="1" /><el-option label="停用" value="0" />
          </el-select>
          <el-select v-else-if="c.prop === 'print_flag'" v-model="form[c.prop]" style="width:100%">
            <el-option label="是" value="1" /><el-option label="否" value="0" />
          </el-select>
          <el-select v-else-if="c.prop === 'dept_name' && type !== 'diagnosis' && deptOptions.length"
            v-model="form[c.prop]" filterable clearable allow-create style="width:100%" placeholder="选择或输入科室">
            <el-option v-for="o in deptOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <el-input v-else-if="isTextarea(c.prop)" v-model="form[c.prop]" type="textarea" :rows="3" />
          <el-input v-else v-model="form[c.prop]" :placeholder="isRequired(c.prop) ? '必填' : ''" />
        </el-form-item>
        <el-form-item label="记录ID">
          <el-input :model-value="formMode === 'create' ? '保存后自动生成 19 位雪花 ID' : editId" disabled />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formDlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveForm">
          {{ formMode === 'create' ? '确认新增' : '保存' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, Plus, Delete, RefreshLeft, Sort } from '@element-plus/icons-vue'
import ProTable from '@/components/ProTable.vue'
import DualTable from '@/components/DualTable.vue'
import DiagnosisConditions from '@/views/md/DiagnosisConditions.vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'

const props = defineProps({
  type: { type: String, required: true },
  title: { type: String, required: true },
  sourceFile: { type: String, default: '基础数据清单' }
})
const PAGE = `catalog-${props.type}`
const SOURCE = {
  department: '科室管理清单.xlsx', diagnosis: '诊断管理清单.xlsx',
  'exam-item': '体检项目清单.xlsx', 'combo-item': '组合项目清单.xlsx'
}
const TABLE = {
  department: 'exam_department', diagnosis: 'kb_diagnosis',
  'exam-item': 'kb_exam_item', 'combo-item': 'kb_combo_item'
}
/** 与后端 REQUIRED_COLS 保持一致：业务编码 + 名称/诊断结果必填且编码唯一。 */
const REQUIRED = {
  department: ['dept_code', 'dept_name'],
  diagnosis: ['diag_code', 'diag_result'],
  'exam-item': ['item_code', 'item_name'],
  'combo-item': ['combo_code', 'combo_name']
}
const sourceFile = computed(() => props.sourceFile === '基础数据清单' ? (SOURCE[props.type] || '基础数据清单') : props.sourceFile)
const tableName = computed(() => TABLE[props.type] || '')
const hasDept = computed(() => props.type !== 'department')
/** V4：体检项目 / 组合项目新增时编码自动生成（TJ / ZH + 6 位全局唯一数字）。 */
const autoCodeProp = computed(() => ['exam-item', 'combo-item'].includes(props.type)
  ? (REQUIRED[props.type] || [])[0] : '')
const autoCodeHint = computed(() => props.type === 'exam-item'
  ? '保存后自动生成（TJ + 6 位数字）' : '保存后自动生成（ZH + 6 位数字）')
const desc = computed(() => `数据由《${sourceFile.value}》导入 ${tableName.value} 表，字段与清单一致；筛选统一在列头双击下拉完成（右侧带清空 ×），支持逐列筛选、新增、编辑、删除与导出。删除后进入回收站，可恢复或彻底删除；新增记录自动生成 19 位雪花 ID，体检项目 / 组合项目编码自动生成。`)

const tableRef = ref()
const columns = ref([])
const total = ref(0)
const deptOptions = ref([])
const loadError = ref(false)
const loadErrorMsg = ref('')
const deletedMode = ref(false)
const selected = ref([])

const detailDlg = ref(false)
const detailRow = ref({})
const formDlg = ref(false)
const formMode = ref('create')
const editId = ref('')
const saving = ref(false)
const form = reactive({})
const sortDlg = ref(false)
const sortRows = ref([])
const sortSaving = ref(false)

// ===== V5：组合项目编辑抽屉（基础信息 + 子项目双表格） =====
const comboEditDlg = ref(false)
const comboSaving = ref(false)
const comboDualLoading = ref(false)
const comboEdit = reactive({ comboCode: '', comboName: '', name: '', price: 0, deptName: '', status: '1', shareScope: 2, campusName: '总院', remark: '' })
const comboCandidates = ref([])
const comboSelected = ref([])
const comboDualColumns = [
  { prop: 'id', label: '项目编码', minWidth: 120 },
  { prop: 'name', label: '项目名称', minWidth: 160 },
  { prop: 'deptName', label: '科室名称', width: 120 },
  { prop: 'price', label: '单价(¥)', width: 100 },
  { prop: 'sortNo', label: '排序', width: 80 }
]
const editableColumns = computed(() => columns.value.filter((c) => c.editable))

const TEXTAREA_PROPS = new Set([
  'suggestion', 'expert_tip', 'medical_explain', 'remark', 'dept_ids',
  'ref_value_text', 'normal_result', 'abnormal_tip', 'dept_name'
])
const isTextarea = (p) => TEXTAREA_PROPS.has(p)
const isRequired = (p) => (REQUIRED[props.type] || []).includes(p)
  && !(formMode.value === 'create' && p === autoCodeProp.value)
const labelOf = (p) => columns.value.find((c) => c.prop === p)?.label || p

function shortJson(v) {
  const s = v == null ? '' : String(v)
  if (!s) return '-'
  return s.length > 46 ? s.slice(0, 46) + '…' : s
}
function displayValue(v) {
  if (v == null || v === '') return '-'
  return String(v)
}

/**
 * 读取清单数据，三级保障，确保始终显示数据库表里的真实内容：
 * 1) 走统一封装（自动携带 JWT）；
 * 2) 失败时用不带凭证的原生 fetch 直连同一接口（系统接口 permitAll，
 *    可绕开浏览器残留的失效 token / 拦截器异常）；
 * 3) 仍失败则短暂等待后重试，应对后端重启瞬间的连接拒绝。
 */
async function requestCatalog(q, attempts = 3) {
  const ok = (data) => data && Array.isArray(data.columns) ? data : null
  // 主请求加超时保护：避免后端无响应 / 代理挂起时整个页面卡在空态
  let primary = null
  try {
    primary = ok(await Promise.race([
      v2Try(v2Api.catalog(props.type, q), null),
      new Promise((r) => setTimeout(() => r(null), 4000))
    ]))
  } catch (e) {
    primary = null
  }
  if (primary) return { data: primary, msg: '' }

  let lastMsg = '接口无响应'
  try {
    const usp = new URLSearchParams()
    Object.keys(q).forEach((k) => {
      const v = q[k]
      if (v !== '' && v != null) usp.append(k, String(v))
    })
    const base = import.meta.env.VITE_API_BASE || ''
    const resp = await fetch(`${base}/admin/v2/catalog/${props.type}?${usp.toString()}`, {
      credentials: 'omit', headers: { Accept: 'application/json' }
    })
    const body = await resp.json()
    const direct = ok(body?.data)
    if (resp.ok && direct) return { data: direct, msg: '' }
    lastMsg = `HTTP ${resp.status}${body?.message ? ' · ' + body.message : ''}`
  } catch (e) {
    lastMsg = e?.message || '网络异常'
  }

  if (attempts > 1) {
    await new Promise((r) => setTimeout(r, 500))
    return requestCatalog(q, attempts - 1)
  }
  return { data: null, msg: lastMsg }
}

async function fetchRows(params = {}) {
  // V4：筛选条件全部来自列头双击（ProTable 透传 query[列名]），不再叠加独立搜索框
  const q = { ...params, deleted: deletedMode.value ? 1 : 0 }
  let r = null
  let msg = '未知原因'
  try {
    const out = await requestCatalog(q)
    r = out.data
    msg = out.msg
  } catch (e) {
    msg = e?.message || '请求异常'
  }
  if (!r) {
    loadError.value = true
    loadErrorMsg.value = `数据接口请求失败（${msg}）。已自动重试并尝试直连数据库接口，可点「重新加载」再试；若后端正在重启，请稍候。`
    return { list: [], total: 0 }
  }
  loadError.value = false
  loadErrorMsg.value = ''
  if (!columns.value.length) {
    columns.value = r.columns.map((c) => ({ ...c, minWidth: c.minWidth || 120 }))
  }
  total.value = Number(r.total) || 0
  return { list: r.list || [], total: r.total || 0 }
}

async function reload() {
  if (tableRef.value) { tableRef.value.load(); return }
  // 错误态下列定义为空、ProTable 未挂载：先手动拉一次数据恢复列定义，表格随后自行加载
  const q = { pageNum: 1, pageSize: 10, deleted: deletedMode.value ? 1 : 0 }
  const { data: r, msg } = await requestCatalog(q)
  if (r) {
    columns.value = r.columns.map((c) => ({ ...c, minWidth: c.minWidth || 120 }))
    total.value = Number(r.total) || 0
    loadError.value = false
    loadErrorMsg.value = ''
  } else {
    loadError.value = true
    loadErrorMsg.value = `数据接口请求失败（${msg}）。请确认后端 8079 已启动后点击「重新加载」。`
  }
}
function onSelection(v) { selected.value = v || [] }
function switchMode() {
  selected.value = []
  if (tableRef.value?.query) tableRef.value.query.pageNum = 1
  tableRef.value?.load()
  logAction(PAGE, 'catalog.trash', `${deletedMode.value ? '打开' : '关闭'}回收站视图`)
}

function openDetail(row) {
  detailRow.value = row
  detailDlg.value = true
  logAction(PAGE, 'catalog.detail', `查看${props.title}详情 ${row.id}`)
}
function resetForm() {
  Object.keys(form).forEach((k) => delete form[k])
  editableColumns.value.forEach((c) => { form[c.prop] = '' })
  // 新增默认值：状态启用、是否打印为否；其余列留空由数据库 DEFAULT 填充
  if ('status' in form) form.status = '1'
  if ('print_flag' in form) form.print_flag = '0'
}
function openCreate() {
  formMode.value = 'create'
  editId.value = ''
  resetForm()
  formDlg.value = true
}
function openEdit(row) {
  formMode.value = 'edit'
  editId.value = String(row.id ?? '')
  Object.keys(form).forEach((k) => delete form[k])
  editableColumns.value.forEach((c) => {
    form[c.prop] = row[c.prop] == null ? '' : String(row[c.prop])
  })
  formDlg.value = true
}

// ===== V5：组合项目编辑抽屉方法 =====
async function openComboEdit(row) {
  const code = String(row.combo_code ?? row.comboCode ?? row.id ?? '')
  Object.assign(comboEdit, {
    comboCode: code,
    comboName: row.combo_name ?? row.comboName ?? row.name ?? '',
    name: row.combo_name ?? row.comboName ?? row.name ?? '',
    price: Number(row.price ?? 0),
    deptName: row.dept_name ?? row.deptName ?? '',
    status: String(row.status ?? 1),
    shareScope: Number(row.share_scope ?? row.shareScope ?? 2),
    campusName: row.campus_name ?? row.campusName ?? '总院',
    remark: row.remark ?? ''
  })
  comboEditDlg.value = true
  comboDualLoading.value = true
  const [all, detail] = await Promise.all([
    v2Try(v2Api.comboExamItems(comboEdit.campusName), []),
    v2Try(v2Api.comboChildren(code), { children: [] })
  ])
  comboCandidates.value = Array.isArray(all) ? all.map((x) => ({ ...x })) : []
  comboSelected.value = Array.isArray(detail?.children) ? detail.children.map((x) => ({ ...x })) : []
  comboDualLoading.value = false
  logAction(PAGE, 'combo.edit.open', `打开组合项目编辑抽屉 ${code}`)
}
function addComboChild(row) {
  comboSelected.value.push({ ...row, sortNo: comboSelected.value.length + 1 })
  logAction(PAGE, 'combo.child.add', `加入子项目 ${row.id || row.name}`)
}
function removeComboChild(row) {
  comboSelected.value = comboSelected.value.filter((x) => String(x.id ?? x.code) !== String(row.id ?? row.code))
  comboSelected.value.forEach((x, i) => { x.sortNo = i + 1 })
  logAction(PAGE, 'combo.child.remove', `移除子项目 ${row.id || row.name}`)
}
async function saveComboEdit() {
  if (!comboEdit.name) return ElMessage.warning('请填写组合项目名称')
  comboSaving.value = true
  try {
    const children = comboSelected.value.map((x, i) => ({ itemCode: String(x.id ?? x.code ?? ''), itemName: x.name, sortNo: i + 1 }))
    const r = await v2Api.comboChildrenSave({
      comboCode: comboEdit.comboCode, name: comboEdit.name, price: comboEdit.price,
      deptName: comboEdit.deptName, status: comboEdit.status, shareScope: comboEdit.shareScope,
      campusName: comboEdit.campusName, remark: comboEdit.remark, children
    })
    ElMessage.success(`已保存，子项目 ${comboSelected.value.length} 项。${r.diff || ''}`)
    comboEditDlg.value = false
    tableRef.value?.load()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    comboSaving.value = false
  }
}

async function saveForm() {
  for (const p of REQUIRED[props.type] || []) {
    if (formMode.value === 'create' && p === autoCodeProp.value) continue
    if (!String(form[p] ?? '').trim()) {
      ElMessage.warning(`请填写「${labelOf(p)}」`)
      return
    }
  }
  const data = {}
  editableColumns.value.forEach((c) => { data[c.prop] = form[c.prop] ?? '' })
  const isCreate = formMode.value === 'create'
  if (isCreate && autoCodeProp.value) delete data[autoCodeProp.value]  // 交给后端自动生成
  saving.value = true
  try {
    const r = isCreate
      ? await v2Api.catalogCreate({ type: props.type, data })
      : await v2Api.catalogSave({ type: props.type, id: editId.value, data })
    logAction(PAGE, isCreate ? 'catalog.create' : 'catalog.save',
      `${isCreate ? '新增' : '编辑'}${props.title} ${isCreate ? r.code : editId.value} 并写回 ${r.table}`)
    ElMessage.success(isCreate ? `新增成功，编码 ${r.code || '-'}，记录 ID：${r.id}` : '已保存到数据库')
    formDlg.value = false
    tableRef.value?.load()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function confirmBox(message, title, type = 'warning', confirmText = '确定') {
  try {
    await ElMessageBox.confirm(message, title, {
      type, confirmButtonText: confirmText, cancelButtonText: '取消'
    })
    return true
  } catch (e) {
    return false
  }
}

/** 统一的写操作：直接透传后端业务错误信息（不用 v2Try 静默回落）。 */
async function doWrite(apiName, payload, buttonCode, action) {
  try {
    const r = await v2Api[apiName](payload)
    logAction(PAGE, buttonCode, action)
    const affected = r.deleted ?? r.restored ?? r.purged ?? 0
    if (Number(r.referenced) > 0) {
      ElMessage.warning(`操作成功（${affected} 条）；注意：仍有 ${r.referenced} 条项目/诊断引用该科室名称，请核对`)
    } else {
      ElMessage.success(`操作成功（${affected} 条）`)
    }
    tableRef.value?.load()
    return true
  } catch (e) {
    ElMessage.error(e?.message || '操作失败')
    return false
  }
}

function idsOf(rows) {
  return (rows || []).map((r) => String(r.id ?? '')).filter(Boolean)
}
function namesOf(rows) {
  const p = (REQUIRED[props.type] || [])[1]
  return (rows || []).map((r) => r[p]).filter(Boolean)
}

async function deleteRows(rows) {
  const ids = idsOf(rows)
  if (!ids.length) return
  const label = ids.length === 1 ? `「${namesOf(rows)[0] || ids[0]}」` : `${ids.length} 条记录`
  const ok = await confirmBox(
    `确定删除 ${label} 吗？删除后记录进入回收站，可随时恢复；业务编码仍被占用，不可重复新增同编码记录。`,
    '删除确认', 'warning', '确定删除')
  if (!ok) return
  await doWrite('catalogDelete', { type: props.type, ids }, 'catalog.delete',
    `删除${props.title} ${ids.join(',')}`)
}

async function restoreRows(rows) {
  const ids = idsOf(rows)
  if (!ids.length) return
  const ok = await confirmBox(`确定恢复选中的 ${ids.length} 条记录吗？恢复后重新出现在在用清单中。`,
    '恢复确认', 'info', '确定恢复')
  if (!ok) return
  await doWrite('catalogRestore', { type: props.type, ids }, 'catalog.restore',
    `从回收站恢复${props.title} ${ids.join(',')}`)
}

async function purgeRows(rows) {
  const ids = idsOf(rows)
  if (!ids.length) return
  const label = ids.length === 1 ? `「${namesOf(rows)[0] || ids[0]}」` : `${ids.length} 条记录`
  const ok = await confirmBox(
    `⚠️ 彻底删除 ${label} 将从数据库中物理移除，不可恢复！仅建议用于清理误新增的测试数据。是否继续？`,
    '彻底删除确认', 'error', '仍要彻底删除')
  if (!ok) return
  await doWrite('catalogPurge', { type: props.type, ids }, 'catalog.purge',
    `彻底删除${props.title} ${ids.join(',')}`)
}

async function openComboSort() {
  const rows = await v2Try(v2Api.comboSortList(), [])
  sortRows.value = (Array.isArray(rows) ? rows : []).map((r) => ({ ...r }))
  if (!sortRows.value.length) {
    sortRows.value = [
      { comboCode: 'COMBO-001', comboName: '基础检验组合', guideSortNo: 1, reportSortNo: 1 },
      { comboCode: 'COMBO-002', comboName: '影像检查组合', guideSortNo: 2, reportSortNo: 2 },
      { comboCode: 'COMBO-003', comboName: '心电组合', guideSortNo: 3, reportSortNo: 3 }
    ]
  }
  sortDlg.value = true
  logAction(PAGE, 'combo.sort.open', '打开组合项目双排序设置')
}
async function saveComboSort() {
  sortSaving.value = true
  try {
    await v2Api.comboSortSave(sortRows.value)
    logAction(PAGE, 'combo.sort.save', `保存组合项目双排序 ${sortRows.value.length} 条`)
    ElMessage.success(`排序已保存（${sortRows.value.length} 条），导检单与报告单按新顺序输出`)
    sortDlg.value = false
    tableRef.value?.load()
  } catch (e) {
    ElMessage.error(e?.message || '排序保存失败')
  } finally {
    sortSaving.value = false
  }
}

function exportCsv() {
  const rows = tableRef.value?.rows || []
  if (!rows.length) return ElMessage.warning('当前页没有可导出的数据')
  const cols = columns.value
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'
  const csv = '\ufeff' + [
    cols.map((c) => esc(c.label)).join(','),
    ...rows.map((r) => cols.map((c) => esc(r[c.prop])).join(','))
  ].join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${props.title}清单${deletedMode.value ? '（回收站）' : ''}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  logAction(PAGE, 'catalog.export', `导出${props.title}当前页 ${rows.length} 行`)
}

onMounted(async () => {
  // 先取列定义与总数，再挂载 ProTable（其 visibleCols 在挂载时按 columns 初始化）
  const meta = await v2Try(v2Api.catalog(props.type, { pageNum: 1, pageSize: 1 }), null)
  if (meta && Array.isArray(meta.columns)) {
    columns.value = meta.columns.map((c) => ({ ...c, minWidth: c.minWidth || 120 }))
    total.value = Number(meta.total) || 0
  } else {
    loadError.value = true
  }
  if (hasDept.value) {
    deptOptions.value = await v2Try(v2Api.deptOptions(), [])
  }
  logAction(PAGE, 'page.open', `打开${props.title}清单，共 ${total.value} 条`)
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.id-cell { font-family: Consolas, monospace; font-size: 12px; color: #6b7280; }
.json-cell { font-size: 12px; color: #6b7280; cursor: help; }
.detail-value { white-space: pre-wrap; word-break: break-all; }
.combo-base-form { padding: 4px 6px 0; }
.combo-dual-wrap { height: calc(100vh - 420px); min-height: 340px; margin-top: 6px; }
</style>
