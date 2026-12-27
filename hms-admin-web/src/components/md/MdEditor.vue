<template>
  <el-drawer :model-value="visible" :size="drawerSize" direction="rtl" :with-header="false"
    :close-on-click-modal="false" class="md-editor"
    @update:model-value="v => !v && $emit('cancel')">
    <div class="drawer-shell">
      <!-- 抽屉头：标题 + 编码 + 只读说明 -->
      <header class="drawer-head">
        <div class="head-main">
          <div class="head-title">
            <span>{{ isCreate ? '新增' : '编辑' }}{{ title }}</span>
            <el-tag v-if="!isCreate" type="info" effect="plain" size="small" class="code-tag">{{ row?.[codeKey] || '-' }}</el-tag>
          </div>
          <div class="head-sub">
            {{ config.details
              ? '主从同屏：左主信息 + 右明细，一次事务提交；支持多选添加、去重、拖拽排序、独立定价，保存失败整体回滚。'
              : '编码自动生成且全局唯一，名称同院区唯一；字段按控件判定规则（R1~R7）生成，审计字段只读。' }}
          </div>
        </div>
        <el-button text :icon="Close" class="close-btn" title="关闭（Esc）" @click="$emit('cancel')" />
      </header>

      <div class="drawer-body" :class="{ 'has-detail': !!config.details }">
        <!-- 左：主信息（按分组，两列栅格） -->
        <section class="main-pane">
          <div v-for="g in config.groups" :key="g.title" class="form-group">
            <div class="group-title">{{ g.title }}</div>
            <el-form label-position="top" size="default" class="group-form" @submit.prevent>
              <el-row :gutter="18">
                <template v-for="f in g.fields" :key="f.prop">
                  <el-col v-if="visibleField(f)" :span="colSpan(f)">
                    <el-form-item :label="f.label" :required="!!f.required">
                      <!-- R7 编码：新增自动、可改写；编辑只读 -->
                      <el-input v-if="f.type === 'code'" v-model="form[f.prop]" :disabled="!isCreate && !f.alwaysEditable"
                        :maxlength="30" placeholder="保存前自动生成，允许手工改写">
                        <template #append><el-button :disabled="!isCreate" @click="genCode">重取</el-button></template>
                      </el-input>
                      <!-- R1 固定值域 ≤5 -->
                      <el-select v-else-if="f.type === 'select'" v-model="form[f.prop]" style="width:100%"
                        :filterable="f.filterable" clearable :placeholder="`请选择${f.label}`">
                        <el-option v-for="o in optionsOf(f)" :key="String(o.value)" :label="o.label" :value="o.value" />
                      </el-select>
                      <!-- R2 可检索下拉（>5 条 / 远程） -->
                      <el-select v-else-if="f.type === 'remote'" v-model="form[f.prop]" filterable remote clearable
                        :remote-method="remoteDoctors" :loading="remoteLoading" style="width:100%" placeholder="按姓名/工号检索">
                        <el-option v-for="o in doctorList" :key="o.id" :label="`${o.name}（${o.jobNo || o.id}）`" :value="o.id" />
                      </el-select>
                      <!-- R1 开关 -->
                      <el-switch v-else-if="f.type === 'switch'" :model-value="bool(form[f.prop])"
                        @update:model-value="v => form[f.prop] = v ? 1 : 0"
                        inline-prompt active-text="是" inactive-text="否" />
                      <!-- R3 整数短框 1/9 -->
                      <el-input-number v-else-if="f.type === 'number'" v-model="form[f.prop]" :min="f.min ?? 0"
                        :max="f.max ?? 99999" :precision="0" :step="1" style="width:120px" />
                      <!-- decimal 两位小数 -->
                      <el-input-number v-else-if="f.type === 'decimal'" v-model="form[f.prop]" :min="f.min ?? 0"
                        :precision="2" :step="0.1" :disabled="f.readonlyWhen?.(form)" style="width:170px"
                        @change="v => f.onChange?.(v, form, detailSum)" />
                      <!-- R4 长文本（底部整行） -->
                      <el-input v-else-if="f.type === 'textarea'" v-model="form[f.prop]" type="textarea"
                        :rows="f.rows || 3" :maxlength="f.maxlength || 500" show-word-limit />
                      <!-- R5 普通输入 -->
                      <el-input v-else v-model="form[f.prop]" :maxlength="f.maxlength || 100"
                        :disabled="!!f.readonly" :placeholder="f.placeholder || ''" @blur="onBlur(f)" />
                      <span v-if="f.hint" class="field-hint">{{ f.hint }}</span>
                    </el-form-item>
                  </el-col>
                </template>
              </el-row>
            </el-form>
          </div>

          <!-- 结果类型=选项：可选项维护小表格 -->
          <div v-if="module === 'item' && String(form.resultType) === '4'" class="form-group">
            <div class="group-title">可选项维护（结果类型 = 选项）</div>
            <el-table :data="options" border size="small" class="mb8">
              <el-table-column label="选项值" width="200">
                <template #default="s"><el-input v-model="s.row.optionValue" size="small" /></template>
              </el-table-column>
              <el-table-column label="选项说明" min-width="180">
                <template #default="s"><el-input v-model="s.row.optionLabel" size="small" /></template>
              </el-table-column>
              <el-table-column label="是否默认" width="100">
                <template #default="s"><el-switch :model-value="s.row.defaultFlag === 1"
                  @update:model-value="v => { options.forEach(x => x.defaultFlag = 0); s.row.defaultFlag = v ? 1 : 0 }" /></template>
              </el-table-column>
              <el-table-column label="操作" width="80">
                <template #default="s"><el-button link type="danger" size="small" @click="options.splice(s.$index, 1)">删除</el-button></template>
              </el-table-column>
            </el-table>
            <el-button size="small" :icon="Plus" @click="options.push({ optionValue: '', optionLabel: '', defaultFlag: 0, sortNo: options.length + 1 })">添加选项</el-button>
          </div>

          <!-- 汇总区 -->
          <div v-if="config.details" class="sum-box">
            <template v-if="module === 'combo'">
              <span>明细合计（原价）：<b>{{ money(detailSum) }}</b></span>
              <span>价格方式：<b>{{ String(form.priceMode) === '1' ? '明细汇总（只读实时重算）' : '手工定价' }}</b></span>
              <span v-if="String(form.priceMode) === '2'" class="warn">手工定价须填写定价说明（备注）</span>
            </template>
            <template v-else>
              <span>原价合计：<b>{{ money(detailSum) }}</b></span>
              <span>套餐价：<b>{{ money(form.packagePrice) }}</b></span>
              <span>折扣：<b>{{ discountText }}</b></span>
            </template>
          </div>
        </section>

        <!-- 右：明细可编辑表格 -->
        <section v-if="config.details" class="detail-pane">
          <div class="group-title">
            组合项目明细 · {{ config.details.mode === 'item' ? '体检项目' : '组合项目' }}
            <el-tag type="info" size="small">共 {{ details.length }} 行</el-tag>
          </div>
          <div class="detail-toolbar">
            <el-button type="primary" size="small" :icon="Plus" @click="pickerVisible = true">
              {{ config.details.mode === 'item' ? '添加体检项目' : '添加组合项目' }}
            </el-button>
            <el-button size="small" :icon="Delete" :disabled="!detailSelected.length" @click="removeChecked">批量删除</el-button>
            <el-select v-model="deptFilter" size="small" clearable filterable placeholder="按科室筛选" style="width:140px">
              <el-option v-for="o in deptOptions" :key="o.code" :label="o.name" :value="o.code" />
            </el-select>
            <el-button size="small" @click="toggleAll">{{ allChecked ? '取消全选' : '全选' }}</el-button>
          </div>
          <el-alert v-if="!details.length" type="warning" :closable="false" class="mb8"
            title="至少 1 条明细才能保存" description="保存按钮已置灰，请先从选择器添加明细。" />
          <el-table :data="shownDetails" border stripe size="small" height="calc(100vh - 330px)" row-key="_rid"
            @selection-change="v => detailSelected = v" :row-class-name="highlightRow">
            <el-table-column type="selection" width="42" />
            <el-table-column label="序号" width="54">
              <template #default="s"><span class="drag-handle" draggable="true"
                @dragstart="dragStart(s.row)" @dragover.prevent @drop="dragDrop(s.row)">☰ {{ s.$index + 1 }}</span></template>
            </el-table-column>
            <el-table-column :prop="config.details.codeProp" label="编码" width="112" />
            <el-table-column :prop="config.details.nameProp" :label="config.details.mode === 'item' ? '项目名称' : '组合名称'" min-width="130" />
            <el-table-column prop="deptName" label="所属科室" width="96" />
            <el-table-column v-if="config.details.mode === 'item'" prop="unit" label="单位" width="70" />
            <el-table-column label="单价" width="126" align="right">
              <template #default="s">
                <el-input-number v-model="s.row.unitPrice" :min="0" :precision="2" size="small" style="width:104px"
                  @change="v => { s.row.priceOverride = Number(v) !== Number(s.row.masterPrice) ? 1 : 0; recalc() }" />
                <el-tag v-if="s.row.priceOverride === 1" type="warning" size="small" class="ml4">独立定价</el-tag>
                <el-tooltip v-if="s.row.priceChanged" content="主表价已变更，可一键同步最新价" placement="top">
                  <el-button link type="warning" size="small" @click="syncOne(s.row)">同步最新价</el-button>
                </el-tooltip>
              </template>
            </el-table-column>
            <el-table-column label="数量" width="86">
              <template #default="s"><el-input-number v-model="s.row.qty" :min="1" :max="99" :precision="0" size="small"
                style="width:70px" @change="recalc" /></template>
            </el-table-column>
            <el-table-column label="小计" width="104" align="right">
              <template #default="s"><span class="money-cell">{{ money(lineSum(s.row)) }}</span></template>
            </el-table-column>
            <el-table-column :label="module === 'combo' ? '默认勾选' : '可选'" width="80">
              <template #default="s"><el-switch :model-value="bool(module === 'combo' ? s.row.defaultFlag : s.row.optionalFlag)"
                @update:model-value="v => s.row[module === 'combo' ? 'defaultFlag' : 'optionalFlag'] = v ? 1 : 0" /></template>
            </el-table-column>
            <el-table-column label="排序" width="60">
              <template #default="s"><el-button link size="small" @click="moveRow(s.$index, -1)" title="Alt+↑">↑</el-button>
                <el-button link size="small" @click="moveRow(s.$index, 1)" title="Alt+↓">↓</el-button></template>
            </el-table-column>
            <el-table-column label="操作" width="66" fixed="right">
              <template #default="s"><el-button link type="danger" size="small" @click="removeRow(s.row)">删除</el-button></template>
            </el-table-column>
          </el-table>
          <div class="detail-foot">小计 = 单价 × 数量（两位小数）；行拖拽或 ↑↓ 调整排序，序号自动重排</div>
        </section>
      </div>

      <!-- 抽屉底：审计信息 + 操作 -->
      <footer class="drawer-foot">
        <div class="audit-inline">
          <template v-if="!isCreate">
            <span>创建人：{{ form.creator || '-' }}</span>
            <span>创建时间：{{ form.createTime || '-' }}</span>
            <span>修改人：{{ form.modifier || '-' }}</span>
            <span>修改时间：{{ form.modifyTime || '-' }}</span>
          </template>
          <span v-else class="tip">新建记录保存后生成创建人/创建时间</span>
        </div>
        <div class="foot-btns">
          <el-button @click="$emit('cancel')">取消</el-button>
          <el-button type="primary" :loading="saving" :disabled="config.details && !details.length" @click="doSave(false)">保存</el-button>
          <el-button type="primary" plain :loading="saving" :disabled="config.details && !details.length"
            @click="doSave(true)">保存并继续新增</el-button>
        </div>
      </footer>
    </div>

    <MdPicker :visible="pickerVisible" :mode="config.details?.mode || 'item'"
      :exclude="details.map(d => d[config.details?.codeProp])" :dept-options="deptOptions"
      @cancel="pickerVisible = false" @confirm="addPicked" />
  </el-drawer>
