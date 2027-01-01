/**
 * 自助服务 C 端管理接口（P2-3）。
 * 后端 SelfServiceAdminController，统一挂 /admin/v2/self。
 * C 端页面本身免登录（/open/self），这里只管入口二维码、统计与访问留痕。
 */
import request from '@/utils/request'

const B = '/admin/v2/self'
const get = (path, params) => request.get(B + path, { params, silent: true })

export const selfApi = {
  entry: () => get('/entry'),
  stats: () => get('/stats'),
  logPage: (params) => get('/log/page', params),
  /** 保存自助服务对外地址（写 sys_param self.service.base_url，二维码按它生成） */
  saveBaseUrl: (baseUrl) => request.post(B + '/base-url', { baseUrl }, { silent: true }),
  /**
   * 二维码是图片端点：`<img>` 带不了 Authorization 头，改用 ?tk=<token> 传令牌；
   * 地址必须走「当前访问的后端」（同源 / 代理），不能用对外地址——对外地址患者手机能通、
   * 运营这台机器不一定能通，图片就会加载失败。
   */
  qrUrl: (size = 360) => {
    const tk = localStorage.getItem('hms_token') || ''
    const base = import.meta.env.VITE_API_BASE || ''
    return base + B + '/qr.png?size=' + size + '&t=' + Date.now() + (tk ? '&tk=' + encodeURIComponent(tk) : '')
  }
}

export const ACTION_NAME = {
  AUTH: '身份核验',
  HOME: '查看体检单',
  ARRIVE: '自助报到',
  GUIDE: '导检单打印',
  PAY: '缴费查询',
  REPORT: '报告查询',
  OCC: '职业问卷'
}

export const RESULT_TAG = { OK: 'success', DENY: 'warning', FAIL: 'danger' }
export const RESULT_NAME = { OK: '成功', DENY: '拒绝', FAIL: '失败' }
