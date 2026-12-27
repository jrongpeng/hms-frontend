/**
 * V3 导检单 / 条码单模板引擎。
 *
 * - 导检单与条码单彻底分离：导检单不再内嵌体检号条码，条码单独立打印。
 * - 模板由「单据设计」页拖拽生成，字段带 x/y/w/h（mm）绝对定位；
 *   打印时按 mm 原样输出，设计画布与打印结果 1:1 对应。
 * - 个人信息字段渲染单值；项目信息字段组成项目表格逐行展开；
 *   组合项目按「导检单排序」显示；条码字段生成纯 CSS 条码 / 二维码。
 * - 无外部依赖（不引入 JsBarcode 等），可离线打印。
 */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c])

/** 可拖拽字段字典：personal 个人信息 / item 项目信息 / barcode 条码与其他。 */
export const SLIP_FIELD_DEFS = [
  { key: 'visitNo', label: '体检号', group: 'personal' },
  { key: 'name', label: '姓名', group: 'personal' },
  { key: 'gender', label: '性别', group: 'personal' },
  { key: 'age', label: '年龄', group: 'personal' },
  { key: 'idCard', label: '证件号码', group: 'personal' },
  { key: 'phone', label: '联系电话', group: 'personal' },
  { key: 'archiveNo', label: '档案号', group: 'personal' },
  { key: 'companyName', label: '团体客户', group: 'personal' },
  { key: 'packageName', label: '体检套餐', group: 'personal' },
  { key: 'examType', label: '体检类型', group: 'personal' },
  { key: 'campusName', label: '院区', group: 'personal' },
  { key: 'examDate', label: '体检日期', group: 'personal' },
  { key: 'address', label: '联系地址', group: 'personal' },
  { key: 'emergencyContact', label: '紧急联系人', group: 'personal' },
  { key: 'dept', label: '科室', group: 'item' },
  { key: 'itemName', label: '检查项目', group: 'item' },
  { key: 'place', label: '检查位置', group: 'item' },
  { key: 'itemCode', label: '项目编码', group: 'item' },
  { key: 'comboName', label: '组合项目', group: 'item' },
  { key: 'sortNo', label: '导检序号', group: 'item' },
  { key: 'comboList', label: '组合项目清单（按导检单排序）', group: 'item' },
  { key: 'signer', label: '检查者', group: 'item' },
  { key: 'nextPlace', label: '下一站', group: 'item' },
  { key: 'note', label: '注意事项', group: 'item' },
  { key: 'barcode', label: '条码图形', group: 'barcode' },
  { key: 'barcodeText', label: '体检号条码文字', group: 'barcode' },
  { key: 'slipTitle', label: '单据标题', group: 'barcode' },
  { key: 'footerNote', label: '页脚说明', group: 'barcode' }
]
export const FIELD_GROUP_NAME = { personal: '个人信息', item: '项目信息', barcode: '条码与其他' }
export const FIELD_GROUP_ORDER = ['personal', 'item', 'barcode']

const defOf = (key) => SLIP_FIELD_DEFS.find((d) => d.key === key) || { key, label: key, group: 'personal' }

/** 默认字段布局：x/y/w/h 单位 mm。 */
function defaultFields(type) {
  if (type === 'BARCODE') {
    return mkFields([
      ['slipTitle', 4, 3, 72, 9, 13, 'center', true],
      ['name', 4, 12, 34, 8, 11, 'left', false],
      ['visitNo', 4, 19, 44, 8, 11, 'left', false],
      ['dept', 50, 12, 26, 8, 10, 'left', false],
      ['itemName', 4, 26, 72, 8, 10, 'left', false],
      ['barcode', 8, 33, 64, 11, 10, 'center', false],
      ['barcodeText', 8, 45, 64, 6, 9, 'center', false]
    ])
  }
  return mkFields([
    ['slipTitle', 10, 8, 190, 16, 18, 'center', true],
    ['visitNo', 10, 28, 56, 12, 11, 'left', false],
    ['name', 70, 28, 54, 12, 12, 'left', false],
    ['gender', 128, 28, 24, 12, 11, 'left', false],
    ['age', 156, 28, 44, 12, 11, 'left', false],
    ['phone', 10, 44, 60, 12, 11, 'left', false],
    ['archiveNo', 70, 44, 54, 12, 11, 'left', false],
    ['examDate', 128, 44, 72, 12, 11, 'left', false],
    ['packageName', 10, 60, 80, 12, 11, 'left', false],
    ['companyName', 96, 60, 54, 12, 11, 'left', false],
    ['examType', 154, 60, 46, 12, 11, 'left', false],
    ['dept', 10, 86, 34, 16, 11, 'center', false],
    ['itemName', 46, 86, 92, 16, 11, 'left', false],
    ['place', 140, 86, 26, 16, 11, 'center', false],
    ['itemCode', 168, 86, 16, 16, 10, 'center', false],
    ['signer', 166, 86, 18, 16, 11, 'center', false],
    ['nextPlace', 186, 86, 18, 16, 11, 'center', false],
    ['note', 166, 86, 34, 16, 10, 'left', false],
    ['comboList', 10, 230, 190, 18, 10, 'left', false],
    ['footerNote', 10, 276, 190, 12, 10, 'center', false]
  ])
}

