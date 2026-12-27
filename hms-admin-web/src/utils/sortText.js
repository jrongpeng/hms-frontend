/**
 * 全站统一的「科室 → 组合项目」排序
 *
 * 口径（2026-12-27 用户确认）：
 *   1) 科室排序号 pe_exam_dept.sort_no 升序（行上带 deptSortNo，或登录后拉取的科室表缓存里查得到）
 *   2) 科室名称升序（排序号相同 / 缺排序号时；字母、数字开头排汉字前，汉字按拼音）
 *   3) 组合项目排序号 pe_combo.sort_no 升序（行上带 sortNo 时生效）
 *   4) 组合项目名称升序（拼音）
 *   5) 组合项目编码升序（兜底，保证稳定）
 * 缺排序号的旧接口/前端自造列表自动退回「名称拼音」比较，不影响使用。
 */
import { ref } from 'vue'

const ASCII_HEAD = /^[A-Za-z0-9]/

/** 单个文本升序：ASCII 开头优先，其余按拼音 */
export function cmpText(a, b) {
  const x = String(a ?? '')
  const y = String(b ?? '')
  const ax = ASCII_HEAD.test(x)
  const ay = ASCII_HEAD.test(y)
  if (ax !== ay) return ax ? -1 : 1
  return x.localeCompare(y, 'zh-Hans-CN')
}

const numOr = (v, dft) => {
  if (v === null || v === undefined || v === '') return dft
  const n = Number(v)
  return Number.isFinite(n) ? n : dft
}

/** 不同接口里科室字段名各不相同，统一取值 */
export function deptOf(o) {
  return o?.deptName ?? o?.dept ?? o?.execDeptName ?? o?.dept_name ?? o?.exec_dept_name
    ?? o?.refDeptName ?? o?.itemDept ?? o?.item_dept ?? ''
}
/** 不同接口里组合项目名称字段名各不相同，统一取值 */
export function nameOf(o) {
  return o?.comboName ?? o?.name ?? o?.combo_name ?? o?.refName ?? o?.nameSnapshot
    ?? o?.itemName ?? o?.item_name ?? ''
}
/** 不同接口里组合项目编码字段名各不相同，统一取值 */
export function codeOf(o) {
  return o?.comboCode ?? o?.code ?? o?.combo_code ?? o?.refCode ?? o?.sourceId ?? ''
}

/* ===== 科室排序号缓存（科室名称 → pe_exam_dept.sort_no） ===== */
const deptSortMap = new Map()
export const deptSortRev = ref(0)

/** 写入科室排序号缓存（records 取 deptName/dept_name 与 sortNo/sort_no） */
export function setDeptSortRows(records) {
  if (!Array.isArray(records) || !records.length) return
  deptSortMap.clear()
  records.forEach((r) => {
    const name = String(r?.deptName ?? r?.dept_name ?? '').trim()
    if (!name) return
    const sn = numOr(r?.sortNo ?? r?.sort_no ?? r?.sortOrder, 9999)
    deptSortMap.set(name, sn)
  })
  deptSortRev.value++
}

/** 科室排序号（行上没带就用科室表缓存，仍取不到按 9999 排最后） */
export function deptSortOf(o) {
  void deptSortRev.value // 让依赖它的 computed 在缓存到达后重新排序
  const direct = numOr(o?.deptSortNo ?? o?.deptSort ?? o?.dept_sort_no, NaN)
  if (Number.isFinite(direct)) return direct
  const name = String(deptOf(o) ?? '')
  return deptSortMap.has(name) ? deptSortMap.get(name) : 9999
}

/** 组合项目排序号（没带就按 9999，排最后） */
export function sortNoOf(o) {
  return numOr(o?.sortNo ?? o?.sort_no ?? o?.orderNo ?? o?.order_no ?? o?.px, 9999)
}

/** 组合项目排序：科室排序号 → 科室名称 → 组合项目排序号 → 组合项目名称 → 编码 */
export function cmpCombo(a, b) {
  const ds = deptSortOf(a) - deptSortOf(b)
  if (ds !== 0) return ds
  const d = cmpText(deptOf(a), deptOf(b))
  if (d !== 0) return d
  const ss = sortNoOf(a) - sortNoOf(b)
  if (ss !== 0) return ss
  const n = cmpText(nameOf(a), nameOf(b))
  if (n !== 0) return n
  return String(codeOf(a) ?? '').localeCompare(String(codeOf(b) ?? ''))
}

/** 直接返回排好序的新数组（科室 → 组合项目） */
export function sortCombos(list) {
  return (Array.isArray(list) ? list.slice() : []).sort(cmpCombo)
}

/** 科室（或任意文本）列表升序 */
export function sortTexts(list) {
  return (Array.isArray(list) ? list.slice() : []).sort(cmpText)
}

/**
 * 从组合项目/体检项目行里抽出去重后的科室名列表，按科室排序号 → 科室名称排列。
 * 行对象带 deptSortNo 或科室表缓存里有该科室时，按排序号排（一般检查1、内科2、外科3 …）。
 */
export function deptOptions(rows) {
  const map = new Map()
  ;(Array.isArray(rows) ? rows : []).forEach((r) => {
    const name = String(deptOf(r) ?? '')
    if (!name) return
    const sn = deptSortOf(r)
    const old = map.get(name)
    if (old === undefined || sn < old) map.set(name, sn)
  })
  return [...map.entries()]
    .map(([name, sortNo]) => ({ name, sortNo }))
    .sort((a, b) => (a.sortNo - b.sortNo) || cmpText(a.name, b.name))
    .map((x) => x.name)
}

/** 对一批科室名排序（优先用 rows 里的排序号，其次用科室表缓存，最后按名称） */
export function sortDeptNames(names, rows = []) {
  const map = new Map()
  ;(Array.isArray(rows) ? rows : []).forEach((r) => {
    const n = String(deptOf(r) ?? '')
    if (!n) return
    const sn = deptSortOf(r)
    const old = map.get(n)
    if (old === undefined || sn < old) map.set(n, sn)
  })
  const uniq = [...new Set((Array.isArray(names) ? names : []).filter(Boolean))]
  return uniq.sort((a, b) => {
    const sa = map.has(a) ? map.get(a) : (deptSortMap.has(a) ? deptSortMap.get(a) : 9999)
    const sb = map.has(b) ? map.get(b) : (deptSortMap.has(b) ? deptSortMap.get(b) : 9999)
    return (sa - sb) || cmpText(a, b)
  })
}

export default {
  cmpText, cmpCombo, sortCombos, sortTexts, deptOptions, sortDeptNames,
  deptOf, nameOf, codeOf, deptSortOf, sortNoOf, setDeptSortRows, deptSortRev
}