</template>
<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Delete, Close } from '@element-plus/icons-vue'
import MdPicker from './MdPicker.vue'
import { mdApi, money, DICT } from '@/utils/md'
import { logAction } from '@/utils/v2'
import { pinyinInitials } from '@/utils/pinyin'

const props = defineProps({
  visible: Boolean,
  module: { type: String, required: true },
  title: String,
  config: { type: Object, required: true },
  codeKey: String,
  nameKey: String,
  row: { type: Object, default: null },
  copyFrom: { type: Object, default: null },
  deptOptions: { type: Array, default: () => [] }
})
const emit = defineEmits(['cancel', 'saved'])

const isCreate = computed(() => !props.row)
// 抽屉宽度：主从同屏给足宽度，单表维护走 720px 窄抽屉
const drawerSize = computed(() => (props.config.details ? 'min(1600px, 92vw)' : 'min(720px, 94vw)'))
// 栅格：长文本整行，其余两列
const colSpan = (f) => (f.type === 'textarea' || f.span === 24 ? 24 : 12)
const form = reactive({})
const details = ref([])
const options = ref([])
const saving = ref(false)
const pickerVisible = ref(false)
const detailSelected = ref([])
const deptFilter = ref('')
const allChecked = ref(false)
const doctorList = ref([])
const remoteLoading = ref(false)
let rid = 0

