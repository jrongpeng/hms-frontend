<template>
  <div class="page">
    <!-- 顶部 KPI：A 级 30 分钟告知时限是硬指标，超时数放最显眼 -->
    <div class="cv-kpis">
      <div class="kpi" :class="{ hot: kpi.waitNotify > 0 }">
        <span class="kv">{{ kpi.waitNotify }}</span>
        <span class="kl">待告知</span>
      </div>
      <div class="kpi danger" :class="{ hot: kpi.overdue > 0 }">
        <span class="kv">{{ kpi.overdue }}</span>
        <span class="kl">超时未闭环</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.todayA }}</span>
        <span class="kl">今日 A 级危急值</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.ackedRate }}<i>%</i></span>
        <span class="kl">已签收率</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.referred }}</span>
        <span class="kl">已转诊</span>
      </div>
      <div class="kpi-note">
        A 级（危急值）：30 分钟内电话告知并签收；B 级：24 小时内告知。超时未签收自动升级至科主任 / 总检。
      </div>
    </div>

    <!-- 状态切换：未闭环是默认工作视图 -->
    <div class="cv-bar">
      <el-radio-group v-model="statusTab" size="default" @change="reload">
        <el-radio-button value="OPEN">未闭环</el-radio-button>
        <el-radio-button value="WAIT_NOTIFY">待告知</el-radio-button>
        <el-radio-button value="NOTIFIED">已告知</el-radio-button>
        <el-radio-button value="ACKED">已签收</el-radio-button>
        <el-radio-button value="REFERRED">已转诊</el-radio-button>
        <el-radio-button value="CLOSED">已关闭</el-radio-button>
        <el-radio-button value="">全部</el-radio-button>
      </el-radio-group>
      <div class="cv-filters">
        <el-select v-model="levelFilter" placeholder="级别" clearable style="width:104px" @change="reload">
          <el-option label="A 级" value="A" />
          <el-option label="B 级" value="B" />
        </el-select>
        <el-input v-model="keyword" placeholder="体检号 / 姓名 / 项目" style="width:210px" @keyup.enter="reload" @clear="reload" />
        <el-date-picker v-model="dateRange" type="daterange" value-format="YYYY-MM-DD"
          start-placeholder="发现起" end-placeholder="发现止" style="width:250px" @change="reload" />
        <el-checkbox v-model="overdueOnly" @change="reload">仅看超时</el-checkbox>
        <el-button :icon="Download" @click="exportTab">导出</el-button>
      </div>
    </div>

    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" actions :action-width="210"
      storage-key="hms-cols-critical" page-code="/critical" hide-export @load-error="onLoadError">
      <template #toolbar>
        <el-button :icon="Plus" @click="openCreate">登记危急值</el-button>
        <el-button :icon="Refresh" @click="doSync">同步阳性提醒</el-button>
      </template>
      <template #col-level="{ row }">
        <el-tag size="small" :type="row.level === 'A' ? 'danger' : 'warning'" effect="dark">{{ row.level }} 级</el-tag>
      </template>
      <template #col-resultValue="{ row }">
        <span class="cv-val">{{ row.resultValue }}<i v-if="row.unit"> {{ row.unit }}</i></span>
      </template>
      <template #col-elapsed="{ row }">
        <span :class="{ 'cv-over': row.overdue }">{{ row.elapsed }}<b v-if="row.overdue"> 超时</b></span>
      </template>
      <template #col-deadlineAt="{ row }">
        <span :class="{ 'cv-over': row.overdue }">{{ row.deadlineAt }}</span>
      </template>
      <template #col-statusText="{ row }">
        <el-tag size="small" :type="statusType(row.status)">{{ row.statusText }}</el-tag>
        <el-tag v-if="row.escalated" size="small" type="danger" effect="plain" class="cv-esc">已升级</el-tag>
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row)">处置</el-button>
        <el-button v-if="row.status === 'WAIT_NOTIFY'" link type="warning" @click="openDlg('notify', row)">告知</el-button>
        <el-button v-else-if="row.status === 'NOTIFIED'" link type="success" @click="openDlg('ack', row)">签收</el-button>
        <el-button v-else-if="row.status === 'ACKED'" link @click="openDlg('refer', row)">转诊</el-button>
      </template>
    </ProTable>

    <!-- 处置抽屉：基本信息 + 时间轴 + 动作入口 -->
    <el-drawer v-model="detailOpen" :title="`危急值处置 · ${detail.criticalNo || ''}`" size="600px">
      <div class="dv-head">
        <el-tag :type="detail.level === 'A' ? 'danger' : 'warning'" effect="dark">{{ detail.level }} 级</el-tag>
        <el-tag :type="statusType(detail.status)">{{ detail.statusText }}</el-tag>
        <el-tag v-if="detail.escalated" type="danger" effect="plain">已超时升级</el-tag>
        <span class="dv-time">发现 {{ detail.foundAt }} · 应 {{ detail.deadlineAt }} 前签收</span>
      </div>
      <el-descriptions :column="2" border size="small" class="dv-desc">
        <el-descriptions-item label="体检号">{{ detail.examNo }}</el-descriptions-item>
        <el-descriptions-item label="姓名">{{ detail.nameRaw || detail.name }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ detail.itemName }}</el-descriptions-item>
        <el-descriptions-item label="结果"><span class="cv-val">{{ detail.resultValue }} {{ detail.unit }}</span></el-descriptions-item>
        <el-descriptions-item label="参考范围">{{ detail.refRange || '—' }}</el-descriptions-item>
        <el-descriptions-item label="来源">{{ sourceText(detail.source) }}</el-descriptions-item>
        <el-descriptions-item label="告知">{{ detail.notifyAt ? `${detail.notifyAt} / ${detail.notifyWay} / ${detail.notifyTo}` : '未告知' }}</el-descriptions-item>
        <el-descriptions-item label="签收">{{ detail.ackAt ? `${detail.ackAt} / ${detail.ackBy}` : '未签收' }}</el-descriptions-item>
        <el-descriptions-item label="转诊去向" :span="2">{{ detail.referTo || '—' }}</el-descriptions-item>
        <el-descriptions-item label="备注" :span="2">{{ detail.remark || '—' }}</el-descriptions-item>
      </el-descriptions>

      <div class="dv-actions">
        <el-button type="warning" :disabled="!canNotify" @click="openDlg('notify', detail)">登记告知</el-button>
        <el-button type="success" :disabled="!canAck" @click="openDlg('ack', detail)">签收</el-button>
        <el-button :disabled="!canRefer" @click="openDlg('refer', detail)">转诊</el-button>
        <el-button :disabled="!canClose" @click="openDlg('close', detail)">关闭</el-button>
      </div>

      <h4 class="dv-h4">处置时间轴</h4>
      <el-timeline class="dv-line">
        <el-timeline-item v-for="(a, i) in detail.actions || []" :key="i" :timestamp="a.time"
          :type="a.type === 'ESCALATE' ? 'danger' : a.type === 'ACK' ? 'success' : 'primary'">
          <b>{{ typeText(a.type) }}</b> · {{ a.operator }}
          <div class="dv-line-txt">{{ a.content }}</div>
        </el-timeline-item>
      </el-timeline>
      <el-empty v-if="!(detail.actions || []).length" description="暂无处置记录" :image-size="70" />
    </el-drawer>

    <!-- 登记 / 告知 / 签收 / 转诊 / 关闭：同一弹窗按 mode 切换字段 -->
    <el-dialog v-model="dlgOpen" :title="dlgTitle" width="470px" :close-on-click-modal="false">
      <el-form :model="form" label-position="top" class="cv-form">
        <template v-if="dlgMode === 'create'">
          <el-form-item label="体检号" required>
            <el-input v-model="form.visitNo" placeholder="输入或扫码录入体检号" />
          </el-form-item>
          <el-form-item label="姓名">
            <el-input v-model="form.name" placeholder="受检者姓名" />
          </el-form-item>
          <el-form-item label="项目名称" required>
            <el-input v-model="form.itemName" placeholder="如：空腹血糖" />
          </el-form-item>
          <el-form-item label="结果值">
            <el-input v-model="form.resultValue" placeholder="如：28.6 ↑" />
          </el-form-item>
          <el-form-item label="参考范围">
            <el-input v-model="form.refRange" placeholder="如：3.9-6.1" />
          </el-form-item>
          <el-form-item label="级别">
            <el-radio-group v-model="form.level">
              <el-radio-button value="A">A 级（30 分钟内告知）</el-radio-button>
              <el-radio-button value="B">B 级（24 小时内告知）</el-radio-button>
            </el-radio-group>
          </el-form-item>
        </template>

        <template v-if="dlgMode === 'notify'">
          <el-form-item label="告知方式">
            <el-radio-group v-model="form.notifyWay">
              <el-radio-button value="电话">电话</el-radio-button>
              <el-radio-button value="当面">当面</el-radio-button>
              <el-radio-button value="短信">短信</el-radio-button>
              <el-radio-button value="微信">微信</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="被叫方" required>
            <el-input v-model="form.notifyTo" placeholder="接听人姓名（本人 / 家属 / 单位联系人）" />
          </el-form-item>
          <el-form-item label="与受检者关系">
            <el-select v-model="form.notifyRelation" style="width:100%">
              <el-option label="本人" value="本人" />
              <el-option label="家属" value="家属" />
              <el-option label="单位" value="单位" />
            </el-select>
          </el-form-item>
          <el-form-item label="告知内容与反馈" required>
            <el-input v-model="form.note" type="textarea" :rows="3" placeholder="说了什么、对方如何答复，逐条留痕" />
          </el-form-item>
        </template>

        <template v-if="dlgMode === 'ack'">
          <el-form-item label="签收人" required>
            <el-input v-model="form.ackBy" placeholder="确认已知悉的对方姓名" />
          </el-form-item>
          <el-form-item label="与受检者关系">
            <el-select v-model="form.ackRelation" style="width:100%">
              <el-option label="本人" value="本人" />
              <el-option label="家属" value="家属" />
              <el-option label="单位" value="单位" />
            </el-select>
          </el-form-item>
          <el-form-item label="签收说明">
            <el-input v-model="form.note" type="textarea" :rows="3" placeholder="如：同意到院复诊 / 已在告知单签字" />
          </el-form-item>
        </template>

        <template v-if="dlgMode === 'refer'">
          <el-form-item label="转诊去向" required>
            <el-input v-model="form.referTo" placeholder="如：内分泌科门诊 / 市一医院急诊" />
          </el-form-item>
          <el-form-item label="转诊说明">
            <el-input v-model="form.note" type="textarea" :rows="3" placeholder="转诊原因与交接情况" />
          </el-form-item>
        </template>

        <template v-if="dlgMode === 'close'">
          <el-form-item label="关闭原因" required>
            <el-input v-model="form.note" type="textarea" :rows="3" placeholder="如：受检者拒检 / 三次电话未接通，已留短信" />
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <div class="cv-dlg-foot">
          <el-button @click="dlgOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submit">确定</el-button>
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
const operator = computed(() => store.userInfo?.realName || store.userInfo?.username || 'admin')

