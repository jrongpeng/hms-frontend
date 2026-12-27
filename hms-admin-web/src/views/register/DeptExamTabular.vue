<template>
  <!-- 科室体检1（表格式）定稿原型：内嵌 public/prototypes/dept-exam-v2.html，
       版二排版，功能与科室体检1完全一致（查询/刷新/网号接诊/复查登记/提交/修改/弃检/全部填充/档案/体检人员/结果模板） -->
  <div ref="wrap" class="dept-exam-tabular">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/dept-exam-v2.html" title="科室体检1（表格式）" />
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onMounted, ref } from 'vue'

// 原型按 1600 宽设计：容器更窄时等比缩小，一屏看全、结构不走样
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
.dept-exam-tabular {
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
