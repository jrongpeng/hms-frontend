<template>
  <!--
    体检登记【人员信息表单】—— 完整可运行单文件组件
    设计要点：
      1) 4 列紧凑网格，输入高度 28px，行列间距收紧，首屏优先展示核心必填区；
      2) 标签策略：有 placeholder 的输入框不再渲染外部 label；下拉/日期等组件把字段名以浅灰小字放在
         组件内部右上角；必填项在内部右上角叠加红色 *，不单独占行、不占横向空间；
      3) 两组：核心必填区（固定常驻） + 补充信息区（默认折叠，el-collapse-transition 平滑动画）；
      4) 身份证自动解析出生日期/性别/年龄（岁/月），改出生日期同步刷新年龄；
      5) 必填进度、提交校验标红 + 滚动定位首个失败项、下拉超限开启搜索、快捷按钮紧贴输入框右侧；
      6) v-model:form 双向绑定，getForm() 输出表单对象直接提交后端。
  -->
  <section ref="rootRef" class="pif" data-section="person-info-form">
    <!-- ===== 头部：标题 + 必填进度 + 展开/收起补充信息 ===== -->
    <header class="pif-head">
      <span class="pif-bar" />
      <h3 class="pif-title">人员信息<span class="pif-unit">（{{ unitLabel }}）</span></h3>
      <div class="pif-progress" :title="`核心必填已填 ${filledCount} / ${requiredTotal}`">
        <span class="pif-progress-txt">必填 {{ filledCount }}/{{ requiredTotal }}</span>
        <span class="pif-progress-bar"><i :style="{ width: progressPercent + '%' }" /></span>
      </div>
    </header>

    <div class="pif-body">
     <div class="pif-main">
      <!-- ===== 第一组：核心必填区（固定展示，不折叠） ===== -->
      <div class="pif-group core">
        <div class="pif-grid">
          <div v-for="f in CORE_FIELDS" :key="f.prop" class="pif-field"
            :class="{ 'pif-err': !!errors[f.prop] }" :data-field="f.prop"
            :style="{ gridColumn: 'span ' + (f.span || 1) }">
            <div class="pif-ctl" :class="{ 'no-arrow': f.ctl === 'input' || f.ctl === 'textarea' }">
              <!-- 内部右上角标签：浅灰字段名 + 必填红色星号（不单独占行） -->
              <span v-if="showInnerLabel(f)" class="pif-inner-tag">
                <i v-if="isRequired(f)" class="pif-star">*</i>{{ f.label }}
              </span>
              <span v-else-if="isRequired(f)" class="pif-inner-tag pif-only-star"><i class="pif-star">*</i></span>

              <!-- R1 值域 2 项：单选组 -->
              <el-radio-group v-if="f.ctl === 'radio'" v-model="form[f.prop]" class="pif-radio"
                @change="onControlChange(f)">
                <el-radio v-for="o in fieldOptions(f)" :key="o.itemCode" :value="o.itemCode">{{ o.itemName }}</el-radio>
              </el-radio-group>

              <!-- R6 日期 / 时间 -->
              <el-date-picker v-else-if="f.ctl === 'date'" v-model="form[f.prop]" type="date"
                value-format="YYYY-MM-DD" format="YYYY-MM-DD" placeholder="" class="pif-date"
                @change="onDateChange(f)" />
              <el-time-picker v-else-if="f.ctl === 'time'" v-model="form[f.prop]" value-format="HH:mm"
                format="HH:mm" placeholder="" class="pif-date" />

              <!-- R1/R2 下拉；值域>5 或标记 searchable 自动开启搜索过滤；远程字段远程检索 -->
              <el-select v-else-if="f.ctl === 'select'" v-model="form[f.prop]" class="pif-select"
                :filterable="!!f.searchable || fieldOptions(f).length > 5"
                :remote="!!f.remote" :remote-method="f.remote ? (q) => remoteQuery(f, q) : undefined"
                :loading="remoteLoading[f.prop]" clearable placeholder=""
                @change="onControlChange(f)">
                <el-option v-for="o in fieldOptions(f)" :key="o.itemCode" :label="o.itemName" :value="o.itemCode" />
              </el-select>

              <!-- R4 长文本 -->
              <el-input v-else-if="f.ctl === 'textarea'" v-model="form[f.prop]" type="textarea" :rows="1"
                :placeholder="showInnerLabel(f) ? '' : (f.placeholder || `请输入${f.label}`)" resize="none" class="pif-textarea"
                @blur="onInputBlur(f)" />

              <!-- R5 普通输入；快捷按钮用 append 槽紧贴右侧，不留白 -->
              <el-input v-else v-model="form[f.prop]" :maxlength="f.maxlength || undefined"
                :placeholder="showInnerLabel(f) ? '' : (f.placeholder || `请输入${f.label}`)" clearable class="pif-input"
                @blur="onInputBlur(f)" @keyup.enter="onInputEnter(f)">
                <template v-if="f.action === 'select-unit'" #append>
                  <el-button class="pif-append-btn" @click="emit('select-unit')">选择单位</el-button>
                </template>
                <template v-else-if="f.action === 'same-address'" #append>
                  <el-button class="pif-append-btn" @click="emit('same-address')">同户籍</el-button>
                </template>
                <template v-else-if="f.action === 'read-card'" #append>
                  <el-button class="pif-append-btn" :disabled="cardConnected" @click="emit('read-card')">读卡</el-button>
                  <el-button class="pif-append-btn" :disabled="!cardConnected" @click="emit('disconnect')">断开</el-button>
                </template>
              </el-input>

              <!-- 出生日期单元格右下角：年龄（岁/月）自动回显 -->
              <span v-if="f.prop === 'birthday' && ageText" class="pif-age">{{ ageText }}</span>
              <!-- 工作单位：保留复选框跟随输入框右侧 -->
              <el-checkbox v-if="f.keepCheck" v-model="form[f.keepCheck]" class="pif-keep-check">保留</el-checkbox>
            </div>
            <div v-if="errors[f.prop]" class="pif-err-tip">{{ errors[f.prop] }}</div>
          </div>
          <!-- 展开/收起补充信息：位于「性别 / 出生日期」两框正下方中间（跨第 2~3 列居中） -->
          <div class="pif-toggle-cell">
            <button type="button" class="pif-toggle" @click="toggleExpanded">
              {{ expanded ? '收起补充信息' : '展开补充信息' }}
              <span class="pif-caret" :class="{ open: expanded }">▾</span>
            </button>
          </div>
        </div>
      </div>

      <!-- ===== 第二组：补充信息区（默认折叠，平滑动画） ===== -->
      <el-collapse-transition>
        <div v-show="expanded" class="pif-group extra">
          <div class="pif-grid">
            <div v-for="f in EXTRA_FIELDS" :key="f.prop" class="pif-field"
              :class="{ 'pif-err': !!errors[f.prop] }" :data-field="f.prop"
              :style="{ gridColumn: 'span ' + (f.span || 1) }">
              <div class="pif-ctl" :class="{ 'no-arrow': f.ctl === 'input' || f.ctl === 'textarea' }">
                <span v-if="showInnerLabel(f)" class="pif-inner-tag">
                  <i v-if="isRequired(f)" class="pif-star">*</i>{{ f.label }}
                </span>
                <span v-else-if="isRequired(f)" class="pif-inner-tag pif-only-star"><i class="pif-star">*</i></span>

                <el-radio-group v-if="f.ctl === 'radio'" v-model="form[f.prop]" class="pif-radio"
                  @change="onControlChange(f)">
                  <el-radio v-for="o in fieldOptions(f)" :key="o.itemCode" :value="o.itemCode">{{ o.itemName }}</el-radio>
                </el-radio-group>

                <el-date-picker v-else-if="f.ctl === 'date'" v-model="form[f.prop]" type="date"
                  value-format="YYYY-MM-DD" format="YYYY-MM-DD" placeholder="" class="pif-date"
                  @change="onDateChange(f)" />
                <el-time-picker v-else-if="f.ctl === 'time'" v-model="form[f.prop]" value-format="HH:mm"
                  format="HH:mm" placeholder="" class="pif-date" />

                <el-select v-else-if="f.ctl === 'select'" v-model="form[f.prop]" class="pif-select"
                  :filterable="!!f.searchable || fieldOptions(f).length > 5"
                  :remote="!!f.remote" :remote-method="f.remote ? (q) => remoteQuery(f, q) : undefined"
                  :loading="remoteLoading[f.prop]" clearable placeholder=""
                  @change="onControlChange(f)">
                  <el-option v-for="o in fieldOptions(f)" :key="o.itemCode" :label="o.itemName" :value="o.itemCode" />
                </el-select>

                <el-input v-else-if="f.ctl === 'textarea'" v-model="form[f.prop]" type="textarea" :rows="1"
                  :placeholder="showInnerLabel(f) ? '' : (f.placeholder || `请输入${f.label}`)" resize="none" class="pif-textarea"
                  @blur="onInputBlur(f)" />
                <el-input v-else v-model="form[f.prop]" :maxlength="f.maxlength || undefined"
                  :placeholder="showInnerLabel(f) ? '' : (f.placeholder || `请输入${f.label}`)" clearable class="pif-input"
                  @blur="onInputBlur(f)" @keyup.enter="onInputEnter(f)">
                  <template v-if="f.action === 'select-unit'" #append>
                    <el-button class="pif-append-btn" @click="emit('select-unit')">选择单位</el-button>
                  </template>
                  <template v-else-if="f.action === 'same-address'" #append>
                    <el-button class="pif-append-btn" @click="emit('same-address')">同户籍</el-button>
                  </template>
                </el-input>
              </div>
              <div v-if="errors[f.prop]" class="pif-err-tip">{{ errors[f.prop] }}</div>
            </div>
          </div>
        </div>
      </el-collapse-transition>
     </div>
     <!-- 右侧插槽：保留原有「身份证读卡照 + 现场摄像头照片」采集区 -->
     <aside v-if="$slots.aside" class="pif-aside"><slot name="aside" /></aside>
    </div>
  </section>
