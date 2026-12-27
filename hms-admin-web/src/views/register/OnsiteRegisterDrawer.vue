<template>
  <!-- 现场登记（抽屉版）：列表页 + 右侧抽屉承载三步登记 -->
  <div class="onsite-register-drawer">
    <iframe class="proto-frame" src="/prototypes/onsite-register-drawer.html" title="现场登记 · 抽屉版" />
  </div>
</template>

<script setup>
// 抽屉由原型页内部完成打开/关闭，外层只负责给出满高容器
</script>

<style scoped>
.onsite-register-drawer {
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
