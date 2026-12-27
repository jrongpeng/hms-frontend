<template>
  <div class="unit-page"><!-- 查询区 -->
    <el-card class="query-card" shadow="never">
      <div class="card-title">查询条件</div>
      <el-form :model="query" inline class="query-form" @submit.prevent="doSearch">
        <el-form-item v-for="f in QUERY_FIELDS" :key="f.prop" :label="f.label" label-width="128px">
          <el-input v-if="f.type === 'text'" v-model="query[f.prop]" :placeholder="f.placeholder" clearable
            style="width:196px" @keyup.enter="doSearch" />
          <el-select v-else-if="f.type === 'select'" v-model="query[f.prop]" clearable placeholder="全部"
            style="width:196px">
            <el-option v-for="o in f.options" :key="o[0]" :label="o[1]" :value="o[0]" />
          </el-select>
          <DictSelect v-else v-model="query[f.prop]" :options="dict[f.dictKey] || []"
            :value-key="f.valueKey" :label-key="f.labelKey" placeholder="全部" />
        </el-form-item>
        <el-form-item>
          <el-button @click="resetQuery">重置</el-button>
          <el-button type="primary" @click="doSearch">查询</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 列表区 -->
    <el-card class="list-card" shadow="never">
      <div class="list-toolbar">
        <el-button type="primary" :icon="Plus" @click="openCreate">新增单位</el-button>
        <el-button :disabled="!selected.length" @click="askBatchHide(1)">批量隐藏</el-button>
        <el-button :disabled="!selected.length" @click="askBatchHide(0)">批量取消隐藏</el-button>
        <div class="toolbar-stat"><span>已选 <b>{{ selected.length }}</b> 条</span><span>共 <b>{{ total }}</b> 条</span></div>
      </div>

      <ProTable ref="tableRef" :columns="COLUMNS" :fetch="fetch" selectable actions
        action-width="150" storage-key="hms-cols-unit-register" @selection-change="onTableSelect">
        <template #col-organizationCode="{ row }"><span class="mono">{{ row.organizationCode }}</span></template>
        <template #col-name="{ row }">
          <div class="unit-name">{{ row.name }}</div>
          <div v-if="row.alphabet" class="unit-alpha">{{ row.alphabet }}</div>
        </template>
        <template #col-creditCode="{ row }"><span class="mono">{{ row.creditCode || '-' }}</span></template>
        <template #col-organizationTypeName="{ row }"><el-tag size="small" type="info">{{ row.organizationTypeName || '-' }}</el-tag></template>
        <template #col-hideFlagName="{ row }">
          <el-tag size="small" :type="row.hideFlag === 1 ? 'warning' : 'info'">{{ row.hideFlagName || '否' }}</el-tag>
        </template>
        <template #actions="{ row }">
          <el-button link type="primary" size="small" @click="openDetail(row)">查看</el-button>
          <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" size="small" @click="askDelete(row)">删除</el-button>
        </template>
      </ProTable>
    </el-card>

    <div class="footer-note">
      字段口径来源：《体检系统表结构字典.xlsx》「单位档案」24 项，逐条对齐。
    </div>

    <!-- 新增 / 编辑（1000px 双列） -->
    <el-dialog v-model="editVisible" :title="isCreate ? '新增单位' : '编辑单位'" width="1000px"
      class="unit-edit-dlg" :close-on-click-modal="false" @closed="onEditClosed">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="130px" class="unit-form">
        <div v-for="g in GROUPS" :key="g.key" class="field-group">
          <div class="group-title"><span class="group-bar" />{{ g.title }}</div>
          <div class="field-grid">
            <template v-for="f in fieldsOf(g.key)" :key="f.prop">
              <el-form-item v-if="f.type === 'hidden'" v-show="false" :prop="f.prop">
                <el-input v-model="form[f.prop]" />
              </el-form-item>

              <el-form-item v-else :prop="f.prop" :data-field="f.prop"
                :class="f.span === 2 ? 'span-2' : ''" :label="f.label">
                <template #label>
                  <span :class="{ req: isRequired(f) }">{{ f.label }}</span>
                </template>

                <!-- R7 只读 / 系统生成 -->
                <el-input v-if="f.type === 'readonly'" v-model="form[f.prop]" readonly
                  :placeholder="f.placeholder || '自动带出'" :class="f.mono ? 'mono-input' : ''" />

                <!-- R5 单行输入 -->
                <el-input v-else-if="f.type === 'text'" v-model="form[f.prop]"
                  :maxlength="f.maxlength" :class="[f.narrow ? 'narrow-input' : '', f.uppercase ? 'upper-input' : '']"
                  :placeholder="f.tip || ''" clearable
                  @blur="onTextBlur(f)" @input="onTextInput(f)" />

                <!-- R6 长文本 -->
                <el-input v-else-if="f.type === 'textarea'" v-model="form[f.prop]" type="textarea"
                  :rows="f.rows || 2" :maxlength="f.maxlength" resize="none" />

                <!-- R1 普通下拉（值域 ≤4） -->
                <el-select v-else-if="f.type === 'select'" v-model="form[f.prop]" placeholder="请选择"
                  style="width:100%" @change="(v) => onDictSelect(f, v)">
                  <el-option v-for="o in dict[f.dictKey] || []" :key="o.dictCode" :label="o.dictName"
                    :value="o.dictCode" />
                </el-select>

                <!-- R3 可检索下拉（值域 >5） -->
                <DictSelect v-else-if="f.type === 'search-select'" v-model="form[f.prop]"
                  :options="dict[f.dictKey] || []" :match-extra="f.matchExtra || ''"
                  :placeholder="'请选择' + f.label" @change="(o) => onDictSelect(f, form[f.prop], o)" />

                <!-- R1 开关 -->
                <div v-else-if="f.type === 'switch'" class="switch-wrap">
                  <el-switch :model-value="form.hideFlag" :active-value="1" :inactive-value="0"
                    active-text="是" inactive-text="否" @change="onHideChange" />
                  <span class="switch-tip">{{ form.hideFlag === 1
                    ? '是 — 不在「选择单位」中显示'
                    : '否 — 在「选择单位」中可见' }}</span>
                </div>

                <div v-if="f.tip && f.type !== 'text'" class="field-tip">{{ f.tip }}</div>
              </el-form-item>
            </template>
          </div>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save(false)">保存</el-button>
        <el-button type="primary" plain :loading="saving" @click="save(true)">保存并继续新增</el-button>
      </template>
    </el-dialog>

    <!-- 详情（820px 只读） -->
    <el-dialog v-model="detailVisible" title="单位详情" width="820px" class="unit-detail-dlg">
      <el-descriptions :column="2" border size="small" class="detail-desc">
        <el-descriptions-item v-for="f in FIELDS" :key="f.prop" :label="f.label">
          <span :class="f.mono ? 'mono' : ''">{{ displayDetail(f) }}</span>
        </el-descriptions-item>
      </el-descriptions>
      <template #footer><el-button @click="detailVisible = false">关闭</el-button></template>
    </el-dialog>

    <!-- 确认（420px） -->
    <el-dialog v-model="confirmVisible" :title="confirm.title" width="420px" class="unit-confirm-dlg">
      <div class="confirm-body">
        <p>{{ confirm.text }}</p>
        <ul v-if="confirm.names?.length"><li v-for="(n, idx) in confirm.names" :key="idx">{{ n }}</li></ul>
        <p v-if="confirm.extra" class="confirm-extra">{{ confirm.extra }}</p>
      </div>
      <template #footer>
        <el-button @click="confirmVisible = false">取消</el-button>
        <el-button type="primary" :loading="confirming" @click="runConfirm">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import DictSelect from '@/components/unit/DictSelect.vue'