</template>

<script setup>
/**
 * 体检登记【人员信息表单】
 * - v-model:form 绑定表单对象；也可通过 getForm() 取对象直接提交后端。
 * - 校验：validate() 回填 props.errors 并滚动定位第一个失败项，返回 boolean。
 * - 字典：优先用父组件 dictMap，缺省时用内置 DEFAULT_DICT，保证组件单独挂载也能运行。
 */
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { regApi } from '@/utils/reg'
import { pinyinInitials } from '@/utils/pinyin'

const props = defineProps({
  dictMap: { type: Object, default: () => ({}) },
  errors: { type: Object, default: () => ({}) },
  unitMode: { type: Boolean, default: false },
  unitLabelText: { type: String, default: '' },
  cardConnected: { type: Boolean, default: false }
})
const emit = defineEmits(['select-unit', 'same-address', 'area-change', 'physical-type-change',
  'sex-change', 'date-change', 'id-parsed', 'read-card', 'disconnect', 'expand-change'])
// v-model:form 双向绑定：model.value 即父组件传入的响应式表单对象，字段变更即时可见
const model = defineModel('form', { type: Object, required: true })
const form = model.value

const rootRef = ref(null)
const expanded = ref(true)
function toggleExpanded() { expanded.value = !expanded.value; emit('expand-change', expanded.value) }
const remoteLoading = reactive({})
const remoteOptions = reactive({})
const ageText = ref('')

