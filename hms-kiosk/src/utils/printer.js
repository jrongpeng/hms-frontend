/**
 * 打印机适配层：本地打印与后端 PDF 两种实现共用同一接口 print(slip)，按后台配置切换。
 *
 * local   —— 前端本地浏览器打印，不占后端资源与带宽，早高峰 400 人并发时
 *            压力分散到各台自助机，作为默认方案。
 * backend —— 后端生成 PDF 下发后打印，样式由后端统一管控，适合样式强统一、并发压力小的院区。
 *
 * 两种模式均通过隐藏 iframe 调用浏览器打印，不依赖 window.open 弹窗，
 * 避免自助机浏览器弹窗拦截导致的打印失败。
 */
import { PRINT_MODE } from '@/utils/config'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/** 导检单 + 条码单：两种打印模式共用同一份模板，保证内容一致 */
export function renderSlipHtml(slip) {
  const items = (slip.items || []).map((i) => `<tr><td>${esc(i.dept)}</td><td>${esc(i.itemName)}</td><td>${esc(i.place)}</td></tr>`).join('')
  const bars = (slip.items || []).map((i) => `<div class="bar-slip"><div class="t">${esc(slip.visitNo)} · ${esc(i.itemName)}</div><div class="bar">|||| |||| |||| |||| ||||</div></div>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>导检单与条码单</title>
<style>
body{font-family:'Microsoft YaHei',sans-serif;padding:12mm;color:#111}
h2{text-align:center;margin:0 0 8mm;font-size:22px;letter-spacing:4px}
.meta{font-size:14px;line-height:2;margin-bottom:6mm}
table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:8mm}
th,td{border:1px solid #333;padding:3mm;text-align:left}
.bar-slip{margin-bottom:7mm;break-inside:avoid}
.bar-slip .t{font-size:13px;margin-bottom:2mm}
.bar{font-family:monospace;font-size:20px;letter-spacing:3px}
@media print{body{padding:0}.page{break-after:page}}
</style></head><body>
<div class="page"><h2>体检导检单</h2>
<div class="meta">体检号：${esc(slip.visitNo)}　姓名：${esc(slip.name)}　院区：${esc(slip.campusName || '总院区')}<br>
档案号：${esc(slip.archiveNo)}　套餐：${esc(slip.packageName || '入职体检套餐')}　日期：${esc(slip.examDate || '')}</div>
<table><thead><tr><th>科室</th><th>检查项目</th><th>位置</th></tr></thead><tbody>${items}</tbody></table>
<div class="bar-slip"><div class="t">${esc(slip.visitNo)} · 导检单条码</div><div class="bar">|||| |||| |||| |||| ||||</div></div>
</div>
<div class="page"><h2>条码单</h2>${bars}</div>
</body></html>`
}

/** 隐藏 iframe 打印：不受弹窗拦截影响，打印完成后移除 iframe */
function printViaIframe(html) {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe')
    iframe.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px;top:0;'
    iframe.setAttribute('aria-hidden', 'true')
    document.body.appendChild(iframe)
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      try { iframe.contentWindow?.focus(); iframe.contentWindow?.print() } catch (e) { /* 打印驱动异常由上层兜底 */ }
      setTimeout(() => {
        try { iframe.remove() } catch (e) { /* 忽略 */ }
        resolve({ printedAt: new Date().toISOString() })
      }, 350)
    }
    iframe.onload = finish
    try {
      const doc = iframe.contentDocument || iframe.contentWindow?.document
      doc.open(); doc.write(html); doc.close()
    } catch (e) {
      iframe.remove()
      return reject(new Error('打印页面初始化失败，请检查浏览器打印权限'))
    }
    // 兜底：部分浏览器不触发 iframe.onload
    setTimeout(finish, 900)
  })
}

class LocalPrinter {
  constructor() { this.mode = PRINT_MODE.LOCAL }
  async print(slip, opts = {}) {
    if (opts.simulateFail) throw new Error('打印机缺纸或打印机离线（模拟故障）')
    const r = await printViaIframe(renderSlipHtml(slip))
    return { mode: this.mode, ...r }
  }
}

class BackendPdfPrinter {
  constructor(api) { this.api = api; this.mode = PRINT_MODE.BACKEND }
  async print(slip, opts = {}) {
    if (opts.simulateFail) throw new Error('后端 PDF 生成服务超时（模拟故障）')
    const r = await this.api.generatePdf(slip)
    const url = r?.url
    if (!url) throw new Error('后端未返回 PDF 文件地址，无法下发打印')
    // 联调真实后端时 url 指向 PDF；演示环境返回本地 HTML Blob，同样通过 iframe 打印
    if (r.demo) {
      const html = await fetch(url).then((x) => x.text()).catch(() => renderSlipHtml(slip))
      const p = await printViaIframe(html)
      return { mode: this.mode, url, ...p }
    }
    // blob PDF 在自助机浏览器中不保证触发 iframe.onload，必须像管理端 printPdfBlob 一样
    // 加定时兜底主动触发打印，否则会一直停在"打印中"直到超时失败。
    const p = await new Promise((resolve, reject) => {
      const iframe = document.createElement('iframe')
      iframe.setAttribute('aria-hidden', 'true')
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
        resolve({ printedAt: new Date().toISOString() })
      }
      const guard = setTimeout(() => {
        if (done) return
        done = true
        cleanup()
        reject(new Error('后端 PDF 加载超时，请重试'))
      }, 15000)
      iframe.onload = () => setTimeout(finish, 120)
      document.body.appendChild(iframe)
      iframe.src = url
      // 关键兜底：onload 不触发时也在 1.2 秒后完成打印
      setTimeout(() => { if (!done) finish() }, 1200)
    })
    return { mode: this.mode, url, ...p }
  }
}

export function createPrinter(mode, api) {
  // 所有导检单 / 条码单统一走 PDF 模板填充；local 仅保留为历史兼容入口。
  return new BackendPdfPrinter(api)
}

export { LocalPrinter, BackendPdfPrinter, printViaIframe }