const tableRef = ref()
const kpi = reactive({ waitNotify: 0, overdue: 0, todayA: 0, ackedRate: 0, referred: 0 })
const statusTab = ref('OPEN')
const levelFilter = ref('')
const keyword = ref('')
const dateRange = ref(null)
const overdueOnly = ref(false)

const detailOpen = ref(false)
const detail = ref({})
const dlgOpen = ref(false)
const dlgMode = ref('create')
const saving = ref(false)
const form = reactive({})

const columns = [
  { prop: 'level', label: '级别', width: 80 },
  { prop: 'examNo', label: '体检号', width: 168 },
  { prop: 'name', label: '姓名', width: 96 },
  { prop: 'itemName', label: '项目', minWidth: 132 },
  { prop: 'resultValue', label: '结果', width: 128 },
  { prop: 'refRange', label: '参考范围', width: 112 },
  { prop: 'foundAt', label: '发现时间', width: 166 },
  { prop: 'elapsed', label: '已过时长', width: 116 },
  { prop: 'deadlineAt', label: '应告知截止', width: 166 },
  { prop: 'statusText', label: '状态', width: 130 },
  { prop: 'notifyTo', label: '被叫方', width: 110 }
]

const canNotify = computed(() => ['WAIT_NOTIFY', 'NOTIFIED'].includes(detail.value.status))
const canAck = computed(() => ['WAIT_NOTIFY', 'NOTIFIED'].includes(detail.value.status))
const canRefer = computed(() => ['WAIT_NOTIFY', 'NOTIFIED', 'ACKED'].includes(detail.value.status))
const canClose = computed(() => detail.value.status !== 'CLOSED')

