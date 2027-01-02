<template>
  <!-- 外壳：白底医疗绿侧栏（展开 240 / 收起 68），主区顶栏 + 独立滚动 -->
  <div class="app" :class="{ 'is-collapsed': collapsed }">
    <aside class="side">
      <div class="brand">
        <span class="logo">
          <img src="/logo-mark.png" alt="智能体检" />
        </span>
        <div class="bt">
          <div class="t">智能体检管理系统</div>
          <div class="s">SMART HEALTH CHECK</div>
        </div>
      </div>

      <div class="org" @click="onOrg">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5" /></svg>
        <span><b>总院区</b></span>
        <svg class="cv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6" /></svg>
      </div>

      <div class="search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input v-model="q" placeholder="搜索功能菜单" />
      </div>

      <nav class="nav">
        <template v-if="q">
          <button v-for="m in searchHits" :key="m.path" class="row" :class="{ 'is-active': route.path === m.path }"
            :data-title="m.title" @click="goPath(m.path)">
            <span class="ico"><el-icon><component :is="m.icon || Document" /></el-icon></span>
            <span class="label">{{ m.title }}</span>
          </button>
          <div v-if="!searchHits.length" class="no-hit">没有匹配的菜单</div>
        </template>

        <template v-for="m in menus" :key="m.path || m.title">
          <!-- 单页菜单：一级直接用原菜单名 -->
          <button v-if="!m.children" class="row" :class="{ 'is-active': route.path === m.path }"
            :data-title="m.title" @click="goPath(m.path)">
            <span class="ico">
              <img v-if="customIcons[m.path]?.iconPath" :src="customIcons[m.path].iconPath" class="menu-custom-icon" alt="" />
              <el-icon v-else><component :is="m.icon || Document" /></el-icon>
            </span>
            <span class="label">{{ m.title }}</span>
            <span v-if="badgeOf(m.path || m.title)" class="badge" :class="{ alert: badgeAlert(m.path) }">{{ badgeOf(m.path || m.title) }}</span>
          </button>
          <!-- 有子菜单的分组：一级仍是原分组名，点击展开 -->
          <template v-else>
            <button class="row" :class="{ 'is-active': isGroupOn(m) }" :data-title="m.title" @click="toggleSub(m.title)">
              <span class="ico"><el-icon><component :is="m.icon || Document" /></el-icon></span>
              <span class="label">{{ m.title }}</span>
              <span v-if="badgeOf(m.title)" class="badge alert">{{ badgeOf(m.title) }}</span>
              <svg class="cv" :class="{ 'is-open': openSubs[m.title] }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div class="sub" :class="{ 'is-open': openSubs[m.title] }">
              <button v-for="c in m.children" :key="c.path" :class="{ 'is-on': route.path === c.path }" @click="goPath(c.path)">
                <i></i>{{ c.title }}
                <span v-if="badgeOf(c.path)" class="mini-badge">{{ badgeOf(c.path) }}</span>
              </button>
            </div>
          </template>
        </template>
      </nav>

      <div class="foot">
        <div v-if="todoCount > 0" class="alert" @click="router.push('/workbench')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
          <span class="txt">待处理 <b>{{ todoCount }}</b> 项 · <b>{{ overdueCount }}</b> 项超时</span>
          <span class="go">去处理</span>
        </div>
        <el-dropdown trigger="click" @command="onUserCommand">
          <div class="user">
            <span class="avatar">{{ avatarText }}</span>
            <div class="meta">
              <div class="n">{{ user.realName || user.username || '用户' }}</div>
              <div class="r">总院区 · {{ roleText }}</div>
            </div>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="password">修改密码</el-dropdown-item>
              <el-dropdown-item command="icon">自定义菜单图标</el-dropdown-item>
              <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </aside>

    <main class="main">
      <header class="bar">
        <button class="tog" :title="`收起/展开侧栏（${persistLabel}）`" @click="toggleCollapse">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h10M4 18h16" /></svg>
        </button>
        <TopRouteTabs class="header-tabs" />
        <span v-if="route.meta && route.meta.demo" class="chip demo-chip" title="这是排版原型/演示页，正式发布时由系统参数 demo.visible 统一隐藏">
          演示
        </span>
        <button class="tog refresh-btn" :title="`刷新当前界面`" @click="refreshCurrent">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" /></svg>
        </button>
        <span class="chip net-chip" :class="offlineState.cls" :title="`本地待同步 ${offlineCount} 条，失败 ${offlineFail} 条`">
          <i></i>{{ offlineState.text }}
        </span>
        <button v-if="offlineList.length" class="sync-btn" :disabled="offlineSyncing" @click="syncOfflineNow">
          {{ offlineSyncing ? '同步中…' : '立即同步' }}
        </button>
        <button v-if="offlineFail" class="sync-btn bad" @click="retryOfflineNow">重试失败</button>
        <MessageCenter />
      </header>

      <!-- 系统提示栏：阳性待处理提醒（抽屉关闭后显示红色滚动提示卡片，点击重新弹出抽屉） -->
      <PositiveNoticeStack />

      <div class="scroll">
        <router-view v-slot="{ Component, route: viewRoute }">
          <keep-alive v-if="isCached(viewRoute)" :include="keepAliveIncludes" :max="30">
            <component :is="Component" :key="cacheKeyOfRoute(viewRoute) + '_' + refreshTick" />
          </keep-alive>
          <component v-else :is="Component" :key="cacheKeyOfRoute(viewRoute) + '_' + refreshTick" />
        </router-view>
      </div>
    </main>

    <!-- 全局文本框清空按钮：给所有普通文本输入框注入框内 × -->
    <ClearSuffix />
  </div>

  <!-- 智能客服：悬浮球 + 右侧抽屉（iframe 复用 /prototypes/assistant-bot-panel.html，首次打开才加载）
       悬浮球显示/隐藏由系统参数 ui.ai.float.show 控制；可拖动到任意位置（双击复位） -->
  <button v-if="aiFabShow" v-show="!aiOpen" class="ai-fab" :class="{ 'is-drag': fabDragging }" :style="fabStyle"
    title="智能客服：问卷选套餐 · 操作指南 · 主检判读 · 报告排障（可拖动，双击复位）"
    @pointerdown="fabDown" @click="fabClick" @dblclick="fabReset">
    <span class="ai-pulse"></span>
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-4.2 3.4c-.5.4-.8.1-.8-.4V5.5Z" stroke="#fff" stroke-width="1.7" stroke-linejoin="round" />
      <circle cx="9" cy="9.5" r="1.05" fill="#fff" /><circle cx="12.5" cy="9.5" r="1.05" fill="#fff" /><circle cx="16" cy="9.5" r="1.05" fill="#fff" />
    </svg>
    <span class="ai-tip">智能客服</span>
  </button>

  <aside v-if="aiOpen" class="ai-drawer">
      <header class="ai-hd">
        <span class="ai-logo">检</span>
        <div class="ai-tt">
          <b>体检助手 · 智能客服</b>
          <span>问卷推荐套餐 · 操作指南 · 主检判读 · 报告排障</span>
        </div>
        <button class="ai-x" title="关闭（Esc）" @click="aiOpen = false">✕</button>
      </header>
      <iframe v-if="aiLoaded" class="ai-frame" src="/prototypes/assistant-bot-panel.html" title="体检助手"></iframe>
  </aside>

  <!-- 自定义图标配置：内置图标库与后台上传图标并存 -->
  <el-dialog v-model="iconDlg" title="自定义菜单图标" width="460px">
    <el-form label-width="110px">
      <el-form-item label="菜单">
        <el-select v-model="iconForm.menuCode" style="width:100%">
          <el-option v-for="m in flatMenus" :key="m.path" :label="m.title" :value="m.path" />
        </el-select>
      </el-form-item>
      <el-form-item label="图标类型">
        <el-radio-group v-model="iconForm.iconType">
          <el-radio :value="1">内置图标</el-radio>
          <el-radio :value="2">自定义上传</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="图标路径">
        <el-input v-model="iconForm.iconPath" placeholder="填写图标文件 URL 或 data URI" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="iconDlg = false">取消</el-button>
      <el-button type="primary" @click="saveCustomIcon">保存</el-button>
    </template>
  </el-dialog>

  <!-- 修改密码：初始账号 123456 登录后自行修改 -->
  <el-dialog v-model="pwdDlg" title="修改密码" width="420px" :close-on-click-modal="false">
    <el-form :model="pwdForm" label-width="100px">
      <el-form-item label="原密码"><el-input v-model="pwdForm.oldPassword" type="password" show-password placeholder="请输入原密码" /></el-form-item>
      <el-form-item label="新密码"><el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="6-32 位新密码" /></el-form-item>
      <el-form-item label="确认新密码"><el-input v-model="pwdForm.confirmPassword" type="password" show-password placeholder="再次输入新密码" @keyup.enter="submitPwd" /></el-form-item>
      <el-alert type="info" :closable="false" show-icon title="初始密码为 123456，建议首次登录后立即修改" />
    </el-form>
    <template #footer>
      <el-button @click="pwdDlg = false">取消</el-button>
      <el-button type="primary" :loading="pwdSaving" @click="submitPwd">确认修改</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Document, EditPen, Money, DataAnalysis, Tickets, Collection,
  Setting, FirstAidKit, Box, Grid, Monitor, User, List, Bell, Headset, Printer, Warning, Calendar, Files, Timer,
  Connection, Aim, TrendCharts, MagicStick, Coin, Histogram, Tools, ChatDotRound, Stamp, UserFilled
} from '@element-plus/icons-vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'
import MessageCenter from '@/components/MessageCenter.vue'
import PositiveNoticeStack from '@/components/PositiveNoticeStack.vue'
import ClearSuffix from '@/components/ui/ClearSuffix.vue'
import TopRouteTabs from '@/components/TopRouteTabs.vue'
import { demoState, isDemoPath } from '@/utils/demo'
import { useRouteTabsStore, cacheKeyOfRoute } from '@/store/routeTabs'
import { v2Api, v2Try, logAction } from '@/utils/v2'
import { initStatusDict, refreshStatusColors } from '@/utils/personStatus'
import { onChange as onOfflineChange, flushNow as flushOffline, retryFailed as retryOffline, countPending as offlinePending, startAutoFlush as startOfflineAuto } from '@/utils/offlineQueue'

