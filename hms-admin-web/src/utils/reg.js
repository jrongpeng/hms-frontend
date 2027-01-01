/**
 * 现场登记页面（前端生成提示词 v1.0）接口层。
 * 契约对齐第七章 /api/medicare/* 占位路径，统一挂现有 /admin/v2/reg。
 * 列表分页统一 data.records / data.total。
 */
import request from '@/utils/request'
import { ctx } from '@/utils/v2'

const B = '/admin/v2/reg'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })

export const regApi = {
  config: () => get('/config'),
  dict: (dictCode) => get('/dict', { dictCode }),
  dictAll: () => get('/dict'),
  periods: (params) => get('/periods', params),
  packages: (params) => get('/packages', params),
  packageCategories: () => get('/package/categories'),
  voiceRecommend: (data) => post('/voice/recommend', data),
  packageDetail: (packageId) => get('/package/detail', { packageId }),
  combos: (params) => get('/combos', params),
  comboSubs: (comboId) => get('/combo/subs', { comboId }),
  deptTree: (hospitalAreaFlag) => get('/dept-tree', { hospitalAreaFlag }),
  parseIdCard: (idCardNo) => get('/parse-id-card', { idCardNo }),
  checkRepeat: (idCardNo, physicalTypeFlag) => get('/check-repeat', { idCardNo, physicalTypeFlag }),
  personItems: (idCardNo, keyword) => get('/person-items', { idCardNo, keyword }),
  introducers: (keyword) => get('/introducers', { keyword }),
  units: (keyword, includeHidden) => get('/units', { keyword, includeHidden }),
  orders: (keyword) => get('/orders', { keyword }),
  /** 报表统计：超定额自付明细（定额体检超出人均定额、由个人自付的费用行） */
  overQuotaReport: (params) => get('/fee/over-quota', params),
  savePhoto: (data) => post('/photo/save', data),
  getPhoto: (params) => get('/photo', params),
  cardDemoPhoto: (name) => get('/photo/card-demo', { name }),
  save: (payload) => post('/save', { ...ctx('onsite-register', 'reg.save'), ...payload })
}

/** 金额：¥ + 千分位 + 两位小数 */
export function money(v) {
  const n = Number(v || 0)
  return '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 两位小数展示（不带 ¥） */
export function fixed2(v) {
  return Number(v || 0).toFixed(2)
}

/** 整数分计算，避免浮点误差：返回分的整数 */
export const cents = (v) => Math.round(Number(v || 0) * 100)
export const fromCents = (c) => c / 100

/** 金额单元格右对齐等宽样式类 */
export const numCls = 'num-cell'