import { unitApi, dictCached, pinyinInitials } from '@/utils/unit'
import { GROUPS, FIELDS, QUERY_FIELDS, COLUMNS, emptyForm, payload } from './unitConfig'

const tableRef = ref()
const formRef = ref()
const dict = ref({})
const query = reactive({})
const selected = ref([])
const total = ref(0)
const editVisible = ref(false)
const detailVisible = ref(false)
const isCreate = ref(true)
const form = reactive(emptyForm())
const current = ref(null)
const saving = ref(false)
const alphabetTouched = ref(false)

const fieldsOf = (g) => FIELDS.filter((f) => f.group === g)
const isRequired = (f) => !!f.required

const rules = computed(() => {
  const r = {}
  FIELDS.forEach((f) => {
    const arr = []
    if (f.required) arr.push({ required: true, message: `请填写${f.label}`, trigger: 'blur' })
    if (f.maxlength) arr.push({ max: f.maxlength, message: `${f.label}不能超过 ${f.maxlength} 字`, trigger: 'blur' })
    if (f.pattern) arr.push({ pattern: new RegExp(f.pattern), message: `${f.label}格式不正确`, trigger: 'blur' })
    if (arr.length) r[f.prop] = arr
  })
  return r
})

onMounted(async () => {
  try { dict.value = await dictCached() || {} } catch (e) { dict.value = {} }
})

