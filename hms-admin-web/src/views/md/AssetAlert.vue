<template>
  <div class="alt-page">
    <div class="kpi-row">
      <div class="kpi danger"><div class="kpi-t">待处理提醒</div><div class="kpi-v">{{ ov.alertPending || 0 }}</div></div>
      <div class="kpi danger"><div class="kpi-t">已逾期</div><div class="kpi-v">{{ ov.alertOverdue || 0 }}</div></div>
      <div class="kpi"><div class="kpi-t">已处理</div><div class="kpi-v">{{ ov.alertHandled || 0 }}</div></div>
      <div class="kpi warn"><div class="kpi-t">设备待校准 / 待维保</div>
        <div class="kpi-v">{{ (ov.deviceCalibDue || 0) + (ov.deviceMaintDue || 0) }}</div></div>
      <div class="kpi warn"><div class="kpi-t">试剂临期 / 过期</div>
        <div class="kpi-v">{{ (ov.batchExpiring || 0) + (ov.batchExpired || 0) }}</div></div>
      <div class="kpi warn"><div class="kpi-t">库存低于下限</div><div class="kpi-v">{{ ov.batchLow || 0 }}</div></div>
    </div>

    <section class="alt-card">
      <div class="list-toolbar">
        <el-button type="primary" :icon="RefreshRight" :loading="scanning" @click="scan">扫描到期提醒</el-button>
        <el-select v-model="warnDays" class="sel" placeholder="预警窗口">
          <el-option label="提前 15 天" :value="15" />
          <el-option label="提前 30 天" :value="30" />
          <el-option label="提前 45 天" :value="45" />
          <el-option label="提前 60 天" :value="60" />
        </el-select>
        <el-radio-group v-model="fStatus" size="small" @change="load">
          <el-radio-button :label="0">待处理</el-radio-button>
          <el-radio-button :label="1">已处理</el-radio-button>
          <el-radio-button :label="2">已忽略</el-radio-button>
          <el-radio-button :label="-1">全部</el-radio-button>
        </el-radio-group>
        <el-select v-model="fType" placeholder="类型" clearable class="sel" @change="load">
          <el-option label="设备待校准" value="DEVICE_CALIBRATE" />
          <el-option label="设备待维保" value="DEVICE_MAINTAIN" />
          <el-option label="试剂临期/过期" value="REAGENT_EXPIRE" />
          <el-option label="试剂库存不足" value="REAGENT_STOCK" />
        </el-select>
        <el-button :icon="Refresh" @click="load">刷新</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
        <div class="bar-right">
          <el-button :disabled="!selected.length" @click="handle(1)">标记已处理</el-button>
          <el-button :disabled="!selected.length" @click="handle(2)">忽略</el-button>
          <el-button v-if="fStatus !== 0" :disabled="!selected.length" @click="handle(0)">重新打开</el-button>
          <span class="bar-tip">共 {{ filtered.length }} 条 · 站内消息已同步到消息中心</span>
        </div>
      </div>

      <div class="list-table">
        <el-table class="exp-main" :data="pageRows" v-loading="loading" height="100%" size="small" border
          @selection-change="(v) => (selected = v)">
          <el-table-column type="selection" width="38" />
          <el-table-column label="提醒类型" width="104">
            <template #default="{ row }">
              <el-tag size="small" :type="typeTag(row.alertType)" effect="light">{{ row.alertTypeName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="对象" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">
              <b class="name">{{ row.refName }}</b>
              <span class="code">{{ row.refCode || '' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="dueDate" label="到期日" width="96">
            <template #default="{ row }">{{ row.dueDate || '—' }}</template>
          </el-table-column>
          <el-table-column label="剩余" width="96">
            <template #default="{ row }">
              <span class="due-tag" :class="levelClass(row)">{{ dueText(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="级别" width="74" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.level === 3 ? 'danger' : row.level === 2 ? 'warning' : 'info'"
                effect="plain">{{ row.levelName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="72" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 0 ? 'warning' : row.status === 1 ? 'success' : 'info'"
                effect="light">{{ row.statusName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="处理人 / 时间" width="110">
            <template #default="{ row }">
              <span class="muted">{{ row.handledBy || '—' }} {{ row.handledTime ? '· ' + fmtTime(row.handledTime) : '' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="110" show-overflow-tooltip />
          <el-table-column label="操作" width="116" align="center" fixed="right">
            <template #default="{ row }">
              <template v-if="row.status === 0">
                <el-button link type="primary" size="small" @click="handleOne(row, 1)">已处理</el-button>
                <el-button link type="info" size="small" @click="handleOne(row, 2)">忽略</el-button>
              </template>
              <el-button v-else link type="primary" size="small" @click="handleOne(row, 0)">重新打开</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty">暂无提醒，点「扫描到期提醒」按设备校准/维保与试剂效期生成</div>
          </template>
        </el-table>
      </div>

      <div class="pager">
        <el-pagination background size="small" layout="total, sizes, prev, pager, next" :total="filtered.length"
          v-model:current-page="pageNum" v-model:page-size="pageSize" :page-sizes="[20, 30, 50, 100]" />
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '资产到期提醒_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Refresh, RefreshRight, Download } from '@element-plus/icons-vue'
import { assetApi } from '@/utils/asset'

const ov = ref({})
const list = ref([])
const loading = ref(false)
const scanning = ref(false)
const warnDays = ref(30)
const fStatus = ref(0)
const fType = ref('')
const selected = ref([])
const pageNum = ref(1)
const pageSize = ref(20)

const filtered = computed(() => {
  const t = fType.value
  return list.value.filter((r) => (t ? r.alertType === t : true))
})

const pageRows = computed(() => {
  const start = (pageNum.value - 1) * pageSize.value
  return filtered.value.slice(start, start + pageSize.value)
})

function typeTag(t) {
  return t === 'DEVICE_CALIBRATE' ? 'primary' : t === 'DEVICE_MAINTAIN' ? 'success'
    : t === 'REAGENT_EXPIRE' ? 'warning' : 'danger'
}

function levelClass(row) {
  if (row.alertType === 'REAGENT_STOCK') return 'overtime'
  if (row.daysLeft === null || row.daysLeft === undefined) return ''
  const n = Number(row.daysLeft)
  if (n < 0) return 'overtime'
  if (n === 0) return 'today'
  return n <= 30 ? 'soon' : 'ok'
}

function dueText(row) {
  if (row.alertType === 'REAGENT_STOCK') return '库存不足'
  if (row.daysLeft === null || row.daysLeft === undefined) return '—'
  const n = Number(row.daysLeft)
  if (n < 0) return '逾期 ' + Math.abs(n) + ' 天'
  if (n === 0) return '今天到期'
  return '剩 ' + n + ' 天'
}

function fmtTime(t) {
  if (!t) return ''
  return String(t).replace('T', ' ').slice(0, 16)
}

async function loadOverview() {
  try {
    ov.value = (await assetApi.overview({ warnDays: warnDays.value })) || {}
  } catch (e) {
    ov.value = {}
  }
}

async function load() {
  loading.value = true
  pageNum.value = 1
  try {
    const d = await assetApi.alertList({ status: fStatus.value, alertType: fType.value, limit: 1000 })
    list.value = d || []
  } finally {
    loading.value = false
  }
  loadOverview()
}

async function scan() {
  scanning.value = true
  try {
    const d = await assetApi.alertScan(warnDays.value)
    ElMessage.success(
      `扫描完成：新建 ${d.created || 0} 条、刷新 ${d.updated || 0} 条、推送站内消息 ${d.pushed || 0} 条`
    )
    await load()
  } finally {
    scanning.value = false
  }
}

async function handle(status) {
  const ids = selected.value.map((r) => r.alertId)
  if (!ids.length) return
  let remark = ''
  if (status !== 0) {
    try {
      const r = await ElMessageBox.prompt(
        status === 1 ? '填写处理说明（如：已送计量院校准，证书号 JL-2027-0105）' : '填写忽略原因',
        status === 1 ? '标记已处理' : '忽略提醒',
        { confirmButtonText: '确定', cancelButtonText: '取消', inputPlaceholder: '可留空' }
      )
      remark = r.value || ''
    } catch (e) {
      return
    }
  }
  const n = await assetApi.alertHandle(ids, status, remark)
  ElMessage.success(`已更新 ${n} 条`)
  load()
}

async function handleOne(row, status) {
  let remark = ''
  if (status !== 0) {
    try {
      const r = await ElMessageBox.prompt(
        status === 1 ? '填写处理说明（可留空）' : '填写忽略原因（可留空）',
        status === 1 ? '标记已处理' : '忽略提醒',
        { confirmButtonText: '确定', cancelButtonText: '取消', inputPlaceholder: '可留空' }
      )
      remark = r.value || ''
    } catch (e) {
      return
    }
  }
  await assetApi.alertHandle([row.alertId], status, remark)
  ElMessage.success('已更新')
  load()
}

onMounted(load)
</script>

<style scoped>
.alt-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 510px; gap: 10px; }

.kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px; padding: 10px 12px; }
.kpi.warn { border-left-color: #d97706; }
.kpi.danger { border-left-color: #dd4a3a; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 22px; font-weight: 700; color: #111827; line-height: 1.25; font-variant-numeric: tabular-nums; }

.alt-card { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #fff;
  border: 1px solid #eceef3; border-radius: 10px; padding: 12px 14px; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .sel { width: 128px; }
.bar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.bar-tip { font-size: 11px; color: #9ca3af; }

.list-table { flex: 1; min-height: 0; }
.pager { display: flex; justify-content: flex-end; padding-top: 8px; }
.code { font-family: Consolas, monospace; font-size: 12px; color: #0f766e; margin-left: 6px; }
.name { font-weight: 600; color: #1f2937; }
.muted { font-size: 11.5px; color: #94a3b8; }
.empty { padding: 26px 0; font-size: 12px; color: #9ca3af; }

.due-tag { font-size: 10.5px; padding: 0 5px; border-radius: 4px; background: #f3f4f6; color: #6b7280; line-height: 16px; }
.due-tag.ok { background: #ecfdf5; color: #0f766e; }
.due-tag.soon { background: #fffbeb; color: #b45309; }
.due-tag.today { background: #fef2f2; color: #b91c1c; }
.due-tag.overtime { background: #fee2e2; color: #b91c1c; font-weight: 600; }
</style>
