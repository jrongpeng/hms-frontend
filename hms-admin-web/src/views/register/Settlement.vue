<template>
  <div class="page">
<div class="page-card mb12">
      <el-form :inline="true">
        <el-form-item label="体检号">
          <el-select v-model="visitNo" style="width:260px" @change="loadItems">
            <el-option v-for="v in visits" :key="v.visitNo" :label="`${v.visitNo} · ${v.name}`" :value="v.visitNo" />
          </el-select>
        </el-form-item>
        <el-form-item label="个人最大折扣率">
          <el-tag type="warning">{{ personalMax }}%（最低可打 {{ personalMax }} 折）</el-tag>
        </el-form-item>
        <el-form-item label="整体打折">
          <el-checkbox v-model="overall" @change="onOverallChange">勾选后单项折扣不可用</el-checkbox>
        </el-form-item>
      </el-form>
      <el-form v-if="overall" :inline="true" class="overall-form">
        <el-form-item label="输入方式">
          <el-radio-group v-model="inputMode">
            <el-radio value="rate">折扣率</el-radio>
            <el-radio value="amount">直接输入实付金额</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="inputMode === 'rate'" label="整体折扣率(%)">
          <el-input-number v-model="overallDiscount" :min="0" :max="100" :precision="2" />
        </el-form-item>
        <el-form-item v-else label="实付金额(¥)">
          <el-input-number v-model="directPayable" :min="0" :precision="2" />
        </el-form-item>
      </el-form>
    </div>
