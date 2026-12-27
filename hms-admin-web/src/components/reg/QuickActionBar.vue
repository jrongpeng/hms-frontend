<template>
  <!--
    现场登记列表页【右侧固定快捷操作竖栏】
    - 11 个按钮垂直堆叠；每个按钮：图标在上、文字在下、大圆角矩形
    - 快速登记：深青绿实底 + 白色图标文字（主按钮）
    - 其余：白底 + 浅灰边框 + 深色图标文字
    - 打印按钮：点击后在按钮右侧弹出「打印内容」选择弹窗（由父组件渲染 PrintContentDialog）
    - 所有动作通过 emit('action', key) 抛出，由父页面统一处理跳转/打开抽屉/提示
  -->
  <aside class="qab">
    <button v-for="a in actions" :key="a.key" type="button"
      class="qab-btn" :class="{ 'is-primary': a.primary }"
      :title="a.label" @click="onAction(a)">
      <el-icon class="qab-icon"><component :is="a.icon" /></el-icon>
      <span class="qab-text">{{ a.label }}</span>
      <span v-if="a.badge" class="qab-badge">{{ a.badge }}</span>
    </button>
  </aside>
</template>

<script setup>
/**
 * QuickActionBar —— 右侧快捷操作竖栏
 * emits:
 *   action(key)      —— 普通动作，父页面按 key 分发
 *   open-print       —— 打印按钮点击，父页面打开打印内容弹窗
 */
import {
  EditPen, View, Printer, ChatLineRound, Tickets, UserFilled,
  Download, Refresh, Grid, Document, Calendar
} from '@element-plus/icons-vue'

const emit = defineEmits(['action', 'open-print'])

/** 按钮清单：文案严格按需求，不加字减字 */
const actions = [
  { key: 'quickRegister', label: '快速登记', icon: EditPen, primary: true },
  { key: 'preview', label: '预览', icon: View },
  { key: 'print', label: '打印', icon: Printer },
  { key: 'preConsult', label: '检前问诊', icon: ChatLineRound },
  { key: 'enqueue', label: '入队', icon: Tickets },
  { key: 'idVerify', label: '人证核验', icon: UserFilled },
  { key: 'exportList', label: '导出列表', icon: Download },
  { key: 'syncExam', label: '同步体检', icon: Refresh },
  { key: 'view360', label: '360视图', icon: Grid },
  { key: 'consensus', label: '共识问卷', icon: Document },
  { key: 'clinicAppointment', label: '诊间预约', icon: Calendar }
]

function onAction(a) {
  if (a.key === 'print') { emit('open-print'); return }
  emit('action', a.key)
}
</script>

<style scoped>
.qab {
  position: sticky; top: 8px; display: flex; flex-direction: column; gap: 8px;
  width: 74px; flex: 0 0 74px; padding: 8px 6px; box-sizing: border-box;
  border-radius: 12px; background: #f7f9fb; border: 1px solid #eef1f5;
}
.qab-btn {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 4px; width: 100%; min-height: 58px; padding: 8px 2px; cursor: pointer;
  border: 1px solid #e2e8ef; border-radius: 10px; background: #fff; color: #3a4a5c;
  transition: transform .12s, box-shadow .12s, border-color .12s;
}
.qab-btn:hover { border-color: #0f9b8e; box-shadow: 0 2px 8px rgba(15,155,142,.14); transform: translateY(-1px); }
.qab-btn:active { transform: translateY(0); }
.qab-icon { font-size: 20px; line-height: 1; color: #4a5b6d; }
.qab-text { font-size: 11px; line-height: 1.2; white-space: nowrap; }
.qab-btn.is-primary {
  background: #0f8f83; border-color: #0f8f83; color: #fff;
  box-shadow: 0 2px 8px rgba(15,143,131,.24);
}
.qab-btn.is-primary .qab-icon { color: #fff; }
.qab-btn.is-primary:hover { background: #0d7f74; border-color: #0d7f74; }
.qab-badge {
  position: absolute; top: 2px; right: 4px; min-width: 14px; height: 14px; padding: 0 3px;
  border-radius: 7px; background: #e5484d; color: #fff; font-size: 10px; line-height: 14px;
}
</style>
