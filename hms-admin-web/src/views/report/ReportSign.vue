<template>
  <div class="sg-page">
    <div class="sg-kpi">
      <div class="k k-mode">
        <b>{{ kpi.modeText || '—' }}</b>
        <span>当前签名模式（系统参数 sign.mode）</span>
      </div>
      <div class="k k-wide">
        <b class="k-ch" :class="kpi.ready ? 'ok' : 'bad'">{{ kpi.ready ? '已就绪' : '未就绪' }}</b>
        <span class="k-sub">{{ kpi.readyText || '—' }}</span>
      </div>
      <div class="k"><b>{{ kpi.signValid ?? 0 }}</b><span>有效签名</span></div>
      <div class="k"><b>{{ kpi.signToday ?? 0 }}</b><span>今日签名</span></div>
      <div class="k"><b>{{ kpi.reportSigned ?? 0 }} / {{ kpi.reportTotal ?? 0 }}</b><span>已签报告 / 报告总数</span></div>
      <div class="k"><b>{{ kpi.verifyCount ?? 0 }}</b><span>累计验签次数</span></div>
      <div class="k"><b :class="kpi.verifyFailCount ? 'bad' : ''">{{ kpi.verifyFailCount ?? 0 }}</b><span>验签未通过记录</span></div>
      <div class="k"><b :class="kpi.signRevoked ? 'bad' : ''">{{ kpi.signRevoked ?? 0 }}</b><span>已作废签名</span></div>
    </div>

    <el-tabs v-model="tab" class="sg-tabs">
      <!-- ============ 待签 / 已签报告 ============ -->
      <el-tab-pane label="报告签名" name="pending">
        <div class="sg-bar">
          <el-input v-model="pKeyword" placeholder="报告号 / 就诊号 / 姓名 / 体检号" clearable style="width: 300px"
            @keyup.enter="reloadPending" @clear="reloadPending" />
          <el-button @click="reloadPending">查询</el-button>
          <span class="sg-hint">共 {{ pTotal }} 份报告</span>
          <span class="sg-gap" />
          <el-button @click="openKey">密钥信息</el-button>
        </div>
        <ProTable ref="pendingTableRef" :columns="pendingColumns" :fetch="fetchPending" actions :action-width="96"
          storage-key="hms-cols-report-sign-pending" page-code="/report-sign" hide-export>
          <template #col-reportStatus="{ row }">
            <span class="sg-badge" :class="row.reportStatus === 'final' || row.reportStatus === 'issued' ? 'ok' : 'wait'">
              {{ stText(row.reportStatus) }}
            </span>
          </template>
          <template #col-signedCount="{ row }">
            <el-tooltip v-if="Number(row.signedCount) > 0" :content="'签名号 ' + row.signNo" placement="top">
              <span class="sg-badge ok">已签</span>
            </el-tooltip>
            <span v-else class="sg-badge wait">未签</span>
          </template>
          <template #col-updatedAt="{ row }">
            <span class="sg-dt">
              <b>{{ (row.updatedAt || '').slice(0, 10) }}</b>
              <i>{{ (row.updatedAt || '').slice(11) }}</i>
            </span>
          </template>
          <template #actions="{ row }">
            <template v-if="row && row.reportNo">
              <el-button v-if="Number(row.signedCount) === 0" link type="primary" @click="doSign(row)">签名</el-button>
              <el-button v-if="Number(row.signedCount) > 0" link type="primary" @click="doVerify(row.reportNo)">验真</el-button>
            </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 签名台账 ============ -->
      <el-tab-pane label="签名台账" name="list">
        <div class="sg-bar">
          <el-input v-model="lKeyword" placeholder="签名号 / 体检号 / 报告号" clearable style="width: 280px"
            @keyup.enter="reloadList" @clear="reloadList" />
          <el-select v-model="lMode" placeholder="全部模式" clearable style="width: 150px" @change="reloadList">
            <el-option label="全部模式" value="" />
            <el-option label="国密 SM2" value="GM" />
            <el-option label="RSA-2048" value="RSA" />
            <el-option label="第三方签章" value="THIRD" />
          </el-select>
          <el-button @click="reloadList">查询</el-button>
          <span class="sg-hint">共 {{ lTotal }} 条</span>
        </div>
        <ProTable ref="listTableRef" :columns="listColumns" :fetch="fetchListPage" actions :action-width="116"
          storage-key="hms-cols-report-sign-list" page-code="/report-sign" hide-export>
          <template #col-signMode="{ row }">
            <span class="sg-badge">{{ modeText(row.signMode) }}</span>
          </template>
          <template #col-signTime="{ row }">
            <span class="sg-dt">
              <b>{{ (row.signTime || '').slice(0, 10) }}</b>
              <i>{{ (row.signTime || '').slice(11, 16) }}</i>
            </span>
          </template>
          <template #col-contentDigest="{ row }">
            <span class="sg-digest" :title="row.contentDigest">{{ short(row.contentDigest, 10) }}</span>
          </template>
          <template #col-verifyCount="{ row }">
            <span class="sg-verify-cell">
              <b>{{ row.verifyCount || 0 }}</b> 次
              <span v-if="row.lastVerifyOk == null" class="sg-badge">未验</span>
              <span v-else class="sg-badge" :class="Number(row.lastVerifyOk) === 1 ? 'ok' : 'bad'">
                {{ Number(row.lastVerifyOk) === 1 ? '通过' : '未通过' }}
              </span>
            </span>
          </template>
          <template #col-status="{ row }">
            <span class="sg-badge" :class="row.status === 1 ? 'ok' : 'dead'">{{ row.status === 1 ? '有效' : '已作废' }}</span>
          </template>
          <template #actions="{ row }">
            <template v-if="row && row.id">
              <el-button link type="primary" @click="doVerify(row.reportNo || row.signNo)">验真</el-button>
              <el-button v-if="row.status === 1" link @click="doRevoke(row.signNo)">作废</el-button>
            </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 验真台 ============ -->
      <el-tab-pane label="验真台" name="verify">
        <div class="sg-verify-box">
          <div class="sg-verify-form">
            <el-input v-model="vInput" placeholder="输入签名号 SG-… 或 报告号 BG… / 体检号 TJ…" clearable
              style="width: 380px" @keyup.enter="doVerify(vInput)" />
            <el-select v-model="vType" style="width: 130px">
              <el-option label="自动识别" value="auto" />
              <el-option label="签名号" value="signNo" />
              <el-option label="报告号" value="reportNo" />
              <el-option label="体检号" value="peNo" />
            </el-select>
            <el-button type="primary" @click="doVerify(vInput)">验真</el-button>
            <span class="sg-hint">验真会重新从库里读取报告取值，再与签名时的清单比对</span>
          </div>

          <div v-if="vr" class="sg-result" :class="vr.valid ? 'pass' : 'fail'">
            <div class="sg-result-head">
              <b>{{ vr.valid ? '验签通过 · 报告可用' : (vr.found === false ? '未查到签名' : '验签未通过') }}</b>
              <span class="sg-result-reason">{{ vr.reason }}</span>
            </div>
            <div v-if="vr.found" class="sg-grid">
              <div class="gi"><label>签名号</label><span>{{ vr.signNo }}</span></div>
              <div class="gi"><label>报告号</label><span>{{ vr.reportNo || '—' }}</span></div>
              <div class="gi"><label>体检号</label><span>{{ vr.peNo || '—' }}</span></div>
              <div class="gi"><label>签名模式</label><span>{{ vr.modeText }}</span></div>
              <div class="gi"><label>摘要算法</label><span>{{ vr.digestAlg }}</span></div>
              <div class="gi"><label>签名人</label><span>{{ vr.signedBy || '—' }}</span></div>
              <div class="gi"><label>签名时间</label><span>{{ vr.signTime }}</span></div>
              <div class="gi"><label>公钥指纹</label><span class="mono">{{ vr.fingerprint || '—' }}</span></div>
              <div class="gi gi-wide"><label>签名时摘要</label><span class="mono">{{ vr.storedDigest }}</span></div>
              <div class="gi gi-wide"><label>当前重算摘要</label>
                <span class="mono" :class="vr.liveDigest && vr.liveDigest !== vr.storedDigest ? 'diff' : ''">
                  {{ vr.liveDigest || '—' }}
                </span>
              </div>
              <div class="gi"><label>签名值校验</label>
                <span class="sg-badge" :class="vr.signatureOk ? 'ok' : 'bad'">{{ vr.signatureOk ? '匹配' : '不匹配' }}</span>
              </div>
              <div class="gi"><label>内容一致性</label>
                <span class="sg-badge" :class="vr.storedDigest === vr.liveDigest ? 'ok' : 'bad'">
                  {{ vr.storedDigest === vr.liveDigest ? '一致' : '已变更' }}
                </span>
              </div>
            </div>
            <div v-if="vr.contentText" class="sg-content">
              <div class="sg-content-title">签名清单（可逐行复核）</div>
              <pre>{{ vr.contentText }}</pre>
            </div>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 密钥信息 -->
    <el-dialog v-model="keyDlg" title="当前签名密钥" width="560px" modal-class="sg-modal">
      <div class="sg-grid">
        <div class="gi"><label>签名模式</label><span>{{ key.modeText }}</span></div>
        <div class="gi"><label>算法</label><span>{{ key.alg || '—' }}</span></div>
        <div class="gi"><label>摘要算法</label><span>{{ key.digestAlg || '—' }}</span></div>
        <div class="gi"><label>密钥目录</label><span class="mono">{{ key.keydir }}</span></div>
        <div class="gi gi-wide"><label>公钥指纹（SHA-256 前 16 字节）</label><span class="mono">{{ key.fingerprint || '—' }}</span></div>
        <div class="gi gi-wide"><label>私钥文件</label><span class="mono">{{ key.privateFile || '—' }}</span></div>
        <div class="gi"><label>生成时间</label><span>{{ key.createdAt || '—' }}</span></div>
        <div class="gi"><label>就绪状态</label>
          <span class="sg-badge" :class="key.readiness && key.readiness.ready ? 'ok' : 'bad'">
            {{ key.readiness && key.readiness.ready ? '已就绪' : '未就绪' }}
          </span>
        </div>
      </div>
      <div class="sg-tip">
        私钥只留在服务器密钥目录，任何接口都不返回私钥内容；换机或重建密钥后，旧签名的验真会提示「密钥已更换」。
      </div>
      <template #footer>
        <el-button @click="keyDlg = false">关闭</el-button>
        <el-button v-if="key.mode !== 'THIRD'" @click="doKeygen">重新生成密钥</el-button>
      </template>
    </el-dialog>

    <!-- 作废原因 -->
    <el-dialog v-model="revokeDlg" title="作废签名" width="470px" modal-class="sg-modal">
      <div class="sg-revoke">
        <div class="fi">
          <label>签名号</label>
          <el-input v-model="revokeForm.signNo" readonly />
        </div>
        <div class="fi">
          <label>作废原因（必填，会记入台账）</label>
          <el-input v-model="revokeForm.reason" type="textarea" :rows="3" placeholder="如：结论更正后重出报告、报告发错人等" />
        </div>
      </div>
      <template #footer>
        <el-button @click="revokeDlg = false">取消</el-button>
        <el-button type="danger" :loading="saving" @click="submitRevoke">确认作废</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'