async function fetch(params) {
  const req = { current: params.pageNum || 1, size: params.pageSize || 20 }
  QUERY_FIELDS.forEach((f) => {
    const v = query[f.prop]
    if (v !== '' && v != null) req[f.prop] = v
  })
  // 列头双击筛选由 ProTable 写入 params，后端同名条件直接透传
  ;['name', 'organizationCode', 'creditCode', 'organizationType', 'areaCode', 'hideFlag', 'industryCategoryId']
    .forEach((k) => {
      const v = params[k]
      if (v !== '' && v != null && req[k] == null) req[k] = v
    })
  const res = await unitApi.page(req)
  total.value = Number(res?.total || 0)
  return { records: res?.records || [], total: total.value }
}

function doSearch() { tableRef.value?.load() }
function resetQuery() { Object.keys(query).forEach((k) => delete query[k]); doSearch() }
function onTableSelect(v) { selected.value = v }

// ---------------- 联动 ----------------
function findOption(f, v) {
  const valueKey = f.dictKey === 'area' ? 'areaCode' : 'dictCode'
  return (dict.value[f.dictKey] || []).find((o) => String(o[valueKey]) === String(v))
}
function onDictSelect(f, v, explicit) {
  if (f.type === 'search-select' || f.type === 'select') {
    const opt = explicit || findOption(f, v) || {}
    if (f.pair) {
      const paired = FIELDS.find((x) => x.prop === f.pair)
      if (f.pair === 'areaCode') form.areaCode = opt.areaCode || ''
      else if (paired?.type === 'readonly') form[f.pair] = opt.dictId || opt.dictName || ''
    }
  }
  if (f.prop === 'hideFlag') form.hideFlagName = v === 1 ? '是' : '否'
}
function onHideChange(v) { form.hideFlag = v; form.hideFlagName = v === 1 ? '是' : '否' }
function onTextInput(f) {
  if (f.uppercase) form[f.prop] = String(form[f.prop] || '').toUpperCase()
  if (f.prop === 'alphabet') alphabetTouched.value = true
}
function onTextBlur(f) {
  if (f.prop === 'name' && form.name && !alphabetTouched.value && !form.alphabet) {
    form.alphabet = pinyinInitials(form.name)
  }
  if (f.uppercase) form[f.prop] = String(form[f.prop] || '').toUpperCase()
}
function onEditClosed() {
  // 保存并继续新增时由 save() 负责重置；关闭弹窗时清理校验态
  formRef.value?.clearValidate?.()
}

// ---------------- 新增 / 编辑 / 详情 ----------------
function openCreate() {
  isCreate.value = true
  Object.assign(form, emptyForm())
  alphabetTouched.value = false
  editVisible.value = true
  nextTick(() => formRef.value?.clearValidate?.())
}
function openEdit(row) {
  isCreate.value = false
  Object.assign(form, emptyForm(), row)
  form.hideFlag = Number(row.hideFlag || 0)
  alphabetTouched.value = !!form.alphabet
  current.value = row
  editVisible.value = true
  nextTick(() => formRef.value?.clearValidate?.())
}
function openDetail(row) { current.value = row; detailVisible.value = true }
function displayDetail(f) {
  const v = current.value?.[f.prop]
  if (f.prop === 'hideFlag') return current.value?.hideFlagName || (Number(v) === 1 ? '是' : '否')
  return v === '' || v == null ? '-' : v
}

async function save(keepOpen) {
  if (saving.value) return
  let valid = false
  try { valid = await formRef.value.validate() } catch (e) { valid = false }
  if (!valid) {
    ElMessage.warning('请检查标红的必填项与格式')
    return
  }
  saving.value = true
  try {
    const body = payload(form)
    const res = isCreate.value ? await unitApi.create(body) : await unitApi.update(body)
    ElMessage.success(`保存成功，单位编码 ${res?.organizationCode || form.organizationCode || ''}`)
    if (keepOpen) {
      const keepOrgType = form.organizationType
      Object.assign(form, emptyForm())
      form.organizationType = keepOrgType
      alphabetTouched.value = false
      isCreate.value = true
    } else {
      editVisible.value = false
    }
    doSearch()
  } catch (e) {
    const fields = e.fieldErrors || e.data?.fieldErrors || {}
    const field = Object.keys(fields)[0]
    if (field) {
      nextTick(() => {
        const el = document.querySelector(`.unit-edit-dlg [data-field="${field}"]`)
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el?.querySelector('input,textarea')?.focus()
      })
    }
    ElMessage.error(e.message || '保存失败')
  } finally { saving.value = false }
}

// ---------------- 删除 / 批量隐藏 ----------------
const confirmVisible = ref(false)
const confirming = ref(false)
const confirm = reactive({ title: '', text: '', names: [], extra: '', action: null })

