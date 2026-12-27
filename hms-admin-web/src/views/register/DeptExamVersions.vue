<template>
  <!-- 科室体检1 原型（20 版）：内嵌 public/prototypes/dept-exam-versions.html，
       顶部三排标签切换第 1–20 版，每版都是可点开、可真实录入的网页原型 -->
  <div ref="wrap" class="dept-exam-versions">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/dept-exam-versions.html" title="科室体检1 原型（20 版）" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'

// 20 版都按 1600 宽设计：容器更窄时等比缩小，保证一屏看全、结构不走样
const DESIGN_W = 1600
const wrap = ref(null)
const frameStyle = ref({})
let ro = null

function fit() {
  const el = wrap.value
  if (!el) return
  const w = el.clientWidth
  const h = el.clientHeight
  if (!w || !h) return
  const k = Math.min(1, w / DESIGN_W)
  if (k >= 0.7) {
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
.dept-exam-versions {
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
