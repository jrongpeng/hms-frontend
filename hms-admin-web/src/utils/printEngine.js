/**
 * 导检单打印方式调度（由系统参数 print.guide.engine 决定）。
 *
 * 三种出单通道：
 *   JIMU  积木报表（JimuReport）在线设计稿直接输出，隐藏 iframe 调起打印；
 *   ITEXT 后端 iText PDF 模板（/admin/v2/pdf-template/render）生成 PDF 后打印；
 *   HTML  前端本地单据模板（slipTemplate 引擎）+ 隐藏 iframe 直出。
 *
 * 参数读取优先级：/admin/v2/print/guide-engine（后端解析，含默认值兜底）
 *   → /admin/v2/param/get?key=print.guide.engine → 本地默认 JIMU。
 * 参数在「系统设置 → 系统参数中心」修改，30 秒缓存，保存后即时刷新。
 */
import { v2Api, v2Try, logAction } from './v2'
import { printHtml } from './print'
import { printGuideSlip, loadSlipTemplate, loadCombos } from './slipPrint'
import { guideSlipHtml, defaultTemplate, normalizeTemplate } from './slipTemplate'
import { renderGuideLayoutHtml, guideLayoutMeta, DEFAULT_CENTER } from './guideSlipLayouts'
import { renderPdf, pdfUrl } from './pdfTemplate'

/** 参数键：与后端 SysParamService.KEY_GUIDE_PRINT_ENGINE、sys_param.param_key 一致 */
export const GUIDE_ENGINE_PARAM = 'print.guide.engine'

/** 参数键：导检单版式（STD / ZONE / TIMELINE / COMPACT / CARD / CUSTOM） */
export const GUIDE_LAYOUT_PARAM = 'print.guide.layout'

export const GUIDE_ENGINES = [
  { value: 'JIMU', label: '积木报表', desc: '积木报表（JimuReport）在线设计稿直接输出' },
  { value: 'ITEXT', label: 'iText PDF 模板', desc: '后端 iText 模板生成 PDF 后打印' },
  { value: 'HTML', label: 'HTML 本地模板', desc: '前端单据模板 + 隐藏 iframe 直出' }
]

/** 积木报表导检单固定报表主键（后端未响应时的兜底地址） */
const JIMU_GUIDE_REPORT_ID = 'hms-guide-slip-000000000000001'

const CACHE_MS = 30 * 1000
const cache = { at: 0, engine: '' }

/** 归一化参数值：兼容大小写、中文别名与历史脏值，未知值按积木报表处理。 */
export function normalizeGuideEngine(value) {
  const s = String(value == null ? '' : value).trim().toUpperCase()
  if (!s) return 'JIMU'
  if (s === 'JIMU' || s === 'JIMUREPORT' || s.includes('积木')) return 'JIMU'
  if (s === 'ITEXT' || s === 'PDF' || s.includes('ITEXT') || s.includes('PDF')) return 'ITEXT'
  if (s === 'HTML' || s === 'LOCAL' || s.includes('HTML') || s.includes('本地')) return 'HTML'
  return 'JIMU'
}

export function guideEngineMeta(engine) {
  const v = normalizeGuideEngine(engine)
  return GUIDE_ENGINES.find((e) => e.value === v) || GUIDE_ENGINES[0]
}

/** 读取当前生效的导检单打印方式（带缓存；fresh=true 立即回源）。 */
export async function resolveGuideEngine({ fresh = false } = {}) {
  const now = Date.now()
  if (!fresh && cache.engine && now - cache.at < CACHE_MS) return cache.engine
  let engine = ''
  const info = await v2Try(v2Api.guidePrintEngine(), null)
  if (info?.engine) engine = normalizeGuideEngine(info.engine)
  if (!engine) {
    const p = await v2Try(v2Api.paramGet(GUIDE_ENGINE_PARAM), null)
    if (p?.value) engine = normalizeGuideEngine(p.value)
  }
  if (!engine) engine = 'JIMU'
  cache.engine = engine
  cache.at = now
  return engine
}

/** 参数中心保存后调用，让下一次打印立即使用新值。 */
export function invalidateGuideEngine() {
  cache.engine = ''
  cache.at = 0
  layoutCache.layout = ''
  layoutCache.at = 0
  centerCache.center = null
  centerCache.at = 0
}

