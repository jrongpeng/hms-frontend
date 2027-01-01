<template>
  <div class="dev-page">
    <!-- KPI -->
    <div class="kpi-row">
      <div class="kpi"><div class="kpi-t">设备总数</div><div class="kpi-v">{{ ov.deviceTotal || 0 }}</div></div>
      <div class="kpi"><div class="kpi-t">在用</div><div class="kpi-v">{{ ov.deviceRun || 0 }}</div></div>
      <div class="kpi warn"><div class="kpi-t">待校准（30 天内）</div><div class="kpi-v">{{ ov.deviceCalibDue || 0 }}</div>
        <div class="kpi-sub">已逾期 {{ ov.deviceCalibOverdue || 0 }}</div>
      </div>
      <div class="kpi warn"><div class="kpi-t">待维保（30 天内）</div><div class="kpi-v">{{ ov.deviceMaintDue || 0 }}</div>
        <div class="kpi-sub">已逾期 {{ ov.deviceMaintOverdue || 0 }}</div>
      </div>
      <div class="kpi danger"><div class="kpi-t">待处理提醒</div><div class="kpi-v">{{ ov.alertPending || 0 }}</div>
        <div class="kpi-sub">逾期 {{ ov.alertOverdue || 0 }}</div>
      </div>
      <div class="kpi"><div class="kpi-t">报废</div><div class="kpi-v">{{ ov.deviceScrap || 0 }}</div></div>
    </div>

    <section class="dev-card">
      <div class="list-toolbar">
        <el-button type="primary" :icon="Plus" @click="openCreate">新增设备</el-button>
        <el-input v-model="kw" placeholder="编号 / 名称 / 型号 / 责任人" clearable :prefix-icon="Search"
          class="kw" @keyup.enter="search" @clear="search" />
        <el-select v-model="fType" placeholder="设备类型" clearable class="sel" @change="search">
          <el-option v-for="t in types" :key="t" :label="t" :value="t" />
        </el-select>
        <el-select v-model="fStatus" placeholder="状态" clearable class="sel" @change="search">
          <el-option label="在用" :value="1" />
          <el-option label="停用" :value="2" />
          <el-option label="维修中" :value="3" />
          <el-option label="报废" :value="4" />
        </el-select>
        <el-select v-model="fDue" placeholder="到期筛选" clearable class="sel" @change="search">
          <el-option label="30 天内需校准" value="calibrate" />
          <el-option label="30 天内需维保" value="maintain" />
          <el-option label="已逾期" value="overdue" />
        </el-select>
        <el-button :icon="Search" @click="search">查询</el-button>
        <el-button :icon="Refresh" @click="reset">重置</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
        <div class="bar-right">
          <el-button type="success" plain :icon="Bell" @click="$router.push('/md/asset-alert')">
            临期提醒台账
          </el-button>
          <el-button plain :icon="RefreshRight" @click="scanAlerts">扫描到期提醒</el-button>
          <span class="bar-tip">共 {{ total }} 台设备</span>
        </div>
      </div>

      <div class="list-table">
        <el-table class="exp-main" :data="rows" v-loading="loading" height="100%" size="small" border highlight-current-row
          @row-dblclick="(r) => openDetail(r)">
          <el-table-column prop="deviceCode" label="设备编号" width="90">
            <template #default="{ row }"><span class="code">{{ row.deviceCode }}</span></template>
          </el-table-column>
          <el-table-column prop="deviceName" label="设备名称" min-width="130" show-overflow-tooltip />
          <el-table-column prop="deviceType" label="类型" width="70" />
          <el-table-column label="品牌 / 型号" min-width="110" show-overflow-tooltip>
            <template #default="{ row }">{{ [row.brand, row.model].filter(Boolean).join(' / ') || '—' }}</template>
          </el-table-column>
          <el-table-column prop="deptName" label="使用科室" width="84" />
          <el-table-column prop="manager" label="责任人" width="70" />
          <el-table-column label="状态" width="74" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="statusTagType(row.status)" effect="light">{{ row.statusName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="下次校准" width="92">
            <template #default="{ row }">
              <div class="due">
                <span>{{ row.nextCalibrateDate || '—' }}</span>
                <span v-if="row.nextCalibrateDate" class="due-tag" :class="dueClass(row.calibDaysLeft)">
                  {{ dueText(row.calibDaysLeft) }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="下次维保" width="92">
            <template #default="{ row }">
              <div class="due">
                <span>{{ row.nextMaintainDate || '—' }}</span>
                <span v-if="row.nextMaintainDate" class="due-tag" :class="dueClass(row.maintainDaysLeft)">
                  {{ dueText(row.maintainDaysLeft) }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="176" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click.stop="openDetail(row)">详情</el-button>
              <el-button link type="primary" size="small" @click.stop="openRecord(row)">登记</el-button>
              <el-button link type="primary" size="small" @click.stop="openEdit(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click.stop="remove(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty">暂无设备档案，点左上角「新增设备」开始建账</div>
          </template>
        </el-table>
      </div>

      <div class="pager">
        <el-pagination background size="small" layout="total, sizes, prev, pager, next" :total="total"
          v-model:current-page="pageNum" v-model:page-size="pageSize" :page-sizes="[20, 30, 50, 100]"
          @current-change="loadList" @size-change="search" />
      </div>
    </section>

    <!-- 新增 / 编辑 -->
    <el-dialog v-model="dlg" :title="form.deviceId ? '编辑设备' : '新增设备'" width="820px" top="8vh"
      :close-on-click-modal="false" destroy-on-close>
      <el-form :model="form" label-position="top" class="dev-form">
        <div class="grid2">
          <el-form-item label="设备编号">
            <el-input v-model="form.deviceCode" placeholder="留空自动生成 SB0001" />
          </el-form-item>
          <el-form-item label="设备名称" required>
            <el-input v-model="form.deviceName" placeholder="如：全自动生化分析仪" />
          </el-form-item>
          <el-form-item label="设备类型">
            <el-select v-model="form.deviceType" placeholder="请选择" style="width:100%">
              <el-option v-for="t in types" :key="t" :label="t" :value="t" />
            </el-select>
          </el-form-item>
          <el-form-item label="使用科室">
            <el-input v-model="form.deptName" placeholder="如：检验科" />
          </el-form-item>
          <el-form-item label="品牌"><el-input v-model="form.brand" placeholder="如：迈瑞" /></el-form-item>
          <el-form-item label="型号"><el-input v-model="form.model" placeholder="如：BS-2000M" /></el-form-item>
          <el-form-item label="出厂序列号"><el-input v-model="form.serialNo" /></el-form-item>
          <el-form-item label="供应商"><el-input v-model="form.supplier" /></el-form-item>
          <el-form-item label="购置日期">
            <el-date-picker v-model="form.purchaseDate" type="date" value-format="YYYY-MM-DD"
              placeholder="选择日期" style="width:100%" />
          </el-form-item>
          <el-form-item label="购置金额（元）">
            <el-input v-model="form.price" placeholder="0.00" />
          </el-form-item>
          <el-form-item label="放置位置"><el-input v-model="form.location" placeholder="如：生化室 A1" /></el-form-item>
          <el-form-item label="责任人"><el-input v-model="form.manager" placeholder="设备责任人" /></el-form-item>
          <el-form-item label="状态">
            <el-select v-model="form.status" style="width:100%">
              <el-option label="在用" :value="1" />
              <el-option label="停用" :value="2" />
              <el-option label="维修中" :value="3" />
              <el-option label="报废" :value="4" />
            </el-select>
          </el-form-item>
          <el-form-item label="校准周期（天）">
            <el-input v-model="form.calibrateCycleDays" placeholder="365" />
          </el-form-item>
          <el-form-item label="上次校准日期">
            <el-date-picker v-model="form.lastCalibrateDate" type="date" value-format="YYYY-MM-DD"
              placeholder="选择日期" style="width:100%" />
          </el-form-item>
          <el-form-item label="下次校准日期">
            <el-date-picker v-model="form.nextCalibrateDate" type="date" value-format="YYYY-MM-DD"
              placeholder="留空按周期自动算" style="width:100%" />
          </el-form-item>
          <el-form-item label="维保周期（天）">
            <el-input v-model="form.maintainCycleDays" placeholder="180" />
          </el-form-item>
          <el-form-item label="上次维保日期">
            <el-date-picker v-model="form.lastMaintainDate" type="date" value-format="YYYY-MM-DD"
              placeholder="选择日期" style="width:100%" />
          </el-form-item>
          <el-form-item label="下次维保日期">
            <el-date-picker v-model="form.nextMaintainDate" type="date" value-format="YYYY-MM-DD"
              placeholder="留空按周期自动算" style="width:100%" />
          </el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <!-- 详情抽屉 -->
    <el-drawer v-model="drawer" :title="cur.deviceName ? cur.deviceName + ' · 设备档案' : '设备档案'" size="720px"
      class="dev-drawer">
      <div v-loading="detailLoading" class="drawer-body">
        <div class="arc-head">
          <div class="arc-title">
            <span class="code">{{ cur.deviceCode }}</span>
            <b>{{ cur.deviceName }}</b>
            <el-tag size="small" :type="statusTagType(cur.status)" effect="light">{{ cur.statusName }}</el-tag>
          </div>
          <div class="arc-sub">
            {{ [cur.deviceType, cur.brand, cur.model].filter(Boolean).join(' · ') || '—' }}
            <span class="dot">·</span> {{ cur.deptName || '未填科室' }} {{ cur.location ? '（' + cur.location + '）' : '' }}
          </div>
        </div>

        <div class="arc-grid">
          <div class="gi"><label>责任人</label><div>{{ cur.manager || '—' }}</div></div>
          <div class="gi"><label>出厂序列号</label><div>{{ cur.serialNo || '—' }}</div></div>
          <div class="gi"><label>供应商</label><div>{{ cur.supplier || '—' }}</div></div>
          <div class="gi"><label>购置日期</label><div>{{ cur.purchaseDate || '—' }}</div></div>
          <div class="gi"><label>购置金额</label><div>{{ cur.price ? Number(cur.price).toFixed(2) + ' 元' : '—' }}</div></div>
          <div class="gi"><label>校准周期</label><div>{{ cur.calibrateCycleDays || '—' }} 天</div></div>
          <div class="gi"><label>上次校准</label><div>{{ cur.lastCalibrateDate || '—' }}</div></div>
          <div class="gi"><label>下次校准</label>
            <div>
              {{ cur.nextCalibrateDate || '—' }}
              <span v-if="cur.nextCalibrateDate" class="due-tag" :class="dueClass(cur.calibDaysLeft)">
                {{ dueText(cur.calibDaysLeft) }}
              </span>
            </div>
          </div>
          <div class="gi"><label>维保周期</label><div>{{ cur.maintainCycleDays || '—' }} 天</div></div>
          <div class="gi"><label>上次维保</label><div>{{ cur.lastMaintainDate || '—' }}</div></div>
          <div class="gi"><label>下次维保</label>
            <div>
              {{ cur.nextMaintainDate || '—' }}
              <span v-if="cur.nextMaintainDate" class="due-tag" :class="dueClass(cur.maintainDaysLeft)">
                {{ dueText(cur.maintainDaysLeft) }}
              </span>
            </div>
          </div>
          <div class="gi"><label>备注</label><div>{{ cur.remark || '—' }}</div></div>
        </div>

        <div class="rec-head">
          <b>校准 / 维保 / 维修记录</b>
          <div>
            <el-button size="small" type="primary" plain @click="openRecord(cur, 'CALIBRATE')">登记校准</el-button>
            <el-button size="small" type="primary" plain @click="openRecord(cur, 'MAINTAIN')">登记维保</el-button>
            <el-button size="small" plain @click="openRecord(cur, 'REPAIR')">登记维修</el-button>
          </div>
        </div>
        <el-table :data="cur.records || []" size="small" border max-height="320">
          <el-table-column prop="recordDate" label="执行日期" width="106" />
          <el-table-column prop="recordTypeName" label="类型" width="70" align="center" />
          <el-table-column prop="operator" label="执行人 / 服务商" width="150" show-overflow-tooltip />
          <el-table-column prop="certificateNo" label="证书 / 工单号" width="140" show-overflow-tooltip />
          <el-table-column prop="result" label="结果" width="76" align="center" />
          <el-table-column prop="nextDate" label="下次计划" width="106" />
          <el-table-column label="操作" width="70" align="center">
            <template #default="{ row }">
              <el-button link type="danger" size="small" @click="removeRecord(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="empty">还没有校准/维保记录</div></template>
        </el-table>
      </div>
    </el-drawer>

    <!-- 记录登记 -->
    <el-dialog v-model="recDlg" :title="recFormTitle" width="560px" :close-on-click-modal="false" destroy-on-close>
      <el-form :model="recForm" label-position="top">
        <div class="grid2">
          <el-form-item label="记录类型">
            <el-select v-model="recForm.recordType" style="width:100%" @change="onRecordTypeChange">
              <el-option label="校准" value="CALIBRATE" />
              <el-option label="维保" value="MAINTAIN" />
              <el-option label="维修" value="REPAIR" />
            </el-select>
          </el-form-item>
          <el-form-item label="执行日期" required>
            <el-date-picker v-model="recForm.recordDate" type="date" value-format="YYYY-MM-DD"
              placeholder="选择日期" style="width:100%" />
          </el-form-item>
          <el-form-item :label="recForm.recordType === 'REPAIR' ? '下次计划（无需填）' : '下次计划日期'">
            <el-date-picker v-model="recForm.nextDate" type="date" value-format="YYYY-MM-DD"
              :placeholder="recForm.recordType === 'REPAIR' ? '维修不排计划' : '留空按周期自动算'"
              :disabled="recForm.recordType === 'REPAIR'" style="width:100%" />
          </el-form-item>
          <el-form-item label="执行人 / 服务商"><el-input v-model="recForm.operator" /></el-form-item>
          <el-form-item label="证书号 / 工单号"><el-input v-model="recForm.certificateNo" /></el-form-item>
          <el-form-item label="结果">
            <el-select v-model="recForm.result" style="width:100%">
              <el-option label="合格" value="合格" />
              <el-option label="限用" value="限用" />
              <el-option label="不合格" value="不合格" />
            </el-select>
          </el-form-item>
          <el-form-item label="费用（元）"><el-input v-model="recForm.cost" placeholder="0.00" /></el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="recForm.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="recDlg = false">取消</el-button>
        <el-button type="primary" :loading="recSaving" @click="saveRecord">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格（导出什么 = 看到什么） */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '设备台账_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Bell, Plus, Refresh, RefreshRight, Search, Download } from '@element-plus/icons-vue'
import { assetApi } from '@/utils/asset'

const types = ['检验', '影像', '超声', '心电', '其他']

const ov = ref({})
const rows = ref([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = ref(20)
const kw = ref('')
const fType = ref('')
const fStatus = ref('')
const fDue = ref('')
const loading = ref(false)

const dlg = ref(false)
const saving = ref(false)
const form = reactive({})

const drawer = ref(false)
const detailLoading = ref(false)
const cur = ref({})

const recDlg = ref(false)
const recSaving = ref(false)
const recForm = reactive({})
const recFormTitle = computed(() =>
  recForm.recordType === 'MAINTAIN' ? '登记维保' : recForm.recordType === 'REPAIR' ? '登记维修' : '登记校准'
)

const emptyForm = () => ({
  deviceId: null,
  deviceCode: '',
  deviceName: '',
  deviceType: '检验',
  brand: '',
  model: '',
  serialNo: '',
  supplier: '',
  purchaseDate: '',
  price: '',
  deptName: '',
  location: '',
  manager: '',
  status: 1,
  calibrateCycleDays: 365,
  lastCalibrateDate: '',
  nextCalibrateDate: '',
  maintainCycleDays: 180,
  lastMaintainDate: '',
  nextMaintainDate: '',
  remark: ''
})

function statusTagType(s) {
  const n = Number(s)
  return n === 1 ? 'success' : n === 2 ? 'info' : n === 3 ? 'warning' : 'danger'
}

function dueClass(d) {
  const n = Number(d)
  if (d === null || d === undefined) return ''
  if (n < 0) return 'overtime'
  if (n === 0) return 'today'
  return n <= 30 ? 'soon' : 'ok'
}

function dueText(d) {
  const n = Number(d)
  if (d === null || d === undefined) return ''
  if (n < 0) return '逾期 ' + Math.abs(n) + ' 天'
  if (n === 0) return '今天到期'
  return '剩 ' + n + ' 天'
}

async function loadOverview() {
  try {
    ov.value = (await assetApi.overview()) || {}
  } catch (e) {
    ov.value = {}
  }
}

async function loadList() {
  loading.value = true
  try {
    const d = await assetApi.devicePage({
      keyword: kw.value.trim(),
      deviceType: fType.value,
      status: fStatus.value || null,
      due: fDue.value,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    })
    rows.value = (d && d.records) || []
    total.value = (d && Number(d.total)) || 0
  } finally {
    loading.value = false
  }
}

function search() {
  pageNum.value = 1
  loadList()
}

function reset() {
  kw.value = ''
  fType.value = ''
  fStatus.value = ''
  fDue.value = ''
  search()
}

async function openCreate() {
  Object.assign(form, emptyForm())
  dlg.value = true
  try {
    const d = await assetApi.deviceNextCode()
    if (!form.deviceId && d && d.deviceCode) form.deviceCode = d.deviceCode
  } catch (e) {
    /* 取不到就后端兜底生成 */
  }
}

async function openEdit(row) {
  Object.assign(form, emptyForm())
  try {
    const d = await assetApi.deviceDetail(row.deviceId)
    Object.assign(form, {
      ...emptyForm(),
      ...Object.fromEntries(Object.entries(d || {}).filter(([k]) => k !== 'records'))
    })
  } catch (e) {
    return
  }
  dlg.value = true
}

async function save() {
  if (!(form.deviceName || '').trim()) {
    ElMessage.warning('请填写设备名称')
    return
  }
  saving.value = true
  try {
    await assetApi.deviceSave({ ...form })
    ElMessage.success(form.deviceId ? '已保存' : '已新增设备')
    dlg.value = false
    loadList()
    loadOverview()
    if (drawer.value && cur.value.deviceId) openDetail(cur.value)
  } finally {
    saving.value = false
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  try {
    cur.value = (await assetApi.deviceDetail(row.deviceId)) || {}
  } finally {
    detailLoading.value = false
  }
}

function openRecord(row, type) {
  Object.assign(recForm, {
    deviceId: row.deviceId,
    deviceName: row.deviceName,
    recordType: type || 'CALIBRATE',
    recordDate: new Date().toISOString().slice(0, 10),
    nextDate: '',
    operator: '',
    certificateNo: '',
    result: '合格',
    cost: '',
    remark: ''
  })
  recDlg.value = true
}

function onRecordTypeChange() {
  if (recForm.recordType === 'REPAIR') recForm.nextDate = ''
}

async function saveRecord() {
  if (!recForm.recordDate) {
    ElMessage.warning('请选择执行日期')
    return
  }
  recSaving.value = true
  try {
    const d = await assetApi.deviceRecordSave({ ...recForm })
    ElMessage.success('已登记，下次计划 ' + (d && d.nextDate ? d.nextDate : '—'))
    recDlg.value = false
    loadList()
    loadOverview()
    if (cur.value.deviceId) openDetail(cur.value)
  } finally {
    recSaving.value = false
  }
}

async function removeRecord(row) {
  try {
    await ElMessageBox.confirm('确定删除这条记录吗？', '删除确认', {
      type: 'warning',
      confirmButtonText: '删除'
    })
  } catch (e) {
    return
  }
  await assetApi.deviceRecordRemove(row.recordId)
  ElMessage.success('已删除')
  openDetail(cur.value)
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除设备「${row.deviceName}」？其校准维保记录与提醒会一并清掉。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除'
    })
  } catch (e) {
    return
  }
  await assetApi.deviceRemove([row.deviceId])
  ElMessage.success('已删除')
  if (rows.value.length === 1 && pageNum.value > 1) pageNum.value -= 1
  loadList()
  loadOverview()
}

async function scanAlerts() {
  const d = await assetApi.alertScan(30)
  ElMessage.success(
    `扫描完成：新建 ${d.created || 0} 条、刷新 ${d.updated || 0} 条、推送站内消息 ${d.pushed || 0} 条`
  )
  loadOverview()
}

onMounted(() => {
  loadOverview()
  loadList()
})
</script>

<style scoped>
.dev-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 520px; gap: 10px; }

.kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px; padding: 10px 12px; }
.kpi.warn { border-left-color: #d97706; }
.kpi.danger { border-left-color: #dd4a3a; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 22px; font-weight: 700; color: #111827; line-height: 1.25; font-variant-numeric: tabular-nums; }
.kpi-sub { font-size: 11px; color: #9ca3af; }

.dev-card { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #fff;
  border: 1px solid #eceef3; border-radius: 10px; padding: 12px 14px; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 240px; }
.list-toolbar .sel { width: 132px; }
.bar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.bar-tip { font-size: 11px; color: #9ca3af; }

.list-table { flex: 1; min-height: 0; }
.pager { display: flex; justify-content: flex-end; padding-top: 10px; }
.code { font-family: Consolas, monospace; font-size: 12px; color: #0f766e; }
.empty { padding: 26px 0; font-size: 12px; color: #9ca3af; }

.due { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; line-height: 1.35; white-space: nowrap; }
.due-tag { font-size: 10.5px; padding: 0 5px; border-radius: 4px; background: #f3f4f6; color: #6b7280; line-height: 16px; }
.due-tag.ok { background: #ecfdf5; color: #0f766e; }
.due-tag.soon { background: #fffbeb; color: #b45309; }
.due-tag.today { background: #fef2f2; color: #b91c1c; }
.due-tag.overtime { background: #fee2e2; color: #b91c1c; font-weight: 600; }

.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }

.drawer-body { display: flex; flex-direction: column; gap: 12px; }
.arc-head { border-bottom: 1px solid #eef0f4; padding-bottom: 10px; }
.arc-title { display: flex; align-items: center; gap: 10px; font-size: 15px; }
.arc-title b { font-size: 16px; }
.arc-sub { margin-top: 6px; font-size: 12px; color: #6b7280; }
.arc-sub .dot { margin: 0 6px; color: #cbd5e1; }

.arc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px 12px; }
.gi { background: #f8fafc; border: 1px solid #eef2f7; border-radius: 8px; padding: 7px 10px; min-width: 0; }
.gi label { display: block; font-size: 10.5px; color: #94a3b8; font-weight: 600; }
.gi div { font-size: 12.5px; color: #1f2937; margin-top: 2px; word-break: break-word; }

.rec-head { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; }
.rec-head b { font-size: 13px; color: #111827; }
</style>


