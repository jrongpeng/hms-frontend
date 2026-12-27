/**
 * 离线保存队列（科室体检/科室体检1 共用协议）
 *
 * 目标：后端不可达（断网、8079/8080 未起、5xx、超时）时，先把写操作落到 localStorage，
 * 网络恢复后自动按入队顺序回传后端并落库；业务校验类错误（4xx / code=30000 等）不盲目重试。
 *
 * 存储键与 public/js/offline-queue.js 保持一致：hms_offline_queue_v1
 * 注意：两处逻辑需同步维护（Vue 页面走本文件，静态原型页走 public 版本）。
 */
const KEY = 'hms_offline_queue_v1'
const MAX = 500
const FLUSH_INTERVAL = 20000
const TIMEOUT = 15000

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(raw) ? raw : []
  } catch (e) {
    return []
  }
}

function write(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch (e) { /* 配额满时忽略 */ }
  emit(list)
}

const listeners = []
function emit(list) {
  listeners.forEach((fn) => {
    try { fn(list) } catch (e) { /* 忽略订阅方异常 */ }
  })
}

/** 订阅队列变化，回调参数为当前任务数组；订阅时会立即回调一次 */
export function onChange(fn) {
  listeners.push(fn)
  fn(read())
  return () => {
    const i = listeners.indexOf(fn)
    if (i >= 0) listeners.splice(i, 1)
  }
}

export function listPending() {
  return read()
}

export function countPending() {
  return read().filter((t) => !t.failed).length
}

/**
 * 入队一条写操作
 * @param {{url:string, data:object, label?:string, type?:string}} task
 */
export function enqueue(task) {
  const list = read()
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    url: task.url,
    method: (task.method || 'POST').toUpperCase(),
    data: task.data,
    label: task.label || '',
    type: task.type || 'save',
    attempts: 0,
    failed: false,
    lastError: '',
    at: new Date().toISOString()
  }
  list.push(item)
  if (list.length > MAX) list.splice(0, list.length - MAX)
  write(list)
  schedule(800)
  return item.id
}

function token() {
  return localStorage.getItem('hms_token') || localStorage.getItem('token') || ''
}

function buildError(status, message, extra) {
  const err = new Error(message || `HTTP ${status || '网络异常'}`)
  err.status = status || 0
  err.network = !status
  if (extra) Object.assign(err, extra)
  return err
}

async function postJson(method, url, data) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT)
  let resp
  const m = (method || 'POST').toUpperCase()
  const init = {
    method: m,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token()}`
    },
    signal: ctrl.signal
  }
  if (m !== 'GET' && m !== 'DELETE') {
    init.body = typeof data === 'string' ? data : JSON.stringify(data || {})
  }
  try {
    resp = await fetch(url, init)
  } catch (e) {
    throw buildError(0, e?.name === 'AbortError' ? '请求超时' : '网络不可达')
  } finally {
    clearTimeout(timer)
  }
  const text = await resp.text()
  let body = null
  if (text) {
    try { body = JSON.parse(text) } catch (e) { body = null }
  }
  if (!resp.ok || !body) {
    throw buildError(resp.status, body?.message || (resp.ok ? '响应为空（服务异常）' : `HTTP ${resp.status}`))
  }
  if (String(body.code) !== '0') {
    throw buildError(resp.status, body.message || `业务错误 ${body.code}`, { code: String(body.code) })
  }
  return body.data
}

/** 永久失败：不重试，需人工处理（重新登录或修数据） */
function isPermanent(e) {
  if (!e) return false
  if (e.code === '30000' || e.code === '30001') return true
  const s = e.status
  if (s === 401 || s === 403) return true
  if (s >= 400 && s < 500 && s !== 408 && s !== 429) return true
  return false
}

let flushing = false
let timer = null

function schedule(ms) {
  if (timer) return
  timer = setTimeout(() => {
    timer = null
    flushNow()
  }, ms == null ? 1500 : ms)
}

/**
 * 立即回传队列，按入队顺序执行；遇到网络类错误即停止，等待下次触发
 * @returns {Promise<{done:number,null:number,left:number,offline?:boolean}>}
 */
export async function flushNow() {
  if (flushing) return { done: 0, left: read().length, skipped: true }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { done: 0, left: read().length, offline: true }
  }
  flushing = true
  let done = 0
  let halted = false
  try {
    const snapshot = read()
    for (const task of snapshot) {
      if (task.failed) continue
      try {
        await postJson(task.method || 'POST', task.url, task.data)
        done += 1
        write(read().filter((t) => t.id !== task.id))
      } catch (e) {
        const list = read()
        const hit = list.find((t) => t.id === task.id)
        if (hit) {
          hit.attempts = (hit.attempts || 0) + 1
          hit.lastError = String(e?.message || e).slice(0, 200)
          if (isPermanent(e)) hit.failed = true
          write(list)
        }
        halted = true
        break
      }
    }
  } finally {
    flushing = false
  }
  return { done, left: read().length, halted }
}

/** 把永久失败的任务重新标记为待重试（用户修好登录后可手动点） */
export function retryFailed() {
  const list = read()
  list.forEach((t) => { t.failed = false; t.attempts = 0 })
  write(list)
  return flushNow()
}

export function clearAll() {
  write([])
}

let started = false
/** 启动自动回传：上线事件、定时、页面加载后各触发一次 */
export function startAutoFlush() {
  if (started) return
  started = true
  window.addEventListener('online', () => { flushNow() })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && countPending()) flushNow()
  })
  setInterval(() => {
    if (countPending()) flushNow()
  }, FLUSH_INTERVAL)
  schedule(2000)
}

export const OFFLINE_QUEUE_KEY = KEY