/** 版式缓存与读取：五套固定版式 + CUSTOM（单据设计页模板）。 */
const layoutCache = { at: 0, layout: '' }
const centerCache = { at: 0, center: null }

/** 归一化版式值：未知值按标准表格处理。 */
export function normalizeGuideLayout(value) {
  const s = String(value == null ? '' : value).trim().toUpperCase()
  return ['STD', 'ZONE', 'TIMELINE', 'COMPACT', 'CARD', 'CUSTOM'].includes(s) ? s : 'STD'
}

/** 读取当前生效的导检单版式（优先后端解析结果，失败回落参数接口，再回落 STD）。 */
export async function resolveGuideLayout({ fresh = false } = {}) {
  const now = Date.now()
  if (!fresh && layoutCache.layout && now - layoutCache.at < CACHE_MS) return layoutCache.layout
  let layout = ''
  const info = await v2Try(v2Api.guidePrintEngine(), null)
  if (info?.layout) layout = normalizeGuideLayout(info.layout)
  if (!layout) {
    const p = await v2Try(v2Api.paramGet(GUIDE_LAYOUT_PARAM), null)
    if (p?.value) layout = normalizeGuideLayout(p.value)
  }
  if (!layout) layout = 'STD'
  layoutCache.layout = layout
  layoutCache.at = now
  return layout
}

/** 读取体检中心抬头（print.center.*），失败时用内置默认值，保证现场仍能出单。 */
export async function resolveGuideCenter({ fresh = false } = {}) {
  const now = Date.now()
  if (!fresh && centerCache.center && now - centerCache.at < CACHE_MS) return centerCache.center
  const info = await v2Try(v2Api.guideCenter(), null)
  const center = {
    name: info?.centerName || DEFAULT_CENTER.name,
    nameEn: info?.centerNameEn || DEFAULT_CENTER.nameEn,
    addr: info?.centerAddr || DEFAULT_CENTER.addr,
    tel: info?.centerTel || DEFAULT_CENTER.tel,
    // 重要提示与扫码查报告二维码由系统参数下发（print.guide.tip / print.guide.qrcode）
    tip: info?.guideTip || '',
    qrcode: info?.guideQrcode || ''
  }
  centerCache.center = center
  centerCache.at = now
  return center
}

/** 积木报表导检单地址：优先后端下发，失败用固定报表主键兜底。 */
export async function jimuGuideUrl(visitNo) {
  const r = await v2Try(v2Api.jimuGuideSlip(visitNo), null)
  if (r?.iframeUrl) return r.iframeUrl
  return `/jmreport/view/${JIMU_GUIDE_REPORT_ID}?visitNo=${encodeURIComponent(visitNo || '')}`
}

/** 打印时隐藏积木报表自带的翻页 / 工具栏，只输出单据本体（跨域时忽略）。 */
export function hideJimuToolbar(win) {
  try {
    const doc = win?.document
    if (!doc || doc.getElementById('hms-jimu-print-style')) return
    const st = doc.createElement('style')
    st.id = 'hms-jimu-print-style'
    st.textContent = '.ty-bar-container,.jm-query-collapse,.ivu-affix{display:none!important}body{background:#fff!important}'
    doc.head.appendChild(st)
  } catch (e) { /* 跨域时不处理 */ }
}

/** 组装本地模板所需的单据数据：组合项目按导检单排序展开。 */
async function buildGuideSlipData(row = {}) {
  let combos = await v2Try(v2Api.inspectCombos(row.visitNo), [])
  if (!Array.isArray(combos) || !combos.length) combos = await loadCombos()
  const list = Array.isArray(combos) ? combos : []
  return {
    visitNo: row.visitNo || row.peNo || '',
    name: row.name || row.personName || '',
    gender: row.gender || '',
    age: row.age || '',
    idCard: row.idCard || '',
    phone: row.phone || '',
    archiveNo: row.archiveNo || '',
    companyName: row.companyName || row.orgName || '',
    packageName: row.packageName || '',
    examType: row.examType || row.examTypeName || '',
    campusName: row.campusName || '',
    examDate: row.examDate || row.registerDate || '',
    items: list.map((c, i) => ({
      sortNo: i + 1,
      dept: c.deptName || '未分科室',
      itemName: c.comboName || c.name || '',
      comboName: c.comboName || c.name || '',
      itemCode: c.comboCode || '',
      place: c.place || ''
    })),
    combos: list.map((c, i) => ({ comboName: c.comboName || c.name || '', guideSortNo: i + 1 }))
  }
}

