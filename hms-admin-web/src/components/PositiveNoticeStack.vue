<template>
  <!--
    阳性管理待处理提醒（新版）：
    1) 默认以「抽屉」形式整体展示全部待处理提醒，可临时关闭；
    2) 抽屉关闭后，框架顶部出现红色滚动提示条（系统提示栏），点击该卡片重新弹出抽屉。
  -->
  <!-- 提示条容器常驻（空时高度为 0），避免提示条出现/消失时抽屉被重建导致过渡异常 -->
  <div class="pn-slot">
    <div v-if="barVisible" class="pn-bar" title="点击查看阳性待处理提醒" @click="openDrawer">
      <span class="pn-tag">
        <el-icon><BellFilled /></el-icon>系统提示
      </span>
      <div class="pn-marquee">
        <div class="pn-track" :style="{ animationDuration: marqueeDur }">
          <span v-for="n in 2" :key="n" class="pn-seq" aria-hidden="false">
            <span v-for="m in barItems" :key="n + '_' + m.id" class="pn-seg" :class="'lv-' + lvOf(m)">
              <b>{{ m.examNo || '—' }}</b>
              <span class="pn-seg-name">{{ m.name || '—' }}</span>
              <em>{{ m.msgType }}</em>
              <span class="pn-seg-txt">{{ m.msgContent }}</span>
            </span>
          </span>
        </div>
      </div>
      <span class="pn-bar-count">共 <b>{{ total }}</b> 条待处理</span>
      <span class="pn-bar-open">展开<i>▸</i></span>
    </div>
  </div>

  <!-- 抽屉：整栏展示全部待处理提醒 -->
  <el-drawer
    v-model="drawer"
    :append-to-body="true"
    :size="drawerSize"
    :with-header="false"
    destroy-on-close
    class="pn-drawer"
    @closed="onDrawerClosed"
  >
    <div class="pn-dw">
      <div class="pn-dw-head">
        <div class="pn-dw-title">
          <span class="pn-dw-ico"><el-icon><BellFilled /></el-icon></span>
          <div>
            <div class="pn-dw-t">阳性待处理提醒</div>
            <div class="pn-dw-s">
              共 <b>{{ total }}</b> 条待处理
              <i v-if="aCount"> · A 类 <b class="a">{{ aCount }}</b></i>
              <i v-if="bCount"> · B 类 <b class="b">{{ bCount }}</b></i>
            </div>
          </div>
        </div>
        <div class="pn-dw-tools">
          <button class="pn-dw-btn" :disabled="!items.length" @click="readAll">全部已读</button>
          <button class="pn-dw-btn danger" :disabled="!items.length" @click="closeAll">全部关闭</button>
          <button class="pn-dw-btn ghost" title="临时关闭抽屉，稍后从顶部提示条打开" @click="drawer = false">暂不处理</button>
          <button class="pn-dw-x" title="关闭" @click="drawer = false">×</button>
        </div>
      </div>

      <div class="pn-dw-list">
        <div v-for="m in items" :key="m.id" class="pn-item" :class="'lv-' + lvOf(m)">
          <div class="pn-item-top">
            <div class="pn-item-id">
              <span class="pn-no">{{ m.examNo || '—' }}</span>
              <span class="pn-name"><el-icon><UserFilled /></el-icon>{{ m.name || '—' }}</span>
              <span class="pn-lv" :class="'lv-' + lvOf(m)">{{ lvOf(m) }} 类</span>
            </div>
            <span class="pn-time">{{ m.createdAt || '' }}</span>
          </div>
          <div class="pn-item-type">{{ m.msgType }}</div>
          <div class="pn-item-txt">{{ m.msgContent }}</div>
          <div class="pn-item-acts">
            <button class="pn-act detail" @click="openDetail(m)">查看详情</button>
            <button class="pn-act read" @click="markRead(m)">已读</button>
            <button class="pn-act close" @click="closeOne(m)">关闭</button>
          </div>
        </div>

        <div v-if="!items.length" class="pn-empty">
          <el-icon><BellFilled /></el-icon>
          <p>当前没有待处理的阳性提醒</p>
        </div>

        <div v-if="total > items.length" class="pn-more">
          仅显示最近 {{ items.length }} 条，共 {{ total }} 条 ·
          <a @click.prevent="goPositiveAll">前往阳性告警处理</a>
        </div>
      </div>

      <div class="pn-dw-foot">
        <button class="pn-foot-link" @click="goPositiveAll">前往阳性告警处理</button>
        <button class="pn-foot-link" @click="load">刷新</button>
      </div>
    </div>
  </el-drawer>

  <el-dialog v-model="detailVisible" title="阳性待处理提醒" width="560px" append-to-body>
    <el-descriptions :column="1" border size="small">
      <el-descriptions-item label="体检号">{{ current.examNo || '—' }}</el-descriptions-item>
      <el-descriptions-item label="姓名">{{ current.name || '—' }}</el-descriptions-item>
      <el-descriptions-item label="阳性等级">
        <el-tag size="small" :type="current.level === 'A' ? 'danger' : 'warning'">{{ current.level }} 类</el-tag>
      </el-descriptions-item>
      <el-descriptions-item label="消息类型">{{ current.msgType || '—' }}</el-descriptions-item>
      <el-descriptions-item label="异常项目">{{ current.itemName || '—' }}</el-descriptions-item>
      <el-descriptions-item label="消息内容">{{ current.msgContent || '—' }}</el-descriptions-item>
      <el-descriptions-item label="提醒时间">{{ current.createdAt || '—' }}</el-descriptions-item>
      <el-descriptions-item label="处理状态">{{ handleText(current.handleStatus) }}</el-descriptions-item>
    </el-descriptions>
    <template #footer>
      <el-button @click="detailVisible = false">关闭</el-button>
      <el-button type="primary" @click="goPositive">去阳性告警处理</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