const D = '/admin/v2/sign'
const tab = ref('pending')
const kpi = ref({})
const saving = ref(false)

const pKeyword = ref(''); const pTotal = ref(0)
const lKeyword = ref(''); const lMode = ref(''); const lTotal = ref(0)
const pendingTableRef = ref(null); const listTableRef = ref(null)

const pendingColumns = [
  { prop: 'reportNo', label: '报告号', width: 160 },
  { prop: 'visitNo', label: '就诊号', width: 144 },
  { prop: 'peName', label: '姓名', width: 70 },
  { prop: 'reportStatus', label: '报告状态', width: 88 },
  { prop: 'abnormalCount', label: '异常项', width: 74, align: 'right' },
  { prop: 'diagCount', label: '诊断数', width: 74, align: 'right' },
  { prop: 'version', label: '版本', width: 62, align: 'right' },
  { prop: 'signedCount', label: '签名状态', minWidth: 78 },
  { prop: 'updatedAt', label: '更新时间', width: 108 }
]

const listColumns = [
  { prop: 'signNo', label: '签名号', width: 158 },
  { prop: 'reportNo', label: '报告号', width: 158 },
  { prop: 'signMode', label: '模式', width: 100 },
  { prop: 'contentDigest', label: '内容摘要', minWidth: 90 },
  { prop: 'signedBy', label: '签名人', width: 72 },
  { prop: 'signTime', label: '签名时间', width: 96 },
  { prop: 'verifyCount', label: '验签', width: 100 },
  { prop: 'status', label: '状态', width: 70 }
]

