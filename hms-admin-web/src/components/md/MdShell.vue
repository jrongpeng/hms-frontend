<template>
  <div class="md-shell">
    <header class="md-shell-head">
      <div class="h-left">
        <div class="h-title">
          <span>{{ title }}</span>
          <slot name="tags" />
        </div>
        <div v-if="$slots.sub" class="h-sub"><slot name="sub" /></div>
      </div>
      <div class="h-right">
        <slot name="actions" />
        <!-- 表格的「导出」统一放到最上面这排按钮里（与新增/刷新一行），表格工具条里不再重复 -->
        <el-button v-if="exportHost.has" :icon="Download" @click="onExport">导出</el-button>
      </div>
    </header>
    <div class="md-shell-body"><slot /></div>
  </div>
</template>
<script setup>
import { reactive, provide } from 'vue'
import { Download } from '@element-plus/icons-vue'

defineProps({ title: { type: String, default: '' } })

/* 导出宿主：ProTable 挂载后把「导出」回调登记进来，这里负责渲染按钮 */
const exportHost = reactive({ has: false, run: null })
provide('mdExportHost', exportHost)
function onExport() {
  if (typeof exportHost.run === 'function') exportHost.run()
}
</script>
<style lang="scss">
/* 主数据统一页面骨架：六页共用（科室/项目/组合/套餐/操作人员/检查单）
   这里故意不加 scoped —— 插槽内容由父组件渲染，scoped 属性选择器打不到，改用命名空间隔离 */
.md-shell { display: flex; flex-direction: column; gap: 12px; }
.md-shell .md-shell-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap;
  background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 14px 20px;
}
.md-shell .h-left { min-width: 0; flex: 1 1 auto; }
.md-shell .h-title { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 17px; font-weight: 600; color: #111827; line-height: 1.3; }
.md-shell .h-title > span:first-child { white-space: nowrap; }
.md-shell .h-sub { margin-top: 6px; font-size: 12px; color: #9ca3af; line-height: 1.6; }
.md-shell .h-sub code { background: #f3f4f6; border-radius: 4px; padding: 0 4px; color: #4b5563; font-size: 11px; }
.md-shell .h-right { display: flex; align-items: center; gap: 8px; flex: none; flex-wrap: wrap; justify-content: flex-end; margin-left: auto; }
@media (max-width: 900px) {
  .md-shell .md-shell-head { flex-direction: column; align-items: stretch; gap: 10px; }
  .md-shell .h-right { justify-content: flex-start; margin-left: 0; }
}
.md-shell .md-shell-body { display: flex; flex-direction: column; gap: 12px; }

/* 卡片 */
.md-shell .md-card { background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 14px 16px; }
.md-shell .md-card.flush { padding: 0; overflow: hidden; }
.md-shell .md-card-title {
  display: flex; align-items: center; gap: 8px; margin-bottom: 12px;
  font-size: 13px; font-weight: 600; color: #1f2937;
  padding-left: 9px; border-left: 3px solid #1668dc; line-height: 1.2;
}
.md-shell .md-card-title .grow { margin-left: auto; font-weight: 400; }

/* 检索条：放在卡片内，一行排开 */
.md-shell .md-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; }
.md-shell .md-filter .fl-label { font-size: 12px; color: #4b5563; }
.md-shell .md-filter .grow { margin-left: auto; display: flex; gap: 8px; }

/* 表格外观统一 */
.md-shell .el-table { font-size: 12.5px; --el-table-border-color: #eef0f4; --el-table-header-bg-color: #f7f8fa; }
.md-shell .el-table th.el-table__cell { background: #f7f8fa !important; color: #4b5563; font-weight: 600; }
.md-shell .el-table th.el-table__cell .cell { font-size: 12px; }
.md-shell .el-table td.el-table__cell { padding: 5px 0; }
.md-shell .el-table .el-table__row:hover > td.el-table__cell { background: #f0f7ff !important; }
.md-shell .el-table__expanded-cell { background: #fafbfd !important; padding: 10px 14px !important; }
.md-shell .empty-tip { padding: 26px 0; text-align: center; color: #b0b6c1; font-size: 12px; }

/* 分页统一沉底 */
.md-shell .pager { display: flex; justify-content: flex-end; padding: 10px 2px 2px; }
.md-shell .tb-tip { font-size: 11px; color: #9ca3af; }
.md-shell .bar-right { margin-left: auto; font-size: 11px; color: #9ca3af; }
</style>
