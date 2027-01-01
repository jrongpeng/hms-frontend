<template>
  <!-- 职业病问卷：职业健康监护问卷（模板 2024）单页原型内嵌（检索条 + 人员列表 + 问卷全文 + 底部操作） -->
  <div ref="wrap" class="occ-questionnaire">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/occ-questionnaire.html" title="职业病问卷" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'

// 原型是「左列表 + 右长问卷」的自适应布局，内部自己滚动；这里只铺满容器，不做等比缩放。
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
.occ-questionnaire {
  height: 100%;
  overflow: hidden;
  background: #f5f7fb;
}
.proto-frame {
  border: 0;
  display: block;
  background: #f5f7fb;
}
</style>
