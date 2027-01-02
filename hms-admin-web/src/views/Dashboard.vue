<template>
  <!-- 首页 · 控制台：管理视角（院区级全链路） -->
  <div class="console-page">
    <div class="cards">
      <div v-for="c in kpis" :key="c.k" class="card" :class="c.tone">
        <div class="k">{{ c.k }}</div>
        <div class="v">{{ c.v }}</div>
        <div class="m" v-html="c.m"></div>
      </div>
    </div>

    <section class="sec">
      <div class="sec-h">
        <h3>今日检查流程</h3>
        <span class="tip">已登记 → 报告已出 全链路人数</span>
        <span class="more" @click="$router.push('/register')">查看明细 ›</span>
      </div>
      <div class="sec-b">
        <div class="pipe">
          <template v-for="(s, i) in pipe" :key="s.l">
            <div class="st" :class="{ warn: s.warn }">
              <div class="n">{{ s.n }}</div>
              <div class="l">{{ s.l }}</div>
            </div>
            <div v-if="i < pipe.length - 1" class="ar">›</div>
          </template>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="sec-h">
        <h3>近 7 日登记 / 到检趋势</h3>
        <div class="legend">
          <span><i style="background:#0e8f6e"></i>登记</span>
          <span><i style="background:#2c7be5"></i>到检</span>
        </div>
      </div>
      <div class="sec-b"><div ref="trendRef" class="chart"></div></div>
    </section>

    <div class="grid2">
      <section class="sec">
        <div class="sec-h"><h3>科室负载</h3><span class="tip">今日已录结果人数</span></div>
        <div class="sec-b">
          <div class="load">
            <div v-for="d in deptLoad" :key="d.name" class="ld">
              <span class="nm">{{ d.name }}</span>
              <div class="bar"><i :class="d.tone" :style="{ width: d.pct + '%' }"></i></div>
              <span class="num">{{ d.done }} 人</span>
            </div>
            <div v-if="!deptLoad.length" class="empty-tip">今日暂无科室录入结果</div>
          </div>
        </div>
      </section>

      <section class="sec">
        <div class="sec-h"><h3>各科室阳性提示</h3><span class="tip">今日已录结果中的阳性人数</span></div>
        <div class="sec-b">
          <div class="queue">
            <div v-for="qq in positiveByDept" :key="qq.name" class="q">
              <div class="nm">{{ qq.name }}</div>
              <div class="n">{{ qq.count }}<small>人</small></div>
            </div>
            <div v-if="!positiveByDept.length" class="empty-tip">今日暂无阳性提示</div>
          </div>
        </div>
      </section>
    </div>

    <section class="sec">
      <div class="sec-h"><h3>异常与风险</h3><span class="tip">需主任 / 总检确认</span><span class="more" @click="$router.push('/positive')">全部 ›</span></div>
      <div class="tbl">
        <div class="tr th"><span>体检号</span><span>异常项</span><span>提示</span><span>操作</span></div>
        <div v-for="r in risks" :key="r.visitNo + r.item" class="tr">
          <span>{{ r.visitNo }}</span>
          <span>{{ r.item }}</span>
          <span><i class="tg r">{{ r.lv || '阳性' }}</i></span>
          <span><span class="lnk" @click="$router.push('/positive')">处理</span></span>
        </div>
        <div v-if="!risks.length" class="empty-tip">暂无需要确认的阳性结果</div>
      </div>
    </section>

    <div class="foot-note">数据口径：今日 00:00 起，全部来自体检业务表实时统计　|　控制台为院区管理视角，个人待办请到「我的工作台」</div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import request from '@/utils/request'

const kpis = ref([])
const pipe = ref([])
const deptLoad = ref([])
const positiveByDept = ref([])
const risks = ref([])
const trendRef = ref()
let chart = null

const pctTone = (pct) => (pct >= 85 ? 'r' : pct >= 70 ? 'y' : 'g')
const fmt = (n) => Number(n || 0).toLocaleString('zh-CN')

