/**
 * 单据预览工具（在检管理等界面共用）。
 * 根据所选人员 + 单据类型生成可预览 HTML，支持打印；不写打印任务。
 * 导检单/条码单复用 slipTemplate 模板引擎；检查单/电子申请单用专用版式。
 */
import { defaultTemplate, normalizeTemplate, guideSlipHtml, barcodeSlipHtml } from './slipTemplate'
import { v2Api, v2Try } from './v2'
import { printHtml } from './print'
import { renderPdf } from './pdfTemplate'

export const PRINT_TYPE_OPTIONS = [
  { value: 1, label: '导检单' },
  { value: 2, label: '条码单' },
  { value: 4, label: '检查单' },
  { value: 6, label: '电子申请单' }
]

export function printTypeName(type) {
  return PRINT_TYPE_OPTIONS.find((t) => t.value === Number(type))?.label || '其他单据'
}

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

/** 把在检行 + 组合项目整理为 slipTemplate 所需 slip 数据。 */
export function toSlip(row = {}, combos = []) {
  return {
    visitNo: row.visitNo || '',
    name: row.name || '',
    gender: row.gender || '',
    age: row.age || '',
    idCard: row.idCard || '',
    phone: row.phone || '',
    companyName: row.orgName || '',
    packageName: row.packageName || '',
    campusName: row.campusName || '',
    examDate: row.examDate || '',
    items: (combos || []).map((c, i) => ({
      sortNo: i + 1,
      dept: c.deptName || '',
      itemName: c.comboName || '',
      comboName: c.comboName || '',
      itemCode: c.comboCode || '',
      place: ''
    })),
    combos: (combos || []).map((c, i) => ({ comboName: c.comboName || c.name || '', guideSortNo: i + 1 }))
  }
}

/** 生成检查单 / 电子申请单的专用 HTML（按科室分组的组合项目）。 */
function specialSheetHtml(rowsWithCombos, type) {
  const title = printTypeName(type)
  const sheets = rowsWithCombos.map(({ person, combos }) => {
    const byDept = {}
    for (const c of combos) {
      const d = c.deptName || '未分科室'
      (byDept[d] = byDept[d] || []).push(c.comboName || '-')
    }
    const deptBlocks = Object.keys(byDept).map((d) =>
      `<div class="dept"><div class="dept-name">${esc(d)}</div><ol>${byDept[d].map((n) => `<li>${esc(n)}</li>`).join('')}</ol></div>`).join('')
    return `<div class="sheet">
      <div class="sheet-head">
        <h3>${title}</h3>
        <div class="meta">体检号：<b>${esc(person.visitNo)}</b>　姓名：<b>${esc(person.name)}</b>　性别：${esc(person.gender)}　年龄：${esc(person.age)}</div>
        <div class="meta">单位：${esc(person.orgName || '-')}　套餐：${esc(person.packageName || '-')}　体检日期：${esc(person.examDate || '-')}</div>
      </div>
      ${deptBlocks || '<div class="empty">暂无组合项目</div>'}
      ${type === 4 ? '<div class="sign">检查者签名：____________　　日期：____________</div>' : '<div class="sign">申请医师：____________　　审核：____________</div>'}
    </div>`
  }).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
*{box-sizing:border-box}body{font-family:'Microsoft YaHei',SimSun,sans-serif;color:#111;margin:0;padding:16px}
.sheet{border:1px solid #333;padding:14px 18px;margin:0 0 12px;page-break-inside:avoid}
.sheet-head h3{margin:0 0 8px;text-align:center;font-size:18px}
.meta{font-size:13px;line-height:1.8}
.dept{margin-top:8px}
.dept-name{font-weight:700;border-left:3px solid #2563b8;padding-left:8px;margin:6px 0}
.dept ol{margin:2px 0 2px 22px;font-size:13px;line-height:1.7}
.sign{margin-top:14px;text-align:right;font-size:13px}
.empty{color:#999;padding:8px}
@page{size:A4;margin:12mm}@media print{.sheet{page-break-inside:avoid}}
</style></head><body>${sheets}</body></html>`
}

/** 构建预览 HTML：persons 为在检选中行，types 为单据类型数组。 */
export async function buildPreviewHtml(persons, types) {
  if (!persons?.length || !types?.length) return ''
  const withCombos = await Promise.all(persons.map(async (p) => {
    let combos = []
    try { combos = await v2Try(v2Api.inspectCombos(p.visitNo), []) || [] } catch (e) { combos = [] }
    return { person: p, combos: Array.isArray(combos) ? combos : [] }
  }))
  const blocks = []
  for (const type of types) {
    if (Number(type) === 1 || Number(type) === 2) {
      const tpl = normalizeTemplate(defaultTemplate(Number(type) === 2 ? 'BARCODE' : 'GUIDE'), Number(type) === 2 ? 'BARCODE' : 'GUIDE')
      for (const { person, combos } of withCombos) {
        const slip = toSlip(person, combos)
        blocks.push(Number(type) === 2 ? barcodeSlipHtml(slip, tpl) : guideSlipHtml(slip, tpl))
      }
    } else {
      blocks.push(specialSheetHtml(withCombos, Number(type)))
    }
  }
  // 多个单据合并：取第一份的完整 head，body 内容拼接
  return mergeDocuments(blocks)
}

function mergeDocuments(docs) {
  if (!docs.length) return ''
  if (docs.length === 1) return docs[0]
  const bodyOf = (d) => (d.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [, d])[1]
  return docs[0].replace(/<body[^>]*>[\s\S]*<\/body>/i, `<body>${docs.map(bodyOf).join('<div class="page-break" style="page-break-after:always"></div>')}</body>`)
}

/** 打印预览 HTML（走统一隐藏 iframe，不弹窗、不写打印任务）。 */
export function printPreview(html, title = '单据预览') {
  return printHtml(fullDoc(html), { title })
}

function fullDoc(html) {
  if (/<html[\s>]/i.test(html || '')) return html
  return `<!doctype html><html><head><meta charset="utf-8"><title>打印</title><style>body{font-family:'Microsoft YaHei',SimSun,sans-serif;padding:12mm}@page{size:A4;margin:12mm}</style></head><body>${html || ''}</body></html>`
}

/** 新版：统一由后端 PDF 模板服务生成可预览 PDF（不再拼 HTML）。 */
export async function buildPreviewPdfBlob(persons = [], types = []) {
  if (!persons.length || !types.length) return null
  const payload = await Promise.all(persons.map(async (p) => {
    let combos = []
    try { combos = await v2Try(v2Api.inspectCombos(p.visitNo), []) || [] } catch (e) { combos = [] }
    if (!Array.isArray(combos)) combos = []
    return {
      person: { ...p },
      combos,
      items: combos,
      org: { orgName: p.orgName || '' }
    }
  }))
  return renderPdf('PREVIEW', { persons: payload, types: types.slice() }, { fileName: '单据预览' })
}
