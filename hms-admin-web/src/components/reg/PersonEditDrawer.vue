<template>
  <!--
    人员信息修改抽屉（右侧滑出）
    - 宽度 ≤42% 视口、上限 600px；× / 点遮罩 / ESC 三种关闭方式
    - 第一排固定：体检类别、体检方式（下拉）
    - 必填字段集中在第一排下方，label 内部右上角 + 红色 *，输入框内 placeholder
    - 两列紧凑栅格；分区顺序：必填 → 基础信息 → 单位介绍 → 地址标记 → 套餐家属 → 备注组
    - 内嵌按钮：证件号码【修改信息】、工作单位【选择单位】、家庭地址【同户籍】
    - 身份证读卡面板表单下方纵向排布：照片预览框 + 读卡/删除/断开/设置
    - 底部固定操作栏：复选框【更新档案】+ 取消 / 修改人员单位 / HIS人员档案信息修改 / 确定
  -->
  <el-drawer v-model="visible" class="ped-drawer ped-form" direction="rtl" :size="drawerSize"
    :close-on-click-modal="true" :before-close="onBeforeClose" destroy-on-close append-to-body>
    <template #header>
      <div class="ped-head">
        <span class="ped-head-bar" />
        <span class="ped-head-title">人员信息修改</span>
        <span class="ped-head-sub">{{ form.name || '未命名' }} · {{ form.visitNo || form.peNo || '—' }}</span>
      </div>
    </template>

    <div ref="bodyRef" class="ped-body">
      <!-- ===== 第一排固定：体检类别 / 体检方式 ===== -->
      <div class="cf-grid">
        <div class="cf-field" data-field="physicalTypeFlag">
          <div class="cf-ctl">
            <span class="cf-inner-tag"><i v-if="isRequiredBy('physicalTypeFlag')" class="cf-star">*</i>体检类别</span>
            <el-select v-model="form.physicalTypeFlag" placeholder="请选择体检类别" clearable
              @change="onPhysicalTypeChange">
              <el-option v-for="o in opts('physicalType')" :key="o.itemCode" :label="o.itemName" :value="o.itemCode" />
            </el-select>
          </div>
          <div v-if="errors.physicalTypeFlag" class="cf-err-tip">{{ errors.physicalTypeFlag }}</div>
        </div>
        <div class="cf-field" data-field="examMethodFlag">
          <div class="cf-ctl">
            <span class="cf-inner-tag"><i v-if="isRequiredBy('examMethodFlag')" class="cf-star">*</i>体检方式</span>
            <el-select v-model="form.examMethodFlag" placeholder="请选择体检方式" clearable>
              <el-option v-for="o in opts('examMethod')" :key="o.itemCode" :label="o.itemName" :value="o.itemCode" />
            </el-select>
          </div>
          <div v-if="errors.examMethodFlag" class="cf-err-tip">{{ errors.examMethodFlag }}</div>
        </div>
      </div>

      <!-- ===== 分区渲染：必填 → 基础信息 → 单位介绍 → 地址标记 → 套餐家属 → 备注组 ===== -->
      <template v-for="sec in sections" :key="sec.key">
        <div class="cf-section-title">{{ sec.title }}</div>
        <div class="cf-grid">
          <div v-for="f in sec.fields" :key="f.prop" class="cf-field" :class="{ 'cf-err': !!errors[f.prop] }"
            :data-field="f.prop" :style="f.span === 2 ? { gridColumn: '1 / -1' } : null">
            <div class="cf-ctl" :class="{ 'no-arrow': f.ctl === 'input' || f.ctl === 'textarea', 'has-append': !!f.action }">
              <span class="cf-inner-tag">
                <i v-if="isRequiredBy(f.prop)" class="cf-star">*</i>{{ f.label }}
              </span>

              <el-select v-if="f.ctl === 'select'" v-model="form[f.prop]" :placeholder="`请选择${f.label}`" clearable
                :filterable="!!f.searchable || opts(f.dict).length > 5" @change="onSelectChange(f)">
                <el-option v-for="o in opts(f.dict)" :key="o.itemCode" :label="o.itemName" :value="o.itemCode" />
              </el-select>

              <el-date-picker v-else-if="f.ctl === 'date'" v-model="form[f.prop]" type="date"
                value-format="YYYY-MM-DD" format="YYYY-MM-DD" :placeholder="`请选择${f.label}`"
                @change="onBirthdayChange(f)" />

              <el-input v-else-if="f.ctl === 'textarea'" v-model="form[f.prop]" type="textarea" :rows="2"
                :placeholder="`请输入${f.label}`" resize="none" @blur="onFieldBlur(f)" />

              <el-input v-else v-model="form[f.prop]" :placeholder="f.placeholder || `请输入${f.label}`" clearable
                :maxlength="f.maxlength || undefined" @blur="onFieldBlur(f)">
                <template v-if="f.action === 'modify-info'" #append>
                  <el-button class="cf-append-btn" @click="emit('modify-info', form)">修改信息</el-button>
                </template>
                <template v-else-if="f.action === 'select-unit'" #append>
                  <el-button class="cf-append-btn" @click="emit('select-unit', form)">选择单位</el-button>
                </template>
                <template v-else-if="f.action === 'same-address'" #append>
                  <el-button class="cf-append-btn" @click="onSameAddress">同户籍</el-button>
                </template>
              </el-input>

              <el-checkbox v-if="f.keepCheck" v-model="form[f.keepCheck]" class="ped-keep-check">保留</el-checkbox>
            </div>
            <div v-if="errors[f.prop]" class="cf-err-tip">{{ errors[f.prop] }}</div>
          </div>
        </div>
      </template>

      <!-- ===== 身份证读卡面板（表单下方纵向排布） ===== -->
      <div class="cf-section-title">身份证读卡</div>
      <div class="ped-card-panel">
        <div class="ped-photo">
          <img v-if="form.idcardPhoto" :src="form.idcardPhoto" alt="身份证照片" />
          <div v-else class="ped-photo-empty">身份证照片预览</div>
        </div>
        <div class="ped-card-ops">
          <el-button size="small" type="primary" plain :disabled="cardConnected" @click="emit('read-card')">读卡</el-button>
          <el-button size="small" @click="onDeletePhoto">删除</el-button>
          <el-button size="small" :disabled="!cardConnected" @click="emit('disconnect')">断开</el-button>
          <el-button size="small" @click="emit('card-settings')">设置</el-button>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="ped-foot">
        <el-checkbox v-model="updateArchive">更新档案</el-checkbox>
        <div class="ped-foot-btns">
          <el-button size="small" @click="visible = false">取消</el-button>
          <el-button size="small" @click="emit('modify-unit', form)">修改人员单位</el-button>
          <el-button size="small" @click="emit('his-modify', form)">HIS人员档案信息修改</el-button>
          <el-button size="small" type="primary" @click="onConfirm">确定</el-button>
        </div>
      </div>
    </template>
  </el-drawer>
