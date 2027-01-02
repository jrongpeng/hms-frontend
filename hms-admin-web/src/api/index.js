/**
 * 统一 API 层：所有后端接口集中定义，页面只调用语义化方法。
 * 约定：列表数据一律来自后端接口，接口失败或被拦截时返回空列表，
 * 页面显示空态并在控制台留下请求告警，不再回落到任何本地演示数据。
 */
import { ElMessage } from 'element-plus'
import request from '@/utils/request'

export const authApi = {
  login: (data) => request.post('/admin/auth/login', data),
  me: () => request.get('/admin/auth/me'),
  logout: () => request.post('/admin/auth/logout', null, { silent: true })
}

/** 真实接口：统一产出 { list, total }；接口失败或返回空时给空列表，由页面显示空态。 */
export async function fetchList(url, params = {}, _unusedRows = []) {
  try {
    const data = await request.get(url, { params, silent: true })
    if (Array.isArray(data)) return { list: data, total: data.length }
    if (data && (data.list || data.records)) {
      const list = data.list || data.records
      return { list, total: Number(data.total) || list.length }
    }
    return { list: [], total: 0 }
  } catch (e) {
    console.warn('[fetchList] 接口不可用，返回空列表：', url, e?.message || e)
    return { list: [], total: 0 }
  }
}

/** 可选写接口：失败时提示错误并返回 null，不制造“成功”假象。 */
export async function safeCall(promise, fallback = null) {
  try {
    return await promise
  } catch (e) {
    ElMessage.error(e?.message || '操作失败：后端接口未响应')
    return fallback
  }
}

/** 后端统一返回体错误码中的字段级错误，绑定到表单对应输入框。 */
export function bindFieldErrors(err, formRef) {
  const map = err?.fieldErrors
  if (!map || !formRef?.value) return false
  Object.keys(map).forEach((k) => {
    const field = formRef.value.fields?.find((f) => f.prop === k)
    if (field) { field.validateState = 'error'; field.validateMessage = map[k] }
  })
  return true
}

export const registerApi = {
  list: (params) => fetchList('/admin/register/list', params, []),
  checkin: (data) => request.post('/admin/register/checkin', data, { silent: true }),
  detail: (id) => request.get(`/admin/register/${id}`, { silent: true })
}

export const resultApi = {
  save: (data) => request.post('/admin/result/save', data, { silent: true }),
  batch: (list) => request.post('/admin/result/batch', list, { silent: true }),
  failList: (params) => request.get('/admin/result/fail-list', { params, silent: true })
}

export const chiefApi = {
  pre: (visitId) => request.post(`/admin/chief/pre/${visitId}`, null, { silent: true }),
  status: (visitId, data) => request.post(`/admin/chief/status/${visitId}`, data, { silent: true })
}

/** 体检主干流程：列表读 pe_exam_order，状态流转与报告生成发放。 */
export const flowApi = {
  visitList: (params) => request.get('/admin/flow/visit-list', { params, silent: true }),
  chiefList: (stage, keyword) => request.get('/admin/flow/chief-list', { params: { stage, keyword }, silent: true }),
  transition: (data) => request.post('/admin/flow/transition', data, { silent: true }),
  reportList: (params) => request.get('/admin/flow/report-list', { params, silent: true }),
  reportGenerate: (data) => request.post('/admin/flow/report/generate', data, { silent: true }),
  reportPublish: (data) => request.post('/admin/flow/report/publish', data, { silent: true }),
  reportDetail: (visitNo) => request.get('/admin/flow/report/detail', { params: { visitNo }, silent: true })
}

export const messageApi = {
  retry: (id, operatorId) => request.post(`/admin/message/retry/${id}`, null, { params: { operatorId }, silent: true }),
  retryBatch: (ids, operatorId) => request.post('/admin/message/retry/batch', ids, { params: { operatorId }, silent: true }),
  retryConfig: (data) => request.post('/admin/message/retry-config', data, { silent: true })
}

/**
 * 消息中心（P1-1）：通道配置 / 模板 / 发送 / 出站记录 / 重试 / 黑名单。
 * 全部走 /admin/v2/message，provider 未接入时后端如实返回失败，前端不做假成功。
 */