/**
 * 阳性管理待处理提醒（抽屉 + 顶部红色滚动提示条）。
 * 数据：GET /admin/v2/positive-notice/pending（触发同步与计数）
 *       GET /admin/v2/positive-notice/list?status=UNREAD（抽屉完整清单），30 秒轮询；
 * 动作：已读 / 全部已读 / 关闭单条 / 全部关闭，均回写 pe_positive_notice。
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { UserFilled, BellFilled } from '@element-plus/icons-vue'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'

const router = useRouter()
const store = useUserStore()

const items = ref([])
const total = ref(0)
const aCount = ref(0)
const bCount = ref(0)
const drawer = ref(false)
const detailVisible = ref(false)
const current = ref({})
let timer = null

/** 本次会话是否已自动弹过抽屉（临时关闭后本轮不再自动弹，只留顶部提示条） */
const DISMISS_KEY = 'hms.positive.drawer.dismissed'
const dismissed = () => {
  try { return sessionStorage.getItem(DISMISS_KEY) === '1' } catch (e) { return false }
}
const setDismissed = (v) => {
  try { v ? sessionStorage.setItem(DISMISS_KEY, '1') : sessionStorage.removeItem(DISMISS_KEY) } catch (e) { /* ignore */ }
}

const operator = () => store.userInfo?.username || 'system'
const lvOf = (m) => String(m?.level || 'B').toUpperCase()

/** 抽屉关闭、且仍有待处理提醒时，才显示顶部红色滚动提示条 */
const barVisible = computed(() => !drawer.value && total.value > 0)

/** 提条滚动内容最多取 8 条，避免过长 */
const barItems = computed(() => items.value.slice(0, 8))
const marqueeDur = computed(() => {
  const chars = barItems.value.reduce((n, m) =>
    n + String(m.examNo || '').length + String(m.name || '').length + String(m.msgType || '').length + String(m.msgContent || '').length + 8, 0)
  return `${Math.min(90, Math.max(18, Math.round(chars * 0.42)))}s`
})

const drawerSize = computed(() => (window.innerWidth < 1200 ? '92%' : '520px'))

async function load() {
  if (typeof document !== 'undefined' && document.hidden) return
  try {
    // 先触发后端从阳性发现增量物化，再取完整未读清单
    await request.get('/admin/v2/positive-notice/pending', { params: { limit: 1 }, silent: true })
  } catch (e) { /* 后端未就绪时静默 */ }

  try {
    const data = await request.get('/admin/v2/positive-notice/list',
      { params: { status: 'UNREAD', pageSize: 100 }, silent: true })
    items.value = Array.isArray(data?.list) ? data.list : []
    total.value = Number(data?.total ?? items.value.length)
    aCount.value = items.value.filter((m) => lvOf(m) === 'A').length
    bCount.value = items.value.filter((m) => lvOf(m) === 'B').length
  } catch (e) { /* 静默 */ }

  // 首次加载且有待处理提醒：自动弹出抽屉（本会话手动关闭后不再自动弹）
  if (!dismissed() && total.value > 0 && !drawer.value) {
    drawer.value = true
    setDismissed(true)
  }
  // 全部处理完后重置会话标记，下次有新提醒可再次自动弹出
  if (total.value === 0) setDismissed(false)
}

