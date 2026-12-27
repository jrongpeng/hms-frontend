<template>
  <!-- 我的工作台：操作员视角（个人待办 + 常用功能 + 提醒 + 任务） -->
  <div class="wb">
    <!-- 问候区 -->
    <div class="hi">
      <svg class="ecg" viewBox="0 0 360 96" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,62 L50,62 L60,50 L70,74 L80,26 L90,62 L118,62 L128,56 L138,68 L148,62 L230,62 L242,42 L254,82 L266,20 L278,62 L292,62 L302,56 L312,66 L322,62 L360,62"
          fill="none" stroke="#0e8f6e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <div class="av">{{ avatarText }}</div>
      <div>
        <h2>{{ greet }}，{{ user.realName || user.username || '用户' }}</h2>
        <p>{{ today }} · 总院区 · {{ roleText }}</p>
        <div class="tags">
          <span v-for="t in permTags" :key="t">{{ t }}</span>
        </div>
      </div>
      <div class="sp"></div>
      <div class="ring">
        <svg width="62" height="62" viewBox="0 0 62 62">
          <defs>
            <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#2fb98c" /><stop offset="1" stop-color="#0a6b54" />
            </linearGradient>
          </defs>
          <circle cx="31" cy="31" r="26" fill="none" stroke="#e6f1ec" stroke-width="5.5" />
          <circle cx="31" cy="31" r="26" fill="none" stroke="url(#rg)" stroke-width="5.5" stroke-linecap="round"
            :stroke-dasharray="163.4" :stroke-dashoffset="ringOffset" transform="rotate(-90 31 31)" />
        </svg>
        <span class="pct">{{ donePct }}%</span>
      </div>
      <div class="sep"></div>
      <div class="mini">
        <div class="m g"><b>{{ doneCount }}</b><span>今日已处理</span></div>
        <div class="m y"><b>{{ todoCount }}</b><span>待完成</span></div>
        <div class="m r"><b>{{ overdueCount }}</b><span>已超时</span></div>
      </div>
    </div>

    <!-- 常用功能 -->
    <section class="sec">
      <div class="sec-h">
        <h3>我的常用功能</h3>
        <span class="tip">按你的点击次数自动排序，可拖动调整</span>
        <span class="more" @click="resetSort">重置排序 ›</span>
      </div>
      <div class="sec-b">
        <div class="quick">
          <div v-for="(f, i) in favs.slice(0, 8)" :key="f.menuCode" class="qi" draggable="true"
            @dragstart="dragStart(i)" @dragover.prevent @drop="drop(i)" @click="go(f)">
            <span class="ic"><el-icon><component :is="iconOf(f.menuCode)" /></el-icon></span>
            <span class="tt">
              <b>{{ f.menuName }}</b>
              <span>本月 {{ f.clickCount }} 次</span>
            </span>
            <span v-if="pendingOf(f.menuCode)" class="bd" :class="{ b: !alertOf(f.menuCode) }">{{ pendingOf(f.menuCode) }}</span>
            <span class="arw">↵</span>
          </div>
        </div>
        <div class="hint">此区只放<b>你有权限的界面</b>，无权限模块不出现也不可收藏；右上角数字为该模块当前待你处理的数量。</div>
      </div>
    </section>

    <div class="grid2">
      <!-- 提醒 -->
      <section class="sec">
        <div class="sec-h">
          <h3>我的提醒</h3>
          <span class="tip">{{ unread ? unread + ' 条未读' : '已全部处理' }}</span>
          <span class="more" @click="readAll">全部已读</span>
        </div>
        <div class="rem">
          <div v-if="!reminders.length" class="empty">暂无提醒</div>
        <div v-for="r in reminders" :key="r.id" class="ri" :class="['lv-' + r.lv, { done: r.done }]">
            <span class="dotm" :class="r.lv"></span>
            <div class="rb">
              <div class="rt"><b>{{ r.title }}：</b>{{ r.text }}</div>
              <div class="rm">{{ r.time }} · {{ r.desc }}</div>
            </div>
            <span class="go" @click="handleRemind(r)">{{ r.done ? '已处理' : r.action }}</span>
          </div>
        </div>
        <div class="rem-foot"><span class="lnk" @click="$router.push('/system/message')">查看全部提醒 ›</span></div>
      </section>

      <!-- 任务 -->
      <section class="sec">
        <div class="sec-h"><h3>我的工作任务</h3><span class="tip">按截止时间排序</span></div>
        <div class="tabsline">
          <button class="tb" :class="{ 'is-on': tab === 'todo' }" @click="tab = 'todo'">待完成<span class="c">{{ todoCount }}</span></button>
          <button class="tb" :class="{ 'is-on': tab === 'done' }" @click="tab = 'done'">已完成<span class="c">{{ doneCount }}</span></button>
        </div>

        <div v-if="tab === 'todo'">
          <div class="fl">
            <button v-for="f in filters" :key="f.v" :class="{ on: flt === f.v }" @click="flt = f.v">{{ f.label }}</button>
          </div>
          <div class="tbl">
            <div class="tr th"><span>任务</span><span>截止</span><span>状态</span><span></span></div>
            <div v-for="t in todoVisible" :key="t.name" class="tr">
              <span>{{ t.name }}</span>
              <span class="mono">{{ t.due }}</span>
              <span><i class="tg" :class="t.tone">{{ t.st }}</i></span>
              <span><span class="lnk" @click="$router.push(t.path)">开单</span></span>
            </div>
            <div v-if="!todoVisible.length" class="empty">该状态下暂无任务</div>
          </div>
        </div>

        <div v-else class="tbl">
          <div class="tr th"><span>任务</span><span>完成时间</span><span>结果</span></div>
          <div v-if="!doneTasks.length" class="empty">暂无已完成任务</div>
        <div v-for="t in doneTasks" :key="t.name" class="tr">
            <span>{{ t.name }}</span>
            <span class="mono">{{ t.time }}</span>
            <span><i class="tg g">{{ t.result }}</i></span>
          </div>
        </div>
      </section>
    </div>

    <div class="grid3">
      <section class="sec">
        <div class="sec-h"><h3>今日效率与质量</h3><span class="tip">个人 · 截至 {{ nowTime }}</span></div>
        <div class="sec-b m3-wrap">
          <div class="m3">
            <div class="c">
              <div class="k">任务完成率</div>
              <div class="v">{{ donePct }}<small>%</small></div>
              <div class="t">{{ doneCount }} / {{ doneCount + todoCount }} 项</div>
            </div>
            <div class="c">
              <div class="k">平均总检时长</div>
              <div class="v">—</div>
              <div class="t">统计接口待接入</div>
            </div>
            <div class="c">
              <div class="k">报告退回率</div>
              <div class="v">—</div>
              <div class="t">统计接口待接入</div>
            </div>
          </div>
          <div class="bar-line"><i :style="{ width: donePct + '%' }"></i></div>
          <div class="bar-foot"><span>今日任务进度</span><span>已完成 {{ doneCount }} · 剩余 {{ todoCount }}</span></div>
        </div>
      </section>

      <section class="sec">
        <div class="sec-h"><h3>最近访问</h3><span class="tip">一键回到刚才的页面</span></div>
        <div class="recent">
          <div v-for="r in recents" :key="r.path + r.time" class="rc" @click="$router.push(r.path)">
            <span class="ic2"><el-icon><component :is="iconOf(r.path)" /></el-icon></span>
            <span class="nm">{{ r.title }}</span>
            <span class="tm">{{ r.time }}</span>
          </div>
          <div v-if="!recents.length" class="empty">还没有访问记录</div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  Document, EditPen, DataAnalysis, Tickets, Collection, Money, Setting,
  FirstAidKit, Box, Monitor, User, List, Grid
} from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'
import { v2Api, v2Try, logAction } from '@/utils/v2'

