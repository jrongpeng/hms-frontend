/**
 * 自助机打印模式配置。
 * 优先读取后台配置（/admin/config/get?key=kiosk.print），未联调时使用本机 localStorage，
 * 默认 local（前端本地打印），把早高峰并发压力分散到各台自助机。
 */
import request, { safeCall } from '@/utils/request'

const KEY = 'hms_kiosk_config'
export const PRINT_MODE = { LOCAL: 'local', BACKEND: 'backend' }

export const defaultConfig = () => ({
  mode: PRINT_MODE.LOCAL,
  contents: ['guide', 'barcode'],
  timeout: 10,
  maxRetry: 2,
  failDialog: true
})

export function localConfig() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null')
    return s ? { ...defaultConfig(), ...s } : defaultConfig()
  } catch (e) { return defaultConfig() }
}

export async function loadConfig() {
  const remote = await safeCall(request.get('/admin/config/get', { params: { key: 'kiosk.print' } }), null)
  const value = typeof remote === 'object' ? remote?.value : remote
  if (value && (value.mode === PRINT_MODE.LOCAL || value.mode === PRINT_MODE.BACKEND)) {
    const cfg = { ...defaultConfig(), ...value }
    localStorage.setItem(KEY, JSON.stringify(cfg))
    return cfg
  }
  return localConfig()
}

export async function saveConfig(cfg) {
  localStorage.setItem(KEY, JSON.stringify(cfg))
  await safeCall(request.post('/admin/config/save', { key: 'kiosk.print', value: cfg }))
  return cfg
}

export const modeLabel = (mode) => mode === PRINT_MODE.BACKEND ? '后端生成 PDF 下发' : '前端本地浏览器打印'
