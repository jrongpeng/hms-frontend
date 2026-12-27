/**
 * V3 导检单 / 条码单打印入口统一封装。
 *
 * 所有打印统一走后端 PDF 模板服务（iText），前端不再拼装 HTML 套打模板；
 * 组合项目按「导检单排序」组织为 combos 传给模板填充接口。
 */
import { v2Api, v2Try, logAction } from '@/utils/v2'
import { defaultTemplate, normalizeTemplate } from '@/utils/slipTemplate'
import { renderPdf, printPdfBlob } from '@/utils/pdfTemplate'

const KEY = (type) => `hms_v3_slip_template_${type}`

export async function loadSlipTemplate(type = 'GUIDE') {
  const remote = await v2Try(v2Api.slipTemplate(type), null)
  if (remote) return normalizeTemplate(remote, type)
  try {
    const local = JSON.parse(localStorage.getItem(KEY(type)) || 'null')
    if (local) return normalizeTemplate(local, type)
  } catch (e) { /* ignore */ }
  return defaultTemplate(type)
}

/** 组合项目清单：按导检单排序（guideSortNo）升序。 */
export async function loadCombos() {
  const rows = await v2Try(v2Api.comboSortList(), [])
  if (Array.isArray(rows) && rows.length) {
    return rows.slice()
      .sort((a, b) => Number(a.guideSortNo || 0) - Number(b.guideSortNo || 0))
      .map((r, i) => ({ comboName: r.comboName, guideSortNo: Number(r.guideSortNo || 0) || i + 1 }))
  }
  return [
    { comboName: '基础检验组合', guideSortNo: 1 },
    { comboName: '影像检查组合', guideSortNo: 2 },
    { comboName: '心电组合', guideSortNo: 3 },
    { comboName: '内科组合', guideSortNo: 4 }
  ]
}

/**
 * 补齐打印数据：组合项目 + 项目明细。
 * 优先按体检号取本次登记的项目（含科室 / 位置，供分区、行程、双栏版式分组），
 * 取不到时回落组合项目排序表；条码单无独立明细时复用同一份清单。
 */
export async function buildSlipData(row = {}, type = 'GUIDE') {
  const visitCombos = await v2Try(v2Api.inspectCombos(row.visitNo), [])
  const base = Array.isArray(visitCombos) && visitCombos.length ? visitCombos : await loadCombos()
  const combos = base.map((c, i) => ({
    comboName: c.comboName || c.name || '',
    guideSortNo: Number(c.guideSortNo || 0) || i + 1,
    deptName: c.deptName || c.dept || '',
    place: c.place || c.deptName || c.dept || ''
  }))
  const items = Array.isArray(row.items) && row.items.length
    ? row.items
    : combos.map((c, i) => ({ sortNo: i + 1, itemName: c.comboName, dept: c.deptName, place: c.place }))
  return { ...row, combos, items }
}

async function doPrint(row, type, pageCode, buttonCode) {
  if (!row?.visitNo) return { ok: false, message: '未获取到体检记录，请刷新后重试' }
  const data = await buildSlipData(row, type)
  const label = type === 'BARCODE' ? '条码单' : '导检单'
  try {
    const blob = await renderPdf(type, {
      person: data,
      combos: data.combos,
      items: data.items
    }, { fileName: `${label}-${row.visitNo}` })
    await printPdfBlob(blob, `${label}-${row.visitNo}`)
    logAction(pageCode, buttonCode, `PDF 模板打印${label}：${row.visitNo}`)
    return { ok: true, message: `${label} ${row.visitNo} 已按 PDF 模板发送至打印机` }
  } catch (e) {
    return { ok: false, message: e.message || `${label}打印失败` }
  }
}

export function printGuideSlip(row, pageCode = 'register-list', buttonCode = 'register.print.guide') {
  return doPrint(row, 'GUIDE', pageCode, buttonCode)
}
export function printBarcodeSlip(row, pageCode = 'register-list', buttonCode = 'register.print.barcode') {
  return doPrint(row, 'BARCODE', pageCode, buttonCode)
}
