/**
 * P2-4 演示页收敛。
 *
 * 系统里有一批「排版原型 / 对比版本 / 3D 演示」页面（科室体检 1 的二十版对比、
 * 单位界面十版、编辑单位、单位合同、自助机版本对比、人体 3D 结构图）。
 * 它们开发期很有用，但对外交付和上生产时必须一键藏起来，避免客户看到「试验田」。
 *
 * 开关走系统参数 {@code demo.visible}（系统设置 → 系统参数，布尔）：
 * - true（开发默认）：菜单显示，页面顶部标「演示」角标；
 * - false：菜单整组消失，直接输 URL 也会被路由守卫拦回首页。
 *
 * 参数在应用启动时读一次（登录态下），运行中改了需要刷新页面生效 —— 参数本身不是高频操作，
 * 用轮询去追反而增加无谓请求。
 */
import { reactive } from 'vue'
import { v2Api } from '@/utils/v2'

/**
 * 演示/原型页短名。
 *
 * 注意：同一个页面在「菜单定义」与「路由表」里的写法并不一致 ——
 * 菜单里写的是 `/dept-exam-versions`，路由里是 `register/dept-exam-versions`（完整 `/register/dept-exam-versions`）。
 * 所以不能拿整条路径做相等比较，统一按「路径末段」匹配，两处都能命中。
 */
export const DEMO_SLUGS = [
  'dept-exam-versions',
  'dept-exam-tabular',
  'unit-center-versions',
  'unit-edit-proto',
  'unit-contract-proto',
  'kiosk',
  'body3d'
]

/** 完整路径（兼容旧引用） */
export const DEMO_PATHS = DEMO_SLUGS.map((s) => '/' + s)

export const demoState = reactive({ visible: true, loaded: false })

export function isDemoPath(path) {
  if (!path) return false
  const p = String(path).replace(/\/+$/, '')
  return DEMO_SLUGS.some((s) => p === '/' + s || p.endsWith('/' + s))
}

/**
 * 读取开关。取不到（后端没起 / 无权限）时按「显示」处理，不能让开发环境整体不可用。
 */
export async function loadDemoVisible() {
  try {
    const d = await v2Api.paramGet('demo.visible')
    const v = d && typeof d === 'object' ? d.value : d
    demoState.visible = !(v === false || v === 0 || String(v).toLowerCase() === 'false' || String(v) === '0')
  } catch (e) {
    demoState.visible = true
  } finally {
    demoState.loaded = true
  }
  try {
    localStorage.setItem('hms_demo_visible', demoState.visible ? '1' : '0')
  } catch (e) { /* 忽略 */ }
  return demoState.visible
}

/** 同步读取上次结果，供路由守卫在启动早期判断。 */
export function demoVisibleCached() {
  if (demoState.loaded) return demoState.visible
  try {
    const v = localStorage.getItem('hms_demo_visible')
    if (v === '0') return false
    if (v === '1') return true
  } catch (e) { /* 忽略 */ }
  return true
}
