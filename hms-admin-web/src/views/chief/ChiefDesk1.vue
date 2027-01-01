<!--
  总检工作台1 · 主检医师（对齐原型「总检工作台」）
  - 4 张 KPI：点开拉出人员抽屉（列头即检索），点一行载入总检
  - 左：人员信息条 + 阳性结果 / 全部结果 / 历年记录 + 按科室分组的结果列表
  - 右：诊断建议(n) + AI 排序、体检结论 / 总检建议（AI 重写）、诊断胶囊
  - 底：悬浮操作条（预览报告 / 保存草稿 / 提交总审）
-->
<template>
  <div class="cd-page">
    <section class="head">
      <div class="kpis">
        <button v-for="c in kpiCards" :key="c.key" class="kpi" type="button" :class="`t-${c.tone}`" @click="openKpi(c.key)">
          <span class="ktop"><i class="dot" />{{ c.label }}<em class="kgo">展开列表 ›</em></span>
          <b class="knum">{{ c.value }}</b>
          <span class="ksub">{{ c.sub }}</span>
        </button>
      </div>
    </section>

    <div v-if="!current" class="blank panel">
      <p>从上方卡片点开人员列表，选择一位受检人开始总检</p>
      <button class="btn pri" type="button" @click="openKpi('pending')">打开待写报告</button>
    </div>

    <div v-else class="work">
      <!-- 左：结果核对与读取 -->
      <section class="panel left">
        <div class="who">
          <div class="qwrap">
            <button class="qbtn" type="button" @click="queueOpen = !queueOpen">
              待写报告 <b>{{ statsMap.pending || 0 }}</b>
            </button>
            <div v-if="queueOpen" class="qpop">
              <div class="qp-h">
                <input v-model.trim="keyword" placeholder="体检号 / 姓名 / 单位" @keyup.enter="reloadQueue" />
                <button class="btn mini" type="button" @click="reloadQueue">查询</button>
              </div>
              <button v-for="r in rows" :key="r.visitNo" type="button" class="qp-i" @click="pick(r)">
                <b>{{ r.name }}</b><span>{{ r.gender }} · {{ r.age }}</span>
                <em>{{ r.visitNo }}</em>
                <i v-if="Number(r.positiveCount)" class="p-bad">阳性 {{ r.positiveCount }}</i>
              </button>
              <div v-if="!rows.length" class="qp-empty">没有待写报告的人</div>
            </div>
          </div>

          <div class="avatar">{{ current.name.slice(0, 1) }}</div>
          <div class="who-meta">
            <div class="wm1">
              <b>{{ current.name }}</b>
              <span>{{ current.gender }} · {{ current.age }} 岁 · 健康体检</span>
              <em v-if="Number(current.followFlag)" class="wtag">需随访</em>
            </div>
            <div class="wm2">{{ current.visitNo }} · {{ current.company }} · {{ current.examDate }}</div>
          </div>
          <div class="who-acts">
            <span class="tag" :class="tone">{{ current.generalStatusText }}</span>
            <button class="btn mini" type="button" @click="openArchiveFull">档案</button>
            <button class="btn mini" type="button" @click="openReexam">复检</button>
            <button class="btn mini gh" type="button" @click="step(-1)">上一位</button>
            <button class="btn mini gh" type="button" @click="step(1)">下一位</button>
          </div>
        </div>

        <div v-if="current.auditReason" class="rejectline">
          <b>审核退回</b>{{ current.auditReason }}
        </div>

        <div class="wtabs">
          <button type="button" :class="{ on: leftTab === 'positive' }" @click="leftTab = 'positive'">
            阳性结果 <i>{{ positives.length }}</i>
          </button>
          <button type="button" :class="{ on: leftTab === 'results' }" @click="leftTab = 'results'">
            全部结果 <i>{{ results.length }}</i>
          </button>
          <button type="button" :class="{ on: leftTab === 'history' }" @click="leftTab = 'history'; loadHistory()">
            历年记录 <i>{{ history.length }}</i>
          </button>
        </div>

        <div class="rlist" v-loading="loadingDetail">
          <template v-if="leftTab === 'positive'">
            <div v-for="grp in positiveGroups" :key="grp.name" class="rgroup">
              <div class="rgh">
                <b>{{ grp.name }}</b>
                <span>{{ grp.items.length }} 项</span>
              </div>
              <div v-for="p in grp.items" :key="p.id" class="ritem" :class="{ off: Number(p.enabled) === 0 }">
                <span class="ric">AI</span>
                <div class="rmain">
                  <div class="r1">
                    <b>{{ p.itemName }}</b>
                    <span class="rval">{{ p.rawText }}<i>{{ p.arrow }}</i><em>{{ p.unit }}</em></span>
                  </div>
                  <div class="r2">参考 {{ p.refRange }}<span class="ainote">{{ p.aiNote }}</span></div>
                  <div class="rops">
                    <label><input type="checkbox" :checked="Number(p.enabled) === 1" @change="togglePos(p, 'enabled')" /> 启用</label>
                    <label><input type="checkbox" :checked="Number(p.reportShow) === 1" @change="togglePos(p, 'reportShow')" /> 报告显示</label>
                    <label><input type="checkbox" :checked="Number(p.topFlag) === 1" @change="togglePos(p, 'topFlag')" /> 置顶</label>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="!positives.length && !loadingDetail" class="empty">
              本次未检出阳性结果，可直接按「未见明显异常」出结论
            </div>
          </template>

          <template v-else-if="leftTab === 'results'">
            <div v-for="grp in resultGroups" :key="grp.name" class="rgroup">
              <div class="rgh"><b>{{ grp.name }}</b><span>{{ grp.items.length }} 项</span></div>
              <div v-for="(r, i) in grp.items" :key="i" class="ritem plain" :class="{ abn: r.positive }">
                <span class="ric" :class="{ on: r.positive }">{{ r.positive ? '!' : '·' }}</span>
                <div class="rmain">
                  <div class="r1">
                    <b>{{ r.itemName }}</b>
                    <span class="rval" :class="{ bad: r.positive }">{{ r.rawText }}<em>{{ r.unit }}</em></span>
                  </div>
                  <div class="r2">{{ r.comboName }} · 参考 {{ r.refRange }}</div>
                </div>
              </div>
            </div>
            <div v-if="!results.length && !loadingDetail" class="empty">暂无科室结果</div>
          </template>

          <template v-else>
            <div v-for="h in history" :key="h.visitNo" class="hitem">
              <div class="h1"><b>{{ h.examDate }}</b><span>{{ h.visitNo }}</span><em>异常 {{ h.abnormalCount }}</em></div>
              <p>{{ h.conclusion || '未出结论' }}</p>
            </div>
            <div v-if="!history.length && !loadingDetail" class="empty">暂无历年体检记录</div>
          </template>
        </div>
      </section>

      <!-- 右：诊断与结论 -->
      <section class="panel right">
        <div class="rh">
          <b>诊断建议 <i>{{ diags.length }}</i> 条</b>
          <button class="btn mini" type="button" @click="aiApply">AI 排序</button>
        </div>

        <div class="dchips">
          <span v-for="(d, i) in diags" :key="d.id" class="chip">
            <em>{{ i + 1 }}</em>{{ d.diagName }}
            <button type="button" title="移除" @click="removeDiag(d)">✕</button>
          </span>
          <span v-if="!diags.length" class="chip-empty">尚未选择诊断</span>
        </div>

        <div class="diag-add">
          <input v-model.trim="diagKw" placeholder="检索诊断库：如 甲状腺 / 肝功" @input="searchDiag" @focus="searchDiag" />
          <div v-if="diagOptions.length" class="diag-pop">
            <button v-for="d in diagOptions" :key="d.diagCode" type="button" @click="addDiag(d)">
              <b>{{ d.diagName }}</b><span>{{ d.deptName }} · {{ d.suggestion }}</span>
            </button>
          </div>
          <button class="btn mini" type="button" @click="searchDiag">添加</button>
        </div>

        <div class="fld">
          <div class="fl"><span>体检结论</span><em>{{ form.conclusion.length }} 字</em></div>
          <textarea v-model="form.conclusion" rows="4" placeholder="结合阳性结果与诊断给出综合结论" @input="autoConcl = false" />
          <button class="lk" type="button" @click="rewrite('conclusion')">AI 重写</button>
        </div>

        <div class="fld">
          <div class="fl"><span>总检建议</span><em>按诊断排序生成</em></div>
          <textarea v-model="form.advice" rows="5" placeholder="饮食 / 复查 / 专科就诊建议，一行一条" @input="autoAdvice = false" />
          <button class="lk" type="button" @click="rewrite('advice')">AI 重写</button>
        </div>

        <div class="fld inline">
          <div class="fl"><span>随访计划</span></div>
          <input v-model.trim="form.followPlan" placeholder="如：3 个月后电话随访甲状腺超声" />
        </div>
      </section>
    </div>

    <div v-if="current" class="actionbar">
      <span class="aw">正在写 <b>{{ current.name }}</b> · {{ current.visitNo }} · 草稿自动保存</span>
      <button class="btn" type="button" @click="preview">预览报告</button>
      <button class="btn" type="button" :disabled="saving" @click="save(false)">保存草稿</button>
      <button class="btn pri" type="button" :disabled="saving" @click="save(true)">提交总审</button>
    </div>

    <KpiDrawer v-model="kpiOpen" role="doc" :card="kpiCard" @open="pick" />

    <el-dialog v-model="previewOpen" title="报告预览" width="820px" class="report-dlg">
      <div class="repwrap" v-html="previewHtml" />
    </el-dialog>

    <!-- 人员档案抽屉：与「在检管理1」档案同一套内容 -->
    <ArchiveDrawer v-model="arcOpen" :row="arcRow" />

    <!-- 复检管理抽屉：合并后的「查看复检项目 + 复检项目选择」单页原型 -->
    <el-drawer
      v-model="rexOpen"
      title="复检管理"
      size="min(1440px, 88vw)"
      :with-header="true"
      append-to-body
      modal-class="rex-overlay"
      destroy-on-close
      class="rex-drawer"
    >
      <iframe v-if="rexSrc" :src="rexSrc" class="rex-frame" frameborder="0"></iframe>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { chiefDeskApi } from '@/api'
