<template>
  <div class="page">
    <div class="dv-kpis">
      <div class="kpi">
        <span class="kv">{{ kpi.inUse }}</span>
        <span class="kl">在用设备</span>
      </div>
      <div class="kpi" :class="{ warn: kpi.repairing > 0 }">
        <span class="kv">{{ kpi.repairing }}</span>
        <span class="kl">维修中</span>
      </div>
      <div class="kpi" :class="{ hot: kpi.overdueOrders > 0 }">
        <span class="kv">{{ kpi.overdueOrders }}</span>
        <span class="kl">逾期工单</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.openOrders }}</span>
        <span class="kl">待办工单</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.dueCalibrate }}</span>
        <span class="kl">30 天内待校准</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.dueMaintain }}</span>
        <span class="kl">30 天内待维保</span>
      </div>
      <div class="kpi" :class="{ warn: kpi.activeDowntime > 0 }">
        <span class="kv">{{ kpi.activeDowntime }}</span>
        <span class="kl">停机中</span>
      </div>
      <div class="kpi-note">
        工单按设备台账的「下次校准 / 下次维保」日期生成（默认看 30 天内，含已逾期）；完成后回写设备周期并自动收口更早的同类型待办。
      </div>
    </div>

    <el-tabs v-model="tab" class="dv-tabs">
      <el-tab-pane label="维保工单" name="order">
        <div class="dv-bar">
          <el-input v-model="oKeyword" placeholder="设备名称 / 编号 / 工单号" clearable style="width: 220px"
            @keyup.enter="reloadOrder" @clear="reloadOrder" />
          <el-select v-model="oStatus" placeholder="全部状态" style="width: 120px" @change="reloadOrder">
            <el-option label="全部状态" value="" />
            <el-option label="待办" value="OPEN" />
            <el-option label="已完成" value="DONE" />
            <el-option label="已取消" value="CANCELLED" />
          </el-select>
          <el-select v-model="oType" placeholder="全部类型" style="width: 120px" @change="reloadOrder">
            <el-option label="全部类型" value="" />
            <el-option label="校准" value="CALIBRATE" />
            <el-option label="维保" value="MAINTAIN" />
            <el-option label="维修" value="REPAIR" />
          </el-select>
          <el-button @click="reloadOrder">查询</el-button>
          <span class="dv-hint">共 {{ oTotal }} 张</span>
        </div>

        <ProTable
          ref="orderTableRef"
          :columns="orderColumns"
          :fetch="fetchOrder"
          actions
          :action-width="110"
          storage-key="hms-cols-device-order"
          page-code="/md/device-ops"
          hide-export
        >
          <template #toolbar>
            <el-button type="primary" class="dv-primary" @click="generate">按计划生成工单</el-button>
            <el-button @click="openDowntime()">登记停机</el-button>
          </template>
          <template #col-deviceName="{ row }">
            <span class="dv-name">{{ row.deviceName }}</span>
            <span class="dv-sub">{{ row.deviceCode }} · {{ row.deptName || '未指定科室' }}</span>
          </template>
          <template #col-orderType="{ row }">
            <span class="dv-badge" :class="row.orderType === 'CALIBRATE' ? 'ok' : row.orderType === 'REPAIR' ? 'bad' : 'info'">
              {{ typeText(row.orderType) }}
            </span>
          </template>
          <template #col-planDate="{ row }">
            <span>{{ row.planDate || '—' }}</span>
            <span v-if="row.status === 'OPEN' && row.overdueDays > 0" class="dv-sub dv-hot">已逾期 {{ row.overdueDays }} 天</span>
          </template>
          <template #col-status="{ row }">
            <span class="dv-badge"
              :class="row.status === 'OPEN' ? (row.overdueDays > 0 ? 'bad' : 'warn') : row.status === 'DONE' ? 'ok' : 'info'">
              {{ statusText(row.status) }}
            </span>
            <span v-if="row.result" class="dv-sub">{{ row.result }}</span>
          </template>
          <template #actions="{ row }">
            <template v-if="row.status === 'OPEN'">
              <el-button link type="primary" @click="openDone(row)">完成</el-button>
              <el-button link @click="cancelOrder(row)">取消</el-button>
            </template>
            <span v-else class="dv-muted">{{ row.doneDate || '—' }}</span>
          </template>
        </ProTable>
      </el-tab-pane>

      <el-tab-pane label="停机记录" name="downtime">
        <div class="dv-bar">
          <el-input v-model="dKeyword" placeholder="设备 / 原因" clearable style="width: 220px"
            @keyup.enter="reloadDowntime" @clear="reloadDowntime" />
          <el-checkbox v-model="dActiveOnly" @change="reloadDowntime">只看停机中</el-checkbox>
          <el-button @click="reloadDowntime">查询</el-button>
          <span class="dv-hint">共 {{ dTotal }} 条</span>
        </div>

        <ProTable
          ref="downtimeTableRef"
          :columns="downtimeColumns"
          :fetch="fetchDowntime"
          actions
          :action-width="96"
          storage-key="hms-cols-device-downtime"
          page-code="/md/device-ops"
          hide-export
        >
          <template #toolbar>
            <el-button type="primary" class="dv-primary" @click="openDowntime()">登记停机</el-button>
          </template>
          <template #col-deviceName="{ row }">
            <span class="dv-name">{{ row.deviceName }}</span>
            <span class="dv-sub">{{ row.deviceCode }} · {{ row.deptName || '—' }}</span>
          </template>
          <template #col-endTime="{ row }">
            <span v-if="row.endTime">{{ row.endTime }}</span>
            <span v-else class="dv-badge bad">停机中</span>
          </template>
          <template #col-hours="{ row }">
            <span>{{ row.endTime ? fmt(row.hours) + ' h' : '进行中' }}</span>
          </template>
          <template #col-affectedItems="{ row }">
            <span class="dv-wrap">{{ row.affectedItems || '—' }}</span>
            <span v-if="row.impact" class="dv-sub dv-wrap">{{ row.impact }}</span>
          </template>
          <template #actions="{ row }">
            <el-button v-if="!row.endTime" link type="primary" @click="endDowntime(row)">结束停机</el-button>
            <span v-else class="dv-muted">已结束</span>
          </template>
        </ProTable>
      </el-tab-pane>
    </el-tabs>

    <!-- 完成工单 -->
    <el-dialog v-model="doneDlg" title="完成维保工单" width="470px" :close-on-click-modal="false">
      <div class="dv-info">
        {{ doneRow.orderNo }} · {{ doneRow.deviceName }} · {{ typeText(doneRow.orderType) }} · 计划 {{ doneRow.planDate }}
      </div>
      <el-form label-position="top" class="dv-form">
        <div class="dv-row2">
          <el-form-item label="执行日期">
            <el-date-picker v-model="doneForm.recordDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
          </el-form-item>
          <el-form-item label="结果">
            <el-select v-model="doneForm.result" style="width: 100%">
              <el-option label="合格" value="合格" />
              <el-option label="不合格" value="不合格" />
            </el-select>
          </el-form-item>
        </div>
        <div class="dv-row2">
          <el-form-item label="执行人 / 工程师">
            <el-input v-model="doneForm.operator" />
          </el-form-item>
          <el-form-item label="证书号">
            <el-input v-model="doneForm.certificateNo" placeholder="校准证书编号" />
          </el-form-item>
        </div>
        <el-form-item label="费用（元）">
          <el-input v-model="doneForm.cost" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="doneForm.remark" type="textarea" :rows="2" placeholder="校准结果 / 更换配件等" />
        </el-form-item>
        <div class="dv-tip">完成后会写入设备台账的「最近 / 下次」日期；结果为不合格时设备自动转「维修中」。</div>
      </el-form>
      <template #footer>
        <el-button @click="doneDlg = false">取消</el-button>
        <el-button class="dv-primary" :loading="saving" @click="saveDone">确认完成</el-button>
      </template>
    </el-dialog>

    <!-- 登记停机 -->
    <el-dialog v-model="dtDlg" title="登记设备停机" width="470px" :close-on-click-modal="false">
      <el-form label-position="top" class="dv-form">
        <el-form-item label="设备" required>
          <el-select v-model="dtForm.deviceId" filterable placeholder="选择设备" style="width: 100%">
            <el-option v-for="d in devices" :key="d.deviceId" :label="`${d.deviceCode} ${d.deviceName}`" :value="d.deviceId" />
          </el-select>
        </el-form-item>
        <div class="dv-row2">
          <el-form-item label="开始时间" required>
            <el-date-picker v-model="dtForm.startTime" type="datetime" format="YYYY-MM-DD HH:mm"
              value-format="YYYY-MM-DD HH:mm" style="width: 100%" />
          </el-form-item>
          <el-form-item label="结束时间（留空=停机中）">
            <el-date-picker v-model="dtForm.endTime" type="datetime" format="YYYY-MM-DD HH:mm"
              value-format="YYYY-MM-DD HH:mm" style="width: 100%" />
          </el-form-item>
        </div>
        <el-form-item label="停机原因" required>
          <el-input v-model="dtForm.reason" placeholder="如 光路故障 / 更换光源 / 厂家检修" />
        </el-form-item>
        <el-form-item label="受影响项目">
          <el-input v-model="dtForm.affectedItems" placeholder="逗号分隔，如 肝功能,肾功能" />
        </el-form-item>
        <el-form-item label="影响说明">
          <el-input v-model="dtForm.impact" type="textarea" :rows="2" placeholder="如 当日生化项目顺延 2 小时" />
        </el-form-item>
        <div class="dv-tip">留空结束时间即视为「停机中」，设备会自动转「维修中」；结束停机时只把因本次停机转为维修中的设备恢复为在用。</div>
      </el-form>
      <template #footer>
        <el-button @click="dtDlg = false">取消</el-button>
        <el-button class="dv-primary" :loading="saving" @click="saveDowntime">登记</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const me = computed(() => store.userInfo?.realName || store.userInfo?.username || 'admin')