function fetch(params) {
  return fetchList('/admin/v2/critical/list', {
    pageNum: params.pageNum,
    pageSize: params.pageSize,
    keyword: keyword.value || undefined,
    status: statusTab.value || undefined,
    level: levelFilter.value || undefined,
    overdue: overdueOnly.value ? 1 : undefined,
    dateFrom: dateRange.value?.[0],
    dateTo: dateRange.value?.[1]
  }, [])
}

function reload() { tableRef.value?.load() }
/* 顶部「导出」：导出危急值列表当前页 */
function exportTab () {
  if (tableRef.value && tableRef.value.doExport) tableRef.value.doExport()
  else ElMessage.warning('表格还没准备好')
}

function onLoadError(e) { ElMessage.error('危急值列表加载失败：' + e) }

async function loadSummary() {
  const d = await safeCall(request.get('/admin/v2/critical/summary', { silent: true }), null)
  if (!d) return
  Object.assign(kpi, {
    waitNotify: d.waitNotify || 0,
    overdue: d.overdue || 0,
    todayA: d.todayA || 0,
    ackedRate: d.ackedRate || 0,
    referred: d.referred || 0
  })
  if (d.justEscalated > 0) ElMessage.warning(`有 ${d.justEscalated} 条超时工单已自动升级至科主任/总检`)
}

