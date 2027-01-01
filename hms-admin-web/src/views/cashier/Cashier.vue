<template>
  <div class="page csh">
    <!-- 顶部 KPI：今日实收 / 退款 / 净收 与待收费池子 -->
    <div class="csh-kpis">
      <div class="kpi">
        <span class="kv">{{ money(kpi.income) }}</span>
        <span class="kl">今日实收（{{ kpi.incomeCount || 0 }} 笔）</span>
      </div>
      <div class="kpi danger">
        <span class="kv">{{ money(kpi.refund) }}</span>
        <span class="kl">今日退款（{{ kpi.refundCount || 0 }} 笔）</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ money(kpi.net) }}</span>
        <span class="kl">净收</span>
      </div>
      <div class="kpi" :class="{ hot: kpi.unpaidCount > 0 }">
        <span class="kv">{{ kpi.unpaidCount || 0 }}</span>
        <span class="kl">待收费人数</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ money(kpi.unpaidAmount) }}</span>
        <span class="kl">待收金额</span>
      </div>
      <div class="kpi shift" :class="{ on: !!shift.id }">
        <span class="kv">{{ shift.id ? shift.shiftNo : '未开班' }}</span>
        <span class="kl">{{ shift.id ? `当班 ${shift.cashier} · 现金应有 ${money(shift.cashShould)}` : '收款时自动开班' }}</span>
      </div>
    </div>

    <el-tabs v-model="tab" class="csh-tabs" @tab-change="onTabChange">
      <!-- ==================== 收费 ==================== -->
      <el-tab-pane label="收费" name="pay">
        <div class="csh-bar">
          <el-radio-group v-model="payStatus" @change="reloadPay">
            <el-radio-button value="">全部</el-radio-button>
            <el-radio-button value="UNPAID">未收费</el-radio-button>
            <el-radio-button value="PART">部分收费</el-radio-button>
            <el-radio-button value="PAID">已收满</el-radio-button>
          </el-radio-group>
          <div class="csh-filters">
            <el-input v-model="keyword" placeholder="体检号 / 姓名 / 手机" style="width:210px"
              @keyup.enter="reloadPay" @clear="reloadPay" />
            <el-date-picker v-model="dateRange" type="daterange" value-format="YYYY-MM-DD"
              start-placeholder="登记起" end-placeholder="登记止" style="width:250px" @change="reloadPay" />
            <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
            <el-button :icon="Download" @click="exportTab('pay')">导出</el-button>
          </div>
        </div>

        <ProTable ref="payTableRef" :columns="payColumns" :fetch="fetchPay" actions :action-width="200"
          storage-key="hms-cols-cashier" page-code="/cashier" hide-export @load-error="onLoadError">
          <template #toolbar>
            <el-button :icon="Plus" @click="openByNo">按体检号收费</el-button>
          </template>
          <template #col-sex="{ row }">{{ sexText(row.sex) }}</template>
          <template #col-receivable="{ row }">{{ money(row.receivable) }}</template>
          <template #col-paid="{ row }"><span class="csh-paid">{{ money(row.paid) }}</span></template>
          <template #col-remain="{ row }"><span :class="{ 'csh-remain': row.remain > 0 }">{{ money(row.remain) }}</span></template>
          <template #col-payStatusText="{ row }">
            <el-tag size="small" :type="payTagType(row.payStatus)">{{ row.payStatusText }}</el-tag>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" @click="openOrder(row.no)">收费</el-button>
            <el-button link @click="openOrder(row.no)">明细</el-button>
            <el-button link :disabled="row.paid <= 0" @click="printByNo(row.no)">票据</el-button>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ==================== 退费 ==================== -->
      <el-tab-pane label="退费" name="refund">
        <div class="csh-bar">
          <el-radio-group v-model="rfStatus" @change="reloadRefund">
            <el-radio-button value="">全部</el-radio-button>
            <el-radio-button value="APPLY">待审批</el-radio-button>
            <el-radio-button value="APPROVED">待退款</el-radio-button>
            <el-radio-button value="DONE">已退款</el-radio-button>
            <el-radio-button value="REJECTED">已驳回</el-radio-button>
          </el-radio-group>
          <div class="csh-filters">
            <el-input v-model="rfKeyword" placeholder="退费单号 / 体检号 / 姓名" style="width:230px"
              @keyup.enter="reloadRefund" @clear="reloadRefund" />
            <el-button :icon="Refresh" @click="reloadRefund">刷新</el-button>
            <el-button :icon="Download" @click="exportTab('rf')">导出</el-button>
          </div>
        </div>

        <ProTable ref="rfTableRef" :columns="rfColumns" :fetch="fetchRefund" actions :action-width="180"
          storage-key="hms-cols-cashier-refund" page-code="/cashier" hide-export @load-error="onLoadError">
          <template #toolbar>
            <el-button :icon="Plus" @click="openRefund">新建退费申请</el-button>
          </template>
          <template #col-amount="{ row }"><span class="csh-refund-amt">-{{ money(row.amount) }}</span></template>
          <template #col-statusText="{ row }">
            <el-tag size="small" :type="rfTagType(row.status)">{{ row.statusText }}</el-tag>
          </template>
          <template #actions="{ row }">
            <el-button v-if="row.status === 'APPLY'" link type="primary" @click="openApprove(row)">审批</el-button>
            <el-button v-if="row.status === 'APPROVED'" link type="success" @click="openExecute(row)">退款</el-button>
            <el-button v-if="row.status === 'DONE'" link @click="printRefund(row)">凭证</el-button>
          </template>
        </ProTable>
      </el-tab-pane>
    </el-tabs>

    <!-- ==================== 收费面板 ==================== -->
    <el-drawer v-model="orderOpen" :title="`收费 · ${order.no || ''}`" size="620px" class="csh-drawer">
      <div v-if="order.no" class="od-head">
        <div class="od-name">
          {{ order.name }}
          <el-tag size="small" type="info">{{ sexText(order.sex) }}</el-tag>
          <el-tag size="small" type="info">{{ order.age ? order.age + ' 岁' : '—' }}</el-tag>
        </div>
        <div class="od-sub">{{ order.unit || '个人' }} · {{ order.pkgName || '—' }}</div>
        <div class="od-line">
          <span>登记 {{ order.registerTime }}</span>
          <span v-if="order.orderId">订单 {{ order.orderId }}</span>
        </div>
        <div class="od-amount">
          <div class="oa"><i>应收</i><b>{{ money(order.receivable) }}</b></div>
          <div class="oa"><i>已收</i><b class="ok">{{ money(order.paid) }}</b></div>
          <div class="oa"><i>待收</i><b :class="{ 'csh-remain': order.remain > 0 }">{{ money(order.remain) }}</b></div>
          <div v-if="order.refunded > 0" class="oa"><i>已退</i><b class="danger">{{ money(order.refunded) }}</b></div>
        </div>
      </div>

      <h4 class="od-h4">项目明细（{{ (order.items || []).length }} 项）</h4>
      <el-table :data="order.items || []" size="small" border max-height="220" class="od-table">
        <el-table-column prop="itemName" label="项目" min-width="150" />
        <el-table-column prop="deptName" label="科室" width="100" />
        <el-table-column prop="qty" label="数量" width="60" align="right" />
        <el-table-column label="金额" width="90" align="right">
          <template #default="{ row }">{{ money(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="检查状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.examined ? 'success' : 'info'">{{ row.examinedText }}</el-tag>
          </template>
        </el-table-column>
      </el-table>

      <template v-if="order.paid > 0">
        <h4 class="od-h4">收款流水</h4>
        <el-table :data="order.payments || []" size="small" border class="od-table">
          <el-table-column prop="channelText" label="方式" width="90" />
          <el-table-column label="金额" width="100" align="right">
            <template #default="{ row }">
              <span :class="row.amount < 0 ? 'csh-refund-amt' : ''">{{ money(row.amount) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="tradeNo" label="流水号" min-width="120" />
          <el-table-column prop="payTime" label="时间" width="150" />
          <el-table-column label="操作" width="80" align="center">
            <template #default="{ row }">
              <el-button v-if="row.amount > 0" link type="primary" @click="printByPayId(row.payId)">重打</el-button>
              <span v-else class="csh-refund-tag">退款</span>
            </template>
          </el-table-column>
        </el-table>
      </template>

      <!-- 收款区：多支付方式，合计不超待收 -->
      <div v-if="order.remain > 0" class="pay-box">
        <h4 class="od-h4">收款</h4>
        <div v-for="(p, i) in pays" :key="i" class="pay-row">
          <el-select v-model="p.channel" style="width:118px" class="pay-ch">
            <el-option v-for="c in order.channels || []" :key="c" :label="c" :value="c" />
          </el-select>
          <el-input-number v-model="p.amount" :min="0" :precision="2" :step="10" :controls="false"
            style="width:126px" class="pay-amt" />
          <el-input v-model="p.tradeNo" placeholder="第三方流水号（现金可空）" class="pay-no" />
          <el-button link type="danger" :disabled="pays.length <= 1" @click="pays.splice(i, 1)">删除</el-button>
        </div>
        <div class="pay-foot">
          <el-button link type="primary" :icon="Plus" @click="addPay">添加支付方式</el-button>
          <span class="pay-sum">合计 <b>{{ money(payTotal) }}</b> / 待收 {{ money(order.remain) }}</span>
          <el-button type="primary" :loading="paying" :disabled="payTotal <= 0" @click="submitPay">收款</el-button>
        </div>
      </div>
      <el-alert v-else-if="order.paid > 0" type="success" :closable="false" show-icon
        title="该体检号已收满，如需退款请到「退费」页签提交申请" class="od-alert" />
    </el-drawer>

    <!-- 按体检号直接收费 -->
    <el-dialog v-model="byNoOpen" title="按体检号收费" width="470px" :close-on-click-modal="false">
      <el-form label-position="top" class="csh-form">
        <el-form-item label="体检号" required>
          <el-input v-model="byNo" placeholder="输入或扫码录入体检号" @keyup.enter="goByNo" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="csh-foot">
          <el-button @click="byNoOpen = false">取消</el-button>
          <el-button type="primary" @click="goByNo">查询并收费</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 退费申请 -->
    <el-dialog v-model="rfOpen" title="新建退费申请" width="470px" :close-on-click-modal="false">
      <el-form label-position="top" class="csh-form">
        <el-form-item label="体检号" required>
          <el-input v-model="rfForm.no" placeholder="输入体检号后点「读取订单」" @keyup.enter="loadRefundOrder">
            <template #append><el-button @click="loadRefundOrder">读取订单</el-button></template>
          </el-input>
        </el-form-item>
        <div v-if="rfOrder.no" class="rf-info">
          <div class="ri"><i>姓名</i><b>{{ rfOrder.name }}</b></div>
          <div class="ri"><i>应收</i><b>{{ money(rfOrder.receivable) }}</b></div>
          <div class="ri"><i>已收</i><b>{{ money(rfOrder.paid) }}</b></div>
          <div class="ri"><i>已退</i><b>{{ money(rfOrder.refunded) }}</b></div>
          <div class="ri hi"><i>可退</i><b>{{ money(rfOrder.refundable) }}</b></div>
        </div>
        <el-form-item label="退费方式">
          <el-radio-group v-model="rfForm.refundType" @change="onRefundType">
            <el-radio-button value="ALL">全额退</el-radio-button>
            <el-radio-button value="PART">部分退</el-radio-button>
            <el-radio-button value="ITEM">按项目退</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="rfForm.refundType === 'ITEM'" label="退费项目（已检项目不可退）">
          <div class="rf-items">
            <el-checkbox v-for="it in rfOrder.items || []" :key="it.itemId" v-model="it._checked"
              :disabled="it.examined" :label="`${it.itemName}（${money(it.amount)}）${it.examined ? ' · 已检' : ''}`"
              class="rf-item" @change="calcItemAmount" />
          </div>
        </el-form-item>
        <el-form-item label="退费金额" required>
          <el-input-number v-model="rfForm.amount" :min="0" :precision="2" :controls="false" style="width:100%"
            :disabled="rfForm.refundType !== 'PART'" />
        </el-form-item>
        <el-form-item label="退费原因" required>
          <el-input v-model="rfForm.reason" type="textarea" :rows="3" placeholder="如：受检者放弃部分检查 / 单位人数变动" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="csh-foot">
          <el-button @click="rfOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitRefund">提交申请</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 退费审批 -->
    <el-dialog v-model="apOpen" title="退费审批" width="470px" :close-on-click-modal="false">
      <div class="ap-head">
        <span class="ap-no">{{ apRow.refundNo }}</span>
        <span class="ap-amt">-{{ money(apRow.amount) }}</span>
      </div>
      <el-form label-position="top" class="csh-form">
        <el-form-item label="体检号"><el-input :model-value="`${apRow.visitNo || ''} ${apRow.name || ''}`" disabled /></el-form-item>
        <el-form-item label="退费原因"><el-input :model-value="apRow.reason" type="textarea" :rows="2" disabled /></el-form-item>
        <el-form-item label="审批结论">
          <el-radio-group v-model="apForm.pass">
            <el-radio-button :value="true">同意退款</el-radio-button>
            <el-radio-button :value="false">驳回</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="审批意见">
          <el-input v-model="apForm.opinion" type="textarea" :rows="2" placeholder="如：确认未检，同意退现金" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="csh-foot">
          <el-button @click="apOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitApprove">确定</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 执行退款 -->
    <el-dialog v-model="exOpen" title="执行退款" width="470px" :close-on-click-modal="false">
      <div class="ap-head">
        <span class="ap-no">{{ exRow.refundNo }}</span>
        <span class="ap-amt">-{{ money(exRow.amount) }}</span>
      </div>
      <el-form label-position="top" class="csh-form">
        <el-form-item label="退款方式">
          <el-select v-model="exForm.channel" style="width:100%">
            <el-option v-for="c in channelsAll" :key="c" :label="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="领取人 / 经办人" required>
          <el-input v-model="exForm.payerName" placeholder="受检者本人或单位经办人姓名" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="csh-foot">
          <el-button @click="exOpen = false">取消</el-button>
          <el-button type="danger" :loading="saving" @click="submitExecute">确认退款</el-button>
        </div>
      </template>
    </el-dialog>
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

const tab = ref('pay')
const payTableRef = ref()
const rfTableRef = ref()

const kpi = reactive({ income: 0, refund: 0, net: 0, incomeCount: 0, refundCount: 0, unpaidCount: 0, unpaidAmount: 0 })
const shift = reactive({ id: null, shiftNo: '', cashier: '', cashShould: 0 })
const channelsAll = ref(['现金', '微信', '支付宝', '银行卡', 'POS', '医保', '记账'])

const payStatus = ref('UNPAID')
const keyword = ref('')
const dateRange = ref(null)
const rfStatus = ref('APPLY')
const rfKeyword = ref('')

const orderOpen = ref(false)
const order = ref({})
const pays = ref([])
const paying = ref(false)
const byNoOpen = ref(false)
const byNo = ref('')

const rfOpen = ref(false)
const rfForm = reactive({})
const rfOrder = ref({})
const apOpen = ref(false)
const apRow = ref({})
const apForm = reactive({ pass: true, opinion: '' })
const exOpen = ref(false)
const exRow = ref({})
const exForm = reactive({ channel: '现金', payerName: '' })
const saving = ref(false)

const payColumns = [
  { prop: 'no', label: '体检号', width: 158 },
  { prop: 'name', label: '姓名', width: 96 },
  { prop: 'sex', label: '性别', width: 66 },
  { prop: 'age', label: '年龄', width: 66 },
  { prop: 'unit', label: '单位', minWidth: 140 },
  { prop: 'pkgName', label: '套餐', minWidth: 160 },
  { prop: 'origin', label: '原价', width: 92, align: 'right' },
  { prop: 'discount', label: '优惠', width: 92, align: 'right' },
  { prop: 'receivable', label: '应收', width: 96, align: 'right' },
  { prop: 'paid', label: '已收', width: 96, align: 'right' },
  { prop: 'remain', label: '待收', width: 96, align: 'right' },
  { prop: 'payStatusText', label: '收费状态', width: 100 },
  { prop: 'lastPay', label: '最近收款', width: 152 },
  { prop: 'registerTime', label: '登记时间', width: 152 }
]

const rfColumns = [
  { prop: 'refundNo', label: '退费单号', width: 158 },
  { prop: 'visitNo', label: '体检号', width: 158 },
  { prop: 'name', label: '姓名', width: 96 },
  { prop: 'amount', label: '退费金额', width: 110, align: 'right' },
  { prop: 'typeText', label: '退费方式', width: 100 },
  { prop: 'statusText', label: '状态', width: 96 },
  { prop: 'reason', label: '退费原因', minWidth: 170 },
  { prop: 'applyUser', label: '申请人', width: 96 },
  { prop: 'applyAt', label: '申请时间', width: 152 },
  { prop: 'approver', label: '审批人', width: 96 },
  { prop: 'approveAt', label: '审批时间', width: 152 },
  { prop: 'approveOpinion', label: '审批意见', minWidth: 150 },
  { prop: 'cashier', label: '退款经办', width: 96 },
  { prop: 'doneAt', label: '退款时间', width: 152 }
]

function money(v) {
  const n = Number(v || 0)
  return n.toFixed(2)
}
function sexText(v) {
  const s = String(v ?? '').trim()
  if (s === '1') return '男'
  if (s === '2') return '女'
  return s || '—'
}
function payTagType(s) {
  return s === 'PAID' ? 'success' : s === 'PART' ? 'warning' : 'info'
}
function rfTagType(s) {
  return ({ APPLY: 'warning', APPROVED: 'primary', DONE: 'success', REJECTED: 'danger' })[s] || 'info'
}
/* 顶部「导出」：页面用了 hide-export，导出按钮放这里，导出当前页签表格 */
function exportTab (which) {
  const t = which === 'rf' ? rfTableRef.value : payTableRef.value
  if (t && t.doExport) t.doExport()
  else ElMessage.warning('表格还没准备好')
}

function onLoadError(e) { ElMessage.error('加载失败：' + (e?.message || e)) }

function fetchPay(params) {
  return fetchList('/admin/v2/cashier/list', {
    pageNum: params.pageNum,
    pageSize: params.pageSize,
    keyword: keyword.value || undefined,
    payStatus: payStatus.value || undefined,
    dateFrom: dateRange.value?.[0],
    dateTo: dateRange.value?.[1]
  }, [])
}
function fetchRefund(params) {
  return fetchList('/admin/v2/cashier/refund/list', {
    pageNum: params.pageNum,
    pageSize: params.pageSize,
    keyword: rfKeyword.value || undefined,
    status: rfStatus.value || undefined
  }, [])
}

function reloadPay() { payTableRef.value?.load() }
function reloadRefund() { rfTableRef.value?.load() }
function onTabChange() {
  if (tab.value === 'refund') reloadRefund()
  else reloadPay()
}

async function loadSummary() {
  const d = await safeCall(request.get('/admin/v2/cashier/summary', { silent: true }), null)
  if (!d) return
  Object.assign(kpi, {
    income: d.income, refund: d.refund, net: d.net,
    incomeCount: d.incomeCount, refundCount: d.refundCount,
    unpaidCount: d.unpaidCount, unpaidAmount: d.unpaidAmount
  })
  if (Array.isArray(d.channelsAll) && d.channelsAll.length) channelsAll.value = d.channelsAll
  const s = d.shift || null
  Object.assign(shift, {
    id: s?.id || null, shiftNo: s?.shiftNo || '', cashier: s?.cashier || '', cashShould: s?.cash_should ?? s?.cashShould ?? 0
  })
}

function refreshAll() {
  loadSummary()
  if (tab.value === 'refund') reloadRefund()
  else reloadPay()
}

// ---------- 收费面板 ----------
async function openOrder(no) {
  if (!no) return
  const d = await safeCall(request.get('/admin/v2/cashier/order', { params: { no }, silent: true }), null)
  if (!d) return
  const o = d.order || {}
  o.items = (d.items || []).map((it) => ({ ...it, channelText: '' }))
  o.payments = (d.payments || []).map((p) => ({ ...p, channelText: p.channelText || p.channel || p.payTypeText || '' }))
  o.channels = d.channels || channelsAll.value
  order.value = o
  pays.value = [{ channel: '现金', amount: Number(o.remain || 0), tradeNo: '' }]
  orderOpen.value = true
}

function openByNo() {
  byNo.value = ''
  byNoOpen.value = true
}
function goByNo() {
  const no = (byNo.value || '').trim()
  if (!no) return ElMessage.warning('请先输入体检号')
  byNoOpen.value = false
  openOrder(no)
}

function addPay() {
  const used = pays.value.reduce((s, p) => s + Number(p.amount || 0), 0)
  const left = Math.max(Number(order.value.remain || 0) - used, 0)
  pays.value.push({ channel: '微信', amount: left, tradeNo: '' })
}
const payTotal = computed(() => pays.value.reduce((s, p) => s + Number(p.amount || 0), 0))

async function submitPay() {
  const list = pays.value
    .filter((p) => Number(p.amount || 0) > 0)
    .map((p) => ({ channel: p.channel, amount: Number(p.amount), tradeNo: p.tradeNo || '' }))
  if (!list.length) return ElMessage.warning('请填写收款金额')
  if (payTotal.value - Number(order.value.remain || 0) > 0.009) {
    return ElMessage.warning(`本次收款 ${money(payTotal.value)} 超过待收 ${money(order.value.remain)}`)
  }
  paying.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/cashier/pay', {
      no: order.value.no, operator: operator.value, payments: list
    }))
    if (!r) return
    ElMessage.success(`收款 ${money(r.paid)}，待收 ${money(r.remain)}`)
    const payId = r.payments?.[0]?.payId
    await openOrder(order.value.no)
    refreshAll()
    if (payId) printByPayId(payId)
  } finally {
    paying.value = false
  }
}

