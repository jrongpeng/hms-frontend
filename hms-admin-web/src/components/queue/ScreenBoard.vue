<template>
  <div class="sb" :class="{ 'sb-full': full }">
    <!-- 当前叫号大字 -->
    <div class="sb-hero">
      <div class="hero-left">
        <div class="hl">当前叫号</div>
        <div class="hero-no">{{ current.ticketNo || '--' }}</div>
        <div class="hero-name">{{ current.personName || '暂无叫号' }}</div>
        <div class="hero-room" v-if="current.roomName">{{ current.roomName }}</div>
      </div>
      <div class="hero-right">
        <div class="hr-row"><span>候检</span><b>{{ data.waitingTotal || 0 }}</b><i>人</i></div>
        <div class="hr-row"><span>检查中</span><b>{{ data.stats?.testing || 0 }}</b><i>人</i></div>
        <div class="hr-row"><span>已完成</span><b>{{ data.stats?.finished || 0 }}</b><i>人</i></div>
        <div class="hr-row"><span>平均候检</span><b>{{ data.stats?.avgWaitMin || 0 }}</b><i>分</i></div>
        <div class="hr-clock">{{ clock }}</div>
        <div class="hr-link" :class="{ bad: linkState !== 'sse' }">{{ linkText }}</div>
      </div>
    </div>

    <div class="sb-body">
      <!-- 等待队列 -->
      <div class="sb-panel wait">
        <div class="p-hd">
          <span>候检队列</span>
          <em>{{ data.waitingTotal || 0 }} 人在等</em>
        </div>
        <div class="wait-list">
          <div v-for="w in data.waiting" :key="w.id" class="w-item" :class="{ pri: Number(w.priority) === 1 }">
            <span class="w-no">{{ w.ticketNo }}</span>
            <span class="w-name">{{ w.personName }}</span>
            <span class="w-tag" v-if="Number(w.priority) === 1">优先</span>
            <span class="w-dept" v-if="!deptCode">{{ w.deptName }}</span>
            <span class="w-min">{{ w.waitMinutes }}′</span>
          </div>
          <div v-if="!data.waiting || !data.waiting.length" class="w-empty">暂无候检人员</div>
        </div>
      </div>

      <!-- 窗口卡片 -->
      <div class="sb-panel rooms">
        <div class="p-hd">
          <span>检查室</span>
          <em>{{ (data.rooms || []).length }} 个窗口</em>
        </div>
        <div class="room-grid">
          <div v-for="r in data.rooms" :key="r.deptCode + '-' + r.roomNo" class="r-card"
            :class="{ busy: r.current && r.current.status === 3, calling: r.current && r.current.status === 2 }">
            <div class="r-top">
              <span class="r-no">{{ r.roomNo }}</span>
              <span class="r-dept">{{ r.deptName }}</span>
            </div>
            <div class="r-name">{{ r.current ? r.current.personName : '空闲' }}</div>
            <div class="r-ticket">{{ r.current ? ('票号 ' + r.current.ticketNo) : '等待叫号' }}</div>
          </div>
          <div v-if="!(data.rooms || []).length" class="w-empty">该科室还没有配置检查室</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { queueApi } from '@/api'

const props = defineProps({
  date: { type: String, default: '' },
  deptCode: { type: String, default: '' },
  voice: { type: Boolean, default: false },
  full: { type: Boolean, default: false }
})

const data = ref({ calling: [], waiting: [], rooms: [], stats: {}, waitingTotal: 0, lastCall: null })
const clock = ref('')
const linkState = ref('idle')
const linkText = computed(() => (linkState.value === 'sse' ? '实时推送中' : linkState.value === 'poll' ? '轮询刷新（推送不可用）' : '连接中…'))

const current = computed(() => {
  const c = data.value.calling && data.value.calling.length ? data.value.calling[0] : null
  if (c) return c
  return data.value.lastCall || {}
})

let es = null
let pollTimer = null
let clockTimer = null
let lastSpoken = ''

function tickClock() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  clock.value = p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds())
}

function applyScreen(payload) {
  if (!payload) return
  data.value = payload
  speakIfNeeded(payload)
}

/** 语音播报：只在「最新叫号票号」变化时播一次，避免 3 秒一帧重复喊 */
function speakIfNeeded(payload) {
  if (!props.voice) return
  const lc = payload.lastCall
  if (!lc || !lc.ticketNo) return
  const key = lc.ticketNo + '|' + (lc.calledAt || '')
  if (key === lastSpoken) return
  lastSpoken = key
  try {
    const u = new SpeechSynthesisUtterance(lc.voice || ('请 ' + lc.personName + ' 到 ' + (lc.roomName || '检查室')))
    u.lang = 'zh-CN'
    u.rate = 0.95
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
  } catch (e) { /* 浏览器不支持语音时静默 */ }
}

async function fetchOnce() {
  try {
    const d = await queueApi.screen({ date: props.date, deptCode: props.deptCode || undefined })
    applyScreen(d)
  } catch (e) {
    linkState.value = 'poll'
  }
}

function startPoll() {
  stopStream()
  if (pollTimer) return
  linkState.value = 'poll'
  fetchOnce()
  pollTimer = setInterval(fetchOnce, 3000)
}

function stopPoll() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
}

function stopStream() {
  if (es) { es.close(); es = null }
}

