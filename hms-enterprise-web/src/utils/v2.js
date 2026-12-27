/**
 * V2.0 功能优化统一接口层。
 *
 * 约定：所有请求 silent（不弹全局错误），失败自动回落本地演示数据，
 * 保证后端 8080 未启动或某接口未就绪时，九项优化的交互仍可完整验证。
 * 所有写操作同时上报操作日志（页面标识 / 按钮标识 / 操作人 / IP / 时间）。
 */
import request from '@/utils/request'

const V = '/admin/v2'

export function currentUser() {
  try {
    return JSON.parse(localStorage.getItem('hms_user') || 'null') || {}
  } catch (e) {
    return {}
  }
}

/** 每个写请求自动携带的操作上下文。 */
export function ctx(pageCode = '', buttonCode = '') {
  const u = currentUser()
  return {
    userId: u.username || 'admin',
    userName: u.realName || u.username || '系统管理员',
    jobNo: u.jobNo || 'A001',
    pageCode,
    buttonCode
  }
}

/** 静默调用，失败回落本地兜底值。 */
export async function v2Try(promise, fallback) {
  try {
    const data = await promise
    if (data == null) return fallback
    if (Array.isArray(data) && data.length === 0 && Array.isArray(fallback) && fallback.length) return fallback
    return data
  } catch (e) {
    return fallback
  }
}

const get = (url, params) => request.get(V + url, { params, silent: true })
const post = (url, data) => request.post(V + url, data, { silent: true })

export const v2Api = {
  // 系统参数中心
  params: () => get('/param/list'),
  paramGet: (key) => get('/param/get', { key }),
  paramSave: (key, value) => post('/param/save', { ...ctx('system-param', 'param.save'), key, value }),
  // 体检类型字典与报告模板联动
  examTypes: () => get('/dict/exam-types'),
  reportTemplates: (examType) => get('/dict/report-templates', { examType }),
  saveExamType: (data) => post('/dict/exam-type/save', { ...ctx('exam-type', 'examtype.save'), ...data }),
  // 表格列头筛选配置与条件记忆
  filterConfig: (pageCode) => get('/table-filter/config', { pageCode }),
  filterConditions: (pageCode) => get('/table-filter/conditions', { pageCode, userId: currentUser().username || 'admin' }),
  saveFilterConditions: (pageCode, conditions) => post('/table-filter/conditions', { ...ctx(pageCode, 'table.filter'), pageCode, conditions }),
  // 控制台点击统计与常用功能排序
  menuTop: (limit = 8) => get('/menu-stat/top', { userId: currentUser().username || 'admin', limit }),
  menuClick: (menuCode, menuName) => post('/menu-stat/click', {
    ...ctx('layout', 'menu.click'), menuCode, menuName, terminal: 'web'
  }),
  menuSort: (orders) => post('/menu-stat/sort', { ...ctx('dashboard', 'menu.sort'), orders }),
  // 菜单折叠与自定义图标
  menuConfig: () => get('/menu-config', { userId: currentUser().username || 'admin' }),
  saveCollapse: (collapsed) => post('/menu-config/collapse', { ...ctx('layout', 'menu.collapse'), collapsed }),
  saveIcon: (data) => post('/menu-config/icon', { ...ctx('layout', 'menu.icon'), ...data }),
  // 现场登记（到检登记 + 现场登记合并）与追加项目
  requiredFields: () => get('/visit/required-fields'),
  visitSave: (data) => post('/visit/save', { ...ctx('onsite-register', 'register.save'), ...data }),
  visitList: (limit = 20) => get('/visit/list', { limit }),
  visitItems: (visitNo) => get('/visit/items', { visitNo }),
  addItem: (data) => post('/visit/add-item', { ...ctx('onsite-register', 'visit.add-item'), ...data }),
  // 结算与折扣审批
  settlementCalc: (data) => post('/settlement/calc', { ...ctx('settlement', 'settlement.calc'), ...data }),
  settlementSubmit: (data) => post('/settlement/submit', { ...ctx('settlement', 'settlement.submit'), ...data }),
  settlementVoid: (data) => post('/settlement/void', { ...ctx('settlement', 'settlement.void'), ...data }),
  settlementList: (visitNo) => get('/settlement/list', { visitNo }),
  discountApplyList: () => get('/discount-apply/list'),
  discountApplyCreate: (data) => post('/discount-apply/create', { ...ctx('settlement', 'discount.apply'), ...data }),
  discountApplyApprove: (data) => post('/discount-apply/approve', { ...ctx('settlement', 'discount.approve'), ...data }),
  // 团体合同与名单导入配对
  contractList: (params) => get('/group-contract/list', params),
  contractDetail: (id) => get('/group-contract/' + id),
  contractSave: (data) => post('/group-contract/save', { ...ctx('group-contract', 'contract.save'), ...data }),
  contractStatus: (data) => post('/group-contract/status', { ...ctx('group-contract', 'contract.status'), ...data }),
  rosterTemplate: () => get('/roster/template'),
  rosterImport: (data) => post('/roster/import', { ...ctx('group-contract', 'roster.import'), ...data }),
  rosterMatch: (data) => post('/roster/match', { ...ctx('group-contract', 'roster.match'), ...data }),
  // 知识库维护二级三页
  kbExamItems: (campusName) => get('/kb/exam-items', { campusName }),
  kbComboItems: (campusName) => get('/kb/combo-items', { campusName }),
  kbPackages: (campusName) => get('/kb/packages', { campusName }),
  kbSave: (data) => post('/kb/save', { ...ctx('kb-maintain', 'kb.save'), ...data }),
  // 全量操作日志
  operLogList: (params) => get('/oper-log/list', params),
  operLogWrite: (data) => post('/oper-log/write', { ...ctx(), ...data })
}

