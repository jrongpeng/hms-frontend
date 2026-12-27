/**
 * 科室排序号缓存预热：登录后拉一次科室主数据（28 条），把「科室名称 → 排序号」放进
 * utils/sortText 的缓存里，全站排序（科室下拉、组合项目列表）都按科室排序号走。
 * 失败静默：拿不到就退回按科室名称拼音排序。
 */
import request from '@/utils/request'
import { setDeptSortRows } from '@/utils/sortText'

let loaded = false

export async function loadDeptSort() {
  if (loaded) return
  if (!localStorage.getItem('hms_token')) return
  try {
    const d = await request.get('/admin/v2/md/dept/page', {
      params: { pageNum: 1, pageSize: 300 },
      silent: true
    })
    setDeptSortRows(d?.records || d?.list || [])
    loaded = true
  } catch (e) {
    console.warn('[deptSort] 科室排序号拉取失败，退回按名称排序：', e?.message || e)
  }
}

export default loadDeptSort
