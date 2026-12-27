<template>
  <!-- 科室体检1：按定稿原型 1:1 还原的医生工作站（iframe 内嵌原型页，交互与视觉与原型一致） -->
  <div ref="wrap" class="dept-exam-1">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/dept-exam-1.html" title="科室体检1" />

    <!-- 人员档案：与「在检管理1」档案按钮同一版式；由原型页右上【档案】按钮发消息唤起 -->
    <ArchiveDrawer v-model="arcOpen" :row="arcRow" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'
import ArchiveDrawer from '@/components/reg/ArchiveDrawer.vue'

// 原型是 1280 起排的宽屏工作台：可用宽度不足时整体等比缩小，保证一屏看全、结构不走样
const DESIGN_W = 1280
const wrap = ref(null)
const frame = ref(null)
const frameStyle = ref({})
let ro = null

/* ---------- 人员档案：原型页【档案】按钮 → postMessage → 这里弹同一套档案弹窗 ---------- */
const arcOpen = ref(false)
const arcRow = ref({})
function onProtoMessage(e) {
  const d = e.data || {}
  if (d.type !== 'hms-archive-open') return
  const p = d.person || {}
  arcRow.value = {
    no: p.no || '',
    name: p.nm || p.name || '',
    sex: p.sex,
    age: p.age,
    cls: p.cls,
    statusText: p.st,
    unit: p.unit,
    phone: p.tel,
    pkgName: p.pkg
  }
  arcOpen.value = true
}

function fit() {
  const el = wrap.value
  if (!el) return
  const w = el.clientWidth
  const h = el.clientHeight
  if (!w || !h) return
  const k = Math.min(1, w / DESIGN_W)
  if (k >= 0.75) {
    // 够宽：按 1280 基准等比缩放，一屏看全，结构与原型完全同位
    frameStyle.value = {
      width: Math.round(w / k) + 'px',
      height: Math.round(h / k) + 'px',
      transform: `scale(${k})`,
      transformOrigin: 'top left'
    }
  } else {
    // 窗口过窄：不再强行缩放（字会糊），交回原型自身响应式，表格内部横滚
    frameStyle.value = { width: w + 'px', height: h + 'px', transform: 'none' }
  }
}

onMounted(() => {
  fit()
  ro = new ResizeObserver(fit)
  ro.observe(wrap.value)
  window.addEventListener('message', onProtoMessage)
})

// KeepAlive 缓存回来时容器尺寸可能已变，重新贴合
onActivated(fit)

onBeforeUnmount(() => {
  window.removeEventListener('message', onProtoMessage)
  if (ro) ro.disconnect()
  ro = null
})
</script>

<style scoped>
.dept-exam-1 {
  height: 100%;
  overflow: hidden;
  background: #f4f7fb;
}
.proto-frame {
  border: 0;
  display: block;
  background: #f4f7fb;
}
</style>
