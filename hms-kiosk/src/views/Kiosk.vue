<template>
  <div class="kiosk">
    <!-- 顶部：机构、时间、打印模式 -->
    <header class="top">
      <div class="brand"><span class="brand-mark">H</span><div><div class="brand-name">体检自助机</div><div class="brand-sub">多院区体检健康管理平台</div></div></div>
      <div class="top-center">
        <div class="steps">
          <div class="step" :class="{ active: stepIndex >= 1, done: stepIndex > 1 }"><span>1</span> 刷身份证</div>
          <div class="step-line"></div>
          <div class="step" :class="{ active: stepIndex >= 2, done: stepIndex > 2 }"><span>2</span> 确认信息</div>
          <div class="step-line"></div>
          <div class="step" :class="{ active: stepIndex >= 3 }"><span>3</span> 打印单据</div>
        </div>
      </div>
      <div class="top-right">
        <div class="clock">{{ clock }}</div>
        <div class="mode-box">
          <span class="mode-label">打印模式（后台可配置）</span>
          <button class="mode-btn" :class="{ on: cfg.mode === 'local' }" @click="switchMode('local')">前端本地打印</button>
          <button class="mode-btn" :class="{ on: cfg.mode === 'backend' }" @click="switchMode('backend')">后端 PDF 下发</button>
        </div>
      </div>
    </header>

    <!-- 主内容：六状态流转 -->
    <main class="stage">
      <!-- 1 待刷证 -->
      <section v-if="state === 'wait'" class="k-card panel">
        <div class="card-illustration">
          <div class="id-card"><div class="id-chip"></div><div class="id-lines"><i></i><i></i><i></i></div></div>
          <div class="scan-line"></div>
        </div>
        <h1>请将身份证放置在读卡区</h1>
        <p class="lead">刷证后自动读取档案、生成体检号，并打印导检单与条码单</p>
        <button class="k-btn k-btn-primary giant" @click="onReadCard">刷 证 登 记</button>
        <div class="demo-bar">
          <span class="demo-title">演示场景（验收用）</span>
          <button class="demo-btn" :class="{ on: scenario === 'existing' }" @click="scenario = 'existing'">已有档案</button>
          <button class="demo-btn" :class="{ on: scenario === 'new' }" @click="scenario = 'new'">新客户建档</button>
          <button class="demo-btn" :class="{ on: scenario === 'fail' }" @click="scenario = 'fail'">模拟读证失败</button>
          <label class="demo-check"><input type="checkbox" v-model="simulatePrintFail" /> 模拟打印失败</label>
        </div>
      </section>

      <!-- 2 识别中 -->
      <section v-else-if="state === 'reading'" class="k-card panel">
        <div class="spinner big"></div>
        <h1>正在读取身份证信息…</h1>
        <p class="lead">请保持证件放置在读卡区，不要移动</p>
      </section>

      <!-- 3 确认信息 -->
      <section v-else-if="state === 'confirm'" class="k-card panel confirm-panel">
        <div class="ok-badge">身份识别成功</div>
        <h1>请确认您的信息</h1>
        <div class="info-grid">
          <div class="info-item"><span>姓名</span><strong>{{ archive.name }}</strong></div>
          <div class="info-item"><span>性别 / 年龄</span><strong>{{ archive.gender }} / {{ archive.age }} 岁</strong></div>
          <div class="info-item"><span>档案号</span><strong>{{ archive.archiveNo }}</strong></div>
          <div class="info-item"><span>体检号</span><strong class="hl">{{ archive.visitNo }}</strong></div>
          <div class="info-item"><span>身份证号</span><strong>{{ maskId(archive.idCard) }}</strong></div>
          <div class="info-item"><span>体检院区</span><strong>{{ archive.campusName }}</strong></div>
          <div class="info-item wide"><span>体检套餐</span><strong>{{ archive.packageName }}</strong></div>
        </div>
        <div v-if="archive.isNew" class="new-tip">未查询到档案，已自动建档并生成带院区标识的体检号</div>
        <div class="slip-preview">
          <div class="slip-title">将打印：导检单 + 条码单</div>
          <div class="slip-items"><span v-for="i in slip.items" :key="i.dept">{{ i.dept }} · {{ i.itemName }}</span></div>
        </div>
        <div class="btn-row">
          <button class="k-btn k-btn-ghost" @click="reset">重新刷证</button>
          <button class="k-btn k-btn-primary giant" @click="onConfirm">确认并打印</button>
        </div>
      </section>

      <!-- 4 打印中 -->
      <section v-else-if="state === 'printing'" class="k-card panel">
        <div class="spinner big"></div>
        <h1>正在打印导检单与条码单…</h1>
        <p class="lead">当前模式：{{ modeLabel(cfg.mode) }}</p>
      </section>

      <!-- 5 完成 -->
      <section v-else-if="state === 'success'" class="k-card panel">
        <div class="success-mark">✓</div>
        <h1 class="k-success">打印完成，请取走单据</h1>
        <p class="lead">体检号 <strong class="hl">{{ slip.visitNo }}</strong>　请按导检单指引到各科室检查</p>
        <button class="k-btn k-btn-primary giant" @click="reset">下 一 位</button>
        <p class="foot-tip">本机仅承担刷证登记与单据打印，不做医生与管理员业务操作</p>
      </section>

      <!-- 6 失败：屏幕中心弹窗（失败原因 + 重试） -->
      <div v-if="state === 'failed'" class="fail-overlay">
        <div class="k-card fail-modal">
          <div class="fail-mark">!</div>
          <h1 class="k-danger">{{ failTitle }}</h1>
          <p class="fail-reason">{{ failReason }}</p>
          <div class="fail-hint">{{ failHint }}</div>
          <div class="btn-row">
            <button class="k-btn k-btn-ghost" @click="reset">返回首页</button>
            <button class="k-btn k-btn-danger giant" @click="retry">重 试</button>
          </div>
        </div>
      </div>
    </main>

    <footer class="bottom">
      <span>默认前端本地打印：并发压力分散到各台自助机，适合早高峰 400 人并发</span>
      <span>打印失败一律居中弹窗提示并支持原地重试　|　状态：{{ stateLabel }}</span>
    </footer>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import { loadConfig, saveConfig, defaultConfig, modeLabel } from '@/utils/config'