// 科室类字段存的是 id，下拉项是 code：编辑历史数据时要回显名称，避免露出雪花 ID
const DEPT_NAME_PROP = { deptId: 'deptName', execDeptId: 'execDeptName' }
function optionsOf(f) {
  let list
  if (f.options === 'dept') list = props.deptOptions.map((d) => ({ label: d.name, value: d.code }))
  else list = (DICT[f.options] || []).map(([value, label]) => ({ label, value }))
  const cur = form[f.prop]
  if (f.options === 'dept' && cur != null && cur !== '' && !list.some((o) => String(o.value) === String(cur))) {
    const nm = form[DEPT_NAME_PROP[f.prop]]
    list = [{ label: nm || `未匹配科室（ID ${cur}）`, value: cur }, ...list]
  }
  return list
}

const shownDetails = computed(() => deptFilter.value
  ? details.value.filter((d) => d.deptId === deptFilter.value)
  : details.value)
const detailSum = computed(() => details.value.reduce((s, r) => s + lineSum(r), 0))
const discountText = computed(() => detailSum.value > 0
  ? (Number(form.packagePrice || 0) / detailSum.value).toFixed(2) : '1.00')
const lineSum = (r) => Number(r.unitPrice || 0) * Number(r.qty || 1)
const bool = (v) => v === 1 || v === '1' || v === true