/**
 * 前端操作日志上报（fire-and-forget，不阻塞业务）。
 */
export function logAction(pageCode, buttonCode, action, extra = {}) {
  v2Api.operLogWrite({ pageCode, buttonCode, action, ...extra }).catch(() => {})
}

/**
 * 读取系统参数（失败回落默认值）。
 */
export const defaultParams = {
  'register.required.fields': 'name,idCard,phone,gender,birthday',
  'table.filter.remember': 'true',
  'menu.collapse.persist': 'local',
  'report.pdf.mode': 'online',
  'print.mode': 'local',
  'discount.personal.max': '85.00'
}

export async function loadParams() {
  const list = await v2Try(v2Api.params(), [])
  const out = { ...defaultParams }
  if (Array.isArray(list)) list.forEach((p) => { if (p?.paramKey) out[p.paramKey] = p.paramValue })
  return out
}

/** 演示兜底：四类体检类型。 */
export const demoExamTypes = [
  { itemCode: 'HEALTH', itemName: '健康体检', itemValue: '1', extJson: null },
  { itemCode: 'OCCUP', itemName: '职业病体检', itemValue: '2', extJson: { hazardFactors: ['粉尘', '噪声', '化学毒物', '放射线'], certificateMark: false } },
  { itemCode: 'CERT', itemName: '健康证体检', itemValue: '3', extJson: { hazardFactors: [], certificateMark: true, validMonths: 12 } },
  { itemCode: 'STUDENT', itemName: '学生体检', itemValue: '4', extJson: null }
]

/** 演示兜底：团体合同。 */
export const demoContracts = [
  { id: '9301', contractNo: 'HT-2026-001', contractName: '2026年度员工健康体检合同', companyId: '1000000000000000101', companyName: '星辰科技有限公司', startDate: '2026-01-01', endDate: '2026-12-31', status: 1, statusName: '启用', examType: 'HEALTH' },
  { id: '9302', contractNo: 'HT-2026-002', contractName: '2026年度职业健康检查合同', companyId: '1000000000000000101', companyName: '星辰科技有限公司', startDate: '2026-03-01', endDate: '2026-09-30', status: 1, statusName: '启用', examType: 'OCCUP' },
  { id: '9303', contractNo: 'HT-2025-018', contractName: '2025年度学生体检合同', companyId: '1000000000000000102', companyName: '明德教育集团', startDate: '2025-09-01', endDate: '2025-12-31', status: 3, statusName: '作废', examType: 'STUDENT' }
]

