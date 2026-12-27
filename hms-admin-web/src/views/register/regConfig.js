/**
 * 现场登记「人员信息区」字段配置。
 * 控件判定严格按提示词第二章 R1~R7：固定值域 <=5 普通下拉 / >5 可检索下拉；
 * 整数 -> 1/9 短框；字符串 >100 -> 区块底部整行长文本；日期 -> 日期选择器；只读回填 -> 灰底只读。
 * 栅格统一 9 列（grid-template-columns: repeat(9,1fr)）。
 */
export const GROUPS = [
  { key: 'A', title: 'A 业务识别' },
  { key: 'B', title: 'B 身份信息' },
  { key: 'C', title: 'C 联系方式' },
  { key: 'D', title: 'D 单位信息' },
  { key: 'E', title: 'E 人群标记' },
  { key: 'F', title: 'F 长文本（区块底部，整行）' }
]

// rule 为该字段按「值域 / 类型 / 长度」判定的目标规则，运行时由 resolveControl 结合实际字典值域数落实
const F = (prop, label, rule, span, group, extra = {}) => ({ prop, label, rule, span, group, ...extra })

export const FIELDS = [
  // A 业务识别
  F('peNo', '体检号', 'R7', 2, 'A', { maxlength: 20, placeholder: '保存后自动生成 TJ+日期+4位流水' }),
  F('registerDate', '登记日期', 'R6', 2, 'A', { required: true }),
  F('physicalTypeFlag', '体检类别', 'R1', 2, 'A', { dictCode: 'physicalType', required: true }),
  F('hospitalAreaFlag', '院区', 'R1', 2, 'A', { dictCode: 'hospitalArea', required: true }),
  // B 身份信息
  F('name', '姓名', 'R5', 2, 'B', { maxlength: 50, required: true }),
  F('enName', '英文姓名', 'R5', 2, 'B', { maxlength: 100 }),
  F('idTypeFlag', '证件类型', 'R1', 2, 'B', { dictCode: 'idType', required: true }),
  F('idCardNo', '证件号码', 'R5', 2, 'B', { maxlength: 30, required: true, parseIdCard: true }),
  F('sexFlag', '性别', 'R1', 1, 'B', { dictCode: 'sex', required: true }),
  F('birthday', '出生日期', 'R6', 2, 'B', { required: true }),
  F('age', '年龄', 'R3', 1, 'B', { required: true, min: 0, max: 150 }),
  // C 联系方式
  F('phone', '联系电话', 'R5', 2, 'C', { maxlength: 20, required: true }),
  F('nationalityFlag', '国籍', 'R2', 2, 'C', { dictCode: 'nationality' }),
  F('nationFlag', '民族', 'R2', 2, 'C', { dictCode: 'nation' }),
  F('cultureFlag', '文化程度', 'R2', 2, 'C', { dictCode: 'culture' }),
  F('occupationFlag', '职业', 'R2', 2, 'C', { dictCode: 'occupation', requiredIf: 'occupation' }),
  F('marriageFlag', '婚姻状况', 'R1', 1, 'C', { dictCode: 'marriage' }),
  F('residenceTypeFlag', '户口类型', 'R1', 1, 'C', { dictCode: 'residenceType' }),
  // D 单位信息（长文本工作单位下沉到 F 组底部）
  F('deptName', '部门', 'R5', 3, 'D', { maxlength: 100 }),
  F('introducerId', '介绍人', 'R2', 2, 'D', { dictCode: 'introducer', remote: true }),
  F('userLevelFlag', '用户等级', 'R2', 2, 'D', { dictCode: 'userLevel' }),
  F('reportGetFlag', '报告领取方式', 'R1', 2, 'D', { dictCode: 'reportGet', required: true }),
  F('dataSourceFlag', '数据来源', 'R2', 2, 'D', { dictCode: 'dataSource' }),
  F('precheckPeriod', '预检时段', 'R2', 2, 'D', { dictCode: 'precheckPeriod', remote: true }),
  // E 人群标记
  F('pregnantFlag', '是否怀孕', 'R1', 1, 'E', { dictCode: 'pregnant', showIfFemale: true }),
  F('breakfastFlag', '免费早餐', 'R1', 1, 'E', { dictCode: 'breakfast' }),
  F('groupNum', '团体人数', 'R3', 1, 'E', { min: 1, max: 9999, showIfGroup: true }),
  // F 长文本（整行，区块底部）
  F('workUnit', '工作单位', 'R4', 9, 'F', { maxlength: 200, rows: 2, requiredIf: 'unit' }),
  F('residenceAddress', '户籍地址', 'R4', 9, 'F', { maxlength: 200, rows: 2 }),
  F('homeAddress', '家庭地址', 'R4', 9, 'F', { maxlength: 200, rows: 2 }),
  F('remark', '备注', 'R4', 9, 'F', { maxlength: 500, rows: 3, showCount: true })
]

