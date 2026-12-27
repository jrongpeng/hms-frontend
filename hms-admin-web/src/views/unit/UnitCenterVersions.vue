<template>
  <!-- 单位四界面（单位登记 / 单位结算 / 单位人员导入 / 单位套餐）网页原型 10 版：
       内嵌 public/prototypes/unit-center-versions.html，顶部两批标签切换 1–10 版 -->
  <div ref="wrap" class="unit-center-versions">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/unit-center-versions.html" title="单位四界面 网页原型（10 版）" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'

// 原型都按 1440 宽设计，容器更窄时等比缩小，保证一屏看全
const DESIGN_W = 1440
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
.unit-center-versions {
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