/* ---------------- 字段定义：核心必填（8 项，4 列 × 2 行） ---------------- */
const CORE_FIELDS = [
  { prop: 'physicalTypeFlag', label: '体检类别', ctl: 'select', dict: 'physicalType', required: true },
  { prop: 'examMethodFlag', label: '体检方式', ctl: 'select', dict: 'examMethod', required: true },
  { prop: 'idTypeFlag', label: '证件类型', ctl: 'select', dict: 'idType', required: true, searchable: true },
  { prop: 'idCardNo', label: '证件号码', ctl: 'input', placeholder: '请输入证件号码（身份证自动解析）', required: true, inner: false, parseId: true, action: 'read-card' },
  { prop: 'name', label: '姓名', ctl: 'input', placeholder: '请输入姓名', required: true, inner: false, pinyin: true },
  { prop: 'sexFlag', label: '性别', ctl: 'select', dict: 'sex', required: true },
  { prop: 'birthday', label: '出生日期', ctl: 'date', required: true, birthday: true },
  { prop: 'phone', label: '联系电话', ctl: 'input', placeholder: '请输入手机号', required: true, inner: false }
]

/* ---------------- 字段定义：补充信息（折叠区，4 列紧凑） ---------------- */
const EXTRA_FIELDS = [
  { prop: 'precheckPeriod', label: '预检时段', ctl: 'select', dict: 'precheckPeriod', remote: true, searchable: true },
  { prop: 'precheckTime', label: '预检时间', ctl: 'time' },
  { prop: 'enName', label: '英文姓名', ctl: 'input', placeholder: '英文姓名', inner: false },
  { prop: 'marriageFlag', label: '婚姻', ctl: 'select', dict: 'marriage' },
  { prop: 'nationalityFlag', label: '国籍', ctl: 'select', dict: 'nationality', searchable: true },
  { prop: 'nationFlag', label: '民族', ctl: 'select', dict: 'nation', searchable: true },
  { prop: 'cultureFlag', label: '文化程度', ctl: 'select', dict: 'culture' },
  { prop: 'occupationFlag', label: '职业', ctl: 'select', dict: 'occupation', searchable: true, requiredIf: 'occupation' },
  { prop: 'deptName', label: '部门', ctl: 'input', placeholder: '请输入部门', inner: false },
  { prop: 'workUnit', label: '工作单位', ctl: 'input', placeholder: '请输入工作单位', inner: false, action: 'select-unit', keepCheck: 'keepUnit' },
  { prop: 'residenceTypeFlag', label: '户口类型', ctl: 'select', dict: 'residenceType' },
  { prop: 'residenceAddress', label: '户籍地址', ctl: 'input', placeholder: '请输入户籍地址', inner: false },
  { prop: 'homeAddress', label: '家庭地址', ctl: 'input', placeholder: '请输入家庭地址', inner: false, action: 'same-address' },
  { prop: 'introducerId', label: '介绍人', ctl: 'select', dict: 'introducer', remote: true, searchable: true },
  { prop: 'introducerDept', label: '介绍人科室', ctl: 'input' },
  { prop: 'familyPhone', label: '家庭联系方式', ctl: 'input', placeholder: '请输入家庭联系方式', inner: false },
  { prop: 'userLevelFlag', label: '用户等级', ctl: 'select', dict: 'userLevel' },
  { prop: 'identityDesc', label: '身份说明', ctl: 'input' },
  { prop: 'reportGetFlag', label: '报告领取方式', ctl: 'select', dict: 'reportGet' },
  { prop: 'breakfastFlag', label: '免费早餐标记', ctl: 'radio', dict: 'breakfast' },
  { prop: 'hospitalAreaFlag', label: '院区类型', ctl: 'select', dict: 'hospitalArea' },
  { prop: 'dataSourceFlag', label: '数据来源', ctl: 'select', dict: 'dataSource', searchable: true },
  { prop: 'usePlace', label: '使用地点', ctl: 'input' },
  { prop: 'remark', label: '备注', ctl: 'textarea', placeholder: '请输入备注', inner: false, span: 2 },
  { prop: 'packageNameRemark', label: '套餐名称备注', ctl: 'input' },
  { prop: 'examYear', label: '体检年度', ctl: 'input', placeholder: '如 2026', inner: false },
  { prop: 'groupDesc', label: '分组说明', ctl: 'input' }
]
const ALL_FIELDS = [...CORE_FIELDS, ...EXTRA_FIELDS]