function statusType(s) {
  if (s === 'WAIT_NOTIFY') return 'danger'
  if (s === 'NOTIFIED') return 'warning'
  if (s === 'ACKED') return 'success'
  if (s === 'REFERRED') return 'primary'
  return 'info'
}
function sourceText(s) {
  return ({ MANUAL: '手工登记', DEPT: '科室上报', CHIEF: '总检上报', OPENAPI: 'LIS/接口回传', SYNC: '阳性提醒同步' })[s] || '—'
}
function typeText(t) {
  return ({ CREATE: '登记', NOTIFY: '告知', ACK: '签收', REFER: '转诊', ESCALATE: '超时升级', CLOSE: '关闭', NOTE: '备注' })[t] || t
}

async function openDetail(row) {
  const d = await safeCall(request.get('/admin/v2/critical/detail', { params: { id: row.id }, silent: true }), null)
  if (!d) return
  detail.value = d
  detailOpen.value = true
}

const dlgTitle = computed(() => ({
  create: '登记危急值',
  notify: '登记告知',
  ack: '签收确认',
  refer: '转诊登记',
  close: '关闭工单'
})[dlgMode.value])

function resetForm() {
  Object.keys(form).forEach((k) => delete form[k])
  Object.assign(form, { level: 'A', notifyWay: '电话', notifyRelation: '本人', ackRelation: '本人' })
}

function openCreate() {
  dlgMode.value = 'create'
  resetForm()
  dlgOpen.value = true
}

function openDlg(mode, row) {
  dlgMode.value = mode
  resetForm()
  form.id = row.id
  form.criticalNo = row.criticalNo
  if (mode === 'notify') form.notifyTo = row.nameRaw || row.name || ''
  if (mode === 'ack') form.ackBy = row.nameRaw || row.name || ''
  dlgOpen.value = true
}

async function submit() {
  if (dlgMode.value === 'create') {
    if (!form.visitNo?.trim() || !form.itemName?.trim()) return ElMessage.warning('体检号与项目名称必填')
  }
  if (dlgMode.value === 'notify') {
    if (!form.notifyTo?.trim()) return ElMessage.warning('被叫方必填')
    if (!form.note?.trim()) return ElMessage.warning('告知内容与反馈必填')
  }
  if (dlgMode.value === 'ack' && !form.ackBy?.trim()) return ElMessage.warning('签收人必填')
  if (dlgMode.value === 'refer' && !form.referTo?.trim()) return ElMessage.warning('转诊去向必填')
  if (dlgMode.value === 'close' && !form.note?.trim()) return ElMessage.warning('关闭原因必填')

  saving.value = true
  try {
    const payload = { ...form, operator: operator.value }
    if (dlgMode.value === 'create') {
      const r = await safeCall(request.post('/admin/v2/critical/create', payload))
      if (r?.duplicated) ElMessage.info(`该体检号此项目已有工单 ${r.criticalNo}，已直接打开`)
      else ElMessage.success(`已登记 ${r?.criticalNo || ''}，请在 30 分钟内告知并签收`)
    } else if (dlgMode.value === 'notify') {
      await safeCall(request.post('/admin/v2/critical/notify', payload))
      ElMessage.success('告知已留痕')
    } else if (dlgMode.value === 'ack') {
      await safeCall(request.post('/admin/v2/critical/ack', payload))
      ElMessage.success('已签收')
    } else if (dlgMode.value === 'refer') {
      await safeCall(request.post('/admin/v2/critical/refer', payload))
      ElMessage.success('已登记转诊')
    } else if (dlgMode.value === 'close') {
      await safeCall(request.post('/admin/v2/critical/close', payload))
      ElMessage.success('工单已关闭')
    }
    dlgOpen.value = false
    reload()
    loadSummary()
    if (detailOpen.value && form.id) openDetail({ id: form.id })
  } finally {
    saving.value = false
  }
}

