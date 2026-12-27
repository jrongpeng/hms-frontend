<!--
  审核工作台1 · 总审医师（对齐原型「总审工作台」）
  - 5 张 KPI：待审核 / 今日已通过 / 今日退回 / 二次提交 / 平均审核
  - 待审核横向卡片（版本徽标 + 状态点）
  - 左：报告全文（提交人、二次提交提示、人员条、元信息、体检结论、总检建议、随访、诊断表）
  - 右：审核面板（退回修改 / 审核通过、核查清单、差异）
-->
<template>
  <div class="ad-page">
    <section class="head">
      <div class="hrow">
        <div class="hacts">
          <span class="range"><span class="ri">📅</span>{{ dateFrom }}<i>→</i>{{ dateTo }}</span>
          <button class="btn" type="button" @click="reload">筛选</button>
          <button class="btn gh" type="button" @click="refreshAll">刷新</button>
        </div>
      </div>
      <div class="kpis">
        <button v-for="c in stats" :key="c.key" class="kpi" type="button" :class="`t-${c.tone}`" @click="openKpi(c.key)">
          <span class="ktop"><i class="dot" />{{ c.label }}<em class="kgo">展开列表 ›</em></span>
          <b class="knum">{{ fmtKpi(c) }}</b>
          <span class="ksub">{{ c.sub }}</span>
        </button>
      </div>
    </section>

    <section class="panel cand">
      <div class="ch"><b>待审核 {{ statsMap.pending ?? 0 }}</b><span>点卡片切换，报告正文与核查清单同步</span></div>
      <div class="candrow">
        <button
          v-for="r in rows.slice(0, 6)" :key="r.visitNo" type="button" class="card"
          :class="{ on: current?.visitNo === r.visitNo }" @click="select(r)"
        >
          <div class="c1">
            <span class="av">{{ r.name.slice(0, 1) }}</span>
            <b>{{ r.name }}</b>
            <em>v{{ r.reportVersion || 1 }}</em>
            <i class="dot" :class="{ red: Number(r.positiveCount) > 0 }" />
          </div>
          <div class="c2">{{ r.visitNo }} · {{ r.examDate }}</div>
          <div class="c3">{{ shortTime(r.submittedAt) }}</div>
        </button>
        <div v-if="!rows.length" class="cempty">当前没有待审报告</div>
      </div>
    </section>

    <div v-if="!current" class="blank panel">
      <p>从上方卡片选择一份报告开始审核</p>
      <button class="btn pri" type="button" @click="openKpi('pending')">打开待审核列表</button>
    </div>

    <div v-else class="main">
      <!-- 左：报告全文 -->
      <section class="panel report" v-loading="loadingDetail">
        <div class="rh">
          <span class="vtag">v{{ check.meta?.version || report.version || 1 }}</span>
          <span class="sub">提交人 {{ current.doctorName || '—' }} · {{ current.submittedAt || '—' }}</span>
          <span v-if="current.auditReason" class="twice">二次提交 <em>首次退回：{{ current.auditReason }}</em></span>
        </div>

        <div class="who">
          <span class="av">{{ current.name.slice(0, 1) }}</span>
          <div class="wm">
            <div class="wm1"><b>{{ current.name }}</b><span>{{ current.gender }} · {{ current.age }} 岁 · 健康体检</span></div>
            <div class="wm2">{{ current.visitNo }} · {{ current.company }}<em class="tag">{{ current.generalStatusText }}</em></div>
          </div>
          <div class="who-acts">
            <button class="btn mini gh" type="button" @click="openArchive">档案</button>
            <button class="btn mini pri" type="button" @click="openPreview">预览报告</button>
          </div>
        </div>

        <div class="meta">
          <div><i>体检日期</i><b>{{ current.examDate }}</b></div>
          <div><i>科室结果</i><b>{{ current.deptDone }}/{{ current.deptTotal }}</b></div>
          <div><i>诊断</i><b>{{ diags.length || current.diagCount }} 条</b></div>
          <div><i>随访</i><b>{{ report.followPlan || '未安排' }}</b></div>
        </div>

        <div class="body">
          <h4>体检结论</h4>
          <p class="para">{{ report.conclusion || current.conclusion || '（总检医生未填写结论）' }}</p>

          <h4>总检建议</h4>
          <ol v-if="adviceLines.length" class="advice">
            <li v-for="(a, i) in adviceLines" :key="i">{{ a }}</li>
          </ol>
          <p v-else class="para mut">（未填写建议）</p>

          <h4>随访计划</h4>
          <div class="ftags">
            <span v-if="report.followPlan" class="ft">{{ report.followPlan }}</span>
            <span v-else class="mut">未安排随访</span>
            <span v-if="Number(current.followFlag)" class="ft warn">需随访</span>
          </div>

          <h4>诊断</h4>
          <table class="dt">
            <thead><tr><th class="n">#</th><th>诊断</th><th>来源</th><th class="r">上报</th></tr></thead>
            <tbody>
              <tr v-for="(d, i) in diags" :key="d.id">
                <td class="n">{{ i + 1 }}</td>
                <td>{{ d.diagName }}</td>
                <td>{{ d.source || '诊断库' }}</td>
                <td class="r"><span class="up">{{ Number(d.reportFlag) === 0 ? '未上报' : '已上报' }}</span></td>
              </tr>
              <tr v-if="!diags.length"><td colspan="4" class="empty">本次未选择诊断</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 右：审核面板 -->
      <aside class="panel audit">
        <div class="ah">
          <b>审核面板</b><em>v{{ check.meta?.version || report.version || 1 }}</em>
        </div>
        <div class="abtns">
          <button class="btn" type="button" :disabled="saving" @click="audit(false)">退回修改</button>
          <button class="btn ok" type="button" :disabled="saving" @click="audit(true)">审核通过</button>
        </div>

        <div class="asec">
          <div class="ash">核查清单 <i>{{ check.checklist.length }} 项</i></div>
          <div v-for="c in check.checklist" :key="c.key" class="ck" :class="{ no: !c.ok }">
            <span class="box">{{ c.ok ? '✓' : '' }}</span>
            <div>
              <b>{{ c.label }}</b>
              <p>{{ c.note }}</p>
            </div>
          </div>
          <div v-if="!check.checklist.length" class="mut small">核查项加载中…</div>
        </div>

        <div class="asec">
          <div class="ash">差异 <i>{{ check.diffs.length }} 处</i></div>
          <div v-for="(d, i) in check.diffs" :key="i" class="df" :class="{ add: d.tag === '补充' }">
            <span class="dtag">{{ d.tag }}</span>
            <p>{{ d.text }}</p>
          </div>
          <div v-if="!check.diffs.length" class="mut small">结论与科室结果一致</div>
        </div>
      </aside>
    </div>

    <KpiDrawer v-model="kpiOpen" role="audit" :card="kpiCard" @open="select" />

    <el-dialog v-model="previewOpen" title="报告预览" width="860px">
      <div class="pre-tabs">
        <button type="button" :class="{ on: preTab === 'report' }" @click="preTab = 'report'">报告全文</button>
        <button type="button" :class="{ on: preTab === 'raw' }" @click="preTab = 'raw'; loadRaw()">原始科室结果</button>
      </div>
      <div v-if="preTab === 'report'" class="repwrap" v-html="report.summaryHtml || '<p>暂无报告正文</p>'" />
      <div v-else class="rawlist">
        <div v-for="(r, i) in raw" :key="i" class="raw" :class="{ abn: r.positive }">
          <span class="rd">{{ r.deptName }}</span>
          <b>{{ r.itemName }}</b>
          <span class="rv">{{ r.rawText }}<em>{{ r.unit }}</em></span>
          <span class="rr">参考 {{ r.refRange }}</span>
        </div>
        <p v-if="!raw.length" class="mut">暂无科室结果</p>
      </div>
    </el-dialog>

    <!-- 人员档案：与「在检管理1」档案按钮同一版式 -->
    <ArchiveDrawer v-model="arcOpen" :row="arcRow" />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { chiefDeskApi } from '@/api'
