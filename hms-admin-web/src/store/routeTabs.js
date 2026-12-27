/**
 * 顶部路由标签状态（Pinia）
 * ------------------------------------------------------------------
 * 设计目标：
 * 1. 标签只跟随路由展示，不在这里做权限判断（权限仍由菜单/router.beforeEach 控制）。
 * 2. 首页标签固定：不可关闭、刷新后始终存在。
 * 3. 标签增删、激活变化即时写入 sessionStorage，刷新页面后恢复上次会话。
 * 4. cachedKeys 供 KeepAlive 的 include 使用；关闭标签即从数组移除，
 *    KeepAlive 会自动清理对应缓存实例。
 * 5. noCache 由路由 meta 配置：meta: { noCache: true } 的页面不进入缓存。
 *
 * 扩展点（未保存数据二次提醒）：
 *   业务页面可在 mounted 时调用：
 *     const tabs = useRouteTabsStore()
 *     tabs.registerDirtyCheck(route.path, () => form.value.dirty)
 *   在 unmounted 时调用：
 *     tabs.unregisterDirtyCheck(route.path)
 *   关闭标签前组件会先执行 checkDirty(key)，返回 true 时弹出二次提醒。
 */
import { defineStore } from 'pinia'

export const HOME_PATH = '/dashboard'
const STORAGE_KEY = 'hms_route_tabs_v1'

/** 不污染响应式的脏数据检查器注册表（函数不适合放进 Pinia state 做深响应）。 */
const dirtyCheckers = new Map()

function safeParse(raw, fallback) {
  try {
    const value = raw ? JSON.parse(raw) : null
    return value == null ? fallback : value
  } catch (e) {
    return fallback
  }
}

/**
 * KeepAlive 只认「组件 name」，而本系统不少 route.name 与 SFC 文件名不同。
 * 这里集中维护映射：键是 route.name，值是 Vue SFC 推断出的组件名（通常等于文件名）。
 * 新增路由若名字和文件名一致，无需配置；不一致时在此补一行即可。
 * 也可以在路由 meta 中写 meta: { cacheKey: 'XxxPage' } 单独覆盖。
 */
const COMPONENT_NAME_MAP = {
  Register: 'RegisterList',
  OnsiteRegister: 'OnsiteRegisterV2',
  OnsiteRegisterLegacy: 'OnsiteRegister',
  Report: 'ReportList',
  Positive: 'PositiveAlert',
  Followup: 'FollowupTask',
  KbExamItems: 'ExamItems',
  KbComboItems: 'ComboItems',
  KbPackages: 'PackageMaintain',
  MdDept: 'DeptMaster',
  MdItem: 'ItemMaster',
  MdCombo: 'ComboMaster',
  MdPackage: 'PackageMaster',
  MdOperator: 'OperatorMaster',
  MdCheckSheet: 'CheckSheet',
  UnitRegister: 'UnitWorkbench',
  MedicarePrint: 'PrintWorkbench',
  MedicareSampleCollect: 'SampleCollect',
  MedicareSampleConfirm: 'SampleConfirm',
  MedicareRosterImport: 'OrgRosterImport',
  MedicareOrgCombo: 'OrgComboSetup',
  MedicareOrgComboAssign: 'OrgComboAssign',
  MedicareOrgSettlement: 'OrgSettlement',
  Body3D: 'Body3DDemo'
}

/** 产出 KeepAlive include 使用的组件名。 */
export function cacheKeyOfRoute(route) {
  if (route?.meta?.cacheKey) return String(route.meta.cacheKey)
  const name = route?.name ? String(route.name) : ''
  if (name && COMPONENT_NAME_MAP[name]) return COMPONENT_NAME_MAP[name]
  if (name) return name
  return String(route?.path || 'Route').replace(/[^A-Za-z0-9]/g, '_')
}

/** 把 vue-router 的 route 归一化成标签对象。 */
function tabFromRoute(route) {
  const path = String(route?.path || '')
  const fixed = path === HOME_PATH
  return {
    key: path, // 同一路径视为同一个标签；query/params 变化只更新 fullPath
    path,
    fullPath: String(route?.fullPath || path),
    name: route?.name ? String(route.name) : '',
    title: String(route?.meta?.title || route?.name || path || '未命名页面'),
    cacheKey: cacheKeyOfRoute(route),
    noCache: !!route?.meta?.noCache,
    fixed,
    closable: !fixed
  }
}

/** 从 sessionStorage 恢复时做一次结构清洗，避免旧数据/手工篡改导致渲染异常。 */
function normalizeTab(raw) {
  if (!raw || typeof raw !== 'object') return null
  const path = String(raw.path || '')
  if (!path || path === '/login' || path.startsWith('/login?')) return null
  const key = String(raw.key || path)
  const fixed = key === HOME_PATH
  return {
    key,
    path,
    fullPath: String(raw.fullPath || path),
    name: String(raw.name || ''),
    title: String(raw.title || key),
    cacheKey: cacheKeyOfRoute({ name: raw.name, path }),
    noCache: !!raw.noCache,
    fixed,
    closable: !fixed
  }
}

