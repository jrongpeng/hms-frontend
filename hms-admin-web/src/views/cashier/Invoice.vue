<template>
  <div class="page inv">
    <div class="inv-kpis">
      <div class="kpi">
        <span class="kv">{{ kpi.pendingCount || 0 }}</span>
        <span class="kl">待开票</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.issued || 0 }}</span>
        <span class="kl">已开票（蓝票）</span>
      </div>
      <div class="kpi danger">
        <span class="kv">{{ kpi.red || 0 }}</span>
        <span class="kl">已红冲</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ money(kpi.todayAmount) }}</span>
        <span class="kl">今日开票金额（{{ kpi.todayCount || 0 }} 张）</span>
      </div>
      <div class="kpi-note">
        开票通道：{{ readyLabels }}。三方通道需先完成税局授权与服务商开通，未接入时不会产生任何票号。
      </div>
    </div>

    <el-tabs v-model="tab" class="inv-tabs" @tab-change="onTabChange">
      <el-tab-pane label="待开票" name="pending">
        <div class="inv-bar">
          <div class="inv-filters">
            <el-input v-model="pendingKeyword" placeholder="体检号 / 姓名" style="width:210px"
              @keyup.enter="reloadPending" @clear="reloadPending" />
            <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
            <el-button :icon="Download" @click="exportTab('pending')">导出</el-button>
          </div>
        </div>
        <ProTable ref="pendingRef" :columns="pendingColumns" :fetch="fetchPending" actions :action-width="150"
          storage-key="hms-cols-invoice-pending" page-code="/invoice" hide-export @load-error="onLoadError">
          <template #col-receivable="{ row }">{{ money(row.receivable) }}</template>
          <template #col-paid="{ row }"><span class="inv-amt">{{ money(row.paid) }}</span></template>
          <template #col-invoiceType="{ row }">
            <el-tag size="small" :type="row.invoiceType === '单位' ? 'primary' : 'info'">{{ row.invoiceType }}</el-tag>
          </template>
          <template #toolbar>
            <el-button :icon="Plus" @click="openByNo">按体检号开票</el-button>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" @click="openIssue(row)">开票</el-button>
            <el-button link @click="openIssue(row)">改抬头</el-button>
          </template>
        </ProTable>
      </el-tab-pane>

      <el-tab-pane label="发票台账" name="ledger">
        <div class="inv-bar">
          <el-radio-group v-model="ledgerStatus" @change="reloadLedger">
            <el-radio-button value="">全部</el-radio-button>
            <el-radio-button value="ISSUED">已开票</el-radio-button>
            <el-radio-button value="RED">已红冲</el-radio-button>
          </el-radio-group>
          <div class="inv-filters">
            <el-input v-model="ledgerKeyword" placeholder="票号 / 抬头 / 体检号 / 姓名" style="width:240px"
              @keyup.enter="reloadLedger" @clear="reloadLedger" />
            <el-date-picker v-model="ledgerRange" type="daterange" value-format="YYYY-MM-DD"
              start-placeholder="开票起" end-placeholder="开票止" style="width:250px" @change="reloadLedger" />
            <el-button :icon="Refresh" @click="reloadLedger">刷新</el-button>
            <el-button :icon="Download" @click="exportTab('ledger')">导出</el-button>
          </div>
        </div>
        <ProTable ref="ledgerRef" :columns="ledgerColumns" :fetch="fetchLedger" actions :action-width="170"
          storage-key="hms-cols-invoice-ledger" page-code="/invoice" hide-export @load-error="onLoadError">
          <template #col-amount="{ row }">{{ money(row.amount) }}</template>
          <template #col-statusText="{ row }">
            <el-tag size="small" :type="row.status === 'RED' ? 'danger' : row.status === 'ISSUED' ? 'success' : 'info'">
              {{ row.statusText }}
            </el-tag>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button v-if="row.status === 'ISSUED'" link type="danger" @click="openRed(row)">红冲</el-button>
          </template>
        </ProTable>
      </el-tab-pane>
    </el-tabs>

    <!-- 开票 -->
    <el-dialog v-model="issueOpen" :title="`开具发票 · ${issue.no || ''}`" width="470px" :close-on-click-modal="false">
      <div class="is-head">
        <span class="is-name">{{ issue.name }}</span>
        <span class="is-sub">实收 {{ money(issue.paid) }}</span>
      </div>
      <el-form label-position="top" class="inv-form">
        <el-form-item label="开票通道">
          <el-select v-model="form.provider" style="width:100%">
            <el-option v-for="p in providers" :key="p.value" :value="p.value"
              :label="p.ready ? p.label : `${p.label}（未接入）`" :disabled="!p.ready" />
          </el-select>
        </el-form-item>
        <el-form-item label="票据介质">
          <el-radio-group v-model="form.invoiceKind">
            <el-radio-button value="电子">电子发票</el-radio-button>
            <el-radio-button value="纸质">纸质发票</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="抬头类型">
          <el-radio-group v-model="form.invoiceType" @change="onType">
            <el-radio-button value="个人">个人</el-radio-button>
            <el-radio-button value="单位">单位</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="发票抬头" :required="form.invoiceType === '单位'">
          <el-input v-model="form.title" :placeholder="form.invoiceType === '单位' ? '单位全称' : '个人姓名（可空）'" />
        </el-form-item>
        <el-form-item v-if="form.invoiceType === '单位'" label="纳税人识别号">
          <el-input v-model="form.taxNo" placeholder="统一社会信用代码 / 税号" />
        </el-form-item>
        <el-form-item label="接收邮箱">
          <el-input v-model="form.email" placeholder="电子发票推送邮箱（可空）" />
        </el-form-item>
        <el-form-item label="开票金额">
          <el-input-number v-model="form.amount" :min="0" :max="Number(issue.paid || 0)" :precision="2"
            :controls="false" style="width:100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="inv-foot">
          <el-button @click="issueOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitIssue">确认开票</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 红冲 -->
    <el-dialog v-model="redOpen" title="发票红冲" width="470px" :close-on-click-modal="false">
      <div class="is-head">
        <span class="is-name">{{ redRow.invoiceNo }}</span>
        <span class="is-sub">{{ redRow.title || redRow.name }} · {{ money(redRow.amount) }}</span>
      </div>
      <el-form label-position="top" class="inv-form">
        <el-form-item label="红冲原因" required>
          <el-input v-model="redForm.reason" type="textarea" :rows="3" placeholder="如：抬头开错 / 金额有误，需重开" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="inv-foot">
          <el-button @click="redOpen = false">取消</el-button>
          <el-button type="danger" :loading="saving" @click="submitRed">确认红冲</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 台账详情 -->
    <el-drawer v-model="detailOpen" :title="`发票详情 · ${detail.no || ''}`" size="520px">
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="体检号">{{ detail.no }}</el-descriptions-item>
        <el-descriptions-item label="姓名">{{ detail.name }}</el-descriptions-item>
        <el-descriptions-item label="抬头类型">{{ detail.invoiceType }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ detail.statusText }}</el-descriptions-item>
        <el-descriptions-item label="抬头" :span="2">{{ detail.title || '—' }}</el-descriptions-item>
        <el-descriptions-item label="税号" :span="2">{{ detail.taxNo || '—' }}</el-descriptions-item>
        <el-descriptions-item label="开票金额">{{ money(detail.amount) }}</el-descriptions-item>
        <el-descriptions-item label="实收">{{ money(detail.paid) }}</el-descriptions-item>
        <el-descriptions-item label="票据介质">{{ detail.invoiceKind }}</el-descriptions-item>
        <el-descriptions-item label="开票通道">{{ detail.provider || '—' }}</el-descriptions-item>
        <el-descriptions-item label="发票号码" :span="2">{{ detail.invoiceNo || '—' }}</el-descriptions-item>
        <el-descriptions-item label="发票代码">{{ detail.invoiceCode || '—' }}</el-descriptions-item>
        <el-descriptions-item label="开票日期">{{ detail.invoiceDate || '—' }}</el-descriptions-item>
        <el-descriptions-item label="开票人">{{ detail.issuedBy || '—' }}</el-descriptions-item>
        <el-descriptions-item label="开票时间">{{ detail.issuedAt || '—' }}</el-descriptions-item>
        <el-descriptions-item label="邮箱" :span="2">{{ detail.email || '—' }}</el-descriptions-item>
        <el-descriptions-item v-if="detail.status === 'RED'" label="红字票号" :span="2">{{ detail.redInvoiceNo || '—' }}</el-descriptions-item>
        <el-descriptions-item v-if="detail.status === 'RED'" label="红冲人">{{ detail.redBy || '—' }}</el-descriptions-item>
        <el-descriptions-item v-if="detail.status === 'RED'" label="红冲时间">{{ detail.redAt || '—' }}</el-descriptions-item>
        <el-descriptions-item v-if="detail.status === 'RED'" label="红冲原因" :span="2">{{ detail.redReason || '—' }}</el-descriptions-item>
      </el-descriptions>
    </el-drawer>

    <!-- 按体检号开票 -->
    <el-dialog v-model="byNoOpen" title="按体检号开票" width="470px" :close-on-click-modal="false">
      <el-form label-position="top" class="inv-form">
        <el-form-item label="体检号" required>
          <el-input v-model="byNo" placeholder="输入体检号后回车" @keyup.enter="goByNo" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="inv-foot">
          <el-button @click="byNoOpen = false">取消</el-button>
          <el-button type="primary" @click="goByNo">读取并开票</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const operator = computed(() => store.userInfo?.realName || store.userInfo?.username || '收费员')

