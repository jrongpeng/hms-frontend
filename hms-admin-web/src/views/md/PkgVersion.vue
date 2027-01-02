<template>
  <div class="pv-page">
    <div class="pv-kpi">
      <div class="k"><b>{{ kpi.packageCount }}</b><span>套餐总数</span></div>
      <div class="k"><b class="num">{{ kpi.versionedCount }}</b><span>已版本化套餐</span></div>
      <div class="k"><b class="num">{{ kpi.versionCount }}</b><span>版本快照数</span></div>
      <div class="k"><b :class="kpi.applyPending ? 'bad' : ''">{{ kpi.applyPending }}</b><span>改价待审批</span></div>
      <div class="k"><b class="ok">{{ kpi.applyPassed }}</b><span>已通过</span></div>
      <div class="k"><b>{{ kpi.applyRejected }}</b><span>已驳回</span></div>
      <div class="k"><b>{{ kpi.noVersionCount }}</b><span>未做快照</span></div>
      <div class="k k-wide">
        <b class="k-ch">{{ kpi.priceAudit }}</b>
        <span>改价策略 · 参数 pkg.price.audit · 最近快照 {{ kpi.lastSnapshotAt || '—' }}</span>
      </div>
    </div>

    <el-tabs v-model="tab" class="pv-tabs">
      <!-- ============ 版本快照 ============ -->
      <el-tab-pane label="版本快照" name="version">
        <div class="pv-bar">
          <el-input v-model="vKeyword" placeholder="套餐编码 / 套餐名称" clearable style="width: 240px"
            @keyup.enter="reloadVersion" @clear="reloadVersion" />
          <el-button @click="reloadVersion">查询</el-button>
          <span class="pv-hint">共 {{ vTotal }} 个版本</span>
          <span class="pv-gap" />
          <el-date-picker v-model="asofDate" type="date" value-format="YYYY-MM-DD" placeholder="按下单日期还原价格"
            style="width: 186px" :clearable="true" />
          <el-button @click="doAsOf">还原当时价</el-button>
        </div>
        <ProTable ref="verTableRef" :columns="verColumns" :fetch="fetchVersion" actions :action-width="150"
          storage-key="hms-cols-pkg-version" page-code="/md/pkg-version" hide-export>
          <template #toolbar>
            <el-button type="primary" class="pv-primary" @click="openSnapshot">生成版本快照</el-button>
          </template>
          <template #col-packagePrice="{ row }">
            <span class="pv-price">¥{{ fmt(row.packagePrice, 2) }}</span>
          </template>
          <template #col-originalPrice="{ row }">
            <span class="pv-muted">¥{{ fmt(row.originalPrice, 2) }}</span>
          </template>
          <template #col-discount="{ row }">
            <span class="pv-badge">{{ fmt(row.discount, 2) }}</span>
          </template>
          <template #col-statusFlag="{ row }">
            <span class="pv-badge" :class="row.statusFlag === 1 ? 'ok' : 'dead'">{{ row.statusFlag === 1 ? '当前生效' : '历史版本' }}</span>
          </template>
          <template #actions="{ row }">
            <el-button v-if="row && row.id" link type="primary" @click="openDetail(row)">明细</el-button>
            <el-button v-if="row && row.id && row.statusFlag !== 1" link type="primary" @click="doActivate(row)">回滚到此版</el-button>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 改价审批 ============ -->
      <el-tab-pane label="改价审批" name="apply">
        <div class="pv-bar">
          <el-input v-model="aKeyword" placeholder="申请单号 / 套餐编码 / 套餐名称" clearable style="width: 260px"
            @keyup.enter="reloadApply" @clear="reloadApply" />
          <el-select v-model="aStatus" placeholder="全部状态" clearable style="width: 130px" @change="reloadApply">
            <el-option label="全部状态" value="" />
            <el-option label="待审批" :value="1" />
            <el-option label="已通过" :value="2" />
            <el-option label="已驳回" :value="3" />
          </el-select>
          <el-button @click="reloadApply">查询</el-button>
          <span class="pv-hint">共 {{ aTotal }} 单</span>
        </div>
        <ProTable ref="applyTableRef" :columns="applyColumns" :fetch="fetchApply" actions :action-width="150"
          storage-key="hms-cols-pkg-apply" page-code="/md/pkg-version" hide-export>
          <template #toolbar>
            <el-button type="primary" class="pv-primary" @click="openApply">发起改价</el-button>
          </template>
          <template #col-oldPrice="{ row }">
            <span class="pv-muted">¥{{ fmt(row.oldPrice, 2) }}</span>
          </template>
          <template #col-newPrice="{ row }">
            <span class="pv-price">¥{{ fmt(row.newPrice, 2) }}</span>
          </template>
          <template #col-changePct="{ row }">
            <span v-if="row.changePct == null" class="pv-muted">—</span>
            <span v-else class="pv-badge" :class="row.changePct > 0 ? 'up' : 'down'">
              {{ row.changePct > 0 ? '+' : '' }}{{ fmt(row.changePct, 1) }}%
            </span>
          </template>
          <template #col-status="{ row }">
            <span class="pv-badge" :class="row.status === 1 ? 'wait' : (row.status === 2 ? 'ok' : 'bad')">{{ applyText(row.status) }}</span>
          </template>
          <template #col-auditTime="{ row }">
            <span class="pv-muted">{{ row.auditTime || '—' }}</span>
          </template>
          <template #actions="{ row }">
            <template v-if="row && row.id && row.status === 1">
              <el-button link type="primary" @click="doAudit(row, true)">通过</el-button>
              <el-button link type="danger" @click="doAudit(row, false)">驳回</el-button>
            </template>
            <span v-else class="pv-muted">已办结</span>
          </template>
        </ProTable>
      </el-tab-pane>
    </el-tabs>

    <!-- 生成快照 -->
    <el-dialog v-model="snapVisible" title="生成版本快照" width="470px" append-to-body>
      <div class="pv-form">
        <div class="fi"><label>套餐编码 <i>*</i></label>
          <el-input v-model="snapForm.packageCode" placeholder="如 000322" />
        </div>
        <div class="fi"><label>生效日期</label>
          <el-date-picker v-model="snapForm.effectiveDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </div>
        <div class="fi"><label>备注</label>
          <el-input v-model="snapForm.memo" placeholder="如 2027 年度基线价" />
        </div>
      </div>
      <div class="pv-tip">快照会把套餐当前价与组合明细一起定格，版本号自动 +1 并成为「当前生效」版本。</div>
      <template #footer>
        <el-button @click="snapVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitSnapshot">生成</el-button>
      </template>
    </el-dialog>

    <!-- 发起改价 -->
    <el-dialog v-model="applyVisible" title="发起套餐改价" width="470px" append-to-body>
      <div class="pv-form">
        <div class="fi"><label>套餐编码 <i>*</i></label>
          <el-input v-model="applyForm.packageCode" placeholder="如 000322" />
        </div>
        <div class="fi"><label>新套餐价（元） <i>*</i></label>
          <el-input v-model="applyForm.newPrice" placeholder="如 1799" />
        </div>
        <div class="fi"><label>改价理由 <i>*</i></label>
          <el-input v-model="applyForm.reason" type="textarea" :rows="2" placeholder="如：试剂成本上涨，客户已确认" />
        </div>
        <div class="fi"><label>申请人</label>
          <el-input v-model="applyForm.applicant" placeholder="默认当前登录人" />
        </div>
      </div>
      <div class="pv-tip">{{ kpi.priceAudit === '直接生效' ? '当前参数为「直接生效」：提交后立即改价并生成新版本。' : '当前参数为「需审批」：提交后需有人审批通过才改价。' }}</div>
      <template #footer>
        <el-button @click="applyVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitApply">提交</el-button>
      </template>
    </el-dialog>

    <!-- 版本明细 -->
    <el-drawer v-model="detailDrawer" title="版本明细" size="640px" append-to-body>
      <div v-if="detail" class="pv-detail">
        <div class="dt-h">{{ detail.packageCode }} · {{ detail.packageName }} <span class="pv-badge" :class="detail.statusFlag === 1 ? 'ok' : 'dead'">v{{ detail.versionNo }}</span></div>
        <div class="dt-grid">
          <div><span>套餐价</span><b>¥{{ fmt(detail.packagePrice, 2) }}</b></div>
          <div><span>原价</span><b>¥{{ fmt(detail.originalPrice, 2) }}</b></div>
          <div><span>折扣</span><b>{{ fmt(detail.discount, 2) }}</b></div>
          <div><span>组合数</span><b>{{ detail.comboCount }}</b></div>
          <div><span>生效日期</span><b>{{ detail.effectiveDate || '—' }}</b></div>
          <div><span>创建时间</span><b>{{ detail.createTime }}</b></div>
          <div class="dt-wide"><span>备注</span><b>{{ detail.memo || '—' }}</b></div>
        </div>
        <el-table :data="detail.combos" size="small" border height="calc(100% - 210px)" style="width: 100%">
          <el-table-column prop="comboCode" label="组合编码" width="120" />
          <el-table-column prop="comboName" label="组合名称" min-width="150" />
          <el-table-column prop="qty" label="数量" width="70" align="right" />
          <el-table-column prop="unitPrice" label="单价" width="90" align="right">
            <template #default="{ row }">¥{{ fmt(row.unitPrice, 2) }}</template>
          </el-table-column>
          <el-table-column prop="optionalFlag" label="可选" width="70" align="center">
            <template #default="{ row }">{{ row.optionalFlag ? '是' : '否' }}</template>
          </el-table-column>
        </el-table>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'

