/**
 * 经营分析成本模型接口层（N9）。
 * 后端 CostModelController，统一挂 /admin/v2/biz/cost。
 *
 * 口径：成本以「检查项目 × 成本项 × 单位成本」为实算基础；未维护单位成本的项目回退
 * 「收费额 × 科室成本率」估算。因此毛利结果一律带 costSource：
 * ITEM 全部实算 / MIXED 实算与估算混合 / RATE 全部估算，界面照实标注，不给假精度。
 */
import request from '@/utils/request'

const B = '/admin/v2/biz/cost'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })

export const costApi = {
  summary: (year) => get('/summary', { year }),
  categories: () => get('/categories'),
  saveCategory: (data) => post('/category', data),
  items: (params) => get('/items', params),
  saveItem: (data) => post('/item', data),
  deleteItem: (data) => post('/item/delete', data),
  packages: (params) => get('/packages', params),
  intents: (year) => get('/intents', { year }),
  saveIntent: (data) => post('/intent', data)
}

export const COST_SOURCE_NAME = { ITEM: '实算', MIXED: '部分实算', RATE: '估算' }
export const COST_SOURCE_TAG = { ITEM: 'success', MIXED: 'warning', RATE: 'info' }
export const INTENT_NAME = { RENEW: '续签', DECLINE: '不续签', PENDING: '待定', NONE: '未录入' }