/* ===== 全局离线状态：所有界面共用一条本地队列 ===== */
const offlineList = ref([])
const offlineSyncing = ref(false)
const netOnline = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
const cacheHitAt = ref(0)
const cacheMode = ref(false)
const offlineCount = computed(() => offlineList.value.filter((t) => !t.failed).length)
const offlineFail = computed(() => offlineList.value.filter((t) => t.failed).length)
const offlineState = computed(() => {
  if (!netOnline.value) return { text: '离线模式 · 数据暂存本地', cls: 'off' }
  if (offlineCount.value) return { text: `待同步 ${offlineCount.value} 条`, cls: 'warn' }
  if (offlineFail.value) return { text: `同步失败 ${offlineFail.value} 条`, cls: 'bad' }
  if (cacheMode.value) return { text: '后端不可达 · 显示本地缓存', cls: 'off' }
  return { text: '系统运行正常', cls: 'ok' }
})
let cacheTimer = null
function onCacheHit() {
  cacheMode.value = true
  cacheHitAt.value = Date.now()
  clearTimeout(cacheTimer)
  cacheTimer = setTimeout(() => { cacheMode.value = false }, 30000)
}
async function syncOfflineNow() {
  if (offlineSyncing.value) return
  offlineSyncing.value = true
  const r = await flushOffline()
  offlineSyncing.value = false
  if (r.offline) ElMessage.warning('当前网络不可用，稍后自动重试')
  else if (r.done) ElMessage.success(`已同步 ${r.done} 条到后端`)
  else if (offlineCount.value) ElMessage.warning('仍有数据未同步，稍后自动重试')
}
async function retryOfflineNow() {
  await retryOffline()
  await syncOfflineNow()
}
function syncNetState() { netOnline.value = navigator.onLine }
if (typeof window !== 'undefined') {
  startOfflineAuto()
  onOfflineChange((list) => { offlineList.value = list })
  window.addEventListener('online', syncNetState)
  window.addEventListener('offline', syncNetState)
  window.addEventListener('hms-offline-cache', onCacheHit)
}

/* ===== 智能客服：悬浮球 + 右侧抽屉（iframe 版原型，首次打开才加载） ===== */
const aiOpen = ref(false)
const aiLoaded = ref(false)
function openAi() { aiLoaded.value = true; aiOpen.value = true }