export const messageCenterApi = {
  summary: () => request.get('/admin/v2/message/summary', { silent: true }),
  logList: (params) => request.get('/admin/v2/message/log/list', { params, silent: true }),
  logDetail: (id) => request.get(`/admin/v2/message/log/${id}`, { silent: true }),
  retryOne: (id, sendBy) => request.post(`/admin/v2/message/log/retry/${id}`, null, { params: { sendBy } }),
  retryBatch: (ids, sendBy) => request.post('/admin/v2/message/log/retry/batch', { ids, sendBy }),
  send: (data) => request.post('/admin/v2/message/send', data),
  templateList: (params) => request.get('/admin/v2/message/template/list', { params, silent: true }),
  templateSave: (data) => request.post('/admin/v2/message/template/save', data),
  templateToggle: (id) => request.post(`/admin/v2/message/template/toggle/${id}`),
  templateDelete: (id) => request.delete(`/admin/v2/message/template/${id}`),
  templatePreview: (data) => request.post('/admin/v2/message/template/preview', data, { silent: true }),
  providerOptions: () => request.get('/admin/v2/message/provider/options', { silent: true }),
  channelList: () => request.get('/admin/v2/message/channel/list', { silent: true }),
  channelSave: (data) => request.post('/admin/v2/message/channel/save', data),
  channelTest: (data) => request.post('/admin/v2/message/channel/test', data),
  blacklist: (params) => request.get('/admin/v2/message/blacklist/list', { params, silent: true }),
  blacklistSave: (data) => request.post('/admin/v2/message/blacklist/save', data),
  blacklistRemove: (id) => request.post(`/admin/v2/message/blacklist/remove/${id}`)
}

export const reportDeliveryApi = {
  summary: () => request.get('/admin/v2/report-delivery/summary', { silent: true }),
  list: (params) => request.get('/admin/v2/report-delivery/list', { params, silent: true }),
  detail: (id) => request.get(`/admin/v2/report-delivery/detail/${id}`, { silent: true }),
  logList: (params) => request.get('/admin/v2/report-delivery/log/list', { params, silent: true }),
  issue: (data) => request.post('/admin/v2/report-delivery/issue', data),
  revoke: (id, reason) => request.post(`/admin/v2/report-delivery/revoke/${id}`, { reason }),
  push: (id, data) => request.post(`/admin/v2/report-delivery/push/${id}`, data),
  qrUrl: (id) => `/admin/v2/report-delivery/qr/${id}`,
  unitPersons: (params) => request.get('/admin/v2/report-delivery/unit/persons', { params, silent: true }),
  unitBatch: (data) => request.post('/admin/v2/report-delivery/unit/batch', data),
  unitResend: (id, data) => request.post(`/admin/v2/report-delivery/unit/resend/${id}`, data)
}

export const openApi = {
  items: () => request.get('/open/item/list', { silent: true }),
  patients: (params) => request.get('/open/patient/query', { params, silent: true })
}

/** 各页面统一的列表入口（真实接口路径；第二个参数仅为兼容旧调用保留，不再使用）。 */
export const listApi = (path, _unusedRows) => (params) => fetchList(path, params)

export const configApi = {
  get: (key) => request.get('/admin/config/get', { params: { key }, silent: true }),
  save: (data) => request.post('/admin/config/save', data, { silent: true })
}

export const exportApi = {
  create: (data) => request.post('/admin/export/create', data, { silent: true }),
  failLog: (data) => request.post('/admin/export/fail-log', data, { silent: true })
}

/**
 * P1-3 排队叫号与导检：分诊取号 / 科室队列 / 检查室呼号 / 大屏快照（SSE）/ 候检统计。
 */
export const queueApi = {
  summary: (params) => request.get('/admin/v2/queue/summary', { params, silent: true }),
  board: (params) => request.get('/admin/v2/queue/board', { params, silent: true }),
  list: (params) => request.get('/admin/v2/queue/list', { params, silent: true }),
  logs: (params) => request.get('/admin/v2/queue/logs', { params, silent: true }),
  persons: (params) => request.get('/admin/v2/queue/persons', { params, silent: true }),
  issue: (data) => request.post('/admin/v2/queue/issue', data),
  issueBatch: (data) => request.post('/admin/v2/queue/issue/batch', data),
  next: (data) => request.post('/admin/v2/queue/next', data),
  call: (data) => request.post('/admin/v2/queue/call', data),
  start: (data) => request.post('/admin/v2/queue/start', data),
  finish: (data) => request.post('/admin/v2/queue/finish', data),
  skip: (data) => request.post('/admin/v2/queue/skip', data),
  cancel: (data) => request.post('/admin/v2/queue/cancel', data),
  screen: (params) => request.get('/admin/v2/queue/screen', { params, silent: true }),
  streamUrl: (params) => '/admin/v2/queue/screen/stream?' + new URLSearchParams(params || {}).toString(),
  rooms: (params) => request.get('/admin/v2/queue/rooms', { params, silent: true }),
  saveRoom: (data) => request.post('/admin/v2/queue/rooms/save', data),
  stats: (params) => request.get('/admin/v2/queue/stats', { params, silent: true })
}