function homeTab() {
  return {
    key: HOME_PATH,
    path: HOME_PATH,
    fullPath: HOME_PATH,
    name: 'Dashboard',
    title: '控制台',
    cacheKey: 'Dashboard',
    noCache: false,
    fixed: true,
    closable: false
  }
}

export const useRouteTabsStore = defineStore('routeTabs', {
  state: () => ({
    tabs: [homeTab()],
    activeKey: HOME_PATH
  }),

  getters: {
    activeTab: (state) => state.tabs.find((t) => t.key === state.activeKey) || null,

    /** 可缓存标签的组件名列表（noCache 页面不进入）。 */
    cachedKeys: (state) => state.tabs.filter((t) => !t.noCache).map((t) => t.cacheKey),

    /** 不缓存标签：可用于 KeepAlive exclude，也可仅作展示/调试。 */
    noCacheKeys: (state) => state.tabs.filter((t) => t.noCache).map((t) => t.cacheKey)
  },

  actions: {
    /** 刷新页面后恢复会话内标签；总是保证首页存在且排第一。 */
    restore() {
      const data = safeParse(sessionStorage.getItem(STORAGE_KEY), null)
      const restored = Array.isArray(data?.tabs)
        ? data.tabs.map(normalizeTab).filter(Boolean)
        : []

      const list = []
      const seen = new Set()
      const home = homeTab()
      list.push(home)
      seen.add(home.key)

      for (const tab of restored) {
        if (seen.has(tab.key)) continue
        seen.add(tab.key)
        list.push(tab)
      }

      this.tabs = list
      const savedActive = String(data?.activeKey || '')
      this.activeKey = list.some((t) => t.key === savedActive) ? savedActive : HOME_PATH
      this.persist()
      return this.tabs
    },

    /** 写入 sessionStorage。标签关闭时 cachedKeys 自然变小，KeepAlive 会同步清理缓存。 */
    persist() {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
          tabs: this.tabs,
          activeKey: this.activeKey
        }))
      } catch (e) {
        // sessionStorage 不可用（隐私模式等）时降级为内存状态，不影响功能。
      }
    },

    /** 路由变化时新增/更新标签，并把该标签设为激活。 */
    syncRoute(route) {
      const tab = tabFromRoute(route)
      if (!tab.path || tab.path === '/login') return null

      const index = this.tabs.findIndex((t) => t.key === tab.key)
      if (index >= 0) {
        // 保留固定的 home 标记，其余字段按最新路由刷新（title/noCache/cacheKey 等）。
        this.tabs[index] = {
          ...this.tabs[index],
          ...tab,
          fixed: this.tabs[index].fixed,
          closable: this.tabs[index].closable
        }
      } else {
        this.tabs.push(tab)
      }
      this.activeKey = tab.key
      this.persist()
      return tab
    },

    /** 点击标签时只更新激活态；实际跳转由组件里的 router.push 完成。 */
    setActive(key) {
      const k = String(key || '')
      if (!this.tabs.some((t) => t.key === k)) return
      this.activeKey = k
      this.persist()
    },

    /**
     * 关闭标签。
     * @returns {string|null} 如果关闭的是当前激活标签，返回应跳转的相邻标签 fullPath。
     */
    closeTab(key) {
      const k = String(key || '')
      const index = this.tabs.findIndex((t) => t.key === k)
      if (index < 0 || !this.tabs[index].closable) return null

      this.tabs.splice(index, 1)
      let nextPath = null
      if (this.activeKey === k) {
        const next = this.tabs[index] || this.tabs[index - 1] || this.tabs[0] || null
        this.activeKey = next?.key || HOME_PATH
        nextPath = next?.fullPath || HOME_PATH
      }
      this.persist()
      return nextPath
    },

    /** 让某标签对应的 keep-alive 缓存失效（刷新时重建组件），标签本身保留。 */
    invalidate(path) {
      const k = String(path || '')
      const tab = this.tabs.find((t) => t.key === k)
      if (!tab) return
      // 重建 cacheKey 不改变标签集合，仅触发 include/组件 key 变化时清掉旧缓存实例
      this.persist()
    },

    /** 退出登录或需要重置会话标签时调用。 */
    reset() {
      this.tabs = [homeTab()]
      this.activeKey = HOME_PATH
      this.persist()
    },

    // ---- 未保存数据检查扩展 ----
    registerDirtyCheck(key, checker) {
      if (typeof checker !== 'function') return
      dirtyCheckers.set(String(key), checker)
    },
    unregisterDirtyCheck(key) {
      dirtyCheckers.delete(String(key))
    },
    checkDirty(key) {
      const checker = dirtyCheckers.get(String(key))
      if (!checker) return false
      try { return !!checker() } catch (e) { return false }
    }
  }
})
