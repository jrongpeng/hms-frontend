/**
 * 健康管理与慢病随访接口层（P2-1）。
 * 后端 ChronicController，统一挂 /admin/v2/chronic。
 * 健康档案 / 慢病风险分层 / 干预计划 / 随访记录 / 到期站内提醒。
 *
 * 注意：档案主键是 19 位雪花，前端一律按字符串透传，不做 Number 转换。
 */
import request from '@/utils/request'
import { ctx } from '@/utils/v2'

const B = '/admin/v2/chronic'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })

export const chronicApi = {
  overview: (params) => get('/overview', params),
  diseaseOptions: () => get('/disease/options'),

  /* 档案 */
  archivePage: (params) => get('/archive/page', params),
  archiveDetail: (id) => get('/archive/' + id),
  assess: (months) => post('/archive/assess', { ...ctx('chronic', 'chronic.assess'), months }),

  /* 风险 */
  riskPage: (params) => get('/risk/page', params),
  riskSave: (data) => post('/risk/save', { ...ctx('chronic', 'chronic.risk.save'), ...data }),
  riskRemove: (riskId) => post('/risk/delete', { riskId }),

  /* 计划 */
  planPage: (params) => get('/plan/page', params),
  planSave: (data) => post('/plan/save', { ...ctx('chronic', 'chronic.plan.save'), ...data }),
  planStatus: (planIds, status) => post('/plan/status', { ...ctx('chronic', 'chronic.plan.status'), planIds, status }),
  planRemove: (planIds) => post('/plan/delete', { planIds }),
  planGenTask: (planIds) => post('/plan/gen-task', { ...ctx('chronic', 'chronic.plan.task'), planIds }),

  /* 随访 */
  followPage: (params) => get('/follow/page', params),
  followSave: (data) => post('/follow/save', { ...ctx('chronic', 'chronic.follow.save'), ...data }),

  /* 提醒 */
  remindScan: (warnDays) => post('/remind/scan', { warnDays })
}

export const LEVEL_NAME = { 1: '低', 2: '中', 3: '高' }
export const PLAN_STATUS_NAME = { 1: '随访中', 2: '已暂停', 3: '已结束' }
export const FOLLOW_TYPES = ['电话', '微信', '短信', '门诊', '上门']
export const FOLLOW_RESULTS = ['依从', '部分依从', '不依从', '失联', '已复查']
