<template>
  <div class="page">
    <!-- KPI：失控待处理最需要盯 -->
    <div class="qc-kpis">
      <div class="kpi">
        <span class="kv">{{ kpi.materialCount }}</span>
        <span class="kl">在控质控品</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.monthPoints }}</span>
        <span class="kl">本月质控点</span>
      </div>
      <div class="kpi danger" :class="{ hot: kpi.monthOut > 0 }">
        <span class="kv">{{ kpi.monthOut }}</span>
        <span class="kl">本月失控</span>
      </div>
      <div class="kpi danger" :class="{ hot: kpi.pendingHandle > 0 }">
        <span class="kv">{{ kpi.pendingHandle }}</span>
        <span class="kl">失控待处理</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.inControlRate }}<i>%</i></span>
        <span class="kl">在控率</span>
      </div>
      <div class="kpi-note">
        规则口径：1-2s 警告；1-3s / 2-2s / R-4s / 4-1s / 10x 判失控，须做原因调查并登记处理措施（ISO 15189 质控记录要求）。
      </div>
    </div>

    <div class="qc-bar">
      <el-input
        v-model="keyword"
        placeholder="项目名称 / 编码 / 批号 / 专业组"
        clearable
        style="width: 260px"
        @keyup.enter="reloadMaterial"
        @clear="reloadMaterial"
      />
      <el-button @click="reloadMaterial">查询</el-button>
      <span class="qc-hint">共 {{ total }} 个质控品</span>
    </div>

    <ProTable
      ref="tableRef"
      :columns="columns"
      :fetch="fetchMaterial"
      actions
      :action-width="158"
      storage-key="hms-cols-qc-material"
      page-code="/qc"
      hide-export
    >
      <template #toolbar>
        <el-button :icon="Plus" @click="openMaterial()">新增质控品</el-button>
      </template>
      <template #col-itemName="{ row }">
        <el-link type="primary" :underline="false" class="qc-name" @click="openMaterial(row)">{{ row.itemName }}</el-link>
        <span class="qc-sub">{{ levelText(row.level) }}<template v-if="row.deptName"> · {{ row.deptName }}</template></span>
      </template>
      <template #col-targetValue="{ row }">
        <span class="qc-val">{{ fmt(row.targetValue) }}</span>
        <span class="qc-sd">± {{ fmt(row.sdValue) }} {{ row.unit }}</span>
      </template>
      <template #col-pointCounts="{ row }">
        <span>{{ row.pointCount || 0 }}</span>
        <span v-if="row.outCount" class="qc-out"> / 失控 {{ row.outCount }}</span>
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openPoint(row)">录质控点</el-button>
        <el-button link @click="loadChart(row)">控制图</el-button>
      </template>
    </ProTable>

    <!-- L-J 控制图 -->
    <section v-if="chart.material" class="qc-chart">
      <header class="qc-chart-hd">
        <b>{{ chart.material.itemName }}</b>
        <span class="qc-chart-meta">
          批号 {{ chart.material.batchNo || '—' }} · 靶值 {{ fmt(chart.material.target) }} ± {{ fmt(chart.material.sd) }} {{ chart.material.unit }}
        </span>
        <span class="qs-chip">{{ chart.points.length }} 点</span>
        <el-button link class="qc-close" @click="closeChart">收起</el-button>
      </header>
      <svg v-if="svgChart" class="qc-svg" :viewBox="'0 0 ' + svgChart.W + ' ' + svgChart.H" preserveAspectRatio="xMidYMid meet">
        <g>
          <line v-for="(r, i) in svgChart.refs" :key="'ln' + i"
            :x1="svgChart.pl" :x2="svgChart.W - svgChart.pr" :y1="r.y" :y2="r.y"
            :stroke="r.color" stroke-width="1" :stroke-dasharray="r.dash" />
          <text v-for="(r, i) in svgChart.refs" :key="'lnt' + i"
            :x="svgChart.pl - 8" :y="r.y + 3" text-anchor="end" :fill="r.color" font-size="10">{{ r.name }}</text>
          <text v-for="(r, i) in svgChart.refs" :key="'lnv' + i"
            :x="svgChart.W - svgChart.pr + 6" :y="r.y + 3" :fill="r.color" font-size="10">{{ r.text }}</text>
          <path v-if="svgChart.dots.length > 1" :d="svgChart.path" fill="none" stroke="#0f766e" stroke-width="1.5" />
          <circle v-for="(d, i) in svgChart.dots" :key="'dt' + i"
            :cx="d.x" :cy="d.y" :r="d.r" :fill="d.color" stroke="#fff" stroke-width="1" />
          <text v-for="(t2, i) in svgChart.xt" :key="'xt' + i"
            :x="t2.x" :y="svgChart.H - 8" text-anchor="middle" fill="#8896a8" font-size="10">{{ t2.label }}</text>
        </g>
      </svg>
      <div v-if="!chart.points.length" class="qc-empty">该质控品在所选区间内还没有质控点，先「录质控点」。</div>
      <el-table v-else :data="chart.points.slice().reverse()" size="small" class="qc-ptable" max-height="260">
        <el-table-column prop="pointDate" label="质控日期" width="120" />
        <el-table-column prop="pointValue" label="实测值" width="100" />
        <el-table-column prop="zScore" label="Z" width="80" />
        <el-table-column label="判读" width="120">
          <template #default="{ row }">
            <el-tag size="small" :type="statusType(row.status)">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="hitRules" label="命中规则" min-width="140" />
        <el-table-column label="失控处理" min-width="180">
          <template #default="{ row }">
            <template v-if="row.status === 'OUT_OF_CONTROL'">
              <el-tag v-if="row.handleStatus === 'HANDLED'" size="small" type="success" effect="plain"
                :title="row.handleAction || ''">已处理</el-tag>
              <el-button v-else link type="warning" @click="openHandle(row)">登记处理</el-button>
            </template>
            <span v-else class="qc-muted">—</span>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 质控品新增/编辑 -->
    <el-dialog v-model="mDlg" :title="mForm.id ? '编辑质控品' : '新增质控品'" width="470px" :close-on-click-modal="false">
      <el-form :model="mForm" label-position="top" class="qc-form">
        <el-form-item label="项目名称" required>
          <el-input v-model="mForm.itemName" placeholder="如：葡萄糖" />
        </el-form-item>
        <div class="qc-row2">
          <el-form-item label="项目编码">
            <el-input v-model="mForm.itemCode" placeholder="如：GLU" />
          </el-form-item>
          <el-form-item label="专业组">
            <el-input v-model="mForm.deptName" placeholder="生化 / 免疫 / 血常规" />
          </el-form-item>
        </div>
        <div class="qc-row2">
          <el-form-item label="质控品批号">
            <el-input v-model="mForm.batchNo" placeholder="厂家批号" />
          </el-form-item>
          <el-form-item label="水平">
            <el-select v-model="mForm.level" style="width: 100%">
              <el-option label="低值" value="1" />
              <el-option label="中值" value="2" />
              <el-option label="高值" value="3" />
            </el-select>
          </el-form-item>
        </div>
        <div class="qc-row2">
          <el-form-item label="靶值" required>
            <el-input v-model="mForm.targetValue" placeholder="如 5.5" />
          </el-form-item>
          <el-form-item label="标准差" required>
            <el-input v-model="mForm.sdValue" placeholder="如 0.2，必须 > 0" />
          </el-form-item>
        </div>
        <div class="qc-row2">
          <el-form-item label="单位">
            <el-input v-model="mForm.unit" placeholder="mmol/L" />
          </el-form-item>
          <el-form-item label="效期">
            <el-date-picker v-model="mForm.expireDate" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" style="width: 100%" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button v-if="mForm.id" class="qc-del" @click="removeMaterial(mForm)">删除质控品</el-button>
        <el-button @click="mDlg = false">取消</el-button>
        <el-button class="qc-primary" :loading="saving" @click="saveMaterial">保存</el-button>
      </template>
    </el-dialog>

    <!-- 录质控点 -->
    <el-dialog v-model="pDlg" title="录入质控点" width="470px" :close-on-click-modal="false">
      <el-form :model="pForm" label-position="top" class="qc-form">
        <el-form-item label="质控品">
          <el-input :model-value="pMat ? `${pMat.itemName}（批号 ${pMat.batchNo || '—'}，靶值 ${fmt(pMat.targetValue)} ± ${fmt(pMat.sdValue)}）` : ''" disabled />
        </el-form-item>
        <div class="qc-row2">
          <el-form-item label="质控日期">
            <el-date-picker v-model="pForm.pointDate" type="date" value-format="YYYY-MM-DD" placeholder="默认今天" style="width: 100%" />
          </el-form-item>
          <el-form-item label="实测值" required>
            <el-input v-model="pForm.pointValue" placeholder="输入本次质控结果" />
          </el-form-item>
        </div>
        <el-form-item label="操作人">
          <el-input v-model="pForm.operator" placeholder="检验人员" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="pForm.remark" type="textarea" :rows="2" placeholder="试剂批号 / 校准情况等" />
        </el-form-item>
        <div v-if="zPreview !== null" class="qc-zprev">
          预判 Z = {{ zPreview }}<span v-if="Math.abs(zPreview) > 3" class="qc-bad">（已超 3SD）</span>
          <span v-else-if="Math.abs(zPreview) > 2" class="qc-warn">（超 2SD，注意规则判定）</span>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="pDlg = false">取消</el-button>
        <el-button class="qc-primary" :loading="saving" @click="savePoint">保存并判读</el-button>
      </template>
    </el-dialog>

    <!-- 失控处理 -->
    <el-dialog v-model="hDlg" title="失控处理登记" width="470px" :close-on-click-modal="false">
      <div class="qc-hinfo">
        {{ chart.material.itemName }} · {{ hRow.pointDate }} · 实测 {{ hRow.pointValue }} · Z {{ hRow.zScore }} · 命中 {{ hRow.hitRules }}
      </div>
      <el-form label-position="top" class="qc-form">
        <el-form-item label="原因分析与纠正措施" required>
          <el-input v-model="hForm.handleAction" type="textarea" :rows="4"
            placeholder="如：更换新批号校准品重新校准后复测，连续 3 点在控；已通知组长复核" />
        </el-form-item>
        <el-form-item label="处理人">
          <el-input v-model="hForm.handleBy" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="hDlg = false">取消</el-button>
        <el-button class="qc-primary" :loading="saving" @click="saveHandle">提交处理</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const me = computed(() => store.userInfo?.realName || store.userInfo?.username || 'admin')

