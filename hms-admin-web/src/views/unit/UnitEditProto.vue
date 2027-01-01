<template>
  <!-- 编辑单位（单位档案）网页原型 v2：内嵌 public/prototypes/unit-edit.html
       卡片分区 + 右栏报告抬头预览 / 证照识别 / 字段校验，响应式布局，不做等比缩放，页内滚动 -->
  <div ref="wrap" class="unit-edit-proto">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/unit-edit.html" title="编辑单位 网页原型" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'

const wrap = ref(null)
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

// KeepAlive 回来时容器尺寸可能已变，重新贴合
onActivated(fit)

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  ro = null
})
</script>

<style scoped>
.unit-edit-proto {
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