/* ---------------- 内置字典（脱离后端也能运行） ---------------- */
const DEFAULT_DICT = {
  physicalType: [{ itemCode: '01', itemName: '普通体检' }, { itemCode: '02', itemName: '职业病体检' }, { itemCode: '03', itemName: '入职体检' }],
  examMethod: [{ itemCode: '01', itemName: '到院体检' }, { itemCode: '02', itemName: '上门体检' }, { itemCode: '03', itemName: '分批体检' }],
  idType: [{ itemCode: '01', itemName: '居民身份证' }, { itemCode: '02', itemName: '护照' }, { itemCode: '03', itemName: '港澳居民来往内地通行证' }, { itemCode: '04', itemName: '台湾居民来往大陆通行证' }, { itemCode: '05', itemName: '军官证' }, { itemCode: '06', itemName: '其它' }],
  sex: [{ itemCode: '1', itemName: '男' }, { itemCode: '2', itemName: '女' }],
  marriage: [{ itemCode: '01', itemName: '未婚' }, { itemCode: '02', itemName: '已婚' }, { itemCode: '03', itemName: '离异' }, { itemCode: '04', itemName: '丧偶' }],
  nationality: [{ itemCode: 'CHN', itemName: '中国' }, { itemCode: 'USA', itemName: '美国' }, { itemCode: 'JPN', itemName: '日本' }, { itemCode: 'GBR', itemName: '英国' }],
  nation: [{ itemCode: '01', itemName: '汉族' }, { itemCode: '02', itemName: '蒙古族' }, { itemCode: '03', itemName: '回族' }, { itemCode: '04', itemName: '满族' }],
  culture: [{ itemCode: '01', itemName: '小学及以下' }, { itemCode: '02', itemName: '初中' }, { itemCode: '03', itemName: '高中/中专' }, { itemCode: '04', itemName: '大专' }, { itemCode: '05', itemName: '本科及以上' }],
  occupation: [{ itemCode: '01', itemName: '职员' }, { itemCode: '02', itemName: '工人' }, { itemCode: '03', itemName: '教师' }, { itemCode: '04', itemName: '医务人员' }, { itemCode: '05', itemName: '公务员' }, { itemCode: '06', itemName: '其他' }],
  residenceType: [{ itemCode: '01', itemName: '非农业家庭户口' }, { itemCode: '02', itemName: '农业家庭户口' }, { itemCode: '03', itemName: '集体户口' }],
  userLevel: [{ itemCode: '01', itemName: '普通' }, { itemCode: '02', itemName: 'VIP' }, { itemCode: '03', itemName: '贵宾' }],
  reportGet: [{ itemCode: '01', itemName: '现场自取' }, { itemCode: '02', itemName: '邮寄' }, { itemCode: '03', itemName: '电子报告' }],
  breakfast: [{ itemCode: '0', itemName: '否' }, { itemCode: '1', itemName: '是' }],
  hospitalArea: [{ itemCode: '01', itemName: '总院区' }, { itemCode: '02', itemName: '东院区' }, { itemCode: '03', itemName: '西院区' }],
  dataSource: [{ itemCode: '01', itemName: '现场登记' }, { itemCode: '02', itemName: '单位导入' }, { itemCode: '03', itemName: '自助机' }, { itemCode: '04', itemName: '线上预约' }],
  precheckPeriod: [], introducer: []
}

