/**
 * 全站统一的「科室 → 组合项目」文本排序
 * 规则：字母/数字开头的名称排在汉字前面（B超 在 病理科 之前），
 * 汉字之间按拼音（localeCompare zh-CN），与后端 GBK 排序口径一致。
 */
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

/** 组合项目排序：执行科室升序 → 组合项目名称升序 → 编码升序 */
export function cmpCombo(a, b) {
  const d = cmpText(deptOf(a), deptOf(b))
  if (d !== 0) return d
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

export default { cmpText, cmpCombo, sortCombos, sortTexts, deptOf, nameOf, codeOf }