/** 长文本字段（用于验收：必须位于区块底部且不与短字段交叉） */
export const LONG_FIELDS = FIELDS.filter((f) => f.rule === 'R4').map((f) => f.prop)
export const INT_FIELDS = FIELDS.filter((f) => f.rule === 'R3').map((f) => f.prop)

/** 必填字段（第六章第 7 条） */
export const REQUIRED = [
  ...FIELDS.filter((f) => f.required).map((f) => f.prop),
  'packageId'
]

/**
 * 控件判定：按实际字典值域个数落实 R1/R2；
 * 值域 >5 的 R1 字段（如证件类型 6 项）自动升级为可检索下拉。
 */
export function resolveControl(f, dictMap) {
  if (f.rule === 'R1' || f.rule === 'R2') {
    const n = (dictMap?.[f.dictCode] || []).length
    if (f.rule === 'R2' || f.remote || n > 5) return 'searchSelect'
    if (n === 2) return 'radio'
    return 'select'
  }
  return {
    R3: 'int', R4: 'textarea', R5: 'input', R6: 'date', R7: 'readonly'
  }[f.rule] || 'input'
}

/** 默认表单值 */
export function defaultForm(cfg = {}) {
  return {
    peNo: '', registerDate: new Date().toISOString().slice(0, 10),
    physicalTypeFlag: cfg.defaultPhysicalType || '01', hospitalAreaFlag: cfg.defaultHospitalArea || '01',
    examMethodFlag: '01', // 体检方式（到院/外出，核心必填）
    examNatureFlag: '01', // 体检性质（01 体检 / 02 复检 / 03 代检）
    name: '', enName: '', pinyinCode: '',
    idTypeFlag: cfg.defaultIdType || '01', idCardNo: '', sexFlag: '', birthday: '', age: null, ageMonths: null,
    phone: '', nationalityFlag: cfg.defaultNationality || 'CHN', nationFlag: cfg.defaultNation || '01',
    cultureFlag: '', occupationFlag: '', marriageFlag: '', residenceTypeFlag: '',
    workUnit: '', deptName: '', introducerId: '', userLevelFlag: '',
    unitId: '', unitCode: '', contractId: '', contractCode: '',
    reportGetFlag: cfg.defaultReportGet || '01', dataSourceFlag: cfg.defaultDataSource || '01',
    precheckPeriod: '', pregnantFlag: '0', breakfastFlag: '0', groupNum: null,
    residenceAddress: '', homeAddress: '', remark: '',
    // 补充信息区新增字段
    precheckTime: '', introducerDept: '', familyPhone: '', identityDesc: '',
    usePlace: '', packageNameRemark: '', examYear: '', groupDesc: '', keepUnit: false,
    idcardPhoto: '', sitePhoto: ''
  }
}

/** 组合项目明细表列（顺序固定，第四章 4.2） */
export const ITEM_COLUMNS = [
  { prop: 'index', label: '序号', width: 60 },
  { prop: 'name', label: '组合项目名称', minWidth: 180 },
  { prop: 'deptName', label: '科室', width: 120 },
  { prop: 'originPrice', label: '原价', width: 100, align: 'right' },
  { prop: 'unitPrice', label: '价格', width: 120, editable: 'price' },
  { prop: 'discount', label: '折扣', width: 110, editable: 'discount' },
  { prop: 'finalPrice', label: '折扣价', width: 110, align: 'right' },
  { prop: 'payType', label: '支付方式', width: 110 },
  { prop: 'physicalTypeFlag', label: '体检类别', width: 100 },
  { prop: 'packageName', label: '所属套餐', width: 130 },
  { prop: 'packageType', label: '套餐类型', width: 100 },
  { prop: 'sexFlag', label: '性别', width: 70 },
  { prop: 'marriageFlag', label: '婚姻', width: 70 },
  { prop: 'action', label: '操作', width: 90 }
]

/** 收费项目明细表列（第四章 4.3） */
export const FEE_COLUMNS = [
  { prop: 'feeName', label: '费用名称' },
  { prop: 'feeType', label: '费用类型' },
  { prop: 'relatedItem', label: '关联项目' },
  { prop: 'price', label: '价格' },
  { prop: 'allowDiscount', label: '是否允许打折' },
  { prop: 'action', label: '操作' }
]