const tableRef = ref()
const total = ref(0)
const keyword = ref('')
const kpi = reactive({ materialCount: 0, monthPoints: 0, monthOut: 0, pendingHandle: 0, inControlRate: 0 })
const saving = ref(false)

const columns = [
  { prop: 'itemName', label: '项目', minWidth: 140 },
  { prop: 'itemCode', label: '编码', width: 74 },
  { prop: 'batchNo', label: '质控品批号', width: 118 },
  { prop: 'targetValue', label: '靶值 ± SD', width: 140 },
  { prop: 'expireDate', label: '效期至', width: 104 },
  { prop: 'pointCounts', label: '质控点', width: 96 },
  { prop: 'lastPointDate', label: '最近质控', width: 104 }
]

function fetchMaterial(params) {
  return fetchList('/admin/v2/qc/material/list', {
    keyword: keyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => {
    total.value = r.total
    return r
  })
}

function reloadMaterial() {
  tableRef.value?.reload?.()
  loadSummary()
}

async function loadSummary() {
  const d = await safeCall(request.get('/admin/v2/qc/summary', { silent: true }), null)
  if (d) Object.assign(kpi, d)
}

// ---------------- 质控品 ----------------
const mDlg = ref(false)
const mForm = reactive({ id: null, itemName: '', itemCode: '', deptName: '', batchNo: '', level: '2', targetValue: '', sdValue: '', unit: '', expireDate: '' })

function openMaterial(row) {
  Object.assign(mForm, {
    id: row?.id || null,
    itemName: row?.itemName || '',
    itemCode: row?.itemCode || '',
    deptName: row?.deptName || '',
    batchNo: row?.batchNo || '',
    level: row?.level || '2',
    targetValue: row?.targetValue ?? '',
    sdValue: row?.sdValue ?? '',
    unit: row?.unit || '',
    expireDate: row?.expireDate || ''
  })
  mDlg.value = true
}

async function saveMaterial() {
  if (!mForm.itemName.trim()) { ElMessage.warning('请填写项目名称'); return }
  if (mForm.targetValue === '' || mForm.sdValue === '') { ElMessage.warning('靶值与标准差必填'); return }
  if (!(Number(mForm.sdValue) > 0)) { ElMessage.warning('标准差必须大于 0'); return }
  saving.value = true
  const r = await safeCall(request.post('/admin/v2/qc/material/save', { ...mForm }, { silent: true }), null)
  saving.value = false
  if (!r) return
  ElMessage.success(mForm.id ? '已保存' : '已新增')
  mDlg.value = false
  reloadMaterial()
}

async function removeMaterial(row) {
  try {
    await ElMessageBox.confirm(`删除质控品「${row.itemName}」？已录质控点会保留用于追溯。`, '删除质控品', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    })
  } catch (e) { return }
  const r = await safeCall(request.post('/admin/v2/qc/material/delete', { id: row.id }, { silent: true }), null)
  if (r) {
    ElMessage.success('已删除')
    mDlg.value = false
    if (chart.material && chart.material.id === row.id) closeChart()
    reloadMaterial()
  }
}

