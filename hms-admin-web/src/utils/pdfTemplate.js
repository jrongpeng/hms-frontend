/**
 * 统一 PDF 模板填充入口。
 *
 * 导检单、条码单、检查单、个人报告、团体报告均由后端 iText 模板服务生成 PDF；
 * 前端只负责传数据、预览、打印和下载，不再拼装 HTML 套打模板。
 */
const BASE = '/admin/v2/pdf-template'

function authHeaders() {
  const token = localStorage.getItem('hms_token') || ''
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }
}

/** 调用后端模板填充，返回 PDF Blob。 */
export async function renderPdf(type, payload = {}, options = {}) {
  const { download = false, fileName = '' } = options
  const res = await fetch(`${BASE}/render`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ ...payload, type, download, fileName })
  })
  if (!res.ok) {
    const msg = decodeURIComponent(res.headers.get('X-Error-Message') || '')
    let detail = ''
    try { detail = (await res.json()).message || '' } catch (e) { detail = msg }
    throw new Error(detail || msg || `PDF 生成失败（HTTP ${res.status}）`)
  }
  return await res.blob()
}

/** 直接用浏览器默认 PDF 查看器打印 Blob，不弹新窗口。 */
export function printPdfBlob(blob, title = '打印单据') {
  if (!blob) return Promise.reject(new Error('PDF 内容为空'))
  const url = URL.createObjectURL(blob)
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe')
    iframe.setAttribute('aria-hidden', 'true')
    iframe.setAttribute('title', title)
    iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:0;height:0;border:0;opacity:0;'
    let done = false
    const cleanup = () => setTimeout(() => {
      try { iframe.remove() } catch (e) { /* 忽略 */ }
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    }, 300)
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(guard)
      try { iframe.contentWindow?.focus(); iframe.contentWindow?.print() } catch (e) { /* 打印驱动异常不阻断业务 */ }
      cleanup()
      resolve({ printed: true, title })
    }
    const guard = setTimeout(() => {
      if (done) return
      done = true
      cleanup()
      reject(new Error('PDF 打印超时'))
    }, 15000)
    iframe.onload = () => setTimeout(finish, 120)
    document.body.appendChild(iframe)
    iframe.src = url
    setTimeout(() => { if (!done) finish() }, 1200)
  })
}

/** 无弹窗下载 PDF。 */
export function downloadPdfBlob(blob, fileName = '单据.pdf') {
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`
  a.rel = 'noopener'
  a.style.cssText = 'display:none'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    try { a.remove() } catch (e) { /* 忽略 */ }
    URL.revokeObjectURL(url)
  }, 500)
}

export function pdfUrl(blob) {
  return blob ? URL.createObjectURL(blob) : ''
}

export function revokePdfUrl(url) {
  if (url) {
    try { URL.revokeObjectURL(url) } catch (e) { /* 忽略 */ }
  }
}