function visibleField(f) {
  if (!f.showWhen) return true
  try { return !!f.showWhen(form) } catch (e) { return true }
}
async function remoteDoctors(kw) {
  if (!kw) { doctorList.value = []; return }
  remoteLoading.value = true
  try { doctorList.value = await mdApi.doctorOptions(kw) } catch (e) { doctorList.value = [] }
  finally { remoteLoading.value = false }
}
function onBlur(f) {
  // 名称字段离开焦点即生成简码，避免用户未触碰拼音码字段时保存为空
  if (f.prop === props.nameKey && Object.prototype.hasOwnProperty.call(form, 'pinyinCode') && !form.pinyinCode) {
    form.pinyinCode = pinyinInitials(form[props.nameKey])
  }
  if (f.autogen === 'shortCode' && !form[f.prop]) form[f.prop] = String(form[props.nameKey] || '').slice(0, 8)
  if (f.autogen === 'pinyinCode' && !form[f.prop]) form[f.prop] = pinyinInitials(form[props.nameKey])
}

function defaults() {
  return {
    statusFlag: 1, fingerprintFlag: 1, faceFlag: 1, allowDiscount: 1,
    sortNo: 10, sexFlag: '0', marriageFlag: '0', priceMode: '1',
    categoryFlag: '1', resultType: '2', itemTypeFlag: '1', specimenType: '1',
    physicalTypeFlag: '1', packageType: '1', discount: 1,
    price: 0, comboPrice: 0, packagePrice: 0, originalPrice: 0,
    refLow: null, refHigh: null
  }
}
function resetForm(keepContext = false) {
  const ctxKeep = keepContext ? {
    deptId: form.deptId, categoryFlag: form.categoryFlag, execDeptId: form.execDeptId,
    physicalTypeFlag: form.physicalTypeFlag, packageType: form.packageType, sexFlag: form.sexFlag
  } : {}
  Object.keys(form).forEach((k) => delete form[k])
  Object.assign(form, defaults(), ctxKeep)
  // 按字段类型补默认值
  for (const g of props.config.groups) for (const f of g.fields) {
    if (form[f.prop] == null || form[f.prop] === '') {
      if (f.type === 'number') form[f.prop] = f.default ?? 10
      else if (f.type === 'decimal') form[f.prop] = f.default ?? 0
      else if (f.type === 'switch') form[f.prop] = f.default ?? 1
      else if (f.type === 'select') form[f.prop] = f.default ?? (f.options === 'dept' ? '' : '0')
      else form[f.prop] = ''
    }
  }
  details.value = []
  options.value = []
  detailSelected.value = []
}

