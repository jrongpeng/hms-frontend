/**
 * 无弹窗打印 / 下载工具（全站统一入口）
 *
 * 问题：浏览器默认拦截 window.open 弹窗（内嵌 WebView、自助机 Chrome、用户未授权站点尤甚）。
 *       旧实现用 window.open('', '_blank') 打开打印页，被拦截后返回 null，
 *       页面只能提示「请允许弹窗」，导致导检单、报告、导出 PDF 全部无法打印。
 *
 * 方案：把打印 HTML 写进当前文档的隐藏 iframe，调用 iframe.contentWindow.print()。
 *       iframe 属于当前页面，不触发弹窗拦截策略；打印调起后自动移除。
 *       所有打印入口一律走 printHtml，禁止再使用 window.open 打印。
 *
 * 兼容：iframe.onload 不触发时有兜底定时器；打印驱动异常不会阻塞业务流程，
 *       同时写入 window.__hmsPrintLog 便于现场排查与自动化验收。
 */
const LOG_KEY = '__hmsPrintLog'

function record(entry) {
  try {
    const w = window
    if (!w[LOG_KEY]) w[LOG_KEY] = []
    w[LOG_KEY].push({ ...entry, at: new Date().toISOString() })
    if (w[LOG_KEY].length > 20) w[LOG_KEY].shift()
    w.dispatchEvent?.(new CustomEvent('hms-print', { detail: entry }))
  } catch (e) { /* 日志不影响打印 */ }
}

/**
 * 打印一段完整 HTML 文档（含 <!doctype html> 或至少 <html>...</html>）。
 * @param {string} html 打印内容
 * @param {{title?: string, timeout?: number}} opts
 * @returns {Promise<{printed: boolean, title: string, at: string}>}
 */
export function printHtml(html, opts = {}) {
  const { title = '打印单据', timeout = 15000 } = opts
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') return reject(new Error('当前环境不支持浏览器打印'))
    const iframe = document.createElement('iframe')
    iframe.setAttribute('aria-hidden', 'true')
    iframe.setAttribute('title', title)
    iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:0;height:0;border:0;opacity:0;'
    let done = false
    let written = false

    const cleanup = () => {
      setTimeout(() => { try { iframe.remove() } catch (e) { /* 忽略 */ } }, 300)
    }
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(guard)
      try {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
      } catch (e) { /* 打印驱动异常：浏览器打印对话框由系统控制，不阻断流程 */ }
      const at = new Date().toISOString()
      record({ title, ok: true })
      cleanup()
      resolve({ printed: true, title, at })
    }
    const fail = (msg) => {
      if (done) return
      done = true
      clearTimeout(guard)
      record({ title, ok: false, reason: msg })
      cleanup()
      reject(new Error(msg))
    }
    // 超时保护：iframe 始终无法加载时给出明确提示，而不是静默失败
    const guard = setTimeout(() => fail('打印超时，请检查浏览器打印设置后重试'), timeout)
    // about:blank 的首次 load 不算内容就绪，必须等 HTML 写入后才打印
    iframe.onload = () => { if (written && !done) setTimeout(finish, 60) }

    document.body.appendChild(iframe)
    try {
      const doc = iframe.contentDocument || iframe.contentWindow?.document
      if (!doc) throw new Error('iframe 文档不可用')
      doc.open()
      doc.write(html)
      doc.close()
      written = true
    } catch (e) {
      return fail('打印页面初始化失败：' + (e.message || e))
    }
    // 兜底：部分浏览器写入文档后不触发 iframe.onload
    setTimeout(() => { if (!done) finish() }, 800)
  })
}

/**
 * 无弹窗下载：用隐藏 <a download> 触发，避免 window.open 被拦截。
 * 跨域地址浏览器会忽略 download 转为导航打开，同样不依赖弹窗权限。
 */
export function downloadFile(url, fileName = '') {
  if (!url || typeof document === 'undefined') return
  const a = document.createElement('a')
  a.href = url
  if (fileName) a.download = fileName
  a.rel = 'noopener'
  a.style.cssText = 'display:none'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { try { a.remove() } catch (e) { /* 忽略 */ } }, 0)
}