async function loadDashboard() {
  const d = await request.get('/admin/flow/dashboard', { silent: true })
  // KPI
  kpis.value = [
    { k: '今日登记', v: fmt(d.todayRegister), m: `今日到检 <em>${fmt(d.todayArrived)}</em> 人`, tone: 'g' },
    { k: '在检中', v: fmt(d.inExam), m: `已登记未开始 <em>${fmt(d.registered)}</em> 人`, tone: 'b' },
    { k: '待总检', v: fmt(d.waitChief), m: `预总检 <em>${fmt(d.preChief)}</em> · 总检 <em>${fmt(d.chief)}</em>`, tone: 'y' },
    { k: '待总审', v: fmt(d.audit), m: '总检完成后进入总审', tone: 'v' },
    { k: '报告已出', v: fmt(d.reportIssued), m: `可发放 <em>${fmt(d.reportReady)}</em> 份`, tone: 'g' },
    { k: '今日阳性', v: fmt((d.risks || []).length), m: '科室录入结果为阳性', tone: 'r' }
  ]
  // 全链路
  pipe.value = [
    { n: fmt(d.registered), l: '已登记' },
    { n: fmt(d.inExam), l: '在检中' },
    { n: fmt(d.waitChief), l: '待总检', warn: true },
    { n: fmt(d.audit), l: '待总审' },
    { n: fmt(d.reportIssued), l: '报告已出' }
  ]
  // 科室负载
  const loads = (d.deptLoad || []).map((x) => ({ name: x.name, done: Number(x.done || 0) }))
  const max = Math.max(1, ...loads.map((x) => x.done))
  deptLoad.value = loads.map((x) => {
    const pct = Math.round((x.done / max) * 100)
    return { ...x, pct, tone: pctTone(pct) }
  })
  positiveByDept.value = (d.positiveByDept || []).map((x) => ({ name: x.name, count: Number(x.count || 0) }))
  risks.value = (d.risks || []).map((x) => ({ visitNo: x.visitNo || '—', item: x.item || '—', lv: x.lv || '' }))
  // 趋势图
  const t = d.trend || []
  renderChart(t.map((x) => String(x.date || '').slice(5)), t.map((x) => Number(x.reg || 0)), t.map((x) => Number(x.arr || 0)))
}

// S2-P1-2：echarts 体积大，改为首屏渲染后再异步加载，避免阻塞控制台首屏
let echartsLib = null
async function ensureECharts() {
  if (!echartsLib) echartsLib = (await import('@/utils/echarts')).default
  return echartsLib
}

async function renderChart(labels, reg, arr) {
  if (!trendRef.value) return
  const echarts = await ensureECharts()
  if (!chart) chart = echarts.init(trendRef.value)
  chart.setOption({
    grid: { left: 38, right: 18, top: 22, bottom: 28 },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category', boundaryGap: false, data: labels,
      axisLine: { lineStyle: { color: '#e3ebe7' } },
      axisTick: { show: false },
      axisLabel: { color: '#8fa39b', fontSize: 10 }
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: '#eef3f0' } },
      axisLabel: { color: '#8fa39b', fontSize: 10 }
    },
    series: [
      {
        name: '登记', type: 'line', smooth: true, symbolSize: 5, data: reg,
        itemStyle: { color: '#0e8f6e' }, lineStyle: { width: 2.2 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(14,143,110,.22)' },
            { offset: 1, color: 'rgba(14,143,110,0)' }
          ])
        }
      },
      {
        name: '到检', type: 'line', smooth: true, symbolSize: 5, data: arr,
        itemStyle: { color: '#2c7be5' }, lineStyle: { width: 2.2 }
      }
    ]
  }, true)
}

onMounted(async () => {
  await nextTick()
  try {
    await loadDashboard()
  } catch (e) {
    kpis.value = []
    pipe.value = []
    deptLoad.value = []
    positiveByDept.value = []
    risks.value = []
  }
  window.addEventListener('resize', resize)
})
function resize() { chart?.resize() }
onBeforeUnmount(() => { window.removeEventListener('resize', resize); chart?.dispose() })
</script>

