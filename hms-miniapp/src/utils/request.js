/**
 * 小程序统一请求封装（uni.request）。
 * 与后端统一返回体 R{code,message,data,traceId} 对齐；JWT + traceId；
 * 可选接口使用 silent 模式：失败时由 api 层回落到本地演示数据，保证 H5 预览完整可验证。
 */
const BASE = ''

function buildUrl(url, params) {
  if (!params || !Object.keys(params).length) return BASE + url
  const q = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join('&')
  return BASE + url + (q ? (url.includes('?') ? '&' : '?') + q : '')
}

export function request({ url, method = 'GET', data = {}, params = null, silent = true }) {
  return new Promise((resolve, reject) => {
    const token = uni.getStorageSync('hms_mini_token') || ''
    uni.request({
      url: buildUrl(url, params),
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
        'X-Trace-Id': `${Date.now()}-${Math.floor(Math.random() * 100000)}`
      },
      success: (res) => {
        const body = res.data
        if (body && typeof body === 'object' && 'code' in body) {
          if (String(body.code) === '0') return resolve(body.data)
          const err = new Error(body.message || '请求失败')
          err.code = body.code
          err.fieldErrors = body.fieldErrors
          return reject(err)
        }
        if (res.statusCode >= 400) return reject(new Error(`HTTP ${res.statusCode}`))
        resolve(body)
      },
      fail: (e) => reject(new Error(e.errMsg || '网络异常，请检查服务'))
    })
  })
}

export const get = (url, params = null) => request({ url, method: 'GET', data: params || {}, silent: true })
export const post = (url, data = {}, params = null) => request({ url, method: 'POST', data, params, silent: true })

/** 可选接口：失败回落演示值，不打断页面 */
export async function safeCall(promise, fallback = { ok: true, demo: true }) {
  try { return await promise } catch (e) { return fallback }
}
