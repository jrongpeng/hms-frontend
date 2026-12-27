/**
 * 团体端统一请求封装：与 Web 后台共用同一套约定（统一返回体 R、traceId、JWT、silent 兜底）。
 */
import axios from 'axios'
import { ElMessage } from 'element-plus'
import router from '@/router'

const request = axios.create({ baseURL: import.meta.env.VITE_API_BASE || '', timeout: 30000 })

request.interceptors.request.use((config) => {
  const token = localStorage.getItem('hms_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  config.headers['X-Trace-Id'] = crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`
  return config
})

request.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res && typeof res === 'object' && 'code' in res) {
      if (String(res.code) === '0') return res.data
      if (String(res.code) === '30000' || String(res.code) === '30001') {
        if (!localStorage.getItem('hms_token')?.startsWith('demo-')) {
          localStorage.removeItem('hms_token')
          router.push('/login').catch(() => {})
        }
        if (!response.config.silent) ElMessage.error('登录已失效，请重新登录')
        return Promise.reject(new Error(res.message || '登录失效'))
      }
      const err = new Error(res.message || '请求失败')
      err.code = res.code
      err.fieldErrors = res.fieldErrors || res.data?.fieldErrors
      if (!response.config.silent) ElMessage.error(res.message || '请求失败')
      return Promise.reject(err)
    }
    return res
  },
  (error) => {
    if (error.config?.silent) return Promise.reject(error)
    if (error.response?.status === 401 && !localStorage.getItem('hms_token')?.startsWith('demo-')) {
      localStorage.removeItem('hms_token')
      router.push('/login').catch(() => {})
      ElMessage.error('请先登录')
    } else if (error.response?.status === 403) {
      ElMessage.error('无权访问其他团体数据')
    } else {
      ElMessage.error(error.message || '网络异常，请检查服务')
    }
    return Promise.reject(error)
  }
)

export default request
