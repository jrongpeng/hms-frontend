/**
 * 电测听（纯音听阈）页面接口层。
 * 走 /admin/v2/audiometry 控制器：刷体检号、待检列表、实时计算、保存、取已录数据。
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

export const audiometryApi = {
  /** 刷体检号：人员 + 项目清单 + 是否含电测听 + 已录数据 */
  entry: (no) => get('/admin/v2/audiometry/entry', { no }),
  /** 待检/已录列表 */
  list: (params) => get('/admin/v2/audiometry/list', params),
  /** 取已录原始数据 + 计算结果 */
  detail: (peNo, itemId) => get('/admin/v2/audiometry/detail', { peNo, itemId }),
  /** 按原始数据实时计算派生值与结论（不落库） */
  calc: (data) => post('/admin/v2/audiometry/calc', data),
  /** 保存原始数据与计算结果 */
  save: (data) => post('/admin/v2/audiometry/save', data),
  /** 年龄修正值 */
  ageConfig: (age, sexFlag) => get('/admin/v2/audiometry/age-config', { age, sexFlag })
}
