<template>
  <!--
    顶部路由标签栏
    - 保留左侧菜单：本组件只读 route/router，不改菜单逻辑。
    - 替代原面包屑：放在 MainLayout 的 el-header 中。
    - 标签数据来自 Pinia store；权限不过滤，完全跟随路由。
  -->
  <div ref="wrapRef" class="route-tabs">
    <div ref="scrollRef" class="tabs-scroll is-scroll-mode">
      <el-tabs v-model="activeKey" class="route-tabs__inner">
        <el-tab-pane v-for="tab in visibleTabs" :key="tab.key" :name="tab.key">
          <!-- 自定义标签内容：固定页显示锁图标，普通页显示关闭按钮 -->
          <template #label>
            <span class="tab-label" :class="{ 'is-closing': closingKey === tab.key, 'is-fixed': tab.fixed }"
              @click="switchTab(tab)">
              <el-icon v-if="tab.fixed" class="tab-lock"><Lock /></el-icon>
              <span class="tab-text">{{ tab.title }}</span>
              <el-icon v-if="tab.closable" class="tab-close" title="关闭标签" @click.stop="requestClose(tab)">
                <Close />
              </el-icon>
            </span>
          </template>
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>
<script setup>
/**
 * 顶部路由标签栏：交互流程
 * ------------------------------------------------------------------
 * 1. 左侧菜单点击 -> vue-router 变化 -> watch(route.fullPath) -> store.syncRoute()
 *    -> 自动新增标签并激活；浏览器前进/后退同样触发这个 watch，所以激活态同步。
 * 2. 点击标签 -> router.push(tab.fullPath) -> 路由 watch 回填激活态。
 * 3. 关闭标签 -> 未保存数据检查（有则必定提醒）-> 参数 tab.close.confirm 为 true 时再弹常规确认
 *    -> 180ms 淡出动画 -> store.closeTab() -> 若关闭的是当前标签，自动 router.push 相邻标签。
 * 4. 刷新页面 -> MainLayout 调用 store.restore() -> sessionStorage 恢复标签与激活项。
 * 5. 标签顺序严格按打开顺序排列，永不重排；宽度不足时横向滚动，并把当前激活标签滚进视野。
 */
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { Close, Lock } from '@element-plus/icons-vue'
import { useRouteTabsStore } from '@/store/routeTabs'
import { v2Api, v2Try } from '@/utils/v2'

const route = useRoute()
const router = useRouter()
const tabs = useRouteTabsStore()

/** 参数键：关闭标签页是否弹窗确认（默认 false = 直接关闭），由「系统参数中心」维护。 */
const TAB_CLOSE_CONFIRM_KEY = 'tab.close.confirm'
const closeConfirm = ref(false)

async function loadCloseConfirm() {
  const p = await v2Try(v2Api.paramGet(TAB_CLOSE_CONFIRM_KEY), null)
  closeConfirm.value = String(p?.value ?? '').trim().toLowerCase() === 'true'
}
function onParamChanged(e) {
  const key = e?.detail?.key
  if (!key || key === TAB_CLOSE_CONFIRM_KEY) loadCloseConfirm()
}

const wrapRef = ref(null)
const scrollRef = ref(null)
const closingKey = ref('')

/** 路由变化统一入口：新增标签 + 同步激活（前进/后退也走这里）。 */
watch(() => route.fullPath, () => {
  tabs.syncRoute(route)
}, { immediate: true })

/** activeKey 双向绑定：组件内部只改 Pinia，不直接改 URL。 */
const activeKey = computed({
  get: () => tabs.activeKey,
  set: (value) => tabs.setActive(value)
})

/** 可见标签 = 全部标签，顺序即打开顺序（不折叠、不重排，避免切换时位置跳动）。 */
const visibleTabs = computed(() => tabs.tabs)

/** 把当前激活标签滚进可视区（只滚动标签条自身，不滚动页面）。 */
function scrollActiveIntoView() {
  const box = scrollRef.value
  if (!box) return
  const el = box.querySelector('.el-tabs__item.is-active')
  if (!el) return
  const er = el.getBoundingClientRect()
  const wr = box.getBoundingClientRect()
  if (er.left < wr.left) box.scrollLeft -= (wr.left - er.left + 12)
  else if (er.right > wr.right) box.scrollLeft += (er.right - wr.right + 12)
}
watch(() => `${tabs.activeKey}|${visibleTabs.value.length}`, () => { nextTick(scrollActiveIntoView) })

