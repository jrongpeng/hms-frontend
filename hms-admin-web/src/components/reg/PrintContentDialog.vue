<template>
  <!--
    打印内容选择弹窗（快捷操作竖栏「打印」按钮触发）
    - 顶部：全选 / 清空
    - 复选列表：10 项打印内容（对应需求固定文案）
    - 底部：左侧「已选 N 项」，右侧 预览（次要）/ 打印（主蓝）
    - 状态：关闭时保留勾选（不清空），便于连续打印
  -->
  <el-dialog v-model="visible" title="打印内容" width="420px" class="pc-dialog"
    :close-on-click-modal="false" append-to-body destroy-on-close>
    <div class="pc-head">
      <el-button link type="primary" size="small" @click="selectAll">全选</el-button>
      <el-button link size="small" @click="clearAll">清空</el-button>
      <span v-if="targetLabel" class="pc-target">打印对象：{{ targetLabel }}</span>
    </div>

    <el-checkbox-group v-model="picked" class="pc-list">
      <el-checkbox v-for="item in PRINT_ITEMS" :key="item.key" :value="item.key" class="pc-item">
        {{ item.label }}
      </el-checkbox>
    </el-checkbox-group>

    <template #footer>
      <div class="pc-foot">
        <span class="pc-count">已选 <b>{{ picked.length }}</b> 项</span>
        <div class="pc-actions">
          <el-button size="small" :disabled="!picked.length" @click="onPreview">预览</el-button>
          <el-button size="small" type="primary" :disabled="!picked.length" @click="onPrint">打印</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
/**
 * PrintContentDialog —— 打印内容多选弹窗
 * v-model 控制显隐；targetLabel 展示当前打印对象（选中人员/当前体检号）。
 * 触发打印/预览时 emit('confirm', { keys, items, mode })，由父页面统一调用 PDF 模板服务。
 */
import { ref, computed, watch } from 'vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  targetLabel: { type: String, default: '' },
  defaultValue: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'confirm'])

/** 打印内容清单：key 用于映射后端 PDF 模板类型 / 业务动作 */
const PRINT_ITEMS = [
  { key: 'checkin', label: '来检确认' },
  { key: 'guide', label: '导检单打印' },
  { key: 'barcode', label: '条码单打印' },
  { key: 'checkSheet', label: '检查单打印' },
  { key: 'pathology', label: '病理单打印' },
  { key: 'basicInfo', label: '基本信息打印' },
  { key: 'order', label: '开单' },
  { key: 'clinicalOther', label: '临床及其他项目' },
  { key: 'c13c14', label: '碳13碳14条码打印' },
  { key: 'occGuide', label: '职业病导检单打印' }
]

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})
const picked = ref([])

watch(() => props.modelValue, (open) => {
  if (open && !picked.value.length && props.defaultValue?.length) picked.value = props.defaultValue.slice()
})

function selectAll() { picked.value = PRINT_ITEMS.map((i) => i.key) }
function clearAll() { picked.value = [] }
function onPreview() {
  const items = PRINT_ITEMS.filter((i) => picked.value.includes(i.key))
  emit('confirm', { keys: picked.value.slice(), items, mode: 'preview' })
}
function onPrint() {
  const items = PRINT_ITEMS.filter((i) => picked.value.includes(i.key))
  emit('confirm', { keys: picked.value.slice(), items, mode: 'print' })
}

defineExpose({ PRINT_ITEMS })
</script>

<style scoped>
.pc-head { display: flex; align-items: center; gap: 10px; padding: 0 0 8px; border-bottom: 1px solid #eef1f5; }
.pc-target { margin-left: auto; font-size: 11px; color: #8a97a6; }
.pc-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 8px; padding: 12px 2px 4px; }
.pc-item { margin: 0 !important; font-size: 12px; color: #1f2329; }
.pc-foot { display: flex; align-items: center; justify-content: space-between; }
.pc-count { font-size: 12px; color: #5b6b7c; }
.pc-count b { color: #1a73e8; font-size: 13px; }
.pc-actions { display: flex; gap: 8px; }
</style>
