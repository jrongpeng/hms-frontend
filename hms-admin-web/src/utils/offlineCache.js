/**
 * 只读请求的本地缓存（离线时用于让界面还能打开、还能看数据）
 * 只缓存 GET 的 R.data，按 URI 存最近一份；总量与单条大小都有上限，避免撑爆 localStorage。
 */
const KEY = 'hms_get_cache_v1'
const MAX_ENTRIES = 150
const MAX_ONE = 300 * 1024
const MAX_TOTAL = 4 * 1024 * 1024

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    return raw && typeof raw === 'object' ? raw : {}
  } catch (e) {
    return {}
  }
}

function save(map) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map))
  } catch (e) {
    // 配额超限：丢掉一半最旧的再试一次
    try {
      const keys = Object.keys(map)
      keys.slice(0, Math.ceil(keys.length / 2)).forEach((k) => delete map[k])
      localStorage.setItem(KEY, JSON.stringify(map))
    } catch (_) { /* 放弃缓存 */ }
  }
}

export function cacheSet(uri, data) {
  if (!uri || data === undefined) return
  let text = ''
  try { text = JSON.stringify(data) } catch (e) { return }
  if (!text || text.length > MAX_ONE) return
  const map = load()
  map[uri] = { at: Date.now(), data }
  const keys = Object.keys(map)
  if (keys.length > MAX_ENTRIES) {
    keys.sort((a, b) => (map[a].at || 0) - (map[b].at || 0))
    keys.slice(0, keys.length - MAX_ENTRIES).forEach((k) => delete map[k])
  }
  const total = Object.keys(map).reduce((n, k) => n + (JSON.stringify(map[k].data) || '').length, 0)
  if (total > MAX_TOTAL) {
    const ordered = Object.keys(map).sort((a, b) => (map[a].at || 0) - (map[b].at || 0))
    let size = total
    for (const k of ordered) {
      if (size <= MAX_TOTAL) break
      size -= (JSON.stringify(map[k].data) || '').length
      delete map[k]
    }
  }
  save(map)
}

export function cacheGet(uri) {
  const map = load()
  const hit = map[uri]
  return hit ? hit.data : undefined
}

export function cacheAge(uri) {
  const map = load()
  return map[uri] ? map[uri].at : 0
}

export function cacheClear() {
  try { localStorage.removeItem(KEY) } catch (e) { /* 忽略 */ }
}

export const OFFLINE_CACHE_KEY = KEY