async function genCode() {
  try {
    const r = await mdApi.nextCode(props.module)
    form[props.codeKey] = r.code
    ElMessage.success(`已生成编码 ${r.code}（可手工改写，保存前做全局唯一校验）`)
  } catch (e) { ElMessage.error(e?.message || '编码生成失败') }
}

async function open() {
  resetForm(false)
  if (isCreate.value) {
    if (props.copyFrom) {
      const skip = new Set(['id', props.codeKey, 'creator', 'createTime', 'modifier', 'modifyTime',
        'referencedCount', 'itemCount', 'priceSum', 'packageCount', 'comboCount', 'originalPriceCalc'])
      Object.keys(props.copyFrom).forEach((k) => { if (!skip.has(k)) form[k] = props.copyFrom[k] })
      form[props.nameKey] = ''
    }
    await genCode()
  } else {
    const code = props.row[props.codeKey]
    try {
      const d = await mdApi.detail(props.module, code)
      Object.assign(form, d.main || {})
      if (props.config.details) {
        details.value = (d.details || []).map((x) => ({ ...x, _rid: ++rid }))
        recalc()
      }
      try {
        const opts = JSON.parse(form.optionsJson || '[]')
        options.value = Array.isArray(opts) ? opts : []
      } catch (e) { options.value = [] }
    } catch (e) { ElMessage.error(e?.message || '详情加载失败') }
  }
  logAction(`md-${props.module}`, 'md.editor.open', `${isCreate.value ? '新增' : '编辑'}${props.title}`)
}
watch(() => props.visible, (v) => { if (v) open() })