</template>

<script setup>
/**
 * PersonEditDrawer —— 人员信息修改抽屉
 * - v-model 控制显隐；row 为列表行；dictMap 为字典（可选，缺省用内置字典）
 * - defineExpose.validate() 供外部校验；确定按钮内部先校验，通过 emit('save', {form, updateArchive})
 * - 身份证读卡/修改信息/选择单位/HIS 等扩展动作以事件抛出，由父页面对接
 */
import { ref, reactive, computed, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { regApi } from '@/utils/reg'
import '@/components/reg/compact-form.css'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  row: { type: Object, default: () => ({}) },
  dictMap: { type: Object, default: () => ({}) },
  cardConnected: { type: Boolean, default: false }
})
const emit = defineEmits([
  'update:modelValue', 'save', 'modify-info', 'select-unit', 'same-address',
  'read-card', 'disconnect', 'card-settings', 'modify-unit', 'his-modify',
  'physical-type-change', 'select-change', 'delete-photo', 'close'
])

const visible = computed({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) })
const drawerSize = computed(() => 'min(42vw, 600px)')
const bodyRef = ref(null)
const form = reactive({})
const errors = reactive({})
const updateArchive = ref(false)

/* ---------------- 内置字典（与现场登记保持一致） ---------------- */
const DEFAULT_DICT = {
  physicalType: [{ itemCode: '01', itemName: '普通体检' }, { itemCode: '02', itemName: '职业病体检' }, { itemCode: '03', itemName: '入职体检' }],
  examMethod: [{ itemCode: '01', itemName: '到院体检' }, { itemCode: '02', itemName: '上门体检' }, { itemCode: '03', itemName: '分批体检' }],
  idType: [{ itemCode: '01', itemName: '居民身份证' }, { itemCode: '02', itemName: '护照' }, { itemCode: '03', itemName: '港澳居民来往内地通行证' }, { itemCode: '04', itemName: '台湾居民来往大陆通行证' }],
  sex: [{ itemCode: '1', itemName: '男' }, { itemCode: '2', itemName: '女' }],
  nationality: [{ itemCode: 'CHN', itemName: '中国' }, { itemCode: 'USA', itemName: '美国' }, { itemCode: 'JPN', itemName: '日本' }],
  nation: [{ itemCode: '01', itemName: '汉族' }, { itemCode: '02', itemName: '蒙古族' }, { itemCode: '03', itemName: '回族' }],
  culture: [{ itemCode: '01', itemName: '小学及以下' }, { itemCode: '02', itemName: '初中' }, { itemCode: '03', itemName: '高中/中专' }, { itemCode: '04', itemName: '大专' }, { itemCode: '05', itemName: '本科及以上' }],
  occupation: [{ itemCode: '01', itemName: '职员' }, { itemCode: '02', itemName: '工人' }, { itemCode: '03', itemName: '教师' }, { itemCode: '04', itemName: '医务人员' }, { itemCode: '05', itemName: '公务员' }, { itemCode: '06', itemName: '其他' }],
  marriage: [{ itemCode: '01', itemName: '未婚' }, { itemCode: '02', itemName: '已婚' }, { itemCode: '03', itemName: '离异' }],
  residenceType: [{ itemCode: '01', itemName: '非农业家庭户口' }, { itemCode: '02', itemName: '农业家庭户口' }, { itemCode: '03', itemName: '集体户口' }],
  userLevel: [{ itemCode: '01', itemName: '普通' }, { itemCode: '02', itemName: 'VIP' }, { itemCode: '03', itemName: '贵宾' }],
  reportGet: [{ itemCode: '01', itemName: '现场自取' }, { itemCode: '02', itemName: '邮寄' }, { itemCode: '03', itemName: '电子报告' }],
  hospitalArea: [{ itemCode: '01', itemName: '总院区' }, { itemCode: '02', itemName: '东院区' }, { itemCode: '03', itemName: '西院区' }],
  dataSource: [{ itemCode: '01', itemName: '现场登记' }, { itemCode: '02', itemName: '单位导入' }, { itemCode: '03', itemName: '自助机' }]
}
function opts(dict) { return props.dictMap?.[dict]?.length ? props.dictMap[dict] : (DEFAULT_DICT[dict] || []) }