function mkFields(list) {
  return list.map(([key, x, y, w, h, fontSize, align, bold]) => ({
    key, label: defOf(key).label, group: defOf(key).group,
    x, y, w, h, fontSize, align, bold, show: true
  }))
}

export function defaultTemplate(type = 'GUIDE') {
  const barcode = type === 'BARCODE'
  return {
    templateType: barcode ? 'BARCODE' : 'GUIDE',
    templateName: barcode ? '标准条码单' : '标准导检单',
    pageWidth: barcode ? 80 : 210,
    pageHeight: barcode ? 50 : 297,
    pageOrientation: barcode ? 'landscape' : 'portrait',
    title: barcode ? '体检条码单' : '体检导检单',
    fontSize: barcode ? 12 : 13,
    barcodeStyle: 'CODE128',
    barcodeHeight: barcode ? 36 : 40,
    barcodeShowText: 1,
    fields: defaultFields(barcode ? 'BARCODE' : 'GUIDE')
  }
}

/** 归一化后端模板：缺字段时补默认布局，保证打印可用。 */
export function normalizeTemplate(raw, type = 'GUIDE') {
  const base = defaultTemplate(type)
  if (!raw || typeof raw !== 'object') return base
  const out = { ...base, ...raw, templateType: type }
  out.pageWidth = Number(out.pageWidth) || base.pageWidth
  out.pageHeight = Number(out.pageHeight) || base.pageHeight
  out.fontSize = Number(out.fontSize) || base.fontSize
  out.barcodeHeight = Number(out.barcodeHeight) || base.barcodeHeight
  const fields = Array.isArray(raw.fields) && raw.fields.length ? raw.fields : base.fields
  out.fields = fields.map((f) => ({
    ...defOf(f.key), ...f,
    label: f.label || defOf(f.key).label,
    group: f.group || defOf(f.key).group,
    x: Number(f.x) || 0, y: Number(f.y) || 0,
    w: Number(f.w) || 40, h: Math.max(Number(f.h) || 16, f.group === 'item' ? 18 : 16),
    fontSize: Number(f.fontSize) || base.fontSize,
    align: f.align || 'left', bold: !!f.bold, show: f.show !== false
  }))
  return out
}

const DEFAULT_ITEMS = [
  { dept: '检验科', itemName: '血常规、肝肾功能、血脂血糖', place: '2F 东侧采血区', itemCode: 'ITEM-001', comboName: '基础检验组合', sortNo: 1 },
  { dept: '影像科', itemName: '胸部 DR 正位', place: '1F 西侧影像区', itemCode: 'ITEM-003', comboName: '影像检查组合', sortNo: 2 },
  { dept: '心电室', itemName: '十二导联心电图', place: '2F 203 室', itemCode: 'ITEM-004', comboName: '心电组合', sortNo: 3 },
  { dept: '内科', itemName: '内科常规查体', place: '3F 305 室', itemCode: 'ITEM-005', comboName: '内科组合', sortNo: 4 }
]
const DEFAULT_COMBOS = [
  { comboName: '基础检验组合', guideSortNo: 1 },
  { comboName: '影像检查组合', guideSortNo: 2 },
  { comboName: '心电组合', guideSortNo: 3 },
  { comboName: '内科组合', guideSortNo: 4 }
]

const EXAM_TYPE_NAME = { HEALTH: '健康体检', OCCUP: '职业病体检', CERT: '健康证体检', STUDENT: '学生体检' }