import KpiDrawer from './desk/KpiDrawer.vue'
import ArchiveDrawer from '@/components/reg/ArchiveDrawer.vue'
import { cmpText, sortTexts } from '@/utils/sortText'

const stats = ref([])
const rows = ref([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = ref(30)
const keyword = ref('')
const loading = ref(false)
const loadingDetail = ref(false)
const queueOpen = ref(false)

const current = ref(null)
const positives = ref([])
const results = ref([])
const diags = ref([])
const history = ref([])
const report = ref({})
const leftTab = ref('positive')
const saving = ref(false)

const form = reactive({ conclusion: '', advice: '', followPlan: '' })
const diagKw = ref('')
const diagOptions = ref([])

const kpiOpen = ref(false)
const kpiCard = ref({})
const previewOpen = ref(false)
const previewHtml = ref('')
/* 人员档案（与在检管理1 同一套档案内容，右侧抽屉） */
const arcOpen = ref(false)
const arcRow = ref({})
function openArchiveFull() {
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
/* 复检管理（合并「查看复检项目 + 复检项目选择」原型页，右侧抽屉打开） */
const rexOpen = ref(false)
const rexSrc = ref('')
function openReexam() {
  const c = current.value || {}
  if (!c.visitNo) {
    ElMessage.warning('请先选择受检人')
    return
  }
  rexSrc.value = `/prototypes/reexam-1.html?no=${encodeURIComponent(c.visitNo)}&t=${Date.now()}`
  rexOpen.value = true
}
const autoConcl = ref(true)
const autoAdvice = ref(true)

const today = new Date()
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateTo = fmt(today)
const dateFrom = `${today.getFullYear()}-01-01`

const statsMap = computed(() => {
  const m = {}
  stats.value.forEach((c) => { m[c.key] = c.value })
  return m
})
const kpiCards = computed(() => {
  const order = ['pending', 'doneToday', 'follow', 'ai']
  return order.map((k) => stats.value.find((c) => c.key === k)).filter(Boolean)
})
const tone = computed(() => {
  const s = Number(current.value?.generalStatus)
  if (s === 30) return 'ok'
  if (s === 20) return 'ai'
  if (current.value?.auditReason) return 'bad'
  return 'warn'
})
const positiveGroups = computed(() => groupBy(positives.value, 'groupName'))
const resultGroups = computed(() => groupBy(results.value, 'deptName'))

function groupBy(list, key) {
  const map = new Map()
  list.forEach((x) => {
    const k = x[key] || '其他'
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(x)
  })
  // 分组名（科室 / 分组名）升序，组内项目名升序
  return sortTexts([...map.keys()]).map((name) => ({
    name,
    items: map.get(name).slice().sort((a, b) => cmpText(a.itemName || a.name, b.itemName || b.name))
  }))
}

onMounted(refreshAll)

async function refreshAll() {
  await Promise.all([loadStats(), loadQueue()])
}

async function loadStats() {
  try {
    const data = await chiefDeskApi.stats('doc')
    stats.value = data?.cards || []
  } catch (e) { stats.value = [] }
}

async function loadQueue() {
  loading.value = true
  try {
    const data = await chiefDeskApi.queue({
      role: 'doc', status: 'pending', keyword: keyword.value, pageNum: pageNum.value, pageSize: pageSize.value
    })
    rows.value = data?.list || []
    total.value = Number(data?.total || 0)
    if (!current.value && rows.value.length) await pick(rows.value[0])
  } catch (e) {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function reloadQueue() {
  pageNum.value = 1
  loadQueue()
}

function reload() {
  reloadQueue()
  loadStats()
}

function openKpi(key) {
  const card = stats.value.find((c) => c.key === key)
  if (!card) return
  kpiCard.value = card
  kpiOpen.value = true
}

async function pick(r) {
  queueOpen.value = false
  kpiOpen.value = false
  if (!r) return
  current.value = r
  leftTab.value = 'positive'
  diagKw.value = ''
  diagOptions.value = []
  loadingDetail.value = true
  try {
    const [pos, dg, rep, res] = await Promise.all([
      chiefDeskApi.positive(r.visitNo),
      chiefDeskApi.diagnosisList(r.visitNo),
      chiefDeskApi.report(r.visitNo),
      chiefDeskApi.results(r.visitNo, false)
    ])
    positives.value = pos || []
    diags.value = dg || []
    results.value = res || []
    report.value = rep || {}
    history.value = []
    form.conclusion = rep?.conclusion || r.conclusion || ''
    form.advice = rep?.advice || ''
    form.followPlan = rep?.followPlan || ''
    autoConcl.value = !form.conclusion || /未见明显异常|建议结合临床/.test(form.conclusion)
    autoAdvice.value = !form.advice || /保持健康生活方式/.test(form.advice)
  } catch (e) {
    ElMessage.error(e?.message || '加载受检人明细失败')
  } finally {
    loadingDetail.value = false
  }
}

async function loadHistory() {
  if (!current.value || history.value.length) return
  try {
    history.value = await chiefDeskApi.history(current.value.visitNo) || []
  } catch (e) { history.value = [] }
}

function step(dir) {
  if (!rows.value.length) return
  const idx = rows.value.findIndex((r) => r.visitNo === current.value?.visitNo)
  const next = rows.value[idx + dir]
  if (next) pick(next)
  else ElMessage.info(dir > 0 ? '已经是本页最后一位' : '已经是本页第一位')
}

async function togglePos(p, field) {
  const next = Number(p[field]) === 1 ? 0 : 1
  p[field] = next
  try {
    await chiefDeskApi.positiveUpdate({ visitNo: current.value.visitNo, id: p.id, [field]: next })
  } catch (e) {
    p[field] = next === 1 ? 0 : 1
    ElMessage.error(e?.message || '更新失败')
  }
}

let diagTimer = null
function searchDiag() {
  clearTimeout(diagTimer)
  diagTimer = setTimeout(async () => {
    try {
      diagOptions.value = await chiefDeskApi.diagnosisSearch(diagKw.value || '') || []
    } catch (e) { diagOptions.value = [] }
  }, 200)
}

async function addDiag(d) {
  try {
    const data = await chiefDeskApi.diagnosisAdd({
      visitNo: current.value.visitNo, diagCode: d.diagCode, diagName: d.diagName,
      suggestion: d.suggestion, deptName: d.deptName, star: d.star, source: '诊断库'
    })
    diags.value.push({ ...data, suggestion: d.suggestion, deptName: d.deptName, source: '诊断库' })
    diagKw.value = ''
    diagOptions.value = []
    syncAuto()
    ElMessage.success('已加入诊断：' + d.diagName)
  } catch (e) {
    ElMessage.error(e?.message || '新增诊断失败')
  }
}

async function removeDiag(d) {
  try {
    await chiefDeskApi.diagnosisRemove({ visitNo: current.value.visitNo, id: d.id })
    diags.value = diags.value.filter((x) => x.id !== d.id)
    syncAuto()
  } catch (e) {
    ElMessage.error(e?.message || '删除失败')
  }
}

async function aiApply() {
  try {
    const data = await chiefDeskApi.action({ visitNo: current.value.visitNo, action: 'aiApply' })
    ElMessage.success(data?.message || 'AI 建议已采纳')
    diags.value = await chiefDeskApi.diagnosisList(current.value.visitNo) || []
  } catch (e) {
    ElMessage.error(e?.message || 'AI 采纳失败')
  }
}

function diagNames() {
  return diags.value.map((d) => d.diagName).filter(Boolean)
}

function buildConclusion() {
  const names = diagNames()
  const pos = positives.value.filter((p) => Number(p.enabled) !== 0)
  const head = pos.length
    ? `本次体检共检出异常 ${current.value?.abnormalCount || pos.length} 项，阳性发现 ${pos.length} 项`
    : (names.length ? `本次体检发现异常 ${current.value?.abnormalCount || names.length} 项` : '本次体检各科检查未见明显异常')
  const main = names.length ? `，主要诊断：${names.slice(0, 3).join('、')}` : ''
  return `${head}${main}。建议结合临床进一步检查与随访。`
}

function buildAdvice() {
  const names = diagNames()
  const list = []
  if (names.length) list.push(`重点处理：${names.join('、')}，按专科建议复查。`)
  if (positives.value.length) list.push(`异常指标：${positives.value.slice(0, 3).map((p) => p.itemName).join('、')}，建议 3 个月后复查。`)
  list.push('低脂低盐饮食，规律运动，控制体重。')
  list.push('保持健康生活方式，每年定期体检。')
  return list.map((t, i) => `${i + 1}. ${t}`).join('\n')
}

/** 诊断增减后，若结论/建议仍是系统生成状态，则同步重算，避免“有诊断但仍写未见明显异常” */
function syncAuto() {
  if (!current.value) return
  if (autoConcl.value) form.conclusion = buildConclusion()
  if (autoAdvice.value) form.advice = buildAdvice()
}

function rewrite(field) {
  if (!current.value) return
  if (field === 'conclusion') form.conclusion = buildConclusion()
  else form.advice = buildAdvice()
  ElMessage.success('AI 已重写，请人工确认后保存')
}

async function save(submit) {
  if (!current.value) return
  if (submit) {
    try {
      await ElMessageBox.confirm(`确认提交 ${current.value.name} 的报告至总审？`, '提交确认', { type: 'warning' })
    } catch (e) { return }
  }
  saving.value = true
  try {
    const data = await chiefDeskApi.action({
      visitNo: current.value.visitNo,
      action: submit ? 'docSubmit' : 'docSave',
      conclusion: form.conclusion,
      advice: form.advice,
      followPlan: form.followPlan
    })
    ElMessage.success(data?.message || '已保存')
    const doneNo = current.value.visitNo
    await Promise.all([loadStats(), loadQueue()])
    if (submit) {
      current.value = null
    } else {
      const keep = rows.value.find((r) => r.visitNo === doneNo)
      if (keep) current.value = keep
    }
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function preview() {
  try {
    const rep = await chiefDeskApi.report(current.value.visitNo)
    previewHtml.value = rep?.summaryHtml || '<p class="mut">暂无报告快照，请先保存草稿</p>'
  } catch (e) {
    previewHtml.value = '<p class="mut">报告读取失败</p>'
  }
  previewOpen.value = true
}
</script>

<style scoped>
.cd-page {
  --ink: #0f2733; --sub: #45606c; --mut: #7a909b; --line: #e4eaee; --line2: #ccd9df;
  --navy: #173d53; --navy-l: #e8f1f5; --sel: #e9f2f6;
  --green: #1f7a5c; --green-l: #e7f3ee; --amber: #a05f00; --amber-l: #fdf4e4; --red: #a9332a; --red-l: #fbebea;
  display: flex; flex-direction: column; gap: 10px; min-height: 100%; padding: 12px 14px 58px;
  background: #edf2f4; color: var(--ink); font-size: 13px;
}
.head { flex: 0 0 auto; background: transparent; border: 0; box-shadow: none; padding: 0; }
.hrow { display: flex; align-items: center; gap: 10px; justify-content: flex-end; padding-bottom: 8px; }
.httl { display: flex; align-items: center; gap: 9px; }
.httl h2 { margin: 0; font-size: 20px; }
.hbadge { font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 4px; background: var(--green-l); color: var(--green); }
.hacts { margin-left: auto; display: flex; align-items: center; gap: 7px; }
.range { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 16px; background: #fbfdfe; font-size: 11.5px; color: var(--sub); }
.range .ri { font-size: 10px; opacity: .7; }
.range i { font-style: normal; color: var(--mut); }
.hdesc { margin: 8px 0 0; font-size: 12px; line-height: 1.7; color: var(--mut); max-width: 780px; }
.kpis { display: flex; margin-top: 0; background: #fff; border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 12px 28px -24px rgba(6, 20, 28, .5); overflow: hidden; }
.kpi { flex: 1 1 0; text-align: left; padding: 10px 14px 9px; border: 0; border-right: 1px solid var(--line); border-bottom: 2px solid transparent; background: none; cursor: pointer; font-family: inherit; color: inherit; }
.kpi:last-child { border-right: 0; }
.kpi:hover { background: #f8fbfc; }
.ktop { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--sub); }
.ktop .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--navy); }
.ktop .kgo { margin-left: auto; font-style: normal; font-size: 10.5px; color: #a8bac3; }
.knum { display: block; margin: 4px 0 2px; font-size: 22px; line-height: 1.1; }
.ksub { display: block; font-size: 11px; color: var(--mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kpi.t-primary { border-bottom-color: var(--navy); }
.kpi.t-ok { border-bottom-color: var(--green); } .kpi.t-ok .dot { background: var(--green); }
.kpi.t-warn { border-bottom-color: var(--amber); } .kpi.t-warn .dot { background: var(--amber); }
.kpi.t-ai { border-bottom-color: #5a4bb0; } .kpi.t-ai .dot { background: #5a4bb0; }

.panel { background: #fff; border: 1px solid var(--line); border-radius: 10px; display: flex; flex-direction: column; min-height: 0; overflow: visible; }
.blank { align-items: center; padding: 48px 16px; gap: 10px; color: var(--mut); }
.work { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 10px; flex: 1; min-height: 0; }
.left { min-height: 560px; }
.who { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
.qwrap { position: relative; flex: 0 0 auto; }
.qbtn { height: 34px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 6px; background: #fff; color: var(--sub); font-size: 12px; cursor: pointer; font-family: inherit; }
.qbtn b { color: var(--navy); margin-left: 3px; }
.qpop { position: absolute; left: 0; top: 38px; z-index: 25; width: 300px; background: #fff; border: 1px solid var(--line2); border-radius: 8px; box-shadow: 0 20px 44px -24px rgba(6, 20, 28, .7); padding: 8px; max-height: 380px; overflow: auto; }
.qp-h { display: flex; gap: 6px; margin-bottom: 6px; }
.qp-h input { flex: 1; height: 28px; padding: 0 8px; border: 1px solid var(--line2); border-radius: 5px; font-size: 12px; outline: none; font-family: inherit; }
.qp-i { display: grid; grid-template-columns: auto auto 1fr; gap: 5px; width: 100%; text-align: left; padding: 6px 7px; border: 0; border-radius: 5px; background: none; cursor: pointer; font-family: inherit; font-size: 11.5px; color: var(--sub); }
.qp-i:hover { background: #f2f7f9; }
.qp-i b { color: var(--ink); font-size: 12px; }
.qp-i em { grid-column: 1 / -1; font-style: normal; color: var(--mut); font-size: 10.5px; }
.qp-i .p-bad { grid-column: 1 / -1; justify-self: start; font-style: normal; font-size: 10px; color: var(--red); }
.qp-empty { padding: 12px; text-align: center; color: var(--mut); font-size: 11.5px; }
.avatar { width: 34px; height: 34px; border-radius: 50%; flex: 0 0 auto; display: grid; place-items: center; background: var(--navy-l); color: var(--navy); font-weight: 700; font-size: 14px; }
.who-meta { min-width: 0; }
.wm1 { display: flex; align-items: center; gap: 6px; }
.wm1 b { font-size: 15px; letter-spacing: .3px; }
.wm1 span { font-size: 11.5px; color: var(--sub); }
.wtag { font-style: normal; font-size: 10px; padding: 0 5px; border-radius: 3px; background: var(--amber-l); color: var(--amber); }
.wm2 { margin-top: 2px; font-size: 11px; color: var(--mut); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.who-acts { margin-left: auto; display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
.tag { display: inline-block; padding: 1px 8px; border-radius: 20px; font-size: 10.5px; border: 1px solid; white-space: nowrap; }
.tag.warn { background: var(--amber-l); color: var(--amber); border-color: #efdbb8; }
.tag.ok { background: var(--green-l); color: var(--green); border-color: #cfe6dc; }
.tag.bad { background: var(--red-l); color: var(--red); border-color: #f3d2cf; }
.tag.ai { background: #f5f3fd; color: #5a4bb0; border-color: #ddd7f7; }
.btn { display: inline-flex; align-items: center; gap: 5px; height: 29px; padding: 0 11px; border: 1px solid var(--line2); border-radius: 6px; background: #fff; color: var(--sub); font-size: 12.5px; cursor: pointer; font-family: inherit; white-space: nowrap; }
.btn:hover { border-color: #aebfc8; color: var(--ink); }
.btn.pri { background: var(--navy); border-color: var(--navy); color: #fff; }
.btn.pri:hover { background: #123345; color: #fff; }
.btn.gh:hover { background: var(--navy-l); color: var(--navy); }
.btn.mini { height: 25px; padding: 0 9px; font-size: 11.5px; }
.btn:disabled { opacity: .45; cursor: not-allowed; }
.rejectline { display: flex; gap: 8px; align-items: center; padding: 7px 14px; background: var(--red-l); color: var(--red); font-size: 11.5px; }
.rejectline b { flex: 0 0 auto; padding: 0 5px; border-radius: 3px; background: var(--red); color: #fff; font-size: 10px; }
.wtabs { display: flex; gap: 2px; padding: 8px 12px 0; border-bottom: 1px solid var(--line); }
.wtabs button { height: 30px; padding: 0 12px; border: 1px solid transparent; border-bottom: 2px solid transparent; background: none; font-size: 12.5px; color: var(--sub); cursor: pointer; font-family: inherit; }
.wtabs button.on { color: var(--navy); border-bottom-color: var(--navy); font-weight: 600; }
.wtabs i { font-style: normal; font-size: 11px; color: var(--mut); margin-left: 3px; }
.rlist { flex: 1; overflow: auto; padding: 4px 0 8px; }
.rgroup { border-bottom: 1px solid #f2f6f8; }
.rgh { display: flex; align-items: center; gap: 8px; padding: 7px 14px; background: #fbfdfe; }
.rgh b { font-size: 12px; }
.rgh span { font-size: 10.5px; color: var(--mut); }
.ritem { display: flex; gap: 8px; padding: 7px 14px; border-top: 1px solid #f7fafb; }
.ritem.off { opacity: .55; }
.ric { width: 16px; height: 16px; border-radius: 4px; flex: 0 0 auto; display: grid; place-items: center; font-size: 9px; color: #fff; background: #5a4bb0; margin-top: 2px; }
.ritem.plain .ric { background: #d7e3e9; color: #4a6a78; }
.ritem.plain.abn .ric { background: var(--red); color: #fff; }
.rmain { flex: 1; min-width: 0; }
.r1 { display: flex; align-items: baseline; gap: 8px; }
.r1 b { font-size: 12.5px; font-weight: 600; }
.rval { margin-left: auto; font-size: 12px; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
.rval i { font-style: normal; color: var(--red); margin-left: 1px; }
.rval em { font-style: normal; font-size: 10.5px; color: var(--mut); margin-left: 3px; }
.rval.bad { color: var(--red); font-weight: 600; }
.r2 { margin-top: 2px; font-size: 10.5px; color: var(--mut); }
.ainote { margin-left: 8px; color: #6a5cb8; }
.rops { display: flex; gap: 12px; margin-top: 4px; font-size: 10.5px; color: var(--sub); }
.rops label { display: inline-flex; align-items: center; gap: 3px; }
.hitem { padding: 9px 14px; border-bottom: 1px solid #f2f6f8; }
.h1 { display: flex; gap: 8px; align-items: baseline; }
.h1 b { font-size: 12.5px; }
.h1 span { font-size: 11px; color: var(--mut); font-family: ui-monospace, Menlo, monospace; }
.h1 em { margin-left: auto; font-style: normal; font-size: 10.5px; color: var(--amber); }
.hitem p { margin: 4px 0 0; font-size: 11.5px; line-height: 1.6; color: var(--sub); }
.empty { padding: 30px 16px; text-align: center; color: var(--mut); font-size: 12px; }

.right { min-height: 560px; }
.rh { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
.rh b { font-size: 13px; }
.rh b i { font-style: normal; color: var(--navy); }
.rh .btn { margin-left: auto; }
.dchips { display: flex; flex-wrap: wrap; gap: 5px; padding: 10px 14px 4px; }
.chip { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 6px 0 4px; border-radius: 11px; background: var(--navy-l); color: var(--navy); font-size: 11px; }
.chip em { font-style: normal; width: 15px; height: 15px; border-radius: 50%; background: #fff; display: grid; place-items: center; font-size: 9.5px; }
.chip button { border: 0; background: none; color: #7f9aa8; cursor: pointer; font-size: 10px; padding: 0; }
.chip button:hover { color: var(--red); }
.chip-empty { font-size: 11.5px; color: var(--mut); }
.diag-add { position: relative; display: flex; gap: 6px; padding: 8px 14px; }
.diag-add input { flex: 1; height: 29px; padding: 0 9px; border: 1px solid var(--line2); border-radius: 6px; font-size: 12px; outline: none; font-family: inherit; }
.diag-add input:focus { border-color: var(--navy); }
.diag-pop { position: absolute; left: 14px; right: 14px; top: 40px; z-index: 20; background: #fff; border: 1px solid var(--line2); border-radius: 8px; box-shadow: 0 20px 40px -24px rgba(6, 20, 28, .7); max-height: 240px; overflow: auto; }
.diag-pop button { display: block; width: 100%; text-align: left; padding: 7px 10px; border: 0; border-bottom: 1px solid #f2f6f8; background: none; cursor: pointer; font-family: inherit; }
.diag-pop button:hover { background: #f2f7f9; }
.diag-pop b { display: block; font-size: 12px; color: var(--ink); }
.diag-pop span { font-size: 10.5px; color: var(--mut); }
.fld { position: relative; margin: 4px 14px 10px; border: 1px solid var(--line); border-radius: 7px; background: #fbfdfe; padding: 8px 9px 6px; }
.fld .fl { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }
.fld .fl span { font-size: 12px; font-weight: 600; }
.fld .fl em { margin-left: auto; font-style: normal; font-size: 10px; color: var(--mut); }
.fld textarea { width: 100%; border: 0; outline: 0; background: none; resize: vertical; font-family: inherit; font-size: 12px; line-height: 1.7; color: var(--ink); }
.fld.inline input { width: 100%; height: 26px; border: 0; outline: 0; background: none; font-family: inherit; font-size: 12px; color: var(--ink); }
.fld .lk { position: absolute; right: 8px; bottom: 6px; border: 0; background: #fff; border: 1px solid var(--line2); border-radius: 5px; padding: 2px 7px; font-size: 10.5px; color: var(--navy); cursor: pointer; font-family: inherit; }
.fld .lk:hover { background: var(--navy-l); }

.actionbar { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 30; display: flex; align-items: center; gap: 8px; padding: 7px 10px 7px 14px; background: #fff; border: 1px solid var(--line2); border-radius: 12px; box-shadow: 0 18px 40px -22px rgba(6, 20, 28, .75); }
.aw { font-size: 11.5px; color: var(--mut); }
.aw b { color: var(--ink); }
.repwrap :deep(.rep) { font-size: 12.5px; line-height: 1.8; color: #22303a; }
.repwrap :deep(h3) { margin: 0 0 6px; font-size: 16px; text-align: center; }
.repwrap :deep(h4) { margin: 12px 0 6px; font-size: 13px; }
.repwrap :deep(table) { width: 100%; border-collapse: collapse; font-size: 12px; }
.repwrap :deep(th), .repwrap :deep(td) { border: 1px solid #dde7ec; padding: 5px 7px; text-align: left; }
.repwrap :deep(.v) { color: var(--red); font-weight: 600; }
.repwrap :deep(.sig) { margin-top: 12px; text-align: right; color: var(--mut); }
.bad { color: var(--red); }
.mut { color: var(--mut); }

@media (min-width: 1281px) {
  /* 宽屏：右侧诊断/结论列吸顶跟随，结果列表再长也能对照 */
  .right { position: sticky; top: 12px; align-self: start; min-height: 0; max-height: calc(100vh - 96px); overflow-y: auto; }
}

@media (max-width: 1280px) {
  .work { grid-template-columns: minmax(0, 1fr); }
  .right { min-height: 0; }
}

/* 复检管理抽屉：内嵌合并后的原型页，抽屉 body 不留内边距 */
:deep(.rex-drawer) .el-drawer__header { margin-bottom: 0; padding: 13px 18px; border-bottom: 1px solid #e5e9f0; font-size: 15px; font-weight: 600; color: #1f2933; }
:deep(.rex-drawer) .el-drawer__body { padding: 0; overflow: hidden; }
.rex-frame { display: block; width: 100%; height: 100%; border: 0; background: #f3f5f7; }
</style>
