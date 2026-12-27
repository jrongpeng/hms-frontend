/**
 * 自助机 API：刷证读卡、档案查询/建档、后端 PDF 生成、打印日志。
 * 后端接口未联调时全部回落到本地演示实现，保证大屏状态流转与打印双模式完整可验证。
 */
import request, { safeCall } from '@/utils/request'
import { archives, NEW_ID_CARD, findArchive, buildNewArchive } from '@/api/mock'

export const kioskApi = {
  /** 读证：真实设备接口优先；scenario 用于演示三类场景（existing / new / fail） */
  async readIdCard(scenario = 'existing') {
    if (scenario === 'fail') throw new Error('身份证读取失败：未检测到证件或读卡器无响应，请重新放置证件')
    const remote = await safeCall(request.get('/kiosk/idcard/read'), null)
    if (remote?.idCard) return { idCard: remote.idCard }
    const idCard = scenario === 'new' ? NEW_ID_CARD : archives[Math.floor(Math.random() * archives.length)].idCard
    return { idCard }
  },

  async findArchive(idCard) {
    const r = await safeCall(request.get('/kiosk/archive/find', { params: { idCard } }), null)
    if (r && r.idCard) return { ...r, isNew: false }
    return findArchive(idCard)
  },

  async createArchive(idCard) {
    const r = await safeCall(request.post('/kiosk/archive/create', { idCard }), null)
    if (r && r.archiveNo) return { ...r, isNew: true }
    return buildNewArchive(idCard)
  },

  /** 导检单 + 条码单统一走 PDF 模板填充，前端不再拼 HTML 套打页。 */
  async generatePdf(slip) {
    const items = Array.isArray(slip?.items) ? slip.items : []
    const res = await fetch('/admin/v2/pdf-template/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'PREVIEW',
        persons: [{
          person: slip,
          combos: items,
          items
        }],
        types: [1, 2],
        fileName: `导检单与条码单-${slip?.visitNo || ''}`
      })
    })
    if (!res.ok) throw new Error('PDF 模板服务不可用，请检查后端服务')
    const blob = await res.blob()
    return { url: URL.createObjectURL(blob), pdf: true }
  },

  /** 打印导检单/条码单时回填体检日期（后端已有日期则保持不变） */
  async confirmExamDate(data) {
    return safeCall(request.post('/kiosk/exam-date/confirm', data), null)
  },

  async logPrint(data) {
    return safeCall(request.post('/kiosk/print/log', {
      ...data, operator: '自助机', ip: '本机', time: new Date().toISOString()
    }), { ok: true })
  }
}