/* --- 悬浮球开关：系统参数 ui.ai.float.show（true 显示 / false 隐藏，参数中心可改） --- */
const AI_FAB_PARAM = 'ui.ai.float.show'
const aiFabShow = ref(true)
async function loadAiFabParam() {
  const r = await v2Try(v2Api.paramGet(AI_FAB_PARAM), null)
  const v = r && (r.value ?? r.paramValue ?? r)
  // 后端未升级（返回 null）时按默认显示，不影响使用
  aiFabShow.value = !(v === false || String(v).toLowerCase() === 'false')
  fabClamp()
}

/* --- 悬浮球拖动：位置存 localStorage（hms.ai.fab.pos = {l,t}），双击回到默认右下角 --- */
const FAB_POS_KEY = 'hms.ai.fab.pos'
const FAB_W = 52
const FAB_H = 52
const FAB_GAP = 22
const fabPos = reactive({ l: null, t: null })
const fabDragging = ref(false)
let fabMoved = false
/** 在检管理1 的快捷操作横条贴底时，悬浮球默认位置自动抬高，避免压住横条最右端的按钮 */
const fabRail = reactive({ mode: 'v', dock: 'top', hh: 0, hb: 11 })
function onRailState(e) {
  const d = e && e.detail
  if (!d) return
  if (d.mode) fabRail.mode = d.mode
  if (d.dock) fabRail.dock = d.dock
  if (Number.isFinite(d.hh)) fabRail.hh = d.hh
  if (Number.isFinite(d.hb)) fabRail.hb = d.hb
}
const fabStyle = computed(() => {
  if (fabPos.l != null) return { left: fabPos.l + 'px', top: fabPos.t + 'px', right: 'auto', bottom: 'auto' }
  if (fabRail.mode === 'h' && fabRail.dock === 'bottom' && fabRail.hh) {
    return { bottom: (fabRail.hb + fabRail.hh + 10) + 'px' }
  }
  return null
})
function fabClamp() {
  if (fabPos.l == null || typeof window === 'undefined') return
  const maxL = Math.max(0, window.innerWidth - FAB_W - 4)
  const maxT = Math.max(0, window.innerHeight - FAB_H - 4)
  fabPos.l = Math.min(Math.max(0, fabPos.l), maxL)
  fabPos.t = Math.min(Math.max(0, fabPos.t), maxT)
}
function fabSave() {
  try {
    if (fabPos.l == null) localStorage.removeItem(FAB_POS_KEY)
    else localStorage.setItem(FAB_POS_KEY, JSON.stringify({ l: fabPos.l, t: fabPos.t }))
  } catch (e) { /* 隐私模式下忽略 */ }
}
function fabRestore() {
  try {
    const raw = localStorage.getItem(FAB_POS_KEY)
    if (raw) {
      const p = JSON.parse(raw)
      if (Number.isFinite(p?.l) && Number.isFinite(p?.t)) { fabPos.l = p.l; fabPos.t = p.t; fabClamp() }
    }
  } catch (e) { /* 脏数据忽略 */ }
}
let fabStart = null
function fabDown(e) {
  if (e.button !== 0) return
  const r = e.currentTarget.getBoundingClientRect()
  fabStart = { x: e.clientX, y: e.clientY, l: r.left, t: r.top }
  fabMoved = false
  window.addEventListener('pointermove', fabMove)
  window.addEventListener('pointerup', fabUp, { once: true })
}
function fabMove(e) {
  if (!fabStart) return
  const dx = e.clientX - fabStart.x
  const dy = e.clientY - fabStart.y
  if (!fabMoved && Math.abs(dx) + Math.abs(dy) < 4) return
  fabMoved = true
  fabDragging.value = true
  fabPos.l = fabStart.l + dx
  fabPos.t = fabStart.t + dy
  fabClamp()
}
function fabUp() {
  window.removeEventListener('pointermove', fabMove)
  fabStart = null
  if (fabMoved) fabSave()
  setTimeout(() => { fabDragging.value = false }, 0)
}
function fabClick() {
  // 拖动结束后的点击不打开抽屉
  if (fabMoved) { fabMoved = false; return }
  openAi()
}
function fabReset() {
  fabPos.l = null
  fabPos.t = null
  fabSave()
  fabMoved = false
}
function fabKeepInView() { fabClamp(); fabSave() }
function onAiKey(e) { if (e.key === 'Escape' && aiOpen.value) aiOpen.value = false }
onMounted(() => {
  window.addEventListener('keydown', onAiKey)
  fabRestore()
  loadAiFabParam()
  window.addEventListener('resize', fabKeepInView)
  window.addEventListener('hms-rail-state', onRailState)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onAiKey)
  window.removeEventListener('resize', fabKeepInView)
  window.removeEventListener('hms-rail-state', onRailState)
  window.removeEventListener('pointermove', fabMove)
})

/* 助手抽屉的「照着做」：iframe 里的面板发消息过来，这里负责跳到目标界面并把示范数据交过去 */
function onAiRun(e) {
  if (e.origin !== window.location.origin) return
  const d = e.data || {}
  // 只跳界面：路由必须真实存在才跳，避免指南里写错路径跳到空白页
  if (d && d.type === 'hms-assistant-open') {
    const p = String(d.path || '')
    if (!p.startsWith('/')) return
    if (!router.getRoutes().some((r) => r.path === p)) return
    aiOpen.value = false
    router.push(p).catch(() => {})
    return
  }
  if (!d || d.type !== 'hms-assistant-run') return
  const payload = d.payload || {}
  const at = Date.now()
  const detail = { act: d.act || '', payload, at }
  try { sessionStorage.setItem('hms:assistant-fill', JSON.stringify(detail)) } catch (err) { /* 隐私模式下忽略 */ }
  if (d.act !== 'onsite-register' && d.act !== 'personal-register') return
  const targetPath = d.act === 'personal-register' ? '/personal-register' : '/onsite-register'
  // 跳过去要能看清表单，先把抽屉收起来
  aiOpen.value = false
  if (route.path === targetPath) {
    window.dispatchEvent(new CustomEvent('hms:assistant-fill', { detail }))
    return
  }
  router.push(targetPath).catch(() => {}).then(() => {
    // 目标页可能来自 keep-alive 缓存，激活后再补一次事件（页面按 at 去重，不会填两遍）
    window.dispatchEvent(new CustomEvent('hms:assistant-fill', { detail }))
  })
}
onMounted(() => window.addEventListener('message', onAiRun))
onUnmounted(() => window.removeEventListener('message', onAiRun))

