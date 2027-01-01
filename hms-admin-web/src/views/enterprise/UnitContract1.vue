<template>
  <!-- 单位合同1：旧系统「单位合同信息 + 单位信息」重排后的可点原型（1:1 内嵌） -->
  <div ref="wrap" class="unit-contract-1">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/unit-contract-1.html" title="单位合同1" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'

// 原型是流式长表单（两张大卡片纵向排列），不做等比缩放，只铺满容器、页内滚动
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

onActivated(fit)

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  ro = null
})
</script>

<style scoped>
.unit-contract-1 {
  height: 100%;
  overflow: hidden;
  background: #f4f6f8;
}
.proto-frame {
  border: 0;
  display: block;
  background: #f4f6f8;
}
</style>