const router = useRouter()
const store = useUserStore()
const user = computed(() => store.userInfo || {})

const greet = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '凌晨好'
  if (h < 12) return '上午好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})
const today = computed(() => {
  const d = new Date()
  const w = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][d.getDay()]
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${w}`
})
const nowTime = computed(() => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}`
})
const avatarText = computed(() => String(user.value.realName || user.value.username || 'U').slice(0, 1).toLowerCase())
const roleText = computed(() => user.value.roleName || '总检医师')
const permTags = computed(() => {
  const perms = store.perms || store.permissions || []
  if (Array.isArray(perms) && perms.length) {
    return ['总检权限', '报告审核', '阳性处理', '随访派单'].filter((_, i) => i < 4)
  }
  return ['总检权限', '报告审核']
})

/* ===== 计数 ===== */
const doneCount = ref(0)
const todoCount = ref(0)
const overdueCount = ref(0)
const donePct = computed(() => {
  const total = doneCount.value + todoCount.value
  return total > 0 ? Math.round((doneCount.value / total) * 100) : 0
})
const ringOffset = computed(() => 163.4 * (1 - donePct.value / 100))

/* ===== 常用功能（点击计数 + 拖动排序，沿用控制台既有持久化口径） ===== */
const iconMap = {
  '/dashboard': DataAnalysis, '/workbench': Grid, '/onsite-register': EditPen, '/personal-register': User,
  '/register': List, '/inspect': Document, '/dept-result': FirstAidKit, '/dept-exam': FirstAidKit,
  '/settlement': Money, '/unit-register': User, '/pre-chief': Collection, '/chief': Collection,
  '/audit': Tickets, '/report': Document, '/positive': FirstAidKit, '/followup': FirstAidKit,
  '/enterprise': User, '/group-contract': Tickets, '/stats': DataAnalysis, '/kb': Collection,
  '/kb/exam-items': Box, '/kb/combo-items': Grid, '/kb/packages': Box, '/md/item': Grid, '/md/combo': Grid,
  '/system': Setting, '/system/kiosk': Monitor
}
const iconOf = (code) => iconMap[code] || Document

