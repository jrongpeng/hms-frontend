<template>
  <div class="page scan-page">
    <!-- 概览：各状态样本数 -->
    <div class="kpi-row">
      <div v-for="k in kpis" :key="k.key" class="kpi" :class="k.cls">
        <div class="kpi-label">{{ k.label }}</div>
        <div class="kpi-value">{{ k.value }}</div>
      </div>
    </div>

    <!-- 扫码条：扫码枪扫完自动回车即查询，查完清空待扫下一支 -->
    <div class="page-card scan-bar">
      <el-input
        ref="scanRef"
        v-model="code"
        class="scan-input"
        size="large"
        clearable
        placeholder="扫描 / 输入条码、样本号、体检号后回车"
        @keyup.enter="doScan"
        @clear="reset"
      >
        <template #prefix>
          <el-icon><Aim /></el-icon>
        </template>
      </el-input>
      <el-button type="primary" size="large" :icon="Search" :loading="scanning" @click="doScan">查询</el-button>
      <el-button size="large" :icon="Refresh" @click="reloadAll">刷新</el-button>
        <el-button size="large" :icon="Download" @click="exportMain">导出</el-button>
      <span class="today">
        今日：采集 {{ today.collect }} · 送检 {{ today.send }} · 上机 {{ today.upload }} · 回传 {{ today.report }} · 作废 {{ today.void }}
      </span>
    </div>

    <div v-if="!sample" class="page-card empty-card">
      <el-empty :description="scanTip" :image-size="80" />
    </div>

    <div v-else class="flow-wrap">
      <div class="page-card sample-card">
        <div class="sample-head">
          <div class="bc-box" v-html="barcode.svg" />
          <div class="bc-side">
            <div class="bc-no">{{ sample.sampleNo }}</div>
            <div class="bc-meta">
              <b>{{ sample.personName }}</b> · {{ sample.sexName }} · {{ sample.age }} 岁 · {{ sample.examNo }}
            </div>
            <div class="bc-meta">{{ sample.orgName || '个人' }} · {{ sample.sampleTypeName }} / {{ sample.containerName || '—' }}</div>
            <div class="bc-tags">
              <el-tag :type="tagType(sample.collectStatus)" effect="dark">{{ sample.statusName }}</el-tag>
              <el-tag v-if="sample.machineNo" type="info" effect="plain">仪器 {{ sample.machineNo }}</el-tag>
              <el-tag v-if="sample.printCount" type="info" effect="plain">已打印 {{ sample.printCount }} 次</el-tag>
              <el-button size="small" :icon="Printer" @click="printBarcode">打印条码</el-button>
            </div>
          </div>
        </div>

        <!-- 流转步骤条 -->
        <div class="steps">
          <div v-for="(st, i) in stepDefs" :key="st.key" class="step" :class="{ done: stepIndex >= i, void: isVoid }">
            <span class="dot">{{ stepIndex >= i && !isVoid ? '✓' : i + 1 }}</span>
            <span class="label">{{ st.label }}</span>
            <span class="time">{{ stepTime(st.key) }}</span>
          </div>
        </div>

        <div class="sec-title">
          采样项目
          <span class="muted">{{ items.length }} 项</span>
        </div>
        <el-table class="exp-main" :data="items" border size="small" max-height="220" empty-text="该样本未关联项目">
          <el-table-column prop="examinationItemCode" label="项目编码" width="110" />
          <el-table-column prop="examinationItemName" label="项目名称" min-width="180" show-overflow-tooltip />
          <el-table-column prop="hospitalDepartmentName" label="科室" width="120" />
          <el-table-column label="结果" width="90">
            <template #default="s">
              <el-tag size="small" :type="s.row.resultStatus ? 'success' : 'info'" effect="plain">
                {{ s.row.resultStatus ? '已出' : '未出' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>

        <div class="act-bar">
          <span class="act-label">下一步</span>
          <template v-if="sample.nextActions && sample.nextActions.length">
            <el-button
              v-for="a in sample.nextActions"
              :key="a.action"
              :type="a.action === 'cancel' ? 'danger' : (a.primary ? 'primary' : 'default')"
              :plain="a.action === 'cancel'"
              :loading="acting === a.action"
              @click="runAction(a)"
            >
              {{ a.label }}
            </el-button>
          </template>
          <span v-else class="muted">{{ sample.collectStatus === 9 ? '该样本已作废' : '该样本流转已完结' }}</span>
        </div>
      </div>

      <div class="side">
        <div class="page-card">
          <div class="card-title">流转时间轴</div>
          <div class="tl">
            <div v-for="n in timeline" :key="n.label" class="tl-item" :class="{ done: n.done }">
              <span class="tl-dot" />
              <span class="tl-label">{{ n.label }}</span>
              <span class="tl-time">{{ fmtTime(n.time) || '—' }}</span>
              <span class="tl-by">{{ n.by }}</span>
            </div>
          </div>
        </div>

        <div v-if="samples.length > 1" class="page-card">
          <div class="card-title">
            同体检号样本
            <el-tag size="small" type="info">{{ samples.length }}</el-tag>
          </div>
          <div
            v-for="s in samples"
            :key="s.sampleId"
            class="pick-item"
            :class="{ active: String(s.sampleId) === String(sample.sampleId) }"
            @click="pickSample(s)"
          >
            <span class="pick-no">{{ s.sampleNo }}</span>
            <span class="pick-type">{{ s.sampleTypeName }}/{{ s.containerName || '—' }}</span>
            <el-tag size="small" :type="tagType(s.collectStatus)">{{ s.statusName }}</el-tag>
          </div>
        </div>

        <div class="page-card">
          <div class="card-title">扫码提示</div>
          <ul class="tips">
            <li>扫条码或样本号直接命中样本；扫体检号列出该人名下全部样本。</li>
            <li>采集 → 确认 → 送检 → 上机 → 回传，每步都校验前置状态，跳步会被拒绝并给出原因。</li>
            <li>上机需填仪器编号；作废必须填原因；上机后可「撤销上机」回到已送检。</li>
          </ul>
        </div>
      </div>
    </div>

    <!-- 样本作废：必填原因，用页面内对话框而不是 prompt，便于直接看校验提示 -->
    <el-dialog v-model="voidVisible" title="样本作废" width="440px" append-to-body>
      <div class="void-tip">作废后该样本不再参与流转，请填写原因（如溶血、样本量不足）。</div>
      <el-input v-model="voidReason" type="textarea" :rows="3" placeholder="作废原因（必填）" />
      <template #footer>
        <el-button @click="voidVisible = false">取消</el-button>
        <el-button type="danger" :loading="acting === 'cancel'" @click="submitVoid">确认作废</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '样本明细_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Aim, Search, Refresh, Printer, Download } from '@element-plus/icons-vue'
import { sfApi } from '@/utils/medicare'
import { code39Svg } from '@/utils/code39'

const scanRef = ref(null)
const code = ref('')
const scanning = ref(false)
const acting = ref('')
const scanTip = ref('扫描样本条码开始流转')
const sample = ref(null)
const items = ref([])
const timeline = ref([])
const samples = ref([])
const barcode = ref({ svg: '', width: 0, height: 0 })
const voidVisible = ref(false)
const voidReason = ref('')
const overview = ref({})
const today = computed(() => overview.value.today || { collect: 0, send: 0, upload: 0, report: 0, void: 0 })
const isVoid = computed(() => Number(sample.value?.collectStatus) === 9)

const stepDefs = [
  { key: 'collect', label: '采集' },
  { key: 'confirm', label: '确认' },
  { key: 'send', label: '送检' },
  { key: 'upload', label: '上机' },
  { key: 'report', label: '回传' }
]

/** 当前状态对应的已完成步骤下标（-1 表示还没采集）。 */
const stepIndex = computed(() => {
  const st = Number(sample.value?.collectStatus)
  if (st === 5) return 4
  if (st === 4) return 3
  if (st === 3) return 2
  if (st === 2) return 1
  if (st === 1) return 0
  return -1
})

const kpis = computed(() => {
  const o = overview.value
  return [
    { key: 'collected', label: '待确认', value: o.collected ?? 0, cls: 'k-blue' },
    { key: 'confirmed', label: '待送检', value: o.confirmed ?? 0, cls: 'k-orange' },
    { key: 'sent', label: '待上机', value: o.sent ?? 0, cls: 'k-purple' },
    { key: 'uploaded', label: '待回传', value: o.uploaded ?? 0, cls: 'k-teal' },
    { key: 'reported', label: '已回传', value: o.reported ?? 0, cls: 'k-green' },
    { key: 'voided', label: '已作废', value: o.voided ?? 0, cls: 'k-red' }
  ]
})

function tagType(status) {
  const n = Number(status)
  if (n === 9) return 'danger'
  if (n === 5) return 'success'
  if (n === 4) return 'primary'
  if (n >= 2) return 'warning'
  return 'info'
}

function stepTime(key) {
  const s = sample.value || {}
  const map = {
    collect: s.collectTime,
    confirm: s.confirmTime,
    send: s.sendTime,
    upload: s.uploadTime,
    report: s.reportTime
  }
  const t = fmtTime(map[key])
  // 步骤条只显示时分，卡片高度可控
  return t ? t.slice(11, 16) : ''
}

/** 后端 datetime 序列化成 ISO（带 T），统一成「yyyy-MM-dd HH:mm」。 */
function fmtTime(t) {
  if (!t) return ''
  const s = String(t).replace('T', ' ')
  return s.length >= 16 ? s.slice(0, 16) : s
}

async function loadOverview() {
  const data = await sfApi.overview().catch(() => null)
  if (data) overview.value = data
}

async function doScan() {
  const val = (code.value || '').trim()
  if (!val) {
    ElMessage.warning('请输入或扫描条码')
    scanRef.value?.focus()
    return
  }
  scanning.value = true
  try {
    const res = await sfApi.scan(val)
    if (!res || !res.found) {
      sample.value = null
      items.value = []
      timeline.value = []
      samples.value = []
      scanTip.value = `未找到「${val}」对应的样本，请确认条码是否属于本系统`
      ElMessage.warning('未找到样本')
      return
    }
    applySample(res.sample, res.items, res.timeline, res.samples)
    if (res.mode === 'examNo' && (res.samples || []).length > 1) {
      ElMessage.info(`按体检号命中 ${res.samples.length} 个样本，可在右侧切换`)
      loadOverview()
    }
  } catch (e) {
    ElMessage.error(e.message || '查询失败')
  } finally {
    scanning.value = false
    code.value = ''
    scanRef.value?.focus()
  }
}

function applySample(s, its, tl, list) {
  sample.value = s
  items.value = its || []
  timeline.value = tl || []
  samples.value = list || []
  barcode.value = code39Svg(s.barcode || s.sampleNo, { unit: 1.5, height: 46 })
  scanTip.value = ''
}

async function pickSample(s) {
  const d = await sfApi.detail(s.sampleId).catch(() => null)
  if (!d) return ElMessage.error('样本详情加载失败')
  applySample(d.sample, d.items, d.timeline, samples.value)
}

function reset() {
  sample.value = null
  items.value = []
  timeline.value = []
  samples.value = []
  scanTip.value = '扫描样本条码开始流转'
  scanRef.value?.focus()
}

async function reloadAll() {
  await loadOverview()
  if (sample.value) await pickSample(sample.value)
  scanRef.value?.focus()
}

/** 动作执行：上传仪器号/作废原因单独取，其余直接提交。 */
async function runAction(a) {
  const s = sample.value
  if (!s) return
  let machineNo = ''
  if (a.action === 'upload') {
    try {
      const r = await ElMessageBox.prompt('输入上机仪器编号（可留空，默认「未指定」）', '上机登记', {
        confirmButtonText: '确认上机',
        cancelButtonText: '取消',
        inputPlaceholder: '如 BC-6600',
        inputValue: s.machineNo || ''
      })
      machineNo = r.value || ''
    } catch (e) { return }
  } else if (a.action === 'cancel') {
    voidReason.value = ''
    voidVisible.value = true
    return
  } else if (a.action === 'recall') {
    try {
      await ElMessageBox.confirm('撤销上机将清空上机时间与仪器，样本回到「已送检」，确认撤销？', '撤销上机', {
        confirmButtonText: '撤销',
        cancelButtonText: '取消'
      })
    } catch (e) { return }
  }
  await submitFlow(a.action, { machineNo })
}

/** 作废对话框提交：原因必填。 */
async function submitVoid() {
  const reason = (voidReason.value || '').trim()
  if (!reason) return ElMessage.warning('作废原因必填')
  const ok = await submitFlow('cancel', { remark: reason })
  if (ok) voidVisible.value = false
}

/** 统一提交流转并刷新当前样本与概览。 */
async function submitFlow(action, extra = {}) {
  const s = sample.value
  if (!s) return false
  acting.value = action
  try {
    const res = await sfApi.flow({ sampleIds: [s.sampleId], action, ...extra })
    const ok = Number(res?.success || 0)
    if (ok > 0) {
      ElMessage.success(`${actionLabel(action)}成功`)
    } else {
      ElMessage.warning(res?.skipped?.[0]?.reason || '操作未执行')
    }
    await loadOverview()
    if (sample.value) await pickSample(sample.value)
    return ok > 0
  } catch (e) {
    ElMessage.error(e.message || '操作失败')
    return false
  } finally {
    acting.value = ''
  }
}

function actionLabel(action) {
  const map = { confirm: '确认采样', send: '送检登记', upload: '上机登记', report: '结果回传', cancel: '作废', recall: '撤销上机' }
  return map[action] || '操作'
}

function printBarcode() {
  const s = sample.value
  if (!s) return
  const bs = code39Svg(s.barcode || s.sampleNo, { unit: 3, height: 66 })
  const w = window.open('', '_blank', 'width=520,height=380')
  if (!w) return ElMessage.warning('浏览器拦截了打印窗口，请允许弹出窗口后重试')
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${s.sampleNo}</title>
    <style>
      body{font-family:-apple-system,"Microsoft YaHei",sans-serif;margin:0;padding:14px;color:#111}
      .name{font-size:15px;font-weight:700;margin-bottom:4px}
      .meta{font-size:12px;color:#444;line-height:1.7}
      .bc{margin:10px 0 6px}
      .time{font-size:11px;color:#888}
      @media print{body{padding:4px}}
    </style></head><body>
    <div class="name">${s.personName || ''}　${s.examNo || ''}</div>
    <div class="meta">${s.sampleTypeName || ''} / ${s.containerName || '—'}　${s.orgName || '个人'}</div>
    <div class="bc">${bs.svg}</div>
    <div class="time">打印时间：${new Date().toLocaleString()}</div>
    </body></html>`
  w.document.write(html)
  w.document.close()
  setTimeout(() => { w.focus(); w.print() }, 300)
  sfApi.print({ sampleIds: [s.sampleId] }).then(() => pickSample(s)).catch(() => {})
}

onMounted(() => {
  loadOverview()
  scanRef.value?.focus()
})
</script>

<style scoped lang="scss">
.scan-page { padding-bottom: 8px; }

.kpi-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 10px;
}
.kpi {
  background: #fff;
  border: 1px solid #e8eef5;
  border-radius: 10px;
  padding: 10px 14px;
  border-left-width: 3px;
  border-left-style: solid;
}
.kpi-label { font-size: 12px; color: #6b7280; }
.kpi-value { font-size: 22px; font-weight: 700; line-height: 1.3; color: #1f2937; }
.k-blue { border-left-color: #3b82f6; }
.k-orange { border-left-color: #f59e0b; }
.k-purple { border-left-color: #8b5cf6; }
.k-teal { border-left-color: #0f766e; }
.k-green { border-left-color: #16a34a; }
.k-red { border-left-color: #dd4a3a; }

.scan-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px 14px;
  margin-bottom: 10px;
}
.scan-input { flex: 1 1 320px; max-width: 520px; }
.today { font-size: 12px; color: #6b7280; margin-left: auto; }

.empty-card { padding: 26px 0; }

.flow-wrap {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.sample-card { flex: 1 1 auto; min-width: 0; padding: 14px; }
.side {
  width: 320px;
  flex: 0 0 320px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sample-head { display: flex; gap: 14px; align-items: flex-start; flex-wrap: wrap; }
.bc-box {
  flex: 0 1 auto;
  max-width: 320px;
  background: #fff;
  border: 1px solid #eef2f7;
  border-radius: 8px;
  padding: 6px 8px;
  line-height: 0;
  overflow: hidden;
}
.bc-box :deep(svg) { display: block; width: 100%; max-width: 304px; height: auto; }
.bc-side { flex: 1 1 240px; min-width: 0; }
.bc-no { font-size: 17px; font-weight: 700; letter-spacing: .5px; color: #111827; word-break: break-all; }
.bc-meta { font-size: 12.5px; color: #4b5563; margin-top: 4px; }
.bc-tags { display: flex; align-items: center; gap: 8px; margin-top: 8px; flex-wrap: wrap; }

.steps {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  margin: 14px 0 6px;
}
.step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 8px 4px;
  border: 1px dashed #e2e8f0;
  border-radius: 8px;
  background: #fafcff;
}
.step .dot {
  width: 20px; height: 20px; line-height: 20px; text-align: center;
  border-radius: 50%; background: #e5e7eb; color: #6b7280; font-size: 11px; font-weight: 700;
}
.step .label { font-size: 12.5px; color: #6b7280; }
.step .time { font-size: 11px; color: #9ca3af; height: 14px; }
.step.done { border-style: solid; border-color: #0f766e; background: #f0fdfa; }
.step.done .dot { background: #0f766e; color: #fff; }
.step.done .label { color: #0f766e; font-weight: 600; }
.step.done .time { color: #0f766e; }
.step.void .dot { background: #dd4a3a; }
.step.void.done { border-color: #dd4a3a; background: #fef2f2; }
.step.void.done .label, .step.void.done .time { color: #dd4a3a; }

.sec-title {
  margin: 12px 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  display: flex;
  align-items: center;
  gap: 8px;
}
.muted { font-size: 12px; color: #9ca3af; font-weight: 400; }

.act-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #eef2f7;
}
.act-label { font-size: 13px; font-weight: 600; color: #374151; }

.tl { display: flex; flex-direction: column; gap: 2px; }
.tl-item {
  display: grid;
  grid-template-columns: 14px 44px 1fr auto;
  align-items: center;
  gap: 6px;
  padding: 6px 2px;
  border-bottom: 1px dashed #f0f4f9;
}
.tl-item:last-child { border-bottom: none; }
.tl-dot {
  width: 8px; height: 8px; border-radius: 50%; background: #d1d5db; margin-left: 3px;
}
.tl-label { font-size: 12.5px; color: #9ca3af; }
.tl-time { font-size: 12px; color: #9ca3af; }
.tl-by { font-size: 11.5px; color: #b0b7c3; }
.tl-item.done .tl-dot { background: #0f766e; }
.tl-item.done .tl-label { color: #111827; font-weight: 600; }
.tl-item.done .tl-time { color: #0f766e; }
.tl-item.done .tl-by { color: #6b7280; }

.pick-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border: 1px solid #eef2f7;
  border-radius: 8px;
  margin-bottom: 6px;
  cursor: pointer;
  font-size: 12.5px;
}
.pick-item:hover { border-color: #0f766e; background: #f8fffd; }
.pick-item.active { border-color: #0f766e; background: #f0fdfa; }
.pick-no { font-weight: 600; color: #111827; }
.pick-type { color: #6b7280; }
.pick-item .el-tag { margin-left: auto; }

.tips { margin: 0; padding-left: 16px; font-size: 12px; color: #6b7280; line-height: 1.8; }
.void-tip { font-size: 12.5px; color: #6b7280; margin-bottom: 10px; line-height: 1.6; }

@media (max-width: 1180px) {
  .kpi-row { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .flow-wrap { flex-direction: column; }
  .side { width: 100%; flex: 1 1 auto; }
}
@media (max-width: 720px) {
  .kpi-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sample-head { flex-direction: column; }
  .steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .today { margin-left: 0; }
}
</style>