/** 点击标签：直接 router.push，激活态仍由路由 watch 同步，避免依赖 el-tabs 回调参数结构。 */
function switchTab(tab) {
  if (!tab || tab.fullPath === route.fullPath) return
  router.push(tab.fullPath)
}

/**
 * 关闭标签：
 * 1) 预留的未保存数据检查（store.registerDirtyCheck）；
 * 2) 常规防误关确认；
 * 3) 添加 closing 动画类，180ms 后真正移除并跳转相邻标签。
 */
async function requestClose(tab) {
  if (!tab?.closable) return

  // 扩展点：业务页可注册 dirty check，返回 true 时弹二次提醒（未保存数据提醒不受参数控制，始终提示）。
  if (tabs.checkDirty(tab.key)) {
    try {
      await ElMessageBox.confirm(
        `「${tab.title}」可能存在未保存的数据，关闭后将丢失。是否继续关闭？`,
        '未保存提醒',
        { type: 'warning', confirmButtonText: '仍然关闭', cancelButtonText: '返回编辑' }
      )
    } catch (e) { return }
  } else if (closeConfirm.value) {
    // 参数 tab.close.confirm=true 时才做常规防误关确认；默认 false 直接关闭
    try {
      await ElMessageBox.confirm(`确认关闭标签「${tab.title}」？`, '关闭标签', { type: 'warning' })
    } catch (e) { return }
  }

  closingKey.value = tab.key
  await new Promise((resolve) => setTimeout(resolve, 180))
  const nextFullPath = tabs.closeTab(tab.key)
  closingKey.value = ''
  if (nextFullPath && nextFullPath !== route.fullPath) router.push(nextFullPath)
}

onMounted(() => {
  loadCloseConfirm()
  window.addEventListener('hms:param-changed', onParamChanged)
  nextTick(scrollActiveIntoView)
})

onBeforeUnmount(() => {
  window.removeEventListener('hms:param-changed', onParamChanged)
})
</script>
<style scoped lang="scss">
.route-tabs {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  height: 46px;
  gap: 8px;
}

.tabs-scroll {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
  &.is-scroll-mode :deep(.el-tabs__nav) { min-width: max-content; }
}

/* ---------- 深度修改 Element Plus Tabs ---------- */
.route-tabs :deep(.el-tabs) {
  height: 46px;
  --el-tabs-header-height: 46px;
}
.route-tabs :deep(.el-tabs__header) {
  margin: 0;
  height: 46px;
  border-bottom: none;
}
.route-tabs :deep(.el-tabs__nav-wrap),
.route-tabs :deep(.el-tabs__nav-scroll) {
  height: 46px;
  overflow: visible;
}
.route-tabs :deep(.el-tabs__nav-wrap::after) { display: none; }
.route-tabs :deep(.el-tabs__nav) {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 46px;
}
.route-tabs :deep(.el-tabs__item) {
  height: 46px;
  line-height: 46px;
  padding: 0 15px !important;
  font-size: 15px;
  letter-spacing: .2px;
  color: #8a94a6;
  transition: color .22s ease, background-color .22s ease;
  &:hover { color: #1668dc; background: #f7faff; }
}
.route-tabs :deep(.el-tabs__item.is-active) {
  color: #111827;
  font-weight: 700;
}
/* 亮色滑动下划线：Element Plus 通过 transform 移动 active-bar，这里改颜色并补平滑曲线。 */
.route-tabs :deep(.el-tabs__active-bar) {
  height: 3px;
  bottom: 1px;
  border-radius: 3px;
  background: linear-gradient(90deg, #19b9a3 0%, #1668dc 100%);
  box-shadow: 0 1px 6px rgba(22, 104, 220, .28);
  transition: transform .28s cubic-bezier(.4, 0, .2, 1), width .28s cubic-bezier(.4, 0, .2, 1);
}
/* 隐藏 el-tabs 内容区，标签栏只做导航，页面内容仍由 MainLayout 的 router-view 渲染。 */
.route-tabs :deep(.el-tabs__content) { display: none; }

.tab-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  transition: opacity .18s ease, transform .18s ease;
}
.tab-text { display: inline-block; }
.tab-lock { color: #1668dc; font-size: 13px; }
.tab-close {
  color: #a8b2c1;
  font-size: 13px;
  border-radius: 50%;
  padding: 2px;
  transition: color .18s, background-color .18s;
  &:hover { color: #f56c6c; background: #fee2e2; }
}
/* 删除动画：先淡出并轻微上移，180ms 后由 Pinia 真正移除标签。 */
.tab-label.is-closing { opacity: 0; transform: translateY(-5px) scale(.96); }
</style>