/* ---------------- 基础工具 ---------------- */
const isEmpty = (v) => v === '' || v === null || v === undefined || (Array.isArray(v) && !v.length)
const fieldOptions = (f) => (f.remote ? (remoteOptions[f.prop] || []) : ((props.dictMap?.[f.dict]?.length ? props.dictMap[f.dict] : DEFAULT_DICT[f.dict]) || []))
function isRequired(f) {
  if (f.required) return true
  if (f.requiredIf === 'occupation') return form.physicalTypeFlag === '02'
  if (f.requiredIf === 'unit') return props.unitMode
  return false
}
/** 内部标签：有 placeholder 的输入框不显示字段名（仅保留红色星号）；下拉/日期/无提示输入框显示浅灰字段名 */
function showInnerLabel(f) {
  return f.inner !== false
}
const unitLabel = computed(() => props.unitLabelText || String(form.workUnit || '').trim() || '个人')

/* ---------------- 必填进度 ---------------- */
const requiredTotal = computed(() => ALL_FIELDS.filter(isRequired).length)
const filledCount = computed(() => ALL_FIELDS.filter((f) => isRequired(f) && !isEmpty(form[f.prop])).length)
const progressPercent = computed(() => (requiredTotal.value ? Math.round((filledCount.value / requiredTotal.value) * 100) : 0))

