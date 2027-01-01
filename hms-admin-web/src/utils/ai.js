/**
 * AI 能力中心接口层（P2-5）。
 * 后端 AiAssistController，统一挂 /admin/v2/ai。
 *
 * 口径：报告辅助解读只用本次真实材料（总检结论 / 科室阳性 / 危急值），
 * 通俗解释来自可维护的知识表 ai_interpret_rule（关键词命中），未命中即如实复述。
 */
import request from '@/utils/request'

const B = '/admin/v2/ai'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })
const del = (path) => request.delete(B + path, { silent: true })

export const aiApi = {
  overview: () => get('/overview'),

  /** 可解读人员（只列已有总检结论的人） */
  candidates: (keyword, limit) => get('/interpret/candidates', { keyword, limit }),
  /** 解读原材料：人员 + 结论 + 阳性 + 危急值 + 历史 */
  person: (peNo) => get('/interpret/person', { peNo }),
  /** 生成一份解读 */
  generate: (peNo) => post('/interpret/' + encodeURIComponent(peNo), {}),
  /** 解读台账 */
  page: (params) => get('/interpret/page', params),
  /** 解读详情 */
  task: (taskId) => get('/interpret/task/' + taskId),
  /** 删除解读记录 */
  removeTask: (taskId) => del('/interpret/task/' + taskId),

  /** 解读规则 */
  rules: (keyword, statusFlag) => get('/rule/list', { keyword, statusFlag }),
  saveRule: (data) => post('/rule/save', data),
  ruleStatus: (ruleId, statusFlag) => post('/rule/' + ruleId + '/status', { statusFlag }),
  seedRules: () => post('/rule/seed', {}),

  /* ---------- 报告 OCR 结构化（AiOcrController） ---------- */
  ocrSample: () => get('/ocr/sample'),
  /** 解析报告文字：{ peNo, name, sourceFile, text } */
  ocrParse: (data) => post('/ocr/parse', data),
  ocrPage: (params) => get('/ocr/page', params),
  ocrTask: (taskId) => get('/ocr/task/' + taskId),
  /** 确认明细：{ items: [...] }，可不传直接确认已存明细 */
  ocrConfirm: (taskId, items) => post('/ocr/task/' + taskId + '/confirm', { items }),
  ocrRemove: (taskId) => del('/ocr/task/' + taskId),

  /* ---------- 智能排班建议（AiScheduleController） ---------- */
  planHistory: () => get('/schedule/history'),
  /** { dateFrom, dateTo, target, factor } */
  planGenerate: (data) => post('/schedule/generate', data),
  planList: (params) => get('/schedule/plan', params),
  /** 采纳：{ dateFrom, dateTo } */
  planApply: (data) => post('/schedule/apply', data),
  planDiscard: (planId) => post('/schedule/plan/' + planId + '/discard', {})
}

/** 风险等级展示口径（与后端 risk_level 一致）。 */
export const RISK_NAME = { 1: '基本正常', 2: '需关注', 3: '重点关注' }
export const RISK_TAG = { 1: 'success', 2: 'warning', 3: 'danger' }
/** 条目类型：诊断 / 阳性结果 / 危急值。 */
export const KIND_NAME = { DIAG: '总检结论', RESULT: '阳性结果', CRITICAL: '危急值' }