async function doSync() {
  const r = await safeCall(request.post('/admin/v2/critical/sync', {}))
  if (!r) return
  ElMessage[r.created > 0 ? 'success' : 'info'](r.created > 0 ? `已从阳性提醒生成 ${r.created} 条 A 级工单` : '没有新的 A 级阳性提醒需要同步')
  reload()
  loadSummary()
}

onMounted(() => {
  loadSummary()
})
</script>

<style scoped lang="scss">
.cv-kpis { display: flex; flex-wrap: wrap; align-items: stretch; gap: 10px; margin-bottom: 10px; }
.kpi {
  flex: 0 0 auto; min-width: 116px; padding: 9px 14px; border-radius: 12px; background: #fff;
  border: 1px solid #eef1f5; display: flex; flex-direction: column; gap: 2px;
}
.kpi .kv { font-size: 24px; font-weight: 700; color: #22384a; line-height: 1.1; }
.kpi .kv i { font-size: 12px; font-weight: 500; color: #8b98a5; margin-left: 2px; font-style: normal; }
.kpi .kl { font-size: 12.5px; color: #6b7280; }
.kpi.danger .kv { color: #dd4a3a; }
.kpi.hot { border-color: #f3c8c1; background: #fdf7f6; }
.kpi-note {
  flex: 1 1 260px; display: flex; align-items: center; font-size: 12.5px; color: #6b7280;
  padding: 8px 14px; background: #fff; border: 1px dashed #e3e8ee; border-radius: 12px; line-height: 1.6;
}
.cv-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 8px; }
.cv-filters { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.cv-val { color: #dd4a3a; font-weight: 600; }
.cv-val i { font-style: normal; font-weight: 400; color: #8b98a5; font-size: 12px; }
.cv-over { color: #dd4a3a; }
.cv-esc { margin-left: 4px; }
.dv-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.dv-time { margin-left: auto; font-size: 12.5px; color: #6b7280; }
.dv-desc { margin-bottom: 12px; }
.dv-actions { display: flex; gap: 8px; margin-bottom: 6px; }
.dv-h4 { margin: 14px 0 10px; font-size: 13.5px; color: #22384a; }
.dv-line :deep(.el-timeline-item__timestamp) { font-size: 12px; }
.dv-line-txt { margin-top: 2px; font-size: 12.5px; color: #4b5563; line-height: 1.6; }
.cv-form { padding-top: 2px; }
/* 抽屉/弹窗内统一「标签压在输入框上边框线」：文本框走 ff-lb-top，其它控件用同款小字 */
.cv-form :deep(.el-form-item) { position: relative; padding-top: 12px; margin-bottom: 12px; }
.cv-form :deep(.el-form-item__content) { position: relative; }
.cv-form :deep(.ff-lb-top) {
  position: absolute; left: 9px; top: -1px; transform: translateY(-50%); z-index: 6;
  padding: 0 5px; font-size: 10.5px; font-weight: 600; color: #1668dc; background: #fff;
  border-radius: 3px; white-space: nowrap;
}
.cv-form :deep(.el-form-item__label) { font-size: 10.5px; font-weight: 600; color: #1668dc; padding-bottom: 2px; }
.cv-form :deep(.el-radio-button__inner) { font-size: 13px; }
.cv-dlg-foot :deep(.el-button--primary) { background: #0f766e; border-color: #0f766e; }
.cv-dlg-foot :deep(.el-button--primary:hover) { background: #0d6760; border-color: #0d6760; }
</style>
