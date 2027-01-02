/**
 * C 端运营台接口层。
 * 后端 CPortalOpsController，统一挂 /admin/v2/c/ops；数据源是 C 端三表
 * （pe_c_member / pe_c_member_point / pe_c_quiz_answer）。
 */
import request from '@/utils/request'

const B = '/admin/v2/c/ops'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })

export const cOpsApi = {
  overview: () => get('/overview'),
  members: (params) => get('/members', params),
  memberPoints: (memberNo) => get('/member/points', { memberNo }),
  adjustPoint: (data) => post('/member/adjust', data),
  quiz: (params) => get('/quiz', params)
}

export const LEVEL_TAG = { SILVER: 'info', GOLD: 'warning', PLATINUM: '', DIAMOND: 'danger' }