const tab = ref('pending')
const pendingRef = ref()
const ledgerRef = ref()
const kpi = reactive({ pendingCount: 0, issued: 0, red: 0, todayAmount: 0, todayCount: 0 })
const providers = ref([])
const readyLabels = computed(() => (providers.value || []).filter((p) => p.ready).map((p) => p.label).join('、') || '—')

const pendingKeyword = ref('')
const ledgerKeyword = ref('')
const ledgerStatus = ref('')
const ledgerRange = ref(null)

const issueOpen = ref(false)
const issue = ref({})
const form = reactive({})
const redOpen = ref(false)
const redRow = ref({})
const redForm = reactive({ reason: '' })
const detailOpen = ref(false)
const detail = ref({})
const byNoOpen = ref(false)
const byNo = ref('')
const saving = ref(false)

const pendingColumns = [
  { prop: 'no', label: '体检号', width: 160 },
  { prop: 'name', label: '姓名', width: 96 },
  { prop: 'unit', label: '单位', minWidth: 150 },
  { prop: 'pkgName', label: '套餐', minWidth: 160 },
  { prop: 'receivable', label: '应收', width: 94, align: 'right' },
  { prop: 'paid', label: '实收', width: 94, align: 'right' },
  { prop: 'invoiceType', label: '抬头类型', width: 94 },
  { prop: 'title', label: '已录抬头', minWidth: 150 },
  { prop: 'taxNo', label: '税号', minWidth: 160 }
]

