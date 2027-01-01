<template>
  <div class="page sft">
    <div class="sft-kpis">
      <div class="kpi shift" :class="{ on: !!current.id }">
        <span class="kv">{{ current.id ? current.shiftNo : '未开班' }}</span>
        <span class="kl">{{ current.id ? `${current.cashier} · ${current.startAt} 开班` : '收款会自动开班，也可手动开班' }}</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ money(daily.net) }}</span>
        <span class="kl">今日净收（{{ daily.date || '—' }}）</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ money(daily.flowCash) }}</span>
        <span class="kl">今日现金流水</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ money(daily.shiftCash) }}</span>
        <span class="kl">今日各班现金应有合计</span>
      </div>
      <div class="kpi" :class="diffHot">
        <span class="kv">{{ money(daily.cashDiff) }}</span>
        <span class="kl">流水与班结现金差额（应为 0）</span>
      </div>
    </div>

    <div class="sft-bar">
      <el-date-picker v-model="day" type="date" value-format="YYYY-MM-DD" placeholder="日结日期"
        style="width:170px" @change="loadDaily" />
      <el-radio-group v-model="status" @change="reload">
        <el-radio-button value="">全部</el-radio-button>
        <el-radio-button value="OPEN">进行中</el-radio-button>
        <el-radio-button value="CLOSED">已关班</el-radio-button>
      </el-radio-group>
      <div class="sft-filters">
        <el-input v-model="cashier" placeholder="收银员" style="width:170px" @keyup.enter="reload" @clear="reload" />
        <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
        <el-button :icon="Download" @click="exportTab">导出</el-button>
        <el-button type="primary" :icon="Plus" :disabled="!!current.id" @click="openStart">开班</el-button>
        <el-button type="warning" :disabled="!current.id" @click="openClose(current)">关班对账</el-button>
      </div>
    </div>

    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" actions :action-width="150"
      storage-key="hms-cols-shift" page-code="/shift" hide-export @load-error="onLoadError">
      <template #col-statusText="{ row }">
        <el-tag size="small" :type="row.status === 'OPEN' ? 'success' : 'info'">{{ row.statusText }}</el-tag>
      </template>
      <template #col-cashShould="{ row }">{{ money(row.cashShould) }}</template>
      <template #col-cashActual="{ row }">
        <span v-if="row.cashActual == null" class="sft-mute">未盘</span>
        <span v-else>{{ money(row.cashActual) }}</span>
      </template>
      <template #col-diff="{ row }">
        <span v-if="row.diff == null" class="sft-mute">—</span>
        <span v-else :class="Math.abs(Number(row.diff)) > 0.009 ? 'sft-bad' : 'sft-ok'">{{ money(row.diff) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row)">明细</el-button>
        <el-button v-if="row.status === 'OPEN'" link type="warning" @click="openClose(row)">关班</el-button>
      </template>
    </ProTable>

    <!-- 开班 -->
    <el-dialog v-model="startOpen" title="开班" width="470px" :close-on-click-modal="false">
      <el-form label-position="top" class="sft-form">
        <el-form-item label="收银员" required>
          <el-input v-model="startForm.cashier" placeholder="当班收费员姓名" />
        </el-form-item>
        <el-form-item label="备用金（开班现金）">
          <el-input-number v-model="startForm.openingCash" :min="0" :precision="2" :controls="false" style="width:100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="sft-foot">
          <el-button @click="startOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitStart">开班</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 关班对账：应有一律由后端按流水重算，这里只填实盘 -->
    <el-dialog v-model="closeOpen" title="关班对账" width="470px" :close-on-click-modal="false">
      <div class="cl-head">
        <span class="cl-no">{{ closeRow.shiftNo }}</span>
        <span class="cl-sub">{{ closeRow.cashier }}</span>
      </div>
      <div class="cl-grid">
        <div class="cg"><i>备用金</i><b>{{ money(closeRow.openingCash) }}</b></div>
        <div class="cg"><i>现金收</i><b>{{ money(closeRow.cashIn) }}</b></div>
        <div class="cg"><i>现金退</i><b class="danger">{{ money(closeRow.cashOut) }}</b></div>
        <div class="cg hi"><i>现金应有</i><b>{{ money(closeRow.cashShould) }}</b></div>
      </div>
      <el-form label-position="top" class="sft-form">
        <el-form-item label="实盘现金" required>
          <el-input-number v-model="closeForm.cashActual" :min="0" :precision="2" :controls="false" style="width:100%" />
        </el-form-item>
        <div class="cl-diff">
          长短款：
          <b :class="Math.abs(closeDiff) > 0.009 ? 'sft-bad' : 'sft-ok'">{{ money(closeDiff) }}</b>
          <span class="sft-mute">（实盘 - 应有，正为长款，负为短款）</span>
        </div>
        <el-form-item label="长短款说明">
          <el-input v-model="closeForm.remark" type="textarea" :rows="2" placeholder="有长短款时必须说明原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="sft-foot">
          <el-button @click="closeOpen = false">取消</el-button>
          <el-button type="warning" :loading="saving" @click="submitClose">确认关班</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 班次明细 -->
    <el-drawer v-model="detailOpen" :title="`班次明细 · ${detail.shiftNo || ''}`" size="620px">
      <div class="dt-head">
        <el-tag :type="detail.status === 'OPEN' ? 'success' : 'info'">{{ detail.statusText }}</el-tag>
        <span class="dt-time">{{ detail.startAt }} → {{ detail.endAt || '进行中' }}</span>
      </div>
      <div class="cl-grid">
        <div class="cg"><i>备用金</i><b>{{ money(detail.openingCash) }}</b></div>
        <div class="cg"><i>现金收</i><b>{{ money(detail.cashIn) }}</b></div>
        <div class="cg"><i>现金退</i><b class="danger">{{ money(detail.cashOut) }}</b></div>
        <div class="cg hi"><i>现金应有</i><b>{{ money(detail.cashShould) }}</b></div>
        <div class="cg"><i>实盘</i><b>{{ detail.cashActual == null ? '未盘' : money(detail.cashActual) }}</b></div>
        <div class="cg"><i>长短款</i><b :class="Math.abs(Number(detail.diff || 0)) > 0.009 ? 'sft-bad' : 'sft-ok'">{{ money(detail.diff) }}</b></div>
      </div>

      <h4 class="dt-h4">渠道汇总（实时）</h4>
      <el-table :data="detail.channelsLive || []" size="small" border>
        <el-table-column prop="channel" label="支付方式" width="120" />
        <el-table-column label="金额" width="120" align="right">
          <template #default="{ row }">{{ money(row.amount) }}</template>
        </el-table-column>
        <el-table-column prop="count" label="笔数" width="80" align="right" />
      </el-table>
      <el-empty v-if="!(detail.channelsLive || []).length" description="本班暂无收款" :image-size="60" />

      <h4 class="dt-h4">班内流水（{{ (detail.flows || []).length }} 笔）</h4>
      <el-table :data="detail.flows || []" size="small" border max-height="320">
        <el-table-column prop="no" label="体检号" width="150" />
        <el-table-column prop="channel" label="方式" width="90" />
        <el-table-column label="金额" width="100" align="right">
          <template #default="{ row }">
            <span :class="row.isRefund ? 'sft-bad' : 'sft-ok'">{{ money(row.amount) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="tradeNo" label="流水号" min-width="110" />
        <el-table-column prop="payTime" label="时间" width="150" />
        <el-table-column label="操作" width="80" align="center">
          <template #default="{ row }">
            <el-button v-if="!row.isRefund" link type="primary" @click="reprint(row.payId)">重打</el-button>
            <span v-else class="sft-mute">退款</span>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!(detail.flows || []).length" description="本班暂无流水" :image-size="60" />
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const operator = computed(() => store.userInfo?.realName || store.userInfo?.username || '收费员')

const tableRef = ref()
const day = ref('')
const status = ref('')
const cashier = ref('')
const current = ref({})
const daily = reactive({ date: '', net: 0, flowCash: 0, shiftCash: 0, cashDiff: 0, income: 0, refund: 0 })

const startOpen = ref(false)
const startForm = reactive({ cashier: '', openingCash: 0 })
const closeOpen = ref(false)
const closeRow = ref({})
const closeForm = reactive({ cashActual: 0, remark: '' })
const detailOpen = ref(false)
const detail = ref({})
const saving = ref(false)

const columns = [
  { prop: 'shiftNo', label: '班次号', width: 150 },
  { prop: 'cashier', label: '收银员', width: 110 },
  { prop: 'statusText', label: '状态', width: 92 },
  { prop: 'startAt', label: '开班时间', width: 152 },
  { prop: 'endAt', label: '关班时间', width: 152 },
  { prop: 'openingCash', label: '备用金', width: 96, align: 'right' },
  { prop: 'cashIn', label: '现金收', width: 96, align: 'right' },
  { prop: 'cashOut', label: '现金退', width: 96, align: 'right' },
  { prop: 'cashShould', label: '现金应有', width: 104, align: 'right' },
  { prop: 'cashActual', label: '实盘', width: 100, align: 'right' },
  { prop: 'diff', label: '长短款', width: 100, align: 'right' },
  { prop: 'orderCount', label: '收款笔数', width: 96, align: 'right' },
  { prop: 'refundCount', label: '退款笔数', width: 96, align: 'right' },
  { prop: 'remark', label: '备注', minWidth: 150 }
]

function money(v) { return Number(v || 0).toFixed(2) }
/* 顶部「导出」：导出班次列表当前页 */
function exportTab () {
  if (tableRef.value && tableRef.value.doExport) tableRef.value.doExport()
  else ElMessage.warning('表格还没准备好')
}

function onLoadError(e) { ElMessage.error('加载失败：' + (e?.message || e)) }
const diffHot = computed(() => (Math.abs(Number(daily.cashDiff || 0)) > 0.009 ? 'hot' : ''))
const closeDiff = computed(() => Number(closeForm.cashActual || 0) - Number(closeRow.value.cashShould || 0))

function fetch(params) {
  return fetchList('/admin/v2/cashier/shift/list', {
    pageNum: params.pageNum, pageSize: params.pageSize,
    cashier: cashier.value || undefined,
    status: status.value || undefined,
    dateFrom: day.value || undefined,
    dateTo: day.value || undefined
  }, [])
}
function reload() { tableRef.value?.load() }

async function loadCurrent() {
  const d = await safeCall(request.get('/admin/v2/cashier/shift/current', { silent: true }), null)
  current.value = d || {}
}
async function loadDaily() {
  const d = await safeCall(request.get('/admin/v2/cashier/shift/daily', {
    params: day.value ? { date: day.value } : {}, silent: true
  }), null)
  if (!d) return
  Object.assign(daily, {
    date: d.date, income: d.income, refund: d.refund, net: d.net,
    flowCash: d.flowCash, shiftCash: d.shiftCash, cashDiff: d.cashDiff
  })
  if (!day.value && d.date) day.value = d.date
}
function refreshAll() { loadCurrent(); loadDaily(); reload() }

function openStart() {
  startForm.cashier = operator.value
  startForm.openingCash = 0
  startOpen.value = true
}
async function submitStart() {
  if (!startForm.cashier?.trim()) return ElMessage.warning('收银员必填')
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/cashier/shift/open', {
      cashier: startForm.cashier, openingCash: Number(startForm.openingCash || 0), operator: operator.value
    }))
    if (!r) return
    ElMessage.success(`已开班 ${r.shiftNo}`)
    startOpen.value = false
    refreshAll()
  } finally {
    saving.value = false
  }
}

