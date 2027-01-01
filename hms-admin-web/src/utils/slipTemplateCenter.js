/**
 * 套打模板中心接口层（主数据管理 → 套打模板）。
 * 后端：SlipTemplateCenterController，前缀 /admin/v2/slip-template。
 */
import request from '@/utils/request'

const get = (url, params) => request.get(url, { params, silent: true })
const post = (url, data) => request.post(url, data, { silent: true })

export const slipTemplateCenterApi = {
  /** 8 类套打单据（含每类模板数量与默认模板名） */
  types: () => get('/admin/v2/slip-template/types'),
  /** 模板列表：type 为空表示全部 */
  list: (params) => get('/admin/v2/slip-template/list', params),
  /** 单条详情（含字段布局 fieldsJson） */
  get: (id) => get('/admin/v2/slip-template/get', { id }),
  /** 该类型的内置版式字段清单（iText 渲染器版式，供「从内置版式载入」） */
  layout: (type) => get('/admin/v2/slip-template/layout', { type }),
  save: (data) => post('/admin/v2/slip-template/save', data),
  remove: (id) => post('/admin/v2/slip-template/delete', { id }),
  setDefault: (id) => post('/admin/v2/slip-template/set-default', { id }),
  copy: (id) => post('/admin/v2/slip-template/copy', { id }),

  /**
   * 模板预览：用示例数据按该模板的字段布局出一份 PDF，返回 Blob。
   * 直接走 fetch（axios 拦截器会把 Blob 当业务数据缓存，不适合）。
   */
  preview: async (id) => {
    const base = import.meta.env.VITE_API_BASE || ''
    const token = localStorage.getItem('hms_token')
    const res = await fetch(`${base}/admin/v2/slip-template/preview?id=${encodeURIComponent(id)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    if (!res.ok) {
      const raw = res.headers.get('X-Error-Message') || ''
      let text = '预览渲染失败'
      if (raw) {
        try { text = decodeURIComponent(raw.replace(/\+/g, ' ')) } catch (e) { text = raw }
      }
      throw new Error(text)
    }
    return res.blob()
  }
}

export default slipTemplateCenterApi