/* ---------------- 字段分区定义 ---------------- */
const sections = [
  {
    key: 'required', title: '必填信息', fields: [
      { prop: 'idTypeFlag', label: '证件类型', ctl: 'select', dict: 'idType', required: true, searchable: true },
      { prop: 'idCardNo', label: '证件号码', ctl: 'input', required: true, action: 'modify-info', placeholder: '请输入证件号码' },
      { prop: 'name', label: '姓名', ctl: 'input', required: true, placeholder: '请输入姓名' },
      { prop: 'sexFlag', label: '性别', ctl: 'select', dict: 'sex', required: true },
      { prop: 'birthday', label: '出生日期', ctl: 'date', required: true },
      { prop: 'phone', label: '联系电话', ctl: 'input', required: true, placeholder: '请输入手机号' }
    ]
  },
  {
    key: 'basic', title: '基础信息', fields: [
      { prop: 'enName', label: '英文姓名', ctl: 'input', placeholder: '请输入英文姓名' },
      { prop: 'nationalityFlag', label: '国籍', ctl: 'select', dict: 'nationality', searchable: true },
      { prop: 'nationFlag', label: '民族', ctl: 'select', dict: 'nation' },
      { prop: 'cultureFlag', label: '文化程度', ctl: 'select', dict: 'culture' },
      { prop: 'occupationFlag', label: '职业', ctl: 'select', dict: 'occupation', searchable: true },
      { prop: 'marriageFlag', label: '婚姻', ctl: 'select', dict: 'marriage' },
      { prop: 'residenceTypeFlag', label: '户口类型', ctl: 'select', dict: 'residenceType' },
      { prop: 'reportGetFlag', label: '报告领取方式', ctl: 'select', dict: 'reportGet' },
      { prop: 'hospitalAreaFlag', label: '院区类型', ctl: 'select', dict: 'hospitalArea' },
      { prop: 'dataSourceFlag', label: '数据来源', ctl: 'select', dict: 'dataSource' }
    ]
  },
  {
    key: 'unit', title: '单位介绍', fields: [
      { prop: 'workUnit', label: '工作单位', ctl: 'input', action: 'select-unit', keepCheck: 'keepUnit', placeholder: '请输入工作单位' },
      { prop: 'deptName', label: '部门', ctl: 'input', placeholder: '请输入部门' },
      { prop: 'introducerId', label: '介绍人', ctl: 'input', placeholder: '请输入介绍人' }
    ]
  },
  {
    key: 'address', title: '地址标记', fields: [
      { prop: 'residenceAddress', label: '户籍地址', ctl: 'input', placeholder: '请输入户籍地址' },
      { prop: 'homeAddress', label: '家庭地址', ctl: 'input', action: 'same-address', placeholder: '请输入家庭地址' }
    ]
  },
  {
    key: 'package', title: '套餐家属', fields: [
      { prop: 'packageNameRemark', label: '套餐名称备注', ctl: 'input', placeholder: '请输入套餐名称备注' },
      { prop: 'examYear', label: '体检年度', ctl: 'input', placeholder: '如 2026' },
      { prop: 'groupDesc', label: '分组说明', ctl: 'input', placeholder: '请输入分组说明' }
    ]
  },
  {
    key: 'remark', title: '备注组', fields: [
      { prop: 'remark', label: '备注', ctl: 'textarea', placeholder: '请输入备注', span: 2 }
    ]
  }
]
const ALL_FIELDS = [
  { prop: 'physicalTypeFlag', label: '体检类别', required: true },
  { prop: 'examMethodFlag', label: '体检方式', required: true },
  ...sections.flatMap((s) => s.fields)
]
function isRequiredBy(prop) { return !!ALL_FIELDS.find((f) => f.prop === prop)?.required }