/**
 * TAT 时效与质控（P1-4）：五段耗时、科室工作量、超时预警、报告抽检、阈值配置。
 * 全部走 /admin/v2/tat 真实接口；各段返回体里带 n / missing，前端据此提示数据完整度。
 */
export const tatApi = {
  summary: (params) => request.get('/admin/v2/tat/summary', { params, silent: true }),
  trend: (params) => request.get('/admin/v2/tat/trend', { params, silent: true }),
  dept: (params) => request.get('/admin/v2/tat/dept', { params, silent: true }),
  timeout: (params) => request.get('/admin/v2/tat/timeout', { params, silent: true }),
  config: () => request.get('/admin/v2/tat/config'),
  saveConfig: (data) => request.post('/admin/v2/tat/config', data),
  samplePage: (params) => request.get('/admin/v2/tat/sample/page', { params, silent: true }),
  sampleStats: (params) => request.get('/admin/v2/tat/sample/stats', { params, silent: true }),
  sampleAuto: (data) => request.post('/admin/v2/tat/sample/auto', data),
  sampleAdd: (data) => request.post('/admin/v2/tat/sample', data),
  sampleJudge: (id, data) => request.post(`/admin/v2/tat/sample/${id}/judge`, data),
  sampleDel: (id) => request.delete(`/admin/v2/tat/sample/${id}`)
}

/**
 * 用户 / 角色 / 数据权限管理（P1-5）。
 * 权限链路：sys_user → sys_user_role → sys_role_menu → sys_menu.menu_code（即前端 meta.perms）。
 */
export const systemApi = {
  overview: () => request.get('/admin/v2/system/overview', { silent: true }),
  menuTree: () => request.get('/admin/v2/system/menu/tree'),
  // 角色
  roleList: (params) => request.get('/admin/v2/system/role/list', { params }),
  roleDetail: (id) => request.get(`/admin/v2/system/role/${id}`),
  roleCreate: (data) => request.post('/admin/v2/system/role', data),
  roleUpdate: (id, data) => request.put(`/admin/v2/system/role/${id}`, data),
  roleDelete: (id) => request.delete(`/admin/v2/system/role/${id}`),
  roleSaveMenus: (id, menuIds) => request.post(`/admin/v2/system/role/${id}/menus`, { menuIds }),
  // 用户
  userPage: (params) => request.get('/admin/v2/system/user/page', { params, silent: true }),
  userDetail: (id) => request.get(`/admin/v2/system/user/${id}`),
  userCreate: (data) => request.post('/admin/v2/system/user', data),
  userUpdate: (id, data) => request.put(`/admin/v2/system/user/${id}`, data),
  userResetPwd: (id, password) => request.post(`/admin/v2/system/user/${id}/reset-password`, { password }),
  userStatus: (id, status) => request.post(`/admin/v2/system/user/${id}/status`, { status }),
  userUnlock: (id) => request.post(`/admin/v2/system/user/${id}/unlock`, {}),
  userDelete: (id) => request.delete(`/admin/v2/system/user/${id}`),
  // 数据权限
  scopePage: (params) => request.get('/admin/v2/system/data-scope/page', { params, silent: true }),
  scopeOfUser: (userId) => request.get(`/admin/v2/system/data-scope/user/${userId}`),
  scopeSave: (userId, rows) => request.post(`/admin/v2/system/data-scope/user/${userId}`, { rows }),
  scopeDelete: (id) => request.delete(`/admin/v2/system/data-scope/${id}`),
  // 当前登录账号生效的数据范围（来自执行层，用于页面提示与越权排查）
  scopeEffective: () => request.get('/admin/v2/data-scope/effective', { silent: true }),
  // 参考数据
  campus: () => request.get('/admin/v2/system/ref/campus'),
  dept: () => request.get('/admin/v2/system/ref/dept'),
  dict: () => request.get('/admin/v2/system/ref/dict')
}

/**
 * 总检三角色工作台（预备总检1 / 总检工作台1 / 审核工作台1）。
 * 全部走 /admin/v7/chief 真实接口，不再回落演示数据：联调时能立刻发现后端异常。
 */