function openDrawer() {
  drawer.value = true
  load()
}

function onDrawerClosed() {
  // 用户主动关闭（暂不处理 / 关闭按钮 / ESC / 点遮罩）都视为临时关闭
  if (total.value > 0) setDismissed(true)
}

function markRead(m) {
  items.value = items.value.filter((x) => x.id !== m.id)
  total.value = Math.max(0, total.value - 1)
  if (lvOf(m) === 'A') aCount.value = Math.max(0, aCount.value - 1)
  else bCount.value = Math.max(0, bCount.value - 1)
  request.post('/admin/v2/positive-notice/read', { id: m.id, operator: operator() }, { silent: true })
    .catch(() => {})
}

function readAll() {
  if (!items.value.length) return
  items.value = []
  total.value = 0
  aCount.value = 0
  bCount.value = 0
  request.post('/admin/v2/positive-notice/read-all', { operator: operator() }, { silent: true })
    .catch(() => {})
}

function closeOne(m) {
  items.value = items.value.filter((x) => x.id !== m.id)
  total.value = Math.max(0, total.value - 1)
  if (lvOf(m) === 'A') aCount.value = Math.max(0, aCount.value - 1)
  else bCount.value = Math.max(0, bCount.value - 1)
  request.post('/admin/v2/positive-notice/close', { ids: [m.id], operator: operator() }, { silent: true })
    .catch(() => {})
}

function closeAll() {
  if (!items.value.length) return
  items.value = []
  total.value = 0
  aCount.value = 0
  bCount.value = 0
  request.post('/admin/v2/positive-notice/close', { operator: operator() }, { silent: true })
    .catch(() => {})
}

function openDetail(m) {
  current.value = { ...m }
  detailVisible.value = true
}

function goPositive() {
  detailVisible.value = false
  router.push({ path: '/positive', query: { keyword: current.value.examNo || '' } }).catch(() => {})
}

function goPositiveAll() {
  drawer.value = false
  router.push({ path: '/positive' }).catch(() => {})
}

function handleText(s) {
  return { PENDING: '待处理', HANDLING: '处理中', HANDLED: '已处理' }[s] || '待处理'
}

onMounted(async () => {
  await load()
  timer = setInterval(load, 30000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  timer = null
})
</script>

<style lang="scss">
/* 抽屉挂载到 body，需非 scoped 修正 Element Plus 默认内边距 */
.pn-drawer .el-drawer__body { padding: 0; overflow: hidden; }
</style>

<style scoped lang="scss">

/* ============ 顶部红色滚动提示条（系统提示栏） ============ */
.pn-slot { flex: 0 0 auto; }

.pn-bar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 36px;
  padding: 0 14px;
  background: linear-gradient(90deg, #b71c1c 0%, #d32f2f 38%, #e53935 70%, #ef5350 100%);
  color: #fff;
  cursor: pointer;
  user-select: none;
  overflow: hidden;
  box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.08), 0 2px 10px -6px rgba(183, 28, 28, 0.9);

  &:hover { filter: brightness(1.05); }
}

.pn-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 10px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  flex: 0 0 auto;

  .el-icon { font-size: 13px; }
}

.pn-marquee {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  position: relative;
  height: 22px;
  line-height: 22px;
  -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 20px, #000 calc(100% - 20px), transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0, #000 20px, #000 calc(100% - 20px), transparent 100%);
}

.pn-track {
  display: inline-flex;
  white-space: nowrap;
  animation-name: pn-scroll;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  will-change: transform;

  &:hover { animation-play-state: paused; }
}

.pn-seq { display: inline-flex; }

.pn-seg {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding-right: 46px;
  font-size: 12.5px;

  &::before {
    content: '';
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #ffd54f;
    flex: 0 0 5px;
  }

  b { font-family: ui-monospace, Menlo, monospace; font-weight: 600; letter-spacing: .2px; }
  .pn-seg-name { opacity: .95; }
  em { font-style: normal; opacity: .82; }
  .pn-seg-txt { opacity: .92; }
}

