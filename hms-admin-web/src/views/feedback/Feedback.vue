<template>
  <div class="fb-page">
    <div class="fb-kpi">
      <div class="k"><b>{{ kpi.scored }}</b><span>已评价</span></div>
      <div class="k"><b class="num">{{ fmt(kpi.avgScore, 2) }}</b><span>平均分（5 分制）</span></div>
      <div class="k"><b class="num">{{ fmt(kpi.goodRate, 1) }}%</b><span>好评率（≥4 分）</span></div>
      <div class="k"><b class="num" :class="kpi.nps >= 0 ? 'ok' : 'bad'">{{ fmt(kpi.nps, 1) }}</b><span>NPS 净推荐值</span></div>
      <div class="k"><b>{{ kpi.pendingScore }}</b><span>待评价</span></div>
      <div class="k"><b :class="kpi.complaintPending ? 'bad' : ''">{{ kpi.complaintPending }}</b><span>投诉待受理</span></div>
      <div class="k"><b>{{ kpi.complaintOpen }}</b><span>投诉在办</span></div>
      <div class="k k-wide">
        <b class="k-ch">{{ channelText(kpi.channel) }}</b>
        <span>评价渠道 · ≤{{ kpi.lowThreshold }} 分自动转投诉 · 链接 {{ kpi.expireDays }} 天有效</span>
      </div>
    </div>

    <el-tabs v-model="tab" class="fb-tabs">
      <!-- ============ 评价记录 ============ -->
      <el-tab-pane label="评价记录" name="score">
        <div class="fb-bar">
          <el-input v-model="sKeyword" placeholder="评价单号 / 就诊号 / 体检号 / 姓名 / 科室" clearable style="width: 280px"
            @keyup.enter="reloadScore" @clear="reloadScore" />
          <el-select v-model="sStatus" placeholder="全部状态" clearable style="width: 130px" @change="reloadScore">
            <el-option label="全部状态" value="" />
            <el-option label="待评价" :value="1" />
            <el-option label="已评价" :value="2" />
          </el-select>
          <el-select v-model="sChannel" placeholder="全部渠道" clearable style="width: 140px" @change="reloadScore">
            <el-option label="全部渠道" value="" />
            <el-option label="院内扫码" value="QR" />
            <el-option label="短信链接" value="SMS" />
            <el-option label="自助机" value="SELF" />
            <el-option label="公众号" value="PUBLIC" />
          </el-select>
          <el-button @click="reloadScore">查询</el-button>
          <span class="fb-hint">共 {{ sTotal }} 条</span>
        </div>
        <ProTable ref="scoreTableRef" :columns="scoreColumns" :fetch="fetchScore" actions :action-width="150"
          storage-key="hms-cols-feedback-score" page-code="/feedback" hide-export>
          <template #toolbar>
            <el-button type="primary" class="fb-primary" @click="openSend">发起评价</el-button>
            <el-button @click="batchSend">按最近报告批量发起</el-button>
          </template>
          <template #col-channel="{ row }">
            <span class="fb-badge">{{ channelText(row.channel) }}</span>
          </template>
          <template #col-score="{ row }">
            <span v-if="row.score == null" class="fb-badge wait">未评</span>
            <span v-else class="fb-score" :class="row.score <= 2 ? 'low' : (row.score >= 4 ? 'good' : '')">
              {{ row.score }} 分
            </span>
          </template>
          <template #col-nps="{ row }">{{ row.nps == null ? '—' : row.nps }}</template>
          <template #col-status="{ row }">
            <span class="fb-badge" :class="row.status === 2 ? 'ok' : (row.status === 3 ? 'dead' : 'wait')">
              {{ row.status === 2 ? '已评价' : (row.status === 3 ? '已过期' : '待评价') }}
            </span>
          </template>
          <template #actions="{ row }">
            <template v-if="row && row.id">
              <el-button v-if="row.status === 1" link type="primary" @click="openSubmit(row)">代填评价</el-button>
              <el-button v-if="row.lowScore && row.status === 2" link type="primary" @click="goComplaint(row)">看投诉</el-button>
            </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 投诉工单 ============ -->
      <el-tab-pane label="投诉工单" name="complaint">
        <div class="fb-bar">
          <el-input v-model="cKeyword" placeholder="工单号 / 姓名 / 科室 / 内容" clearable style="width: 260px"
            @keyup.enter="reloadComplaint" @clear="reloadComplaint" />
          <el-select v-model="cStatus" placeholder="全部状态" clearable style="width: 130px" @change="reloadComplaint">
            <el-option label="全部状态" value="" />
            <el-option label="待受理" :value="1" />
            <el-option label="处理中" :value="2" />
            <el-option label="待回访" :value="3" />
            <el-option label="已关闭" :value="4" />
          </el-select>
          <el-select v-model="cLevel" placeholder="全部等级" clearable style="width: 130px" @change="reloadComplaint">
            <el-option label="全部等级" value="" />
            <el-option label="一般" :value="1" />
            <el-option label="较严重" :value="2" />
            <el-option label="重大" :value="3" />
          </el-select>
          <el-button @click="reloadComplaint">查询</el-button>
          <span class="fb-hint">共 {{ cTotal }} 单</span>
        </div>
        <ProTable ref="complaintTableRef" :columns="complaintColumns" :fetch="fetchComplaint" actions :action-width="210"
          storage-key="hms-cols-feedback-complaint" page-code="/feedback" hide-export>
          <template #toolbar>
            <el-button type="primary" class="fb-primary" @click="openComplaint()">登记投诉</el-button>
          </template>
          <template #col-source="{ row }">
            <span class="fb-badge">{{ sourceText(row.source) }}</span>
          </template>
          <template #col-level="{ row }">
            <span class="fb-badge" :class="row.level === 3 ? 'bad' : (row.level === 2 ? 'warn' : '')">
              {{ row.level === 3 ? '重大' : (row.level === 2 ? '较严重' : '一般') }}
            </span>
          </template>
          <template #col-status="{ row }">
            <span class="fb-badge" :class="row.status === 4 ? 'ok' : (row.status === 1 ? 'warn' : 'info')">
              {{ stText(row.status) }}
            </span>
          </template>
          <template #col-content="{ row }">
            <span class="fb-ellip" :title="row.content">{{ row.content }}</span>
          </template>
          <template #actions="{ row }">
            <template v-if="row && row.id">
              <el-button v-if="row.status === 1" link type="primary" @click="doHandle(row, 'accept')">受理</el-button>
              <el-button v-if="row.status === 2" link type="primary" @click="doHandle(row, 'handle')">处理</el-button>
              <el-button v-if="row.status === 3" link type="primary" @click="openRevisit(row)">回访</el-button>
              <el-button v-if="row.status !== 4" link @click="doHandle(row, 'close')">关闭</el-button>
              <el-button v-if="row.status === 4" link type="info" @click="openTrace(row)">记录</el-button>
            </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 科室排行 ============ -->
      <el-tab-pane label="科室排行" name="rank">
        <div class="fb-bar">
          <span class="fb-hint">按已提交评价统计；低分口径为 ≤{{ kpi.lowThreshold }} 分</span>
        </div>
        <el-table :data="rank" size="small" class="fb-rank" show-summary :summary-method="rankSummary">
          <el-table-column prop="deptName" label="科室" min-width="160" />
          <el-table-column prop="count" label="参评数" width="100" align="right" />
          <el-table-column prop="avgScore" label="平均分" width="110" align="right">
            <template #default="{ row }">
              <span class="fb-score" :class="row.avgScore <= 2 ? 'low' : (row.avgScore >= 4 ? 'good' : '')">{{ row.avgScore }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="goodCount" label="好评数" width="100" align="right" />
          <el-table-column prop="lowCount" label="低分数" width="100" align="right" />
        </el-table>
      </el-tab-pane>
    </el-tabs>

    <!-- 发起评价 -->
    <el-dialog v-model="sendDlg" title="发起满意度评价" width="520px" append-to-body>
      <div class="fb-form">
        <div class="fi"><label>就诊号 <i>*</i></label><el-input v-model="sendForm.visitNo" placeholder="如 V20270102001" /></div>
        <div class="fi"><label>体检号</label><el-input v-model="sendForm.peNo" /></div>
        <div class="fi"><label>姓名</label><el-input v-model="sendForm.personName" /></div>
        <div class="fi"><label>手机号</label><el-input v-model="sendForm.phone" placeholder="用于短信/回访，院内扫码可不填" /></div>
        <div class="fi"><label>被评科室</label><el-input v-model="sendForm.deptName" placeholder="如 检验科" /></div>
      </div>
      <div class="fb-tip">发起后生成评价单号与扫码地址（/c-feedback.html?no=…），当前渠道：{{ channelText(kpi.channel) }}</div>
      <template #footer>
        <el-button @click="sendDlg = false">取消</el-button>
        <el-button type="primary" class="fb-primary" :loading="saving" @click="doSend">确定发起</el-button>
      </template>
    </el-dialog>

    <!-- 代填评价 -->
    <el-dialog v-model="submitDlg" title="代填满意度评价" width="520px" append-to-body>
      <div class="fb-form">
        <div class="fi"><label>评价单号</label><el-input v-model="submitForm.feedbackNo" disabled /></div>
        <div class="fi"><label>评分（1~5）<i>*</i></label>
          <el-rate v-model="submitForm.score" :max="5" show-score score-template="{value} 分" />
        </div>
        <div class="fi"><label>NPS（0~10，推荐意愿）</label>
          <el-input-number v-model="submitForm.nps" :min="0" :max="10" controls-position="right" style="width: 140px" />
        </div>
        <div class="fi"><label>标签</label><el-input v-model="submitForm.tags" placeholder="如 态度好,等待久（逗号分隔）" /></div>
        <div class="fi"><label>意见</label><el-input v-model="submitForm.comment" type="textarea" :rows="2" /></div>
      </div>
      <div class="fb-tip">评分 ≤{{ kpi.lowThreshold }} 分会自动生成投诉工单，交给客服跟进。</div>
      <template #footer>
        <el-button @click="submitDlg = false">取消</el-button>
        <el-button type="primary" class="fb-primary" :loading="saving" @click="doSubmit">提交</el-button>
      </template>
    </el-dialog>

    <!-- 登记投诉 -->
    <el-dialog v-model="cpDlg" title="登记投诉" width="560px" append-to-body>
      <div class="fb-form">
        <div class="fi"><label>投诉内容 <i>*</i></label>
          <el-input v-model="cpForm.content" type="textarea" :rows="3" placeholder="客户原话或事情经过" />
        </div>
        <div class="fi"><label>来源</label>
          <el-select v-model="cpForm.source" style="width: 160px">
            <el-option label="手工登记" :value="2" />
            <el-option label="电话" :value="3" />
            <el-option label="现场" :value="4" />
          </el-select>
        </div>
        <div class="fi"><label>等级</label>
          <el-select v-model="cpForm.level" style="width: 160px">
            <el-option label="一般" :value="1" />
            <el-option label="较严重" :value="2" />
            <el-option label="重大" :value="3" />
          </el-select>
        </div>
        <div class="fi"><label>体检号 / 就诊号</label><el-input v-model="cpForm.visitNo" /></div>
        <div class="fi"><label>姓名</label><el-input v-model="cpForm.personName" /></div>
        <div class="fi"><label>手机号</label><el-input v-model="cpForm.phone" /></div>
        <div class="fi"><label>涉及科室</label><el-input v-model="cpForm.deptName" /></div>
      </div>
      <template #footer>
        <el-button @click="cpDlg = false">取消</el-button>
        <el-button type="primary" class="fb-primary" :loading="saving" @click="doSaveComplaint">确定登记</el-button>
      </template>
    </el-dialog>

    <!-- 处理轨迹 -->
    <el-drawer v-model="traceDrawer" title="投诉处理记录" size="460px" append-to-body>
      <div v-if="traceRow" class="fb-trace">
        <div class="tr-h">{{ traceRow.complaintNo }} · {{ stText(traceRow.status) }}</div>
        <div class="tr-row"><span>客户</span><b>{{ traceRow.personName || '—' }} {{ traceRow.phone || '' }}</b></div>
        <div class="tr-row"><span>科室</span><b>{{ traceRow.deptName || '—' }}</b></div>
        <div class="tr-row"><span>投诉内容</span><b>{{ traceRow.content }}</b></div>
        <div class="tr-row"><span>受理</span><b>{{ traceRow.acceptAt || '—' }} {{ traceRow.assignee || '' }}</b></div>
        <div class="tr-row"><span>处理</span><b>{{ traceRow.handleAt || '—' }} {{ traceRow.handleNote || '' }}</b></div>
        <div class="tr-row"><span>回访</span><b>{{ traceRow.revisitAt || '—' }} {{ traceRow.revisitNote || '' }}
          {{ traceRow.revisitScore ? '（回访评分 ' + traceRow.revisitScore + ' 分）' : '' }}</b></div>
        <div class="tr-row"><span>关闭</span><b>{{ traceRow.closedAt || '—' }} {{ traceRow.closedBy || '' }}</b></div>
      </div>
    </el-drawer>

    <!-- 回访（含回访评分） -->
    <el-dialog v-model="rvVisible" :title="'回访 ' + rvForm.no" width="470px" append-to-body>
      <div class="fb-form">
        <div class="fi"><label>回访满意度</label>
          <el-rate v-model="rvForm.score" :max="5" show-score score-template="{value} 分" />
        </div>
        <div class="fi"><label>回访记录 <i>*</i></label>
          <el-input v-model="rvForm.note" type="textarea" :rows="3" placeholder="如：电话回访，客户认可处理结果，同意结案" />
        </div>
      </div>
      <template #footer>
        <el-button @click="rvVisible = false">取消</el-button>
        <el-button type="primary" :loading="rvSaving" @click="submitRevisit">保存回访</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'

const D = '/admin/v2/feedback'
const tab = ref('score')
const kpi = ref({})
const saving = ref(false)
const rank = ref([])

const sKeyword = ref(''); const sStatus = ref(''); const sChannel = ref(''); const sTotal = ref(0)
const cKeyword = ref(''); const cStatus = ref(''); const cLevel = ref(''); const cTotal = ref(0)
const scoreTableRef = ref(null); const complaintTableRef = ref(null)

const scoreColumns = [
  { prop: 'feedbackNo', label: '评价单号', width: 150 },
  { prop: 'visitNo', label: '就诊号', width: 132 },
  { prop: 'peNo', label: '体检号', width: 132 },
  { prop: 'personName', label: '姓名', width: 96 },
  { prop: 'deptName', label: '被评科室', width: 110 },
  { prop: 'channel', label: '渠道', width: 86 },
  { prop: 'score', label: '评分', width: 86 },
  { prop: 'nps', label: 'NPS', width: 70, align: 'right' },
  { prop: 'comment', label: '意见', minWidth: 180 },
  { prop: 'status', label: '状态', width: 92 },
  { prop: 'submitAt', label: '提交时间', width: 138 }
]

const complaintColumns = [
  { prop: 'complaintNo', label: '工单号', width: 148 },
  { prop: 'source', label: '来源', width: 86 },
  { prop: 'personName', label: '客户', width: 96 },
  { prop: 'deptName', label: '科室', width: 110 },
  { prop: 'level', label: '等级', width: 92 },
  { prop: 'content', label: '投诉内容', minWidth: 220 },
  { prop: 'status', label: '状态', width: 92 },
  { prop: 'assignee', label: '处理人', width: 96 },
  { prop: 'revisitScore', label: '回访分', width: 84, align: 'right' },
  { prop: 'createTime', label: '登记时间', width: 138 }
]

function fmt(v, n = 0) {
  const x = Number(v)
  if (!isFinite(x)) return '0'
  return n ? x.toFixed(n) : String(x)
}
function channelText(c) {
  return ({ QR: '院内扫码', SMS: '短信链接', SELF: '自助机', PUBLIC: '公众号' })[c] || c || '未配置'
}
function stText(s) {
  return ({ 1: '待受理', 2: '处理中', 3: '待回访', 4: '已关闭' })[s] || '—'
}
function sourceText(s) {
  return ({ 1: '低分自动', 2: '手工登记', 3: '电话', 4: '现场' })[s] || '—'
}

async function loadKpi() {
  const d = await safeCall(request.get(D + '/summary', { silent: true }), null)
  if (d) kpi.value = d
}
async function loadRank() {
  const d = await safeCall(request.get(D + '/dept/rank', { silent: true }), [])
  rank.value = Array.isArray(d) ? d : []
}
function rankSummary({ columns }) {
  const rows = rank.value
  const cnt = rows.reduce((s, r) => s + Number(r.count || 0), 0)
  const avg = cnt ? rows.reduce((s, r) => s + Number(r.avgScore || 0) * Number(r.count || 0), 0) / cnt : 0
  return columns.map((c, i) => {
    if (i === 0) return '合计'
    if (c.property === 'count') return cnt
    if (c.property === 'avgScore') return avg.toFixed(2)
    if (c.property === 'goodCount') return rows.reduce((s, r) => s + Number(r.goodCount || 0), 0)
    if (c.property === 'lowCount') return rows.reduce((s, r) => s + Number(r.lowCount || 0), 0)
    return ''
  })
}

function fetchScore(params) {
  return fetchList(D + '/score/list', {
    status: sStatus.value === '' ? undefined : sStatus.value,
    channel: sChannel.value || undefined,
    keyword: sKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { sTotal.value = r.total; return r })
}
function fetchComplaint(params) {
  return fetchList(D + '/complaint/list', {
    status: cStatus.value === '' ? undefined : cStatus.value,
    level: cLevel.value === '' ? undefined : cLevel.value,
    keyword: cKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { cTotal.value = r.total; return r })
}
function reloadScore() { scoreTableRef.value?.load?.(); loadKpi() }
function reloadComplaint() { complaintTableRef.value?.load?.(); loadKpi() }

/* 从评价记录跳到投诉工单：按客户/就诊号自动筛选，避免人工再找一次 */
function goComplaint(row) {
  cKeyword.value = row.personName || row.visitNo || ''
  cStatus.value = ''
  tab.value = 'complaint'
  nextTick(() => reloadComplaint())
}

// ---------- 发起 / 提交 ----------
const sendDlg = ref(false)
const sendForm = reactive({ visitNo: '', peNo: '', personName: '', phone: '', deptName: '' })
function openSend() {
  Object.assign(sendForm, { visitNo: '', peNo: '', personName: '', phone: '', deptName: '' })
  sendDlg.value = true
}
async function doSend() {
  if (!sendForm.visitNo) return ElMessage.warning('请填写就诊号')
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/score/send', { ...sendForm }, { silent: true }), null)
    if (!d) return
    ElMessage.success(`已发起：${d.feedbackNo}，扫码地址 ${d.url}`)
    sendDlg.value = false
    reloadScore()
  } finally { saving.value = false }
}
async function batchSend() {
  const d = await safeCall(request.post(D + '/score/batch-send', { days: 3, limit: 200 }, { silent: true }), null)
  if (!d) return
  ElMessage.success(`扫描最近 3 天已发放报告 ${d.scanned} 份，新生成评价单 ${d.created} 条`)
  reloadScore()
}

const submitDlg = ref(false)
const submitForm = reactive({ feedbackNo: '', score: 0, nps: 8, tags: '', comment: '' })
function openSubmit(row) {
  Object.assign(submitForm, { feedbackNo: row.feedbackNo, score: 0, nps: 8, tags: '', comment: '' })
  submitDlg.value = true
}
async function doSubmit() {
  if (!submitForm.score) return ElMessage.warning('请先打分')
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/score/submit', { ...submitForm }, { silent: true }), null)
    if (!d) return
    if (d.complaintNo) ElMessage.warning(`已提交，低分已自动生成投诉工单 ${d.complaintNo}`)
    else ElMessage.success('已提交评价')
    submitDlg.value = false
    reloadScore()
    complaintTableRef.value?.load?.()
  } finally { saving.value = false }
}

// ---------- 投诉 ----------
const cpDlg = ref(false)
const cpForm = reactive({ content: '', source: 2, level: 1, visitNo: '', personName: '', phone: '', deptName: '' })
function openComplaint() {
  Object.assign(cpForm, { content: '', source: 2, level: 1, visitNo: '', personName: '', phone: '', deptName: '' })
  cpDlg.value = true
}
async function doSaveComplaint() {
  if (!cpForm.content) return ElMessage.warning('请填写投诉内容')
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/complaint/save', { ...cpForm }, { silent: true }), null)
    if (!d) return
    ElMessage.success(`已登记：${d.complaintNo}`)
    cpDlg.value = false
    reloadComplaint()
  } finally { saving.value = false }
}

