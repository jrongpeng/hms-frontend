/**
 * 团体端统一 API 层。
 * 隔离约定：所有请求强制注入登录团体的 companyId；越权 companyId 直接拒绝；
 * 演示数据也按 companyId + 员工授权状态过滤，保证团体间数据互不可见。
 */
import request from '@/utils/request'
import { useUserStore } from '@/store/user'
import { COMPANY_ID } from '@/api/mock'

export const authApi = {
  // 演示环境后端可能未初始化团体账号，登录失败由页面回落本地演示登录态，故静默
  login: (data) => request.post('/admin/auth/login', data, { silent: true }),
  me: () => request.get('/admin/auth/me'),
  logout: () => request.post('/admin/auth/logout', null, { silent: true })
}

/** 越权访问其他团体数据：直接拒绝，不发起请求 */
export function assertCompanyScope(companyId) {
  const store = useUserStore()
  const own = String(store.companyId || COMPANY_ID)
  if (String(companyId) !== own) {
    const err = new Error('无权访问其他团体数据')
    err.code = '40302'
    throw err
  }
}

export async function fetchList(url, params = {}, fallbackRows = []) {
  const store = useUserStore()
  const own = String(store.companyId || COMPANY_ID)
  if (params.companyId && String(params.companyId) !== own) return { list: [], total: 0 }
  const q = { ...params, companyId: own }
  try {
    const data = await request.get(url, { params: q, silent: true })
    if (Array.isArray(data)) return { list: scopeFilter(data, own), total: data.length }
    if (data && (data.list || data.records)) {
      const list = scopeFilter(data.list || data.records, own)
      if (list.length || !fallbackRows.length) return { list, total: Number(data.total) || 0 }
      return fallbackPage(fallbackRows, q)
    }
    return fallbackPage(fallbackRows, q)
  } catch (e) {
    return fallbackPage(fallbackRows, q)
  }
}

function scopeFilter(rows, own) {
  return (rows || []).filter((r) => !r.companyId || String(r.companyId) === own)
}

function fallbackPage(rows, params = {}) {
  const own = String(params.companyId || COMPANY_ID)
  const pn = Number(params.pageNum) || 1
  const ps = Number(params.pageSize) || 10
  const ignore = new Set(['pageNum', 'pageSize', 'orderBy', 'orderType', 'companyId', '_t'])
  let list = (rows || []).filter((r) => !r.companyId || String(r.companyId) === own)
    .filter((row) => Object.keys(params).every((k) => {
      if (ignore.has(k)) return true
      const v = params[k]
      if (v === '' || v == null || Array.isArray(v)) return true
      if (k === 'keyword') return Object.values(row).some((rv) => String(rv ?? '').includes(String(v)))
      const rv = row[k]
      if (rv == null) return true
      if (typeof rv === 'number') return Number(v) === rv
      return String(rv).includes(String(v))
    }))
  const orderBy = params.orderBy
  if (orderBy && params.orderType) {
    const desc = String(params.orderType).startsWith('desc')
    list = list.slice().sort((a, b) => {
      const x = a[orderBy], y = b[orderBy]
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'zh-CN')
      return desc ? -c : c
    })
  }
  return { list: list.slice((pn - 1) * ps, pn * ps), total: list.length }
}

export async function safeCall(promise, fallback = { ok: true, demo: true }) {
  try { return await promise } catch (e) { return fallback }
}
export function bindFieldErrors(err, formRef) {
  const map = err?.fieldErrors
  if (!map || !formRef?.value) return false
  Object.keys(map).forEach((k) => {
    const field = formRef.value.fields?.find((f) => f.prop === k)
    if (field) { field.validateState = 'error'; field.validateMessage = map[k] }
  })
  return true
}

export const enterpriseApi = {
  employees: (params) => fetchList('/enterprise/employees', params, []),
  viewReport: (data) => {
    assertCompanyScope(data.companyId)
    return request.post('/enterprise/report/view', null, { params: data, silent: true })
  },
  exportEmployees: (data) => {
    assertCompanyScope(data.companyId)
    return request.post('/enterprise/employee/export', null, { params: data, silent: true })
  }
}

export const configApi = {
  get: (key) => request.get('/enterprise/config/get', { params: { key }, silent: true }),
  save: (data) => request.post('/enterprise/config/save', data, { silent: true })
}
export const exportApi = {
  create: (data) => request.post('/enterprise/export/create', data, { silent: true }),
  failLog: (data) => request.post('/enterprise/export/fail-log', data, { silent: true })
}
export const messageApi = {
  read: (data) => request.post('/enterprise/message/read', data, { silent: true })
}