// ===== 明细维护 =====
function addPicked(rows) {
  const cfg = props.config.details
  let dup = 0
  for (const r of rows) {
    if (details.value.some((d) => d[cfg.codeProp] === r.code)) { dup++; continue }
    details.value.push({
      _rid: ++rid, [cfg.codeProp]: r.code, [cfg.nameProp]: r.name,
      deptId: r.deptId, deptName: r.deptName, unit: r.unit || '',
      unitPrice: Number(r.price || 0), masterPrice: Number(r.price || 0),
      qty: 1, priceOverride: 0, defaultFlag: 1, optionalFlag: 0,
      sortNo: details.value.length + 1, priceChanged: false
    })
  }
  if (dup) ElMessage.warning(`已拦截 ${dup} 个重复项目（该项目已在组合中）`)
  pickerVisible.value = false
  recalc()
}
function removeRow(r) { details.value = details.value.filter((x) => x._rid !== r._rid); recalc() }
function removeChecked() {
  const ids = new Set(detailSelected.value.map((x) => x._rid))
  details.value = details.value.filter((x) => !ids.has(x._rid)); recalc()
}
function toggleAll() {
  allChecked.value = !allChecked.value
  detailSelected.value = allChecked.value ? [...shownDetails.value] : []
}
function moveRow(index, delta) {
  const list = shownDetails.value
  const target = list[index + delta]
  if (!target) return
  const from = details.value.findIndex((x) => x._rid === list[index]._rid)
  const to = details.value.findIndex((x) => x._rid === target._rid)
  const moved = details.value.splice(from, 1)[0]
  details.value.splice(to, 0, moved)
  recalc()
}
let dragRow = null
function dragStart(r) { dragRow = r }
function dragDrop(r) {
  if (!dragRow || dragRow._rid === r._rid) return
  const from = details.value.findIndex((x) => x._rid === dragRow._rid)
  const to = details.value.findIndex((x) => x._rid === r._rid)
  const moved = details.value.splice(from, 1)[0]
  details.value.splice(to, 0, moved)
  dragRow = null
  recalc()
}
function highlightRow({ row }) { return row.priceChanged ? 'row-price-changed' : '' }
async function syncOne(r) {
  r.unitPrice = Number(r.masterPrice || 0)
  r.priceOverride = 0
  r.priceChanged = false
  recalc()
  ElMessage.success('已同步主表最新价')
}
function recalc() {
  details.value.forEach((x, i) => { x.sortNo = i + 1 })
  if (props.module === 'combo' && String(form.priceMode) === '1') form.comboPrice = Number(detailSum.value.toFixed(2))
  if (props.module === 'package') {
    form.originalPrice = Number(detailSum.value.toFixed(2))
    form.discount = form.originalPrice > 0 ? Number((Number(form.packagePrice || 0) / form.originalPrice).toFixed(2)) : 1
  }
}

// ===== 保存 =====
function validate() {
  for (const g of props.config.groups) for (const f of g.fields) {
    if (f.required && !visibleField(f)) continue
    if (f.required && (form[f.prop] === '' || form[f.prop] == null)) {
      ElMessage.warning(`请填写「${f.label}」`); return false
    }
  }
  if (props.config.details && !details.value.length) { ElMessage.warning('至少添加 1 条明细才能保存'); return false }
  if (props.module === 'item' && String(form.resultType) === '1'
      && Number(form.refLow) > 0 && Number(form.refHigh) > 0 && Number(form.refLow) > Number(form.refHigh)) {
    ElMessage.warning('参考下限不能大于参考上限'); return false
  }
  if (props.module === 'combo' && String(form.priceMode) === '2' && !String(form.remark || '').trim()) {
    ElMessage.warning('手工定价必须填写定价说明（备注）'); return false
  }
  if (props.module === 'package' && Number(form.packagePrice) > detailSum.value) return 'async'
  return true
}
async function doSave(continueAdd) {
  const v = validate()
  if (v === false) return
  if (v === 'async') {
    try { await ElMessageBox.confirm('套餐价高于原价合计，是否仍要保存？', '价格确认', { type: 'warning' }) }
    catch (e) { return }
  }
  saving.value = true
  try {
    const main = { ...form }
    if (!isCreate.value) main.id = props.row.id
    if (props.module === 'item') main.optionsJson = JSON.stringify(options.value)
    const payload = props.config.details
      ? details.value.map((x) => ({
          [props.config.details.codeProp]: x[props.config.details.codeProp],
          qty: Number(x.qty || 1), unitPrice: Number(x.unitPrice || 0),
          priceOverride: x.priceOverride || 0, defaultFlag: x.defaultFlag || 0,
          optionalFlag: x.optionalFlag || 0, sortNo: x.sortNo
        })) : []
    const r = await mdApi.save(props.module, main, payload, `md-${props.module}`)
    logAction(`md-${props.module}`, 'md.editor.save', `${isCreate.value ? '新增' : '编辑'}${props.title} ${r.code}，明细 ${payload.length} 条`)
    ElMessage.success(`保存成功：${r.code}（主表 + ${payload.length} 条明细一次事务提交）`)
    emit('saved', { code: r.code, continueAdd })
    if (continueAdd) { resetForm(true); await genCode() }
  } catch (e) {
    ElMessage.error(e?.message || '保存失败（已整体回滚）')
  } finally { saving.value = false }
}
</script>
<style scoped lang="scss">
.mb8 { margin-bottom: 8px; }
.mb10 { margin-bottom: 10px; }
.ml4 { margin-left: 4px; }