async function doHandle(row, action) {
  const label = ({ accept: '受理', handle: '处理', revisit: '回访', close: '关闭' })[action]
  let payload = { id: row.id, action, operator: 'admin' }
  try {
    if (action === 'handle') {
      const { value } = await ElMessageBox.prompt('请填写处理结果（做了什么、客户是否接受）', `处理 ${row.complaintNo}`, {
        inputPlaceholder: '如：已加开窗口并当面致歉'
      })
      payload.handleNote = value
    } else if (action === 'close') {
      const { value } = await ElMessageBox.prompt('关闭前请确认：客户是否已回访、问题是否已解决', `关闭 ${row.complaintNo}`, {
        inputPlaceholder: '如：回访满意，结案',
        inputValue: '回访满意，结案'
      })
      payload.closeNote = value
    } else if (action === 'accept') {
      await ElMessageBox.confirm(`受理 ${row.complaintNo} 并指派给当前操作人？`, '受理投诉')
      payload.operator = '客服'
    }
  } catch { return }
  const d = await safeCall(request.post(D + '/complaint/handle', payload, { silent: true }), null)
  if (!d) return
  ElMessage.success(`已${label}（当前状态：${stText(d.status)}）`)
  reloadComplaint()
}

const traceDrawer = ref(false)
const traceRow = ref(null)
function openTrace(row) { traceRow.value = row; traceDrawer.value = true }

