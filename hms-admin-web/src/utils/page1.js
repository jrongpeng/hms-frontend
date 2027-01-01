/**
 * 三个页面（单位登记1 / 在检管理1 / 科室体检1）专用接口层。
 * 走 /admin/v2 前缀的三个新控制器；统一静默，由页面自己决定文案与兜底。
 */
import request from '@/utils/request'

const get = (url, params) => request.get(url, { params, silent: true })
const post = (url, data) => request.post(url, data, { silent: true })

/** 静默兜底：接口异常时返回 fallback。 */
export async function tryApi(promise, fallback) {
  try {
    const data = await promise
    return data == null ? fallback : data
  } catch (e) {
    return fallback
  }
}

/* ============ 单位登记1 ============ */
export const unit1Api = {
  overview: (params) => get('/admin/v2/unit1/overview', params),
  contracts: (unitId) => get('/admin/v2/unit1/contracts', { unitId }),
  contractSave: (data) => post('/admin/v2/unit1/contract/save', data),
  contractDelete: (data) => post('/admin/v2/unit1/contract/delete', data),
  roster: (params) => get('/admin/v2/unit1/roster', params),
  receipts: (unitId) => get('/admin/v2/unit1/receipts', { unitId }),
  comboOptions: (unitId) => get('/admin/v2/unit1/combo-options', { unitId }),
  itemOptions: (params) => get('/admin/v2/unit1/item-options', params),
  settleItems: (params) => get('/admin/v2/unit1/settle/items', params),
  settlePreview: (data) => post('/admin/v2/unit1/settle/preview', data),
  settleCreate: (data) => post('/admin/v2/unit1/settle/create', data),
  settleList: (unitId) => get('/admin/v2/unit1/settle/list', { unitId }),
  unitSave: (data) => post('/admin/v2/unit1/unit/save', data),
  unitHide: (data) => post('/admin/v2/unit1/unit/hide', data),
  /** 社会信用代码查重（单位窗体信用代码后的「查询」按钮） */
  creditCheck: (credit) => get('/admin/v2/unit1/unit/credit-check', { credit }),
  /** 单位登记字典：organizationType / area / industryCategory / economicType / enterpriseScale */
  dictAll: () => get('/admin/v2/unit/dict-all'),
  ledgerUrl: (params) => {
    const qs = new URLSearchParams(params || {}).toString()
    return '/admin/v2/unit1/ledger.csv' + (qs ? '?' + qs : '')
  }
}

/* ============ 在检管理1 ============ */
export const inspectApi = {
  page: (params) => get('/admin/v2/inspect/page', params),
  detail: (no) => get('/admin/v2/inspect/detail', { no }),
  remove: (no) => post('/admin/v2/inspect/delete', { no }),
  update: (data) => post('/admin/v2/inspect/update', data),
  pay: (data) => post('/admin/v2/inspect/pay', data),
  payReverse: (payId) => post('/admin/v2/inspect/pay/reverse', { payId }),
  hisSettle: (data) => post('/admin/v2/inspect/his/settle', data),
  hisOperate: (data) => post('/admin/v2/inspect/his/operate', data),
  print: (data) => post('/admin/v2/inspect/print', data),
  itemLib: (params) => get('/admin/v2/inspect/item-lib', params),
  itemsUpdate: (data) => post('/admin/v2/inspect/items/update', data),
  health: (no) => get('/admin/v2/inspect/health', { no }),
  healthSave: (data) => post('/admin/v2/inspect/health/save', data),
  healthDelete: (data) => post('/admin/v2/inspect/health/delete', data),
  consensus: (no) => get('/admin/v2/inspect/consensus', { no }),
  consensusSave: (data) => post('/admin/v2/inspect/consensus/save', data)
}

/* ============ 科室体检1 ============ */
export const deptExamApi = {
  queue: (params) => get('/admin/v2/dept-exam/queue', params),
  entry: (params) => get('/admin/v2/dept-exam/entry', params),
  save: (data) => post('/admin/v2/dept-exam/entry/save', data),
  submit: (data) => post('/admin/v2/dept-exam/entry/submit', data),
  discard: (data) => post('/admin/v2/dept-exam/entry/discard', data),
  undoDiscard: (comboId) => post('/admin/v2/dept-exam/entry/undo-discard', { comboId }),
  ledger: (params) => get('/admin/v2/dept-exam/ledger', params),
  ledgerDelete: (comboId) => post('/admin/v2/dept-exam/ledger/delete', { comboId }),
  sync: (data) => post('/admin/v2/dept-exam/ledger/sync', data)
}
