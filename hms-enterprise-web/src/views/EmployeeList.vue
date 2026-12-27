<template>
  <div class="page">
    <el-alert type="warning" :closable="false" show-icon class="tip" title="团体端仅可见本单位员工；员工在小程序关闭「允许团体查看本人报告」后，其报告在本端立即不可见；批量导出前必须完成人脸核验并抓拍留存。" />
    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions action-width="190" storage-key="hms-ent-cols-employee" @selection-change="onSelect">
      <template #toolbar>
        <ExportButton v-perm="'ent:employee:export'" ref="exportRef" label="批量导出员工" :rows="selected.length ? selected : employees" :columns="columns" file-name="团体员工清单" :operator="store.userInfo.username" :job-no="store.userInfo.jobNo" :real-name="store.userInfo.realName" />
        <el-button :icon="Document" @click="$router.push('/records')">查看体检记录</el-button>
        <span class="text-muted">已选 {{ selected.length }} 条</span>
      </template>
      <template #col-authorized="{ row }">
        <el-tag size="small" :type="row.authorized ? 'success' : 'info'">{{ row.authorized ? '允许查看' : '员工已关闭授权' }}</el-tag>
      </template>
      <template #col-phone="{ row }"><span>{{ store.hasPerm('ent:employee') ? row.phone : '无权限' }}</span></template>
      <template #col-abnormalCount="{ row }"><span :class="{ abnormal: row.abnormalCount > 0 }">{{ row.abnormalCount }}</span></template>
      <template #actions="{ row }">
        <el-button v-perm="'ent:report:view'" link type="primary" @click="$router.push(`/records/preview/${row.id}`)">查看报告</el-button>
        <el-button link @click="$router.push('/records')">体检记录</el-button>
      </template>
    </ProTable>
  </div>
</template>
<script setup>
import { ref } from 'vue'
import { Document } from '@element-plus/icons-vue'
import ProTable from '@/components/ProTable.vue'
import ExportButton from '@/components/ExportButton.vue'
import { fetchList } from '@/api'
import { employees, deptOptions, statusOptions, campusOptions } from '@/api/mock'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const tableRef = ref()
const exportRef = ref()
const selected = ref([])
const columns = [
  { prop: 'name', label: '姓名', width: 100, search: true },
  { prop: 'dept', label: '部门', width: 110, search: true, searchType: 'select', options: deptOptions },
  { prop: 'visitNo', label: '体检号', width: 175, search: true },
  { prop: 'examDate', label: '体检日期', width: 130, search: true, searchType: 'daterange' },
  { prop: 'campusName', label: '院区', width: 110, search: true, searchType: 'select', options: campusOptions },
  { prop: 'packageName', label: '套餐', minWidth: 140 },
  { prop: 'status', label: '状态', width: 110, search: true, searchType: 'select', options: statusOptions },
  { prop: 'abnormalCount', label: '异常项', width: 90, sortable: true },
  { prop: 'authorized', label: '查看授权', width: 140 },
  { prop: 'phone', label: '联系电话', width: 140 }
]
// 显式注入 companyId，越权 companyId 在 fetchList 内直接返回空集
const fetch = (params) => fetchList('/enterprise/employees', { ...params, companyId: store.companyId }, employees)
function onSelect(v) { selected.value = v }
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
</style>