import KpiDrawer from './desk/KpiDrawer.vue'
import ArchiveDrawer from '@/components/reg/ArchiveDrawer.vue'

const stats = ref([])
const rows = ref([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = ref(30)
const keyword = ref('')
const loading = ref(false)
const loadingDetail = ref(false)
const saving = ref(false)

const current = ref(null)
const report = ref({})
const diags = ref([])
const raw = ref([])
const check = reactive({ checklist: [], diffs: [], meta: {} })

const kpiOpen = ref(false)
const kpiCard = ref({})
const previewOpen = ref(false)
const preTab = ref('report')

/* 人员档案（与在检管理1 同一套档案内容，右侧抽屉） */
const arcOpen = ref(false)
const arcRow = ref({})
function openArchive() {
  const c = current.value || {}
  if (!c.visitNo) {
    ElMessage.warning('请先选择受检人')
    return
  }
  arcRow.value = {
    no: c.visitNo,
    name: c.name,
    sex: c.gender,
    age: c.age,
    pkgName: c.packageName,
    unit: c.company,
    statusText: c.generalStatusText
  }
  arcOpen.value = true
}

const today = new Date()
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateTo = fmt(today)
const dateFrom = `${today.getFullYear()}-01-01`

const statsMap = computed(() => {
  const m = {}
  stats.value.forEach((c) => { m[c.key] = c.value })
  return m
})
const adviceLines = computed(() => {
  const t = String(report.value?.advice || '').trim()
  if (!t) return []
  return t.split(/\n+/).map((s) => s.replace(/^\d+[.、)]\s*/, '').trim()).filter(Boolean)
})

onMounted(refreshAll)

async function refreshAll() {
  await Promise.all([loadStats(), load()])
}

async function loadStats() {
  try {
    const data = await chiefDeskApi.stats('audit')
    stats.value = data?.cards || []
  } catch (e) { stats.value = [] }
}

async function load() {
  loading.value = true
  try {
    const data = await chiefDeskApi.queue({
      role: 'audit', status: 'pending', keyword: keyword.value,
      pageNum: pageNum.value, pageSize: pageSize.value
    })
    rows.value = data?.list || []
    total.value = Number(data?.total || 0)
    if (!current.value && rows.value.length) await select(rows.value[0])
  } catch (e) {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function reload() {
  pageNum.value = 1
  load()
}

function openKpi(key) {
  const card = stats.value.find((c) => c.key === key)
  if (!card) return
  kpiCard.value = card
  kpiOpen.value = true
}

async function select(r) {
  kpiOpen.value = false
  if (!r) return
  current.value = r
  preTab.value = 'report'
  raw.value = []
  check.checklist = []
  check.diffs = []
  check.meta = {}
  loadingDetail.value = true
  try {
    const [rep, chk, dg] = await Promise.all([
      chiefDeskApi.report(r.visitNo),
      chiefDeskApi.auditCheck(r.visitNo),
      chiefDeskApi.diagnosisList(r.visitNo)
    ])
    report.value = rep || {}
    diags.value = dg || []
    check.checklist = chk?.checklist || []
    check.diffs = chk?.diffs || []
    check.meta = chk?.meta || {}
  } catch (e) {
    ElMessage.error(e?.message || '报告加载失败')
  } finally {
    loadingDetail.value = false
  }
}

async function loadRaw() {
  if (!current.value || raw.value.length) return
  try {
    raw.value = await chiefDeskApi.results(current.value.visitNo, false) || []
  } catch (e) { /* 忽略 */ }
}

function openPreview() {
  preTab.value = 'report'
  previewOpen.value = true
}

async function audit(pass) {
  if (!current.value) return
  let note = ''
  if (!pass) {
    try {
      const r = await ElMessageBox.prompt('退回必须给结构化理由，理由会回到总检医生的待办里', '退回修改', {
        inputPlaceholder: '如：结论遗漏右肾结节，请补充并重报',
        inputValidator: (v) => (v && v.trim() ? true : '请填写退回理由')
      })
      note = r.value
    } catch (e) { return }
  } else {
    try {
      await ElMessageBox.confirm(`确认通过 ${current.value.name} 的总检报告？通过后报告进入可发布状态。`, '审核通过', { type: 'warning' })
    } catch (e) { return }
  }
  saving.value = true
  try {
    const data = await chiefDeskApi.action({
      visitNo: current.value.visitNo,
      action: pass ? 'auditPass' : 'auditBack',
      note
    })
    ElMessage.success(data?.message || '操作成功')
    current.value = null
    await refreshAll()
  } catch (e) {
    ElMessage.error(e?.message || '操作失败')
  } finally {
    saving.value = false
  }
}

function shortTime(t) {
  if (!t) return '—'
  const s = String(t).replace('T', ' ')
  return s.length >= 16 ? s.slice(5, 16) : s
}

function fmtKpi(c) {
  if (c.key === 'avgAudit' && Number(c.value) > 90) return (Number(c.value) / 60).toFixed(1) + ' 小时'
  return c.value
}
</script>

<style scoped>
.ad-page {
  --ink: #0f2733; --sub: #45606c; --mut: #7a909b; --line: #e4eaee; --line2: #ccd9df;
  --navy: #173d53; --navy-l: #e8f1f5; --sel: #e9f2f6;
  --green: #1f7a5c; --green-l: #e7f3ee; --amber: #a05f00; --amber-l: #fdf4e4; --red: #a9332a; --red-l: #fbebea;
  display: flex; flex-direction: column; gap: 10px; min-height: 100%; padding: 12px 14px 20px;
  background: #edf2f4; color: var(--ink); font-size: 13px;
}
.head { background: transparent; border: 0; box-shadow: none; padding: 0; }
.hrow { display: flex; align-items: center; gap: 10px; justify-content: flex-end; padding-bottom: 8px; }
.httl { display: flex; align-items: center; gap: 9px; }
.httl h2 { margin: 0; font-size: 20px; }
.hbadge { font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 4px; background: var(--navy-l); color: var(--navy); }
.hacts { margin-left: auto; display: flex; align-items: center; gap: 7px; }
.range { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 16px; background: #fbfdfe; font-size: 11.5px; color: var(--sub); }
.range .ri { font-size: 10px; opacity: .7; }
.range i { font-style: normal; color: var(--mut); }
.hdesc { margin: 8px 0 0; font-size: 12px; line-height: 1.7; color: var(--mut); max-width: 800px; }
.kpis { display: flex; margin-top: 0; background: #fff; border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 12px 28px -24px rgba(6, 20, 28, .5); overflow: hidden; }
.kpi { flex: 1 1 0; min-width: 0; text-align: left; padding: 10px 14px 9px; border: 0; border-right: 1px solid var(--line); border-bottom: 2px solid transparent; background: none; cursor: pointer; font-family: inherit; color: inherit; }
.kpi:last-child { border-right: 0; }
.kpi:hover { background: #f8fbfc; }
.ktop { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--sub); white-space: nowrap; }
.ktop .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--navy); }
.ktop .kgo { margin-left: auto; font-style: normal; font-size: 10.5px; color: #a8bac3; }
.knum { display: block; margin: 4px 0 2px; font-size: 22px; line-height: 1.1; }
.ksub { display: block; font-size: 11px; color: var(--mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kpi.t-primary { border-bottom-color: var(--navy); }
.kpi.t-ok { border-bottom-color: var(--green); } .kpi.t-ok .dot { background: var(--green); }
.kpi.t-warn { border-bottom-color: var(--amber); } .kpi.t-warn .dot { background: var(--amber); }
.kpi.t-bad { border-bottom-color: var(--red); } .kpi.t-bad .dot { background: var(--red); }
.kpi.t-ai { border-bottom-color: #5a4bb0; } .kpi.t-ai .dot { background: #5a4bb0; }
.kpi.t-muted .dot { background: var(--mut); }

.panel { background: #fff; border: 1px solid var(--line); border-radius: 10px; min-height: 0; }
.cand { padding: 10px 14px 12px; }
.ch { display: flex; align-items: baseline; gap: 8px; }
.ch b { font-size: 13px; }
.ch span { font-size: 11px; color: var(--mut); }
.candrow { display: flex; gap: 8px; margin-top: 8px; overflow-x: auto; padding-bottom: 2px; }
.card { flex: 0 0 196px; text-align: left; padding: 8px 10px; border: 1px solid var(--line2); border-radius: 8px; background: #fff; cursor: pointer; font-family: inherit; color: var(--sub); }
.card:hover { border-color: #aebfc8; }
.card.on { border-color: var(--navy); box-shadow: inset 0 0 0 1px var(--navy); background: #fbfdfe; }
.c1 { display: flex; align-items: center; gap: 6px; }
.c1 .av { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: var(--navy-l); color: var(--navy); font-size: 10px; font-weight: 700; }
.c1 b { font-size: 12.5px; color: var(--ink); }
.c1 em { font-style: normal; font-size: 10px; color: var(--mut); }
.c1 .dot { margin-left: auto; width: 6px; height: 6px; border-radius: 50%; background: var(--green); }
.c1 .dot.red { background: #d0574b; }
.c2 { margin-top: 4px; font-size: 10.5px; color: var(--mut); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c3 { font-size: 10.5px; color: var(--sub); }
.cempty { padding: 14px; color: var(--mut); font-size: 12px; }

.blank { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 46px 16px; color: var(--mut); }

.main { display: grid; grid-template-columns: minmax(0, 1fr) 336px; gap: 10px; align-items: start; }
.report { overflow: hidden; }
.rh { display: flex; align-items: center; gap: 8px; padding: 8px 14px; background: #fbfdfe; border-bottom: 1px solid var(--line); }
.vtag { font-size: 10.5px; font-weight: 600; padding: 1px 6px; border-radius: 4px; background: var(--navy-l); color: var(--navy); }
.sub { font-size: 11px; color: var(--mut); }
.twice { margin-left: auto; font-size: 10.5px; color: var(--amber); background: var(--amber-l); border: 1px solid #efdbb8; border-radius: 4px; padding: 1px 6px; }
.twice em { font-style: normal; color: #8a6a2a; margin-left: 4px; }
.who { display: flex; align-items: center; gap: 9px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
.who .av { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: var(--navy-l); color: var(--navy); font-weight: 700; }
.wm { min-width: 0; flex: 1; }
.wm1 { display: flex; align-items: center; gap: 6px; }
.wm1 b { font-size: 14px; }
.wm1 span { font-size: 11.5px; color: var(--sub); }
.wm2 { margin-top: 2px; font-size: 11px; color: var(--mut); }
.tag { margin-left: 6px; font-style: normal; font-size: 10px; padding: 1px 6px; border-radius: 10px; background: var(--navy-l); color: var(--navy); }
/* 抬头右侧动作区：档案 + 预览报告 并排贴右，不再各占一个 auto 外边距导致中间被撑开 */
.who-acts { margin-left: auto; display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
.meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; border-bottom: 1px solid var(--line); }
.meta div { padding: 9px 14px; border-right: 1px solid var(--line); }
.meta div:last-child { border-right: 0; }
.meta i { display: block; font-style: normal; font-size: 10.5px; color: var(--mut); }
.meta b { display: block; margin-top: 2px; font-size: 12.5px; color: var(--ink); font-weight: 600; }
.body { padding: 12px 16px 16px; }
.body h4 { margin: 12px 0 6px; font-size: 12.5px; }
.body h4:first-child { margin-top: 0; }
.para { margin: 0; font-size: 12.5px; line-height: 1.85; color: #22303a; }
.advice { margin: 0; padding-left: 20px; font-size: 12.5px; line-height: 1.9; color: #22303a; }
.ftags { display: flex; flex-wrap: wrap; gap: 5px; }
.ft { font-size: 10.5px; padding: 2px 7px; border-radius: 4px; background: var(--navy-l); color: var(--navy); }
.ft.warn { background: var(--amber-l); color: var(--amber); }
.dt { width: 100%; border-collapse: collapse; font-size: 12px; }
.dt th { background: #f5f9fa; font-weight: 500; font-size: 10.5px; color: #7c929d; text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--line); }
.dt td { padding: 6px 8px; border-bottom: 1px solid #f2f6f8; }
.dt .n { width: 28px; color: var(--mut); }
.dt .r { text-align: right; }
.up { font-size: 10.5px; color: var(--green); }
.empty { text-align: center; color: var(--mut); padding: 12px 0; }

.audit { padding: 0 0 10px; position: sticky; top: 10px; }
.ah { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
.ah b { font-size: 13px; }
.ah em { margin-left: auto; font-style: normal; font-size: 10.5px; color: var(--mut); }
.abtns { display: flex; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
.abtns .btn { flex: 1; justify-content: center; height: 32px; }
.btn { display: inline-flex; align-items: center; gap: 5px; height: 29px; padding: 0 11px; border: 1px solid var(--line2); border-radius: 6px; background: #fff; color: var(--sub); font-size: 12.5px; cursor: pointer; font-family: inherit; white-space: nowrap; }
.btn:hover { border-color: #aebfc8; color: var(--ink); }
.btn.pri { background: var(--navy); border-color: var(--navy); color: #fff; }
.btn.ok { background: #1c6b52; border-color: #1c6b52; color: #fff; }
.btn.ok:hover { background: #175945; }
.btn.mini { height: 25px; padding: 0 9px; font-size: 11.5px; }
.btn.gh:hover { background: var(--navy-l); color: var(--navy); border-color: #b9cede; }
.btn.pri:hover { background: #123345; color: #fff; }
.btn:disabled { opacity: .45; cursor: not-allowed; }
.asec { padding: 10px 14px 4px; }
.ash { font-size: 11.5px; color: var(--sub); margin-bottom: 6px; }
.ash i { font-style: normal; color: var(--mut); }
.ck { display: flex; gap: 7px; padding: 6px 0; border-bottom: 1px solid #f4f8fa; }
.ck:last-child { border-bottom: 0; }
.ck .box { width: 15px; height: 15px; border-radius: 3px; border: 1px solid #c6d6de; flex: 0 0 auto; display: grid; place-items: center; font-size: 10px; color: #fff; background: #fff; margin-top: 1px; }
.ck:not(.no) .box { background: #1c6b52; border-color: #1c6b52; }
.ck b { display: block; font-size: 12px; font-weight: 600; }
.ck p { margin: 2px 0 0; font-size: 10.5px; line-height: 1.55; color: var(--mut); }
.ck.no b { color: var(--amber); }
.df { display: flex; gap: 6px; align-items: flex-start; padding: 6px 0; border-bottom: 1px solid #f4f8fa; }
.df .dtag { flex: 0 0 auto; font-size: 10px; padding: 1px 5px; border-radius: 3px; background: #eef6fa; color: #1a5d80; }
.df.add .dtag { background: var(--amber-l); color: var(--amber); }
.df p { margin: 0; font-size: 11px; line-height: 1.6; color: var(--sub); }
.mut { color: var(--mut); }
.small { font-size: 11px; }
.pre-tabs { display: flex; gap: 6px; margin-bottom: 10px; }
.pre-tabs button { height: 28px; padding: 0 11px; border: 1px solid var(--line2); border-radius: 6px; background: #fff; font-size: 12px; color: var(--sub); cursor: pointer; font-family: inherit; }
.pre-tabs button.on { background: var(--navy-l); border-color: #cfdde5; color: var(--navy); font-weight: 600; }
.repwrap :deep(.rep) { font-size: 12.5px; line-height: 1.8; color: #22303a; }
.repwrap :deep(h3) { margin: 0 0 6px; font-size: 16px; text-align: center; }
.repwrap :deep(h4) { margin: 12px 0 6px; font-size: 13px; }
.repwrap :deep(table) { width: 100%; border-collapse: collapse; font-size: 12px; }
.repwrap :deep(th), .repwrap :deep(td) { border: 1px solid #dde7ec; padding: 5px 7px; text-align: left; }
.repwrap :deep(.v) { color: var(--red); font-weight: 600; }
.repwrap :deep(.sig) { margin-top: 12px; text-align: right; color: var(--mut); }
.rawlist { max-height: 480px; overflow: auto; }
.raw { display: flex; align-items: center; gap: 8px; padding: 5px 2px; border-bottom: 1px solid #f4f8fa; font-size: 12px; }
.raw .rd { flex: 0 0 74px; color: var(--mut); font-size: 11px; }
.raw b { flex: 1; font-weight: 500; }
.raw .rv { font-variant-numeric: tabular-nums; }
.raw .rv em { font-style: normal; font-size: 10px; color: var(--mut); margin-left: 2px; }
.raw .rr { flex: 0 0 120px; text-align: right; color: var(--mut); font-size: 10.5px; }
.raw.abn .rv { color: var(--red); font-weight: 600; }

@media (min-width: 1281px) {
  /* 宽屏：右侧审核面板吸顶并内部滚动，报告再长也能随时通过/退回 */
  .audit { top: 12px; max-height: calc(100vh - 96px); overflow-y: auto; }
}

@media (max-width: 1280px) {
  .main { grid-template-columns: minmax(0, 1fr); }
  .audit { position: static; }
}
</style>