// ---------------- 质控点 ----------------
const pDlg = ref(false)
const pMat = ref(null)
const pForm = reactive({ pointDate: '', pointValue: '', operator: '', remark: '' })

const zPreview = computed(() => {
  if (!pMat.value) return null
  const v = Number(pForm.pointValue)
  const t = Number(pMat.value.targetValue)
  const sd = Number(pMat.value.sdValue)
  if (!isFinite(v) || pForm.pointValue === '' || !(sd > 0)) return null
  return ((v - t) / sd).toFixed(2)
})

function openPoint(row) {
  pMat.value = row
  pForm.pointDate = ''
  pForm.pointValue = ''
  pForm.operator = me.value
  pForm.remark = ''
  pDlg.value = true
}

async function savePoint() {
  if (!pMat.value) return
  if (pForm.pointValue === '' || !isFinite(Number(pForm.pointValue))) { ElMessage.warning('请填写实测值'); return }
  saving.value = true
  const d = await safeCall(request.post('/admin/v2/qc/point/save', {
    materialId: pMat.value.id,
    pointDate: pForm.pointDate || undefined,
    pointValue: pForm.pointValue,
    operator: pForm.operator || me.value,
    remark: pForm.remark
  }, { silent: true }), null)
  saving.value = false
  if (!d) return
  pDlg.value = false
  if (d.status === 'OUT_OF_CONTROL') {
    ElMessage({ type: 'error', message: `判为失控：${d.hitRules}。${d.handleTip || ''}`, duration: 6000 })
  } else if (d.status === 'WARNING') {
    ElMessage({ type: 'warning', message: `1-2s 警告（Z=${d.zScore}）：在控但需关注趋势`, duration: 5000 })
  } else {
    ElMessage.success(`在控（Z=${d.zScore}）`)
  }
  reloadMaterial()
  if (chart.material && chart.material.id === pMat.value.id) loadChart(chart.material)
}