/** 本地模板渲染：CUSTOM 走单据设计页模板，其余五套版式走 guideSlipLayouts。 */
async function guideSlipHtmlByLayout(slip) {
  const layout = await resolveGuideLayout()
  if (layout === 'CUSTOM') {
    let tpl = null
    try { tpl = await loadSlipTemplate('GUIDE') } catch (e) { tpl = null }
    return { html: guideSlipHtml(slip, normalizeTemplate(tpl || defaultTemplate('GUIDE'), 'GUIDE')), layout }
  }
  const center = await resolveGuideCenter()
  return { html: renderGuideLayoutHtml(slip, layout, center), layout }
}

/** HTML 通道：本地版式渲染后走统一隐藏 iframe 打印。 */
async function printGuideHtml(row, label = '导检单') {
  const slip = await buildGuideSlipData(row)
  if (!slip.visitNo) return { ok: false, message: '未获取到体检记录，请刷新后重试' }
  const { html, layout } = await guideSlipHtmlByLayout(slip)
  const layoutLabel = guideLayoutMeta(layout).label
  await printHtml(html, { title: `${label}-${slip.visitNo}` })
  return { ok: true, message: `导检单 ${slip.visitNo} 已按${layoutLabel}版式发送至打印机` }
}

/** 积木报表通道：隐藏 iframe 载入设计稿后调起打印。 */
function printJimuSlip(row) {
  const visitNo = row?.visitNo || row?.peNo || ''
  if (!visitNo) return Promise.resolve({ ok: false, message: '未获取到体检记录，请刷新后重试' })
  return new Promise(async (resolve) => {
    const url = await jimuGuideUrl(visitNo)
    const f = document.createElement('iframe')
    f.style.cssText = 'position:fixed;left:-10000px;top:0;width:1200px;height:1400px;border:0'
    f.src = url
    let settled = false
    const done = (res) => { if (!settled) { settled = true; resolve({ ...res, visitNo }) } }
    f.onload = () => setTimeout(() => {
      hideJimuToolbar(f.contentWindow)
      try {
        f.contentWindow.focus()
        f.contentWindow.print()
        done({ ok: true, message: `导检单 ${visitNo} 已按积木报表发送至打印机` })
      } catch (e) {
        done({ ok: false, message: '浏览器拦截了打印窗口，请先「预览」后手动打印' })
      }
      setTimeout(() => { try { f.remove() } catch (e) { /* 打印后回收 iframe */ } }, 2000)
    }, 900)
    document.body.appendChild(f)
    // 兜底：积木报表加载慢或被拦截时不让调用方一直挂起
    setTimeout(() => done({ ok: true, message: `导检单 ${visitNo} 已按积木报表发起打印（加载较慢，请确认出纸）` }), 12000)
  })
}

/**
 * 按系统参数打印导检单。
 * @returns {Promise<{ok:boolean, message:string, engine:string, engineLabel:string}>}
 */
export async function printGuideByEngine(row, opts = {}) {
  const engine = normalizeGuideEngine(opts.engine || await resolveGuideEngine())
  const meta = guideEngineMeta(engine)
  const pageCode = opts.pageCode || 'register-list'
  const buttonCode = opts.buttonCode || 'print.guide'
  let res
  if (engine === 'ITEXT') {
    res = await printGuideSlip(row, pageCode, buttonCode)
    if (!res?.ok) {
      const fallback = await printGuideHtml(row).catch((e) => ({ ok: false, message: e?.message || '导检单打印失败' }))
      res = { ...fallback, message: `${fallback.message}（iText 模板不可用，已回落 HTML 模板）` }
    }
  } else if (engine === 'HTML') {
    res = await printGuideHtml(row).catch((e) => ({ ok: false, message: e?.message || '导检单打印失败' }))
  } else {
    res = await printJimuSlip(row)
  }
  logAction(pageCode, `${buttonCode}.${engine.toLowerCase()}`, `导检单打印方式=${engine}，体检号=${row?.visitNo || ''}`)
  return { ...res, engine, engineLabel: meta.label }
}

/**
 * 按系统参数构建导检单预览：积木报表 / PDF 返回 url，HTML 返回可直接渲染的 html。
 * @returns {Promise<{engine:string, engineLabel:string, kind:'url'|'html', url?:string, html?:string, note?:string}>}
 */