const tab = ref('order')
const saving = ref(false)
const kpi = reactive({ inUse: 0, repairing: 0, openOrders: 0, overdueOrders: 0, dueCalibrate: 0, dueMaintain: 0, activeDowntime: 0 })

// ---------------- 工单 ----------------
const orderTableRef = ref()
const oTotal = ref(0)
const oKeyword = ref('')
const oStatus = ref('OPEN')
const oType = ref('')

const orderColumns = [
  { prop: 'orderNo', label: '工单号', width: 162, className: 'dv-no-wrap' },
  { prop: 'deviceName', label: '设备', minWidth: 170 },
  { prop: 'orderType', label: '类型', width: 80 },
  { prop: 'planDate', label: '计划日期', width: 106 },
  { prop: 'status', label: '状态', width: 92 },
  { prop: 'assignee', label: '责任人', width: 88 }
]

function fetchOrder(params) {
  return fetchList('/admin/v2/device-ops/workorder/list', {
    status: oStatus.value || undefined,
    type: oType.value || undefined,
    keyword: oKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => {
    oTotal.value = r.total
    return r
  })
}

function reloadOrder() {
  orderTableRef.value?.load?.()
  loadOverview()
}

async function loadOverview() {
  const d = await safeCall(request.get('/admin/v2/device-ops/overview', { silent: true }), null)
  if (d) Object.assign(kpi, d)
}

async function generate() {
  try {
    await ElMessageBox.confirm(
      '按设备台账的「下次校准 / 下次维保」日期，生成 30 天内（含已逾期）的待办工单？已存在的同一设备同类型同日工单会自动跳过。',
      '生成维保工单', { confirmButtonText: '生成', cancelButtonText: '取消' }
    )
  } catch (e) { return }
  const d = await safeCall(request.post('/admin/v2/device-ops/workorder/generate', { days: 30 }, { silent: true }), null)
  if (!d) return
  ElMessage.success(`生成完成：新建 ${d.created} 张，跳过 ${d.skipped} 张`)
  reloadOrder()
}

const doneDlg = ref(false)
const doneRow = ref({})
const doneForm = reactive({ recordDate: '', operator: '', certificateNo: '', result: '合格', cost: '', remark: '' })

function openDone(row) {
  doneRow.value = row
  const today = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  doneForm.recordDate = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
  doneForm.operator = row.assignee || me.value
  doneForm.certificateNo = ''
  doneForm.result = '合格'
  doneForm.cost = ''
  doneForm.remark = ''
  doneDlg.value = true
}

async function saveDone() {
  if (!doneForm.recordDate) { ElMessage.warning('请选择执行日期'); return }
  saving.value = true
  const d = await safeCall(request.post('/admin/v2/device-ops/workorder/complete', {
    orderId: doneRow.value.orderId, ...doneForm, operator: doneForm.operator || me.value
  }, { silent: true }), null)
  saving.value = false
  if (!d) return
  if (d.deviceStatus) {
    ElMessage({ type: 'error', message: `已完成，但结果为不合格，设备已转「维修中」，关闭同类型旧工单 ${d.closedOrders} 张`, duration: 6000 })
  } else {
    ElMessage.success(`已完成${d.closedOrders ? `，同时关闭旧工单 ${d.closedOrders} 张` : ''}`)
  }
  doneDlg.value = false
  reloadOrder()
}

async function cancelOrder(row) {
  let remark = ''
  try {
    const r = await ElMessageBox.prompt('填写取消原因（如：厂家已上门但仍未修好 / 设备报废）', '取消工单', {
      confirmButtonText: '取消工单', cancelButtonText: '返回', inputPlaceholder: '取消原因'
    })
    remark = r.value || ''
  } catch (e) { return }
  if (!remark.trim()) { ElMessage.warning('请填写取消原因'); return }
  const d = await safeCall(request.post('/admin/v2/device-ops/workorder/cancel', { orderId: row.orderId, remark }, { silent: true }), null)
  if (d) {
    ElMessage.success('已取消')
    reloadOrder()
  }
}

// ---------------- 停机 ----------------
const downtimeTableRef = ref()
const dTotal = ref(0)
const dKeyword = ref('')
const dActiveOnly = ref(false)

const downtimeColumns = [
  { prop: 'deviceName', label: '设备', width: 172 },
  { prop: 'startTime', label: '开始', width: 124 },
  { prop: 'endTime', label: '结束', width: 124 },
  { prop: 'hours', label: '时长', width: 78 },
  { prop: 'reason', label: '原因', width: 188 },
  { prop: 'affectedItems', label: '受影响项目', width: 200 }
]

function fetchDowntime(params) {
  return fetchList('/admin/v2/device-ops/downtime/list', {
    activeOnly: dActiveOnly.value ? 1 : undefined,
    keyword: dKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => {
    dTotal.value = r.total
    return r
  })
}

function reloadDowntime() {
  downtimeTableRef.value?.load?.()
  loadOverview()
}

const dtDlg = ref(false)
const dtForm = reactive({ deviceId: '', startTime: '', endTime: '', reason: '', affectedItems: '', impact: '' })
const devices = ref([])

async function loadDevices() {
  const d = await safeCall(request.get('/admin/v2/asset/device/options', { silent: true }), null)
  devices.value = Array.isArray(d) ? d : []
}

function nowText() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function openDowntime() {
  dtForm.deviceId = ''
  dtForm.startTime = nowText()
  dtForm.endTime = ''
  dtForm.reason = ''
  dtForm.affectedItems = ''
  dtForm.impact = ''
  dtDlg.value = true
}

async function saveDowntime() {
  if (!dtForm.deviceId) { ElMessage.warning('请选择设备'); return }
  if (!dtForm.reason.trim()) { ElMessage.warning('请填写停机原因'); return }
  saving.value = true
  const d = await safeCall(request.post('/admin/v2/device-ops/downtime/save', {
    ...dtForm, operator: me.value
  }, { silent: true }), null)
  saving.value = false
  if (!d) return
  ElMessage.success(d.deviceStatusChanged ? '已登记停机，设备转为「维修中」' : '已登记停机')
  dtDlg.value = false
  tab.value = 'downtime'
  reloadDowntime()
}

async function endDowntime(row) {
  try {
    await ElMessageBox.confirm(`结束「${row.deviceName}」的停机？会按当前时间计算停机时长。`, '结束停机', {
      confirmButtonText: '结束停机', cancelButtonText: '取消'
    })
  } catch (e) { return }
  const d = await safeCall(request.post('/admin/v2/device-ops/downtime/end', {
    downtimeId: row.downtimeId, endTime: nowText()
  }, { silent: true }), null)
  if (!d) return
  ElMessage.success(`已结束，停机 ${d.hours} 小时${d.deviceRestored ? '，设备已恢复在用' : ''}`)
  reloadDowntime()
}

// ---------------- 展示 ----------------
function typeText(t) { return t === 'CALIBRATE' ? '校准' : t === 'MAINTAIN' ? '维保' : t === 'REPAIR' ? '维修' : (t || '—') }
function statusText(s) { return s === 'OPEN' ? '待办' : s === 'DONE' ? '已完成' : s === 'CANCELLED' ? '已取消' : (s || '—') }
function fmt(v) {
  if (v === null || v === undefined || v === '') return '—'
  const n = Number(v)
  return isFinite(n) ? String(Math.round(n * 100) / 100) : String(v)
}

onMounted(() => {
  loadOverview()
  loadDevices()
})
</script>

<style scoped>
.page { padding: 12px 14px 18px; }
.dv-kpis { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; }
.kpi { background: #fff; border: 1px solid #e6eef7; border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.kpi .kv { font-size: 20px; font-weight: 700; color: #0b2340; line-height: 1.2; }
.kpi .kl { font-size: 11.5px; color: #8896a8; }
.kpi.hot .kv { color: #dd4a3a; }
.kpi.warn .kv { color: #b45309; }
.kpi-note { grid-column: 1 / -1; font-size: 11.5px; color: #6b7c93; line-height: 1.7; background: #f7fafd; border: 1px dashed #e0eaf5; border-radius: 10px; padding: 8px 11px; }
.dv-tabs :deep(.el-tabs__header) { margin-bottom: 10px; }
.dv-bar { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.dv-hint { font-size: 12px; color: #8896a8; }
.dv-name { display: block; font-weight: 600; color: #243b53; line-height: 1.35; font-size: 13px; }
.dv-sub { display: block; font-size: 11px; color: #8896a8; line-height: 1.5; }
.dv-sub.dv-hot { color: #dd4a3a; }
.dv-wrap { word-break: break-all; }
.dv-badge { display: inline-block; font-size: 11.5px; line-height: 1.7; padding: 0 8px; border-radius: 999px; white-space: nowrap; }
.dv-badge.ok { color: #0f766e; background: #e6f7f4; }
.dv-badge.bad { color: #dd4a3a; background: #fdecea; }
.dv-badge.warn { color: #b45309; background: #fdf1e0; }
.dv-badge.info { color: #5a6b80; background: #eef2f7; }
.dv-muted { color: #b6c2d1; font-size: 12px; }
.dv-form .dv-row2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.dv-info { font-size: 12.5px; color: #44576e; background: #f7fafd; border-radius: 8px; padding: 8px 10px; margin-bottom: 12px; line-height: 1.7; }
.dv-tip { font-size: 11.5px; color: #6b7c93; background: #f7fafd; border: 1px dashed #e0eaf5; border-radius: 8px; padding: 7px 10px; line-height: 1.7; }
.dv-primary, .dv-primary.el-button { background: #0f766e; border-color: #0f766e; color: #fff; }
.dv-primary:hover, .dv-primary.el-button:hover { background: #0e6d66; border-color: #0e6d66; }
:deep(.dv-no-wrap) { white-space: nowrap; }
</style>
