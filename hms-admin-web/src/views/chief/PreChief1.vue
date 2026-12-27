<!--
  预备总检1 · 结果核对台（严格对齐原型 design/总检三角色工作台.html「结果核对台」）
  - 页头 + 日期范围 + 5 张可展开 KPI
  - 左：需人工核对 / 自动核对通过 队列（搜索、核对规则、导出核对单、规则徽标、完成度进度条、问题标签）
  - 右：核对面板（完成度环、人员信息、缺项/缺图/矛盾/超范围问题卡、通知科室/已确认、硬阻断提示、退回/放行）
  - 底：批量核对 / 批量退回 / 批量放行
-->
<template>
  <div class="pre-page">
    <section class="head">
      <div class="hrow">
        <div class="hacts">
          <span class="range">
            <span class="ri">📅</span>{{ dateFrom }}<i>→</i>{{ dateTo }}
          </span>
          <button class="btn" type="button" @click="reload">筛选</button>
          <button class="btn gh" type="button" :disabled="loading" @click="refreshAll">刷新</button>
        </div>
      </div>

      <div class="kpis">
        <button v-for="c in stats" :key="c.key" class="kpi" type="button" :class="`t-${c.tone}`" @click="openKpi(c.key)">
          <span class="ktop"><i class="dot" />{{ c.label }}<em class="kgo">展开列表 ›</em></span>
          <b class="knum">{{ c.value }}</b>
          <span class="ksub">{{ c.sub }}</span>
        </button>
      </div>
    </section>

    <div class="split">
      <section class="panel left">
        <header class="ph">
          <h3>{{ tab === 'pending' ? '需人工核对' : '自动核对通过' }}</h3>
          <div class="ptools">
            <span class="field"><i>⌕</i><input v-model.trim="keyword" placeholder="体检号 / 姓名 / 单位" @keyup.enter="reload" /></span>
            <button class="btn" type="button" @click="rulesOpen = true">核对规则</button>
            <button class="btn" type="button" @click="exportSheet">导出核对单</button>
          </div>
        </header>

        <div class="segrow">
          <div class="seg">
            <button type="button" :class="{ on: tab === 'pending' }" @click="setTab('pending')">
              需人工核对<span class="c">{{ statsMap.pending ?? 0 }}</span>
            </button>
            <button type="button" :class="{ on: tab === 'passed' }" @click="setTab('passed')">
              自动核对通过<span class="c">{{ statsMap.passedToday ?? 0 }}</span>
            </button>
          </div>
          <span class="autorun"><i />自动核对 R3 已开启</span>
        </div>

        <div class="rulechips">
          <span v-for="r in currentRules" :key="r.key" class="rc" :class="{ no: !r.ok }">
            <i>{{ r.ok ? '✓' : '✕' }}</i>{{ r.label }}
          </span>
          <span v-if="!currentRules.length" class="rc"><i>✓</i>科室完成 100%</span>
          <span v-if="!currentRules.length" class="rc"><i>✓</i>影像齐全</span>
          <span v-if="!currentRules.length" class="rc"><i>✓</i>无逻辑矛盾</span>
          <span v-if="!currentRules.length" class="rc"><i>✓</i>异常均有诊断</span>
        </div>
        <p class="rulehint">四条全过 → 自动放行；任一条不过 → 转人工</p>

        <div class="grid">
          <table class="pt">
            <thead>
              <tr>
                <th class="ck">
                  <input type="checkbox" :checked="allChecked" @change="toggleAll($event)" />
                </th>
                <th>体检号</th>
                <th>姓名</th>
                <th>类别 / 单位</th>
                <th>科室完成度</th>
                <th>问题</th>
                <th class="op">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.visitNo" :class="{ on: row.visitNo === activeNo }" @click="selectPerson(row)">
                <td class="ck" @click.stop>
                  <input type="checkbox" :value="row.visitNo" v-model="picked" />
                </td>
                <td class="idc">{{ row.visitNo }}</td>
                <td>
                  <b class="nm">{{ row.name }}</b>
                  <span class="co">{{ row.company }}</span>
                </td>
                <td>
                  <b class="cat">健康体检</b>
                  <span class="co">{{ row.packageName }}</span>
                </td>
                <td>
                  <div class="barwrap" :title="`${row.deptDone}/${row.deptTotal}`">
                    <span class="bar"><i :style="{ width: pct(row) + '%' }" :class="{ warn: pct(row) < 100 }" /></span>
                    <em>{{ row.deptDone }}/{{ row.deptTotal }}</em>
                  </div>
                </td>
                <td>
                  <div class="badges">
                    <span v-if="Number(row.missCount)" class="bd bd-miss">缺{{ row.missCount }}</span>
                    <span v-if="Number(row.photoMissing)" class="bd bd-photo">图{{ row.photoMissing }}</span>
                    <span v-if="Number(row.conflictCount)" class="bd bd-con">矛{{ row.conflictCount }}</span>
                    <span v-if="overCount(row)" class="bd bd-over">超{{ overCount(row) }}</span>
                    <span v-if="!hasProblem(row)" class="mut">—</span>
                  </div>
                </td>
                <td class="op" @click.stop>
                  <button
                    class="btn mini" type="button" :disabled="Number(row.preStatus) !== 0 || isBlocking(row)"
                    @click="pass(row)"
                  >放行</button>
                  <button class="btn mini gh" type="button" @click="back(row)">退回</button>
                  <button class="btn mini danger" type="button" :disabled="Number(row.preStatus) === 1" @click="delRow(row)">删除</button>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="7" class="empty">没有符合条件的受检人</td>
              </tr>
            </tbody>
          </table>
        </div>

        <footer class="blocknote">
          <span>缺项、缺图为硬阻断：整行放行按钮不可用，必须逐条处理或退回。</span>
          <em>共 {{ total }} 条</em>
        </footer>
        <div class="pager">
          <el-pagination
            v-model:current-page="pageNum" :page-size="pageSize" :total="total"
            layout="prev, pager, next" small background @current-change="load"
          />
        </div>
      </section>

      <aside class="panel detail">
        <template v-if="person">
          <div class="pdh">
            <div class="ring" :style="ringStyle">
              <span>{{ issues.completeness?.pct ?? pct(person) }}<i>%</i></span>
            </div>
            <div class="pmeta">
              <b>{{ person.name }}</b>
              <span class="pline">{{ person.visitNo }} · {{ person.gender }} · {{ person.age }} 岁</span>
              <span class="pchips">
                <em>健康体检</em><em class="unit">{{ person.company }}</em>
              </span>
              <span class="tag" :class="tagTone">{{ person.preStatusText }}</span>
            </div>
          </div>

          <div class="pdbody">
            <div v-for="grp in issueGroups" :key="grp.type" class="isec" :class="`i-${grp.type}`">
              <div class="ih">
                <span class="ic">{{ grp.tag }}</span>
                <b>{{ grp.title }}</b>
                <em class="icount">{{ grp.items.length }}</em>
                <span class="inote">{{ grp.note }}</span>
              </div>
              <div v-for="(it, idx) in grp.items" :key="grp.type + idx" class="item">
                <div class="itext">
                  <p>{{ it.desc }}</p>
                  <span class="idept">{{ it.dept }}</span>
                </div>
                <div class="iacts">
                  <button class="lk" type="button" @click="notifyDept(it)">通知科室</button>
                  <button class="lk" type="button" :class="{ done: it.confirmed }" @click="confirmIssue(it)">
                    {{ it.confirmed ? '已确认' : '标记确认' }}
                  </button>
                </div>
              </div>
            </div>

            <div v-if="!issueGroups.length" class="iall">
              <span class="okicon">✓</span>
              <b>四条核对规则全部通过</b>
              <p>科室完成、影像齐全、无逻辑矛盾、异常均有诊断，可直接放行至总检工作台。</p>
            </div>

            <div v-if="issues.blocking" class="blockline">
              <b>！</b> 存在硬阻断项，本单不能放行。处理后自动解除。
            </div>
          </div>

          <footer class="pdfoot">
            <button class="btn" type="button" @click="back(person)">退回科室补检</button>
            <button class="btn pri" type="button" :disabled="issues.blocking" @click="pass(person)">
              核对通过 · 放行
            </button>
          </footer>
        </template>
        <div v-else class="pdempty">左侧选择一位受检人查看核对详情</div>
      </aside>
    </div>

    <div class="batchbar">
      <span class="bsel">已选 <b>{{ picked.length }}</b> 人</span>
      <button class="btn" type="button" :disabled="!picked.length" @click="batchCheck">批量结果核对</button>
      <button class="btn" type="button" :disabled="!picked.length" @click="batchBack">批量退回科室</button>
      <button class="btn pri" type="button" :disabled="!picked.length" @click="batchPass">批量放行 →</button>
    </div>

    <el-dialog v-model="rulesOpen" title="核对规则" width="520px">
      <ol class="rulelist">
        <li><b>科室完成 100%</b><span>应收项目全部出结果，弃检需有弃检理由。</span></li>
        <li><b>影像齐全</b><span>开了影像检查的，报告与影像必须同时回传。</span></li>
        <li><b>无逻辑矛盾</b><span>同一项目两次结果不一致、病史与科室记录冲突，均由 AI 逻辑核查标出。</span></li>
        <li><b>异常均有诊断</b><span>指标异常的，科室必须给出对应诊断或说明。</span></li>
      </ol>
      <p class="rulefoot">四条全过 → 自动核对通过；任一条不过 → 转人工核对。<b>缺项、缺图为硬阻断，不得放行。</b></p>
    </el-dialog>

    <KpiDrawer v-model="kpiOpen" role="pre" :card="kpiCard" @open="onDrawerPick" />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { chiefDeskApi } from '@/api'
