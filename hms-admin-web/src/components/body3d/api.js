/**
 * 诊断建议 / 部位数据 接口层
 * ------------------------------------------------------------------
 * 体检系统未来从后端拉取真实数据时，只需要把 source 切到 'remote'
 * 或直接调用 fetchBodyPartsMap / fetchSuggestions，渲染层无需改动。
 *
 * 后端约定（建议）：
 *   GET /admin/body3d/parts        -> { systems:[], parts:[] }
 *   GET /admin/body3d/suggestions  -> { suggestions:[{ id,title,partIds,severity,department,evidence,advice,category }] }
 *   GET /admin/body3d/suggestions?partId=liver  -> 单部位建议
 */
import request from '@/utils/request'
import localMap from './body-parts-map.json'

export const SEVERITY = {
  critical: { label: '严重', color: '#d93025', bg: '#fdecea' },
  warning: { label: '异常', color: '#e07b00', bg: '#fff3e0' },
  notice: { label: '需关注', color: '#1a73e8', bg: '#e8f0fe' },
  info: { label: '提示', color: '#5f6368', bg: '#f1f3f4' }
}

/** 可切换的数据源：'local' 用内置示例数据，'remote' 走后端接口 */
export const body3dApi = {
  source: 'local',
  endpoints: {
    parts: '/admin/body3d/parts',
    suggestions: '/admin/body3d/suggestions'
  },

  /** 取部位主数据 + 系统字典 */
  async fetchBodyPartsMap() {
    if (this.source === 'remote') {
      const res = await request.get(this.endpoints.parts, { silent: true })
      return normalizeMap(res)
    }
    return normalizeMap(localMap)
  },

  /** 取诊断建议；不传 partId 时返回全部 */
  async fetchSuggestions(partId, extraParams = {}) {
    if (this.source === 'remote') {
      const res = await request.get(this.endpoints.suggestions, {
        params: { partId, ...extraParams },
        silent: true
      })
      const list = Array.isArray(res) ? res : res?.suggestions || []
      return list
    }
    const all = localMap.suggestions || []
    if (!partId) return all
    return all.filter((s) => (s.partIds || []).includes(partId))
  }
}

/** 统一成 { systems, parts, suggestions } 结构，缺字段补空 */
export function normalizeMap(raw) {
  const src = raw || {}
  return {
    version: src.version || '1.0.0',
    license: src.license || {},
    systems: src.systems || [],
    parts: src.parts || [],
    suggestions: src.suggestions || []
  }
}

/** 建立 partId -> suggestions[] 索引 */
export function indexSuggestions(suggestions = []) {
  const map = new Map()
  suggestions.forEach((s) => {
    ;(s.partIds || []).forEach((pid) => {
      if (!map.has(pid)) map.set(pid, [])
      map.get(pid).push(s)
    })
  })
  return map
}

export default body3dApi