async function openClose(row) {
  // 关班前拉一次明细，拿后端算的现金应有，避免用列表快照里的旧值
  const d = row?.id
    ? await safeCall(request.get('/admin/v2/cashier/shift/detail', { params: { id: row.id }, silent: true }), null)
    : null
  closeRow.value = d || row || {}
  closeForm.cashActual = Number(closeRow.value.cashShould || 0)
  closeForm.remark = ''
  closeOpen.value = true
}
async function submitClose() {
  if (Math.abs(closeDiff.value) > 0.009 && !closeForm.remark?.trim()) {
    return ElMessage.warning('有长短款时必须填写说明')
  }
  const ok = await ElMessageBox.confirm(
    `确认关班 ${closeRow.value.shiftNo}？现金应有 ${money(closeRow.value.cashShould)}，实盘 ${money(closeForm.cashActual)}，长短款 ${money(closeDiff.value)}。关班后本班不再接收收款。`,
    '关班确认', { type: 'warning', confirmButtonText: '确认关班', cancelButtonText: '再核对' }
  ).catch(() => false)
  if (!ok) return
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/cashier/shift/close', {
      id: closeRow.value.id, cashActual: Number(closeForm.cashActual || 0),
      remark: closeForm.remark, operator: operator.value
    }))
    if (!r) return
    ElMessage.success(`已关班 ${r.shiftNo}，长短款 ${money(r.diff)}`)
    closeOpen.value = false
    refreshAll()
  } finally {
    saving.value = false
  }
}

