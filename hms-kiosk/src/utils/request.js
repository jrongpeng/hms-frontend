/** 自助机请求封装：统一返回体 R、静默兜底（后端接口未实现时不影响大屏演示） */
import axios from 'axios'

const request = axios.create({ baseURL: import.meta.env.VITE_API_BASE || '', timeout: 15000 })

request.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res && typeof res === 'object' && 'code' in res) {
      if (String(res.code) === '0') return res.data
      const e = new Error(res.message || '请求失败')
      e.code = res.code
      return Promise.reject(e)
    }
    return res
  },
  (error) => Promise.reject(error)
)

export async function safeCall(promise, fallback = null) {
  try { return await promise } catch (e) { return fallback }
}
export default request
