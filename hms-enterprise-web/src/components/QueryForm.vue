<template>
  <el-form :inline="!vertical" class="query-form" @submit.prevent @keyup.enter="submit">
    <template v-for="(f, i) in visibleFields" :key="f.prop">
      <el-form-item :label="f.label" :prop="f.prop">
        <el-select v-if="f.type === 'select'" v-model="model[f.prop]" clearable filterable
          :multiple="f.multiple" :placeholder="f.placeholder || `请选择${f.label}`" :style="{ width: f.width || '200px' }">
          <el-option v-for="o in f.options || []" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
        <el-date-picker v-else-if="f.type === 'daterange'" v-model="model[f.prop]" type="daterange"
          value-format="YYYY-MM-DD" start-placeholder="开始日期" end-placeholder="结束日期" />
        <el-date-picker v-else-if="f.type === 'date'" v-model="model[f.prop]" type="date" value-format="YYYY-MM-DD" :placeholder="f.placeholder" />
        <el-input-number v-else-if="f.type === 'number'" v-model="model[f.prop]" :min="f.min" :max="f.max" controls-position="right" />
        <el-input v-else v-model="model[f.prop]" clearable :placeholder="f.placeholder || `请输入${f.label}`" :style="{ width: f.width || '200px' }" />
        <div v-if="errors[f.prop]" class="field-error">{{ errors[f.prop] }}</div>
      </el-form-item>
    </template>
    <el-form-item>
      <el-button type="primary" :icon="Search" @click="submit">查询</el-button>
      <el-button :icon="Refresh" @click="reset">重置</el-button>
      <el-button v-if="fields.length > collapseCount" link type="primary" @click="expanded = !expanded">
        {{ expanded ? '收起' : '展开' }} <el-icon><ArrowUp v-if="expanded" /><ArrowDown v-else /></el-icon>
      </el-button>
    </el-form-item>
  </el-form>
</template>
<script setup>
import { ref, computed } from 'vue'
import { Search, Refresh, ArrowUp, ArrowDown } from '@element-plus/icons-vue'

const props = defineProps({
  fields: { type: Array, required: true },
  model: { type: Object, required: true },
  collapseCount: { type: Number, default: 3 },
  vertical: Boolean
})
const emit = defineEmits(['search', 'reset'])
const expanded = ref(false)
const errors = ref({})
const visibleFields = computed(() => (expanded.value ? props.fields : props.fields.slice(0, props.collapseCount)))
function submit() { emit('search', { ...props.model }) }
function reset() {
  errors.value = {}
  props.fields.forEach((f) => { props.model[f.prop] = Array.isArray(props.model[f.prop]) ? [] : undefined })
  emit('reset', { ...props.model })
  emit('search', { ...props.model })
}
/** 把后端返回的字段级错误显示在对应表单项下方 */
function applyErrors(map) { errors.value = map ? { ...map } : {} }
defineExpose({ applyErrors, submit, reset })
</script>
<style scoped lang="scss">
.query-form { background:#fff; padding:16px 16px 0; border-radius:8px; margin-bottom:12px; }
.query-form :deep(.el-form-item) { margin-bottom:16px; }
.field-error { color:#d93026; font-size:12px; line-height:1.4; margin-top:2px; }
</style>