<style scoped lang="scss">
.console-page { padding: 16px 20px 30px; max-width: 1500px; }
.cards { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.card { position: relative; background: #fff; border: 1px solid #e3ebe7; border-radius: 8px; padding: 11px 13px 10px; overflow: hidden; }
.card::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: #0e8f6e; }
.card.b::before { background: #2c7be5; }
.card.v::before { background: #6b5bd2; }
.card.y::before { background: #c47b13; }
.card.r::before { background: #c8453f; }
.card .k { font-size: 11.5px; color: #86988f; }
.card .v { font-family: ui-monospace, Menlo, monospace; font-size: 25px; font-weight: 600; margin-top: 3px; color: #22332e; }
.card .m { font-size: 11px; color: #93a49c; margin-top: 3px; }
.card .m :deep(em) { font-style: normal; color: #0a6b54; }
.card .m :deep(em.warn) { color: #b8650f; }
.card .m :deep(em.bad) { color: #b8392f; }

.sec { background: #fff; border: 1px solid #e3ebe7; border-radius: 8px; margin-top: 12px; overflow: hidden; }
.sec-h { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #eef3f0; }
.sec-h h3 { margin: 0; font-size: 13px; font-weight: 600; position: relative; padding-left: 9px; }
.sec-h h3::before { content: ''; position: absolute; left: 0; top: 3px; bottom: 3px; width: 3px; border-radius: 2px; background: #0e8f6e; }
.sec-h .tip { font-size: 11px; color: #a8b7b0; }
.sec-h .more { margin-left: auto; font-size: 11.5px; color: #0e8f6e; cursor: pointer; }
.sec-b { padding: 13px; }
.empty-tip { padding: 14px 4px; font-size: 12px; color: #9aa9a2; text-align: center; }

.pipe { display: flex; align-items: center; gap: 8px; }
.pipe .st { flex: 1; text-align: center; border: 1px solid #e3ebe7; border-radius: 6px; padding: 10px 6px; background: #fbfdfc; }
.pipe .st.warn { background: #fdf6ea; border-color: #f6e4c6; }
.pipe .st .n { font-family: ui-monospace, Menlo, monospace; font-size: 20px; font-weight: 600; }
.pipe .st.warn .n { color: #b8650f; }
.pipe .st .l { font-size: 10.5px; color: #86988f; margin-top: 2px; }
.pipe .ar { color: #c7d5cf; font-size: 16px; }

.legend { margin-left: auto; display: flex; gap: 12px; font-size: 11px; color: #6b8079; }
.legend span { display: inline-flex; align-items: center; gap: 5px; }
.legend i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }
.chart { height: 200px; }

.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.load { display: flex; flex-direction: column; gap: 9px; }
.ld { display: grid; grid-template-columns: 66px 1fr 68px; align-items: center; gap: 10px; font-size: 12px; }
.ld .nm { color: #4d635c; }
.ld .num { font-family: ui-monospace, Menlo, monospace; font-size: 11px; color: #86988f; text-align: right; }
.bar { height: 8px; border-radius: 4px; background: #eef4f1; overflow: hidden; }
.bar i { display: block; height: 100%; border-radius: 4px; background: #0e8f6e; }
.bar i.y { background: #c47b13; }
.bar i.r { background: #c8453f; }

.queue { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.queue .q { border: 1px solid #e3ebe7; border-radius: 6px; padding: 8px 9px; background: #fbfdfc; }
.queue .q .nm { font-size: 11.5px; color: #4d635c; }
.queue .q .n { font-family: ui-monospace, Menlo, monospace; font-size: 17px; font-weight: 600; margin-top: 2px; }
.queue .q .n small { font-size: 10px; color: #86988f; font-weight: 400; margin-left: 3px; }
.suggest { margin-top: 11px; padding: 9px 10px; border: 1px dashed #d8e9e1; border-radius: 6px; background: #fbfdfc; font-size: 11.5px; color: #6b8079; }
.suggest b { color: #0a6b54; }

.tbl { display: flex; flex-direction: column; }
.tbl .tr { display: grid; grid-template-columns: 1.1fr 2fr .8fr .6fr; gap: 10px; align-items: center; padding: 9px 13px; border-bottom: 1px solid #eef3f0; font-size: 12.5px; }
.tbl .tr.th { color: #86988f; font-size: 11.5px; background: #fbfdfc; }
.tbl .tr:last-child { border-bottom: 0; }
.tg { font-style: normal; font-size: 10.5px; padding: 2px 6px; border-radius: 3px; }
.tg.r { background: #fdeceb; color: #b8392f; }
.tg.y { background: #fdf6ea; color: #a8650f; }
.lnk { color: #0e8f6e; cursor: pointer; }
.foot-note { margin-top: 12px; font-size: 11px; color: #a8b7b0; }
@media (max-width: 1280px) {
  .cards { grid-template-columns: repeat(3, 1fr); }
  .grid2 { grid-template-columns: 1fr; }
}
</style>
