<template>
  <el-dialog :model-value="visible" :title="title" width="min(1080px, calc(100vw - 16px))" top="2vh"
    class="combo-picker" @close="$emit('cancel')" @closed="$emit('closed')">
    <ComboPickerPanel ref="panelRef" :visible="visible" :already-codes="alreadyCodes" :load-combos="loadCombos"
      :sex-flag="sexFlag" :dup-check="dupCheck" :dup-extra="dupExtra" @confirm="onConfirm" />
    <template #footer>
      <div class="cp-foot">
        <span class="cp-foot-sum">已选 <b>{{ panelRef?.basket?.length || 0 }}</b> 项 · 合计 <b>{{ money(panelRef?.basketSum || 0) }}</b></span>
        <div class="cp-foot-act">
          <el-button v-if="panelRef?.basket?.length" link type="info" size="small" @click="panelRef.basket = []">清空已选</el-button>
          <el-button @click="$emit('cancel')">取消</el-button>
          <el-button type="primary" @click="panelRef?.confirm()">确定（{{ panelRef?.basket?.length || 0 }}）</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref } from 'vue'
import { money } from '@/utils/reg'
import ComboPickerPanel from './ComboPickerPanel.vue'

defineProps({
  visible: Boolean,
  title: { type: String, default: '浏览全部项目（F2）' },
  deptTree: { type: Array, default: () => [] },
  alreadyCodes: { type: Array, default: () => [] },
  loadCombos: { type: Function, default: null },
  loadDepts: { type: Function, default: null },
  sexFlag: { type: String, default: '' },
  /** 勾选时按「体检项目编号」查重并弹提醒（默认开，全站选组合项目都走同一口径） */
  dupCheck: { type: Boolean, default: true },
  /** 页面里已存在、需一起参与查重的组合（[{comboCode, comboName}]） */
  dupExtra: { type: Array, default: () => [] }
})
const emit = defineEmits(['confirm', 'cancel', 'closed'])
const panelRef = ref(null)
function onConfirm(list) { emit('confirm', list) }
</script>

<style scoped>
:deep(.el-dialog__body) { padding: 6px 16px 0; overflow: hidden; }
:deep(.el-dialog__header) { padding: 14px 20px 10px; margin-right: 0; border-bottom: 1px solid #eef3f8; }
:deep(.el-dialog__footer) { padding: 10px 20px 14px; }
.cp-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.cp-foot-sum { font-size: 13px; color: #42526b; }
.cp-foot-sum b { color: #1d64b8; font-size: 15px; margin: 0 2px; font-variant-numeric: tabular-nums; }
.cp-foot-act { display: flex; align-items: center; gap: 8px; }
</style>
