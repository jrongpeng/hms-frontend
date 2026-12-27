/** 团体端用户状态：团体账号权限、companyId 数据边界、消息红点 */
import { defineStore } from 'pinia'
import request from '@/utils/request'

export const ENT_PERMS = ['ent:employee', 'ent:employee:export', 'ent:report:view', 'ent:summary', 'ent:message']

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('hms_token') || '',
    userInfo: JSON.parse(localStorage.getItem('hms_user') || 'null') || {},
    permissions: JSON.parse(localStorage.getItem('hms_permissions') || '[]'),
    companyId: localStorage.getItem('hms_company_id') || '',
    unreadCount: 0
  }),
  getters: { logged: (s) => !!s.token },
  actions: {
    async login(payload) {
      const data = await request.post('/admin/auth/login', payload)
      this.setLogin(data, payload.companyId)
      return data
    },
    /** 后端暂无团体账号时，使用本地演示登录态，保证界面完整可验证 */
    loginDemo(payload) {
      this.setLogin({
        accessToken: 'demo-enterprise-token', refreshToken: '',
        userInfo: {
          username: payload.username || 'ent_admin', realName: '团体对接人', jobNo: 'ENT001',
          userType: 2, companyId: payload.companyId, companyName: payload.companyName || '星辰科技有限公司',
          permissions: ENT_PERMS
        }
      }, payload.companyId)
    },
    setLogin(data, companyId) {
      this.token = data.accessToken
      this.userInfo = data.userInfo || {}
      this.permissions = data.userInfo?.permissions?.length ? data.userInfo.permissions : ENT_PERMS
      this.companyId = String(companyId || data.userInfo?.companyId || '')
      localStorage.setItem('hms_token', this.token)
      localStorage.setItem('hms_user', JSON.stringify(this.userInfo))
      localStorage.setItem('hms_permissions', JSON.stringify(this.permissions))
      localStorage.setItem('hms_company_id', this.companyId)
    },
    async restore() {
      if (!this.token) return false
      // 演示登录态不向后端校验，避免本地演示被 401 打断
      if (this.token.startsWith('demo-')) return true
      try {
        const me = await request.get('/admin/auth/me')
        this.userInfo = me
        this.permissions = me.permissions?.length ? me.permissions : ENT_PERMS
        localStorage.setItem('hms_user', JSON.stringify(me))
        localStorage.setItem('hms_permissions', JSON.stringify(this.permissions))
        return true
      } catch (e) { this.logout(); return false }
    },
    logout() {
      this.token = ''; this.userInfo = {}; this.permissions = []; this.companyId = ''
      ;['hms_token', 'hms_user', 'hms_permissions', 'hms_company_id'].forEach((k) => localStorage.removeItem(k))
    },
    hasPerm(code) { return !code || this.permissions.includes(code) || this.permissions.includes('*:*') },
    setUnread(n) { this.unreadCount = n }
  }
})
