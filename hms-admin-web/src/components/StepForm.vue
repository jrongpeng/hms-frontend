<template>
  <el-dialog v-model="visible" :title="title" width="760px" :close-on-click-modal="false" @closed="reset">
    <el-steps :active="active" finish-status="success" align-center>
      <el-step v-for="(s,i) in steps" :key="i" :title="s.title" />
    </el-steps>
    <div class="step-body">
      <el-form ref="formRef" :model="model" :rules="currentRules" label-width="110px">
        <template v-for="c in currentFields" :key="c.prop">
          <el-form-item :label="c.label" :prop="c.prop">
            <el-select v-if="c.type === 'select'" v-model="model[c.prop]" style="width:100%" :multiple="c.multiple" :placeholder="c.placeholder || `请选择${c.label}`">
              <el-option v-for="o in c.options || []" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
            <el-radio-group v-else-if="c.type === 'radio'" v-model="model[c.prop]">
              <el-radio v-for="o in c.options || []" :key="o.value" :value="o.value">{{ o.label }}</el-radio>
            </el-radio-group>
            <el-date-picker v-else-if="c.type === 'date'" v-model="model[c.prop]" type="date" value-format="YYYY-MM-DD" style="width:100%" :placeholder="c.placeholder" />
            <el-input v-else-if="c.type === 'textarea'" v-model="model[c.prop]" type="textarea" :rows="3" :placeholder="c.placeholder" />
            <el-input-number v-else-if="c.type === 'number'" v-model="model[c.prop]" :min="c.min ?? 0" :max="c.max ?? 999999" style="width:100%" />
            <el-input v-else v-model="model[c.prop]" :placeholder="c.placeholder || `请输入${c.label}`" />
            <div v-if="c.tip" class="text-muted">{{ c.tip }}</div>
          </el-form-item>
        </template>
      </el-form>
      <el-alert v-if="serverError" :title="serverError" type="error" show-icon :closable="false" />
    </div>
    <template #footer>
      <el-button v-if="active > 0" @click="active--">上一步</el-button>
      <el-button v-if="active < steps.length - 1" type="primary" @click="next">下一步</el-button>
      <el-button v-else type="primary" :loading="submitting" @click="finish">{{ finishText }}</el-button>
    </template>
  </el-dialog>
</template>
<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'

const props = defineProps({
  title: String,
  steps: { type: Array, required: true },
  model: { type: Object, required: true },
  finishText: { type: String, default: '提交' },
  submit: { type: Function, required: true }
})
const emit = defineEmits(['submitted'])
const visible = ref(false)
const active = ref(0)
const submitting = ref(false)
const serverError = ref('')
const formRef = ref()
const currentFields = computed(() => props.steps[active.value]?.fields || [])
const currentRules = computed(() => {
  const rules = {}
  props.steps.forEach((s) => (s.fields || []).forEach((f) => {
    const list = []
    if (f.required) list.push({ required: true, message: `请填写${f.label}`, trigger: ['blur', 'change'] })
    if (f.pattern) list.push({ pattern: f.pattern, message: f.patternMessage || `${f.label}格式不正确`, trigger: 'blur' })
    if (f.rules) list.push(...f.rules)
    if (list.length) rules[f.prop] = list
  }))
  return rules
})
function open() { visible.value = true; active.value = 0; serverError.value = '' }
async function valid() {
  try { await formRef.value.validate(); return true } catch (e) { return false }
}
async function next() { if (await valid()) active.value++ }
async function finish() {
  if (!await valid()) return
  submitting.value = true
  serverError.value = ''
  try {
    await props.submit(props.model)
    visible.value = false
    ElMessage.success('提交成功')
    emit('submitted')
  } catch (e) {
    // 后端字段级校验错误绑定到对应输入框下方
    const map = e?.fieldErrors
    if (map) {
      Object.keys(map).forEach((k) => {
        const field = formRef.value?.fields?.find((f) => f.prop === k)
        if (field) { field.validateState = 'error'; field.validateMessage = map[k] }
      })
      serverError.value = '表单存在错误，请检查标红字段'
    } else {
      serverError.value = e?.message || '提交失败，请重试'
    }
  } finally { submitting.value = false }
}
function reset() { active.value = 0; serverError.value = ''; formRef.value?.clearValidate() }
defineExpose({ open })
</script>
<style scoped lang="scss">
.step-body { padding: 24px 12px 8px; min-height: 260px; }
.text-muted { color:#6b7280; font-size:12px; }
.el-alert { margin-top:12px; }
</style>