/** 演示兜底：合同套餐与名单。 */
export const demoContractPackages = {
  '9301': [{ id: '9401', packageName: '入职体检套餐', examType: 'HEALTH', price: 280 }, { id: '9402', packageName: '健康证办理套餐', examType: 'CERT', price: 120 }],
  '9302': [{ id: '9403', packageName: '职业健康检查套餐', examType: 'OCCUP', price: 460 }],
  '9303': [{ id: '9404', packageName: '学生体检套餐', examType: 'STUDENT', price: 150 }]
}
export const demoRoster = {
  '9301': [
    { id: 'R-001', name: '张三', idCard: '3301**********0011', deptName: '研发部', packageName: '入职体检套餐', matchStatus: 1, matchStatusName: '自动匹配', matchedPackageId: '入职体检套餐', archiveNo: '复用档案' },
    { id: 'R-002', name: '李四', idCard: '3301**********0022', deptName: '市场部', packageName: '入职体检套餐', matchStatus: 1, matchStatusName: '自动匹配', matchedPackageId: '入职体检套餐', archiveNo: '复用档案' },
    { id: 'R-003', name: '王五', idCard: '3301**********0033', deptName: '财务部', packageName: '入职套餐', matchStatus: 3, matchStatusName: '待配对', matchedPackageId: null, archiveNo: 'DA9303' }
  ],
  '9302': [
    { id: 'R-101', name: '赵六', idCard: '3301**********0101', deptName: '生产部', packageName: '职业健康检查套餐', matchStatus: 1, matchStatusName: '自动匹配', matchedPackageId: '职业健康检查套餐', archiveNo: '复用档案' },
    { id: 'R-102', name: '钱七', idCard: '3301**********0102', deptName: '生产部', packageName: '职业病套餐', matchStatus: 3, matchStatusName: '待配对', matchedPackageId: null, archiveNo: 'DA9304' }
  ],
  '9303': []
}

/** 演示兜底：知识库维护三页。 */
export const demoKb = {
  examItems: [
    { id: 'ITEM-001', name: '血常规', examType: 'HEALTH', price: 25, shareScope: 2, shareScopeName: '全院共享', campusName: '总院' },
    { id: 'ITEM-002', name: '肝功能五项', examType: 'HEALTH', price: 60, shareScope: 2, shareScopeName: '全院共享', campusName: '总院' },
    { id: 'ITEM-003', name: '胸部DR', examType: 'OCCUP', price: 90, shareScope: 1, shareScopeName: '分院独享', campusName: '东院' },
    { id: 'ITEM-004', name: '纯音测听', examType: 'OCCUP', price: 45, shareScope: 1, shareScopeName: '分院独享', campusName: '东院' },
    { id: 'ITEM-005', name: '内科查体', examType: 'CERT', price: 20, shareScope: 2, shareScopeName: '全院共享', campusName: '总院' }
  ],
  comboItems: [
    { id: 'COMBO-001', name: '基础检验组合', examType: 'HEALTH', price: 0, shareScope: 2, shareScopeName: '全院共享', campusName: '总院', children: 'ITEM-001,ITEM-002' },
    { id: 'COMBO-002', name: '职业危害筛查组合', examType: 'OCCUP', price: 0, shareScope: 1, shareScopeName: '分院独享', campusName: '东院', children: 'ITEM-003,ITEM-004' }
  ],
  packages: [
    { id: 'PKG-001', name: '入职体检套餐', examType: 'HEALTH', price: 280, shareScope: 2, shareScopeName: '全院共享', campusName: '总院', children: 'COMBO-001' },
    { id: 'PKG-002', name: '职业健康检查套餐', examType: 'OCCUP', price: 460, shareScope: 1, shareScopeName: '分院独享', campusName: '东院', children: 'COMBO-002' },
    { id: 'PKG-003', name: '健康证办理套餐', examType: 'CERT', price: 120, shareScope: 2, shareScopeName: '全院共享', campusName: '总院', children: '-' }
  ]
}