const D = '/admin/v2/pkg'
const tab = ref('version')
const kpi = ref({})
const saving = ref(false)

const vKeyword = ref(''); const vTotal = ref(0)
const aKeyword = ref(''); const aStatus = ref(''); const aTotal = ref(0)
const verTableRef = ref(null); const applyTableRef = ref(null)
const asofDate = ref('')

const verColumns = [
  { prop: 'packageCode', label: '套餐编码', width: 120 },
  { prop: 'packageName', label: '套餐名称', minWidth: 180 },
  { prop: 'versionNo', label: '版本', width: 78, align: 'center' },
  { prop: 'packagePrice', label: '套餐价', width: 106, align: 'right' },
  { prop: 'originalPrice', label: '原价', width: 106, align: 'right' },
  { prop: 'discount', label: '折扣', width: 78, align: 'right' },
  { prop: 'comboCount', label: '组合数', width: 82, align: 'right' },
  { prop: 'effectiveDate', label: '生效日期', width: 112 },
  { prop: 'statusFlag', label: '状态', width: 104 },
  { prop: 'memo', label: '备注', minWidth: 150 },
  { prop: 'creator', label: '操作人', width: 92 },
  { prop: 'createTime', label: '创建时间', width: 138 }
]

const applyColumns = [
  { prop: 'applyNo', label: '申请单号', width: 156 },
  { prop: 'packageCode', label: '套餐编码', width: 110 },
  { prop: 'packageName', label: '套餐名称', minWidth: 160 },
  { prop: 'oldPrice', label: '原价', width: 100, align: 'right' },
  { prop: 'newPrice', label: '新价', width: 100, align: 'right' },
  { prop: 'changePct', label: '涨幅', width: 90, align: 'right' },
  { prop: 'reason', label: '改价理由', minWidth: 190 },
  { prop: 'applicant', label: '申请人', width: 100 },
  { prop: 'applyTime', label: '申请时间', width: 138 },
  { prop: 'status', label: '状态', width: 92 },
  { prop: 'approver', label: '审批人', width: 96 },
  { prop: 'auditTime', label: '审批时间', width: 138 },
  { prop: 'auditNote', label: '审批意见', minWidth: 150 }
]