const route = useRoute()
const router = useRouter()
// 进入人员相关页面时刷新状态色映射，保证姓名颜色与最新体检状态同步
watch(() => route.path, (p) => {
  if (['/register', '/inspect', '/inspect-1', '/inspect-2', '/dept-result', '/dept-exam', '/pre-chief', '/chief', '/audit',
    '/report', '/positive', '/critical', '/followup', '/unit-register/roster', '/medicare/print',
    '/medicare/sample-collect', '/medicare/sample-confirm', '/medicare/roster-import', '/sample/scan',
    '/medicare/org-combo-assign', '/medicare/org-settlement', '/cashier', '/invoice', '/shift', '/appointment'].includes(p)) refreshStatusColors()
})
const store = useUserStore()

// 顶部标签：先恢复 sessionStorage，再渲染子组件，避免刷新后标签列表闪一下再恢复。
const routeTabs = useRouteTabsStore()
routeTabs.restore()

const keepAliveIncludes = computed(() => routeTabs.cachedKeys)
function isCached(viewRoute) {
  if (!viewRoute || viewRoute.meta?.noCache) return false
  return keepAliveIncludes.value.includes(cacheKeyOfRoute(viewRoute))
}

const collapsed = ref(false)
const persist = ref('local')
const customIcons = ref({})
const q = ref('')
const openSubs = reactive({})
const refreshTick = ref(0)

/** 刷新当前界面：移除 keep-alive 缓存并强制重挂载当前路由组件，等价于页面重新加载。 */
function refreshCurrent() {
  logAction('layout', 'refresh.click', `刷新当前界面：${route.path}`)
  refreshTick.value += 1
  // 先更新 key 触发组件重建，再清掉对应 keep-alive 缓存实例，避免残留旧状态
  nextTick(() => {
    routeTabs.invalidate(route.path)
    ElMessage.success('当前界面已刷新')
  })
}

const user = computed(() => store.userInfo)
const persistLabel = computed(() => persist.value === 'account' ? '账号存储' : '浏览器本地')
const avatarText = computed(() => String(user.value?.realName || user.value?.username || 'U').slice(0, 1).toLowerCase())
const roleText = computed(() => user.value?.roleName || '总检医师')

/**
 * 侧栏徽标（接真实待办数时更新此处）：
 * 键为菜单 path，分组徽标用原分组名做键。
 */
const badges = reactive({})
const badgeOf = (k) => badges[k] || ''
const badgeAlert = (k) => ['/workbench', '/onsite-register', '/positive', '/followup'].includes(k)
const todoCount = computed(() => badges['/workbench'] || 0)
const overdueCount = ref(0)

/**
 * 菜单沿用原有分组与命名（控制台 / 登记管理 / 总检管理 / 报告管理 / 阳性告警 / 随访工单 /
 * 主数据管理 / 团体客户 / 体检扩展业务 / 统计报表 / 系统设置），只做样式升级，编号分组已取消。
 * 仅有一个子项的组按原 el-menu 行为降级为单行菜单。
 * 新增「我的工作台」单行入口，承接原控制台的操作员视角页面。
 */
