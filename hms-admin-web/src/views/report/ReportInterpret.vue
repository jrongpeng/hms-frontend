<template>
  <div class="iv-page">
    <div class="iv-kpi">
      <div class="k"><b class="num">{{ kpi.total ?? 0 }}</b><span>解读总量</span></div>
      <div class="k"><b :class="kpi.pending ? 'bad' : 'num'">{{ kpi.pending ?? 0 }}</b><span>待答复（未闭环）</span></div>
      <div class="k"><b class="num">{{ kpi.replied ?? 0 }}</b><span>已答复</span></div>
      <div class="k"><b>{{ kpi.closed ?? 0 }}</b><span>已关闭</span></div>
      <div class="k"><b>{{ kpi.todayAsk ?? 0 }}</b><span>今日提问</span></div>
      <div class="k"><b>{{ kpi.todayReply ?? 0 }}</b><span>今日答复</span></div>
      <div class="k"><b>{{ avgText }}</b><span>平均答复时长（分钟）</span></div>
      <div class="k"><b class="k-ch" :class="kpi.enabled ? 'ok' : 'bad'">{{ kpi.enabled ? '已开放' : '未开放' }}</b><span>C 端解读入口（c.interpret.enabled）</span></div>
    </div>

    <div class="iv-bar">
      <el-select v-model="status" style="width: 132px" @change="reload">
        <el-option label="全部状态" value="" />
        <el-option label="待答复" value="0" />
        <el-option label="已答复" value="1" />
        <el-option label="已关闭" value="2" />
      </el-select>
      <el-input v-model="keyword" placeholder="体检号 / 姓名 / 手机 / 报告号 / 问题关键字" clearable style="width: 320px"
        @keyup.enter="reload" @clear="reload" />
      <el-button @click="reload">查询</el-button>
      <span class="iv-hint">共 {{ total }} 条</span>
    </div>

    <ProTable ref="tableRef" :columns="columns" :fetch="fetchPage" actions :action-width="104"
      storage-key="hms-cols-report-interpret" page-code="/report-interpret" hide-export>
      <template #col-visitNo="{ row }">
        <span class="mono">{{ row.visitNo || '—' }}</span>
      </template>
      <template #col-name="{ row }">
        <span class="iv-link" @click="openDetail(row)">{{ row.name || '—' }}</span>
      </template>
      <template #col-channel="{ row }">
        <span class="iv-badge info">{{ chText(row.channel) }}</span>
      </template>
      <template #col-question="{ row }">
        <span class="iv-q iv-link" :title="row.question" @click="openDetail(row)">{{ row.question }}</span>
      </template>
      <template #col-status="{ row }">
        <span class="iv-badge" :class="stCls(row.status)">{{ stText(row.status) }}</span>
      </template>
      <template #col-askTime="{ row }">
        <span class="iv-dt"><b>{{ dtDate(row.askTime) }}</b><i>{{ dtTime(row.askTime) }}</i></span>
      </template>
      <template #col-replyBy="{ row }">
        <span class="iv-rb">{{ row.replyBy || '—' }}</span>
      </template>
      <template #col-replyTime="{ row }">
        <span class="iv-dt"><b>{{ dtDate(row.replyTime) }}</b><i>{{ dtTime(row.replyTime) }}</i></span>
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openReply(row)">{{ row.status === 1 ? '追加' : '答复' }}</el-button>
        <el-button v-if="row.status !== 2" link type="danger" @click="openClose(row)">关闭</el-button>
      </template>
    </ProTable>

    <!-- 答复 -->
    <el-dialog v-model="replyDlg" title="答复受检者" width="470" append-to-body modal-class="iv-modal">
      <div class="iv-ask">
        <div class="iv-ask-t">{{ replyRow.name || '受检者' }} · {{ replyRow.visitNo || '' }}</div>
        <div class="iv-ask-q">{{ replyRow.question }}</div>
      </div>
      <div class="ff-field">
        <label class="ff-lb">答复内容</label>
        <el-input v-model="replyForm.answer" type="textarea" :rows="6"
          placeholder="请说明指标含义、是否需要复查或用药、生活注意事项，并提示遵医嘱线下就诊；内容将原样展示给受检者（2~2000 字）。" />
      </div>
      <div class="ff-field">
        <label class="ff-lb">答复人</label>
        <el-input v-model="replyForm.by" placeholder="如：总检医师 张主任" />
      </div>
      <template #footer>
        <div class="iv-foot">
          <span class="iv-tip">{{ replyForm.answer.length }} / 2000</span>
          <el-button @click="replyDlg = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitReply">提交答复</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 详情 -->
    <el-dialog v-model="detailDlg" title="解读详情" width="470" append-to-body modal-class="iv-modal">
      <div class="iv-dl">
        <div class="iv-dl-row"><span>体检号</span><b class="mono">{{ cur.visitNo || '—' }}</b></div>
        <div class="iv-dl-row"><span>报告号</span><b class="mono">{{ cur.reportNo || '—' }}</b></div>
        <div class="iv-dl-row"><span>姓名 / 手机</span><b>{{ cur.name || '—' }} / {{ cur.phone || '—' }}</b></div>
        <div class="iv-dl-row"><span>渠道</span><b>{{ chText(cur.channel) }}</b></div>
        <div class="iv-dl-row"><span>状态</span><b><span class="iv-badge" :class="stCls(cur.status)">{{ stText(cur.status) }}</span></b></div>
        <div class="iv-dl-row"><span>提问时间</span><b>{{ cur.askTime || '—' }}</b></div>
        <div class="iv-dl-row"><span>答复人</span><b>{{ cur.replyBy || '—' }}</b></div>
        <div class="iv-dl-row"><span>答复时间</span><b>{{ cur.replyTime || '—' }}</b></div>
      </div>
      <div class="iv-ask">
        <div class="iv-ask-t">受检者提问</div>
        <div class="iv-ask-q">{{ cur.question }}</div>
      </div>
      <div v-if="cur.answer" class="iv-ans">
        <div class="iv-ask-t">医生答复</div>
        <div class="iv-ask-q">{{ cur.answer }}</div>
      </div>
      <div v-if="cur.remark" class="iv-ask">
        <div class="iv-ask-t">关闭备注</div>
        <div class="iv-ask-q">{{ cur.remark }}</div>
      </div>
      <template #footer>
        <el-button @click="detailDlg = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 关闭 -->
    <el-dialog v-model="closeDlg" title="关闭这次解读" width="470" append-to-body modal-class="iv-modal">
      <div class="iv-tip-line">关闭后受检者不能再追加提问，已答复的内容仍可查看。</div>
      <div class="ff-field">
        <label class="ff-lb">关闭原因（内部留痕，可选）</label>
        <el-input v-model="closeRemark" type="textarea" :rows="3" placeholder="如：已电话沟通并建议复查，无需继续线上答复。" />
      </div>
      <template #footer>
        <el-button @click="closeDlg = false">取消</el-button>
        <el-button type="danger" :loading="saving" @click="submitClose">确认关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { safeCall } from '@/api'