function fmt(v, n = 0) {
  const x = Number(v)
  if (!isFinite(x)) return '0'
  return n ? x.toFixed(n) : String(x)
}
function applyText(s) {
  return ({ 1: '待审批', 2: '已通过', 3: '已驳回' })[s] || '—'
}

async function loadKpi() {
  const d = await safeCall(request.get(D + '/summary', { silent: true }), null)
  if (d) kpi.value = d
}
function fetchVersion(params) {
  return fetchList(D + '/version/list', {
    keyword: vKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { vTotal.value = r.total; return r })
}
function fetchApply(params) {
  return fetchList(D + '/apply/list', {
    status: aStatus.value === '' ? undefined : aStatus.value,
    keyword: aKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { aTotal.value = r.total; return r })
}
function reloadVersion() { verTableRef.value?.load?.(); loadKpi() }
function reloadApply() { applyTableRef.value?.load?.(); loadKpi() }

/* 生成快照 */
const snapVisible = ref(false)
const snapForm = reactive({ packageCode: '', effectiveDate: '', memo: '' })
function openSnapshot() {
  snapForm.packageCode = ''; snapForm.effectiveDate = ''; snapForm.memo = ''
  snapVisible.value = true
}
async function submitSnapshot() {
  if (!snapForm.packageCode.trim()) return ElMessage.warning('请填写套餐编码')
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/version/snapshot', {
      packageCode: snapForm.packageCode.trim(),
      effectiveDate: snapForm.effectiveDate || undefined,
      memo: snapForm.memo || undefined
    }, { silent: true }), null)
    if (!d) return
    ElMessage.success(d.message || '已生成版本')
    snapVisible.value = false
    tab.value = 'version'
    reloadVersion()
  } finally { saving.value = false }
}

