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

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(ElementPlus, { locale: zhCn })
app.directive('perm', permissionDirective)
app.mount('#app')

// 全局浮动标签：所有文本框统一「标签压在输入框上边框线」样式
installFloatingLabel(router)