/* ---------------- 打开时装载行数据 ---------------- */
watch(() => props.modelValue, (open) => {
  if (!open) return
  Object.keys(form).forEach((k) => delete form[k])
  Object.keys(errors).forEach((k) => delete errors[k])
  Object.assign(form, normalizeRow(props.row))
  updateArchive.value = false
})
function normalizeRow(r) {
  const gender = r.gender === '男' ? '1' : r.gender === '女' ? '2' : (r.sexFlag || '')
  return {
    physicalTypeFlag: r.physicalTypeFlag || '01',
    examMethodFlag: r.examMethodFlag || '01',
    idTypeFlag: r.idTypeFlag || '01',
    idCardNo: r.idCardNo || r.idCard || '',
    name: r.name || '',
    sexFlag: gender,
    birthday: r.birthday || '',
    phone: r.phone || '',
    workUnit: r.companyName || r.workUnit || '',
    homeAddress: r.homeAddress || '',
    residenceAddress: r.residenceAddress || '',
    hospitalAreaFlag: r.hospitalAreaFlag || '',
    visitNo: r.visitNo || '', peNo: r.peNo || r.archiveNo || '',
    idcardPhoto: r.idcardPhoto || '',
    keepUnit: false,
    ...pickExtra(r)
  }
}
function pickExtra(r) {
  const out = {}
  sections.flatMap((s) => s.fields).forEach((f) => {
    if (r[f.prop] !== undefined && !(f.prop in out)) out[f.prop] = r[f.prop]
  })
  return out
}

