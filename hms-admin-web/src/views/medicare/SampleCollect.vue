<template>
  <div class="page">
<div class="page-card">
      <div class="card-title">
        待采集项目
        <el-tag size="small">共 {{ rows.length }} 项</el-tag>
      </div>
      <el-form :inline="true" :model="query" class="filter-form">
        <el-form-item label="体检号/姓名">
          <el-input v-model="query.keyword" clearable placeholder="请输入体检号或姓名" style="width:210px" @keyup.enter="reload" />
        </el-form-item>
        <el-form-item label="执行科室">
          <el-input v-model="query.deptName" clearable placeholder="如：检验科" style="width:160px" />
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
<div class="collect-bar">
        <span class="bar-label">采集信息</span>
        <el-input v-model="collectBy" clearable placeholder="采集人（默认当前账号）" style="width:200px" />
        <el-date-picker v-model="collectTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="采集时间（默认当前）" style="width:230px" />
        <el-button type="primary" :icon="Check" :loading="collecting" :disabled="!selected.length" @click="collect">确认采集</el-button>
        <el-tag v-if="selected.length" type="primary">已选 {{ selected.length }} 项</el-tag>
        <span class="text-muted">同类型同容器将合管生成样本</span>
      </div>
<el-table class="exp-main" :data="rows" border size="small" v-loading="loading" row-key="rowKey"
        @selection-change="(v) => selected = v">
        <el-table-column type="selection" width="46" />
        <el-table-column prop="examNo" label="体检号" width="160" />
        <el-table-column label="姓名" width="90">
          <template #default="{ row }"><span :style="{ color: colorOfRow(row), fontWeight: 600 }">{{ row.personName }}</span></template>
        </el-table-column>
        <el-table-column prop="sexName" label="性别" width="60" />
        <el-table-column prop="age" label="年龄" width="60" />
        <el-table-column prop="orgName" label="单位" min-width="150" show-overflow-tooltip />
        <el-table-column prop="hospitalDepartmentName" label="执行科室" width="120" />
        <el-table-column prop="examinationItemName" label="体检项目" min-width="180" show-overflow-tooltip />
        <el-table-column prop="sampleTypeName" label="样本类型" width="90">
          <template #default="s"><el-tag size="small" effect="plain">{{ s.row.sampleTypeName }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="containerName" label="容器" width="90" />
      </el-table>
      <el-empty v-if="!rows.length && !loading" description="暂无待采集项目" :image-size="60" />
    </div>
<div class="page-card" v-if="lastResult.success">
      <div class="card-title">本次采集结果</div>
      <el-alert type="success" :closable="false" :title="`成功生成 ${lastResult.success} 个样本`"
        :description="`样本ID：${(lastResult.sampleIds || []).join('、')}`" />
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '集采样本登记_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Search, Refresh, Check, Download } from '@element-plus/icons-vue'
import { medApi, medTry, logAction } from '@/utils/medicare'
import { colorOfRow } from '@/utils/personStatus'

const query = reactive({ keyword: '', deptName: '', sampleType: null })
const rows = ref([])
const selected = ref([])
const loading = ref(false)
const collecting = ref(false)
const collectBy = ref('')
const collectTime = ref('')
const lastResult = reactive({ success: 0, sampleIds: [] })

async function reload() {
  loading.value = true
  try {
    const list = await medTry(medApi.samplePending({ ...query }), [])
    rows.value = (Array.isArray(list) ? list : []).map((r, idx) => ({ ...r, rowKey: `${r.examNo}-${r.examinationItemCode}-${idx}` }))
    selected.value = []
  } finally { loading.value = false }
}
function reset() {
  query.keyword = ''
  query.deptName = ''
  query.sampleType = null
  reload()
}
async function collect() {
  if (!selected.value.length) return ElMessage.warning('请先勾选待采集项目')
  collecting.value = true
  try {
    const res = await medApi.sampleCollect({
      items: selected.value,
      collectBy: collectBy.value || undefined,
      collectTime: collectTime.value || undefined
    })
    Object.assign(lastResult, { success: res.success || 0, sampleIds: res.sampleIds || [] })
    ElMessage.success(`采集成功，生成 ${lastResult.success} 个样本`)
    logAction('medicare-sample', 'sample.collect', `采集 ${selected.value.length} 项，生成 ${lastResult.success} 个样本`)
    reload()
  } catch (e) { ElMessage.error(e.message || '采集失败') } finally { collecting.value = false }
}
onMounted(reload)
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.filter-form { padding:8px 0; }
.collect-bar { display:flex; align-items:center; gap:10px; padding:10px 0 14px; border-top:1px solid #eef2f7; flex-wrap:wrap; }
.bar-label { font-weight:600; }
</style>
