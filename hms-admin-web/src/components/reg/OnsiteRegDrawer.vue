<!--
  在检管理1 · 现场登记抽屉（右侧滑出）
  直接复用「现场登记」三步工作台（人员 → 套餐 → 收费）的同一份实现，
  由 OnsiteRegisterV2 的 embedded 模式切换成抽屉布局：
  - 顶部固定 + 步骤条横向吸顶
  - 正文整页滚动、底部动作条贴抽屉底（不再 fixed 到窗口）
  - 语音助手改为抽屉右侧浮层，可按按钮收起/展开
  接口全部真实：/admin/v2/reg/{dict,packages,package/detail,combos,parse-id-card,units,voice/recommend,save}
-->
<template>
  <el-drawer v-model="open" direction="rtl" size="92%" :with-header="false" class="onsite-reg-drawer"
    :close-on-click-modal="false" :destroy-on-close="false">
    <OnsiteRegisterV2 embedded @saved="onSaved" @close="open = false" />
  </el-drawer>
</template>

<script setup>
import { computed } from 'vue'
import OnsiteRegisterV2 from '@/views/register/OnsiteRegisterV2.vue'

const props = defineProps({ modelValue: { type: Boolean, default: false } })
const emit = defineEmits(['update:modelValue', 'saved'])

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

function onSaved(info) {
  emit('saved', info)
}
</script>

<style>
/* el-drawer 被 teleport 到 body，scoped 命中不到，宽度写全局；取原宽度（92vw）的 2/3 */
.onsite-reg-drawer.el-drawer {
  width: 61.33vw !important;
  max-width: 1040px;
  min-width: 520px;
}
</style>

<style>
/* 抽屉体：去内边距、撑满高度，让顶部/正文/底部条三段贴边（el-drawer 被 teleport 到 body，scoped 的 :deep 命中不到） */
.onsite-reg-drawer .el-drawer__body {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.onsite-reg-drawer .el-drawer__body > .reg2.embedded { flex: 1 1 auto; min-height: 0; }
</style>
