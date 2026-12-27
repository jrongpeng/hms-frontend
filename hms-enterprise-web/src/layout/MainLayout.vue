<template>
  <el-container class="layout">
    <el-aside :width="collapsed ? '64px' : '220px'" class="aside">
      <div class="brand">
        <span class="brand-mark">G</span>
        <span v-if="!collapsed" class="brand-name">团体健康管理</span>
      </div>
      <!-- 折叠后仅显示图标，与 Web 后台共用同一套交互规范 -->
      <el-menu :default-active="route.path" :collapse="collapsed" router
        background-color="#0d3b3b" text-color="#c7e5e2" active-text-color="#fff" @select="onMenuSelect">
        <el-menu-item v-for="m in menus" :key="m.path" :index="m.path">
          <el-icon><component :is="m.icon" /></el-icon>
          <template #title><span>{{ m.title }}</span></template>
        </el-menu-item>
      </el-menu>
      <div v-if="!collapsed" class="aside-tip">仅可见本团体员工数据<br />不含院内管理功能</div>
    </el-aside>
    <el-container>
      <el-header class="header">
        <el-button :icon="collapsed ? Expand : Fold" circle @click="collapsed = !collapsed" />
        <el-breadcrumb separator="/" class="crumb">
          <el-breadcrumb-item>团体端</el-breadcrumb-item>
          <el-breadcrumb-item>{{ route.meta.title || '团体概览' }}</el-breadcrumb-item>
        </el-breadcrumb>
        <div class="header-right">
          <MessageCenter />
          <span class="company-tag">{{ store.userInfo.companyName || '星辰科技有限公司' }}</span>
          <el-dropdown @command="onUserCommand">
            <span class="user">{{ store.userInfo.realName || store.userInfo.username || '团体对接人' }}</span>
            <template #dropdown>
              <el-dropdown-menu><el-dropdown-item command="logout">退出登录</el-dropdown-item></el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      <el-main class="main"><router-view /></el-main>
    </el-container>
  </el-container>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Expand, Fold, DataAnalysis, User, Document, Tickets, Bell, PieChart } from '@element-plus/icons-vue'
import { ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'
import MessageCenter from '@/components/MessageCenter.vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'

const route = useRoute()
const router = useRouter()
const store = useUserStore()
const collapsed = ref(false)
// 菜单按团体账号角色动态展示；院内管理菜单一律不渲染；V2.0 新增团体合同
const allMenus = [
  { path: '/dashboard', title: '团体概览', perm: 'ent:summary', icon: DataAnalysis },
  { path: '/employees', title: '员工列表', perm: 'ent:employee', icon: User },
  { path: '/records', title: '体检记录', perm: 'ent:report:view', icon: Document },
  { path: '/group-contract', title: '团体合同', perm: 'ent:summary', icon: Tickets },
  { path: '/summary', title: '汇总报表', perm: 'ent:summary', icon: PieChart },
  { path: '/message', title: '消息通知', perm: 'ent:message', icon: Bell }
]
const menus = computed(() => allMenus.filter((m) => store.hasPerm(m.perm)))
const nameOf = (path) => allMenus.find((m) => m.path === path)?.title || path

onMounted(() => {
  if (!store.userInfo?.username) store.restore()
  collapsed.value = localStorage.getItem('hms_menu_collapsed_ent') === '1'
})
function onMenuSelect(index) {
  v2Try(v2Api.menuClick(index, nameOf(index)), {}).catch(() => {})
  logAction('layout', 'menu.click', `打开团体端菜单：${nameOf(index)}`)
}
async function onUserCommand(cmd) {
  if (cmd === 'logout') {
    await ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' })
    store.logout(); router.push('/login')
  }
}
</script>
<style scoped lang="scss">
.layout { height:100vh; }
.aside { background:#0d3b3b; transition:width .2s; position:relative; }
.brand { height:60px; display:flex; align-items:center; gap:10px; padding:0 16px; color:#fff; border-bottom:1px solid rgba(255,255,255,.1); }
.brand-mark { display:inline-flex; align-items:center; justify-content:center; width:32px; height:32px; background:#0d9488; border-radius:8px; font-weight:800; }
.brand-name { font-weight:600; white-space:nowrap; }
.el-menu { border-right:none; }
.aside-tip { position:absolute; bottom:16px; left:16px; right:16px; color:#8fb9b5; font-size:12px; line-height:1.7; }
.header { background:#fff; display:flex; align-items:center; gap:16px; border-bottom:1px solid #e5e9f0; }
.crumb { flex:1; }
.header-right { display:flex; align-items:center; gap:14px; }
.company-tag { background:#e6f6f4; color:#0d9488; font-size:12px; padding:3px 8px; border-radius:4px; }
.user { cursor:pointer; }
.main { background:#f4f7fb; padding:0; overflow:auto; }
</style>
