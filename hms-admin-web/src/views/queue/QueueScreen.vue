<template>
  <div class="qscreen">
    <!-- 顶部细条：正常播放时隐形，鼠标移上去才出现，电视端不占版面 -->
    <div class="qb" :class="{ show: barShow }">
      <span class="qb-title">叫号大屏</span>
      <el-date-picker v-model="date" type="date" value-format="YYYY-MM-DD" size="small" style="width:136px"
        :clearable="false" @change="onFilter" />
      <el-select v-model="deptCode" size="small" placeholder="全部科室" filterable style="width:170px" @change="onFilter">
        <el-option label="全部科室" value="" />
        <el-option v-for="d in depts" :key="d.deptCode" :label="d.deptName" :value="d.deptCode" />
      </el-select>
      <el-switch v-model="voice" size="small" active-text="语音" />
      <el-button size="small" :icon="Refresh" @click="reload">刷新</el-button>
      <el-button size="small" :icon="FullScreen" @click="toggleFullscreen">全屏</el-button>
      <el-button size="small" :icon="Back" @click="goBack">返回系统</el-button>
      <span class="qb-tip">鼠标移开 3 秒后自动隐藏</span>
    </div>

    <div class="qbody" ref="host">
      <ScreenBoard :key="boardKey" :date="date" :dept-code="deptCode" :voice="voice" full />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Refresh, FullScreen, Back } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ScreenBoard from '@/components/queue/ScreenBoard.vue'
import { queueApi } from '@/api'

const route = useRoute()
const router = useRouter()

function today() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
}

const date = ref(route.query.date || today())
const deptCode = ref(route.query.dept || '')
const voice = ref(route.query.voice === '1')
const depts = ref([])
const host = ref(null)
const barShow = ref(true)
let barTimer = null
let tickTimer = null

function pokeBar() {
  barShow.value = true
  clearTimeout(barTimer)
  barTimer = setTimeout(() => { barShow.value = false }, 3000)
}

const boardKey = ref(0)
function reload() {
  boardKey.value++
  ElMessage.success('已刷新')
}

function onFilter() {
  const q = { date: date.value }
  if (deptCode.value) q.dept = deptCode.value
  if (voice.value) q.voice = '1'
  router.replace({ path: '/queue-screen', query: q })
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {
      ElMessage.warning('当前浏览器不允许自动全屏，可按 F11')
    })
  } else {
    document.exitFullscreen && document.exitFullscreen()
  }
}

function goBack() {
  router.push('/queue')
}

async function loadDepts() {
  try {
    const b = await queueApi.board({ date: date.value })
    depts.value = b?.rows || []
  } catch (e) { /* 顶部科室下拉失败不影响大屏本体 */ }
}

onMounted(() => {
  loadDepts()
  pokeBar()
  window.addEventListener('mousemove', pokeBar)
  tickTimer = setInterval(() => { if (date.value !== today()) date.value = today() }, 60000)
})

onUnmounted(() => {
  window.removeEventListener('mousemove', pokeBar)
  clearTimeout(barTimer)
  clearInterval(tickTimer)
})
</script>

<style scoped>
.qscreen {
  position: fixed; inset: 0; display: flex; flex-direction: column;
  background: #08191a; color: #e6fffb; overflow: hidden;
}
.qb {
  display: flex; align-items: center; gap: 8px; padding: 6px 12px;
  background: rgba(8, 25, 26, .92); border-bottom: 1px solid rgba(94, 234, 212, .16);
  transition: transform .25s ease, opacity .25s ease; opacity: 0; transform: translateY(-100%);
  position: absolute; top: 0; left: 0; right: 0; z-index: 9; pointer-events: none;
}
.qb.show { opacity: 1; transform: translateY(0); pointer-events: auto; }
.qb-title { font-size: 12.5px; color: #5eead4; font-weight: 600; margin-right: 4px; }
.qb-tip { font-size: 11px; color: #4b6b68; margin-left: auto; }
.qbody { flex: 1; min-height: 0; }
.qb :deep(.el-input__wrapper),
.qb :deep(.el-select__wrapper) { background: rgba(255, 255, 255, .06); box-shadow: none; }
.qb :deep(.el-input__inner),
.qb :deep(.el-select__selected-item) { color: #d1fae5; }
</style>
