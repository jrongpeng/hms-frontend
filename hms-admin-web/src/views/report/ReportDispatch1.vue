<template>
  <!-- 发放报告1：v11 检索折叠原型（iframe 内嵌原型页，交互与视觉与原型一致） -->
  <div ref="wrap" class="report-dispatch-1">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/report1.html" title="发放报告1" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'

// 原型按 1280 起排：可用宽度不足时整体等比缩小，保证一屏看全、结构不走样
const DESIGN_W = 1280
const wrap = ref(null)
const frame = ref(null)
const frameStyle = ref({})
let ro = null

function fit() {
  const el = wrap.value
  if (!el) return
  const w = el.clientWidth
  const h = el.clientHeight
  if (!w || !h) return
  const k = Math.min(1, w / DESIGN_W)
  if (k >= 0.75) {
    frameStyle.value = {
      width: Math.round(w / k) + 'px',
      height: Math.round(h / k) + 'px',
      transform: `scale(${k})`,
      transformOrigin: 'top left'
    }
  } else {
    frameStyle.value = { width: w + 'px', height: h + 'px', transform: 'none' }
  }
}

onMounted(() => {
  fit()
  ro = new ResizeObserver(fit)
  ro.observe(wrap.value)
})

onActivated(fit)

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  ro = null
})
</script>

<style scoped>
.report-dispatch-1 {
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