const allMenus = [
  { title: '控制台', icon: DataAnalysis, perms: ['exam:register:list'], children: [{ path: '/dashboard', title: '控制台', icon: DataAnalysis }] },
  { title: '我的工作台', icon: Grid, perms: ['exam:register:list'], children: [{ path: '/workbench', title: '我的工作台', icon: Grid }] },
  { title: '登记管理', icon: EditPen, perms: ['exam:register:list'], children: [
    { path: '/register', title: '体检列表', icon: List },
    { path: '/personal-register', title: '个人登记', icon: User },
    { path: '/onsite-register', title: '现场登记', icon: EditPen },
    { path: '/onsite-register-2', title: '现场登记2', icon: EditPen },
    { path: '/onsite-register-3', title: '现场登记3', icon: EditPen },
    { path: '/inspect', title: '在检管理', icon: Document },
    { path: '/inspect-1', title: '在检管理1', icon: Document },
    { path: '/inspect-2', title: '在检管理2', icon: Document },
    { path: '/queue', title: '排队叫号', icon: Tickets },
    { path: '/audiometry', title: '电测听', icon: Headset },
    { path: '/dept-result', title: '科室录结果', icon: FirstAidKit },
    { path: '/dept-exam', title: '科室体检', icon: FirstAidKit },
    { path: '/dept-exam-1', title: '科室体检1', icon: FirstAidKit },
    { path: '/dept-exam-versions', title: '科室体检1原型', icon: FirstAidKit },
    { path: '/dept-exam-tabular', title: '科室体检1（表格式）', icon: FirstAidKit },
    { path: '/settlement', title: '结算与折扣', icon: Money },
    { path: '/unit-register-1', title: '单位登记1', icon: User },
    { path: '/unit-center-versions', title: '单位界面原型（10版）', icon: User },
    { path: '/unit-edit-proto', title: '编辑单位原型', icon: User },
    { path: '/unit-contract-proto', title: '单位合同原型', icon: User }
  ] },
  { title: '收费与财务', icon: Money, perms: ['exam:register:list'], children: [
    { path: '/cashier', title: '收费台', icon: Money },
    { path: '/invoice', title: '发票管理', icon: Tickets },
    { path: '/shift', title: '班结对账', icon: Printer },
    { path: '/settle/medicare', title: '医保结算', icon: Tickets }
  ] },
  { title: '预约与排期', icon: Calendar, perms: ['exam:register:list'], children: [
    { path: '/appointment', title: '预约与排期', icon: Calendar }
  ] },
  { title: '总检管理', icon: Collection, perms: ['exam:chief:pre'], children: [
    { path: '/pre-chief', title: '预总检', icon: Collection },
    { path: '/chief', title: '总检', icon: Collection },
    { path: '/audit', title: '总审', icon: Tickets },
    { path: '/pre-chief-1', title: '预备总检1', icon: Collection },
    { path: '/chief-1', title: '总检工作台1', icon: Collection },
    { path: '/audit-1', title: '审核工作台1', icon: Tickets }
  ] },
  { title: '报告管理', icon: Document, perms: ['report:export'], children: [
    { path: '/report', title: '报告列表', icon: Document },
    { path: '/report-dispatch-1', title: '发放报告1', icon: Document },
    { path: '/group-report-1', title: '健康团体报告1', icon: Collection },
    { path: '/report-sign', title: '报告电子签名', icon: Stamp },
    { path: '/report-interpret', title: '报告解读', icon: ChatDotRound }
  ] },
  { title: '阳性告警', icon: FirstAidKit, perms: ['exam:result'], children: [
    { path: '/positive', title: '阳性告警', icon: FirstAidKit },
    { path: '/critical', title: '危急值处置', icon: Warning }
  ] },
  { title: '健康管理', icon: FirstAidKit, perms: ['fu:task:assign'], children: [
    { path: '/chronic', title: '慢病随访', icon: FirstAidKit },
    { path: '/followup', title: '随访工单', icon: Tickets },
    { path: '/feedback', title: '满意度与投诉', icon: ChatDotRound }
  ] },
  { title: '主数据管理', icon: Box, perms: ['kb:conclusion'], children: [
    { path: '/md/dept', title: '主数据·体检科室', icon: FirstAidKit },
    { path: '/md/item', title: '主数据·体检项目', icon: Grid },
    { path: '/md/combo', title: '主数据·组合项目', icon: Grid },
    { path: '/md/package', title: '主数据·体检套餐', icon: Box },
    { path: '/md/pkg-version', title: '套餐版本与改价', icon: Money },
    { path: '/md/operator', title: '主数据·操作人员', icon: User },
    { path: '/md/check-sheet', title: '主数据·检查单', icon: Tickets },
    { path: '/md/slip-template', title: '主数据·套打模板', icon: Printer },
    { path: '/md/occ-factor', title: '职业病危害因素配置', icon: FirstAidKit },
    { path: '/md/occ-advice', title: '主数据·职业病处理意见', icon: FirstAidKit },
    { path: '/md/device', title: '主数据·设备台账', icon: Monitor },
    { path: '/md/device-ops', title: '设备维保工单', icon: Tools },
    { path: '/md/reagent-doc', title: '试剂出入库', icon: Tickets },
    { path: '/md/reagent', title: '主数据·试剂台账', icon: Box },
    { path: '/md/asset-alert', title: '主数据·临期提醒台账', icon: Bell },
    { path: '/kb/diagnosis', title: '主数据·诊断管理', icon: FirstAidKit }
  ] },
  { title: '团体客户', icon: User, perms: ['ent:employee:export'], children: [
    { path: '/enterprise-ops', title: '健康运营', icon: TrendCharts },
    { path: '/enterprise', title: '团体客户', icon: User },
    { path: '/group-contract', title: '团体合同', icon: Tickets },
    { path: '/unit-contract-1', title: '单位合同1', icon: Tickets }
  ] },
  { title: '体检扩展业务', icon: Tickets, perms: ['exam:register:list'], children: [
    { path: '/self-service', title: '自助服务', icon: Monitor },
    { path: '/medicare/print', title: '打印工作台', icon: Tickets },
    { path: '/medicare/sample-collect', title: '样本采集', icon: FirstAidKit },
    { path: '/medicare/sample-confirm', title: '样本确认', icon: FirstAidKit },
    { path: '/sample/scan', title: '条码与样本流转', icon: Aim },
    { path: '/occ/report', title: '职业健康直报', icon: FirstAidKit },
    { path: '/qc', title: '室内质控', icon: Histogram },
    { path: '/ai', title: 'AI 能力中心', icon: MagicStick },
    { path: '/biz/analysis', title: '经营分析', icon: Coin },
    { path: '/biz/cost-model', title: '成本模型', icon: Coin },
    { path: '/cops', title: 'C 端运营', icon: UserFilled },
    { path: '/medicare/occ-question', title: '职业病问卷', icon: EditPen }
  ] },
  { title: '统计报表', icon: DataAnalysis, perms: ['report:export'], children: [{ path: '/stats', title: '统计报表', icon: DataAnalysis }, { path: '/tat', title: 'TAT 时效', icon: Timer }] },
  { title: '系统设置', icon: Setting, perms: ['sys:config'], children: [
    { path: '/system', title: '系统参数', icon: Setting },
    { path: '/system/user-center', title: '用户与权限', icon: User },
    { path: '/integration/lis', title: '接口对接', icon: Connection },
    { path: '/integration/sign-access', title: '签名与C端接入', icon: Connection },
    { path: '/system/exam-type', title: '体检类型', icon: Collection },
    { path: '/system/oper-log', title: '操作日志', icon: List },
    { path: '/system/job-center', title: '定时任务', icon: Timer },
    { path: '/system/backup', title: '数据归档与备份', icon: Files },
    { path: '/system/slip-design', title: '单据设计', icon: Tickets },
    { path: '/system/jimu-report', title: '积木报表', icon: DataAnalysis },
    { path: '/system/jimu-drag', title: '积木大屏', icon: Monitor },
    { path: '/report-delivery', title: '报告交付', icon: Files, perms: ['report:export'] },
    { path: '/message', title: '消息中心', icon: Bell, perms: ['sys:config:message'] },
    { path: '/system/kiosk', title: '自助机配置', icon: Monitor }
  ] }
]

/**
 * 菜单临时开关：「登记管理」「总检管理」两组在原型对照期只保留「标题以数字结尾」的新版入口
 * （现场登记2/3、在检管理1/2、科室体检1、单位登记1、预备总检1、总检工作台1、审核工作台1），
 * 标题不带数字的旧入口先隐藏；其余分组（报告管理、主数据、团体客户、系统设置等）照常全量显示。
 * 只过滤叶子菜单（有 path 的项），分组标题不受影响。
 * 恢复这两组全部菜单时把数组清空（[]）即可。
 */
// 修复 BUG-003：恢复「总检/总审/预总检」等无数字后缀的主流程入口，全部菜单可见。
const NUMBERED_ONLY_GROUPS = []
const isNumberedEntry = (title) => /\d$/.test(String(title || '').trim())

/** 权限过滤；单子项分组降级为单行（与原 el-menu 行为一致）。 */
const menus = computed(() => allMenus
  .filter((g) => !g.perms || store.hasPerm(g.perms[0]))
  .map((g) => {
    const kids = (g.children || [])
      .filter((c) => !c.perms || store.hasPerm(c.perms[0]))
      .filter((c) => !NUMBERED_ONLY_GROUPS.includes(g.title) || isNumberedEntry(c.title))
      // P2-4：demo.visible=false 时原型/演示页整条从菜单消失（组内全被滤掉时外层 group 也会消失）
      .filter((c) => demoState.visible || !isDemoPath(c.path))
    if (kids.length === 1) {
      const c = kids[0]
      return { path: c.path, title: c.title, icon: c.icon || g.icon }
    }
    return { title: g.title, icon: g.icon, children: kids }
  })
  .filter((g) => (g.children ? g.children.length : true)))