function askDelete(row) {
  confirm.title = '删除单位'
  confirm.text = `确认删除单位「${row.name}」？`
  confirm.names = [`${row.organizationCode} · ${row.name}`]
  confirm.extra = '若该单位已被体检登记引用，将提示改为隐藏，不会静默删除。'
  confirm.action = () => unitApi.remove(row.organizationArchivesId)
  confirmVisible.value = true
}
function askBatchHide(flag) {
  confirm.title = flag === 1 ? '批量隐藏单位' : '批量取消隐藏'
  confirm.text = `确认将选中的 ${selected.value.length} 家单位${flag === 1 ? '隐藏' : '取消隐藏'}？`
  confirm.names = selected.value.slice(0, 3).map((r) => r.name)
  confirm.extra = selected.value.length > 3 ? `……等共 ${selected.value.length} 家` : ''
  confirm.action = () => unitApi.hide(selected.value.map((r) => r.organizationArchivesId), flag, flag === 1 ? '是' : '否')
  confirmVisible.value = true
}
async function runConfirm() {
  if (confirming.value) return
  confirming.value = true
  try {
    const res = await confirm.action()
    ElMessage.success(res?.message || '操作成功')
    confirmVisible.value = false
    doSearch()
  } catch (e) {
    ElMessage.error(e.message || '操作失败')
    if (e.code === '40900' || e.code === '409') confirmVisible.value = false
  } finally { confirming.value = false }
}
</script>
<style scoped>
.unit-page { padding: 12px 16px 28px; overflow-x: hidden; }
.topbar { position: sticky; top: 0; z-index: 20; background: #fff; border-bottom: 1px solid #e5e7eb;
  padding: 10px 16px; font-size: 13px; color: #64748b; display: flex; gap: 8px; align-items: center; }
.topbar b { color: #0f2744; }
.topbar .sep { color: #cbd5e1; }
.title-row { display: flex; align-items: baseline; gap: 12px; margin: 14px 0 10px; }
.title-row h2 { margin: 0; font-size: 20px; font-weight: 700; color: #0f2744; }
.subtitle { color: #64748b; font-size: 13px; }
.query-card, .list-card { border: 1px solid #e5e7eb; border-radius: 8px; }
.card-title { font-size: 13px; color: #475569; font-weight: 600; margin-bottom: 10px; }
.query-form { gap: 2px 0; }
.list-toolbar { display: flex; align-items: center; gap: 10px; padding: 2px 0 12px; }
.toolbar-stat { margin-left: auto; display: flex; gap: 18px; color: #64748b; font-size: 13px; }
.toolbar-stat b { color: #0f2744; }
.mono, .mono-input :deep(input) { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.unit-name { font-weight: 600; color: #1e293b; }
.unit-alpha { font-size: 11px; color: #94a3b8; margin-top: 2px; }
.footer-note { margin-top: 12px; font-size: 12px; color: #94a3b8; line-height: 1.7; }
.list-card :deep(.el-table__body-wrapper) { max-height: 520px; overflow-y: auto; }
.list-card :deep(.el-table__header-wrapper) { position: sticky; top: 0; z-index: 3; background: #fff; }
:deep(.unit-edit-dlg) .el-dialog__body { padding: 6px 20px 12px; }
.field-group { margin: 12px 0 16px; }
.group-title { font-size: 14px; font-weight: 600; color: #0f2744; display: flex; align-items: center; gap: 8px;
  border-bottom: 1px solid #eef2f7; padding-bottom: 8px; margin-bottom: 12px; }
.group-bar { width: 3px; height: 15px; background: #2563eb; border-radius: 2px; }
.field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 20px; row-gap: 2px; }
.span-2 { grid-column: 1 / -1; }
.field-grid :deep(.el-form-item) { margin-bottom: 14px; }
.field-grid :deep(.el-form-item__error) { position: static; padding-top: 2px; line-height: 1.2; }
.req::before { content: '*'; color: #ef4444; margin-right: 3px; }
.narrow-input { width: 132px !important; }
.field-tip { font-size: 11px; color: #94a3b8; line-height: 1.4; }
.switch-wrap { display: flex; align-items: center; gap: 14px; }
.switch-tip { font-size: 12px; color: #64748b; }
.detail-desc :deep(.el-descriptions__label) { width: 130px; }
.confirm-body p { margin: 0 0 10px; font-size: 14px; color: #334155; }
.confirm-body ul { margin: 0 0 10px; padding-left: 20px; color: #475569; font-size: 13px; }
.confirm-extra { color: #94a3b8 !important; font-size: 12px !important; }
</style>
