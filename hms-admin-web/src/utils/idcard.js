/**
 * 身份证号解析（GB 11643-1999，18 位）：校验位数、出生日期合法性，
 * 并按第 17 位奇偶推性别、按出生日期算到今天的周岁。
 * 返回 { id, valid, sex, age, birthday, err }；空号视为「无证件号」，valid=true 但 sex/age 为空。
 */
const WEIGHT = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
const CHECK = '10X98765432'

export function parseIdCard(raw) {
  const id = String(raw == null ? '' : raw).replace(/\s/g, '').toUpperCase()
  if (!id) return { id: '', valid: true, sex: '', age: '', birthday: '', err: '' }
  const bad = (err) => ({ id, valid: false, sex: '', age: '', birthday: '', err })
  if (!/^\d{17}[\dX]$/.test(id)) return bad('应为 18 位')
  const y = Number(id.slice(6, 10))
  const m = Number(id.slice(10, 12))
  const d = Number(id.slice(12, 14))
  const now = new Date()
  if (y < 1900 || y > now.getFullYear()) return bad('出生年份不对')
  const dt = new Date(y, m - 1, d)
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return bad('出生日期不存在')
  if (dt.getTime() > now.getTime()) return bad('出生日期晚于今天')
  let sum = 0
  for (let i = 0; i < 17; i++) sum += Number(id[i]) * WEIGHT[i]
  if (CHECK[sum % 11] !== id[17]) return bad('校验位不匹配')
  let age = now.getFullYear() - y
  if ((now.getMonth() + 1) * 100 + now.getDate() < m * 100 + d) age -= 1
  return {
    id,
    valid: true,
    sex: Number(id[16]) % 2 === 1 ? '男' : '女',
    age: String(Math.max(0, age)),
    birthday: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    err: ''
  }
}

export default parseIdCard
