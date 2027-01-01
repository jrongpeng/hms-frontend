/**
 * 通用表格导出（按 DOM 取当前页数据）。
 *
 * 为什么按 DOM 而不是按页面数据结构：全站有 50 多个自己写 el-table 的页面，
 * 每页的数据变量名、金额格式化、标签文案都不一样；如果每页都映射一遍字段，
 * 既费工又容易和表格显示不一致（用户看到的和导出的不一样最容易被投诉）。
 * 这里直接读表头文字与单元格文本，保证「导出什么 = 看到什么」。
 *
 * 口径：
 * - 只导当前页（与 CatalogTable / MdPage 的「导出当前页」一致），不做后端全量导出；
 * - 跳过「选择 / 操作 / 展开」列，跳过纯按钮单元格；
 * - CSV 带 BOM，Excel 双击不乱码；
 * - 单元格里有逗号/引号/换行时按 RFC4180 加引号转义。
 */

const SKIP_HEAD = ['选择', '操作', '展开', '']

function cellText (td) {
  if (!td) return ''
  // 单元格里如果只有按钮/图标（操作列），返回空
  const hasBtn = td.querySelector('.el-button, .el-switch, .el-dropdown')
  const txt = (td.innerText || '').replace(/\s+/g, ' ').trim()
  if (hasBtn && !txt) return ''
  return txt
}

/**
 * 导出某个 el-table 当前页为 CSV。
 * @param {Object} opt
 * @param {string} opt.selector  el-table 的 CSS 选择器（或直接传元素）
 * @param {string} opt.fileName  文件名（不含扩展名也可，会自动补 .csv）
 * @param {string} [opt.title]   导出提示里用的名称
 * @param {number[]} [opt.skip]  额外要跳过的列序号（0 起）
 * @param {string[]} [opt.skipHead] 额外要跳过的列表头文字
 * @returns {{ok:boolean, rows?:number, cols?:number, msg?:string}}
 */
export function exportElTableCsv (opt) {
  let el = null
  if (typeof opt.selector === 'string') {
    // 多页签页面里同一个选择器可能命中多张表（隐藏页签的表也在 DOM 里），优先取可见的那张
    const list = Array.from(document.querySelectorAll(opt.selector))
    el = list.find((x) => x.getClientRects().length > 0) || list[0] || null
  } else {
    el = opt.selector
  }
  if (!el) return { ok: false, msg: '当前没有可导出的表格' }
  const table = el.classList && el.classList.contains('el-table') ? el : el.querySelector('.el-table')
  if (!table) return { ok: false, msg: '当前没有可导出的表格' }

  const headCells = Array.from(table.querySelectorAll('.el-table__header-wrapper thead th'))
  const skipHead = SKIP_HEAD.concat(opt.skipHead || [])
  const skipIdx = new Set(opt.skip || [])

  const heads = []
  const keep = []
  headCells.forEach((th, i) => {
    const t = (th.innerText || '').replace(/\s+/g, ' ').trim()
    const isSel = th.classList.contains('el-table-column--selection')
    if (isSel || skipHead.indexOf(t) >= 0 || skipIdx.has(i)) return
    heads.push(t)
    keep.push(i)
  })
  if (!heads.length) return { ok: false, msg: '没有可导出的列' }

  const bodyRows = Array.from(table.querySelectorAll('.el-table__body-wrapper tbody tr'))
  if (!bodyRows.length) return { ok: false, msg: '当前页没有数据' }

  const lines = [heads]
  bodyRows.forEach((tr) => {
    // 展开行（detail）跳过
    if (tr.classList.contains('el-table__row--expanded') || tr.querySelector('.el-table__expanded-cell')) return
    const tds = Array.from(tr.children)
    const line = keep.map((i) => cellText(tds[i]))
    if (line.every((v) => !v)) return
    lines.push(line)
  })
  if (lines.length <= 1) return { ok: false, msg: '当前页没有数据' }

  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  const csv = '\uFEFF' + lines.map((r) => r.map(esc).join(',')).join('\r\n')
  const name = /\.csv$/i.test(opt.fileName) ? opt.fileName : opt.fileName + '.csv'
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)

  return { ok: true, rows: lines.length - 1, cols: heads.length }
}

/** 直接给出一份二维数组的 CSV（页签多段、KPI 汇总等场景用） */
export function exportCsvBlocks (fileName, blocks) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  const lines = []
  blocks.forEach((b, i) => {
    if (i) lines.push('')
    b.forEach((row) => { lines.push(row.map(esc).join(',')) })
  })
  const csv = '\uFEFF' + lines.join('\r\n')
  const name = /\.csv$/i.test(fileName) ? fileName : fileName + '.csv'
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
  return { ok: true }
}
