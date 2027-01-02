import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import './styles/index.scss'
import App from './App.vue'
import router from './router'
import { permissionDirective } from './utils/permission'
import { installFloatingLabel } from './utils/floatingLabel'
import { loadDeptSort } from './utils/deptSort'
import { loadDemoVisible, demoState } from './utils/demo'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(ElementPlus, { locale: zhCn })
app.directive('perm', permissionDirective)

// P2-4 演示页收敛：登录态下先把 demo.visible 读回来再挂载，
// 保证「直接输 URL 访问原型页」在首屏就能被守卫拦住（否则守卫先跑会漏一次）。
const bootDemo = async () => {
  try {
    if (localStorage.getItem('hms_token') || localStorage.getItem('hms_user')) {
      await loadDemoVisible()
    }
  } catch (e) { /* 后端未起时按显示处理 */ }
}
bootDemo().finally(() => {
  app.mount('#app')
  // 守卫在 boot 之前就可能先用上次的缓存值拦了一次；参数读完发现其实是开启的，
  // 就自动把用户送回刚才想去的演示页，不让「开关已开却进不去」这种状态留着。
  if (demoState.visible) {
    try {
      const want = sessionStorage.getItem('hms_demo_blocked')
      if (want) {
        sessionStorage.removeItem('hms_demo_blocked')
        router.replace(want)
      }
    } catch (e) { /* 忽略 */ }
  } else {
    try { sessionStorage.removeItem('hms_demo_blocked') } catch (e) { /* 忽略 */ }
  }
})

// 全局浮动标签：所有文本框统一「标签压在输入框上边框线」样式
installFloatingLabel(router)

// 科室排序号缓存：全站排序按科室排序号 → 组合项目排序号
router.isReady().then(() => loadDeptSort())
router.afterEach((to) => {
  if (to.path !== '/login') {
    loadDeptSort()
    // 登录后（或 boot 时未拿到 token）补读一次演示页开关，菜单随之收敛
    if (!demoState.loaded) loadDemoVisible()
  }
})