/* ---------------- 交互 ---------------- */
function onPhysicalTypeChange() { emit('physical-type-change', form) }
function onSelectChange(f) { if (f.prop === 'sexFlag') emit('select-change', form) }
function onSameAddress() { form.homeAddress = form.residenceAddress || ''; emit('same-address', form) }
function onDeletePhoto() { form.idcardPhoto = ''; emit('delete-photo', form) }

let parseTimer = null
function onFieldBlur(f) {
  if (f.prop !== 'idCardNo') return
  const no = String(form.idCardNo || '').trim()
  if (!/^\d{17}[\dXx]$/.test(no)) return
  clearTimeout(parseTimer)
  parseTimer = setTimeout(async () => {
    let r = null
    try { r = await regApi.parseIdCard(no) } catch (e) { r = null }
    const data = r?.data || r || null
    const birthday = data?.birthday || (no.slice(6, 10) + '-' + no.slice(10, 12) + '-' + no.slice(12, 14))
    const sexFlag = data?.sexFlag || (Number(no[16]) % 2 === 1 ? '1' : '2')
    if (birthday) form.birthday = birthday
    if (sexFlag) form.sexFlag = String(sexFlag)
  }, 200)
}
function onBirthdayChange(f) { if (f?.prop === 'birthday' || !f) { /* 出生日期变更可扩展刷新年龄 */ } }

function onBeforeClose(done) {
  emit('close')
  done()
}

/* ---------------- 校验 ---------------- */
function validate() {
  Object.keys(errors).forEach((k) => delete errors[k])
  let ok = true
  for (const f of ALL_FIELDS) {
    if (!f.required) continue
    const v = form[f.prop]
    if (v === '' || v === null || v === undefined) { errors[f.prop] = `请填写${f.label}`; ok = false }
  }
  if (form.phone && !/^(1[3-9]\d{9}|0\d{2,3}-?\d{7,8})$/.test(form.phone)) {
    errors.phone = '手机号 11 位或固话（可带 -）'; ok = false
  }
  nextTick(() => {
    if (!ok) {
      const first = bodyRef.value?.querySelector('.cf-err [data-field], .cf-field.cf-err')
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  })
  return ok
}
function onConfirm() {
  if (!validate()) { ElMessage.warning('请先补全必填项'); return }
  emit('save', { form: { ...form }, updateArchive: updateArchive.value })
  visible.value = false
}

defineExpose({ validate, form, getForm: () => ({ ...form }) })
</script>

<style scoped>
.ped-drawer :deep(.el-drawer) { max-width: 600px; }
.ped-head { display: flex; align-items: center; gap: 8px; }
.ped-head-bar { width: 3px; height: 15px; border-radius: 2px; background: #0f8f83; }
.ped-head-title { font-size: 15px; font-weight: 600; color: #1f2329; }
.ped-head-sub { font-size: 12px; color: #8a97a6; margin-left: 6px; }
.ped-body { padding: 4px 4px 12px; }
.ped-keep-check { position: absolute; right: 0; bottom: -18px; font-size: 11px; z-index: 2; }
.ped-card-panel { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.ped-photo { width: 100%; height: 120px; border: 1px dashed #cdd7e2; border-radius: 8px; background: #fafcfe;
  display: flex; align-items: center; justify-content: center; overflow: hidden; box-sizing: border-box; }
.ped-photo img { max-width: 100%; max-height: 100%; object-fit: contain; }
.ped-photo-empty { font-size: 12px; color: #aeb9c6; }
.ped-card-ops { display: flex; gap: 8px; flex-wrap: wrap; }
.ped-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.ped-foot-btns { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.ped-form :deep(.el-drawer__body) { padding-top: 4px; }
.ped-form :deep(.el-drawer__footer) { border-top: 1px solid #eef1f5; padding: 10px 16px; }
</style>