export const chiefDeskApi = {
  stats: (role) => request.get('/admin/v7/chief/stats', { params: { role } }),
  queue: (params) => request.get('/admin/v7/chief/queue', { params }),
  person: (visitNo) => request.get('/admin/v7/chief/person', { params: { visitNo } }),
  issues: (visitNo) => request.get('/admin/v7/chief/issues', { params: { visitNo } }),
  auditCheck: (visitNo) => request.get('/admin/v7/chief/auditCheck', { params: { visitNo } }),
  history: (visitNo) => request.get('/admin/v7/chief/history', { params: { visitNo } }),
  results: (visitNo, abnormalOnly = false) => request.get('/admin/v7/chief/results', { params: { visitNo, abnormalOnly } }),
  positive: (visitNo) => request.get('/admin/v7/chief/positive', { params: { visitNo } }),
  positiveUpdate: (data) => request.post('/admin/v7/chief/positive/update', data),
  diagnosisSearch: (keyword) => request.get('/admin/v7/chief/diagnosis/search', { params: { keyword } }),
  diagnosisList: (visitNo) => request.get('/admin/v7/chief/diagnosis', { params: { visitNo } }),
  diagnosisAdd: (data) => request.post('/admin/v7/chief/diagnosis/add', data),
  diagnosisRemove: (data) => request.post('/admin/v7/chief/diagnosis/remove', data),
  report: (visitNo) => request.get('/admin/v7/chief/report', { params: { visitNo } }),
  reportSave: (data) => request.post('/admin/v7/chief/report/save', data),
  action: (data) => request.post('/admin/v7/chief/action', data)
}

/**
 * LIS / PACS 接口对接（P1-6）。
 * 对外回传入口 /open/** 走 AppKey + SHA-256 签名（X-App-Key / X-Timestamp / X-Nonce / X-Sign）；
 * 本模块是管理台配置：编码映射、报文日志、失败补偿、接入密钥、链路自检。
 */
export const lisApi = {
  overview: () => request.get('/admin/v2/lis/overview', { silent: true }),
  // 编码映射
  mapPage: (params) => request.get('/admin/v2/lis/map/page', { params, silent: true }),
  mapSave: (data) => request.post('/admin/v2/lis/map/save', data),
  mapDelete: (id) => request.delete(`/admin/v2/lis/map/${id}`),
  autoMatch: (systemCode) => request.post('/admin/v2/lis/map/auto-match', {}, { params: { systemCode } }),
  itemCandidates: (keyword, size = 20) => request.get('/admin/v2/lis/map/item-candidates', { params: { keyword, size }, silent: true }),
  // 报文日志
  logPage: (params) => request.get('/admin/v2/lis/log/page', { params, silent: true }),
  logDetail: (id) => request.get(`/admin/v2/lis/log/${id}`),
  // 失败补偿
  retryPage: (params) => request.get('/admin/v2/lis/retry/page', { params, silent: true }),
  retry: (id) => request.post(`/admin/v2/lis/retry/${id}`, {}),
  retryIgnore: (id) => request.post(`/admin/v2/lis/retry/${id}/ignore`, {}),
  // 接入密钥
  appKeys: () => request.get('/admin/v2/lis/appkey/list'),
  appKeySave: (data) => request.post('/admin/v2/lis/appkey/save', data),
  appKeyToggle: (id, status) => request.post(`/admin/v2/lis/appkey/${id}/toggle`, {}, { params: { status } }),
  // 链路自检
  selftest: (data) => request.post('/admin/v2/lis/selftest', data || {})
}

/** 接入中心：电子签名/签章模式与 C 端交付形态 */
export const integrationApi = {
  signStatus: () => request.get('/admin/v2/integration/sign/status', { silent: true }),
  cStatus: () => request.get('/admin/v2/integration/c/status', { silent: true }),
  cQrcode: (target = 'entry', no = '') => request.get('/admin/v2/integration/c/qrcode', { params: { target, no }, silent: true }),
  /** 签名证书信息（密钥库、别名、主体、有效期、是否自签） */
  signCert: () => request.get('/admin/v2/integration/sign/cert', { silent: true }),
  /** 验签：对该体检号的报告做一次签名并校验完整性 */
  signVerify: (no) => request.get('/admin/v2/integration/sign/verify', { params: { no }, silent: true }),
  /** C 端微信授权通道状态（AppID / AppSecret 是否配置、联调通道是否开启，不返回密钥） */
  wxStatus: () => request.get('/c/wx/status', { silent: true }),
  /** 生成公众号网页授权链接（redirect 必须落在 c.end.base_url 之下） */
  wxAuthorize: (redirect) => request.get('/c/wx/mp/authorize', { params: { redirect }, silent: true })
}