@keyframes pn-scroll {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

.pn-bar-count {
  flex: 0 0 auto;
  font-size: 12px;
  white-space: nowrap;
  padding: 0 10px;
  border-left: 1px solid rgba(255, 255, 255, 0.28);
  border-right: 1px solid rgba(255, 255, 255, 0.28);

  b { font-family: ui-monospace, Menlo, monospace; font-size: 13px; }
}

.pn-bar-open {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 10px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.92);
  color: #c62828;
  font-size: 12px;
  font-weight: 600;

  i { font-style: normal; font-size: 11px; }
}

/* ============ 抽屉 ============ */
.pn-dw {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: #f6f8f7;
}

.pn-dw-head {
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px 12px;
  background: #fff;
  border-bottom: 1px solid #ebeef5;
}

.pn-dw-title { display: flex; align-items: center; gap: 10px; min-width: 0; }

.pn-dw-ico {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  background: #fdecec;
  color: #d32f2f;
  font-size: 17px;
}

.pn-dw-t { font-size: 15px; font-weight: 600; color: #22332e; }
.pn-dw-s {
  margin-top: 2px;
  font-size: 12px;
  color: #86988f;

  b { color: #c62828; font-family: ui-monospace, Menlo, monospace; }
  b.a { color: #c62828; }
  b.b { color: #d98b0b; }
  i { font-style: normal; }
}

.pn-dw-tools { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; padding-top: 4px; }

.pn-dw-btn {
  height: 26px;
  padding: 0 9px;
  border-radius: 5px;
  border: 1px solid #d8e3dd;
  background: #fff;
  color: #0e8f6e;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;

  &:hover:not(:disabled) { border-color: #0e8f6e; }
  &:disabled { color: #bfc9c4; cursor: not-allowed; }

  &.danger { color: #c62828; border-color: #f0cdcd; }
  &.danger:hover:not(:disabled) { border-color: #c62828; }
  &.ghost { color: #6b8079; }
}

.pn-dw-x {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: #a8abb2;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;

  &:hover { background: #f2f6f4; color: #606266; }
}

.pn-dw-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;

  &::-webkit-scrollbar { width: 7px; }
  &::-webkit-scrollbar-thumb { background: #d9e5df; border-radius: 4px; }
}

.pn-item {
  position: relative;
  background: #fff;
  border-radius: 7px;
  padding: 11px 13px 9px 15px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06), 0 4px 14px -10px rgba(15, 23, 42, 0.35);

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 9px;
    bottom: 9px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: #e6a23c;
  }

  &.lv-a::before { background: #f56c6c; }
  &.lv-b::before { background: #e6a23c; }
}

.pn-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pn-item-id { display: flex; align-items: center; gap: 10px; min-width: 0; }

.pn-no {
  font-family: ui-monospace, Menlo, monospace;
  font-size: 13px;
  font-weight: 600;
  color: #22332e;
}

.pn-name {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 13px;
  color: #303133;

  .el-icon { color: #909399; font-size: 13px; }
}

.pn-lv {
  height: 17px;
  padding: 0 6px;
  border-radius: 9px;
  font-size: 11px;
  line-height: 17px;
  background: #fdf2e2;
  color: #a8650f;

  &.lv-a { background: #fdeceb; color: #c62828; }
}

.pn-time {
  flex: 0 0 auto;
  font-size: 11px;
  color: #a2b0a9;
  font-family: ui-monospace, Menlo, monospace;
}

.pn-item-type {
  margin-top: 5px;
  font-size: 12.5px;
  color: #b8392f;
  font-weight: 500;
}

.pn-item-txt {
  margin-top: 2px;
  font-size: 13px;
  line-height: 21px;
  color: #303133;
  word-break: break-all;
}

.pn-item-acts {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 7px;
  padding-top: 7px;
  border-top: 1px solid #f3f6f4;
}

.pn-act {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 12.5px;
  line-height: 22px;
  cursor: pointer;

  &.detail { color: #2f6fed; }
  &.read { color: #22a35a; }
  &.close { color: #e23c3c; }

  &:hover { text-decoration: underline; }
}

.pn-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 60px 0;
  color: #a2b0a9;
  font-size: 13px;

  .el-icon { font-size: 28px; color: #cfdcd5; }
}

.pn-more {
  text-align: center;
  font-size: 12px;
  color: #909399;
  padding: 4px 0 8px;

  a { color: #0e8f6e; cursor: pointer; }
}

.pn-dw-foot {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 16px;
  background: #fff;
  border-top: 1px solid #ebeef5;
}

.pn-foot-link {
  border: none;
  background: transparent;
  color: #0e8f6e;
  font-size: 12.5px;
  cursor: pointer;

  &:hover { text-decoration: underline; }
}
</style>
