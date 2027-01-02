<template>
  <div class="bk-page">
    <div class="bk-kpi">
      <div class="k"><b>{{ kpi.dbName }}</b><span>数据库 · {{ kpi.dbSizeMb }} MB · {{ kpi.tableCount }} 张表</span></div>
      <div class="k"><b class="num">{{ kpi.backupCount }}</b><span>可用备份份数</span></div>
      <div class="k"><b class="num">{{ kpi.lastBackupAt || '—' }}</b><span>最近备份时间</span></div>
      <div class="k"><b class="num">{{ sizeText(kpi.lastBackupSize) }}</b><span>最近备份大小 · 耗时 {{ kpi.lastBackupCost }} ms</span></div>
      <div class="k"><b :class="kpi.failCount ? 'bad' : ''">{{ kpi.failCount }}</b><span>失败/已清理记录</span></div>
      <div class="k"><b>{{ kpi.archiveBatchCount }}</b><span>归档批次</span></div>
      <div class="k"><b class="ok">{{ kpi.archivedRows }}</b><span>已归档行数</span></div>
      <div class="k k-wide">
        <b class="k-ch">保留 {{ kpi.keepDays }} 天 · 磁盘剩余 {{ kpi.diskFreeMb }} MB</b>
        <span>目录 {{ kpi.backupDir }}</span>
      </div>
    </div>

    <el-tabs v-model="tab" class="bk-tabs">
      <!-- ============ 数据库备份 ============ -->
      <el-tab-pane label="数据库备份" name="backup">
        <div class="bk-bar">
          <el-button type="primary" class="bk-primary" :loading="running" @click="doBackup">立即备份</el-button>
          <el-button @click="doPurge">清理过期备份</el-button>
          <el-button @click="reloadBackup">刷新</el-button>
          <span class="bk-hint">mysqldump 全库导出，一次约 {{ kpi.dbSizeMb }} MB；建议每天收工后跑一次</span>
        </div>
        <ProTable ref="backupTableRef" :columns="backupColumns" :fetch="fetchBackup"
          storage-key="hms-cols-backup-record" page-code="/system/backup" hide-export>
          <template #col-fileSize="{ row }">
            <span class="bk-price">{{ row.fileSizeText }}</span>
          </template>
          <template #col-status="{ row }">
            <span class="bk-badge" :class="row.status === 1 ? 'ok' : 'bad'">{{ row.status === 1 ? '成功' : '失败/已清理' }}</span>
          </template>
          <template #col-exists="{ row }">
            <span class="bk-badge" :class="row.exists ? 'ok' : 'dead'">{{ row.exists ? '文件在' : '文件缺失' }}</span>
          </template>
          <template #col-message="{ row }">
            <span class="bk-muted" :title="row.message || ''">{{ row.message || '—' }}</span>
          </template>
          <template #col-filePath="{ row }">
            <span class="bk-path" :title="row.filePath">{{ row.filePath }}</span>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 历史数据归档 ============ -->
      <el-tab-pane label="历史数据归档" name="archive">
        <div class="bk-bar">
          <el-select v-model="arTable" style="width: 200px">
            <el-option v-for="t in archiveTables" :key="t.tableName" :label="t.tableName + '（' + t.dateColumn + '）'" :value="t.tableName" />
          </el-select>
          <el-select v-model="arYear" style="width: 150px">
            <el-option v-for="y in yearOptions" :key="y" :label="y + ' 年及以前'" :value="y" />
          </el-select>
          <el-button type="primary" class="bk-primary" :loading="archiving" @click="doArchive">导出归档 CSV</el-button>
          <span class="bk-hint">只导出不删除；导出后可按批次台账取回</span>
        </div>

        <div class="bk-tables">
          <div v-for="t in tableStat" :key="t.tableName" class="bk-tcard">
            <div class="tc-h">{{ t.tableName }} <span class="bk-muted">时间列 {{ t.dateColumn }} · 共 {{ t.rowCount }} 行</span></div>
            <div class="tc-years">
              <span v-for="y in t.years" :key="y.y" class="bk-badge">{{ y.y }} 年 {{ y.n }} 行</span>
              <span v-if="!t.years || !t.years.length" class="bk-muted">暂无时间分布</span>
            </div>
          </div>
        </div>

        <ProTable ref="archiveTableRef" :columns="archiveColumns" :fetch="fetchArchive"
          storage-key="hms-cols-archive-batch" page-code="/system/backup" hide-export>
          <template #col-rowCount="{ row }">
            <span class="bk-price">{{ row.rowCount }}</span>
          </template>
          <template #col-fileSize="{ row }">
            <span class="bk-muted">{{ row.fileSizeText }}</span>
          </template>
          <template #col-status="{ row }">
            <span class="bk-badge" :class="row.status === 1 ? 'ok' : 'bad'">{{ row.status === 1 ? '成功' : '失败' }}</span>
          </template>
          <template #col-filePath="{ row }">
            <span class="bk-path" :title="row.filePath">{{ row.filePath }}</span>
          </template>
        </ProTable>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { onMounted, ref, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'

const D = '/admin/v2/backup'
const tab = ref('backup')
const kpi = ref({})
const running = ref(false)
const archiving = ref(false)
const backupTableRef = ref(null)
const archiveTableRef = ref(null)

const archiveTables = computed(() => (kpi.value.archiveTables && kpi.value.archiveTables.tables) || [])
const tableStat = ref([])
const arTable = ref('pe_person')
const arYear = ref(new Date().getFullYear() - 2)
const yearOptions = computed(() => {
  const y = new Date().getFullYear()
  const out = []
  for (let i = y; i >= y - 8; i--) out.push(i)
  return out
})

const backupColumns = [
  { prop: 'fileName', label: '备份文件', minWidth: 190 },
  { prop: 'fileSize', label: '大小', width: 96, align: 'right' },
  { prop: 'costMs', label: '耗时(ms)', width: 96, align: 'right' },
  { prop: 'backupType', label: '类型', width: 84 },
  { prop: 'status', label: '结果', width: 108 },
  { prop: 'exists', label: '文件', width: 92 },
  { prop: 'operator', label: '操作人', width: 92 },
  { prop: 'createTime', label: '时间', width: 138 },
  { prop: 'message', label: '说明', minWidth: 160 },
  { prop: 'filePath', label: '路径', minWidth: 200 }
]

const archiveColumns = [
  { prop: 'batchNo', label: '批次号', width: 168 },
  { prop: 'tableName', label: '表', width: 130 },
  { prop: 'dateColumn', label: '时间列', width: 110 },
  { prop: 'cutoffYear', label: '归档年度', width: 96, align: 'center' },
  { prop: 'rowCount', label: '行数', width: 92, align: 'right' },
  { prop: 'fileSize', label: '文件大小', width: 100, align: 'right' },
  { prop: 'status', label: '结果', width: 84 },
  { prop: 'createTime', label: '时间', width: 138 },
  { prop: 'message', label: '说明', minWidth: 180 },
  { prop: 'filePath', label: '文件', minWidth: 220 }
]

function sizeText(bytes) {
  const b = Number(bytes || 0)
  if (!b) return '—'
  if (b < 1024) return b + ' B'
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB'
  if (b < 1024 * 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + ' MB'
  return (b / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

async function loadKpi() {
  const d = await safeCall(request.get(D + '/summary', { silent: true }), null)
  if (d) kpi.value = d
}
async function loadTables() {
  const d = await safeCall(request.get(D + '/tables', { silent: true }), [])
  tableStat.value = Array.isArray(d) ? d : []
}
function fetchBackup(params) {
  return fetchList(D + '/list', { page: params.pageNum, size: params.pageSize })
}
function fetchArchive(params) {
  return fetchList(D + '/archive/list', { page: params.pageNum, size: params.pageSize })
}
function reloadBackup() { backupTableRef.value?.load?.(); loadKpi() }
function reloadArchive() { archiveTableRef.value?.load?.(); loadKpi() }

async function doBackup() {
  running.value = true
  try {
    const d = await safeCall(request.post(D + '/run', {}, { silent: true, timeout: 660000 }), null)
    if (d && d.ok) {
      ElMessage.success(d.message || '备份完成')
      reloadBackup()
    }
  } finally { running.value = false }
}

async function doPurge() {
  const days = kpi.value.keepDays || 30
  try {
    await ElMessageBox.confirm(
      `将删除备份目录中超过 ${days} 天的 .sql/.err 文件（归档 CSV 不受影响），删除后无法恢复。`,
      '清理过期备份')
  } catch { return }
  const d = await safeCall(request.post(D + '/purge', { days }, { silent: true }), null)
  if (!d) return
  ElMessage.success(d.message || '已清理')
  reloadBackup()
}

async function doArchive() {
  archiving.value = true
  try {
    const d = await safeCall(request.post(D + '/archive/run', {
      tableName: arTable.value, cutoffYear: arYear.value
    }, { silent: true, timeout: 660000 }), null)
    if (!d) return
    ElMessage.success(d.message || '已导出')
    reloadArchive(); loadTables()
  } finally { archiving.value = false }
}

onMounted(() => { loadKpi(); loadTables() })
</script>

<style scoped>
.bk-page { padding: 4px 2px 12px; }
.bk-kpi { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.bk-kpi .k { flex: 1 1 118px; min-width: 118px; background: #f7fafc; border: 1px solid #e6eef6; border-radius: 8px; padding: 8px 12px; }
.bk-kpi .k b { display: block; font-size: 16px; color: #0b2340; line-height: 1.25; word-break: break-all; }
.bk-kpi .k b.num { color: #0f766e; }
.bk-kpi .k b.ok { color: #0f766e; }
.bk-kpi .k b.bad { color: #dd4a3a; }
.bk-kpi .k span { font-size: 11.5px; color: #7b8a9a; }
.bk-kpi .k-wide { flex: 1.8 1 240px; background: #eef8f6; border-color: #cdeae4; }
.bk-kpi .k-ch { font-size: 14px !important; color: #0f766e !important; }
.bk-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.bk-hint { font-size: 12px; color: #7b8a9a; }
.bk-muted { color: #8b98a8; font-size: 12.5px; }
.bk-price { color: #0b2340; font-weight: 600; }
.bk-path { color: #7b8a9a; font-size: 12px; display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
.bk-badge { display: inline-block; font-size: 11.5px; padding: 1px 7px; border-radius: 5px; background: #eef2f7; color: #5b6b7d; white-space: nowrap; }
.bk-badge.ok { background: #eef8f6; color: #0f766e; }
.bk-badge.bad { background: #fdf2f0; color: #dd4a3a; }
.bk-badge.dead { background: #f1f3f6; color: #9aa7b5; }
.bk-tables { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.bk-tcard { flex: 1 1 320px; background: #f7fafc; border: 1px solid #e6eef6; border-radius: 8px; padding: 8px 12px; }
.tc-h { font-size: 13px; font-weight: 600; color: #0b2340; margin-bottom: 6px; }
.tc-h .bk-muted { font-weight: 400; margin-left: 6px; }
.tc-years { display: flex; gap: 6px; flex-wrap: wrap; }
</style>