/* ---------------- 年龄（岁/月）：出生日期 -> 年龄，手动改出生日期同步刷新 ---------------- */
function calcAge(birthday) {
  if (!birthday) return null
  const b = new Date(birthday)
  if (isNaN(b.getTime())) return null
  const now = new Date()
  let y = now.getFullYear() - b.getFullYear()
  let m = now.getMonth() - b.getMonth()
  if (now.getDate() < b.getDate()) m -= 1
  if (m < 0) { y -= 1; m += 12 }
  return { years: Math.max(0, y), months: Math.max(0, m) }
}
function syncAge() {
  const a = calcAge(form.birthday)
  form.age = a ? a.years : null
  form.ageMonths = a ? a.months : null
  ageText.value = a ? `${a.years}岁${a.months}月` : ''
}
function onDateChange(f) {
  if (f.birthday) syncAge()
  emit('date-change', f.prop, form[f.prop])
}

/* ---------------- 身份证解析（本地解析 + 后端接口双通道） ---------------- */
function parseIdCardLocal(no) {
  const v = String(no || '').trim().toUpperCase()
  if (v.length !== 18 || !/^\d{17}[\dX]$/.test(v)) return null
  const w = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
  const chk = '10X98765432'
  let sum = 0
  for (let i = 0; i < 17; i++) sum += Number(v[i]) * w[i]
  const valid = chk[sum % 11] === v[17]
  const birthday = `${v.slice(6, 10)}-${v.slice(10, 12)}-${v.slice(12, 14)}`
  const sexFlag = Number(v[16]) % 2 === 1 ? '1' : '2'
  return { valid, birthday, sexFlag, idCardNo: v }
}
async function parseIdCard() {
  const no = (form.idCardNo || '').trim()
  if (no.length !== 18) return null
  let r = null
  try { r = await regApi.parseIdCard(no) } catch (e) { /* 后端不可用时本地兜底 */ }
  if (!r || !r.birthday) r = parseIdCardLocal(no)
  if (r && r.birthday) {
    form.birthday = r.birthday
    form.sexFlag = r.sexFlag
    syncAge()
    form.age = r.age != null ? r.age : form.age
    const a = calcAge(form.birthday)
    if (a) ageText.value = `${a.years}岁${a.months}月`
    emit('sex-change', form.sexFlag)
  }
  emit('id-parsed', r)
  return r
}
function onInputBlur(f) {
  if (f.pinyin) form.pinyinCode = pinyinInitials(form.name || '')
  if (f.parseId) parseIdCard()
}
function onInputEnter(f) { if (f.parseId) parseIdCard() }

/* ---------------- 联动 / 远程检索 ---------------- */
function onControlChange(f) {
  if (f.prop === 'hospitalAreaFlag') emit('area-change', form.hospitalAreaFlag)
  if (f.prop === 'physicalTypeFlag') emit('physical-type-change', form.physicalTypeFlag)
  if (f.prop === 'sexFlag') emit('sex-change', form.sexFlag)
  emit('update:form', form)
}
async function remoteQuery(f, q) {
  remoteLoading[f.prop] = true
  try {
    if (f.dict === 'introducer') remoteOptions[f.prop] = (await regApi.introducers(q || '')) || []
    else if (f.dict === 'precheckPeriod') remoteOptions[f.prop] = (await regApi.periods({ hospitalAreaFlag: form.hospitalAreaFlag })) || []
  } catch (e) { remoteOptions[f.prop] = [] }
  finally { remoteLoading[f.prop] = false }
}

