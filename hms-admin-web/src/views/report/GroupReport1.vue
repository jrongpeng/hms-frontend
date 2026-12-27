<template>
  <!-- 健康团体报告1：单位团体报告「方案十二·向导书版」原型 1:1 内嵌（七节文档 + 目录/往期报告侧栏） -->
  <div ref="wrap" class="group-report-1">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/group-report-1.html" title="健康团体报告1" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'

// 原型正文是 max-width 1240 的响应式纸质文档，窄屏会自己收成单列并下移侧栏，
// 所以这里不做等比缩放（长文档缩放会让字变小且无法滚动阅读），只铺满容器、页内滚动。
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
  frameStyle.value = { width: w + 'px', height: h + 'px' }
}

onMounted(() => {
  fit()
  ro = new ResizeObserver(fit)
  ro.observe(wrap.value)
})

// KeepAlive 缓存回来时容器尺寸可能已变，重新贴合
onActivated(fit)

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  ro = null
})
</script>

<style scoped>
.group-report-1 {
  height: 100%;
  overflow: hidden;
  background: #f7f4ed;
}
.proto-frame {
  border: 0;
  display: block;
  background: #f7f4ed;
}
</style>
