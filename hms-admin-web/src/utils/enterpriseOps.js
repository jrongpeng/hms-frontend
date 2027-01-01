/**
 * 企业健康运营端接口层（P2-2）。
 * 后端 EnterpriseOpsController，统一挂 /admin/v2/enterprise-ops。
 * 团体健康年报 / 异常率趋势 / 职业健康合规（GBZ）/ 续约预警。
 *
 * 注意：单位标识 unitId 与合同 id 均为长整型，前端一律按字符串透传。
 */
import request from '@/utils/request'
import { ctx } from '@/utils/v2'

const B = '/admin/v2/enterprise-ops'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })
const del = (path) => request.delete(B + path, { silent: true })

export const opsApi = {
  overview: (params) => get('/overview', params),
  units: (params) => get('/units', params),

  /* 年报 */
  annual: (params) => get('/annual', params),
  annualSave: (data) => post('/annual/save', { ...ctx('enterprise', 'ops.annual.save'), ...data }),
  annualPage: (params) => get('/annual/page', params),
  annualDetail: (id) => get('/annual/' + id),
  annualRemove: (id) => del('/annual/' + id),

  /* 趋势 */
  trend: (params) => get('/trend', params),

  /* 职业健康合规 */
  occCompliance: (params) => get('/occ/compliance', params),
  occMissing: (params) => get('/occ/missing', params),

  /* 续约 */
  renewalPage: (params) => get('/renewal/page', params),
  renewalScan: (days) => post('/renewal/scan', { ...ctx('enterprise', 'ops.renewal.scan'), days }),
  renewalHandle: (data) => post('/renewal/handle', { ...ctx('enterprise', 'ops.renewal.handle'), ...data }),
  renewalPush: (id) => post('/renewal/push', { ...ctx('enterprise', 'ops.renewal.push'), id })
}

export const ALERT_LEVEL_NAME = { 1: '正常', 2: '关注', 3: '紧急', 4: '已到期' }
export const ALERT_LEVEL_TAG = { 1: 'info', 2: 'warning', 3: 'danger', 4: 'danger' }
export const HANDLE_STATUS_NAME = { 1: '待跟进', 2: '已联系', 3: '已续签', 4: '已流失', 5: '忽略' }
export const RISK_LEVEL_NAME = { 0: '无', 1: '低', 2: '中', 3: '高' }