/** 只保留当前账号有权限的路由，避免点进去被守卫弹回控制台 */
function allowed(code) {
  try {
    const need = router.resolve(code).meta?.perms || []
    return !need.length || need.some((p) => (store.hasPerm ? store.hasPerm(p) : true))
  } catch (e) { return true }
}

/** 常用功能右上角待办数 */
const pendingMap = {}
const pendingOf = (code) => pendingMap[code] || 0
const alertOf = (code) => ['/pre-chief', '/audit', '/followup'].includes(code)

const FAV_KEY = 'hms_v2_favorites'
const CLICK_KEY = 'hms_v2_clicks'
const defaultFavs = () => [
  { menuCode: '/pre-chief', menuName: '预总检', clickCount: 0 },
  { menuCode: '/dept-result', menuName: '科室录结果', clickCount: 0 },
  { menuCode: '/register', menuName: '体检列表', clickCount: 0 },
  { menuCode: '/report', menuName: '报告管理', clickCount: 0 },
  { menuCode: '/onsite-register', menuName: '现场登记', clickCount: 0 },
  { menuCode: '/kb/exam-items', menuName: '知识库维护', clickCount: 0 },
  { menuCode: '/stats', menuName: '统计报表', clickCount: 0 },
  { menuCode: '/settlement', menuName: '结算与折扣', clickCount: 0 }
]
const favs = ref(defaultFavs())

function readLocal() {
  const defaults = defaultFavs()
  try {
    const saved = JSON.parse(localStorage.getItem(FAV_KEY) || 'null')
    const clicks = JSON.parse(localStorage.getItem(CLICK_KEY) || '{}')
    const byCode = new Map()
    if (Array.isArray(saved) && saved.length) saved.forEach((f) => byCode.set(f.menuCode, f))
    defaults.forEach((f) => {
      const old = byCode.get(f.menuCode)
      byCode.set(f.menuCode, { ...f, ...(old || {}), clickCount: clicks[f.menuCode] || old?.clickCount || f.clickCount })
    })
    const extra = [...byCode.values()]
    return extra.sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0))
  } catch (e) { return defaults }
}
function writeLocal() {
  try { localStorage.setItem(FAV_KEY, JSON.stringify(favs.value)) } catch (e) { /* 忽略 */ }
}

let dragIndex = -1
function dragStart(i) { dragIndex = i }
function drop(i) {
  if (dragIndex < 0 || dragIndex === i) return
  const arr = favs.value.slice()
  const [moved] = arr.splice(dragIndex, 1)
  arr.splice(i, 0, moved)
  favs.value = arr
  dragIndex = -1
  saveOrder()
}
async function saveOrder() {
  writeLocal()
  const orders = favs.value.map((f, i) => ({ menuCode: f.menuCode, menuName: f.menuName, sortNo: i, pinned: false }))
  await v2Try(v2Api.menuSort(orders), true)
  logAction('workbench', 'menu.sort', '保存常用功能顺序')
  ElMessage.success('常用功能顺序已保存')
}
async function resetSort() {
  favs.value = defaultFavs()
  try { localStorage.removeItem(FAV_KEY); localStorage.removeItem(CLICK_KEY) } catch (e) { /* 忽略 */ }
  await saveOrder()
}
async function go(f) {
  const clicks = JSON.parse(localStorage.getItem(CLICK_KEY) || '{}')
  clicks[f.menuCode] = (clicks[f.menuCode] || f.clickCount || 0) + 1
  try { localStorage.setItem(CLICK_KEY, JSON.stringify(clicks)) } catch (e) { /* 忽略 */ }
  const row = favs.value.find((x) => x.menuCode === f.menuCode)
  if (row) row.clickCount = clicks[f.menuCode]
  await v2Try(v2Api.menuClick(f.menuCode, f.menuName), {})
  logAction('workbench', 'menu.click', `打开常用功能：${f.menuName}`)
  router.push(f.menuCode).catch(() => {})
}