const ledgerColumns = [
  { prop: 'no', label: '体检号', width: 156 },
  { prop: 'name', label: '姓名', width: 92 },
  { prop: 'title', label: '抬头', minWidth: 170 },
  { prop: 'taxNo', label: '税号', minWidth: 160 },
  { prop: 'amount', label: '开票金额', width: 100, align: 'right' },
  { prop: 'invoiceKind', label: '介质', width: 78 },
  { prop: 'invoiceNo', label: '发票号码', width: 172 },
  { prop: 'statusText', label: '状态', width: 92 },
  { prop: 'provider', label: '通道', width: 86 },
  { prop: 'issuedBy', label: '开票人', width: 92 },
  { prop: 'issuedAt', label: '开票时间', width: 152 },
  { prop: 'redReason', label: '红冲原因', minWidth: 150 }
]

function money(v) { return Number(v || 0).toFixed(2) }
/* 顶部「导出」：待开票 / 发票台账各一个，导出当前页签表格 */
function exportTab (which) {
  const t = which === 'ledger' ? ledgerRef.value : pendingRef.value
  if (t && t.doExport) t.doExport()
  else ElMessage.warning('表格还没准备好')
}

function onLoadError(e) { ElMessage.error('加载失败：' + (e?.message || e)) }

function fetchPending(params) {
  return fetchList('/admin/v2/invoice/pending', {
    pageNum: params.pageNum, pageSize: params.pageSize, keyword: pendingKeyword.value || undefined
  }, [])
}
function fetchLedger(params) {
  return fetchList('/admin/v2/invoice/list', {
    pageNum: params.pageNum, pageSize: params.pageSize,
    keyword: ledgerKeyword.value || undefined,
    status: ledgerStatus.value || undefined,
    dateFrom: ledgerRange.value?.[0],
    dateTo: ledgerRange.value?.[1]
  }, [])
}
function reloadPending() { pendingRef.value?.load() }
function reloadLedger() { ledgerRef.value?.load() }
function onTabChange() {
  if (tab.value === 'ledger') reloadLedger()
  else reloadPending()
}

async function loadSummary() {
  const d = await safeCall(request.get('/admin/v2/invoice/summary', { silent: true }), null)
  if (!d) return
  Object.assign(kpi, {
    pendingCount: d.pendingCount || 0, issued: d.issued || 0, red: d.red || 0,
    todayAmount: d.todayAmount || 0, todayCount: d.todayCount || 0
  })
}
async function loadProviders() {
  const d = await safeCall(request.get('/admin/v2/invoice/providers', { silent: true }), null)
  if (Array.isArray(d)) providers.value = d
}
function refreshAll() {
  loadSummary()
  if (tab.value === 'ledger') reloadLedger()
  else reloadPending()
}

function onType() {
  if (form.invoiceType === '个人' && !form.title) form.title = issue.value.name || ''
}