const vInput = ref(''); const vType = ref('auto'); const vr = ref(null)

function stText(s) {
  return ({ final: '已定稿', issued: '已发放', draft: '草稿', reviewing: '审核中' })[s] || s || '—'
}
function modeText(m) {
  return ({ GM: '国密 SM2', RSA: 'RSA-2048', THIRD: '第三方签章' })[m] || m || '—'
}
function short(s, n) {
  if (!s) return '—'
  return s.length > n ? s.slice(0, n) + '…' : s
}

async function loadKpi() {
  const d = await safeCall(request.get(D + '/summary', { silent: true }), null)
  if (d) { kpi.value = d; return }
  // 首次进入时若 token 正在静默续期，第一次请求会失败；稍后自动重试一次，避免首屏全是「—」
  setTimeout(async () => {
    const retry = await safeCall(request.get(D + '/summary', { silent: true }), null)
    if (retry) kpi.value = retry
  }, 1200)
}
function fetchPending(params) {
  return fetchList(D + '/pending', {
    keyword: pKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { pTotal.value = r.total; return r })
}
function fetchListPage(params) {
  return fetchList(D + '/list', {
    keyword: lKeyword.value || undefined,
    mode: lMode.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { lTotal.value = r.total; return r })
}
function reloadPending() { pendingTableRef.value?.load?.(); loadKpi() }
function reloadList() { listTableRef.value?.load?.(); loadKpi() }

// ---------- 签名 ----------
async function doSign(row) {
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/sign', { reportNo: row.reportNo, visitNo: row.visitNo }, { silent: true }), null)
    if (!d) return
    ElMessage.success(`已签名 ${d.signNo}（${modeText(d.mode)}，${d.digestAlg}）`)
    reloadPending()
  } finally { saving.value = false }
}

// ---------- 验真 ----------
async function doVerify(keyword) {
  if (!keyword) return ElMessage.warning('请输入签名号、报告号或体检号')
  const body = {}
  if (vType.value === 'signNo') body.signNo = keyword
  else if (vType.value === 'reportNo') body.reportNo = keyword
  else if (vType.value === 'peNo') body.peNo = keyword
  else if (/^SG-/i.test(keyword)) body.signNo = keyword
  else if (/^BG/i.test(keyword)) body.reportNo = keyword
  else body.peNo = keyword
  const d = await safeCall(request.post(D + '/verify', body, { silent: true }), null)
  if (!d) return
  vr.value = d
  vInput.value = keyword
  tab.value = 'verify'
  loadKpi()
  if (d.found === false) ElMessage.warning(d.reason)
  else if (d.valid) ElMessage.success('验签通过：报告未被修改')
  else ElMessage.warning('验签未通过：' + d.reason)
}

// ---------- 作废 ----------
const revokeDlg = ref(false)
const revokeForm = reactive({ signNo: '', reason: '' })
function doRevoke(signNo) {
  if (!signNo) return ElMessage.warning('该报告还没有签名')
  Object.assign(revokeForm, { signNo, reason: '' })
  revokeDlg.value = true
}
async function submitRevoke() {
  if (!revokeForm.reason.trim()) return ElMessage.warning('请填写作废原因')
  saving.value = true
  try {
    await request.post(D + '/revoke', { signNo: revokeForm.signNo, reason: revokeForm.reason.trim() })
    ElMessage.success('已作废')
    revokeDlg.value = false
    reloadPending(); reloadList()
  } finally { saving.value = false }
}

// ---------- 密钥 ----------
const keyDlg = ref(false)
const key = ref({})
async function openKey() {
  const d = await safeCall(request.get(D + '/keyinfo', { silent: true }), {})
  key.value = d || {}
  keyDlg.value = true
}
async function doKeygen() {
  await ElMessageBox.confirm(
    '重新生成密钥后，此前所有用旧密钥签出的报告都会验签失败（会提示「密钥已更换」）。确定重建？',
    '重建签名密钥', { type: 'warning' }
  )
  const d = await safeCall(request.post(D + '/keygen', { force: true }, { silent: true }), null)
  if (!d) return
  ElMessage.success(`已重建密钥，新指纹 ${d.fingerprint}`)
  openKey()
  loadKpi()
}

onMounted(() => {
  loadKpi()
  // 首屏时序兜底：ProTable 首次 load 可能早于登录态续期/列设置就绪而拿到空结果，延时补一次幂等读
  setTimeout(() => { pendingTableRef.value?.load?.() }, 900)
})
</script>

<style scoped>
.sg-page { padding: 12px 14px; }
/* 表头不折行：列宽已按内容算好，这里只兜底，避免「报告状态」「异常项」被挤成两行 */
.sg-page :deep(.el-table th.el-table__cell > .cell) { white-space: nowrap; }

.sg-kpi { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 10px; }
.sg-kpi .k { background: #fff; border: 1px solid #e6edf5; border-radius: 10px; padding: 10px 12px; min-height: 72px;
  display: flex; flex-direction: column; justify-content: center; gap: 4px; }
.sg-kpi .k b { font-size: 20px; color: #0b2340; line-height: 1.2; }
.sg-kpi .k b.num { color: #0f766e; }
.sg-kpi .k b.ok { color: #0f766e; }
.sg-kpi .k b.bad { color: #dd4a3a; }
.sg-kpi .k span { font-size: 12px; color: #7a8899; line-height: 1.35; }
.sg-kpi .k-mode b { font-size: 16px; }
.sg-kpi .k-wide { grid-column: span 1; }
.sg-kpi .k .k-ch { font-size: 15px; }
.sg-kpi .k .k-sub { display: block; font-size: 12px; color: #7a8899; white-space: normal; word-break: break-all; }

.sg-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.sg-hint { font-size: 12px; color: #7a8899; }
.sg-gap { flex: 1; }

.sg-badge { display: inline-block; padding: 1px 8px; border-radius: 10px; font-size: 12px; line-height: 18px;
  background: #eef3f9; color: #4a5b6d; white-space: nowrap; }
.sg-badge.ok { background: #e6f7f4; color: #0f766e; }
.sg-badge.wait { background: #fff4e5; color: #b06a00; }
.sg-badge.bad { background: #fdecea; color: #dd4a3a; }
.sg-badge.dead { background: #f0f0f0; color: #888; }
.sg-badge.info { background: #eef3f9; color: #4a5b6d; }

.sg-digest { font-family: Consolas, Monaco, monospace; font-size: 12px; color: #4a5b6d; white-space: nowrap; }
/* 弹窗遮罩在动画被节流/冻结的环境（内置浏览器、低性能机）下会停在 opacity:0，
   这里保证 enter 阶段立即可见、leave 阶段立即隐藏，避免出现看不见的弹窗或残留遮罩 */
:global(.el-overlay.sg-modal.dialog-fade-enter-from) { opacity: 1 !important; }
:global(.el-overlay.sg-modal.dialog-fade-leave-active) { display: none !important; }
:global(.el-overlay.sg-modal .el-overlay-dialog) { opacity: 1 !important; transform: none !important; }
/* 操作列两个 link 按钮横排不折行 */
:deep(.el-table td .cell > .el-button + .el-button) { margin-left: 6px; }
.sg-verify-cell { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; font-size: 12px; color: #4a5b6d; }
.sg-verify-cell b { color: #0b2340; }
/* 时间列两行：日期上一行、时间灰色下一行，避免 16 字符被挤成折行 */
.sg-dt { display: inline-flex; flex-direction: column; line-height: 1.35; white-space: nowrap; }
.sg-dt b { font-weight: 500; color: #0b2340; font-size: 12.5px; }
.sg-dt i { font-style: normal; color: #8b98a8; font-size: 11.5px; }
.mono { font-family: Consolas, Monaco, monospace; font-size: 12px; word-break: break-all; }

.sg-verify-box { background: #fff; border: 1px solid #e6edf5; border-radius: 10px; padding: 14px; }
.sg-verify-form { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

.sg-result { margin-top: 14px; border-radius: 10px; border: 1px solid #e6edf5; overflow: hidden; }
.sg-result.pass { border-color: #bde6df; }
.sg-result.fail { border-color: #f2c3bc; }
.sg-result-head { padding: 12px 14px; display: flex; flex-direction: column; gap: 4px; }
.sg-result.pass .sg-result-head { background: #e6f7f4; }
.sg-result.fail .sg-result-head { background: #fdecea; }
.sg-result-head b { font-size: 15px; color: #0b2340; }
.sg-result-reason { font-size: 12.5px; color: #4a5b6d; }

.sg-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px 18px; padding: 14px; }
.sg-result .sg-grid { border-top: 1px solid #eef3f9; }
.sg-grid .gi { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.sg-grid .gi label { font-size: 11.5px; color: #8b98a8; }
.sg-grid .gi span { font-size: 13px; color: #0b2340; word-break: break-all; white-space: normal; }
.sg-grid .gi-wide { grid-column: 1 / -1; }
.sg-grid .diff { color: #dd4a3a; }

.sg-content { border-top: 1px solid #eef3f9; padding: 12px 14px 14px; }
.sg-content-title { font-size: 12px; color: #8b98a8; margin-bottom: 6px; }
:deep(.el-table td .cell) { --el-table-cell-line-height: 1.45; }
.sg-content pre { margin: 0; padding: 10px 12px; background: #f7fafd; border-radius: 8px; font-size: 12px;
  line-height: 1.7; color: #33475b; white-space: pre-wrap; word-break: break-all; }

.sg-tip { margin-top: 12px; padding: 10px 12px; background: #f7fafd; border-radius: 8px; font-size: 12px; color: #7a8899; }

.sg-revoke { display: flex; flex-direction: column; gap: 12px; }
.sg-revoke .fi { display: flex; flex-direction: column; gap: 4px; }
.sg-revoke .fi label { font-size: 12px; color: #7a8899; }

@media (max-width: 1200px) {
  .sg-kpi { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