const flatMenus = computed(() => menus.value.flatMap((m) => (m.children ? m.children : [m])))
const searchHits = computed(() => {
  const k = q.value.trim()
  if (!k) return []
  return flatMenus.value.filter((m) => m.title.includes(k)).slice(0, 20)
})

function toggleSub(t) { openSubs[t] = !openSubs[t] }
function isGroupOn(m) { return (m.children || []).some((s) => s.path === route.path) }
async function goPath(path) {
  if (!path) return
  const item = flatMenus.value.find((m) => m.path === path)
  const name = item?.title || path
  await v2Try(v2Api.menuClick(path, name), {})
  logAction('layout', 'menu.click', `打开菜单：${name}`)
  router.push(path).catch(() => {})
  q.value = ''
}
function onOrg() { ElMessage.info('当前仅总院区；多院区切换在 6777 端配置') }

onMounted(async () => {
  if (!store.userInfo?.username) store.restore()
  initStatusDict()
  const cfg = await v2Try(v2Api.menuConfig(), { persist: 'local', collapsed: false, customIcons: {} })
  persist.value = cfg?.persist === 'account' ? 'account' : 'local'
  customIcons.value = cfg?.customIcons || {}
  if (persist.value === 'account') {
    collapsed.value = !!cfg?.collapsed
  } else {
    collapsed.value = localStorage.getItem('hms_menu_collapsed') === '1'
  }
  // 当前路由所在分组默认展开
  menus.value.forEach((m) => { if (m.children && isGroupOn(m)) openSubs[m.title] = true })
})
watch(() => route.path, async () => {
  menus.value.forEach((m) => { if (m.children && isGroupOn(m)) openSubs[m.title] = true })
  // 菜单很长时把当前项滚进可视区（底部待办条会压住最后几项）
  await nextTick()
  const el = document.querySelector('.nav .row.is-active, .nav .sub button.is-on')
  if (el && !collapsed.value) el.scrollIntoView({ block: 'nearest' })
})

async function toggleCollapse() {
  collapsed.value = !collapsed.value
  if (persist.value === 'account') {
    await v2Try(v2Api.saveCollapse(collapsed.value), {})
  } else {
    localStorage.setItem('hms_menu_collapsed', collapsed.value ? '1' : '0')
  }
  logAction('layout', 'menu.collapse', `切换菜单折叠（${persist.value}）：${collapsed.value}`)
}

const iconDlg = ref(false)
const iconForm = ref({ menuCode: '/register', iconType: 2, iconPath: '' })
async function saveCustomIcon() {
  if (!iconForm.value.menuCode) return ElMessage.warning('请选择菜单')
  const path = iconForm.value.iconType === 1 ? '' : iconForm.value.iconPath
  await v2Try(v2Api.saveIcon({ ...iconForm.value, iconPath: path }), {})
  customIcons.value = { ...customIcons.value, [iconForm.value.menuCode]: { iconType: iconForm.value.iconType, iconPath: path } }
  logAction('layout', 'menu.icon', `设置自定义图标：${iconForm.value.menuCode}`)
  ElMessage.success('图标配置已保存')
  iconDlg.value = false
}
const pwdDlg = ref(false)
const pwdSaving = ref(false)
const pwdForm = ref({ oldPassword: '', newPassword: '', confirmPassword: '' })
function openPwdDlg() { pwdForm.value = { oldPassword: '', newPassword: '', confirmPassword: '' }; pwdDlg.value = true }
async function submitPwd() {
  const f = pwdForm.value
  if (!f.oldPassword) return ElMessage.warning('请输入原密码')
  if (!f.newPassword || f.newPassword.length < 6 || f.newPassword.length > 32) return ElMessage.warning('新密码长度应为 6-32 位')
  if (f.newPassword !== f.confirmPassword) return ElMessage.warning('两次输入的新密码不一致')
  pwdSaving.value = true
  try {
    await request.post('/admin/auth/change-password', { ...f })
    ElMessage.success('密码修改成功，请使用新密码重新登录')
    pwdDlg.value = false
    store.logout(); router.push('/login')
  } catch (e) {
    ElMessage.error(e?.response?.data?.msg || e?.message || '修改失败')
  } finally { pwdSaving.value = false }
}
async function onUserCommand(cmd) {
  if (cmd === 'password') { openPwdDlg(); return }
  if (cmd === 'icon') { iconDlg.value = true; return }
  if (cmd === 'logout') {
    await ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' })
    store.logout(); router.push('/login')
  }
}
</script>

<style scoped lang="scss">
/* ===== 主题（与 design/hms-workbench.html v7 一致）===== */
.app {
  --green:#0e8f6e; --green-d:#0a6b54; --green-l:#e9f5f1;
  --line:#e3ebe7; --line2:#d3e0da; --sub:#4d635c; --muted:#86988f; --amber:#c47b13; --red:#c8453f;
  --w:240px; --wc:68px;
  display:grid; grid-template-columns:var(--w) 1fr; height:100vh;
  transition:grid-template-columns .26s ease;
  background:#f4f8f6; color:#22332e; overflow:hidden;
  font-family:'PingFang SC','Microsoft YaHei',system-ui,-apple-system,sans-serif;
}
.app.is-collapsed { grid-template-columns:var(--wc) 1fr; }

/* ===== 侧栏 ===== */
.side { background:#fff; border-right:1px solid var(--line); display:flex; flex-direction:column;
  position:relative; min-width:0; min-height:0; height:100vh; }
