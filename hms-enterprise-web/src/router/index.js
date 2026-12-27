/** 团体端路由：仅团检相关功能，无院内管理菜单与路由 */
import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/store/user'

const routes = [
  { path: '/login', name: 'Login', component: () => import('@/views/Login.vue'), meta: { public: true } },
  {
    path: '/', component: () => import('@/layout/MainLayout.vue'), redirect: '/dashboard',
    children: [
      { path: 'dashboard', name: 'Dashboard', component: () => import('@/views/Dashboard.vue'), meta: { title: '团体概览', perms: ['ent:summary'] } },
      { path: 'employees', name: 'Employees', component: () => import('@/views/EmployeeList.vue'), meta: { title: '员工列表', perms: ['ent:employee'] } },
      { path: 'records', name: 'Records', component: () => import('@/views/EmployeeRecord.vue'), meta: { title: '体检记录', perms: ['ent:report:view'] } },
      { path: 'records/preview/:id', name: 'RecordPreview', component: () => import('@/views/RecordPreview.vue'), meta: { title: '报告预览', perms: ['ent:report:view'] } },
      { path: 'group-contract', name: 'GroupContract', component: () => import('@/views/GroupContract.vue'), meta: { title: '团体合同', perms: ['ent:summary'] } },
      { path: 'summary', name: 'Summary', component: () => import('@/views/Summary.vue'), meta: { title: '汇总报表', perms: ['ent:summary'] } },
      { path: 'message', name: 'Message', component: () => import('@/views/Message.vue'), meta: { title: '消息通知', perms: ['ent:message'] } }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({ history: createWebHistory(), routes })
router.beforeEach((to, from, next) => {
  const store = useUserStore()
  if (to.meta.public) return next()
  if (!store.logged) return next({ path: '/login', query: { redirect: to.fullPath } })
  const need = to.meta.perms || []
  if (need.length && !need.some((p) => store.hasPerm(p))) return next({ path: '/dashboard' })
  next()
})
export default router