import request from '@/utils/request'

const D = '/admin/v2/interpret'
const kpi = ref({})
const status = ref(''); const keyword = ref(''); const total = ref(0)
const tableRef = ref(null)
const saving = ref(false)

const columns = [
  { prop: 'visitNo', label: '体检号', width: 126 },
  { prop: 'name', label: '姓名', width: 76 },
  { prop: 'channel', label: '渠道', width: 70 },
  { prop: 'status', label: '状态', width: 70 },
  { prop: 'question', label: '问题', minWidth: 200 },
  { prop: 'askTime', label: '提问时间', width: 86 },
  { prop: 'replyBy', label: '答复人', width: 100 },
  { prop: 'replyTime', label: '答复时间', width: 86 }
]

function stText(s) { return ({ 0: '待答复', 1: '已答复', 2: '已关闭' })[s] ?? (s == null ? '—' : String(s)) }
function stCls(s) { return ({ 0: 'wait', 1: 'ok', 2: 'dead' })[s] || 'info' }
function chText(c) {
  return ({ MINIAPP: '小程序', MP_H5: '公众号', H5: '独立H5' })[c] || c || '—'
}
function dtDate(v) { return v ? String(v).slice(0, 10) : '—' }
function dtTime(v) { return v && String(v).length > 10 ? String(v).slice(11, 16) : '' }

