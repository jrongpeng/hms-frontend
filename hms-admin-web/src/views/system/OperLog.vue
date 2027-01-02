<template>
  <div class="page">
<ProTable ref="tableRef" :columns="columns" :fetch="fetchRows" page-code="oper-log" />
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import ProTable from '@/components/ProTable.vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'

const PAGE = 'oper-log'
const tableRef = ref()
const columns = [
  { prop: 'createdAt', label: '时间', width: 170 },
  { prop: 'userName', label: '操作人', width: 120 },
  { prop: 'jobNo', label: '工号', width: 90 },
  { prop: 'pageCode', label: '界面标识', minWidth: 150, search: true },
  { prop: 'buttonCode', label: '按钮标识', minWidth: 170, search: true },
  { prop: 'action', label: '操作描述', minWidth: 240 },
  { prop: 'ip', label: 'IP', width: 130 },
  { prop: 'resultCode', label: '结果', width: 80 }
]
async function fetchRows(params = {}) {
  const pn = Number(params.pageNum) || 1
  const ps = Number(params.pageSize) || 10
  // S2-P1-1：改服务端分页，sys_oper_log 只增不减，不再一次拉 500 条再前端切片
  const res = await v2Try(v2Api.operLogPage({
    pageCode: params.pageCode || '',
    buttonCode: params.buttonCode || '',
    keyword: params.keyword || '',
    current: pn,
    size: ps
  }), null)
  if (res && Array.isArray(res.records)) {
    return { list: res.records, total: Number(res.total) || 0 }
  }
  // 后端不可用时就地回退：仍按全量拉取 + 前端切片
  const remote = await v2Try(v2Api.operLogList(params), [])
  let rows = Array.isArray(remote) ? remote : []
  const ignore = new Set(['pageNum', 'pageSize', 'orderBy', 'orderType', '_t', 'current', 'size'])
  rows = rows.filter((r) => Object.keys(params).every((k) => {
    if (ignore.has(k)) return true
    const v = params[k]
    if (v === '' || v == null || typeof v === 'object') return true
    return String(r[k] ?? '').includes(String(v))
  }))
  return { list: rows.slice((pn - 1) * ps, pn * ps), total: rows.length }
}
function resetQuery() {
  tableRef.value?.clearAllFilters()
  tableRef.value?.load()
}
onMounted(() => logAction(PAGE, 'page.open', '打开操作日志检索页'))
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
</style>