.side::before { content:""; position:absolute; left:0; right:0; top:0; height:3px; z-index:2;
  background:linear-gradient(90deg,var(--green),#39b98d,#8fd6b6); }
.brand { display:flex; align-items:center; gap:9px; padding:15px 13px 11px; flex:0 0 auto; }
.brand .logo { width:31px; height:31px; flex:0 0 31px; border-radius:8px; display:grid; place-items:center;
  background:#fff; overflow:hidden; }
.brand .logo img { width:29px; height:29px; display:block; }
.brand .bt { min-width:0; }
.brand .t { font-size:13px; font-weight:600; white-space:nowrap; }
.brand .s { font-size:9px; color:var(--muted); letter-spacing:1.1px; margin-top:2px; white-space:nowrap; }

.org { margin:0 11px 8px; display:flex; align-items:center; gap:7px; height:31px; padding:0 8px;
  border:1px solid var(--line); border-radius:6px; background:#fafcfb; font-size:12px; color:var(--sub); cursor:pointer; flex:0 0 auto; }
.org:hover { border-color:var(--line2); }
.org svg { width:14px; height:14px; color:var(--green); flex:0 0 14px; }
.org b { font-weight:500; color:#22332e; }
.org .cv { margin-left:auto; width:12px; height:12px; color:#9db0a8; }

.search { margin:0 11px 6px; display:flex; align-items:center; gap:6px; height:29px; padding:0 8px;
  border:1px solid var(--line); border-radius:6px; background:#fff; color:var(--muted); font-size:12px; flex:0 0 auto; }
.search:focus-within { border-color:var(--green); box-shadow:0 0 0 2px rgba(14,143,110,.08); }
.search svg { width:13px; height:13px; flex:0 0 13px; }
.search input { flex:1; min-width:0; border:0; outline:none; background:none; font-family:inherit; font-size:12px; color:#22332e; }
.search input::placeholder { color:#a8b7b0; }

.nav { flex:1 1 auto; min-height:0; overflow-y:auto; padding:4px 8px 10px; }
.nav::-webkit-scrollbar { width:6px; }
.nav::-webkit-scrollbar-thumb { background:#d9e5df; border-radius:3px; }
.no-hit { padding:18px 8px; font-size:12px; color:var(--muted); text-align:center; }

.row { position:relative; display:flex; align-items:center; gap:9px; width:100%; height:42px; padding:0 8px;
  border:0; border-radius:6px; background:none; color:var(--sub); font-size:13.5px; font-family:inherit;
  cursor:pointer; text-align:left; transition:background .15s,color .15s; }
.row:hover { background:#f4f8f6; color:#22332e; }
.row.is-active { background:var(--green-l); color:var(--green-d); font-weight:600; }
.row.is-active::before { content:""; position:absolute; left:0; top:8px; bottom:8px; width:3px; border-radius:0 2px 2px 0; background:var(--green); }
.row .ico { width:20px; height:20px; flex:0 0 20px; display:grid; place-items:center; color:#8fa39b; font-size:16px; }
.row.is-active .ico { color:var(--green); }
.row:hover .ico { color:#5f7c72; }
.row .label { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.row .cv { width:11px; height:11px; color:#b3c3bb; transition:transform .22s; flex:0 0 11px; }
.row .cv.is-open { transform:rotate(180deg); }
.menu-custom-icon { width:18px; height:18px; object-fit:contain; }

.badge { min-width:18px; height:16px; padding:0 5px; border-radius:8px; display:grid; place-items:center;
  font-family:ui-monospace,Menlo,monospace; font-size:10px; background:#eff3f1; color:#7d9189; }
.row.is-active .badge { background:#d5ebe2; color:var(--green-d); }
.badge.alert { background:#fdeceb; color:#b8392f; }

.sub { max-height:0; overflow:hidden; transition:max-height .26s ease; margin-left:18px; padding-left:10px; border-left:1px solid var(--line); }
.sub.is-open { max-height:560px; }
.sub button { display:flex; align-items:center; width:100%; height:31px; padding:0 8px; border:0; border-radius:5px;
  background:none; color:#6b8079; font-size:12.5px; font-family:inherit; cursor:pointer; text-align:left; }
.sub button:hover { background:#f4f8f6; color:#22332e; }
.sub button.is-on { color:var(--green-d); background:#f1f8f5; font-weight:600; }
.sub button i { width:4px; height:4px; border-radius:50%; background:#c7d5cf; margin-right:7px; flex:0 0 4px; }
.sub button.is-on i { background:var(--green); }
.mini-badge { margin-left:auto; min-width:16px; height:15px; padding:0 4px; border-radius:8px; display:grid; place-items:center;
  font-family:ui-monospace,Menlo,monospace; font-size:9.5px; background:#fdeceb; color:#b8392f; }

.foot { flex:0 0 auto; padding:9px 11px 11px; border-top:1px solid var(--line); background:#fbfdfc; }
.alert { display:flex; align-items:center; gap:7px; padding:7px 8px; border-radius:6px; background:#fdf6ea;
  border:1px solid #f6e4c6; font-size:11.5px; color:#8a6520; cursor:pointer; }
.alert:hover { background:#fdf2e2; }
.alert svg { width:14px; height:14px; flex:0 0 14px; color:var(--amber); }
.alert .txt { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.alert b { font-family:ui-monospace,Menlo,monospace; font-size:12px; color:#a8650f; }
.alert .go { color:var(--green-d); font-size:11px; flex:0 0 auto; }

.user { width:100%; display:flex; align-items:center; gap:8px; margin-top:7px; padding:5px; border:0; border-radius:6px;
  background:none; cursor:pointer; text-align:left; }
.user:hover { background:#f2f7f4; }
.avatar { width:26px; height:26px; flex:0 0 26px; border-radius:50%; display:grid; place-items:center;
  background:var(--green-l); color:var(--green-d); font-size:12px; font-weight:600; border:1px solid #cfe7dd; }
.user .meta { display:flex; flex-direction:column; min-width:0; }
.user .n { font-size:12.5px; color:#22332e; }
.user .r { font-size:10px; color:var(--muted); margin-top:1px; }

/* ===== 收起态 68px ===== */
.app.is-collapsed .label,
.app.is-collapsed .badge,
.app.is-collapsed .brand .bt,
.app.is-collapsed .org,
.app.is-collapsed .search,
.app.is-collapsed .sub,
.app.is-collapsed .alert,
.app.is-collapsed .user .meta { display:none; }
.app.is-collapsed .side { overflow:visible; }
.app.is-collapsed .nav { overflow:visible; }
.app.is-collapsed .brand { justify-content:center; padding:14px 0 9px; }
.app.is-collapsed .row { justify-content:center; padding:0; height:44px; }
.app.is-collapsed .row .ico { width:22px; height:22px; flex:0 0 22px; font-size:18px; }
.app.is-collapsed .row .cv { display:none; }
.app.is-collapsed .user { justify-content:center; }
.app.is-collapsed .row:hover::after { content:attr(data-title); position:absolute; left:calc(100% + 10px); top:50%;
  transform:translateY(-50%); padding:5px 9px; border-radius:5px; white-space:nowrap; font-size:12px; font-weight:400;
  background:#22332e; color:#fff; z-index:40; box-shadow:0 6px 18px -8px rgba(0,0,0,.5); }

/* ===== 主区 ===== */
.main { min-width:0; display:flex; flex-direction:column; overflow:hidden; }
.bar { display:flex; align-items:center; gap:11px; padding:9px 18px; background:#fff; border-bottom:1px solid var(--line); flex:0 0 auto; }
.tog { width:30px; height:30px; border-radius:6px; display:grid; place-items:center; cursor:pointer;
  border:1px solid var(--line); background:#fff; color:#7d9189; }
.tog:hover { border-color:var(--green); color:var(--green); }
.tog svg { width:16px; height:16px; }
.refresh-btn { margin-left:4px; }
.refresh-btn:hover svg { transform: rotate(180deg); transition: transform .3s ease; }
.refresh-btn svg { transition: transform .3s ease; }
.header-tabs { flex:1; min-width:0; }
.chip { display:inline-flex; align-items:center; gap:5px; height:24px; padding:0 9px; border-radius:4px;
  font-size:11.5px; color:var(--green-d); background:var(--green-l); border:1px solid #cfe7dd; white-space:nowrap; }
.chip i { width:5px; height:5px; border-radius:50%; background:#28b483; }
.chip.warn { color:#B4530A; background:#FFF4E5; border-color:#F3D3A8; }
.chip.warn i { background:#E07B00; animation:chipPulse 1.2s infinite; }
.chip.off { color:#8A4B00; background:#FFF7EC; border-color:#F5C6A0; }
.chip.off i { background:#C0392B; animation:chipPulse 1.2s infinite; }
.chip.bad { color:#C0392B; background:#FDECEC; border-color:#F2C6C0; }
.chip.bad i { background:#C0392B; }
/* P2-4 演示页角标：紫底，和业务状态 chip 区分开 */
.demo-chip { color:#5b3f8f; background:#f3eefb; border-color:#ddd0f2; font-weight:600; letter-spacing:.5px; }
@keyframes chipPulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.sync-btn { height:24px; padding:0 10px; border-radius:4px; font-size:11.5px; cursor:pointer;
  color:#0A646C; background:#EAF6F7; border:1px solid #BFE2E5; white-space:nowrap; }
.sync-btn:hover { background:#DDF0F1; }
.sync-btn:disabled { opacity:.6; cursor:default; }
.sync-btn.bad { color:#C0392B; background:#FDECEC; border-color:#F2C6C0; }
.scroll { flex:1 1 auto; min-height:0; overflow-y:auto; scrollbar-width:thin; }
.scroll::-webkit-scrollbar { width:8px; }
.scroll::-webkit-scrollbar-thumb { background:#d9e5df; border-radius:4px; }

/* ===== 智能客服：悬浮球 + 右侧抽屉 ===== */
/* 悬浮球/抽屉是 .app 的兄弟节点，主题变量需在本层再声明一次 */
.ai-fab, .ai-drawer { --green:#0e8f6e; --green-d:#0a6b54; --green-l:#e9f5f1;
  --line:#e3ebe7; --line2:#d3e0da; --muted:#86988f; }
.ai-fab { position:fixed; right:22px; bottom:22px; width:52px; height:52px; border-radius:16px; border:0; z-index:1500;
  background:linear-gradient(135deg,#14b8a6,var(--green-d)); color:#fff; cursor:grab; touch-action:none; user-select:none;
  display:grid; place-items:center; box-shadow:0 10px 24px -8px rgba(15,118,110,.55); transition:.18s; }
.ai-fab.is-drag { cursor:grabbing; transition:none; transform:none; }
.ai-fab:hover { transform:translateY(-2px); box-shadow:0 14px 28px -10px rgba(15,118,110,.65); }
.ai-fab svg { width:23px; height:23px; }
.ai-fab .ai-pulse { position:absolute; inset:-5px; border-radius:20px; border:2px solid rgba(20,184,166,.35); animation:aiPulse 2.4s infinite; pointer-events:none; }
@keyframes aiPulse { 0%{transform:scale(.94);opacity:.85} 70%{transform:scale(1.14);opacity:0} 100%{opacity:0} }
.ai-fab .ai-tip { position:absolute; right:calc(100% + 8px); top:50%; transform:translateY(-50%); white-space:nowrap;
  height:26px; padding:0 10px; border-radius:6px; background:#22332e; color:#fff; font-size:11.5px;
  display:flex; align-items:center; opacity:0; pointer-events:none; transition:.16s; }
.ai-fab:hover .ai-tip { opacity:1; }

.ai-drawer { position:fixed; right:18px; top:56px; bottom:18px; width:432px; max-width:calc(100vw - 24px);
  z-index:4100; background:#fff; border-radius:14px; border:1px solid var(--line);
  box-shadow:0 22px 48px -18px rgba(15,42,66,.34); display:flex; flex-direction:column; overflow:hidden;
  animation:aiIn .18s cubic-bezier(.22,.8,.3,1); }
/* 只做位移、不碰 opacity：即使浏览器/自动化冻结动画时间，抽屉也保持可见 */
@keyframes aiIn { from { transform:translateX(14px) } to { transform:none } }
.ai-hd { display:flex; align-items:center; gap:9px; padding:9px 12px; flex:0 0 auto;
  background:linear-gradient(135deg,var(--green-d),#0b4f4a); color:#fff; }
.ai-logo { width:28px; height:28px; flex:0 0 28px; border-radius:9px; background:rgba(255,255,255,.16);
  display:grid; place-items:center; font-size:13px; font-weight:600; }
.ai-tt { display:flex; flex-direction:column; min-width:0; }
.ai-tt b { font-size:13px; font-weight:600; line-height:1.3; }
.ai-tt span { font-size:10.5px; color:#a7d9d4; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ai-x { margin-left:auto; width:24px; height:24px; flex:0 0 24px; border:0; border-radius:7px; cursor:pointer;
  background:rgba(255,255,255,.12); color:#dff3f0; font-size:12px; display:grid; place-items:center; }
.ai-x:hover { background:rgba(255,255,255,.26); }
.ai-frame { flex:1 1 auto; width:100%; min-height:0; border:0; display:block; background:#f7fafb; }

@media (max-width: 640px) {
  .ai-drawer { right:8px; left:8px; top:52px; bottom:8px; width:auto; }
}
</style>
