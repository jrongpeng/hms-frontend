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

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(ElementPlus, { locale: zhCn })
app.directive('perm', permissionDirective)
app.mount('#app')

// 全局浮动标签：所有文本框统一「标签压在输入框上边框线」样式
installFloatingLabel(router)

// 科室排序号缓存：全站排序按科室排序号 → 组合项目排序号
router.isReady().then(() => loadDeptSort())
router.afterEach((to) => {
  if (to.path !== '/login') loadDeptSort()
})