async function openDetail(row) {
  const d = await safeCall(request.get('/admin/v2/cashier/shift/detail', { params: { id: row.id }, silent: true }), null)
  if (!d) return
  detail.value = d
  detailOpen.value = true
}

function reprint(payId) {
  request.get('/admin/v2/cashier/receipt', { params: { payId }, silent: true }).then((d) => {
    if (!d) return
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>收费票据重打</title>
    <style>body{font-family:"Microsoft YaHei";padding:10px;font-size:12px}h1{font-size:15px;text-align:center}
    table{width:100%;border-collapse:collapse}td{padding:3px 0}td.k{width:82px;color:#555}td.v{font-weight:600}
    .big{font-size:16px}.foot{margin-top:8px;font-size:11px;color:#444}</style></head><body>
    <h1>体检收费票据（重打）</h1>
    <table>
      <tr><td class="k">体检号</td><td class="v">${d.no || ''}</td></tr>
      <tr><td class="k">姓名</td><td class="v">${d.name || ''}</td></tr>
      <tr><td class="k">单位</td><td class="v">${d.unit || '个人'}</td></tr>
      <tr><td class="k">套餐</td><td class="v">${d.pkgName || ''}</td></tr>
      <tr><td class="k">本次实收</td><td class="v"><span class="big">￥${money(d.amount)}</span></td></tr>
      <tr><td class="k">支付方式</td><td class="v">${d.channel || ''}</td></tr>
    </table>
    <div class="foot">收费员：${d.cashier || ''}　收款时间：${d.payTime || ''}</div>
    </body></html>`
    const iframe = document.createElement('iframe')
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
    document.body.appendChild(iframe)
    const doc = iframe.contentWindow.document
    doc.open(); doc.write(html); doc.close()
    setTimeout(() => {
      try { iframe.contentWindow.focus(); iframe.contentWindow.print() } catch (e) { /* 取消打印 */ }
      setTimeout(() => iframe.remove(), 1500)
    }, 350)
  })
}

onMounted(() => {
  loadCurrent()
  loadDaily()
})
</script>

<style scoped lang="scss">
.sft-kpis { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 10px; }
.kpi {
  flex: 0 0 auto; min-width: 132px; padding: 9px 14px; border-radius: 12px; background: #fff;
  border: 1px solid #eef1f5; display: flex; flex-direction: column; gap: 2px;
}
.kpi .kv { font-size: 20px; font-weight: 700; color: #22384a; line-height: 1.25; }
.kpi .kl { font-size: 12px; color: #6b7280; }
.kpi.hot { border-color: #f3c8c1; background: #fdf7f6; }
.kpi.hot .kv { color: #dd4a3a; }
.kpi.shift { flex: 1 1 240px; }
.kpi.shift.on { border-color: #b7e3dd; background: #f4fbf9; }
.kpi.shift .kv { font-size: 16px; color: #0f766e; }

.sft-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 8px; }
.sft-filters { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.sft-mute { color: #8b98a5; font-size: 12px; }
.sft-ok { color: #0f766e; font-weight: 600; }
.sft-bad { color: #dd4a3a; font-weight: 700; }

.cl-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 8px; }
.cl-no { font-size: 13.5px; font-weight: 700; color: #22384a; }
.cl-sub { font-size: 12.5px; color: #6b7280; }
.cl-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.cl-grid .cg {
  flex: 1 1 100px; background: #f7f9fc; border: 1px solid #eef1f5; border-radius: 10px; padding: 6px 10px;
  display: flex; flex-direction: column;
}
.cl-grid .cg i { font-style: normal; font-size: 11.5px; color: #6b7280; }
.cl-grid .cg b { font-size: 15px; color: #22384a; }
.cl-grid .cg.hi { background: #f4fbf9; border-color: #b7e3dd; }
.cl-grid .cg.hi b { color: #0f766e; }
.cl-grid .cg b.danger { color: #dd4a3a; }
.cl-diff { font-size: 12.5px; color: #4b5563; margin: -4px 0 10px; }
.cl-diff b { font-size: 15px; }
.cl-diff .sft-mute { margin-left: 6px; }

.dt-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.dt-time { font-size: 12.5px; color: #6b7280; }
.dt-h4 { margin: 14px 0 8px; font-size: 13.5px; color: #22384a; }

.sft-form :deep(.el-form-item) { position: relative; padding-top: 12px; margin-bottom: 12px; }
.sft-form :deep(.el-form-item__content) { position: relative; }
.sft-form :deep(.ff-lb-top) {
  position: absolute; left: 9px; top: -1px; transform: translateY(-50%); z-index: 6;
  padding: 0 5px; font-size: 10.5px; font-weight: 600; color: #1668dc; background: #fff;
  border-radius: 3px; white-space: nowrap;
}
.sft-form :deep(.el-form-item__label) { font-size: 10.5px; font-weight: 600; color: #1668dc; padding-bottom: 2px; }
.sft-foot { display: flex; justify-content: flex-end; gap: 8px; }
.sft-foot :deep(.el-button--primary) { background: #0f766e; border-color: #0f766e; }
.sft-foot :deep(.el-button--primary:hover) { background: #0d6760; border-color: #0d6760; }
</style>
