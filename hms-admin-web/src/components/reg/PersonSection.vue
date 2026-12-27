<template>
  <section class="reg-card" data-section="person">
    <div class="card-head"><span class="head-bar" /><h3>人员信息（{{ unitLabel }}）</h3>
      <span class="head-tip">9 列栅格 · 控件按 R1~R7 判定 · 标签上置</span>
      <el-button link type="primary" size="small" class="optional-toggle" @click="showOptional = !showOptional">
        {{ showOptional ? '收起选填项' : '展开选填项' }}
        <span class="caret" :class="{ open: showOptional }">▾</span>
      </el-button>
    </div>
    <div class="card-body person-layout">
      <div class="person-fields">
      <div v-for="g in GROUPS" :key="g.key" class="field-group">
        <div class="group-label">{{ g.title }}</div>
        <div class="grid9">
          <div v-for="f in groupFields(g.key)" v-show="visible(f) && (isRequired(f) || showOptional)" :key="f.prop"
            class="field" :style="{ gridColumn: `span ${fieldSpan(f)}` }" :data-field="f.prop">
            <label class="field-label" :class="{ req: isRequired(f), long: f.rule === 'R4' }">{{ f.label }}</label>

            <!-- R7 只读回填 -->
            <div v-if="ctl(f) === 'readonly'" class="readonly-box" :title="form[f.prop] || ''">
              {{ form[f.prop] || f.placeholder || '—' }}</div>

            <!-- R6 日期 -->
            <el-date-picker v-else-if="ctl(f) === 'date'" v-model="form[f.prop]" type="date"
              value-format="YYYY-MM-DD" format="YYYY-MM-DD" placeholder="YYYY-MM-DD" class="w100"
              :disabled-date="f.prop === 'registerDate' ? disableOldDate : undefined"
              @change="onDateChange(f)" />

            <!-- R3 整数短框（1/9，禁小数禁负号、无步进） -->
            <el-input-number v-else-if="ctl(f) === 'int'" v-model="form[f.prop]" :min="f.min ?? 0"
              :max="f.max ?? 9999" :precision="0" :step="1" :controls="false" class="w100 int-input"
              :placeholder="f.label" />

            <!-- R1 值域 2 项：单选组 -->
            <el-radio-group v-else-if="ctl(f) === 'radio'" v-model="form[f.prop]" class="radio-row">
              <el-radio v-for="o in options(f)" :key="o.itemCode" :value="o.itemCode">{{ o.itemName }}</el-radio>
            </el-radio-group>

            <!-- R1 普通下拉 / R2 可检索下拉（含远程） -->
            <el-select v-else-if="ctl(f) === 'select' || ctl(f) === 'searchSelect'"
              v-model="form[f.prop]" class="w100" :style="{ width: selectWidth(f) }" :placeholder="`请选择${f.label}`"
              :filterable="ctl(f) === 'searchSelect'" :remote="!!f.remote" :remote-method="f.remote ? (q) => remoteQuery(f, q) : undefined"
              :loading="remoteLoading[f.prop]" clearable @change="onSelectChange(f)">
              <el-option v-for="o in options(f)" :key="o.itemCode" :label="o.itemName"
                :value="o.itemCode" :disabled="o.available === false">
                <span>{{ o.itemName }}</span>
                <span v-if="o.available === false" class="opt-tip">无可用时段</span>
              </el-option>
            </el-select>

            <!-- R4 长文本（整行、区块底部、字数计数） -->
            <el-input v-else-if="ctl(f) === 'textarea'" v-model="form[f.prop]" type="textarea"
              :rows="f.rows || 2" :maxlength="f.maxlength" :show-word-limit="!!f.showCount || true"
              :placeholder="`请输入${f.label}`" class="textarea-box" resize="none" />

            <!-- R5 普通输入 -->
            <el-input v-else v-model="form[f.prop]" :maxlength="f.maxlength || undefined"
              :placeholder="f.placeholder || `请输入${f.label}`" class="w100"
              @blur="onInputBlur(f)" @change="onInputChange(f)" />

            <div v-if="errors[f.prop]" class="field-error">{{ errors[f.prop] }}</div>
          </div>
        </div>
      </div>
      </div>

      <!-- 人员信息栏右上角：身份证读卡照 + 现场摄像头照片 -->
      <div class="person-photos">
        <div class="person-photo-item">
          <div class="photo-cap">身份证读卡照</div>
          <div class="photo-frame">
            <img v-if="form.idcardPhoto" :src="form.idcardPhoto" alt="身份证读卡照" />
            <div v-else class="photo-empty">尚未读卡</div>
          </div>
          <div class="photo-meta">{{ form.idcardPhoto ? '已保存' : '未采集' }}</div>
          <el-button link type="primary" size="small" @click="emit('read-card')">读卡获取</el-button>
        </div>
        <div class="person-photo-item">
          <div class="photo-cap">现场摄像头照片</div>
          <div class="photo-frame">
            <img v-if="form.sitePhoto" :src="form.sitePhoto" alt="现场照片" />
            <div v-else class="photo-empty">尚未拍照</div>
          </div>
          <div class="photo-meta">{{ form.sitePhoto ? '已保存' : '未采集' }}</div>
          <el-button link type="primary" size="small" @click="emit('open-camera')">打开摄像头</el-button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { reactive, ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { GROUPS, FIELDS, resolveControl } from '@/views/register/regConfig'
import { regApi } from '@/utils/reg'
import { pinyinInitials } from '@/utils/pinyin'

/** 默认只展示红色必填项，选填项按需展开 */
const showOptional = ref(false)

const props = defineProps({
  form: { type: Object, required: true },
  dictMap: { type: Object, default: () => ({}) },
  config: { type: Object, default: () => ({}) },
  errors: { type: Object, default: () => ({}) },
  unitMode: { type: Boolean, default: false }
})
const emit = defineEmits(['area-change', 'physical-type-change', 'sex-change', 'date-change', 'read-card', 'open-camera'])

/** M3 规则：一行三个普通字段；整数占一列、长文本整行；标签统一上置。 */
function fieldSpan(f) {
  if (f.rule === 'R4' || f.type === 'textarea') return 9
  if (f.rule === 'R3') return 1
  return 3
}
/** 下拉框宽度 = 值域中最长字符数 + 3 个字符（约 14px/字），限制在 140~340px。 */
function selectWidth(f) {
  const list = options(f) || []
  const max = list.reduce((n, o) => Math.max(n, String(o.itemName || '').length), 6)
  return `${Math.max(140, Math.min(340, (max + 3) * 14))}px`
}

const remoteLoading = reactive({})
const remoteOptions = reactive({})
// 标题后括号显示当前单位名称；未选择单位时显示「个人」
const unitLabel = computed(() => String(props.form?.workUnit || '').trim() || '个人')
const ctl = (f) => resolveControl(f, props.dictMap)
const groupFields = (k) => FIELDS.filter((f) => f.group === k)
const options = (f) => (f.remote ? (remoteOptions[f.prop] || []) : (props.dictMap[f.dictCode] || []))

function visible(f) {
  if (f.showIfFemale && props.form.sexFlag !== '2') return false
  if (f.showIfGroup && !props.unitMode) return false
  return true
}
function isRequired(f) {
  if (f.required) return true
  if (f.requiredIf === 'occupation') return props.form.physicalTypeFlag === '02'
  if (f.requiredIf === 'unit') return props.unitMode
  return false
}
function disableOldDate(d) {
  const limit = new Date(); limit.setDate(limit.getDate() - 7); limit.setHours(0, 0, 0, 0)
  return d.getTime() < limit.getTime()
}
function onSelectChange(f) {
  if (f.prop === 'hospitalAreaFlag') { ElMessage.info('院区已切换，将刷新可预约资源'); emit('area-change', props.form[f.prop]) }
  if (f.prop === 'physicalTypeFlag') emit('physical-type-change', props.form[f.prop])
  if (f.prop === 'sexFlag') emit('sex-change', props.form[f.prop])
  if (f.prop === 'userLevelFlag') emit('physical-type-change', props.form.physicalTypeFlag, true)
}
function onDateChange(f) {
  if (f.prop === 'birthday' && props.form.birthday) {
    const b = new Date(props.form.birthday)
    if (!isNaN(b.getTime())) props.form.age = Math.max(0, new Date().getFullYear() - b.getFullYear())
  }
  emit('date-change', f.prop, props.form[f.prop])
}
async function remoteQuery(f, q) {
  remoteLoading[f.prop] = true
  try {
    if (f.dictCode === 'introducer') remoteOptions[f.prop] = await regApi.introducers(q || '')
    else if (f.dictCode === 'precheckPeriod') {
      const list = await regApi.periods({ hospitalAreaFlag: props.form.hospitalAreaFlag, date: props.form.registerDate })
      remoteOptions[f.prop] = (list || []).map((x) => ({ ...x, itemCode: x.itemCode, itemName: x.itemName }))
    }
  } catch (e) { remoteOptions[f.prop] = [] } finally { remoteLoading[f.prop] = false }
}

function onInputBlur(f) {
  if (f.prop === 'name') props.form.pinyinCode = pinyinInitials(props.form.name)
  if (f.prop === 'idCardNo') parseIdCard()
}
function onInputChange(f) { if (f.prop === 'enName') props.form.enName = (props.form.enName || '').replace(/[^a-zA-Z.\- ]/g, '') }
async function parseIdCard() {
  const no = (props.form.idCardNo || '').trim()
  if (no.length !== 18) return
  try {
    const r = await regApi.parseIdCard(no)
    if (r?.birthday) {
      props.form.birthday = r.birthday
      props.form.sexFlag = r.sexFlag
      props.form.age = r.age
      if (!r.valid) ElMessage.warning('身份证校验位错误，请核对证件号码')
      else ElMessage.success(`已解析：${r.birthday} / ${r.sexFlag === '1' ? '男' : '女'} / ${r.age} 岁`)
      emit('sex-change', props.form.sexFlag)
    }
  } catch (e) { /* 静默 */ }
}
defineExpose({ parseIdCard, remoteQuery })
</script>

<style scoped>
.reg-card { background: #fff; border: 1px solid #e5edf4; border-radius: 12px; margin-bottom: 14px; }
.card-head { display: flex; align-items: center; gap: 10px; padding: 12px 18px; border-bottom: 1px solid #e5edf4; }
.head-bar { width: 4px; height: 18px; background: #2563b8; border-radius: 2px; }
.card-head h3 { margin: 0; font-size: 15px; color: #1f2d3d; font-weight: 600; }
.head-tip { margin-left: auto; font-size: 12px; color: #627d98; }
.card-body { padding: 14px 18px 18px; }
.person-layout { display: grid; grid-template-columns: minmax(0, 1fr) 188px; gap: 18px; align-items: start; }
.person-fields { min-width: 0; }
.person-photos { position: sticky; top: 8px; display: flex; flex-direction: column; gap: 14px;
  padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
.person-photo-item { text-align: center; }
.photo-cap { font-size: 12px; color: #4a6076; font-weight: 600; margin-bottom: 5px; }
.photo-frame { width: 164px; height: 116px; margin: 0 auto; border: 1px dashed #cbd8e5; border-radius: 6px;
  background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.photo-frame img { width: 100%; height: 100%; object-fit: cover; }
.photo-empty { color: #9aa9b8; font-size: 11px; }
.photo-meta { font-size: 11px; color: #627d98; margin-top: 3px; }
@media (max-width: 1280px) { .person-layout { grid-template-columns: minmax(0, 1fr); } .person-photos { position: static; flex-direction: row; justify-content: flex-start; } }
.optional-toggle { margin-left: auto; font-size: 12px; }
.optional-toggle .caret { display: inline-block; margin-left: 3px; transition: transform .18s; }
.optional-toggle .caret.open { transform: rotate(180deg); }
.field-group { margin-bottom: 10px; }
.group-label { font-size: 12px; color: #627d98; margin-bottom: 8px; letter-spacing: .5px; }
.grid9 { display: grid; grid-template-columns: repeat(9, 1fr); gap: 12px 14px; }
.field { min-width: 0; display: flex; flex-direction: column; }
.field-label { font-size: 12px; color: #627d98; margin-bottom: 4px; line-height: 16px; }
.field-label.req::before { content: '*'; color: #e5484d; margin-right: 3px; }
.readonly-box { height: 32px; line-height: 30px; padding: 0 10px; background: #f4f7fa; border: 1px solid #e5edf4;
  border-radius: 4px; color: #627d98; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.w100 { width: 100%; }
.field-error { color: #e5484d; font-size: 11px; margin-top: 2px; }
.radio-row { display: flex; gap: 12px; height: 32px; align-items: center; }
.opt-tip { float: right; font-size: 11px; color: #9aabbb; }
.textarea-box { width: 100%; }
:deep(.el-input__wrapper), :deep(.el-select__wrapper), :deep(.el-input-number) { min-height: 32px !important; }
:deep(.el-input__inner), :deep(.el-select__selected-item) { height: 30px; line-height: 30px; }
:deep(.int-input .el-input__inner) { text-align: right; font-variant-numeric: tabular-nums; }
:deep(.el-textarea__inner) { font-size: 13px; }
</style>