<el-row :gutter="14">
      <el-col :span="16">
        <div class="page-card">
          <div class="card-title">本次项目与折扣明细<el-button link type="primary" size="small" style="float:right" @click="exportItems">导出明细</el-button></div>
          <el-table :data="items" class="exp-items" border size="small">
            <el-table-column prop="itemName" label="项目" min-width="160" />
            <el-table-column prop="price" label="原价(¥)" width="100" />
            <el-table-column label="单项折扣率(%)" width="160">
              <template #default="scope">
                <el-input-number v-model="scope.row.itemDiscount" :min="0" :max="100" :precision="2" size="small"
                  :disabled="overall || !scope.row.joinDiscount" style="width:120px" placeholder="不打折" />
              </template>
            </el-table-column>
            <el-table-column label="参与打折" width="100">
              <template #default="scope">
                <el-tag :type="scope.row.joinDiscount ? 'success' : 'info'" size="small">{{ scope.row.joinDiscount ? '是' : '否' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="折后价(¥)" width="110">
              <template #default="scope">¥ {{ rowAfter(scope.row) }}</template>
            </el-table-column>
            <el-table-column prop="source" label="来源" min-width="150" />
          </el-table>
          <div class="mt12">
            <el-button @click="recalc">试算</el-button>
            <el-button type="primary" @click="submitSettlement">结算</el-button>
            <el-button type="danger" plain @click="voidSettlement">作废结算</el-button>
          </div>
        </div>
      </el-col>
<el-col :span="8">
        <div class="page-card">
          <div class="card-title">结算汇总</div>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="原价合计">¥ {{ calc.original }}</el-descriptions-item>
            <el-descriptions-item label="优惠金额">¥ {{ calc.discount }}</el-descriptions-item>
            <el-descriptions-item label="应收"><b class="payable">¥ {{ calc.payable }}</b></el-descriptions-item>
            <el-descriptions-item label="实收">
              <el-input-number v-model="paidAmount" :min="0" :precision="2" size="small" style="width:140px" />
            </el-descriptions-item>
            <el-descriptions-item label="找零">¥ {{ calc.change }}</el-descriptions-item>
            <el-descriptions-item label="实际折扣率">{{ calc.effective }}%</el-descriptions-item>
            <el-descriptions-item label="支付方式">
              <el-select v-model="payMethod" size="small" style="width:140px">
                <el-option label="现金" value="cash" /><el-option label="微信" value="wechat" />
                <el-option label="支付宝" value="alipay" /><el-option label="银行卡" value="card" />
              </el-select>
            </el-descriptions-item>
          </el-descriptions>
          <el-alert v-if="needApprove" type="warning" :closable="false" class="mt12"
            title="已超出个人最大折扣率" description="结算将触发折扣审批申请，审批通过后方可放行。" />
          <el-alert v-else type="success" :closable="false" class="mt12" title="未超限，可直接结算" />
        </div>
      </el-col>
    </el-row>
<el-row :gutter="14" class="mt12">
      <el-col :span="12">
        <div class="page-card">
          <div class="card-title">结算单<el-button link type="primary" size="small" style="float:right" @click="exportSettle">导出</el-button></div>
          <el-table :data="settlements" class="exp-settle" border size="small" max-height="240">
            <el-table-column prop="settlementNo" label="结算单号" min-width="180" />
            <el-table-column prop="visitNo" label="体检号" min-width="160" />
            <el-table-column prop="payableAmount" label="应收" width="90" />
            <el-table-column prop="statusName" label="状态" width="90" />
          </el-table>
          <el-pagination class="pager" small background layout="total, prev, pager, next" :total="settleTotal"
            :page-size="settleSize" :current-page="settleCurrent" @current-change="loadSettlePage" />
        </div>
      </el-col>
      <el-col :span="12">
        <div class="page-card">
          <div class="card-title">折扣审批单 <el-button link type="primary" size="small" @click="loadApplies">刷新</el-button><el-button link type="primary" size="small" style="float:right" @click="exportApply">导出</el-button></div>
          <el-table :data="applies" class="exp-apply" border size="small" max-height="240">
            <el-table-column prop="visitNo" label="体检号" min-width="150" />
            <el-table-column prop="applyDiscount" label="申请折扣率" width="110" />
            <el-table-column prop="approveStatusName" label="状态" width="90" />
            <el-table-column label="操作" width="150">
              <template #default="scope">
                <el-button v-if="scope.row.approveStatus === 0" link type="success" size="small" @click="approve(scope.row, true)">通过</el-button>
                <el-button v-if="scope.row.approveStatus === 0" link type="danger" size="small" @click="approve(scope.row, false)">拒绝</el-button>
                <span v-else class="text-muted">{{ scope.row.approverName || '-' }}</span>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination class="pager" small background layout="total, prev, pager, next" :total="applyTotal"
            :page-size="applySize" :current-page="applyCurrent" @current-change="loadApplyPage" />
        </div>
      </el-col>
    </el-row>
<!-- 超限折扣审批申请 -->
    <el-dialog v-model="approveDlg" title="折扣超出个人最大折扣率" width="500px">
      <el-alert type="warning" :closable="false" class="mb12"
        :description="`当前实际折扣率 ${calc.effective}%，低于个人上限 ${personalMax}%，需推送给管理员 / 主任 / 护士长审批。`" />
      <el-form label-width="110px">
        <el-form-item label="申请折扣率">{{ calc.effective }}%</el-form-item>
        <el-form-item label="申请实付">¥ {{ calc.payable }}</el-form-item>
        <el-form-item label="申请理由">
          <el-input v-model="applyReason" type="textarea" :rows="3" placeholder="请填写超限折扣理由" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="approveDlg = false">取消</el-button>
        <el-button type="primary" @click="submitApply">提交审批申请</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
import { v2Api, v2Try, logAction, defaultParams, loadParams } from '@/utils/v2'

const PAGE = 'settlement'
const visits = ref([])
const visitNo = ref('')
const personalMax = ref(85)
const overall = ref(false)
const inputMode = ref('rate')
const overallDiscount = ref(85)
const directPayable = ref(0)
const paidAmount = ref(0)
const payMethod = ref('cash')
const applyReason = ref('团检批量优惠，申请特批')
const approveDlg = ref(false)
const items = ref([])
const settlements = ref([])
const applies = ref([])
// S2-P1-1：结算单与审批单改服务端分页
const settleTotal = ref(0)
const settleCurrent = ref(1)
const settleSize = ref(10)
const applyTotal = ref(0)
const applyCurrent = ref(1)
const applySize = ref(10)

const baseItems = []

const calc = computed(() => {
  const original = items.value.reduce((s, i) => s + Number(i.price || 0), 0)
  let payable = 0
  if (overall.value) {
    const discountable = items.value.filter((i) => i.joinDiscount).reduce((s, i) => s + Number(i.price || 0), 0)
    const fixed = original - discountable
    payable = inputMode.value === 'amount'
      ? Number(directPayable.value || 0)
      : fixed + discountable * (Number(overallDiscount.value || 100) / 100)
  } else {
    payable = items.value.reduce((s, i) => s + Number(i.price || 0) * ((i.itemDiscount == null ? 100 : Number(i.itemDiscount)) / 100), 0)
  }
  payable = Math.round(payable * 100) / 100
  const paid = Number(paidAmount.value || payable)
  return {
    original: original.toFixed(2),
    discount: (original - payable).toFixed(2),
    payable: payable.toFixed(2),
    change: (paid - payable).toFixed(2),
    effective: original ? (payable * 100 / original).toFixed(2) : '100.00'
  }
})
const needApprove = computed(() => Number(calc.value.effective) < Number(personalMax.value))
function rowAfter(row) {
  if (overall.value) {
    const o = Number(calc.value.original)
    const p = Number(calc.value.payable)
    return o ? (Number(row.price) * p / o).toFixed(2) : '0.00'
  }
  return (Number(row.price) * ((row.itemDiscount == null ? 100 : Number(row.itemDiscount)) / 100)).toFixed(2)
}
function onOverallChange(v) {
  if (v) items.value.forEach((i) => { i.itemDiscount = null })
  logAction(PAGE, 'settlement.overall', `切换整体打折：${v}（单项折扣已${v ? '禁用' : '启用'}）`)
}
function payload() {
  return {
    visitNo: visitNo.value, overall: overall.value,
    overallDiscount: inputMode.value === 'rate' ? overallDiscount.value : null,
    directPayable: inputMode.value === 'amount' ? directPayable.value : null,
    paidAmount: paidAmount.value || Number(calc.value.payable),
    personalMaxDiscount: personalMax.value, payMethod: payMethod.value, examType: 'HEALTH',
    items: items.value.map((i) => ({
      itemName: i.itemName, price: i.price,
      itemDiscount: overall.value ? null : i.itemDiscount,
      joinDiscount: i.joinDiscount
    }))
  }
}
async function loadItems() {
  const remote = await v2Try(v2Api.visitItems(visitNo.value), [])
  items.value = (Array.isArray(remote) ? remote : []).map((i) => ({
    ...i, id: i.id || i.itemName, itemDiscount: null, joinDiscount: i.joinDiscount !== false,
    source: i.source || '套餐模板'
  }))
  paidAmount.value = Number(calc.value.payable)
}
async function recalc() {
  const r = await v2Try(v2Api.settlementCalc(payload()), null)
  if (r && r.payableAmount != null) {
    paidAmount.value = Number(r.payableAmount)
    logAction(PAGE, 'settlement.calc', `试算：应收 ${r.payableAmount}，实际折扣率 ${r.effectiveDiscount}%`)
    ElMessage.success(`试算完成：应收 ¥${r.payableAmount}${r.needApprove ? '（需审批）' : ''}`)
  } else {
    ElMessage.info(`本地试算：应收 ¥${calc.value.payable}，实际折扣率 ${calc.value.effective}%`)
  }
}
async function submitSettlement() {
  // V2.0：超出个人最大折扣率时前端前置拦截，必须先提交审批；存在已通过的审批单才放行结算
  // S2-P1-1：审批单已分页，改问后端是否已有通过的审批（不再依赖整表）
  const approved = (await v2Try(v2Api.discountApproved(visitNo.value), false)) === true
  if (needApprove.value && !approved) {
    approveDlg.value = true
    ElMessage.warning('折扣超出个人最大折扣率，请提交审批申请')
    logAction(PAGE, 'discount.block', `结算被拦截：实际折扣率 ${calc.value.effective}% 低于个人上限 ${personalMax.value}%`)
    return
  }
  const p = payload()
  try {
    const bill = await v2Api.settlementSubmit(p)
    onSettled(bill)
  } catch (e) {
    const msg = e?.message || ''
    if (needApprove.value && (msg.includes('折扣') || msg.includes('审批'))) {
      approveDlg.value = true
      ElMessage.warning('折扣超出个人最大折扣率，请提交审批申请')
    } else {
      ElMessage.error(msg || '结算提交失败')
    }
  }
}
function onSettled(bill) {
  settlements.value.unshift(bill)
  settleTotal.value += 1
  logAction(PAGE, 'settlement.submit', `生成结算单 ${bill.settlementNo}，应收 ${bill.payableAmount}`)
  ElMessage.success(`结算成功：${bill.settlementNo}`)
  loadSettlePage(1)
}
async function voidSettlement() {
  const last = settlements.value.find((s) => s.status === 1)
  if (!last) return ElMessage.warning('暂无可作废的结算单')
  await v2Try(v2Api.settlementVoid({ settlementNo: last.settlementNo, reason: '前台误操作' }), true)
  last.status = 2; last.statusName = '已作废'
  logAction(PAGE, 'settlement.void', `作废结算 ${last.settlementNo}（不做权限拦截，已写操作日志）`)
  ElMessage.success('结算已作废并写入操作日志')
}
async function submitApply() {
  const apply = await v2Try(v2Api.discountApplyCreate({
    visitNo: visitNo.value, originalAmount: calc.value.original,
    applyDiscount: calc.value.effective, applyAmount: calc.value.payable, applyReason: applyReason.value
  }), {
    id: String(Date.now()), visitNo: visitNo.value, applyDiscount: calc.value.effective,
    approveStatus: 0, approveStatusName: '待审批'
  })
  applies.value.unshift(apply)
  applyTotal.value += 1
  logAction(PAGE, 'discount.apply', `提交折扣审批申请 ${apply.id}`)
  approveDlg.value = false
  ElMessage.success('审批申请已推送（管理员 / 主任 / 护士长），通过后即可结算')
}
async function approve(row, pass) {
  const r = await v2Try(v2Api.discountApplyApprove({ id: row.id, pass, opinion: pass ? '同意特批' : '折扣过低', approverName: '管理员' }), null)
  const target = r || row
  row.approveStatus = pass ? 1 : 2
  row.approveStatusName = pass ? '通过' : '拒绝'
  row.approverName = '管理员'
  logAction(PAGE, 'discount.approve', `${pass ? '通过' : '拒绝'}折扣审批 ${row.id}`)
  ElMessage.success(pass ? '审批通过，可重新点击结算' : '审批已拒绝，维持原价')
  void target
}
async function loadSettlePage(p = 1) {
  settleCurrent.value = p
  const res = await v2Try(v2Api.settlementPage({ current: p, size: settleSize.value }), null)
  if (res && Array.isArray(res.records)) {
    settlements.value = res.records
    settleTotal.value = Number(res.total) || 0
    return
  }
  // 后端不可用时回退旧的整表接口
  settlements.value = await v2Try(v2Api.settlementList(), settlements.value)
  settleTotal.value = settlements.value.length
}
async function loadApplyPage(p = 1) {
  applyCurrent.value = p
  const res = await v2Try(v2Api.discountApplyPage({ current: p, size: applySize.value }), null)
  if (res && Array.isArray(res.records)) {
    applies.value = res.records
    applyTotal.value = Number(res.total) || 0
    return
  }
  applies.value = await v2Try(v2Api.discountApplyList(), applies.value)
  applyTotal.value = applies.value.length
}
async function loadApplies() {
  await Promise.all([loadSettlePage(settleCurrent.value), loadApplyPage(applyCurrent.value)])
}

function exportItems() {
  const r = exportElTableCsv({ selector: '.exp-items', fileName: '登记结算_项目折扣明细_当前页' })
  r.ok ? ElMessage.success(`已导出当前页 ${r.rows} 行`) : ElMessage.warning(r.msg)
}
function exportSettle() {
  const r = exportElTableCsv({ selector: '.exp-settle', fileName: '登记结算_结算单_当前页' })
  r.ok ? ElMessage.success(`已导出当前页 ${r.rows} 行`) : ElMessage.warning(r.msg)
}
function exportApply() {
  const r = exportElTableCsv({ selector: '.exp-apply', fileName: '登记结算_折扣审批单_当前页' })
  r.ok ? ElMessage.success(`已导出当前页 ${r.rows} 行`) : ElMessage.warning(r.msg)
}

onMounted(async () => {
  const params = await loadParams()
  personalMax.value = Number(params['discount.personal.max'] || defaultParams['discount.personal.max'])
  const list = await v2Try(v2Api.visitList(200), [])
  visits.value = (Array.isArray(list) ? list : []).map((v) => ({ visitNo: v.visitNo || v.visit_no || v.no || '', name: v.name || '' })).filter((v) => v.visitNo)
  visitNo.value = visits.value[0]?.visitNo || ''
  if (visitNo.value) await loadItems()
  await loadApplies()
  logAction(PAGE, 'page.open', '打开登记结算页')
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
.mt12 { margin-top:12px; }
.card-title { font-weight:600; margin-bottom:14px; }
.overall-form { border-top:1px dashed #e5e9f0; padding-top:12px; }
.payable { color:#1668dc; font-size:16px; }
.pager { margin-top:8px; justify-content:flex-end; }
</style>
