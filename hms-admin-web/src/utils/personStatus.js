/** 人员体检状态字典：11 种状态色统一从后端字典读取，前端不写死映射。 */
import { ref } from 'vue'
import request from '@/utils/request'

export const statusDict = ref([])
export const statusColorMap = ref({})
let loading = null

export async function initStatusDict() {
  if (statusDict.value.length || loading) return statusDict.value
  loading = Promise.all([
    request.get('/admin/v2/person-status/dict', { silent: true }).catch(() => []),
    request.get('/admin/v2/person-status/colors', { silent: true }).catch(() => ({}))
  ])
    .then(([list, colors]) => {
      statusDict.value = Array.isArray(list) ? list : []
      statusColorMap.value = colors && typeof colors === 'object' ? colors : {}
      return statusDict.value
    })
    .finally(() => { loading = null })
  return loading
}

/** 状态变更后刷新映射（保存登记/总检/报告后调用；不阻塞页面）。 */
export async function refreshStatusColors() {
  try {
    const colors = await request.get('/admin/v2/person-status/colors', { silent: true })
    statusColorMap.value = colors && typeof colors === 'object' ? colors : {}
  } catch (e) { /* 静默 */ }
}

export function colorOf(code) {
  return statusDict.value.find((x) => String(x.statusCode) === String(code || '10'))?.statusColor || '#86909C'
}
export function nameOf(code) {
  return statusDict.value.find((x) => String(x.statusCode) === String(code || '10'))?.statusName || '登记'
}
function mappedStatus(row) {
  if (!row || !statusColorMap.value) return null
  const keys = [row.visitNo, row.examNo, row.peNo, row.visitCode, row.personId, row.person_id,
    row.idCard, row.idCardNo, row.idCardNumber, row.cardNo, row.idNumber]
  for (const k of keys) {
    if (k == null || k === '') continue
    const found = statusColorMap.value[String(k)]
    if (found) return found
  }
  return null
}

/** 列表行优先用后端已补齐的 statusColor；未补齐时按人员ID/体检号查全局状态映射。 */
export function colorOfRow(row) {
  if (row?.statusColor) return row.statusColor
  if (row?.personStatus || row?.statusCode) return colorOf(row.personStatus || row.statusCode)
  const st = mappedStatus(row)
  return st?.statusColor || colorOf('10')
}

/** 与 colorOfRow 对应的状态名称，供需要在姓名旁显示状态的界面使用。 */
export function statusNameOfRow(row) {
  if (row?.statusName) return row.statusName
  if (row?.personStatus) return nameOf(row.personStatus)
  return mappedStatus(row)?.statusName || nameOf('10')
}