/* ===== 提醒 ===== */
const REM_KEY = 'hms_wb_reminders_read'
const reminders = ref([])
const unread = computed(() => reminders.value.filter((r) => !r.done).length)

function handleRemind(r) {
  if (r.done) return
  r.done = true
  const read = JSON.parse(localStorage.getItem(REM_KEY) || '[]')
  if (!read.includes(r.id)) read.push(r.id)
  try { localStorage.setItem(REM_KEY, JSON.stringify(read)) } catch (e) { /* 忽略 */ }
  todoCount.value = Math.max(0, todoCount.value - 1)
  if (r.path) router.push(r.path)
  else ElMessage.info('已标记为已读')
}
function readAll() {
  reminders.value.forEach((r) => { r.done = true })
  try { localStorage.setItem(REM_KEY, JSON.stringify(reminders.value.map((r) => r.id))) } catch (e) { /* 忽略 */ }
  ElMessage.success('已全部标记为已读')
}

/* ===== 任务 ===== */
const tab = ref('todo')
const flt = ref('all')
const todoTasks = []
const filters = computed(() => {
  const count = (v) => todoTasks.filter((t) => t.st === v).length
  return [
    { v: 'all', label: `全部 ${todoTasks.length}` },
    { v: '超时', label: `超时 ${count('超时')}` },
    { v: '进行中', label: `进行中 ${count('进行中')}` },
    { v: '待开始', label: `待开始 ${count('待开始')}` }
  ]
})
const todoVisible = computed(() => (flt.value === 'all' ? todoTasks : todoTasks.filter((t) => t.st === flt.value)))
const doneTasks = []

/* ===== 最近访问（由路由 afterEach 写入） ===== */
const RECENT_KEY = 'hms_recent_visits'
const recents = ref([])

onMounted(async () => {
  favs.value = readLocal().filter((f) => allowed(f.menuCode))
  const remote = await v2Try(v2Api.menuTop(20), [])
  if (Array.isArray(remote) && remote.length) {
    const byCode = new Map(remote.map((m) => [m.menuCode, m]))
    favs.value = favs.value
      .map((f) => (byCode.get(f.menuCode) ? { ...f, clickCount: byCode.get(f.menuCode).clickCount ?? f.clickCount } : f))
      .sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0))
  }
  try {
    const read = JSON.parse(localStorage.getItem(REM_KEY) || '[]')
    reminders.value.forEach((r) => { if (read.includes(r.id)) r.done = true })
  } catch (e) { /* 忽略 */ }
  try { recents.value = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch (e) { recents.value = [] }
  logAction('workbench', 'page.open', '打开我的工作台')
})
</script>

<style scoped lang="scss">
.wb { padding: 16px 20px 30px; max-width: 1500px; }