function startStream() {
  stopPoll()
  stopStream()
  try {
    const url = queueApi.streamUrl({ date: props.date, deptCode: props.deptCode || '' })
    es = new EventSource(url)
    es.addEventListener('screen', (ev) => {
      linkState.value = 'sse'
      try { applyScreen(JSON.parse(ev.data)) } catch (e) { /* 忽略坏帧 */ }
    })
    es.onerror = () => {
      // 推送断了就退化轮询，不让大屏停摆
      linkState.value = 'poll'
      try { es.close() } catch (e) { }
      es = null
      startPoll()
    }
  } catch (e) {
    startPoll()
  }
}

function restart() {
  stopPoll()
  stopStream()
  if (window.EventSource) startStream()
  else startPoll()
}

onMounted(() => {
  tickClock()
  clockTimer = setInterval(tickClock, 1000)
  restart()
})

onUnmounted(() => {
  stopPoll()
  stopStream()
  if (clockTimer) clearInterval(clockTimer)
  try { window.speechSynthesis.cancel() } catch (e) { }
})

watch(() => [props.date, props.deptCode], () => restart())
</script>

<style scoped>
.sb {
  display: flex; flex-direction: column; gap: 12px; height: 100%;
  background: linear-gradient(160deg, #08191a 0%, #0d2a28 55%, #0b2124 100%);
  border-radius: 12px; padding: 14px; color: #e6f4f1; overflow: hidden;
}
.sb-full { border-radius: 0; padding: 18px 22px; }

.sb-hero {
  display: flex; justify-content: space-between; align-items: stretch; gap: 16px;
  background: rgba(45, 212, 191, .08); border: 1px solid rgba(45, 212, 191, .25);
  border-radius: 12px; padding: 14px 18px;
}
.hero-left { display: flex; flex-direction: column; justify-content: center; gap: 2px; min-width: 0; }
.hl { font-size: 12px; letter-spacing: 3px; color: #5eead4; }
.hero-no { font-size: 62px; font-weight: 800; line-height: 1.05; color: #fff; letter-spacing: 2px; }
.sb-full .hero-no { font-size: 88px; }
.hero-name { font-size: 26px; font-weight: 700; color: #a7f3d0; }
.sb-full .hero-name { font-size: 34px; }
.hero-room { font-size: 15px; color: #7fa9a3; margin-top: 2px; }

.hero-right { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.hr-row { display: flex; align-items: baseline; gap: 6px; font-size: 13px; color: #8fb6b0; }
.hr-row b { font-size: 20px; color: #fff; font-weight: 700; }
.hr-row i { font-style: normal; font-size: 12px; color: #6f9a94; }
.hr-clock { font-size: 15px; color: #5eead4; letter-spacing: 1px; margin-top: 2px; }
.hr-link { font-size: 11px; color: #4b7a74; }
.hr-link.bad { color: #f0b775; }

.sb-body { display: grid; grid-template-columns: 1fr 1.15fr; gap: 12px; flex: 1; min-height: 0; }
.sb-panel {
  display: flex; flex-direction: column; min-height: 0;
  background: rgba(255, 255, 255, .03); border: 1px solid rgba(45, 212, 191, .14); border-radius: 12px;
  overflow: hidden;
}
.p-hd {
  display: flex; justify-content: space-between; align-items: center;
  padding: 9px 14px; border-bottom: 1px solid rgba(45, 212, 191, .12);
  font-size: 13px; color: #5eead4;
}
.p-hd em { font-style: normal; font-size: 12px; color: #6f9a94; }

.wait-list { flex: 1; overflow: auto; padding: 6px 8px; }
.w-item {
  display: flex; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 8px;
  font-size: 14px; color: #d7ece7;
}
.w-item:nth-child(odd) { background: rgba(255, 255, 255, .025); }
.w-item.pri { background: rgba(240, 183, 117, .12); }
.w-no { font-family: ui-monospace, Consolas, monospace; font-weight: 700; color: #5eead4; min-width: 58px; }
.w-item.pri .w-no { color: #f0b775; }
.w-name { font-weight: 600; color: #fff; }
.w-tag { font-size: 11px; padding: 1px 5px; border-radius: 4px; background: #b45309; color: #fff; }
.w-dept { font-size: 12px; color: #6f9a94; }
.w-min { margin-left: auto; font-size: 12px; color: #7fa9a3; }
.w-empty { padding: 26px; text-align: center; color: #496e69; font-size: 13px; }

.room-grid {
  flex: 1; overflow: auto; padding: 8px;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; align-content: start;
}
.r-card {
  border: 1px solid rgba(45, 212, 191, .16); border-radius: 10px; padding: 8px 10px;
  background: rgba(255, 255, 255, .025); min-height: 84px;
}
.r-card.calling { border-color: rgba(45, 212, 191, .5); background: rgba(45, 212, 191, .1); }
.r-card.busy { border-color: rgba(94, 234, 212, .7); background: rgba(45, 212, 191, .16); }
.r-top { display: flex; justify-content: space-between; align-items: center; }
.r-no { font-size: 20px; font-weight: 800; color: #5eead4; line-height: 1; }
.r-dept { font-size: 11px; color: #6f9a94; }
.r-name { font-size: 15px; font-weight: 700; color: #fff; margin-top: 6px; }
.r-ticket { font-size: 11px; color: #7fa9a3; }
</style>
