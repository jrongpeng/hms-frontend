/** 用户状态：登录、权限、菜单动态渲染、消息红点 */
import { defineStore } from 'pinia'
import request from '@/utils/request'

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('hms_token') || '',
    userInfo: JSON.parse(localStorage.getItem('hms_user') || 'null') || {},
    permissions: JSON.parse(localStorage.getItem('hms_permissions') || '[]'),
    unreadCount: 0
  }),
  getters: {
    logged: (s) => !!s.token
  },
  actions: {
    async login(payload) {
      const data = await request.post('/admin/auth/login', payload)
      this.setLogin(data)
      return data
    },
    setLogin(data) {
      this.token = data.accessToken
      this.userInfo = data.userInfo || {}
      this.permissions = data.userInfo?.permissions || []
      localStorage.setItem('hms_token', this.token)
      localStorage.setItem('hms_refresh_token', data.refreshToken || '')
      localStorage.setItem('hms_user', JSON.stringify(this.userInfo))
      localStorage.setItem('hms_permissions', JSON.stringify(this.permissions))
    },
    async restore() {
      if (!this.token) return false
      try {
        const me = await request.get('/admin/auth/me')
        this.userInfo = me
        this.permissions = me.permissions || []
        localStorage.setItem('hms_user', JSON.stringify(me))
        localStorage.setItem('hms_permissions', JSON.stringify(this.permissions))
        return true
      } catch (e) {
        this.logout()
        return false
      }
    },
    logout() {
      this.token = ''
      this.userInfo = {}
      this.permissions = []
      ;['hms_token', 'hms_refresh_token', 'hms_user', 'hms_permissions'].forEach((k) => localStorage.removeItem(k))
    },
    hasPerm(code) {
      return !code || this.permissions.includes(code) || this.permissions.includes('*:*') || this.permissions.includes('sys:admin')
    },
    setUnread(n) { this.unreadCount = n }
  }
})