async function openIssue(row) {
  issue.value = { ...row }
  Object.keys(form).forEach((k) => delete form[k])
  Object.assign(form, {
    provider: 'LOCAL',
    invoiceKind: '电子',
    invoiceType: row.invoiceType || (row.title ? '单位' : '个人'),
    title: row.title || (row.invoiceType === '单位' ? row.unit || '' : row.name || ''),
    taxNo: row.taxNo || '',
    email: row.email || '',
    amount: Number(row.paid || 0)
  })
  issueOpen.value = true
}

async function submitIssue() {
  if (form.invoiceType === '单位' && !form.title?.trim()) return ElMessage.warning('单位抬头必填')
  if (!(Number(form.amount) > 0)) return ElMessage.warning('开票金额必须大于 0')
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/invoice/issue', {
      no: issue.value.no, operator: operator.value,
      provider: form.provider, invoiceKind: form.invoiceKind, invoiceType: form.invoiceType,
      title: form.title, taxNo: form.taxNo, email: form.email, amount: Number(form.amount)
    }))
    if (!r) return
    ElMessage.success(`已开票 ${r.invoiceNo}${r.message ? '（' + r.message + '）' : ''}`)
    issueOpen.value = false
    refreshAll()
  } finally {
    saving.value = false
  }
}

function openByNo() {
  byNo.value = ''
  byNoOpen.value = true
}
async function goByNo() {
  const no = (byNo.value || '').trim()
  if (!no) return ElMessage.warning('请先输入体检号')
  const d = await safeCall(request.get('/admin/v2/invoice/detail', { params: { no }, silent: true }), null)
  if (d?.status === 'ISSUED') return ElMessage.warning(`该体检号已开票（${d.invoiceNo}），需先红冲`)
  byNoOpen.value = false
  await openIssue({
    no, name: d?.name || '', invoiceType: d?.invoiceType || '个人', title: d?.title || '',
    taxNo: d?.taxNo || '', email: d?.email || '', paid: d?.paid || 0
  })
}

function openRed(row) {
  redRow.value = { ...row }
  redForm.reason = ''
  redOpen.value = true
}
async function submitRed() {
  if (!redForm.reason?.trim()) return ElMessage.warning('红冲原因必填')
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/invoice/red', {
      no: redRow.value.no, reason: redForm.reason, operator: operator.value
    }))
    if (!r) return
    ElMessage.success(`已红冲，红字票号 ${r.redInvoiceNo}`)
    redOpen.value = false
    ledgerStatus.value = 'RED'
    refreshAll()
  } finally {
    saving.value = false
  }
}

async function openDetail(row) {
  const d = await safeCall(request.get('/admin/v2/invoice/detail', { params: { no: row.no }, silent: true }), null)
  detail.value = d || row
  detailOpen.value = true
}

onMounted(() => {
  loadSummary()
  loadProviders()
})
</script>

<style scoped lang="scss">
.inv-kpis { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 10px; }
.kpi {
  flex: 0 0 auto; min-width: 126px; padding: 9px 14px; border-radius: 12px; background: #fff;
  border: 1px solid #eef1f5; display: flex; flex-direction: column; gap: 2px;
}
.kpi .kv { font-size: 22px; font-weight: 700; color: #22384a; line-height: 1.2; }
.kpi .kl { font-size: 12.5px; color: #6b7280; }
.kpi.danger .kv { color: #dd4a3a; }
.kpi-note {
  flex: 1 1 300px; display: flex; align-items: center; font-size: 12.5px; color: #6b7280;
  padding: 8px 14px; background: #fff; border: 1px dashed #e3e8ee; border-radius: 12px; line-height: 1.6;
}
.inv-tabs :deep(.el-tabs__header) { margin-bottom: 6px; }
.inv-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 8px; }
.inv-filters { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.inv-amt { color: #0f766e; font-weight: 600; }
.is-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 10px; }
.is-name { font-size: 13.5px; font-weight: 700; color: #22384a; }
.is-sub { font-size: 12.5px; color: #6b7280; }
.inv-form :deep(.el-form-item) { position: relative; padding-top: 12px; margin-bottom: 12px; }
.inv-form :deep(.el-form-item__content) { position: relative; }
.inv-form :deep(.ff-lb-top) {
  position: absolute; left: 9px; top: -1px; transform: translateY(-50%); z-index: 6;
  padding: 0 5px; font-size: 10.5px; font-weight: 600; color: #1668dc; background: #fff;
  border-radius: 3px; white-space: nowrap;
}
.inv-form :deep(.el-form-item__label) { font-size: 10.5px; font-weight: 600; color: #1668dc; padding-bottom: 2px; }
.inv-foot { display: flex; justify-content: flex-end; gap: 8px; }
.inv-foot :deep(.el-button--primary) { background: #0f766e; border-color: #0f766e; }
.inv-foot :deep(.el-button--primary:hover) { background: #0d6760; border-color: #0d6760; }
</style>