import { createPrinter } from '@/utils/printer'
import { kioskApi } from '@/api'
import { buildSlip } from '@/api/mock'

const state = ref('wait')
const cfg = reactive(defaultConfig())
const scenario = ref('existing')
const simulatePrintFail = ref(false)
const archive = ref({})
const slip = ref({})
const failReason = ref('')
const failTitle = ref('操作失败')
const failHint = ref('')
const failStage = ref('read')
const clock = ref('')
let timer = null

const stepIndex = computed(() => ({ wait: 1, reading: 1, confirm: 2, printing: 3, success: 3, failed: failStage.value === 'print' ? 3 : 1 }[state.value] || 1))
const stateLabel = computed(() => ({ wait: '待刷证', reading: '识别中', confirm: '确认信息', printing: '打印中', success: '完成', failed: '失败' }[state.value]))

function tick() { clock.value = new Date().toLocaleString('zh-CN', { hour12: false }) }
onMounted(async () => {
  tick(); timer = setInterval(tick, 1000)
  Object.assign(cfg, await loadConfig())
})
onUnmounted(() => { if (timer) clearInterval(timer) })

async function switchMode(mode) {
  cfg.mode = mode
  await saveConfig({ ...cfg })
}
function maskId(id) { return id ? `${id.slice(0, 6)}********${id.slice(-4)}` : '-' }
function reset() { state.value = 'wait'; archive.value = {}; slip.value = {}; failReason.value = '' }

async function onReadCard() {
  state.value = 'reading'
  try {
    const { idCard } = await kioskApi.readIdCard(scenario.value)
    let a = await kioskApi.findArchive(idCard)
    if (!a) a = await kioskApi.createArchive(idCard) // 档案不存在 → 新客户自动建档
    archive.value = a
    slip.value = buildSlip(a)
    await new Promise((r) => setTimeout(r, 450))
    state.value = 'confirm'
  } catch (e) {
    // 读证失败：一次性模拟故障自动复位，保证「重试后可成功」
    if (scenario.value === 'fail') scenario.value = 'existing'
    showFail('读证失败', e.message, '请重新放置身份证，保持证件芯片清洁后点击「重试」。', 'read')
  }
}