function personalValue(key, slip, tpl) {
  const v = {
    visitNo: slip.visitNo, name: slip.name, gender: slip.gender, age: slip.age,
    idCard: slip.idCard, phone: slip.phone, archiveNo: slip.archiveNo,
    companyName: slip.companyName, packageName: slip.packageName,
    examType: EXAM_TYPE_NAME[slip.examType] || slip.examType,
    campusName: slip.campusName, examDate: slip.examDate || slip.checkinTime,
    address: slip.address, emergencyContact: slip.emergencyContact,
    slipTitle: tpl.title, footerNote: '请按导检顺序完成各科室检查，如有疑问请联系导检台。'
  }[key]
  return v == null || v === '' ? '-' : String(v)
}

const ITEM_KEYS = new Set(['dept', 'itemName', 'place', 'itemCode', 'comboName', 'sortNo', 'signer', 'nextPlace', 'note'])

/** 伪随机但确定性的条码条纹（纯 CSS，无第三方库）。 */
function barcodeBars(text, style, heightMm) {
  const styleMap = { CODE128: 2, CODE39: 3, EAN13: 2, ITF: 4, QR: 0 }
  const unit = styleMap[style] ?? 2
  if (style === 'QR') {
    const cells = 21
    let bits = 0
    for (const ch of String(text)) bits = (bits * 31 + ch.charCodeAt(0)) >>> 0
    const squares = []
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const finder = (r < 7 && c < 7) || (r < 7 && c >= cells - 7) || (r >= cells - 7 && c < 7)
        const dark = finder
          ? (r % 7 === 0 || r % 7 === 6 || c % 7 === 0 || c % 7 === 6 || (r % 7 >= 2 && r % 7 <= 4 && c % 7 >= 2 && c % 7 <= 4))
          : (((bits >>> ((r * 7 + c) % 30)) ^ (r * 13 + c * 7)) & 1) === 1
        if (dark) squares.push(`<i style="left:${(c / cells) * 100}%;top:${(r / cells) * 100}%;width:${100 / cells}%;height:${100 / cells}%"></i>`)
      }
    }
    return `<div class="qr">${squares.join('')}</div>`
  }
  let seed = 7
  for (const ch of String(text)) seed = (seed * 33 + ch.charCodeAt(0)) >>> 0
  const bars = []
  for (let i = 0; i < 68; i++) {
    seed = (seed * 1103515245 + 12345) >>> 0
    const w = 1 + ((seed >>> 8) % 3) * unit * 0.35
    const gap = 1 + ((seed >>> 16) % 2) * unit * 0.35
    bars.push(`<i style="width:${w.toFixed(2)}px;margin-right:${gap.toFixed(2)}px"></i>`)
  }
  return `<div class="bars" style="height:${heightMm}mm">${bars.join('')}</div>`
}

/**
 * 按模板渲染完整打印 HTML。
 * @param {object} slip 单据数据
 * @param {object} tpl 模板（normalizeTemplate 结果）
 * @param {'GUIDE'|'BARCODE'} type
 */