/* ---------------- 校验：回填 errors + 滚动定位第一个失败项 ---------------- */
function clearErrors() { Object.keys(props.errors).forEach((k) => delete props.errors[k]) }
function validate() {
  clearErrors()
  const add = (prop, label) => { props.errors[prop] = `请填写${label}` }
  for (const f of ALL_FIELDS) {
    if (isRequired(f) && isEmpty(form[f.prop])) add(f.prop, f.label)
  }
  if (!isEmpty(form.phone) && !/^(1[3-9]\d{9}|0\d{2,3}-?\d{7,8})$/.test(form.phone)) props.errors.phone = '手机号 11 位或固话(可带 -)'
  if (!isEmpty(form.name) && !/^[\u4e00-\u9fa5·\s]{2,30}$/.test(form.name)) props.errors.name = '中文 2~30 字'
  const keys = Object.keys(props.errors)
  const ok = keys.length === 0
  if (!ok) nextTick(() => focusFirstError(keys[0]))
  return ok
}
function focusFirstError(prop) {
  const el = rootRef.value?.querySelector(`[data-field="${prop}"]`)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const input = el.querySelector('input, .el-select__wrapper, textarea')
  input?.focus?.()
}
/** 打开补充区并定位到某字段（父组件可调用：如校验失败项在折叠区） */
function revealField(prop) {
  if (EXTRA_FIELDS.some((f) => f.prop === prop)) expanded.value = true
  nextTick(() => focusFirstError(prop))
}

defineExpose({ validate, getForm: () => form, parseIdCard, syncAge, revealField, ageText, expanded })

onMounted(() => {
  // 补齐新增字段默认值，保证独立挂载时 v-model 绑定不会因 undefined 报错
  const defaults = { examMethodFlag: '01', precheckTime: '', introducerDept: '', familyPhone: '',
    identityDesc: '', usePlace: '', packageNameRemark: '', examYear: '', groupDesc: '', keepUnit: false }
  Object.keys(defaults).forEach((k) => { if (form[k] === undefined) form[k] = defaults[k] })
  syncAge()
})
</script>

