<template>
  <Teleport to="body">
    <div class="pc-mask" :class="{ out: leaving }" @click.self="cancel" @keydown.stop>
      <div class="pc-dlg" role="dialog" aria-modal="true">
        <div class="pc-hd">
          <h2>{{ title }}</h2>
          <button class="pc-x" type="button" aria-label="关闭" @click="cancel">×</button>
        </div>

        <div class="pc-chips">
          <span class="pc-chip u">{{ unit || '单位' }}</span>
          <span v-if="contractCode" class="pc-chip c">合同 {{ contractCode }}</span>
        </div>

        <div class="pc-desc">
          本次<strong>{{ scene || '单独新增' }} {{ names.length }} 项</strong>：<span v-for="(n, i) in briefNames" :key="i">「{{ n }}」</span><span v-if="names.length > briefNames.length"> 等 {{ names.length }} 项</span>，合计
          <span class="pc-amt">¥{{ amountText }}</span>。<br />请选择这笔费用的支付方：
        </div>

        <div class="pc-choices">
          <button class="pc-choice unit" type="button" @click="pick('1')">
            <span class="pc-t"><span class="pc-dot"></span>单位支付</span>
            <span class="pc-s">挂单位合同账户，月末统一结算</span>
          </button>
          <button class="pc-choice" type="button" @click="pick('2')">
            <span class="pc-t"><span class="pc-dot"></span>个人支付</span>
            <span class="pc-s">受检人现场自付，进个人收款流水</span>
          </button>
        </div>

        <div class="pc-foot">
          <button class="pc-ghost" type="button" @click="cancel">取消本次添加</button>
          <span class="pc-hint">关闭窗口视为取消，不会默认落成某个支付方</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  title: { type: String, default: '支付方确认' },
  unit: { type: String, default: '' },
  contractCode: { type: String, default: '' },
  names: { type: Array, default: () => [] },
  amount: { type: Number, default: 0 },
  scene: { type: String, default: '单独新增' }
})
const emit = defineEmits(['pick', 'cancel'])

const leaving = ref(false)
const briefNames = computed(() => (props.names || []).slice(0, 3))
const amountText = computed(() => Number(props.amount || 0).toFixed(2))

function close(payload) {
  if (leaving.value) return
  leaving.value = true
  setTimeout(() => emit(payload.type, payload.value), 120)
}
function pick(v) { close({ type: 'pick', value: v }) }
function cancel() { close({ type: 'cancel' }) }

function onKey(e) {
  if (e.key === 'Escape') { e.stopPropagation(); cancel() }
  else if (e.key === '1') pick('1')
  else if (e.key === '2') pick('2')
}
onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  document.body.style.overflow = 'hidden'
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  document.body.style.overflow = ''
})
</script>

<style scoped>
.pc-mask {
  position: fixed; inset: 0; z-index: 3000;
  background: rgba(16, 32, 46, .34);
  backdrop-filter: blur(1.2px);
  display: flex; align-items: center; justify-content: center;
  animation: pc-fade .16s ease-out;
}
.pc-mask.out { animation: pc-fade-out .12s ease-in forwards; }
@keyframes pc-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes pc-fade-out { from { opacity: 1 } to { opacity: 0 } }

.pc-dlg {
  width: 470px; max-width: calc(100vw - 32px);
  background: #fff; border-radius: 12px;
  box-shadow: 0 18px 48px rgba(21, 42, 60, .18), 0 2px 6px rgba(21, 42, 60, .06);
  padding: 16px 18px 16px;
  animation: pc-in .18s cubic-bezier(.2, .8, .3, 1);
}
.pc-mask.out .pc-dlg { animation: pc-out .12s ease-in forwards; }
@keyframes pc-in { from { opacity: 0; transform: translateY(8px) scale(.985) } to { opacity: 1; transform: none } }
@keyframes pc-out { from { opacity: 1 } to { opacity: 0; transform: translateY(6px) scale(.99) } }

.pc-hd { display: flex; align-items: flex-start; gap: 10px }
.pc-hd h2 { font-size: 14.5px; margin: 0; font-weight: 700; color: #1b2a38; letter-spacing: .2px; line-height: 1.4 }
.pc-x {
  margin-left: auto; border: 0; background: transparent; color: #a2b0bd; font-size: 17px; line-height: 1;
  cursor: pointer; padding: 3px 6px; border-radius: 6px; font-family: inherit;
}
.pc-x:hover { background: #f3f6f9; color: #6b7c8c }

.pc-chips { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-top: 10px }
.pc-chip { display: inline-flex; align-items: center; font-size: 11.5px; padding: 3px 8px; border-radius: 7px; border: 1px solid transparent }
.pc-chip.u { background: #eefaf7; border-color: #b6e0d9; color: #0b6b61; font-weight: 600 }
.pc-chip.c { background: #f5f8fa; border-color: #e2eaf1; color: #5c7085; font-size: 11px }

.pc-desc { padding-top: 12px; font-size: 12.5px; color: #42576a; line-height: 1.65 }
.pc-desc strong { font-weight: 700; color: #1b2a38 }
.pc-amt { font-weight: 700; color: #0b6b61; font-variant-numeric: tabular-nums }

.pc-choices { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding-top: 14px }
.pc-choice {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px;
  border: 1px solid #e2eaf1; border-radius: 10px; background: #fff; padding: 12px 12px 11px;
  cursor: pointer; font-family: inherit; text-align: left; transition: .15s;
}
.pc-choice:hover { border-color: #b6e0d9; background: #fbfefd }
.pc-t { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; color: #1b2a38 }
.pc-s { font-size: 10.5px; color: #7b8794; line-height: 1.5 }
.pc-dot { width: 8px; height: 8px; border-radius: 50%; background: #cfdbe5; flex: none }
.pc-choice.unit { background: #0f766e; border-color: #0f766e; box-shadow: 0 6px 16px rgba(15, 118, 110, .22) }
.pc-choice.unit .pc-t { color: #fff }
.pc-choice.unit .pc-s { color: #d6f0eb }
.pc-choice.unit .pc-dot { background: #9fe3d8 }
.pc-choice.unit:hover { background: #0b6b61; border-color: #0b6b61 }

.pc-foot { display: flex; align-items: center; padding-top: 14px }
.pc-ghost {
  border: 0; background: transparent; font-family: inherit; font-size: 12.5px; font-weight: 600;
  color: #8b9aa9; padding: 6px 2px; border-radius: 7px; cursor: pointer;
}
.pc-ghost:hover { color: #dd4a3a; background: #fdf1ef; padding: 6px 8px; margin: -6px -6px 0 0 }
.pc-hint { margin-left: auto; font-size: 10.5px; color: #a2b0bd }
</style>
