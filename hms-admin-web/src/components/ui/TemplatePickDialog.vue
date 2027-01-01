<template>
  <Teleport to="body">
    <div v-if="modelValue" class="tp-mask" @click.self="cancel" @keydown.stop>
      <div class="tp-dlg" role="dialog" aria-modal="true">
        <div class="tp-hd">
          <h2>{{ title }}</h2>
          <button class="tp-x" type="button" aria-label="关闭" @click="cancel">×</button>
        </div>

        <div v-if="desc" class="tp-desc">{{ desc }}</div>

        <div class="tp-choices" :class="{ one: options.length === 1 }">
          <button v-for="(o, i) in options" :key="o.key" type="button" class="tp-choice"
            :class="{ accent: o.accent }" @click="pick(o.key)">
            <span class="tp-t"><span class="tp-dot"></span>{{ o.title }}</span>
            <span v-if="o.sub" class="tp-s">{{ o.sub }}</span>
            <em class="tp-no">{{ i + 1 }}</em>
          </button>
        </div>

        <div class="tp-foot">
          <button class="tp-ghost" type="button" @click="cancel">取消</button>
          <span class="tp-hint">{{ hint }}</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { onBeforeUnmount, onMounted } from 'vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '选择模板' },
  desc: { type: String, default: '' },
  hint: { type: String, default: '关闭窗口视为取消，不会下载任何模板' },
  options: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'pick', 'cancel'])

function close() {
  emit('update:modelValue', false)
  emit('cancel')
}
function pick(key) {
  emit('update:modelValue', false)
  emit('pick', key)
}
function cancel() { close() }

function onKey(e) {
  if (!props.modelValue) return
  if (e.key === 'Escape') { e.stopPropagation(); cancel() }
  else if (/^[1-9]$/.test(e.key)) {
    const o = props.options[Number(e.key) - 1]
    if (o) pick(o.key)
  }
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<style scoped>
.tp-mask {
  position: fixed; inset: 0; z-index: 3000;
  background: rgba(16, 32, 46, .34);
  backdrop-filter: blur(1.2px);
  display: flex; align-items: center; justify-content: center;
  animation: tp-fade .16s ease-out;
}
@keyframes tp-fade { from { opacity: 0 } to { opacity: 1 } }

.tp-dlg {
  width: 470px; max-width: calc(100vw - 32px);
  background: #fff; border-radius: 12px;
  box-shadow: 0 18px 48px rgba(21, 42, 60, .18), 0 2px 6px rgba(21, 42, 60, .06);
  padding: 16px 18px 16px;
  animation: tp-in .18s cubic-bezier(.2, .8, .3, 1);
}
@keyframes tp-in { from { opacity: 0; transform: translateY(8px) scale(.985) } to { opacity: 1; transform: none } }

.tp-hd { display: flex; align-items: flex-start; gap: 10px }
.tp-hd h2 { font-size: 14.5px; margin: 0; font-weight: 700; color: #1b2a38; letter-spacing: .2px; line-height: 1.4 }
.tp-x {
  margin-left: auto; border: 0; background: transparent; color: #a2b0bd; font-size: 17px; line-height: 1;
  cursor: pointer; padding: 3px 6px; border-radius: 6px; font-family: inherit;
}
.tp-x:hover { background: #f3f6f9; color: #6b7c8c }

.tp-desc { padding-top: 12px; font-size: 12.5px; color: #42576a; line-height: 1.65 }

.tp-choices { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding-top: 14px }
.tp-choices.one { grid-template-columns: 1fr }
.tp-choice {
  position: relative;
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px;
  border: 1px solid #e2eaf1; border-radius: 10px; background: #fff; padding: 12px 12px 11px;
  cursor: pointer; font-family: inherit; text-align: left; transition: .15s;
}
.tp-choice:hover { border-color: #b6e0d9; background: #fbfefd; box-shadow: 0 6px 16px rgba(15, 118, 110, .12) }
.tp-t { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; color: #1b2a38 }
.tp-s { font-size: 10.5px; color: #7b8794; line-height: 1.5; padding-left: 14px }
.tp-dot { width: 8px; height: 8px; border-radius: 50%; background: #cfdbe5; flex: none }
.tp-choice.accent { background: #0f766e; border-color: #0f766e; box-shadow: 0 6px 16px rgba(15, 118, 110, .22) }
.tp-choice.accent .tp-t { color: #fff }
.tp-choice.accent .tp-s { color: #d6f0eb }
.tp-choice.accent .tp-dot { background: #9fe3d8 }
.tp-choice.accent:hover { background: #0b6b61; border-color: #0b6b61 }
.tp-no {
  position: absolute; right: 8px; top: 8px; font-style: normal; font-size: 9.5px; line-height: 1;
  color: #a2b0bd; border: 1px solid #e2eaf1; border-radius: 4px; padding: 2px 4px;
}
.tp-choice.accent .tp-no { color: #9fe3d8; border-color: rgba(255, 255, 255, .35) }

.tp-foot { display: flex; align-items: center; padding-top: 14px }
.tp-ghost {
  border: 0; background: transparent; font-family: inherit; font-size: 12.5px; font-weight: 600;
  color: #8b9aa9; padding: 6px 2px; border-radius: 7px; cursor: pointer;
}
.tp-ghost:hover { color: #dd4a3a; background: #fdf1ef; padding: 6px 8px; margin: -6px -6px 0 0 }
.tp-hint { margin-left: auto; font-size: 10.5px; color: #a2b0bd }
</style>
