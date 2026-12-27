/**
 * 小程序 API 层。
 * 真实后端接口优先；接口未落地时回落到本地演示数据，保证 H5 预览下
 * 登录绑定、预约、报告、授权开关、通知全链路可完整走通。
 */
import { get, post, safeCall } from '@/utils/request'
import { campuses, packages, reports, messages, history, defaultUser } from '@/utils/mock'

const INSTITUTION_ID = '1000000000000000001'

export const captchaApi = {
  async send(phone) {
    const r = await safeCall(post('/miniapp/captcha/send', {}, { phone }), null)
    // 演示环境未接短信平台时返回固定验证码，便于验证登录链路
    return r || { demo: true, code: '123456' }
  }
}

export const authApi = {
  async login({ phone, code, openid }) {
    let real = null
    try {
      real = await post('/miniapp/login', {}, { institutionId: INSTITUTION_ID, openid })
      if (real?.accessToken) {
        uni.setStorageSync('hms_mini_token', real.accessToken)
        await post('/miniapp/bind-phone', {}, { phone, code })
      }
    } catch (e) { real = null }
    if (real?.accessToken) return { ...real, phone, openid }
    // 演示登录：openid 与手机号绑定落本地，二次进入免重复绑定
    uni.setStorageSync('hms_mini_token', 'demo-mini-token')
    uni.setStorageSync('hms_mini_openid', openid)
    uni.setStorageSync('hms_mini_phone', phone)
    return { accessToken: 'demo-mini-token', archiveId: defaultUser.archiveNo, phone, openid, demo: true }
  },
  logout() { uni.removeStorageSync('hms_mini_token'); return safeCall(post('/miniapp/logout'), { ok: true }) },
  isLogged() { return !!uni.getStorageSync('hms_mini_token') }
}

export const configApi = {
  async get(key) {
    const r = await safeCall(get('/miniapp/config/get', { key }), null)
    if (r?.value !== undefined) return r.value
    const local = uni.getStorageSync('hms_mini_config') || {}
    if (key in local) return local[key]
    // 默认配置
    return { 'report.pdf.mode': '实时生成', 'face.verify.report': false, 'kiosk.print.mode': 'local' }[key]
  },
  async save(data) {
    const local = uni.getStorageSync('hms_mini_config') || {}
    Object.assign(local, { [data.key]: data.value })
    uni.setStorageSync('hms_mini_config', local)
    return safeCall(post('/miniapp/config/save', data), { ok: true })
  }
}

export const bizApi = {
  campuses: async () => (await safeCall(get('/miniapp/campus/list'), null)) || campuses,
  /** 套餐按院区过滤：全院共享 + 本院区独享 */
  packages: async (campusId) => {
    const r = await safeCall(get('/miniapp/package/list', { campusId }), null)
    const list = Array.isArray(r) ? r : packages
    return list.filter((p) => !p.campusId || p.campusId === campusId)
  },
  appointment: (data) => safeCall(post('/miniapp/appointment/create', data), { ok: true, visitNo: `${data.campusId}TJ${Date.now().toString().slice(-6)}` }),
  reports: async () => (await safeCall(get('/miniapp/report/list'), null)) || reports,
  messages: async () => (await safeCall(get('/miniapp/message/list'), null)) || messages,
  history: async () => (await safeCall(get('/miniapp/visit/history'), null)) || history,
  async toggleCompanyView(allow) {
    uni.setStorageSync('hms_allow_company_view', allow)
    // 同步后端：关闭后团体端立即不可见对应报告
    return safeCall(post('/miniapp/auth/company-view', { allow }), { ok: true })
  },
  getCompanyView() {
    const v = uni.getStorageSync('hms_allow_company_view')
    return v === '' || v === undefined || v === null ? defaultUser.allowCompanyView : !!v
  },
  faceVerify: (data) => safeCall(post('/miniapp/face/verify', data), { ok: true, verified: true }),
  async saveQuestionnaire(data) { return safeCall(post('/miniapp/questionnaire/save', data), { ok: true }) }
}

export { safeCall }
