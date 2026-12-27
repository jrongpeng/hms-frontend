<!--
  KPI 卡片条：三角色工作台共用。
  每张卡片可点击，点击后由页面打开「人员抽屉」并带上该卡片的筛选条件。
-->
<template>
  <div class="kpi-strip">
    <button
      v-for="c in cards" :key="c.key" class="kpi" :class="[c.tone, { on: active === c.key }]"
      type="button" @click="$emit('pick', c.key)"
    >
      <span class="kpi-top">
        <i class="dot"></i>
        <span class="label">{{ c.label }}</span>
      </span>
      <span class="val">{{ c.value }}</span>
      <span class="sub">{{ c.sub }}</span>
      <span class="bar"><i :style="{ width: widthOf(c) }"></i></span>
    </button>
  </div>
</template>

<script setup>
const props = defineProps({
  cards: { type: Array, default: () => [] },
  active: { type: String, default: '' }
})
defineEmits(['pick'])

const widthOf = (c) => {
  const max = Math.max(...props.cards.map((x) => Number(x.value) || 0), 1)
  const pct = Math.round(((Number(c.value) || 0) / max) * 100)
  return `${Math.max(pct, 4)}%`
}
</script>

<style scoped>
.kpi-strip { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; }
.kpi {
  position: relative; display: flex; flex-direction: column; gap: 6px; padding: 11px 13px 12px;
  background: #fff; border: 1px solid #e4eaee; border-radius: 10px; text-align: left; cursor: pointer;
  font-family: inherit; transition: border-color .15s, box-shadow .15s, transform .15s;
}
.kpi:hover { border-color: #c3d4dd; box-shadow: 0 6px 18px rgba(15, 39, 51, .07); transform: translateY(-1px); }
.kpi.on { border-color: #173d53; box-shadow: inset 0 0 0 1px #173d53; }
.kpi-top { display: flex; align-items: center; gap: 6px; }
.dot { width: 7px; height: 7px; border-radius: 50%; background: #173d53; flex: none; }
.label { font-size: 12.5px; color: #45606c; white-space: nowrap; }
.val { font-size: 22px; font-weight: 700; color: #0f2733; font-variant-numeric: tabular-nums; letter-spacing: -.5px; line-height: 1.1; }
.sub { font-size: 11px; color: #7a909b; line-height: 1.35; }
.bar { height: 2px; background: #eef3f5; border-radius: 2px; overflow: hidden; }
.bar i { display: block; height: 100%; background: #173d53; border-radius: 2px; }
.kpi.ok .dot, .kpi.ok .bar i { background: #0f7a5a; }
.kpi.warn .dot, .kpi.warn .bar i { background: #a05f00; }
.kpi.bad .dot, .kpi.bad .bar i { background: #a9332a; }
.kpi.ai .dot, .kpi.ai .bar i { background: #5546ad; }
.kpi.ok .val { color: #0f7a5a; }
.kpi.warn .val { color: #a05f00; }
.kpi.bad .val { color: #a9332a; }
.kpi.ai .val { color: #5546ad; }
</style>