// ---------------- 控制图（自适应 SVG 绘制 L-J 图） ----------------
const chart = reactive({ material: null, points: [], lines: {} })

async function loadChart(row) {
  const d = await safeCall(request.get('/admin/v2/qc/chart', { params: { materialId: row.id, days: 30 }, silent: true }), null)
  if (!d) return
  chart.material = d.material
  chart.points = d.points || []
  chart.lines = d.lines || {}
}

function closeChart() {
  chart.material = null
  chart.points = []
}

/** L-J 图几何：靶值±3SD 纵向范围，点按 X 等距分布；失控/警告点放大换色。 */
const svgChart = computed(() => {
  const m = chart.material
  if (!m) return null
  const pts = chart.points || []
  const t = Number(m.target) || 0
  const s = Number(m.sd) || 1
  const W = 960
  const H = 240
  const pl = 58
  const pr = 50
  const pt = 14
  const pb = 26
  const min = t - 3.5 * s
  const max = t + 3.5 * s
  const iw = W - pl - pr
  const ih = H - pt - pb
  const n = pts.length
  const xOf = (i) => (n <= 1 ? pl + iw / 2 : pl + (iw * i) / (n - 1))
  const yOf = (v) => pt + ((max - v) / (max - min)) * ih
  const refs = [
    { v: t + 3 * s, name: '+3SD', color: '#dd4a3a', dash: '' },
    { v: t + 2 * s, name: '+2SD', color: '#d97706', dash: '5 4' },
    { v: t + s, name: '+1SD', color: '#b6c2d1', dash: '4 4' },
    { v: t, name: '靶值', color: '#0b2340', dash: '' },
    { v: t - s, name: '-1SD', color: '#b6c2d1', dash: '4 4' },
    { v: t - 2 * s, name: '-2SD', color: '#d97706', dash: '5 4' },
    { v: t - 3 * s, name: '-3SD', color: '#dd4a3a', dash: '' }
  ].map((r) => ({ ...r, y: Number(yOf(r.v).toFixed(2)), text: fmt(r.v) }))
  const dots = pts.map((p, i) => {
    const v = Number(p.pointValue)
    return {
      x: Number(xOf(i).toFixed(2)),
      y: Number(yOf(v).toFixed(2)),
      r: p.status === 'OUT_OF_CONTROL' ? 5 : p.status === 'WARNING' ? 4.4 : 3.4,
      color: p.status === 'OUT_OF_CONTROL' ? '#dd4a3a' : p.status === 'WARNING' ? '#d97706' : '#0f766e',
      label: p.label
    }
  })
  const path = dots.map((d, i) => (i ? 'L' : 'M') + d.x + ' ' + d.y).join(' ')
  return { W, H, pl, pr, pt, pb, refs, dots, path, xt: dots.map((d) => ({ x: d.x, label: d.label })) }
})