async function loadKpi() {
  const d = await safeCall(request.get(D + '/summary', { silent: true }), null)
  if (d) { kpi.value = d; return }
  // 首屏兜底：首次进入时登录态可能正在静默续期，延时补两次幂等读，避免整屏停在默认值
  ;[1200, 2400].forEach((ms) => setTimeout(async () => {
    if (kpi.value && kpi.value.total != null) return
    const retry = await safeCall(request.get(D + '/summary', { silent: true }), null)
    if (retry) kpi.value = retry
  }, ms))
}
function reload() { tableRef.value?.load?.(); loadKpi() }

/**
 * 列表：异常要抛给 ProTable（它自带 2.5s 重试两次），
 * 不要在这里吞异常返回空数组，否则首屏撞上登录态续期就会永久显示「共 0 条」。
 */
async function fetchPage(params) {
  const d = await request.get(D + '/list', {
    params: {
      status: status.value === '' ? undefined : status.value,
      keyword: keyword.value || undefined,
      page: params.pageNum,
      size: params.pageSize
    },
    silent: true
  })
  const list = (d && (d.list || d.records)) || []
  total.value = Number(d && d.total) || list.length
  return { list, total: total.value }
}

/** 平均时长：0 但确有答复时显示「<1」，避免误读成「零分钟」 */
const avgText = computed(() => {
  const v = kpi.value?.avgMinutes
  if (v == null) return '—'
  if (Number(v) === 0 && Number(kpi.value?.todayReply || 0) > 0) return '<1'
  return v
})

const cur = ref({})
const detailDlg = ref(false)
async function openDetail(row) {
  cur.value = { ...row }
  detailDlg.value = true
  const d = await safeCall(request.get(D + '/detail', { params: { id: row.id }, silent: true }), null)
  if (d) cur.value = { ...row, ...d }
}

const replyDlg = ref(false); const replyRow = ref({})
const replyForm = reactive({ answer: '', by: '总检医师' })
function openReply(row) {
  replyRow.value = row
  replyForm.answer = row.answer || ''
  replyForm.by = row.replyBy || '总检医师'
  replyDlg.value = true
}
async function submitReply() {
  const answer = replyForm.answer.trim()
  if (answer.length < 2) return ElMessage.warning('请填写答复内容（至少 2 个字）')
  saving.value = true
  try {
    await request.post(D + '/reply', { id: replyRow.value.id, answer, replyBy: replyForm.by.trim() || '总检医师' })
    ElMessage.success('已答复，受检者可在「我的体检」里查看')
    replyDlg.value = false
    reload()
  } finally { saving.value = false }
}

const closeDlg = ref(false); const closeRow = ref({}); const closeRemark = ref('')
function openClose(row) { closeRow.value = row; closeRemark.value = ''; closeDlg.value = true }
async function submitClose() {
  saving.value = true
  try {
    await request.post(D + '/close', { id: closeRow.value.id, remark: closeRemark.value.trim() })
    ElMessage.success('已关闭')
    closeDlg.value = false
    reload()
  } finally { saving.value = false }
}

onMounted(async () => {
  await loadKpi()
  await nextTick()
  tableRef.value?.load?.()
  // ProTable 不自动拉首屏；若首次请求撞上登录态续期返回空，KPI 有总量时再补一次
  setTimeout(() => {
    if (total.value === 0 && Number(kpi.value?.total || 0) > 0) tableRef.value?.load?.()
  }, 1200)
})
</script>

<style scoped>
.iv-page { padding: 12px 14px; }
.iv-page :deep(.el-table th.el-table__cell > .cell) { white-space: nowrap; }
.iv-page :deep(.el-table td .cell > .el-button + .el-button) { margin-left: 6px; }

.iv-kpi { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 10px; }
.iv-kpi .k { background: #fff; border: 1px solid #e6edf5; border-radius: 10px; padding: 10px 12px; min-height: 72px;
  display: flex; flex-direction: column; justify-content: center; gap: 4px; }
