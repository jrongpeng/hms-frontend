/**
 * V2.0 功能优化统一接口层。
 *
 * 约定：所有请求 silent（不弹全局错误），失败返回空值，
 * 保证后端 8079 未启动或某接口未就绪时，九项优化的交互仍可完整验证。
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
  // 表格列设置（显示列 + 列顺序，按当前操作人员存库）
  columnPrefGet: (pageCode) => get('/table-column/get', { pageCode }),
  columnPrefSave: (data) => post('/table-column/save', { ...ctx(data?.pageCode || '', 'table.column.save'), ...data }),
  columnPrefReset: (data) => post('/table-column/reset', { ...ctx(data?.pageCode || '', 'table.column.reset'), ...data }),
  columnPrefList: (pageCode) => get('/table-column/list', { pageCode }),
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
  // V4：按体检类型预览下一个体检号（不落库）
  visitNextNo: (examType = 'HEALTH') => get('/visit/next-no', { examType }),
  visitItems: (visitNo) => get('/visit/items', { visitNo }),
  addItem: (data) => post('/visit/add-item', { ...ctx('onsite-register', 'visit.add-item'), ...data }),
  // 结算与折扣审批
  settlementCalc: (data) => post('/settlement/calc', { ...ctx('settlement', 'settlement.calc'), ...data }),
  settlementSubmit: (data) => post('/settlement/submit', { ...ctx('settlement', 'settlement.submit'), ...data }),
  settlementVoid: (data) => post('/settlement/void', { ...ctx('settlement', 'settlement.void'), ...data }),
  settlementList: (visitNo) => get('/settlement/list', { visitNo }),
  settlementPage: (params) => get('/settlement/page', params),
  discountApplyList: () => get('/discount-apply/list'),
  discountApplyApproved: (visitNo) => get('/discount-apply/approved', { visitNo }),
  discountApplyPage: (params) => get('/discount-apply/page', params),
  discountApplyCreate: (data) => post('/discount-apply/create', { ...ctx('settlement', 'discount.apply'), ...data }),
  discountApplyApprove: (data) => post('/discount-apply/approve', { ...ctx('settlement', 'discount.approve'), ...data }),
  // 团体合同与名单导入配对
  contractList: (params) => get('/group-contract/list', params),
  contractPage: (params) => get('/group-contract/page', params),
  contractDetail: (id) => get('/group-contract/' + id),
  contractSave: (data) => post('/group-contract/save', { ...ctx('group-contract', 'contract.save'), ...data }),
  contractStatus: (data) => post('/group-contract/status', { ...ctx('group-contract', 'contract.status'), ...data }),
  contractPackageList: (contractId) => get('/group-contract/package/list', { contractId }),
  contractPackageOptions: () => get('/group-contract/package/options'),
  contractPackageSave: (data) => post('/group-contract/package/save', { ...ctx('group-contract', 'contract.package.save'), ...data }),
  contractPackageDelete: (data) => post('/group-contract/package/delete', { ...ctx('group-contract', 'contract.package.delete'), ...data }),
  // 主数据·检查单（主子表）
  checkSheetList: (params) => get('/md/check-sheet/list', params),
  checkSheetNextCode: () => get('/md/check-sheet/next-code'),
  checkSheetSave: (data) => post('/md/check-sheet/save', { ...ctx('md-check-sheet', 'checkSheet.save'), ...data }),
  checkSheetDelete: (data) => post('/md/check-sheet/delete', { ...ctx('md-check-sheet', 'checkSheet.delete'), ...data }),
  checkSheetDetails: (sheetId) => get('/md/check-sheet/details', { sheetId }),
  checkSheetDetailSave: (data) => post('/md/check-sheet/detail-save', { ...ctx('md-check-sheet', 'checkSheet.detailSave'), ...data }),
  checkSheetDetailDelete: (data) => post('/md/check-sheet/detail-delete', { ...ctx('md-check-sheet', 'checkSheet.detailDelete'), ...data }),
  rosterTemplate: () => get('/roster/template'),
  rosterImport: (data) => post('/roster/import', { ...ctx('group-contract', 'roster.import'), ...data }),
  rosterMatch: (data) => post('/roster/match', { ...ctx('group-contract', 'roster.match'), ...data }),
  // 知识库维护二级三页
  kbExamItems: (campusName) => get('/kb/exam-items', { campusName }),
  kbComboItems: (campusName) => get('/kb/combo-items', { campusName }),
  kbPackages: (campusName) => get('/kb/packages', { campusName }),
  kbSave: (data) => post('/kb/save', { ...ctx('kb-maintain', 'kb.save'), ...data }),
  // 基础数据清单（科室 / 诊断 / 体检项目 / 组合项目，数据由 xlsx 导入数据库）
  catalog: (type, params) => get('/catalog/' + type, params),
  catalogSave: (data) => post('/catalog/save', { ...ctx('catalog', 'catalog.save'), ...data }),
  catalogCreate: (data) => post('/catalog/create', { ...ctx('catalog', 'catalog.create'), ...data }),
  catalogDelete: (data) => post('/catalog/delete', { ...ctx('catalog', 'catalog.delete'), ...data }),
  catalogRestore: (data) => post('/catalog/restore', { ...ctx('catalog', 'catalog.restore'), ...data }),
  catalogPurge: (data) => post('/catalog/purge', { ...ctx('catalog', 'catalog.purge'), ...data }),
  deptOptions: () => get('/catalog/dept-options'),
  // 全量操作日志
  operLogList: (params) => get('/oper-log/list', params),
  operLogPage: (params) => get('/oper-log/page', params),
  operLogWrite: (data) => post('/oper-log/write', { ...ctx(), ...data }),
  // V3：导检单 / 条码单拖拽设计模板
  slipFields: () => get('/slip/fields'),
  slipTemplates: () => get('/slip/templates'),
  slipTemplate: (type) => get('/slip/template', { type }),
  slipTemplateSave: (data) => post('/slip/template/save', { ...ctx('slip-design', 'slip.template.save'), ...data }),
  slipTemplateReset: (type) => post('/slip/template/reset', { ...ctx('slip-design', 'slip.template.reset'), templateType: type }),
  // JimuReport 导检单套打
  jimuGuideSlip: (visitNo) => get('/jmreport/guide-slip', { visitNo }),
  // 导检单打印方式（系统参数 print.guide.engine：JIMU / ITEXT / HTML）
  guidePrintEngine: () => get('/print/guide-engine'),
  // 真实打印服务：出纸目的地（print.printer.name / print.pdf.dir）、本机打印机清单、出单
  printSettings: () => get('/print/settings'),
  printPrinters: () => get('/print/printers'),
  printDispatch: (data) => post('/print/dispatch', { ...ctx('print-dispatch', 'print.dispatch'), ...data }),
  // 导检单版式（print.guide.layout：STD / ZONE / TIMELINE / COMPACT / CARD / CUSTOM）
  guideLayouts: () => get('/print/guide-layouts'),
  // 体检中心抬头（print.center.name / nameEn / addr / tel）
  guideCenter: () => get('/print/guide-center'),
  // V3：组合项目导检单 / 报告单双排序
  comboSortList: () => get('/combo-sort/list'),
  comboSortSave: (rows) => post('/combo-sort/save', { ...ctx('kb-combo-sort', 'combo.sort.save'), rows }),
  // V3：体检科室（图一「编辑科室」）
  examDeptList: () => get('/exam-dept/list'),
  examDeptSave: (data) => post('/exam-dept/save', { ...ctx('exam-department', 'exam.dept.save'), ...data }),
  examDeptDelete: (id) => post('/exam-dept/delete', { ...ctx('exam-department', 'exam.dept.delete'), id }),
  // V3：科室结果录入（刷体检号）—— 三级联动 + 结果模板
  deptResultScan: (visitNo, round) => get('/dept-result/scan', { visitNo, ...(round ? { round } : {}) }),
  deptResultComboItems: (comboCode) => get('/dept-result/combo-items', { comboCode }),
  deptResultTemplates: (itemCode, keyword = '') => get('/dept-result/templates', { itemCode, keyword }),
  deptResultSave: (data) => post('/dept-result/save', { ...ctx('dept-result', 'dept.result.save'), ...data }),
  deptResultList: (visitNo, round) => get('/dept-result/list', { visitNo, ...(round ? { round } : {}) }),
  deptResultVisitItems: (visitNo, round) => get('/dept-result/visit-items', { visitNo, ...(round ? { round } : {}) }),
  // 复查（复检）轮次：体检号不变，1 初检 / 2 第1次复查 …（pe_reexam_batch）
  reexamRounds: (no) => get('/reexam/rounds', { no }),
  reexamCreate: (data) => post('/reexam/batch/create', data),
  reexamCompare: (no, round) => get('/reexam/compare', { no, round }),
  reexamReport: (no, round) => get('/reexam/report', { no, round }),
  reexamStatus: (data) => post('/reexam/batch/status', data),
  deptResultComboStatus: (data) => post('/dept-result/combo-status', { ...ctx('dept-result', 'dept.result.combo.status'), ...data }),
  deptResultDeptPersons: (deptName) => get('/dept-result/dept-persons', { deptName }),
  deptResultSummary: (visitNo, deptName, comboName) => get('/dept-result/summary', { visitNo, deptName, comboName }),
  deptResultSummarySave: (data) => post('/dept-result/summary/save', { ...ctx('dept-result', 'dept.result.summary.save'), ...data }),
  // 在检管理：真实登记人员列表（pe 主链路，默认仅今天）
  examDateConfirm: (data) => post('/exam-date/confirm', data),
  inspectList: (params) => get('/reg/inspect-list', params),
  inspectCombos: (visitNo) => get('/reg/inspect-combos', { visitNo }),
  inspectSettlements: (visitNo) => get('/reg/inspect-settlements', { visitNo }),
  inspectSettlementPay: (data) => post('/reg/inspect-settlement/pay', { ...ctx('inspect', 'inspect.settlement.pay'), ...data }),
  inspectSettlementReverse: (data) => post('/reg/inspect-settlement/reverse', { ...ctx('inspect', 'inspect.settlement.reverse'), ...data }),

  // ===== V5：两层关系 + 三处双表格 =====
  comboChildren: (comboCode) => get('/combo/children', { comboCode }),
  comboExamItems: (campusName) => get('/combo/exam-items', { campusName }),
  comboChildrenSave: (data) => post('/combo/children/save', { ...ctx('kb-combo-items', 'combo.children.save'), ...data }),
  packageCombos: (packageCode) => get('/package/combos', { packageCode }),
  packageComboCandidates: (campusName) => get('/package/combo-candidates', { campusName }),
  packageCombosSave: (data) => post('/package/combos/save', { ...ctx('kb-packages', 'package.combos.save'), ...data }),
  orderComboAll: (campusName, visitNo) => get('/order/combo/all', { campusName, visitNo }),
  orderComboSelected: (visitNo) => get('/order/combo/selected', { visitNo }),
  orderComboAdd: (data) => post('/order/combo/add', { ...ctx('onsite-register', 'order.combo.add'), ...data }),
  orderComboRemove: (data) => post('/order/combo/remove', { ...ctx('onsite-register', 'order.combo.remove'), ...data }),
  orderComboApplyPackage: (data) => post('/order/combo/apply-package', { ...ctx('onsite-register', 'order.combo.apply-package'), ...data }),

  // ===== V6：总检诊台（对应提示词 /api/medicare/* 口径） =====
  generalList: (keyword, limit = 50) => get('/general/list', { keyword, limit }),
  generalLock: (data) => post('/general/lock', { ...ctx('general-check', 'lock.create'), ...data }),
  generalUnlock: (data) => post('/general/unlock', { ...ctx('general-check', 'lock.release'), ...data }),
  generalPerson: (visitNo) => get('/general/person', { visitNo }),
  generalTip: (visitNo) => get('/general/tip', { visitNo }),
  generalResults: (visitNo, tab) => get('/general/results', { visitNo, tab }),
  generalPositive: (visitNo) => get('/general/positive', { visitNo }),
  generalPositiveUpdate: (data) => post('/general/positive/update', { ...ctx('general-check', 'positive.update'), ...data }),
  generalDiagSearch: (keyword) => get('/general/diagnosis/search', { keyword }),
  generalDiagGroups: () => get('/general/diagnosis/groups'),
  generalDiagList: (visitNo) => get('/general/diagnosis/list', { visitNo }),
  generalDiagAdd: (data) => post('/general/diagnosis/add', { ...ctx('general-check', 'diagnosis.add'), ...data }),
  generalDiagUpdate: (data) => post('/general/diagnosis/update', { ...ctx('general-check', 'diagnosis.update'), ...data }),
  generalDiagRemove: (data) => post('/general/diagnosis/remove', { ...ctx('general-check', 'diagnosis.remove'), ...data }),
  generalAction: (data) => post('/general/action', { ...ctx('general-check', 'general.action'), ...data }),
  generalSubmit: (data) => post('/general/submit', { ...ctx('general-check', 'general.submit'), ...data }),
  generalRevoke: (data) => post('/general/revoke', { ...ctx('general-check', 'general.revoke'), ...data }),
  generalAuditNoPass: (limit) => get('/general/audit-no-pass', { limit }),

  // ===== 个人登记：页面元数据 / 登记读回 / 档案 / 历史 / 渠道排序 =====
  personalMeta: () => get('/personal/meta'),
  personalDetail: (visitNo) => get('/personal/detail', { visitNo }),
  personalArchive: (params) => get('/personal/archive', params),
  personalHistory: (limit = 20) => get('/personal/history', { limit }),
  personalChannelSort: (channels) => post('/personal/channel-sort', { ...ctx('personal-register', 'card.sort'), channels })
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
  'print.guide.engine': 'JIMU',
  'print.center.name': '阳光健康体检中心',
  'print.center.nameEn': '',
  'print.center.addr': 'XX 市 XX 区 XX 路 88 号',
  'print.center.tel': '400-800-1200',
  'print.guide.tip': '空腹项目（抽血、腹部彩超）请于 10:00 前完成，检查前禁食 8~12 小时；腹部彩超需憋尿，检查前 30 分钟饮水约 500ml；全部完成后将本单交回导检台。',
  'print.guide.qrcode': '',
  'print.printer.name': '',
  'print.pdf.dir': 'D:/hms-print',
  'discount.personal.max': '85.00',
  'tab.close.confirm': 'false',
  'ui.ai.float.show': 'true'
}

export async function loadParams() {
  const list = await v2Try(v2Api.params(), [])
  const out = { ...defaultParams }
  if (Array.isArray(list)) list.forEach((p) => { if (p?.paramKey) out[p.paramKey] = p.paramValue })
  return out
}
