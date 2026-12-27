<template>
  <el-select v-model="inner" filterable clearable automatic-dropdown :placeholder="placeholder"
    :disabled="disabled" :filter-method="onFilter" @visible-change="onVisible"
    @compositionstart="composing = true" @compositionend="onCompositionEnd"
    @change="onChange" class="dict-select">
    <el-option v-for="o in shown" :key="o[valueKey]" :label="o[labelKey]" :value="o[valueKey]">
      <span class="dict-name">{{ o[labelKey] }}</span>
      <span class="dict-code">{{ o[valueKey] }}<template v-if="matchExtra && o[matchExtra]"> · {{ o[matchExtra] }}</template></span>
    </el-option>
  </el-select>
</template>
<script setup>
/** R3 可检索下拉：聚焦即展开，名称 + 编码（含行政区划码）双字段匹配，输入法组字期间不检索。 */
import { ref, computed, watch } from 'vue'

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  options: { type: Array, default: () => [] },
  valueKey: { type: String, default: 'dictCode' },
  labelKey: { type: String, default: 'dictName' },
  matchExtra: { type: String, default: '' },
  placeholder: { type: String, default: '请选择' },
  disabled: Boolean
})
const emit = defineEmits(['update:modelValue', 'change'])

const inner = computed({
  get: () => props.modelValue ?? '',
  set: (v) => emit('update:modelValue', v)
})
const shown = ref([])
const composing = ref(false)

watch(() => props.options, () => { shown.value = props.options.slice() }, { immediate: true })

function onFilter(q) {
  if (composing.value) return
  const k = String(q || '').trim().toLowerCase()
  if (!k) { shown.value = props.options.slice(); return }
  shown.value = props.options.filter((o) =>
    String(o[props.labelKey] || '').toLowerCase().includes(k)
    || String(o[props.valueKey] || '').toLowerCase().includes(k)
    || (props.matchExtra && String(o[props.matchExtra] || '').toLowerCase().includes(k)))
}
function onVisible(v) { if (v) { composing.value = false; shown.value = props.options.slice() } }
function onCompositionEnd() { composing.value = false }
function onChange(v) {
  const hit = props.options.find((o) => String(o[props.valueKey]) === String(v))
  emit('change', hit || null, v)
}
</script>
<style scoped>
.dict-select { width: 100%; }
.dict-name { float: left; }
.dict-code { float: right; color: #94a3b8; font-size: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
</style>