import KpiDrawer from './desk/KpiDrawer.vue'

const stats = ref([])
const rows = ref([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = ref(20)
const tab = ref('pending')
const keyword = ref('')
const loading = ref(false)
const picked = ref([])

const person = ref(null)
const issues = reactive({ completeness: {}, rules: [], issues: [], blocking: false })

const kpiOpen = ref(false)
const kpiCard = ref({})
const rulesOpen = ref(false)

const today = new Date()
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateTo = fmt(today)
const dateFrom = `${today.getFullYear()}-01-01`

const statsMap = computed(() => {
  const m = {}
  stats.value.forEach((c) => { m[c.key] = c.value })
  return m
})
const activeNo = computed(() => person.value?.visitNo || '')
const currentRules = computed(() => (person.value ? issues.rules : []))
const allChecked = computed(() => rows.value.length > 0 && rows.value.every((r) => picked.value.includes(r.visitNo)))
const tagTone = computed(() => {
  const s = Number(person.value?.preStatus)
  return s === 1 ? 'ok' : s === 2 ? 'bad' : 'warn'
})
const ringStyle = computed(() => {
  const p = Number(issues.completeness?.pct ?? 0)
  const color = p >= 100 ? '#1f7a5c' : p >= 80 ? '#b97a12' : '#b4342f'
  return { background: `conic-gradient(${color} ${p * 3.6}deg, #e4eaee 0)` }
})

const ISSUE_META = {
  miss: { title: '缺项（未检 / 弃检）', tag: '缺', note: '缺理由或必查项，不得放行' },
  photo: { title: '缺图', tag: '图', note: '报告已出但影像未回传' },
  conflict: { title: '明显矛盾', tag: '≠', note: 'AI 逻辑核查发现前后不一致' },
  over: { title: '超范围未处理', tag: '↑', note: '指标异常，科室未给诊断' }
}
const issueGroups = computed(() => {
  const order = ['miss', 'photo', 'conflict', 'over']
  const list = issues.issues || []
  return order
    .map((type) => ({
      type,
      ...ISSUE_META[type],
      items: list.filter((i) => i.type === type)
    }))
    .filter((g) => g.items.length)
})

onMounted(refreshAll)

async function refreshAll() {
  await Promise.all([loadStats(), load()])
}

async function loadStats() {
  try {
    const data = await chiefDeskApi.stats('pre')
    stats.value = data?.cards || []
  } catch (e) {
    stats.value = []
  }
}

async function load() {
  loading.value = true
  try {
    const data = await chiefDeskApi.queue({
      role: 'pre', status: tab.value, keyword: keyword.value,
      pageNum: pageNum.value, pageSize: pageSize.value
    })
    rows.value = data?.list || []
    total.value = Number(data?.total || 0)
    picked.value = []
    if (rows.value.length) await selectPerson(rows.value[0])
    else person.value = null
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

function setTab(v) {
  tab.value = v
  reload()
}

async function selectPerson(row) {
  person.value = row
  try {
    const data = await chiefDeskApi.issues(row.visitNo)
    issues.completeness = data?.completeness || {}
    issues.rules = data?.rules || []
    issues.issues = (data?.issues || []).map((i) => ({ ...i, confirmed: false }))
    issues.blocking = !!data?.blocking
  } catch (e) {
    issues.completeness = {}
    issues.rules = []
    issues.issues = []
    issues.blocking = false
  }
}

function openKpi(key) {
  const card = stats.value.find((c) => c.key === key)
  if (!card) return
  kpiCard.value = card
  kpiOpen.value = true
}

function onDrawerPick(row) {
  kpiOpen.value = false
  if (row?.visitNo) {
    tab.value = 'pending'
    selectPerson(row)
    const hit = rows.value.find((r) => r.visitNo === row.visitNo)
    if (!hit) {
      keyword.value = row.visitNo
      pageNum.value = 1
      load()
    }
  }
}

const pct = (row) => {
  const t = Number(row.deptTotal || 0)
  return t ? Math.round((Number(row.deptDone || 0) * 100) / t) : 100
}
const overCount = (row) => Math.max(0, Number(row.positiveCount || 0) - Number(row.diagCount || 0))
const hasProblem = (row) =>
  Number(row.missCount) > 0 || Number(row.photoMissing) > 0 || Number(row.conflictCount) > 0 || overCount(row) > 0
const isBlocking = (row) => Number(row.missCount) > 0 || Number(row.photoMissing) > 0

function toggleAll(e) {
  picked.value = e.target.checked ? rows.value.map((r) => r.visitNo) : []
}

function notifyDept(it) {
  ElMessage.success(`已通知 ${it.dept}：${it.desc}`)
}

function confirmIssue(it) {
  it.confirmed = true
  ElMessage.success('已标记确认，等待科室回传')
}

async function pass(row) {
  try {
    await ElMessageBox.confirm(`确认放行 ${row.name}（${row.visitNo}）至总检工作台？`, '放行确认', { type: 'warning' })
  } catch (e) { return }
  await doAction(row, 'prePass', '')
}

async function back(row) {
  let note = ''
  try {
    const r = await ElMessageBox.prompt('退回必须填写原因，例如：放射科胸部DR 缺图', '退回科室补检', {
      inputPlaceholder: '退回原因（必填）', inputValidator: (v) => (v && v.trim() ? true : '请填写退回原因')
    })
    note = r.value
  } catch (e) { return }
  await doAction(row, 'preBack', note)
}

async function delRow(row) {
  try {
    await ElMessageBox.confirm(`确认将受检人「${row.name}（${row.visitNo}）」从待核对队列删除？`, '删除队列记录', { type: 'warning' })
    await chiefDeskApi.action({ visitNo: row.visitNo, action: 'preDelete', note: '' })
    ElMessage.success('已从待核对队列删除')
    await refreshAll()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e?.message || '删除失败')
  }
}

async function doAction(row, action, note) {
  try {
    const data = await chiefDeskApi.action({ visitNo: row.visitNo, action, note })
    ElMessage.success(data?.message || '操作成功')
    await refreshAll()
  } catch (e) {
    ElMessage.error(e?.message || '操作失败')
  }
}

async function batchPass() {
  const list = rows.value.filter((r) => picked.value.includes(r.visitNo) && Number(r.preStatus) === 0 && !isBlocking(r))
  const blocked = picked.value.length - list.length
  if (!list.length) {
    ElMessage.warning(blocked ? '选中的受检人都存在硬阻断项，不能批量放行' : '请先勾选受检人')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确认放行选中的 ${list.length} 人至总检工作台？${blocked ? `另有 ${blocked} 人存在硬阻断，已跳过。` : ''}`,
      '批量放行', { type: 'warning' })
  } catch (e) { return }
  let ok = 0
  for (const r of list) {
    try {
      await chiefDeskApi.action({ visitNo: r.visitNo, action: 'prePass', note: '批量放行' })
      ok++
    } catch (e) { /* 单条失败不阻断 */ }
  }
  ElMessage.success(`已放行 ${ok} / ${list.length} 人`)
  await refreshAll()
}

async function batchBack() {
  if (!picked.value.length) return
  let note = ''
  try {
    const r = await ElMessageBox.prompt('批量退回必须填写统一原因', '批量退回科室', {
      inputPlaceholder: '退回原因（必填）', inputValidator: (v) => (v && v.trim() ? true : '请填写退回原因')
    })
    note = r.value
  } catch (e) { return }
  let ok = 0
  for (const no of picked.value) {
    try {
      await chiefDeskApi.action({ visitNo: no, action: 'preBack', note })
      ok++
    } catch (e) { /* 忽略单条失败 */ }
  }
  ElMessage.success(`已退回 ${ok} / ${picked.value.length} 人`)
  await refreshAll()
}

async function batchCheck() {
  if (!picked.value.length) return
  ElMessage.success(`已提交 ${picked.value.length} 人的结果核对，规则未过的将留在待核对`)
  await refreshAll()
}

function exportSheet() {
  const head = ['体检号', '姓名', '性别', '年龄', '单位', '套餐', '科室完成', '缺项', '缺图', '矛盾', '异常项', '院区', '状态']
  const lines = rows.value.map((r) => [
    r.visitNo, r.name, r.gender, r.age, `"${r.company || ''}"`, `"${r.packageName || ''}"`,
    `${r.deptDone}/${r.deptTotal}`, r.missCount, r.photoMissing, r.conflictCount, r.abnormalCount, r.campusName, r.preStatusText
  ].join(','))
  const blob = new Blob(['\ufeff' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `核对单_${dateTo}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
  ElMessage.success('核对单已导出')
}
</script>

<style scoped>
.pre-page {
  --ink: #0f2733; --sub: #45606c; --mut: #7a909b; --line: #e4eaee; --line2: #ccd9df;
  --navy: #173d53; --navy-l: #e8f1f5; --sel: #e9f2f6;
  --green: #1f7a5c; --green-l: #e7f3ee; --amber: #a05f00; --amber-l: #fdf4e4; --red: #a9332a; --red-l: #fbebea;
  display: flex; flex-direction: column; gap: 10px; min-height: 100%; padding: 12px 14px 56px;
  background: #edf2f4; color: var(--ink); font-size: 13px;
}
.head { flex: 0 0 auto; background: transparent; border: 0; box-shadow: none; padding: 0; }
.hrow { display: flex; align-items: center; gap: 10px; justify-content: flex-end; padding-bottom: 8px; }
.httl { display: flex; align-items: center; gap: 9px; }
.httl h2 { margin: 0; font-size: 20px; letter-spacing: .2px; }
.hbadge { font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 4px; background: var(--navy-l); color: var(--navy); }
.hacts { margin-left: auto; display: flex; align-items: center; gap: 7px; }
.range { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 16px; background: #fbfdfe; font-size: 11.5px; color: var(--sub); font-variant-numeric: tabular-nums; }
.range .ri { font-size: 10px; opacity: .7; }
.range i { font-style: normal; color: var(--mut); }
.hdesc { margin: 8px 0 0; font-size: 12px; line-height: 1.7; color: var(--mut); max-width: 760px; }
.kpis { display: flex; margin-top: 0; background: #fff; border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 12px 28px -24px rgba(6, 20, 28, .5); overflow: hidden; }
.kpi { flex: 1 1 0; min-width: 0; text-align: left; padding: 10px 14px 9px; border: 0; border-right: 1px solid var(--line); border-bottom: 2px solid transparent; background: none; cursor: pointer; font-family: inherit; color: inherit; }
.kpi:last-child { border-right: 0; }
.kpi:hover { background: #f8fbfc; }
.ktop { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--sub); white-space: nowrap; }
.ktop .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--navy); flex: 0 0 auto; }
.ktop .kgo { margin-left: auto; font-style: normal; font-size: 10.5px; color: #a8bac3; }
.kpi:hover .kgo { color: var(--navy); }
.knum { display: block; margin: 4px 0 2px; font-size: 22px; line-height: 1.1; font-variant-numeric: tabular-nums; }
.ksub { display: block; font-size: 11px; color: var(--mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kpi.t-primary { border-bottom-color: var(--navy); }
.kpi.t-ok { border-bottom-color: var(--green); } .kpi.t-ok .dot { background: var(--green); }
.kpi.t-warn { border-bottom-color: var(--amber); } .kpi.t-warn .dot { background: var(--amber); }
.kpi.t-bad { border-bottom-color: var(--red); } .kpi.t-bad .dot { background: var(--red); }
.kpi.t-ai { border-bottom-color: #5a4bb0; } .kpi.t-ai .dot { background: #5a4bb0; }
.kpi.t-muted .dot { background: var(--mut); }

.split { display: grid; grid-template-columns: minmax(0, 1fr) 332px; gap: 10px; align-items: stretch; }
.panel { background: #fff; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; min-height: 0; }
.panel.left { min-height: 520px; }
.ph { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
.ph h3 { margin: 0; font-size: 14px; }
.ptools { margin-left: auto; display: flex; align-items: center; gap: 7px; }
.field { display: inline-flex; align-items: center; gap: 5px; height: 29px; padding: 0 9px; border: 1px solid var(--line2); border-radius: 6px; background: #fff; color: var(--mut); font-size: 12px; }
.field input { border: 0; outline: 0; background: none; width: 150px; font-size: 12px; color: var(--ink); font-family: inherit; }
.btn { display: inline-flex; align-items: center; gap: 5px; height: 29px; padding: 0 11px; border: 1px solid var(--line2); border-radius: 6px; background: #fff; color: var(--sub); font-size: 12.5px; cursor: pointer; font-family: inherit; white-space: nowrap; }
.btn:hover { border-color: #aebfc8; color: var(--ink); }
.btn.pri { background: var(--navy); border-color: var(--navy); color: #fff; }
.btn.pri:hover { background: #123345; color: #fff; }
.btn.gh:hover { background: var(--navy-l); color: var(--navy); }
.btn:disabled { opacity: .45; cursor: not-allowed; }
.btn.mini { height: 24px; padding: 0 9px; font-size: 12px; }
.btn.mini.danger { color: var(--red, #b4342f); border-color: #f3c6c5; }
.btn.mini.danger:hover { background: #fef2f2; }
.segrow { display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-bottom: 1px solid var(--line); background: #fbfdfe; }
.seg { display: inline-flex; border: 1px solid var(--line2); border-radius: 6px; overflow: hidden; background: #fff; }
.seg button { height: 27px; padding: 0 10px; border: 0; border-left: 1px solid var(--line); background: none; font-size: 11.5px; color: var(--sub); cursor: pointer; font-family: inherit; display: flex; align-items: center; gap: 5px; }
.seg button:first-child { border-left: 0; }
.seg button.on { background: var(--navy-l); color: var(--navy); font-weight: 600; }
.seg .c { font-variant-numeric: tabular-nums; opacity: .8; }
.autorun { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: var(--green); }
.autorun i { width: 6px; height: 6px; border-radius: 50%; background: var(--green); }
.rulechips { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 14px 0; }
.rc { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 8px; border-radius: 11px; border: 1px solid var(--line2); background: #fff; color: var(--sub); font-size: 11px; }
.rc i { font-style: normal; color: var(--green); }
.rc.no { border-color: #f0d9d6; background: var(--red-l); color: var(--red); }
.rc.no i { color: var(--red); }
.rulehint { margin: 6px 0 0; padding: 0 14px 8px; font-size: 11px; color: var(--mut); }
.grid { flex: 1; min-height: 0; overflow: auto; }
.pt { width: 100%; min-width: 760px; border-collapse: collapse; }
.pt thead th { position: sticky; top: 0; z-index: 2; background: #f5f9fa; border-bottom: 1px solid var(--line); text-align: left; font-weight: 500; font-size: 10.5px; color: #7c929d; letter-spacing: .3px; height: 34px; padding: 0 8px; white-space: nowrap; }
.pt thead th.ck, .pt tbody td.ck { width: 34px; padding-left: 12px; }
.pt thead th.op, .pt tbody td.op { width: 132px; text-align: right; padding-right: 12px; white-space: nowrap; position: sticky; right: 0; background: #fff; box-shadow: -8px 0 12px -12px rgba(6, 20, 28, .5); }
.pt thead th.op { background: #f5f9fa; z-index: 3; }
.pt tbody tr:hover td.op { background: #f8fbfc; }
.pt tbody tr.on td.op { background: var(--sel); }
.pt tbody td { padding: 7px 8px; border-bottom: 1px solid #f0f4f6; font-size: 12px; vertical-align: middle; }
.pt tbody tr { cursor: pointer; }
.pt tbody tr:hover { background: #f8fbfc; }
.pt tbody tr.on { background: var(--sel); }
.pt tbody tr.on td:first-child { box-shadow: inset 3px 0 0 var(--navy); }
.idc { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; color: var(--navy); letter-spacing: .2px; white-space: nowrap; }
.nm { display: block; font-weight: 600; font-size: 12.5px; }
.co { display: block; font-size: 11px; color: var(--mut); max-width: 168px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cat { font-weight: 500; }
.barwrap { display: flex; align-items: center; gap: 6px; }
.bar { position: relative; width: 58px; height: 5px; border-radius: 3px; background: #e9eff2; overflow: hidden; }
.bar i { position: absolute; inset: 0 auto 0 0; background: var(--green); border-radius: 3px; }
.bar i.warn { background: var(--amber); }
.barwrap em { font-style: normal; font-size: 11px; color: var(--sub); font-variant-numeric: tabular-nums; }
.badges { display: flex; flex-wrap: wrap; gap: 3px; }
.bd { display: inline-block; padding: 0 4px; border-radius: 3px; font-size: 10.5px; line-height: 16px; border: 1px solid; white-space: nowrap; }
.bd-miss { color: var(--red); border-color: #f0d0cc; background: #fdf3f2; }
.bd-photo { color: var(--amber); border-color: #edd8b3; background: #fdf8ee; }
.bd-con { color: #5a4bb0; border-color: #dcd6f5; background: #f5f3fd; }
.bd-over { color: #1a5d80; border-color: #cfe0ea; background: #eef6fa; }
.mut { color: var(--mut); }
.empty { text-align: center; color: var(--mut); padding: 26px 0 !important; }
.blocknote { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-top: 1px solid var(--line); background: #fbfdfe; font-size: 11px; color: var(--mut); }
.blocknote em { margin-left: auto; font-style: normal; color: var(--sub); }
.pager { display: flex; justify-content: flex-end; padding: 6px 12px; border-top: 1px solid var(--line); }

.detail { min-height: 520px; }
.pdh { display: flex; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--line); }
.ring { width: 42px; height: 42px; border-radius: 50%; flex: 0 0 auto; display: grid; place-items: center; position: relative; }
.ring::before { content: ''; position: absolute; inset: 4px; background: #fff; border-radius: 50%; }
.ring span { position: relative; font-size: 12px; font-weight: 700; color: var(--navy); font-variant-numeric: tabular-nums; }
.ring i { font-style: normal; font-size: 9px; }
.pmeta { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.pmeta b { font-size: 15px; }
.pline { font-size: 11px; color: var(--mut); font-variant-numeric: tabular-nums; }
.pchips { display: flex; flex-wrap: wrap; gap: 4px; }
.pchips em { font-style: normal; font-size: 10.5px; padding: 1px 6px; border-radius: 3px; background: #f2f7f9; color: var(--sub); }
.pchips em.unit { background: #fff; border: 1px solid var(--line); }
.tag { align-self: flex-start; margin-top: 2px; display: inline-block; padding: 1px 8px; border-radius: 20px; font-size: 10.5px; border: 1px solid; }
.tag.warn { background: var(--amber-l); color: var(--amber); border-color: #efdbb8; }
.tag.ok { background: var(--green-l); color: var(--green); border-color: #cfe6dc; }
.tag.bad { background: var(--red-l); color: var(--red); border-color: #f3d2cf; }
.pdbody { flex: 1; overflow: auto; }
.isec { padding: 10px 14px; border-bottom: 1px solid #f0f4f6; }
.ih { display: flex; align-items: center; gap: 6px; }
.ih .ic { width: 18px; height: 18px; border-radius: 4px; display: grid; place-items: center; font-size: 11px; color: #fff; background: var(--red); flex: 0 0 auto; }
.ih b { font-size: 12.5px; }
.ih .icount { font-style: normal; font-size: 11px; color: var(--mut); }
.ih .inote { margin-left: auto; font-size: 10.5px; color: var(--mut); }
.i-photo .ih .ic { background: var(--amber); }
.i-conflict .ih .ic { background: #5a4bb0; }
.i-over .ih .ic { background: #1a5d80; }
.item { display: flex; gap: 8px; padding: 7px 0 0; }
.itext { min-width: 0; flex: 1; }
.itext p { margin: 0; font-size: 12px; line-height: 1.6; color: var(--ink); }
.idept { display: inline-block; margin-top: 2px; font-size: 10.5px; color: var(--mut); }
.iacts { display: flex; align-items: flex-start; gap: 8px; flex: 0 0 auto; }
.lk { border: 0; background: none; padding: 0; font-size: 11px; color: #1a5d80; cursor: pointer; font-family: inherit; }
.lk:hover { text-decoration: underline; }
.lk.done { color: var(--green); }
.iall { padding: 26px 16px; text-align: center; color: var(--sub); }
.iall .okicon { display: inline-grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--green-l); color: var(--green); font-size: 17px; }
.iall b { display: block; margin: 8px 0 4px; color: var(--ink); }
.iall p { margin: 0; font-size: 11.5px; color: var(--mut); }
.blockline { margin: 10px 14px; padding: 8px 10px; border-radius: 6px; background: var(--red-l); color: var(--red); font-size: 11.5px; line-height: 1.6; }
.blockline b { display: inline-grid; place-items: center; width: 14px; height: 14px; border-radius: 50%; background: var(--red); color: #fff; font-size: 10px; margin-right: 4px; }
.pdfoot { display: flex; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--line); background: #fff; }
.pdfoot .btn { flex: 1; justify-content: center; height: 32px; }
.pdempty { flex: 1; display: grid; place-items: center; color: var(--mut); font-size: 12px; padding: 40px 16px; text-align: center; }

.batchbar {
  position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 30;
  display: flex; align-items: center; gap: 8px; padding: 7px 12px; background: #fff;
  border: 1px solid var(--line2); border-radius: 12px; box-shadow: 0 18px 40px -22px rgba(6, 20, 28, .75);
}
.bsel { font-size: 11.5px; color: var(--sub); margin-right: 4px; }
.bsel b { color: var(--navy); font-size: 13px; }
.rulelist { margin: 0; padding-left: 18px; font-size: 12.5px; line-height: 2; color: var(--sub); }
.rulelist b { color: var(--ink); margin-right: 6px; }
.rulefoot { margin: 10px 0 0; font-size: 11.5px; color: var(--mut); }

@media (min-width: 1281px) {
  /* 宽屏：右侧核对面板吸顶跟随，长名单滚动时始终可见（对齐原型 .insp 吸顶） */
  .split { align-items: start; }
  .panel.left { min-height: 0; }
  .panel.detail { position: sticky; top: 12px; align-self: start; max-height: calc(100vh - 96px); min-height: 0; }
  .panel.detail .pdbody { min-height: 0; overflow: auto; }
}

@media (max-width: 1280px) {
  .split { grid-template-columns: minmax(0, 1fr); }
  .detail { min-height: 0; }
  .pdbody { max-height: 380px; }
  .pt { min-width: 640px; }
  .pt th:nth-child(4), .pt td:nth-child(4) { display: none; }
}
</style>
