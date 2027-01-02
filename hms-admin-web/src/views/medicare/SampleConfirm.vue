<template>
  <div class="page">
<div class="page-card">
      <div class="card-title">
        样本列表
        <el-tag size="small">共 {{ total }} 条</el-tag>
      </div>
      <el-form :inline="true" :model="query" class="filter-form">
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" clearable placeholder="样本号/条码/体检号/姓名" style="width:240px" @keyup.enter="reload" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.collectStatus" clearable style="width:150px">
            <el-option label="已采集" :value="1" />
            <el-option label="已确认" :value="2" />
            <el-option label="已送检" :value="3" />
            <el-option label="已上机" :value="4" />
            <el-option label="已回传" :value="5" />
            <el-option label="已作废" :value="9" />
          </el-select>
        </el-form-item>
        <el-form-item label="样本类型">
          <el-select v-model="query.sampleType" clearable style="width:130px">
            <el-option label="血" :value="1" />
            <el-option label="尿" :value="2" />
            <el-option label="便" :value="3" />
            <el-option label="其他" :value="4" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="reload">查询</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
          <el-button :icon="Refresh" @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
<div class="action-bar">
        <el-button type="primary" :icon="Check" :loading="acting" :disabled="!selected.length" @click="act('confirm')">批量确认</el-button>
        <el-button type="warning" :icon="Promotion" :loading="acting" :disabled="!selected.length" @click="act('send')">批量送检</el-button>
        <el-button type="danger" :icon="Delete" :disabled="!selected.length" @click="openCancel">作废</el-button>
        <el-button :icon="Aim" @click="$router.push('/sample/scan')">去扫码台上机/回传</el-button>
        <el-tag v-if="selected.length" type="primary">已选 {{ selected.length }} 个样本</el-tag>
      </div>
<el-table class="exp-main" :data="rows" border size="small" v-loading="loading" row-key="sampleId"
        @selection-change="(v) => selected = v">
        <el-table-column type="selection" width="46" />
        <el-table-column prop="sampleNo" label="样本号" width="150" />
        <el-table-column prop="barcode" label="条码" min-width="160" show-overflow-tooltip />
        <el-table-column prop="examNo" label="体检号" width="160" />
        <el-table-column label="姓名" width="90">
          <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        </el-table-column>
        <el-table-column prop="sexName" label="性别" width="60" />
        <el-table-column prop="sampleTypeName" label="类型" width="70" />
        <el-table-column prop="containerName" label="容器" width="90" />
        <el-table-column prop="collectStatusName" label="状态" width="100">
          <template #default="s"><el-tag size="small" :type="tagType(s.row.collectStatus)">{{ s.row.collectStatusName }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="collectBy" label="采集人" width="100" />
        <el-table-column prop="collectTime" label="采集时间" width="170" />
        <el-table-column prop="confirmBy" label="确认人" width="100" />
        <el-table-column label="操作" width="100">
          <template #default="s"><el-button link type="primary" @click="openItems(s.row)">明细</el-button></template>
        </el-table-column>
      </el-table>
      <el-pagination class="pager" background layout="total,prev,pager,next" :total="total"
        v-model:current-page="query.current" v-model:page-size="query.size"
        @current-change="reload" @size-change="reload" />
    </div>
<el-dialog v-model="cancelVisible" title="样本作废" width="440px">
      <el-form label-width="90px">
        <el-form-item label="作废原因" required><el-input v-model="cancelReason" type="textarea" :rows="3" placeholder="如：溶血、样本量不足" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="cancelVisible = false">取消</el-button>
        <el-button type="danger" :loading="acting" @click="submitCancel">确认作废</el-button>
      </template>
    </el-dialog>
<el-drawer v-model="itemsVisible" title="样本关联项目" size="560px">
      <el-descriptions :column="2" border size="small" class="mb12">
        <el-descriptions-item label="样本号">{{ current.sampleNo }}</el-descriptions-item>
        <el-descriptions-item label="体检号">{{ current.examNo }}</el-descriptions-item>
        <el-descriptions-item label="姓名"><span :style="{ color: colorOfRow(current), fontWeight: 600 }">{{ current.personName }}</span></el-descriptions-item>
        <el-descriptions-item label="状态">{{ current.collectStatusName }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="items" border size="small">
        <el-table-column prop="examinationItemCode" label="项目编码" width="120" />
        <el-table-column prop="examinationItemName" label="项目名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="hospitalDepartmentName" label="科室" width="120" />
        <el-table-column prop="resultStatus" label="结果状态" width="100">
          <template #default="s">{{ s.row.resultStatus ? '已出结果' : '未出结果' }}</template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!items.length" description="暂无关联项目" :image-size="60" />
    </el-drawer>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '集采样本确认_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Search, Refresh, Check, Promotion, Delete, Aim, Download } from '@element-plus/icons-vue'
import { medApi, medTry, logAction, statusTagType } from '@/utils/medicare'
import { colorOfRow } from '@/utils/personStatus'

const query = reactive({ current: 1, size: 20, keyword: '', collectStatus: null, sampleType: null })
const rows = ref([])
const total = ref(0)
const selected = ref([])
const loading = ref(false)
const acting = ref(false)
const cancelVisible = ref(false)
const cancelReason = ref('')
const itemsVisible = ref(false)
const current = ref({})
const items = ref([])

async function reload() {
  loading.value = true
  try {
    const data = await medTry(medApi.samplePage({ ...query }), { records: [], total: 0 })
    rows.value = data.records || []
    total.value = Number(data.total || 0)
    selected.value = []
  } finally { loading.value = false }
}
function reset() {
  Object.assign(query, { current: 1, keyword: '', collectStatus: null, sampleType: null })
  reload()
}
function tagType(status) {
  const n = Number(status)
  if (n === 9) return 'danger'
  if (n >= 2 && n < 9) return 'success'
  return 'warning'
}
async function act(action) {
  if (!selected.value.length) return
  const ids = selected.value.map((r) => r.sampleId)
  acting.value = true
  try {
    const res = await medApi.sampleConfirm({ sampleIds: ids, action })
    const name = action === 'confirm' ? '确认' : '送检'
    ElMessage.success(`${name}成功 ${res.success || 0} 个样本`)
    logAction('medicare-sample', `sample.${action}`, `${name} ${ids.length} 个样本`)
    reload()
  } catch (e) { ElMessage.error(e.message || '操作失败') } finally { acting.value = false }
}
function openCancel() { cancelReason.value = ''; cancelVisible.value = true }
async function submitCancel() {
  if (!cancelReason.value.trim()) return ElMessage.warning('作废原因必填')
  acting.value = true
  try {
    const res = await medApi.sampleConfirm({ sampleIds: selected.value.map((r) => r.sampleId), action: 'cancel', reason: cancelReason.value })
    ElMessage.success(`作废 ${res.success || 0} 个样本`)
    cancelVisible.value = false
    logAction('medicare-sample', 'sample.cancel', `作废 ${selected.value.length} 个样本`)
    reload()
  } catch (e) { ElMessage.error(e.message || '作废失败') } finally { acting.value = false }
}
async function openItems(row) {
  current.value = row
  items.value = await medTry(medApi.sampleItems(row.sampleId), [])
  itemsVisible.value = true
}
onMounted(reload)
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.filter-form { padding:8px 0; }
.action-bar { display:flex; align-items:center; gap:10px; padding:10px 0 14px; border-top:1px solid #eef2f7; }
.pager { margin-top:12px; justify-content:flex-end; }
</style>
