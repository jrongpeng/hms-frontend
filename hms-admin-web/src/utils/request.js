/**
 * 统一请求封装：traceId、JWT 注入、错误码处理、业务错误转 fieldErrors。
 * 与后端统一返回体 R{code,message,data,traceId} 对齐。
 *
 * config.silent = true 时不弹全局错误提示，供可选接口场景使用。
 * config.offline === false 时该请求不参与离线暂存（登录、上传、打印等副作用请求用）。
 *
 * 离线适配（全局生效，业务页面无需改代码）：
 *  - 读（GET）：成功时把 data 缓存到本地；后端不可达时直接返回缓存，界面照常能打开。
 *  - 写（POST/PUT/DELETE）：后端不可达时不报错丢弃，而是入本地队列，返回带 offlineQueued 的错误对象，
 *    网络恢复后由 offlineQueue 自动按序回传并落库。
 */
import axios from 'axios'
import { ElMessage } from 'element-plus'
import router from '@/router'
import { enqueue } from '@/utils/offlineQueue'
import { cacheSet, cacheGet, cacheAge } from '@/utils/offlineCache'

const request = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '',
  timeout: 30000
})

// 登录失效提示节流，避免一屏十几个 silent 请求同时弹十几条
let silentOnce = false

// access token 静默续期：用 refresh token 换新 token（并发请求共享同一次续期）
let refreshPromise = null
function refreshAccessToken() {
  if (refreshPromise) return refreshPromise
  const rt = localStorage.getItem('hms_refresh_token')
  if (!rt) return Promise.resolve(false)
  refreshPromise = axios
    .post(`${import.meta.env.VITE_API_BASE || ''}/admin/auth/refresh`, { refreshToken: rt }, { timeout: 15000 })
    .then((r) => {
      const j = r.data || {}
      if (String(j.code) !== '0' || !j.data?.accessToken) return false
      localStorage.setItem('hms_token', j.data.accessToken)
      if (j.data.refreshToken) localStorage.setItem('hms_refresh_token', j.data.refreshToken)
      if (j.data.userInfo) localStorage.setItem('hms_user', JSON.stringify(j.data.userInfo))
      return true
    })
    .catch(() => false)
    .finally(() => { refreshPromise = null })
  return refreshPromise
}

function forceLogin(message) {
  localStorage.removeItem('hms_token')
  localStorage.removeItem('token')
  router.push('/login').catch(() => {})
  return Promise.reject(new Error(message || '登录失效，请重新登录'))
}

/** 这些写操作不进入离线队列：登录/上传/打印/导出等一次性或不可重放动作 */
const OFFLINE_BLACKLIST = /(^|\/)(auth|login|logout|upload|file|files|print|export|download|ai|sse|ws|jmreport|oper-log)(\/|$)/i

function isGet(config) {
  return String(config?.method || 'get').toLowerCase() === 'get'
}

function fullUri(config) {
  try {
    return axios.getUri({ ...config, params: config.params })
  } catch (e) {
    return String(config?.url || '')
  }
}

/** 后端不可达：无响应（断网/超时/连接被拒）、5xx、或 2xx 但包体为空（服务异常） */
function unreachable(error) {
  if (!error) return true
  const s = error.response?.status
  if (!s) return true
  if (s >= 500) return true
  return false
}

function offlineAllowed(config) {
  if (!config) return false
  if (config.offline === false) return false
  return !OFFLINE_BLACKLIST.test(String(config.url || ''))
}

function buildErr(message, extra) {
  const e = new Error(message)
  Object.assign(e, extra || {})
  return e
}

/** 读请求：拿缓存顶上 */
function serveFromCache(config) {
  const uri = fullUri(config)
  const hit = cacheGet(uri)
  if (hit === undefined) return null
  try {
    window.dispatchEvent(new CustomEvent('hms-offline-cache', { detail: { uri, at: cacheAge(uri) } }))
  } catch (e) { /* 忽略 */ }
  return hit
}

/** 写请求：入离线队列 */
function enqueueWrite(config) {
  const uri = fullUri(config)
  const method = String(config.method || 'post').toUpperCase()
  let payload = config.data
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload) } catch (e) { /* 保留原串 */ }
  }
  enqueue({
    url: uri,
    method,
    data: payload,
    label: config.offlineLabel || `${method} ${uri}`,
    type: `http.${method.toLowerCase()}`
  })
}

