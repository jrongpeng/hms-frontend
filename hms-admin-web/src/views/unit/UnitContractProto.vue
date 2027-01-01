<template>
  <!-- 单位合同与档案网页原型：内嵌 public/prototypes/unit-contract.html
       左侧锚点导航 + 六个分区（合同期与金额 / 合同要素 / 人员规模 / 结算与账户 / 附件与配置 / 单位档案） -->
  <div ref="wrap" class="unit-contract-proto">
    <iframe ref="frame" class="proto-frame" :style="frameStyle" src="/prototypes/unit-contract.html" title="单位合同与档案 网页原型" />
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

onActivated(fit)

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  ro = null
})
</script>

<style scoped>
.unit-contract-proto {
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
