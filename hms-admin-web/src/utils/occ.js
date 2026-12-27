/**
 * 职业病危害因素配置（GBZ 188—2025）接口层。
 * 主数据 → 职业病危害因素配置：危害因素 + 四个体检类别的组合项目关联。
 * 后端 OccFactorController，统一挂 /admin/v2/occ。
 */
import request from '@/utils/request'
import { ctx } from '@/utils/v2'

const B = '/admin/v2/occ'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })

export const occApi = {
  tree: () => get('/factors/tree'),
  page: (params) => get('/factors/page', params),
  detail: (id) => get('/factors/detail', { id }),
  summary: () => get('/factors/summary'),
  diff: () => get('/factors/diff'),
  comboOptions: (params) => get('/factors/combo-options', params),
  save: (data) => post('/factors/save', { ...ctx('md-occ-factor', 'occ.factor.save'), ...data }),
  status: (id, statusFlag) =>
    post('/factors/status', { ...ctx('md-occ-factor', 'occ.factor.status'), id, statusFlag }),
  saveLinks: (factorId, checkCategory, items) =>
    post('/factors/links/save', {
      ...ctx('md-occ-factor', 'occ.links.save'),
      factorId,
      checkCategory,
      items
    }),
  addLink: (data) => post('/factors/links/add', { ...ctx('md-occ-factor', 'occ.links.add'), ...data }),
  removeLink: (linkId) => post('/factors/links/remove', { ...ctx('md-occ-factor', 'occ.links.remove'), linkId }),
  toggleMust: (linkId, mustFlag) =>
    post('/factors/links/must', { ...ctx('md-occ-factor', 'occ.links.must'), linkId, mustFlag })
}

/** 四个体检类别（顺序与 GBZ188 各节 x.y.1~x.y.4 一致） */
export const OCC_CATS = ['上岗前', '在岗期间', '离岗时', '应急']

/** 匹配方式文案 */
export const MATCH_TEXT = { exact: '名称一致', approx: '名称近似', manual: '手工添加', missing: '系统无此项' }