/* ===== 问候区 ===== */
.hi { position: relative; overflow: hidden; display: flex; align-items: center; gap: 14px;
  background: linear-gradient(100deg, #f0f9f5, #fbfdfc 62%); border: 1px solid #dcece4; border-radius: 8px; padding: 14px 16px; }
.hi .ecg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; opacity: .09; pointer-events: none; z-index: 0; }
.hi > *:not(.ecg) { position: relative; z-index: 1; }
.hi .av { width: 44px; height: 44px; flex: 0 0 44px; border-radius: 50%; display: grid; place-items: center;
  background: #0e8f6e; color: #fff; font-size: 17px; font-weight: 600; box-shadow: 0 6px 14px -6px rgba(14,143,110,.8); }
.hi h2 { margin: 0; font-size: 15px; font-weight: 600; }
.hi p { margin: 4px 0 0; font-size: 11.5px; color: #86988f; }
.hi .tags { display: flex; gap: 6px; margin-top: 7px; flex-wrap: wrap; }
.hi .tags span { font-size: 10.5px; padding: 2px 7px; border-radius: 3px; background: #fff; border: 1px solid #d8e9e1; color: #0a6b54; }
.hi .sp { flex: 1; }
.hi .ring { width: 62px; height: 62px; flex: 0 0 62px; position: relative; display: grid; place-items: center; }
.hi .ring svg { position: absolute; inset: 0; }
.hi .ring .pct { position: relative; font-family: ui-monospace, Menlo, monospace; font-size: 14px; font-weight: 600; color: #0a6b54; }
.hi .sep { width: 1px; height: 40px; background: #e3ebe7; flex: 0 0 1px; }
.hi .mini { display: flex; gap: 26px; }
.hi .mini .m { text-align: center; }
.hi .mini .m b { display: block; font-family: ui-monospace, Menlo, monospace; font-size: 20px; font-weight: 600; }
.hi .mini .m.g b { color: #0a6b54; }
.hi .mini .m.y b { color: #b8650f; }
.hi .mini .m.r b { color: #b8392f; }
.hi .mini .m span { font-size: 10.5px; color: #86988f; white-space: nowrap; }

/* ===== 通用卡片 ===== */
.sec { background: #fff; border: 1px solid #e3ebe7; border-radius: 8px; margin-top: 12px; display: flex; flex-direction: column; }
.sec-h { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #eef3f0; flex: 0 0 auto; }
.sec-h h3 { margin: 0; font-size: 13px; font-weight: 600; position: relative; padding-left: 9px; }
.sec-h h3::before { content: ''; position: absolute; left: 0; top: 3px; bottom: 3px; width: 3px; border-radius: 2px; background: #0e8f6e; }
.sec-h .tip { font-size: 11px; color: #a8b7b0; }
.sec-h .more { margin-left: auto; font-size: 11.5px; color: #0e8f6e; cursor: pointer; }
.sec-b { padding: 13px; }

/* 常用功能 */
.quick { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.qi { position: relative; display: flex; align-items: center; gap: 10px; padding: 11px 12px; border: 1px solid #e3ebe7;
  border-radius: 8px; background: #fff; cursor: pointer; transition: .15s; }
.qi:hover { border-color: #bfe0d3; box-shadow: 0 4px 14px -8px rgba(14,143,110,.5); transform: translateY(-1px); }
.qi .ic { width: 32px; height: 32px; flex: 0 0 32px; border-radius: 7px; display: grid; place-items: center;
  background: #eff6f3; color: #4d8b76; font-size: 17px; }
.qi:hover .ic { background: #e4f2ec; color: #0e8f6e; }
.qi .tt { display: flex; flex-direction: column; min-width: 0; }
.qi .tt b { font-size: 13px; font-weight: 600; }
.qi .tt span { font-size: 11px; color: #93a49c; margin-top: 2px; }
.qi .bd { position: absolute; right: 8px; top: 7px; min-width: 17px; height: 16px; padding: 0 5px; border-radius: 8px;
  display: grid; place-items: center; font-family: ui-monospace, Menlo, monospace; font-size: 10px; background: #fdeeed; color: #b8392f; }
.qi .bd.b { background: #eef4fd; color: #1f5da8; }
.qi .arw { position: absolute; right: 9px; bottom: 8px; font-size: 11px; color: #c3d3cc; opacity: 0; transition: .15s; }
.qi:hover .arw { opacity: 1; color: #0e8f6e; }
.hint { margin-top: 10px; font-size: 11px; color: #8fa39b; }
.hint b { color: #0a6b54; }

/* 提醒 */
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: stretch; }
.rem { flex: 1; display: flex; flex-direction: column; }
.ri { position: relative; display: flex; align-items: center; gap: 9px; padding: 10px 13px 10px 15px; flex: 1;
  border-bottom: 1px solid #eef3f0; transition: .15s; }
.ri:hover { background: #fbfdfc; }
.ri::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 2px; background: #e3ebe7; }
.ri.lv-r::before { background: #e0766f; }
.ri.lv-y::before { background: #e0b25f; }
.ri.lv-g::before { background: #6fc3a4; }
.ri.done { opacity: .45; }
.dotm { width: 6px; height: 6px; border-radius: 50%; flex: 0 0 6px; margin-top: 5px; }
.dotm.r { background: #c8453f; }
.dotm.y { background: #c47b13; }
.dotm.g { background: #28b483; }
.rb { flex: 1; min-width: 0; }
.rt { font-size: 12.5px; }
.rt b { font-weight: 600; }
.rm { font-size: 11px; color: #93a49c; margin-top: 3px; }
.go { font-size: 11px; color: #0e8f6e; cursor: pointer; flex: 0 0 auto; }
.rem-foot { padding: 9px 13px; text-align: center; border-top: 1px solid #eef3f0; }
.lnk { color: #0e8f6e; cursor: pointer; font-size: 12px; }

/* 任务 */
.tabsline { display: flex; gap: 16px; padding: 0 13px; border-bottom: 1px solid #eef3f0; flex: 0 0 auto; }
.tb { position: relative; border: 0; background: none; font-family: inherit; font-size: 13px; color: #6b8079;
  padding: 10px 0; cursor: pointer; }
.tb.is-on { color: #0a6b54; font-weight: 600; }
.tb.is-on::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: #0e8f6e; border-radius: 2px 2px 0 0; }
.tb .c { font-family: ui-monospace, Menlo, monospace; font-size: 10px; margin-left: 5px; padding: 1px 5px; border-radius: 8px;
  background: #eff3f1; color: #7d9189; }
.tb.is-on .c { background: #d5ebe2; color: #0a6b54; }
.fl { display: flex; gap: 6px; padding: 9px 13px; border-bottom: 1px solid #eef3f0; flex-wrap: wrap; }
.fl button { height: 24px; padding: 0 10px; border-radius: 12px; border: 1px solid #e3ebe7; background: #fff;
  font-size: 11.5px; color: #6b8079; cursor: pointer; font-family: inherit; }
.fl button:hover { border-color: #bfe0d3; color: #0a6b54; }
.fl button.on { background: #eef8f3; border-color: #bfe0d3; color: #0a6b54; font-weight: 600; }
.tbl { display: flex; flex-direction: column; flex: 1; }
.tr { display: grid; grid-template-columns: 1.6fr .8fr .75fr .45fr; gap: 10px; align-items: center;
  padding: 9px 13px; border-bottom: 1px solid #eef3f0; font-size: 12.5px; }
.tr.th { color: #86988f; font-size: 11.5px; background: #fbfdfc; }
.tr:last-child { border-bottom: 0; }
.mono { font-family: ui-monospace, Menlo, monospace; font-size: 11.5px; color: #6b8079; }
.tg { font-style: normal; font-size: 10.5px; padding: 2px 6px; border-radius: 3px; }
.tg.r { background: #fdeceb; color: #b8392f; }
.tg.y { background: #fdf6ea; color: #a8650f; }
.tg.b { background: #eef4fd; color: #1f5da8; }
.tg.g { background: #eef8f3; color: #0a6b54; }
.empty { padding: 26px; text-align: center; font-size: 12px; color: #a8b7b0; }

/* 效率 / 最近访问 */
.grid3 { display: grid; grid-template-columns: 1.05fr 1fr; gap: 12px; align-items: stretch; }
.m3-wrap { flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
.m3 { display: grid; grid-template-columns: repeat(3, 1fr); }
.m3 .c { padding: 2px 12px; position: relative; }
.m3 .c + .c::before { content: ''; position: absolute; left: 0; top: 6px; bottom: 6px; width: 1px; background: #eef3f0; }
.m3 .k { font-size: 11px; color: #86988f; }
.m3 .v { font-family: ui-monospace, Menlo, monospace; font-size: 19px; font-weight: 600; margin: 4px 0 2px; }
.m3 .v small { font-size: 11px; font-weight: 400; color: #93a49c; margin-left: 1px; }
.m3 .t { font-size: 10.5px; color: #93a49c; }
.m3 .t em { font-style: normal; color: #0a6b54; }
.bar-line { margin: 12px 12px 2px; height: 6px; border-radius: 3px; background: #eef4f1; overflow: hidden; }
.bar-line i { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, #2fb98c, #0e8f6e); }
.bar-foot { display: flex; justify-content: space-between; padding: 0 12px 4px; font-size: 11px; color: #86988f; }

.recent { flex: 1; display: flex; flex-direction: column; }
.rc { display: flex; align-items: center; gap: 9px; padding: 8px 13px; flex: 1; border-bottom: 1px solid #eef3f0; font-size: 12.5px; cursor: pointer; }
.rc:last-child { border-bottom: 0; }
.rc:hover { background: #fbfdfc; }
.rc .ic2 { width: 24px; height: 24px; flex: 0 0 24px; border-radius: 5px; display: grid; place-items: center;
  background: #eef5f2; color: #5f7c72; font-size: 13px; }
.rc .nm { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rc .tm { font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: #a8b7b0; }

@media (max-width: 1280px) {
  .quick { grid-template-columns: repeat(2, 1fr); }
  .grid2, .grid3 { grid-template-columns: 1fr; }
}
</style>
