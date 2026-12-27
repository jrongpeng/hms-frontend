/**
 * 体检知识库主数据管理（v1.0）接口层。
 * 对齐《体检知识库主数据管理前端提示词》第八章接口契约，
 * 路径按现有系统统一挂 /admin/v2/md（等价于占位的 /api/medicare/*）。
 */
import request from '@/utils/request'
import { ctx } from '@/utils/v2'

const B = '/admin/v2/md'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })

export const mdApi = {
  page: (module, params) => get(`/${module}/page`, params),
  detail: (module, code) => get(`/${module}/detail`, { code }),
  nextCode: (module) => get('/next-code', { module }),
  deptOptions: () => get('/dept-options'),
  doctorOptions: (keyword) => get('/doctor-options', { keyword }),
  itemCandidates: (params) => get('/item-candidates', params),
  comboCandidates: (params) => get('/combo-candidates', params),
  checkReference: (type, code) => get('/check-reference', { type, code }),
  preview: (code) => get('/package/preview', { code }),
  comboChargeItems: (comboCode) => get('/combo/charge-items', { comboCode }),
  chargeCandidates: (params) => get('/charge-candidates', params),
  comboExamItemsSave: (data) => post('/combo/exam-items/save', data),
  comboChargeItemsSave: (data) => post('/combo/charge-items/save', data),
  diagnosisConditions: (diagCode) => get('/diagnosis/conditions', { diagCode }),
  diagnosisConditionsSave: (data) => post('/diagnosis/conditions/save', data),
  diagnosisMatch: (data) => post('/diagnosis/match', data),
  diagnosisConditionsAutoBuild: (data) => post('/diagnosis/conditions/auto-build', data),
  diagnosisConditionsSummary: () => get('/diagnosis/conditions/summary'),
  syncPrice: (code) => post('/combo/sync-price', { ...ctx('md-combo', 'md.combo.sync'), code }),
  save: (module, main, details, pageCode) =>
    post(`/${module}/save`, { ...ctx(pageCode, `md.${module}.save`), main, details }),
  status: (module, codes, statusFlag, pageCode) =>
    post(`/${module}/status`, { ...ctx(pageCode, `md.${module}.status`), codes, statusFlag }),
  remove: (module, code, confirmName, pageCode) =>
    post(`/${module}/delete`, { ...ctx(pageCode, `md.${module}.delete`), code, confirmName })
}

/** 体检项目行内结果模板维护（与科室录结果下拉共用 dept_result_template 表） */
const TB = '/admin/v2/md/result-template'
export const tplApi = {
  list: (itemCode, keyword) => get('/result-template/list', { itemCode, keyword }),
  save: (data, pageCode) => post('/result-template/save', { ...ctx(pageCode, 'md.item.tpl.save'), ...data }),
  status: (templateCode, statusFlag, pageCode) =>
    post('/result-template/status', { ...ctx(pageCode, 'md.item.tpl.status'), templateCode, statusFlag }),
  remove: (templateCode, pageCode) =>
    post('/result-template/delete', { ...ctx(pageCode, 'md.item.tpl.delete'), templateCode })
}

/** 操作人员主数据（主数据管理 → 操作人员） */
export const operatorApi = {
  options: () => get('/operator/options'),
  page: (params) => get('/operator/page', params),
  detail: (operatorId) => get('/operator/detail', { operatorId }),
  save: (data) => post('/operator/save', data),
  remove: (operatorId) => post('/operator/delete', { operatorId }),
  status: (operatorId, statusFlag) => post('/operator/status', { operatorId, statusFlag })
}

/** 金额：¥ + 千分位 + 两位小数 */
export function money(v) {
  const n = Number(v || 0)
  return '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 固定值域字典（R1 普通下拉） */
export const DICT = {
  categoryFlag: [['1', '检验'], ['2', '检查'], ['3', '影像'], ['4', '功能'], ['5', '问卷']],
  itemTypeFlag: [['1', '常规'], ['2', '职业病'], ['3', '互认']],
  resultType: [['1', '数值'], ['2', '文本'], ['3', '阴阳性'], ['4', '选项']],
  specimenType: [['1', '血液'], ['2', '尿液'], ['3', '粪便'], ['4', '其他']],
  sexFlag: [['0', '不限'], ['1', '男'], ['2', '女']],
  marriageFlag: [['0', '不限'], ['1', '未婚'], ['2', '已婚']],
  priceMode: [['1', '明细汇总'], ['2', '手工定价']],
  physicalTypeFlag: [['1', '健康'], ['2', '职业病'], ['3', '健康证'], ['4', '学生']],
  packageType: [['1', '基础'], ['2', '专项'], ['3', '高端'], ['4', '入职'], ['5', '团检']],
  statusFlag: [['1', '启用'], ['0', '停用']]
}
export const dictLabel = (key, v) => (DICT[key] || []).find((x) => String(x[0]) === String(v))?.[1] || v || '-'