// ---------- 票据打印 ----------
function printHtml(title, rows, foot) {
  const body = rows.map(([k, v]) => `<tr><td class="k">${k}</td><td class="v">${v ?? ''}</td></tr>`).join('')
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Microsoft YaHei", sans-serif; margin: 0; padding: 6px 10px; color: #111; }
    h1 { font-size: 15px; text-align: center; margin: 2px 0 4px; }
    .sub { text-align: center; font-size: 11px; color: #666; margin-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    td { padding: 3px 0; vertical-align: top; }
    td.k { width: 82px; color: #555; }
    td.v { font-weight: 600; }
    .hr { border-top: 1px dashed #999; margin: 6px 0; }
    .foot { margin-top: 8px; font-size: 11px; color: #444; line-height: 1.7; }
    .big { font-size: 15px; }
  </style></head><body>
  <h1>${title}</h1>
  <div class="sub">${foot.sub || ''}</div>
  <table>${body}</table>
  <div class="hr"></div>
  <div class="foot">${foot.lines.join('<br>')}</div>
  </body></html>`
  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(iframe)
  const doc = iframe.contentWindow.document
  doc.open(); doc.write(html); doc.close()
  setTimeout(() => {
    try { iframe.contentWindow.focus(); iframe.contentWindow.print() } catch (e) { /* 用户取消打印 */ }
    setTimeout(() => iframe.remove(), 1500)
  }, 350)
}

async function printByPayId(payId) {
  const d = await safeCall(request.get('/admin/v2/cashier/receipt', { params: { payId }, silent: true }), null)
  if (!d) return
  printHtml('体检收费票据', [
    ['票据号', `SK${String(d.payId)}`],
    ['体检号', d.no],
    ['姓名', d.name],
    ['单位', d.unit || '个人'],
    ['套餐', d.pkgName],
    ['应收', money(d.receivable)],
    ['优惠', money(d.discount)],
    ['本次实收', `<span class="big">￥${money(d.amount)}</span>`],
    ['支付方式', d.channel],
    ['第三方流水', d.tradeNo || '—']
  ], {
    sub: '收费凭证 · 重打件',
    lines: [
      `收费员：${d.cashier || '—'}　　收款时间：${d.payTime || '—'}`,
      '本票据为系统记账凭证，与税务发票配合使用'
    ]
  })
}

async function printByNo(no) {
  const d = await safeCall(request.get('/admin/v2/cashier/receipt', { params: { no }, silent: true }), null)
  if (!d) return ElMessage.info('该体检号暂无可重打的收款流水')
  printByPayId(d.payId)
}

function printRefund(row) {
  printHtml('退费凭证', [
    ['退费单号', row.refundNo],
    ['体检号', row.visitNo],
    ['姓名', row.name],
    ['退费金额', `<span class="big">￥${money(row.amount)}</span>`],
    ['退费方式', row.typeText],
    ['退款渠道', row.channel || '—'],
    ['退费原因', row.reason || '—'],
    ['申请人', `${row.applyUser || '—'} ${row.applyAt || ''}`],
    ['审批人', `${row.approver || '—'} ${row.approveAt || ''}`],
    ['经办', `${row.cashier || '—'} ${row.doneAt || ''}`]
  ], { sub: '退费凭证 · 留存联', lines: ['审批意见：' + (row.approveOpinion || '—')] })
}

// ---------- 退费申请 ----------
async function openRefund() {
  Object.keys(rfForm).forEach((k) => delete rfForm[k])
  Object.assign(rfForm, { no: '', refundType: 'ALL', amount: 0, reason: '' })
  rfOrder.value = {}
  rfOpen.value = true
}

async function loadRefundOrder() {
  const no = (rfForm.no || '').trim()
  if (!no) return ElMessage.warning('请先输入体检号')
  const d = await safeCall(request.get('/admin/v2/cashier/order', { params: { no }, silent: true }), null)
  if (!d?.order?.no) return ElMessage.error('未找到该体检号的订单')
  rfOrder.value = { ...d.order, items: (d.items || []).map((it) => ({ ...it, _checked: false })) }
  rfForm.amount = Number(d.order.refundable || 0)
  if (!Number(d.order.refundable || 0)) ElMessage.info('该体检号当前无款可退')
}

function onRefundType() {
  if (rfForm.refundType === 'ALL') rfForm.amount = Number(rfOrder.value.refundable || 0)
  if (rfForm.refundType === 'PART') { /* 手工填 */ }
  if (rfForm.refundType === 'ITEM') calcItemAmount()
}

function calcItemAmount() {
  const sum = (rfOrder.value.items || []).filter((it) => it._checked && !it.examined)
    .reduce((s, it) => s + Number(it.amount || 0), 0)
  rfForm.amount = sum
}

async function submitRefund() {
  if (!rfOrder.value.no) return ElMessage.warning('请先读取订单')
  if (!rfForm.reason?.trim()) return ElMessage.warning('退费原因必填')
  const amount = Number(rfForm.amount || 0)
  if (amount <= 0) return ElMessage.warning('退费金额必须大于 0')
  if (amount - Number(rfOrder.value.refundable || 0) > 0.009) {
    return ElMessage.warning(`退费金额 ${money(amount)} 超过可退 ${money(rfOrder.value.refundable)}`)
  }
  let itemCodes
  if (rfForm.refundType === 'ITEM') {
    const picked = (rfOrder.value.items || []).filter((it) => it._checked && !it.examined)
    if (!picked.length) return ElMessage.warning('请勾选要退费的项目')
    itemCodes = picked.map((it) => `${it.code}:${it.itemName}`).join(',')
  }
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/cashier/refund/apply', {
      no: rfOrder.value.no, refundType: rfForm.refundType, amount,
      itemCodes, reason: rfForm.reason, operator: operator.value
    }))
    if (!r) return
    ElMessage.success(`已提交 ${r.refundNo}，待审批通过后由收费员退款`)
    rfOpen.value = false
    rfStatus.value = 'APPLY'
    refreshAll()
  } finally {
    saving.value = false
  }
}

function openApprove(row) {
  apRow.value = row
  apForm.pass = true
  apForm.opinion = ''
  apOpen.value = true
}
async function submitApprove() {
  saving.value = true
  try {
    await safeCall(request.post('/admin/v2/cashier/refund/approve', {
      id: apRow.value.id, pass: apForm.pass, opinion: apForm.opinion, operator: operator.value
    }))
    ElMessage.success(apForm.pass ? '已审批通过，请收费员执行退款' : '已驳回')
    apOpen.value = false
    rfStatus.value = apForm.pass ? 'APPROVED' : 'APPLY'
    refreshAll()
  } finally {
    saving.value = false
  }
}

function openExecute(row) {
  exRow.value = row
  exForm.channel = '现金'
  exForm.payerName = row.name || ''
  exOpen.value = true
}
async function submitExecute() {
  if (!exForm.payerName?.trim()) return ElMessage.warning('请填写领取人 / 经办人')
  const ok = await ElMessageBox.confirm(
    `确认退给「${exForm.payerName}」${money(exRow.value.amount)} 元（${exForm.channel}）？退款后不可撤销。`,
    '确认退款', { type: 'warning', confirmButtonText: '确认退款', cancelButtonText: '再想想' }
  ).catch(() => false)
  if (!ok) return
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/cashier/refund/execute', {
      id: exRow.value.id, operator: operator.value, channel: exForm.channel, payerName: exForm.payerName
    }))
    if (!r) return
    ElMessage.success(`已退款 ${money(r.refunded)}，该单现收 ${money(r.totalPaid)}`)
    exOpen.value = false
    rfStatus.value = 'DONE'
    refreshAll()
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadSummary()
})
</script>

<style scoped lang="scss">
.csh-kpis { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 10px; }
.kpi {
  flex: 0 0 auto; min-width: 132px; padding: 9px 14px; border-radius: 12px; background: #fff;
  border: 1px solid #eef1f5; display: flex; flex-direction: column; gap: 2px;
}
.kpi .kv { font-size: 22px; font-weight: 700; color: #22384a; line-height: 1.2; }
.kpi .kl { font-size: 12.5px; color: #6b7280; }
.kpi.danger .kv { color: #dd4a3a; }
.kpi.hot { border-color: #f3c8c1; background: #fdf7f6; }
.kpi.shift { flex: 1 1 260px; }
.kpi.shift.on { border-color: #b7e3dd; background: #f4fbf9; }
.kpi.shift .kv { font-size: 16px; color: #0f766e; }

.csh-tabs :deep(.el-tabs__header) { margin-bottom: 6px; }
.csh-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 8px; }
.csh-filters { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.csh-paid { color: #0f766e; font-weight: 600; }
.csh-remain { color: #dd4a3a; font-weight: 600; }
.csh-refund-amt { color: #dd4a3a; font-weight: 600; }
.csh-refund-tag { font-size: 12px; color: #dd4a3a; }

.od-head { padding: 0 2px 6px; }
.od-name { font-size: 16px; font-weight: 700; color: #22384a; display: flex; align-items: center; gap: 6px; }
.od-sub { margin-top: 3px; font-size: 12.5px; color: #4b5563; }
.od-line { margin-top: 2px; font-size: 12px; color: #8b98a5; display: flex; gap: 14px; }
.od-amount { display: flex; gap: 10px; margin-top: 9px; }
.od-amount .oa {
  flex: 1 1 0; background: #f7f9fc; border: 1px solid #eef1f5; border-radius: 10px;
  padding: 7px 10px; display: flex; flex-direction: column; gap: 1px;
}
.od-amount .oa i { font-style: normal; font-size: 11.5px; color: #6b7280; }
.od-amount .oa b { font-size: 17px; color: #22384a; }
.od-amount .oa b.ok { color: #0f766e; }
.od-amount .oa b.danger { color: #dd4a3a; }
.od-h4 { margin: 14px 0 8px; font-size: 13.5px; color: #22384a; }
.od-table { margin-bottom: 4px; }
.od-alert { margin-top: 12px; }

.pay-box { margin-top: 6px; padding: 10px 12px 12px; border: 1px dashed #cfe0ee; border-radius: 12px; background: #f8fbfe; }
.pay-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.pay-row .pay-no { flex: 1 1 auto; }
.pay-foot { display: flex; align-items: center; gap: 10px; }
.pay-foot .pay-sum { margin-left: auto; font-size: 12.5px; color: #6b7280; }
.pay-foot .pay-sum b { font-size: 16px; color: #dd4a3a; }

.rf-info { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
.rf-info .ri {
  flex: 1 1 92px; background: #f7f9fc; border: 1px solid #eef1f5; border-radius: 10px; padding: 6px 10px;
  display: flex; flex-direction: column;
}
.rf-info .ri i { font-style: normal; font-size: 11.5px; color: #6b7280; }
.rf-info .ri b { font-size: 15px; color: #22384a; }
.rf-info .ri.hi b { color: #0f766e; }
.rf-items { max-height: 168px; overflow: auto; display: flex; flex-direction: column; gap: 2px; width: 100%; }
.rf-item { margin-right: 0; }
.rf-item :deep(.el-checkbox__label) { font-size: 12.5px; }

.ap-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 10px; }
.ap-no { font-size: 13.5px; font-weight: 700; color: #22384a; }
.ap-amt { font-size: 18px; font-weight: 700; color: #dd4a3a; }

.csh-form :deep(.el-form-item) { position: relative; padding-top: 12px; margin-bottom: 12px; }
.csh-form :deep(.el-form-item__content) { position: relative; }
.csh-form :deep(.ff-lb-top) {
  position: absolute; left: 9px; top: -1px; transform: translateY(-50%); z-index: 6;
  padding: 0 5px; font-size: 10.5px; font-weight: 600; color: #1668dc; background: #fff;
  border-radius: 3px; white-space: nowrap;
}
.csh-form :deep(.el-form-item__label) { font-size: 10.5px; font-weight: 600; color: #1668dc; padding-bottom: 2px; }
.csh-foot { display: flex; justify-content: flex-end; gap: 8px; }
.csh-foot :deep(.el-button--primary) { background: #0f766e; border-color: #0f766e; }
.csh-foot :deep(.el-button--primary:hover) { background: #0d6760; border-color: #0d6760; }
</style>