async function onConfirm() {
  state.value = 'printing'
  try {
    // 刷身份证打印导检单/条码单时，回填当天日期为体检日期（已有日期不覆盖）
    const confirmed = await kioskApi.confirmExamDate({ visitNo: slip.value.visitNo, idCard: slip.value.idCard })
    if (confirmed?.examDate) slip.value.examDate = confirmed.examDate
    const printer = createPrinter(cfg.mode, kioskApi)
    await printer.print(slip.value, { simulateFail: simulatePrintFail.value })
    await kioskApi.logPrint({ visitNo: slip.value.visitNo, mode: cfg.mode, result: 'success' })
    await new Promise((r) => setTimeout(r, 400))
    state.value = 'success'
  } catch (e) {
    await kioskApi.logPrint({ visitNo: slip.value.visitNo, mode: cfg.mode, result: 'fail', reason: e.message })
    // 一次性模拟故障复位，重试即可成功
    if (simulatePrintFail.value) simulatePrintFail.value = false
    showFail('打印失败', e.message, `当前模式：${modeLabel(cfg.mode)}。请检查打印机纸张与连接后点击「重试」，将原地重新打印导检单与条码单。`, 'print')
  }
}

function showFail(title, reason, hint, stage) {
  failTitle.value = title; failReason.value = reason; failHint.value = hint; failStage.value = stage
  state.value = 'failed'
}
function retry() {
  if (failStage.value === 'print') onConfirm()
  else onReadCard()
}
</script>
<style scoped>
.kiosk { height:100vh; display:flex; flex-direction:column; padding:clamp(16px,2vh,32px) clamp(20px,3vw,60px); background:linear-gradient(160deg,#eef5ff 0%,#dceaff 100%); }
.top { display:flex; align-items:center; gap:24px; flex:0 0 auto; }
.brand { display:flex; align-items:center; gap:14px; }
.brand-mark { width:64px; height:64px; border-radius:16px; background:#1668dc; color:#fff; font-size:36px; font-weight:800; display:flex; align-items:center; justify-content:center; }
.brand-name { font-size:clamp(22px,2vw,34px); font-weight:800; letter-spacing:2px; }
.brand-sub { font-size:clamp(12px,1vw,16px); color:var(--k-muted); }
.top-center { flex:1; display:flex; justify-content:center; }
.steps { display:flex; align-items:center; gap:14px; background:#fff; padding:12px 26px; border-radius:999px; box-shadow:0 4px 18px rgba(20,60,130,.08); }
.step { display:flex; align-items:center; gap:8px; font-size:clamp(14px,1.2vw,20px); color:var(--k-muted); white-space:nowrap; }
.step span { width:30px; height:30px; border-radius:50%; background:#e5edf9; display:inline-flex; align-items:center; justify-content:center; font-weight:700; }
.step.active { color:var(--k-primary); font-weight:700; }
.step.active span { background:var(--k-primary); color:#fff; }
.step.done span { background:#16a34a; color:#fff; }
.step-line { width:34px; height:3px; background:#d8e4f5; }
.top-right { text-align:right; }
.clock { font-size:clamp(16px,1.4vw,24px); font-weight:700; margin-bottom:8px; }
.mode-box { display:flex; align-items:center; gap:8px; justify-content:flex-end; }
.mode-label { font-size:13px; color:var(--k-muted); }
.mode-btn { border:2px solid var(--k-border); background:#fff; color:var(--k-muted); border-radius:10px; padding:8px 14px; font-size:14px; font-weight:600; }
.mode-btn.on { border-color:var(--k-primary); background:var(--k-primary); color:#fff; }
.stage { flex:1; display:flex; align-items:center; justify-content:center; position:relative; min-height:0; }
.panel { width:min(1000px,92vw); padding:clamp(28px,4vh,60px) clamp(32px,4vw,72px); text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.panel h1 { font-size:clamp(30px,3.2vw,54px); margin:18px 0 10px; letter-spacing:2px; }
.lead { font-size:clamp(16px,1.5vw,24px); color:var(--k-muted); margin:0 0 28px; line-height:1.7; }
.giant { min-width:clamp(280px,32vw,460px); }
.foot-tip { margin-top:24px; color:var(--k-muted); font-size:clamp(13px,1.1vw,18px); }
.hl { color:var(--k-primary); }
.card-illustration { position:relative; width:260px; height:170px; display:flex; align-items:center; justify-content:center; }
.id-card { width:230px; height:145px; border-radius:16px; border:3px solid #b9d2f5; background:linear-gradient(135deg,#fff,#eaf3ff); box-shadow:0 12px 28px rgba(22,104,220,.18); display:flex; align-items:center; gap:18px; padding:20px; transform:rotate(-4deg); }
.id-chip { width:52px; height:40px; border-radius:8px; background:linear-gradient(135deg,#f5c26b,#e0a239); flex:0 0 auto; }
.id-lines { flex:1; display:flex; flex-direction:column; gap:12px; }
.id-lines i { display:block; height:8px; border-radius:4px; background:#c9dcf5; }
.id-lines i:nth-child(2) { width:70%; }
.id-lines i:nth-child(3) { width:85%; }
.scan-line { position:absolute; left:0; right:0; top:50%; height:4px; background:linear-gradient(90deg,transparent,#1668dc,transparent); animation:scan 1.6s ease-in-out infinite; }
@keyframes scan { 0%,100% { transform:translateY(-52px); opacity:.3 } 50% { transform:translateY(52px); opacity:1 } }
.demo-bar { margin-top:34px; padding-top:22px; border-top:2px dashed var(--k-border); display:flex; align-items:center; gap:12px; flex-wrap:wrap; justify-content:center; }
.demo-title { font-size:14px; color:var(--k-muted); margin-right:6px; }
.demo-btn { border:2px solid var(--k-border); background:#fff; border-radius:10px; padding:8px 16px; font-size:15px; }
.demo-btn.on { border-color:var(--k-primary); background:#eef6ff; color:var(--k-primary); font-weight:700; }
.demo-check { display:flex; align-items:center; gap:8px; font-size:15px; color:var(--k-muted); margin-left:12px; }
.demo-check input { width:20px; height:20px; }
.spinner { border-radius:50%; border:8px solid #d8e8ff; border-top-color:var(--k-primary); animation:spin .9s linear infinite; }
.spinner.big { width:110px; height:110px; margin-bottom:24px; }
@keyframes spin { to { transform:rotate(360deg) } }
.confirm-panel { width:min(1100px,94vw); }
.ok-badge { background:#e6f6ee; color:#16a34a; font-size:clamp(15px,1.3vw,20px); font-weight:700; padding:8px 24px; border-radius:999px; }
.info-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; width:100%; margin:8px 0 18px; }
.info-item { background:#f6faff; border:2px solid #e3edfb; border-radius:14px; padding:16px 20px; text-align:left; display:flex; flex-direction:column; gap:6px; }
.info-item.wide { grid-column:span 3; }
.info-item span { font-size:clamp(13px,1.1vw,17px); color:var(--k-muted); }
.info-item strong { font-size:clamp(18px,1.7vw,28px); }
.new-tip { background:#fff7e6; color:#b45309; border-radius:10px; padding:12px 20px; font-size:clamp(14px,1.2vw,19px); margin-bottom:16px; }
.slip-preview { width:100%; background:#f6faff; border-radius:14px; padding:16px 22px; text-align:left; margin-bottom:24px; }
.slip-title { font-weight:700; font-size:clamp(15px,1.3vw,20px); margin-bottom:10px; }
.slip-items { display:flex; flex-wrap:wrap; gap:10px; }
.slip-items span { background:#fff; border:1px solid #e3edfb; border-radius:8px; padding:6px 12px; font-size:clamp(12px,1vw,16px); }
.btn-row { display:flex; gap:20px; justify-content:center; align-items:center; flex-wrap:wrap; }
.success-mark { width:120px; height:120px; border-radius:50%; background:#e6f6ee; color:#16a34a; font-size:74px; line-height:120px; font-weight:800; }
.fail-overlay { position:fixed; inset:0; background:rgba(11,37,80,.55); display:flex; align-items:center; justify-content:center; z-index:10; }
.fail-modal { width:min(760px,90vw); padding:clamp(32px,5vh,64px); text-align:center; }
.fail-mark { width:90px; height:90px; border-radius:50%; background:#fff1f0; color:var(--k-danger); font-size:56px; line-height:90px; font-weight:800; margin:0 auto 18px; }
.fail-modal h1 { font-size:clamp(28px,3vw,46px); margin:0 0 18px; }
.fail-reason { font-size:clamp(18px,1.7vw,26px); color:var(--k-text); background:#fff1f0; border-radius:12px; padding:18px 22px; line-height:1.7; margin:0 0 14px; }
.fail-hint { font-size:clamp(14px,1.3vw,20px); color:var(--k-muted); line-height:1.8; margin-bottom:28px; }
.bottom { flex:0 0 auto; display:flex; justify-content:space-between; gap:20px; color:var(--k-muted); font-size:clamp(12px,1vw,16px); padding-top:12px; }
@media (max-height:800px) {
  .panel { padding:20px 40px; }
  .card-illustration { height:120px; transform:scale(.8); }
  .info-grid { gap:8px; }
  .info-item { padding:10px 14px; }
  .demo-bar { margin-top:16px; padding-top:12px; }
}
</style>