<style scoped lang="scss">
/* ===== 容器：无多余大边距、纯白底 ===== */
.pif { background: #fff; border: 1px solid #e5edf4; border-radius: 8px; margin-bottom: 10px; overflow: hidden; }
.pif-head { display: flex; align-items: center; gap: 10px; padding: 7px 12px; border-bottom: 1px solid #eef2f7; }
.pif-bar { width: 3px; height: 15px; background: #2563b8; border-radius: 2px; }
.pif-title { margin: 0; font-size: 14px; font-weight: 600; color: #1f2d3d; }
.pif-unit { font-size: 12px; font-weight: 400; color: #627d98; }
.pif-progress { display: flex; align-items: center; gap: 6px; margin-left: 6px; }
.pif-progress-txt { font-size: 11px; color: #627d98; white-space: nowrap; }
.pif-progress-bar { display: inline-block; width: 90px; height: 6px; border-radius: 3px; background: #eef2f7; overflow: hidden; }
.pif-progress-bar i { display: block; height: 100%; background: linear-gradient(90deg, #2563b8, #3b82f6); transition: width .25s; }
/* 展开按钮单元格：核心网格第 3 行，跨第 2~3 列（性别/出生日期下方）水平居中 */
.pif-toggle-cell { grid-column: 2 / span 2; display: flex; justify-content: center; align-items: center; padding-top: 2px; }
.pif-toggle { border: none; background: transparent; color: #2563b8; font-size: 12px; cursor: pointer;
  padding: 2px 10px; line-height: 18px; border-radius: 4px; }
.pif-toggle:hover { background: #eef4fb; }
.pif-caret { display: inline-block; margin-left: 3px; transition: transform .2s; }
.pif-caret.open { transform: rotate(180deg); }
.pif-body { padding: 8px 12px 10px; display: flex; gap: 14px; align-items: flex-start; }
.pif-main { min-width: 0; flex: 1 1 auto; }
.pif-aside { flex: 0 0 auto; max-width: 340px; transition: max-width .2s ease; }
/* 视觉规范：主色 #1a73e8 / 正文 #1f2329 / 边框 #eef1f5 / 卡片圆角9px */
.pif { border-radius: 9px; border-color: #eef1f5; box-shadow: 0 1px 4px rgba(31,45,61,.04); }
.pif-head { min-height: 35px; }
.pif-bar { background: #1a73e8; }
.pif-title { color: #1f2329; }
.pif-toggle { color: #1a73e8; }
.pif-progress-bar i { background: linear-gradient(90deg, #1a73e8, #4b9bff); }
.pif-group + .pif-group { margin-top: 8px; padding-top: 8px; border-top: 1px dashed #e5edf4; }

/* ===== 4 列紧凑网格：缩小间距与输入高度 ===== */
.pif-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px 10px; }
.pif-field { min-width: 0; position: relative; }
.pif-ctl { position: relative; }
.pif-field.pif-err :deep(.el-input__wrapper),
.pif-field.pif-err :deep(.el-select__wrapper),
.pif-field.pif-err :deep(.el-date-editor) { box-shadow: 0 0 0 1px #e5484d inset !important; }

/* 内部右上角标签：浅灰小字 + 必填红 *，不额外占行/横向空间 */
.pif-inner-tag { position: absolute; top: 1px; right: 26px; height: 14px; line-height: 14px; font-size: 10px;
  color: #aeb9c6; pointer-events: none; z-index: 3; white-space: nowrap; max-width: calc(100% - 56px);
  overflow: hidden; text-overflow: ellipsis; }
.pif-inner-tag.pif-only-star { right: 8px; }
.pif-star { color: #e5484d; font-style: normal; font-weight: 700; margin-right: 2px; }
.pif-ctl.no-arrow > .pif-inner-tag:not(.pif-only-star) { right: 8px; }

/* 年龄回显（出生日期单元格右下角） */
.pif-age { position: absolute; right: 26px; bottom: -2px; font-size: 10px; color: #2563b8;
  background: #fff; padding: 0 3px; z-index: 3; pointer-events: none; }
.pif-keep-check { position: absolute; right: 0; bottom: -20px; font-size: 11px; z-index: 2; }

/* 快捷按钮紧贴输入框右侧（append 槽去间隙） */
.pif-append-btn { margin: 0 !important; height: 100% !important; padding: 0 8px !important; font-size: 11px !important; }
.pif-field :deep(.el-input-group__append) { padding: 0 !important; background: #f4f7fa; }

/* 错误提示 */
.pif-err-tip { position: absolute; left: 0; bottom: -13px; font-size: 10px; color: #e5484d; z-index: 4; white-space: nowrap; }
.pif-radio { height: 28px; align-items: center; }

/* ===== Element Plus 紧凑化：统一 28px 控件高度 ===== */
.pif :deep(.el-input__wrapper),
.pif :deep(.el-select__wrapper),
.pif :deep(.el-date-editor .el-input__wrapper) { min-height: 28px !important; padding-top: 0; padding-bottom: 0; }
.pif :deep(.el-input__inner),
.pif :deep(.el-select__selected-item),
.pif :deep(.el-date-editor .el-input__inner) { height: 26px; line-height: 26px; font-size: 12px; }
.pif :deep(.el-input) { height: 28px; }
.pif :deep(.el-select) { width: 100%; }
.pif :deep(.el-date-editor) { width: 100%; }
.pif :deep(.el-textarea__inner) { min-height: 28px !important; height: 28px; line-height: 26px; font-size: 12px; padding: 0 8px; }
.pif :deep(.el-radio) { margin-right: 10px; height: 28px; }
.pif :deep(.el-radio__label) { font-size: 12px; }
.pif :deep(.el-checkbox__label) { font-size: 11px; }

/* 窄屏才降为 2 列；常规 1250px+ 后台视口保持 4 列紧凑布局 */
@media (max-width: 1279px) {
  /* 中窄屏：照片采集区下沉到表单下方，把整行宽度让给 4 列网格，避免表单格被挤成百来像素 */
  .pif-body { flex-direction: column; gap: 8px; }
  .pif-aside { width: 100%; max-width: none; }
}
@media (max-width: 900px) {
  .pif-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pif-toggle-cell { grid-column: 1 / -1; }
}
</style>