/* 回访：采集回访评分 + 回访记录（评分用于「回访满意度」统计） */
const rvVisible = ref(false)
const rvForm = reactive({ id: null, no: '', score: 4, note: '' })
function openRevisit(row) {
  rvForm.id = row.id; rvForm.no = row.complaintNo; rvForm.score = 4; rvForm.note = ''
  rvVisible.value = true
}
const rvSaving = ref(false)
async function submitRevisit() {
  if (!rvForm.note.trim()) return ElMessage.warning('请填写回访记录')
  rvSaving.value = true
  try {
    const d = await safeCall(request.post(D + '/complaint/handle', {
      id: rvForm.id, action: 'revisit', operator: 'admin',
      revisitScore: rvForm.score, revisitNote: rvForm.note.trim()
    }, { silent: true }), null)
    if (!d) return
    ElMessage.success(`已回访（回访评分 ${rvForm.score} 分，当前状态：${stText(d.status)}）`)
    rvVisible.value = false
    reloadComplaint(); loadKpi(); loadRank()
  } finally { rvSaving.value = false }
}

onMounted(() => { loadKpi(); loadRank() })
</script>

<style scoped>
.fb-page { padding: 4px 2px 12px; }
.fb-kpi { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.fb-kpi .k { flex: 1 1 112px; min-width: 112px; background: #f7fafc; border: 1px solid #e6eef6; border-radius: 8px; padding: 8px 12px; }
.fb-kpi .k b { display: block; font-size: 17px; color: #0b2340; line-height: 1.25; }
.fb-kpi .k b.num { color: #0f766e; }
.fb-kpi .k b.ok { color: #0f766e; }
.fb-kpi .k b.bad { color: #dd4a3a; }
.fb-kpi .k span { font-size: 11.5px; color: #7b8a9a; }
.fb-kpi .k-wide { flex: 1.5 1 190px; background: #eef8f6; border-color: #cdeae4; }
.fb-kpi .k-ch { font-size: 14px !important; color: #0f766e !important; }
.fb-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.fb-hint { font-size: 12px; color: #7b8a9a; }
.fb-badge { display: inline-block; font-size: 11.5px; padding: 1px 7px; border-radius: 5px; background: #eef2f7; color: #5b6b7d; }
.fb-badge.ok { background: #eef8f6; color: #0f766e; }
.fb-badge.wait { background: #fff6e8; color: #b4530a; }
.fb-badge.warn { background: #fff6e8; color: #b4530a; }
.fb-badge.bad { background: #fdf2f0; color: #dd4a3a; }
.fb-badge.dead { background: #f1f3f6; color: #9aa7b5; }
.fb-badge.info { background: #eef2fb; color: #3f5b8f; }
.fb-score { font-weight: 600; color: #0b2340; }
.fb-score.good { color: #0f766e; }
.fb-score.low { color: #dd4a3a; }
.fb-ellip { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fb-primary { background: #0f766e; border-color: #0f766e; }
.fb-form { display: flex; flex-direction: column; gap: 10px; }
.fb-form .fi { display: flex; flex-direction: column; gap: 4px; }
.fb-form .fi > label { font-size: 12px; color: #5b6b7d; font-weight: 600; }
.fb-form .fi > label i { color: #dd4a3a; font-style: normal; }
.fb-tip { font-size: 11.5px; color: #7b8a9a; background: #f4f8fc; border-radius: 6px; padding: 6px 9px; margin-top: 10px; line-height: 1.5; }
.fb-rank { margin-top: 4px; }
.fb-trace { font-size: 12.5px; color: #46566a; line-height: 1.7; }
.fb-trace .tr-h { font-size: 14px; font-weight: 600; color: #0b2340; margin-bottom: 10px; }
.fb-trace .tr-row { display: grid; grid-template-columns: 78px 1fr; gap: 8px; padding: 6px 0; border-bottom: 1px dashed #eef2f7; }
.fb-trace .tr-row span { color: #8b98a8; }
</style>