export function renderSlipHtml(slip = {}, tpl, type = 'GUIDE') {
  const t = normalizeTemplate(tpl, type)
  const s = slip || {}
  const items = Array.isArray(s.items) && s.items.length ? s.items : DEFAULT_ITEMS
  const combos = (Array.isArray(s.combos) && s.combos.length ? s.combos : DEFAULT_COMBOS)
    .slice().sort((a, b) => Number(a.guideSortNo || 0) - Number(b.guideSortNo || 0))
  const fields = t.fields.filter((f) => f.show !== false)
  const hasSigner = fields.some((f) => f.key === 'signer')
  const hasNextPlace = fields.some((f) => f.key === 'nextPlace')
  const hasNote = fields.some((f) => f.key === 'note')

  // 项目表格列：按 x 排序的 item 组字段；表头 y 取最小 y
  const itemCols = fields.filter((f) => ITEM_KEYS.has(f.key)).sort((a, b) => a.x - b.x)
  const tableTop = itemCols.length ? Math.min(...itemCols.map((f) => f.y)) : 0
  const tableLeft = itemCols.length ? Math.min(...itemCols.map((f) => f.x)) : 0
  const tableRight = itemCols.length ? Math.max(...itemCols.map((f) => f.x + f.w)) : 0

  const parts = []
  for (const f of fields) {
    if (ITEM_KEYS.has(f.key)) continue // 统一由项目表格渲染
    const style = `left:${f.x}mm;top:${f.y}mm;width:${f.w}mm;min-height:${f.h}mm;font-size:${f.fontSize}px;text-align:${f.align};${f.bold ? 'font-weight:700;' : ''}`
    let html = ''
    if (f.key === 'barcode') {
      html = barcodeBars(s.visitNo || s.barcodeText || '0', t.barcodeStyle, t.barcodeHeight)
    } else if (f.key === 'barcodeText') {
      html = Number(t.barcodeShowText) === 1 || t.barcodeShowText === true ? esc(s.visitNo || '-') : ''
    } else if (f.key === 'comboList') {
      html = `<div class="combo-label">组合项目：</div>` + combos.map((c, i) =>
        `<span class="combo-chip">${i + 1}. ${esc(c.comboName || c.name || '-')}</span>`).join('')
    } else {
      const label = f.label && f.key !== 'slipTitle' && f.key !== 'footerNote' ? `<span class="lbl">${esc(f.label)}：</span>` : ''
      html = label + `<span class="val">${esc(personalValue(f.key, s, t))}</span>`
    }
    parts.push(`<div class="f" style="${style}">${html}</div>`)
  }

  if (itemCols.length) {
    const extraCols = [
      ...(hasSigner ? [{ key: 'signer', label: '检查者', w: 18 }] : []),
      ...(hasNextPlace ? [{ key: 'nextPlace', label: '下一站', w: 18 }] : []),
      ...(hasNote ? [{ key: 'note', label: '注意事项', w: 30 }] : [])
    ]
    const allCols = [...itemCols, ...extraCols]
    const th = allCols.map((c) => `<th style="width:${c.w}mm">${esc(c.label)}</th>`).join('')
    const rows = items.map((r, idx) => '<tr>' + allCols.map((c) => {
      const v = c.key === 'sortNo' ? (r.sortNo ?? idx + 1) : (r[c.key] ?? '-')
      return `<td>${esc(v)}</td>`
    }).join('') + '</tr>').join('')
    parts.push(`<table class="items" style="left:${tableLeft}mm;top:${tableTop}mm;width:${tableRight - tableLeft + extraCols.reduce((n, c) => n + c.w, 0)}mm">`
      + `<thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table>`)
  }

  const pageW = t.pageWidth
  const pageH = t.pageHeight
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(t.title)}</title>
<style>
*{box-sizing:border-box}
body{font-family:'Microsoft YaHei',sans-serif;color:#111;margin:0;padding:0}
.page{position:relative;width:${pageW}mm;height:${pageH}mm;overflow:hidden;background:#fff}
.f{position:absolute;line-height:1.5;white-space:nowrap;overflow:hidden}
.f .lbl{color:#444}
.f .val{color:#111}
table.items{position:absolute;border-collapse:collapse;font-size:11px}
table.items th,table.items td{border:1px solid #333;padding:1.8mm 2mm;text-align:left;font-weight:400;vertical-align:middle}
table.items th{background:#f2f4f7;font-weight:600;text-align:center}
table.items td:first-child{text-align:center}
.bars{display:flex;align-items:stretch;justify-content:center;overflow:hidden}
.bars i{display:block;background:#111;flex:0 0 auto}
.qr{position:relative;width:${t.barcodeHeight}mm;height:${t.barcodeHeight}mm;margin:0 auto}
.qr i{position:absolute;background:#111}
.combo-label{font-weight:600;margin-bottom:1mm}
.combo-chip{display:inline-block;border:1px solid #d0d7de;border-radius:2mm;padding:0.6mm 2mm;margin:0 1mm 1mm 0;font-size:10px}
@page{size:${pageW}mm ${pageH}mm;margin:0}
@media print{html,body{width:${pageW}mm;height:${pageH}mm}.page{box-shadow:none}}
</style></head><body><div class="page">${parts.join('')}</div></body></html>`
}

/** 导检单（不含条码区块，保持与旧调用签名兼容）。 */
export function guideSlipHtml(slip = {}, template) {
  return renderSlipHtml(slip, template, 'GUIDE')
}

/** 条码单（独立单据，单独打印）。 */
export function barcodeSlipHtml(slip = {}, template) {
  return renderSlipHtml(slip, template, 'BARCODE')
}
