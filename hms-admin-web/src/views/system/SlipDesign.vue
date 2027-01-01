<template>
  <div class="page">
<el-tabs v-model="active" type="border-card" class="design-tabs">
      <el-tab-pane name="GUIDE" lazy>
        <template #label><span class="tab-label">导检单设计 <el-tag size="small" type="info">A4 / 自定义</el-tag></span></template>
        <SlipDesigner v-if="active === 'GUIDE'" type="GUIDE" />
      </el-tab-pane>
      <el-tab-pane name="BARCODE" lazy>
        <template #label><span class="tab-label">条码单设计 <el-tag size="small" type="warning">小票 / 条码样式</el-tag></span></template>
        <SlipDesigner v-if="active === 'BARCODE'" type="BARCODE" />
      </el-tab-pane>
    </el-tabs>
<div class="page-card tip-card">
      <div class="card-title">打印入口说明</div>
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="体检列表">操作列提供「导检单」「条码单」两个独立打印按钮，均走隐藏 iframe，无需弹窗权限</el-descriptions-item>
        <el-descriptions-item label="现场登记">登记成功后右侧「登记结果」提供「打印导检单」「打印条码单」</el-descriptions-item>
        <el-descriptions-item label="组合项目">知识库维护-组合项目维护「导检单排序 / 报告单排序」，导检单按导检单排序输出组合项目清单</el-descriptions-item>
        <el-descriptions-item label="持久化">模板保存到 sys_slip_template，后端不可用时回落浏览器本地缓存</el-descriptions-item>
      </el-descriptions>
    </div>
  </div>
</template>
<script setup>
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import SlipDesigner from '@/components/SlipDesigner.vue'
const route = useRoute()
const tab = String(route.query.type || 'GUIDE').toUpperCase()
const active = ref(['GUIDE', 'BARCODE'].includes(tab) ? tab : 'GUIDE')
</script>
<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.tab-label { display: inline-flex; align-items: center; gap: 6px; }
.tip-card { margin-top: 14px; }
.card-title { font-weight: 600; margin-bottom: 12px; }
</style>
