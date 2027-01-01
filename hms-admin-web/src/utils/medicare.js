/**
 * 体检扩展业务接口层：打印工作台 / 样本采集确认 / 单位名单套餐结算。
 * 统一走 /api/medicare，静默请求由页面自行处理提示。
 */
import request from '@/utils/request'
import { logAction } from '@/utils/v2'

const BASE = '/api/medicare'

const get = (url, params) => request.get(BASE + url, { params, silent: true })
const post = (url, data) => request.post(BASE + url, data, { silent: true })

/** 静默兜底：接口未就绪时返回 fallback，不阻塞页面。 */
export async function medTry(promise, fallback) {
  try {
    const data = await promise
    return data == null ? fallback : data
  } catch (e) {
    return fallback
  }
}

export const medApi = {
  // 打印工作台
  printPending: (params) => get('/printTask/pending', params),
  printBatch: (data) => post('/printTask/print', data),
  printReprint: (data) => post('/printTask/reprint', data),
  printPage: (params) => get('/printTask/page', params),
  printItems: (id) => get(`/printTask/${id}/items`),
  // 样本采集 / 确认
  samplePending: (params) => get('/sample/pending', params),
  sampleCollect: (data) => post('/sample/collect', data),
  sampleConfirm: (data) => post('/sample/confirm', data),
  samplePage: (params) => get('/sample/page', params),
  sampleItems: (id) => get(`/sample/${id}/items`),
  // 单位业务
  orgOptions: (keyword) => get('/org/options', { keyword }),
  unitContracts: (unitId) => get('/orgUnit/contracts', { unitId }),
  unitContactSave: (data) => post('/orgUnit/contact/save', data),
  unitContractSave: (data) => post('/orgUnit/contract/save', data),
  unitContractDelete: (data) => post('/orgUnit/contract/delete', data),
  nextUnitPackageCode: () => get('/orgCombo/next-code'),
  rosterComboItems: (params) => get('/orgRoster/comboItems', params),
  baseComboOptions: (keyword) => get('/orgCombo/options', { keyword }),
  comboOptions: (keyword) => get('/orgCombo/combo-options', { keyword }),
  comboWithItems: (keyword) => get('/orgCombo/combo-items', { keyword }),
  rosterImport: (data) => post('/orgRoster/import', data),
  // 职业病名单：导入前按「体检阶段 + 危害因素」预匹配组合项目（只算不落库）
  rosterOccComboMatch: (data) => post('/orgRoster/occComboMatch', data),
  rosterBatchPage: (params) => get('/orgRoster/batch/page', params),
  rosterPage: (params) => get('/orgRoster/page', params),
  // 未自动分配套餐的名单人员及原因（导入抽屉里单独一张表）
  rosterUnassigned: (params) => get('/orgRoster/unassigned', params),
  rosterVoid: (data) => post('/orgRoster/void', data),
  rosterDelete: (data) => post('/orgRoster/delete', data),
  rosterMapping: (params) => get('/orgRoster/mapping', params),
  rosterMappingSave: (data) => post('/orgRoster/mapping/save', data),
  rosterMappingDelete: (data) => post('/orgRoster/mapping/delete', data),
  orgComboPage: (params) => get('/orgCombo/page', params),
  orgComboDetail: (id) => get(`/orgCombo/${id}`),
  orgComboBaseItems: (packageCode) => get('/orgCombo/baseItems', { packageCode }),
  orgComboSave: (data) => post('/orgCombo/save', data),
  orgComboDelete: (id) => post(`/orgCombo/delete/${id}`, {}),
  assignPage: (params) => get('/orgComboAssign/page', params),
  orgComboAssign: (data) => post('/orgCombo/assign', data),
  settlementPage: (params) => get('/orgSettlement/page', params),
  settlementItems: (id) => get(`/orgSettlement/${id}/items`),
  settlementContractPersons: (data) => post('/orgSettlement/contract-persons', data),
  settlementPersonDetails: (params) => get('/orgSettlement/person-details', params),
  settlementPersonSettle: (data) => post('/orgSettlement/person-settle', data),
  settlementPersonReverse: (data) => post('/orgSettlement/person-reverse', data),
  settlementCreate: (data) => post('/orgSettlement/create', data),
  settlementReceive: (data) => post('/orgSettlement/receive', data),
  settlementVoid: (data) => post('/orgSettlement/void', data)
}

export { logAction }

/** 条码与样本流转（/admin/v2/sample）：扫码台用的独立接口层。 */
const SF = '/admin/v2/sample'
const sget = (url, params) => request.get(SF + url, { params, silent: true })
const spost = (url, data) => request.post(SF + url, data, { silent: true })

export const sfApi = {
  overview: () => sget('/overview'),
  scan: (code) => sget('/scan', { code }),
  flow: (data) => spost('/flow', data),
  page: (params) => sget('/page', params),
  detail: (id) => sget(`/${id}`),
  print: (data) => spost('/print', data)
}

export function money(value) {
  const n = Number(value == null ? 0 : value)
  return Number.isFinite(n) ? n.toFixed(2) : '0.00'
}

export function sexText(value) {
  if (value === 1 || value === '1' || value === '男') return '男'
  if (value === 2 || value === '2' || value === '女') return '女'
  return '-'
}

export function statusTagType(status) {
  if ([2, 3, 9].includes(Number(status))) return 'danger'
  if ([1, 2].includes(Number(status))) return 'success'
  return 'info'
}