/* 版本明细 */
const detailDrawer = ref(false)
const detail = ref(null)
async function openDetail(row) {
  const d = await safeCall(request.get(D + '/version/detail', { params: { id: row.id }, silent: true }), null)
  if (!d) return
  detail.value = d
  detailDrawer.value = true
}

/* 回滚 */
async function doActivate(row) {
  try {
    await ElMessageBox.confirm(
      `把 ${row.packageCode} 的套餐价回滚到 v${row.versionNo}（¥${fmt(row.packagePrice, 2)}）？当前价会被覆盖，并生成一条新的版本记录。`,
      '回滚版本')
  } catch { return }
  const d = await safeCall(request.post(D + '/version/activate', { id: row.id }, { silent: true }), null)
  if (!d) return
  ElMessage.success(d.message || '已回滚')
  reloadVersion()
}

/* 按下单日期还原价格 */
async function doAsOf() {
  if (!vKeyword.value.trim()) return ElMessage.warning('请先在搜索框填写套餐编码')
  const d = await safeCall(request.get(D + '/version/asof', {
    params: { packageCode: vKeyword.value.trim(), date: asofDate.value || undefined }, silent: true
  }), null)
  if (!d) return
  ElMessageBox.alert(
    `${vKeyword.value.trim()} 在 ${asofDate.value || '今天'} 生效的是 v${d.version_no}，套餐价 ¥${fmt(d.package_price, 2)}，有效期起 ${d.effective_date}。`,
    '按日期还原价格')
}

/* 发起改价 */
const applyVisible = ref(false)
const applyForm = reactive({ packageCode: '', newPrice: '', reason: '', applicant: '' })
function openApply() {
  applyForm.packageCode = ''; applyForm.newPrice = ''; applyForm.reason = ''; applyForm.applicant = ''
  applyVisible.value = true
}
async function submitApply() {
  if (!applyForm.packageCode.trim()) return ElMessage.warning('请填写套餐编码')
  const np = Number(applyForm.newPrice)
  if (!isFinite(np) || np < 0) return ElMessage.warning('新价格式不正确')
  if (!applyForm.reason.trim()) return ElMessage.warning('请填写改价理由')
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/apply/save', {
      packageCode: applyForm.packageCode.trim(),
      newPrice: np,
      reason: applyForm.reason.trim(),
      applicant: applyForm.applicant.trim() || undefined
    }, { silent: true }), null)
    if (!d) return
    ElMessage.success(d.message || '已提交')
    applyVisible.value = false
    tab.value = 'apply'
    reloadApply(); loadKpi()
  } finally { saving.value = false }
}