// ---------------- 失控处理 ----------------
const hDlg = ref(false)
const hRow = ref({})
const hForm = reactive({ handleAction: '', handleBy: '' })

function openHandle(row) {
  hRow.value = row
  hForm.handleAction = ''
  hForm.handleBy = me.value
  hDlg.value = true
}

async function saveHandle() {
  if (!hForm.handleAction.trim()) { ElMessage.warning('请填写处理措施'); return }
  saving.value = true
  const d = await safeCall(request.post('/admin/v2/qc/point/handle', {
    id: hRow.value.id, handleAction: hForm.handleAction, handleBy: hForm.handleBy || me.value
  }, { silent: true }), null)
  saving.value = false
  if (!d) return
  ElMessage.success('已登记处理')
  hDlg.value = false
  if (chart.material) loadChart(chart.material)
  loadSummary()
}

// ---------------- 展示工具 ----------------
function fmt(v) {
  if (v === null || v === undefined || v === '') return '—'
  const n = Number(v)
  return isFinite(n) ? String(Math.round(n * 10000) / 10000) : String(v)
}
function levelText(l) { return l === '1' ? '低值' : l === '3' ? '高值' : '中值' }
function statusText(s) {
  return s === 'OUT_OF_CONTROL' ? '失控' : s === 'WARNING' ? '警告' : '在控'
}
function statusType(s) {
  return s === 'OUT_OF_CONTROL' ? 'danger' : s === 'WARNING' ? 'warning' : 'success'
}

onMounted(() => {
  loadSummary()
})
</script>

<style scoped>
.page { padding: 12px 14px 18px; }
.qc-kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)) 1.6fr; gap: 10px; margin-bottom: 12px; }
.kpi { background: #fff; border: 1px solid #e6eef7; border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.kpi .kv { font-size: 20px; font-weight: 700; color: #0b2340; line-height: 1.2; }
.kpi .kv i { font-size: 12px; font-style: normal; margin-left: 1px; }
.kpi .kl { font-size: 11.5px; color: #8896a8; }
.kpi.danger .kv { color: #0f766e; }
.kpi.danger.hot .kv { color: #dd4a3a; }
.kpi-note { font-size: 11.5px; color: #6b7c93; line-height: 1.7; background: #f7fafd; border: 1px dashed #e0eaf5; border-radius: 10px; padding: 8px 11px; }
.qc-bar { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.qc-hint { font-size: 12px; color: #8896a8; }
.qc-val { font-weight: 600; color: #243b53; }
.qc-name { display: block; font-weight: 600; line-height: 1.3; font-size: 13px; }
.qc-sub { font-size: 11px; color: #8896a8; }
.qc-del, .qc-del.el-button { margin-right: auto; color: #dd4a3a; border-color: #f0c4bd; }
.qc-del:hover, .qc-del.el-button:hover { color: #dd4a3a; border-color: #dd4a3a; background: #fdf3f2; }
.qc-sd { margin-left: 6px; font-size: 11.5px; color: #8896a8; }
.qc-out { color: #dd4a3a; font-size: 11.5px; }

.qc-chart { margin-top: 14px; background: #fff; border: 1px solid #e6eef7; border-radius: 12px; padding: 12px 14px 14px; }
.qc-chart-hd { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.qc-chart-hd b { font-size: 14px; color: #0b2340; }
.qc-chart-meta { font-size: 12px; color: #6b7c93; }
.qs-chip { font-size: 11px; color: #0f766e; background: #e6f7f4; border-radius: 999px; padding: 2px 8px; }
.qc-close { margin-left: auto; }
.qc-svg { display: block; width: 100%; height: 240px; }
.qc-empty { font-size: 12.5px; color: #8896a8; padding: 8px 0; }
.qc-ptable { margin-top: 8px; }
.qc-muted { color: #b6c2d1; }

.qc-form .qc-row2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.qc-primary, .qc-primary.el-button { background: #0f766e; border-color: #0f766e; color: #fff; }
.qc-primary:hover, .qc-primary.el-button:hover { background: #0e6d66; border-color: #0e6d66; }
.qc-zprev { font-size: 12.5px; color: #243b53; background: #f7fafd; border-radius: 8px; padding: 7px 10px; }
.qc-bad { color: #dd4a3a; font-weight: 600; }
.qc-warn { color: #d97706; font-weight: 600; }
.qc-hinfo { font-size: 12.5px; color: #44576e; background: #f7fafd; border-radius: 8px; padding: 8px 10px; margin-bottom: 12px; line-height: 1.7; }
</style>
