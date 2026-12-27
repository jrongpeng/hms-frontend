/**
 * 单位登记（受检单位主数据）接口层。
 * 对齐《单位登记页面前端生成提示词》第六章 /api/medicare/organizationArchives/*
 * 占位路径，按现有系统统一挂 /admin/v2/unit。
 */
import request from '@/utils/request'
import { ctx } from '@/utils/v2'

const B = '/admin/v2/unit'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })
const put = (path, data) => request.put(B + path, data, { silent: true })
const del = (path, data) => request.delete(B + path, { data, silent: true })

export const unitApi = {
  page: (params) => get('/page', params),
  dictAll: () => get('/dict-all'),
  dict: (key) => get('/dict/' + key),
  detail: (id) => get('/' + id),
  create: (body) => post('', { ...ctx('unit-register', 'unit.create'), ...body }),
  update: (body) => put('', { ...ctx('unit-register', 'unit.update'), ...body }),
  remove: (id) => del('/' + id, ctx('unit-register', 'unit.delete')),
  hide: (ids, hideFlag, hideFlagName) =>
    put('/hide', { ...ctx('unit-register', 'unit.hide'), ids, hideFlag, hideFlagName }),
  /** 现场登记「选择单位」数据源：默认仅 hideFlag=0 */
  options: (keyword, includeHidden) => get('/options', { keyword, includeHidden })
}

/** 字典按 sessionStorage 缓存 30 分钟 */
const CACHE_KEY = 'hms_unit_dict'
const TTL = 30 * 60 * 1000

export async function dictCached() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (raw) {
      const o = JSON.parse(raw)
      if (Date.now() - (o.t || 0) < TTL && o.data) return o.data
    }
  } catch (e) { /* 缓存损坏则重新拉取 */ }
  const data = await unitApi.dictAll()
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), data })) } catch (e) { /* 隐私模式忽略 */ }
  return data
}

export function clearDictCache() { try { sessionStorage.removeItem(CACHE_KEY) } catch (e) { /* noop */ } }

/** 名称 -> 拼音简码（全系统统一，从 @/utils/pinyin 导出） */
export { pinyinInitials } from './pinyin'