/* 审批 */
async function doAudit(row, pass) {
  let note = ''
  try {
    const { value } = await ElMessageBox.prompt(
      pass ? '通过后套餐价立即生效并生成新版本，可填写审批意见' : '驳回必须写清原因，申请人会看到',
      pass ? `通过 ${row.applyNo}` : `驳回 ${row.applyNo}`,
      { inputValue: pass ? '同意' : '', inputPlaceholder: pass ? '同意' : '如：涨幅过大，请压到 5100 再报' }
    )
    note = value || ''
  } catch { return }
  if (!pass && !note.trim()) return ElMessage.warning('驳回请填写原因')
  const d = await safeCall(request.post(D + '/apply/audit', {
    id: row.id, pass, auditNote: note.trim() || undefined, approver: 'admin'
  }, { silent: true }), null)
  if (!d) return
  ElMessage.success(d.message || '已处理')
  reloadApply(); reloadVersion(); loadKpi()
}

onMounted(() => { loadKpi() })
</script>

<style scoped>
.pv-page { padding: 4px 2px 12px; }
.pv-kpi { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.pv-kpi .k { flex: 1 1 112px; min-width: 112px; background: #f7fafc; border: 1px solid #e6eef6; border-radius: 8px; padding: 8px 12px; }
.pv-kpi .k b { display: block; font-size: 17px; color: #0b2340; line-height: 1.25; }
.pv-kpi .k b.num { color: #0f766e; }
.pv-kpi .k b.ok { color: #0f766e; }
.pv-kpi .k b.bad { color: #dd4a3a; }
.pv-kpi .k span { font-size: 11.5px; color: #7b8a9a; }
.pv-kpi .k-wide { flex: 1.6 1 200px; background: #eef8f6; border-color: #cdeae4; }
.pv-kpi .k-ch { font-size: 14px !important; color: #0f766e !important; }
.pv-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.pv-gap { flex: 1; }
.pv-hint { font-size: 12px; color: #7b8a9a; }
.pv-muted { color: #8b98a8; font-size: 12.5px; }
.pv-price { color: #0b2340; font-weight: 600; }
.pv-badge { display: inline-block; font-size: 11.5px; padding: 1px 7px; border-radius: 5px; background: #eef2f7; color: #5b6b7d; }
.pv-badge.ok { background: #eef8f6; color: #0f766e; }
.pv-badge.wait { background: #fff6e8; color: #b4530a; }
.pv-badge.bad { background: #fdf2f0; color: #dd4a3a; }
.pv-badge.dead { background: #f1f3f6; color: #9aa7b5; }
.pv-badge.up { background: #fdf2f0; color: #dd4a3a; }
.pv-badge.down { background: #eef8f6; color: #0f766e; }
.pv-form { display: flex; flex-direction: column; gap: 10px; }
.pv-form .fi { display: flex; flex-direction: column; gap: 4px; }
.pv-form .fi > label { font-size: 12px; color: #5b6b7d; font-weight: 600; }
.pv-form .fi > label i { color: #dd4a3a; font-style: normal; }
.pv-tip { margin-top: 10px; font-size: 12px; color: #7b8a9a; line-height: 1.6; }
.pv-detail { height: 100%; display: flex; flex-direction: column; gap: 8px; }
.dt-h { font-size: 14px; font-weight: 600; color: #0b2340; display: flex; align-items: center; gap: 8px; }
.dt-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 14px; }
.dt-grid > div { display: flex; flex-direction: column; gap: 2px; background: #f7fafc; border: 1px solid #eef2f7; border-radius: 6px; padding: 6px 10px; }
.dt-grid span { font-size: 11.5px; color: #7b8a9a; }
.dt-grid b { font-size: 13px; color: #0b2340; font-weight: 600; }
.dt-grid .dt-wide { grid-column: 1 / -1; }
</style>
