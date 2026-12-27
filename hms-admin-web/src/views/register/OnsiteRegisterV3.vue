<template>
  <!-- 现场登记2：重新设计版个人登记工作台（iframe 内嵌原型页，交互与视觉与原型一致） -->
  <div class="onsite-register-2">
    <iframe class="proto-frame" src="/prototypes/onsite-register-2.html" title="现场登记2" />
  </div>
</template>

<script setup>
// 原型自带响应式布局（>=1240 双栏，以下单栏），无需缩放
</script>

<style scoped>
.onsite-register-2 {
  height: 100%;
  overflow: hidden;
  background: #eef2f8;
}
.proto-frame {
  border: 0;
  display: block;
  width: 100%;
  height: 100%;
  background: #eef2f8;
}
</style>