export async function buildGuidePreview(row, opts = {}) {
  const engine = normalizeGuideEngine(opts.engine || await resolveGuideEngine())
  const meta = guideEngineMeta(engine)
  const visitNo = row?.visitNo || row?.peNo || ''
  if (!visitNo) return { engine, engineLabel: meta.label, kind: 'html', html: '', note: '未获取到体检记录' }
  if (engine === 'ITEXT') {
    try {
      const slip = await buildGuideSlipData(row)
      const data = { ...row, ...slip }
      const blob = await renderPdf('GUIDE', { person: data, combos: data.combos, items: data.items }, { fileName: `导检单-${visitNo}` })
      return { engine, engineLabel: meta.label, kind: 'url', url: pdfUrl(blob), blob }
    } catch (e) {
      // iText 服务异常时预览回落 HTML，保证现场仍可出单
      const html = await buildGuideHtmlPreview(row)
      return { engine: 'HTML', engineLabel: 'HTML 本地模板', kind: 'html', html, note: `iText 不可用（${e?.message || '模板服务异常'}），已回落 HTML 模板` }
    }
  }
  if (engine === 'HTML') {
    return { engine, engineLabel: meta.label, kind: 'html', html: await buildGuideHtmlPreview(row) }
  }
  return { engine, engineLabel: meta.label, kind: 'url', url: await jimuGuideUrl(visitNo) }
}

/** 预览用 HTML 文档（完整 html，可直接塞进 iframe srcdoc）。 */
async function buildGuideHtmlPreview(row) {
  const slip = await buildGuideSlipData(row)
  const { html } = await guideSlipHtmlByLayout(slip)
  return html
}

/**
 * 真实出单：把单据交给后端打印服务。
 *
 * 后端按系统参数 print.printer.name 决定去向：有打印机 → javax.print 真实送纸；
 * 留空或打印机不存在 → 虚拟打印机，PDF 落到 print.pdf.dir 并回传完整路径。
 *
 * @param {string} type GUIDE | BARCODE | CHECK_SHEET | ELECTRONIC_REQUEST
 * @param {object} row  在检行（visitNo / name / gender / age / packageName / orgName）
 * @returns {Promise<{mode:'PRINTER'|'PDF', printer?:string, filePath?:string, pages?:number, message:string}>}
 */
export async function dispatchPrint(type, row = {}, opts = {}) {
  const visitNo = row.visitNo || row.peNo || ''
  const combos = (await v2Try(v2Api.inspectCombos(visitNo), [])) || []
  const labels = { GUIDE: '导检单', BARCODE: '条码单', CHECK_SHEET: '检查单', ELECTRONIC_REQUEST: '电子申请单', SETTLEMENT: '体检结算单' }
  const label = labels[type] || '单据'
  const person = {
    ...row,
    visitNo,
    combos,
    items: combos,
    orgName: row.orgName || row.companyName || ''
  }
  const body = {
    type,
    visitNo,
    personName: person.name || '',
    person,
    combos,
    items: combos,
    org: { orgName: person.orgName },
    fileName: opts.fileName || `${label}-${visitNo || '未知'}`
  }
  if (opts.printer) body.printer = opts.printer
  // 结算单等单据需要前端装配的金额/明细：统一从这里合并，避免为每种单据再开参数
  if (opts.extra && typeof opts.extra === 'object') Object.assign(body, opts.extra)
  const res = await v2Api.printDispatch(body)
  if (!res) throw new Error(`${label}出单失败：后端未返回结果`)
  try {
    logAction(opts.pageCode || 'inspect-list', `print.dispatch.${String(res.mode || '').toLowerCase()}`,
      `${label} ${visitNo} → ${res.mode === 'PRINTER' ? '打印机 ' + res.printer : 'PDF ' + res.filePath}`)
  } catch (e) { /* 日志失败不影响出单 */ }
  return res
}

/** 出纸配置：打印机 / 虚拟打印目录 / 生效模式。 */
export async function loadPrintSettings() {
  const s = await v2Try(v2Api.printSettings(), null)
  if (s) return s
  return { mode: 'PDF', modeLabel: '虚拟打印机（PDF 落地）', printerParam: '', printer: '', pdfDir: '', printerFound: false }
}

