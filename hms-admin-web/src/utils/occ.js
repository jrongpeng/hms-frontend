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
    post('/factors/links/must', { ...ctx('md-occ-factor', 'occ.links.must'), linkId, mustFlag }),

  /* 复检项目 */
  saveReexam: (factorId, items) =>
    post('/factors/reexam/save', { ...ctx('md-occ-factor', 'occ.reexam.save'), factorId, items }),

  /* 判断标准 */
  standards: (id) => get('/factors/standards', { id }),
  itemOptions: (params) => get('/items/options', params),
  addStandard: (factorId, itemCode, itemName) =>
    post('/factors/standards/add', { ...ctx('md-occ-factor', 'occ.standard.add'), factorId, itemCode, itemName }),
  saveStandards: (factorId, items) =>
    post('/factors/standards/save', { ...ctx('md-occ-factor', 'occ.standard.save'), factorId, items }),
  removeStandard: (id) => post('/factors/standards/remove', { ...ctx('md-occ-factor', 'occ.standard.remove'), id }),
  exportStandardsUrl: (id) => `${B}/factors/standards/export?id=${id}`,

  /* 禁忌与疑似 */
  diseasePage: (params) => get('/diseases/page', params),
  addDisease: (factorId, diseaseKind, diseaseId) =>
    post('/factors/diseases/add', { ...ctx('md-occ-factor', 'occ.disease.add'), factorId, diseaseKind, diseaseId }),
  removeDisease: (linkId) => post('/factors/diseases/remove', { ...ctx('md-occ-factor', 'occ.disease.remove'), linkId }),

  /* 复制 / 删除 */
  copyFactor: (id) => post('/factors/copy', { ...ctx('md-occ-factor', 'occ.factor.copy'), id }),
  removeFactor: (id) => post('/factors/remove', { ...ctx('md-occ-factor', 'occ.factor.remove'), id })
}

/** 职业病处理意见（主数据 → 职业病处理意见） */
export const occAdviceApi = {
  page: (params) => get('/advice/page', params),
  nextCode: () => get('/advice/next-code'),
  save: (data) => post('/advice/save', { ...ctx('md-occ-advice', 'occ.advice.save'), ...data }),
  remove: (id) => post('/advice/remove', { ...ctx('md-occ-advice', 'occ.advice.remove'), id })
}

/** 四个体检类别（顺序与 GBZ188 各节 x.y.1~x.y.4 一致） */
export const OCC_CATS = ['上岗前', '在岗期间', '离岗时', '应急']

/** 匹配方式文案 */
export const MATCH_TEXT = { exact: '名称一致', approx: '名称近似', manual: '手工添加', missing: '系统无此项' }
