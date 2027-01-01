/**
 * 经营分析接口层（P2-6）。
 * 后端 BizAnalysisController，统一挂 /admin/v2/biz/analysis。
 *
 * 口径：库里没有「项目成本 / 耗材成本」字段，成本一律按「收费额 × 科室成本率」估算，
 * 成本率来自可维护表 biz_cost_rate（页面「成本率」抽屉可改，60 秒生效）。
 * 因此毛利、毛利率、盈亏都是估算值，接口每个块都回 costBasis 说明，界面照实展示。
 */
import request from '@/utils/request'

const B = '/admin/v2/biz/analysis'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })

export const bizApi = {
  overview: (year) => get('/overview', { year }),
  packages: (params) => get('/packages', params),
  renewals: (year) => get('/renewals', { year }),
  channels: (year) => get('/channels', { year }),
  items: (params) => get('/items', params),
  costRates: () => get('/cost-rate'),
  saveCostRate: (data) => post('/cost-rate', data),
  resetCostRate: (data) => post('/cost-rate/reset', data)
}

export const CH_NAME = { ONSITE: '现场登记', UNIT: '单位团体', SELF: '自助机 / 手机', MANUAL: '手工补录', API: '第三方对接' }