.iv-kpi .k b { font-size: 20px; color: #0b2340; line-height: 1.2; }
.iv-kpi .k b.num { color: #0f766e; }
.iv-kpi .k b.ok { color: #0f766e; }
.iv-kpi .k b.bad { color: #dd4a3a; }
.iv-kpi .k span { font-size: 12px; color: #7a8899; line-height: 1.35; }
.iv-kpi .k .k-ch { font-size: 15px; }

.iv-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.iv-hint { font-size: 12px; color: #7a8899; }

.iv-badge { display: inline-block; padding: 1px 8px; border-radius: 10px; font-size: 12px; line-height: 18px;
  background: #eef3f9; color: #4a5b6d; white-space: nowrap; }
.iv-badge.ok { background: #e6f7f4; color: #0f766e; }
.iv-badge.wait { background: #fff4e5; color: #b06a00; }
.iv-badge.dead { background: #f0f0f0; color: #888; }
.iv-badge.info { background: #eef3f9; color: #4a5b6d; }

.iv-q { display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: middle; }
.iv-link { cursor: pointer; }
.iv-link:hover { color: #0f766e; text-decoration: underline; }
.iv-dt { display: inline-flex; flex-direction: column; line-height: 1.35; white-space: nowrap; }
.iv-dt b { font-weight: 500; color: #0b2340; font-size: 12.5px; }
.iv-dt i { font-style: normal; color: #8b98a8; font-size: 11.5px; }
/* 答复人可能带职务（如「总检医师 张主任」），在空格处折两行，不截断、不在字中断 */
.iv-rb { display: inline-block; white-space: normal; word-break: keep-all; line-height: 1.3; font-size: 12.5px; }
.mono { font-family: Consolas, Monaco, monospace; font-size: 12px; white-space: nowrap; }

.iv-ask { background: #f7fafd; border: 1px solid #e6edf5; border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; }
.iv-ask-t { font-size: 12px; color: #7a8899; margin-bottom: 4px; }
.iv-ask-q { font-size: 13px; color: #0b2340; line-height: 1.75; white-space: pre-wrap; word-break: break-word; }
.iv-ans { background: #eaf9f6; border: 1px solid #bde6df; border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; }

.iv-dl { border: 1px solid #e6edf5; border-radius: 10px; padding: 8px 12px; margin-bottom: 12px; }
.iv-dl-row { display: flex; justify-content: space-between; gap: 12px; font-size: 12.5px; padding: 3px 0; }
.iv-dl-row span { color: #7a8899; }
.iv-dl-row b { color: #0b2340; font-weight: 500; word-break: break-all; text-align: right; }

.iv-foot { display: flex; align-items: center; gap: 10px; }
.iv-tip { flex: 1; text-align: left; font-size: 12px; color: #9aa8ba; }
.iv-tip-line { font-size: 13px; color: #4a5b6d; margin-bottom: 12px; }

.ff-field { position: relative; margin-bottom: 14px; }
/* 多头 textarea 首行会被压在上边框的浮动标签顶到，加大顶部内边距避开 */
.ff-field :deep(.el-textarea__inner) { padding-top: 18px; }
/* Element Plus textarea 与浮动标签组合时 scrollWidth 会虚高，兜一层避免弹窗内出现横向滚动条 */
.ff-field { overflow-x: clip; }
.ff-field .ff-lb { position: absolute; left: 9px; top: 0; transform: translateY(-50%); background: #fff; padding: 0 4px;
  font-size: 10.5px; font-weight: 600; color: #6b7c93; z-index: 2; line-height: 14px; }

/* 内置浏览器/低性能环境下动画时钟可能冻结，保证弹窗立即可见、关闭后不留遮罩 */
:global(.el-overlay.iv-modal.dialog-fade-enter-from) { opacity: 1 !important; }
:global(.el-overlay.iv-modal.dialog-fade-leave-active) { display: none !important; }
:global(.el-overlay.iv-modal .el-overlay-dialog) { opacity: 1 !important; transform: none !important; }
</style>
