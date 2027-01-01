/**
 * 职业健康直报（疑似职业病 / 职业禁忌证台账）接口层（P2-4）。
 * 后端 OccReportController，统一挂 /admin/v2/occ/report。
 *
 * 口径：判定不猜词，走库里 pe_occ_factor_disease 映射出的病名目录（疑似 70 条 / 禁忌 117 条），
 * 与该人 general_check_diagnosis 的总检诊断做核心词互含匹配；无诊断即无命中，只能手工登记。
 *
 * 注意：报告卡 id、单位 id 均为长整型，后端把 Long 序列化成字符串，前端一律按字符串透传。
 */
import request from '@/utils/request'

const B = '/admin/v2/occ/report'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })
const del = (path) => request.delete(B + path, { silent: true })

export const occReportApi = {
  overview: () => get('/overview'),
  page: (params) => get('/page', params),
  detail: (id) => get('/' + id),
  /** 按人扫描生成：对全部职业健康体检人员按危害因素 + 总检诊断匹配病名目录 */
  scan: () => post('/scan', {}),
  save: (data) => post('/save', data),
  setState: (id, state, remark) => post('/' + id + '/state', { state, remark }),
  remove: (id) => del('/' + id),

  /* 上报包（ZIP：台账 CSV + manifest.json） */
  exportBatch: (data) => post('/export', data),
  batchPage: (params) => get('/batch/page', params),
  downloadUrl: (batchNo) => (import.meta.env.VITE_API_BASE || '') + B + '/batch/' + batchNo + '/download',

  /* 字典与取数 */
  catalog: (type, keyword) => get('/catalog', { type, keyword }),
  persons: (keyword) => get('/persons', { keyword }),
  person: (peNo) => get('/person', { peNo }),
  factors: (keyword) => get('/factors', { keyword })
}

export const REPORT_STATE_NAME = { 0: '待上报', 1: '已上报', 2: '退回', 9: '作废' }
export const REPORT_STATE_TAG = { 0: 'warning', 1: 'success', 2: 'danger', 9: 'info' }
export const CONC_TYPE_NAME = { 1: '疑似职业病', 2: '职业禁忌证' }
export const CONC_TYPE_TAG = { 1: 'danger', 2: 'warning' }
export const STAGE_OPTIONS = ['上岗前', '在岗期间', '离岗时', '离岗后', '应急']

/**
 * 下载上报包。
 * 该端点是文件流（不是 R 包装），不能走 axios 拦截器解包，直接用 fetch 带令牌取 blob。
 */
export async function downloadBatchZip(batchNo, fileName) {
  const tk = localStorage.getItem('hms_token') || ''
  const res = await fetch(occReportApi.downloadUrl(batchNo), {
    headers: tk ? { Authorization: 'Bearer ' + tk } : {}
  })
  if (!res.ok) throw new Error('下载失败：HTTP ' + res.status)
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName || 'occ-report-' + batchNo + '.zip'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