request.interceptors.request.use((config) => {
  const token = localStorage.getItem('hms_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  const traceId = crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`
  config.headers['X-Trace-Id'] = traceId
  return config
})

request.interceptors.response.use(
  (response) => {
    const cfg = response.config
    const res = response.data

    // 2xx 但包体为空：多为后端实例异常（jar 被覆盖等），按「不可达」处理，别让界面拿到空数据
    if (res === '' || res === null || res === undefined) {
      if (isGet(cfg)) {
        const cached = serveFromCache(cfg)
        if (cached !== null) return cached
      } else if (offlineAllowed(cfg)) {
        enqueueWrite(cfg)
        return Promise.reject(buildErr('后端响应异常，已暂存本地，联网后自动上传', { offlineQueued: true, status: 0 }))
      }
      return Promise.reject(buildErr('服务响应异常（空包体），请检查后端实例', { status: 0 }))
    }

    if (res && typeof res === 'object' && 'code' in res) {
      if (String(res.code) === '0') {
        if (isGet(cfg)) cacheSet(fullUri(cfg), res.data)
        return res.data
      }
      if (String(res.code) === '30000' || String(res.code) === '30001') {
        // 30001 是「当前操作人员未配置可检科室」业务错误，不能当登录失效（否则会误删 token，页面变成“没有可检科室”）
        const loginErr = String(res.code) === '30000'
        if (loginErr && !cfg._retried) {
          return refreshAccessToken().then((ok) => {
            if (ok) {
              cfg._retried = true
              return request(cfg)
            }
            if (!response.config.silent) ElMessage.error('登录已失效，请重新登录')
            return forceLogin(res.message)
          })
        }
        if (loginErr) {
          if (!response.config.silent) ElMessage.error('登录已失效，请重新登录')
          return forceLogin(res.message)
        }
        const bizErr = new Error(res.message || '请求失败')
        bizErr.code = res.code
        bizErr.fieldErrors = res.fieldErrors || res.data?.fieldErrors
        bizErr.traceId = res.traceId
        if (!response.config.silent) ElMessage.error(res.message || '请求失败')
        return Promise.reject(bizErr)
      }
      const err = new Error(res.message || '请求失败')
      err.code = res.code
      err.fieldErrors = res.fieldErrors || res.data?.fieldErrors
      err.traceId = res.traceId
      if (!response.config.silent) ElMessage.error(res.message || '请求失败')
      return Promise.reject(err)
    }

    // 非 R 结构的响应（少数接口直接返回数组/对象），同样缓存读结果
    if (isGet(cfg)) cacheSet(fullUri(cfg), res)
    return res
  },
  (error) => {
    const cfg = error.config
    // 非 2xx（如删除保护 409）响应体仍是统一 R 结构，先解出后端文案再决定是否全局提示
    let err = error
    const body = error.response?.data
    if (body && typeof body === 'object' && 'code' in body) {
      err = new Error(body.message || '请求失败')
      err.code = body.code
      err.fieldErrors = body.fieldErrors || body.data?.fieldErrors
      err.config = error.config
      err.response = error.response
    }
    const status = error.response?.status

    // 登录失效必须先处理（即使 silent），否则页面会静默失败，看起来像“功能坏了”
    const expired = status === 401 || String(error.response?.data?.code) === '30000'
    if (expired) {
      // 先尝试用 refresh token 静默续期并重放一次，成功则用户无感
      if (!cfg?._retried) {
        return refreshAccessToken().then((ok) => {
          if (ok) {
            cfg._retried = true
            return request(cfg)
          }
          if (!silentOnce) {
            silentOnce = true
            ElMessage.error('登录已失效，请重新登录')
            setTimeout(() => { silentOnce = false }, 3000)
          }
          return forceLogin(err.message)
        })
      }
      localStorage.removeItem('hms_token')
      localStorage.removeItem('token')
      if (!silentOnce) {
        silentOnce = true
        ElMessage.error('登录已失效，请重新登录')
        setTimeout(() => { silentOnce = false }, 3000)
      }
      if (!location.hash.includes('/login')) router.push('/login').catch(() => {})
      return Promise.reject(err)
    }

    // ===== 离线兜底：先于 silent 判断，保证任何页面都能拿到可用结果 =====
    if (unreachable(error) && cfg) {
      if (isGet(cfg)) {
        const cached = serveFromCache(cfg)
        if (cached !== null) return cached
      } else if (offlineAllowed(cfg)) {
        enqueueWrite(cfg)
        return Promise.reject(buildErr(err.message || '后端不可用，已暂存本地，联网后自动上传', {
          offlineQueued: true,
          status: status || 0
        }))
      }
    }

    if (cfg?.silent) {
      err.silent = true
      return Promise.reject(err)
    }
    if (status === 403) {
      ElMessage.error('无权限访问')
    } else if (unreachable(error)) {
      ElMessage.error(err.message || '服务不可达，请检查后端是否启动')
    } else {
      ElMessage.error(err.message || '网络异常，请检查服务')
    }
    return Promise.reject(err)
  }
)

export default request