/* 抽屉骨架：头/体/底三段，体独立滚动，底部操作常驻 */
.md-editor :deep(.el-drawer__body) { padding: 0; overflow: hidden; }
.drawer-shell { display: flex; flex-direction: column; height: 100%; background: #f5f6f9; }

.drawer-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding: 16px 22px 14px; background: #fff; border-bottom: 1px solid #ebedf2;
  box-shadow: 0 1px 2px rgba(17, 24, 39, .04); flex: none;
}
.head-title { display: flex; align-items: center; gap: 10px; font-size: 16px; font-weight: 600; color: #111827; }
.code-tag { font-weight: 400; }
.head-sub { margin-top: 6px; font-size: 12px; line-height: 1.6; color: #9ca3af; max-width: 900px; }
.close-btn { color: #9ca3af; }
.close-btn:hover { color: #1668dc; }

.drawer-body { flex: 1; min-height: 0; overflow: auto; padding: 16px 22px 20px; display: block; }
.drawer-body.has-detail { display: flex; gap: 16px; align-items: flex-start; }
.drawer-body.has-detail .main-pane { width: 44%; flex: none; }
.main-pane, .detail-pane { min-width: 0; }
.detail-pane { flex: 1; }
/* 窄屏：主信息与明细改为上下堆叠，避免两栏各挤压 */
@media (max-width: 1200px) {
  .drawer-body.has-detail { display: block; }
  .drawer-body.has-detail .main-pane { width: 100%; }
  .detail-pane { margin-top: 4px; }
}

/* 分组卡片 */
.form-group {
  background: #fff; border: 1px solid #eceef3; border-radius: 10px;
  padding: 14px 18px 2px; margin-bottom: 14px;
}
.group-title {
  display: flex; align-items: center; gap: 8px; margin-bottom: 12px;
  font-size: 13px; font-weight: 600; color: #1f2937;
  padding-left: 9px; border-left: 3px solid #1668dc; line-height: 1.2;
}
.group-form :deep(.el-form-item) { margin-bottom: 14px; }
.group-form :deep(.el-form-item__label) { font-size: 12px; color: #4b5563; padding-bottom: 4px; line-height: 1.4; }
.field-hint { display: block; font-size: 11px; color: #9ca3af; margin-top: 4px; }

/* 明细区 */
.detail-toolbar { display: flex; gap: 8px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; }
.detail-foot { font-size: 11px; color: #9ca3af; margin-top: 8px; }

/* 汇总条 */
.sum-box {
  display: flex; flex-wrap: wrap; gap: 16px; align-items: center;
  background: #f0f7ff; border: 1px solid #cfe3ff; border-radius: 8px;
  padding: 10px 14px; font-size: 12px; margin-bottom: 14px;
}
.sum-box b { color: #1668dc; }
.sum-box .warn { color: #d97706; }

/* 底部操作 */
.drawer-foot {
  flex: none; display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px 22px; background: #fff; border-top: 1px solid #ebedf2;
  box-shadow: 0 -1px 2px rgba(17, 24, 39, .04);
}
.audit-inline { display: flex; gap: 16px; font-size: 11px; color: #9ca3af; flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; }
.audit-inline > span { overflow: hidden; text-overflow: ellipsis; }
.audit-inline .tip { color: #b0b6c1; }
.foot-btns { display: flex; gap: 8px; flex: none; }
/* 窄屏（<900px）优先保证按钮一行，审计信息让位 */
@media (max-width: 900px) {
  .drawer-foot { justify-content: flex-end; }
  .audit-inline { display: none; }
}

.money-cell { font-family: Consolas, monospace; }
.drag-handle { cursor: grab; color: #6b7280; font-size: 11px; }
:deep(.row-price-changed) { background: #fffbeb; }
</style>
