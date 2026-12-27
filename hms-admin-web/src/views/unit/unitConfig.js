/**
 * 单位登记字段配置：严格对齐《体检系统表结构字典.xlsx》「单位档案」24 项。
 * 不增不减：无联系人 / 联系电话 / 备注 / 启停用 / 排序号。
 * 控件判定 R1~R8 由 type + 配套只读字段表达。
 */

export const GROUPS = [
  { key: 'basic', title: '基本信息' },
  { key: 'industry', title: '行业与规模' },
  { key: 'contact', title: '联系方式与法人' },
  { key: 'status', title: '档案状态' }
]

/** span=2 表示整行，其余为半行（弹窗双列） */
export const FIELDS = [
  // 2.1 基本信息（10）
  { prop: 'organizationArchivesId', label: '单位档案ID', group: 'basic', type: 'hidden' },
  { prop: 'organizationCode', label: '单位编码', group: 'basic', type: 'readonly', placeholder: '保存后自动生成（DW + 6 位）', mono: true },
  { prop: 'creditCode', label: '统一社会信用代码', group: 'basic', type: 'text', maxlength: 18, uppercase: true, pattern: '^[0-9A-Z]{18}$', tip: '18 位数字或大写字母，可为空' },
  { prop: 'organizationType', label: '单位类型', group: 'basic', type: 'search-select', dictKey: 'organizationType', required: true, pair: 'organizationTypeName' },
  { prop: 'organizationTypeName', label: '单位类型', group: 'basic', type: 'readonly' },
  { prop: 'name', label: '单位名称', group: 'basic', type: 'text', maxlength: 100, required: true, tip: '1–100 字，全库唯一' },
  { prop: 'area', label: '地区', group: 'basic', type: 'search-select', dictKey: 'area', required: true, pair: 'areaCode', matchExtra: 'areaCode' },
  { prop: 'areaCode', label: '地区编码', group: 'basic', type: 'readonly', mono: true },
  { prop: 'alphabet', label: '字母索引', group: 'basic', type: 'text', maxlength: 10, uppercase: true, auto: 'pinyin', tip: '名称变更且为空时自动生成，可手工覆盖' },
  { prop: 'organizationStructureCode', label: '隶属结构编码', group: 'basic', type: 'text', maxlength: 30 },

  // 2.2 行业与规模（6，名称 + 字典 ID 成对）
  { prop: 'industryCategory', label: '行业类别', group: 'industry', type: 'search-select', dictKey: 'industryCategory', pair: 'industryCategoryId' },
  { prop: 'industryCategoryId', label: '行业类别ID', group: 'industry', type: 'readonly', mono: true },
  { prop: 'economicType', label: '经济类型', group: 'industry', type: 'search-select', dictKey: 'economicType', pair: 'economicTypeId' },
  { prop: 'economicTypeId', label: '经济类型ID', group: 'industry', type: 'readonly', mono: true },
  { prop: 'enterpriseScale', label: '企业规模', group: 'industry', type: 'select', dictKey: 'enterpriseScale', pair: 'enterpriseScaleId' },
  { prop: 'enterpriseScaleId', label: '企业规模ID', group: 'industry', type: 'readonly', mono: true },

  // 2.3 联系方式与法人（6）
  { prop: 'address', label: '地址', group: 'contact', type: 'textarea', span: 2, maxlength: 200, rows: 2 },
  { prop: 'postCode', label: '邮编', group: 'contact', type: 'text', maxlength: 6, narrow: true, pattern: '^\\d{6}$' },
  { prop: 'email', label: '邮箱', group: 'contact', type: 'text', maxlength: 60, pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$' },
  { prop: 'fax', label: '传真', group: 'contact', type: 'text', maxlength: 30, pattern: '^[\\d\\-+() ]{6,30}$' },
  { prop: 'legalPerson', label: '法人', group: 'contact', type: 'text', maxlength: 30 },
  { prop: 'legalPersonCertificateNo', label: '法人证件号', group: 'contact', type: 'text', maxlength: 18, uppercase: true, pattern: '^(\\d{15}|\\d{17}[\\dX])$' },

  // 2.4 档案状态（2）
  { prop: 'hideFlag', label: '隐藏标记', group: 'status', type: 'switch', pair: 'hideFlagName' },
  { prop: 'hideFlagName', label: '隐藏标记', group: 'status', type: 'readonly' }
]

/** 查询区条件（第四章） */
export const QUERY_FIELDS = [
  { prop: 'name', label: '单位名称', type: 'text', placeholder: '单位名称' },
  { prop: 'organizationCode', label: '单位编码', type: 'text', placeholder: 'DW 编码' },
  { prop: 'creditCode', label: '统一社会信用代码', type: 'text', placeholder: '18 位信用代码' },
  { prop: 'organizationType', label: '单位类型', type: 'dict', dictKey: 'organizationType', valueKey: 'dictCode', labelKey: 'dictName' },
  { prop: 'areaCode', label: '地区', type: 'dict', dictKey: 'area', valueKey: 'areaCode', labelKey: 'dictName' },
  { prop: 'hideFlag', label: '隐藏标记', type: 'select', options: [['0', '否'], ['1', '是']] },
  { prop: 'industryCategoryId', label: '行业类别', type: 'dict', dictKey: 'industryCategory', valueKey: 'dictId', labelKey: 'dictName' }
]

/** 列表 12 列（复选框由 ProTable 注入，操作列由 ProTable inject） */
export const COLUMNS = [
  { prop: 'organizationCode', label: '单位编码', minWidth: 110, mono: true },
  { prop: 'name', label: '单位名称', minWidth: 190 },
  { prop: 'creditCode', label: '统一社会信用代码', minWidth: 175, mono: true },
  { prop: 'organizationTypeName', label: '单位类型', minWidth: 100 },
  { prop: 'area', label: '地区', minWidth: 100 },
  { prop: 'industryCategory', label: '行业类别', minWidth: 100 },
  { prop: 'economicType', label: '经济类型', minWidth: 100 },
  { prop: 'enterpriseScale', label: '企业规模', minWidth: 95 },
  { prop: 'legalPerson', label: '法人', minWidth: 90 },
  { prop: 'hideFlagName', label: '隐藏标记', minWidth: 90 }
]

export function emptyForm() {
  return {
    organizationArchivesId: '', organizationCode: '', creditCode: '', organizationType: '',
    organizationTypeName: '', name: '', area: '', areaCode: '', alphabet: '',
    organizationStructureCode: '', industryCategory: '', industryCategoryId: '',
    economicType: '', economicTypeId: '', enterpriseScale: '', enterpriseScaleId: '',
    address: '', postCode: '', email: '', fax: '', legalPerson: '',
    legalPersonCertificateNo: '', hideFlag: 0, hideFlagName: '否'
  }
}

/** 提交报文：隐藏主键 / 编码由后端生成；空串转 null 由后端统一处理 */
export function payload(form) {
  const out = {}
  FIELDS.forEach((f) => {
    if (f.type === 'hidden' || f.prop === 'organizationCode') return
    let v = form[f.prop]
    if (typeof v === 'string') v = v.trim()
    out[f.prop] = v === '' ? null : v
  })
  if (form.organizationArchivesId) out.organizationArchivesId = form.organizationArchivesId
  return out
}
