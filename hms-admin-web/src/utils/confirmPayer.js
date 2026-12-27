import { createApp, h } from 'vue'
import PayerConfirmDialog from '@/components/ui/PayerConfirmDialog.vue'

/**
 * 统一「支付方确认」弹窗（版一：二选一大按钮）。
 * 返回 '1' 单位支付 / '2' 个人支付 / '' 取消（含关闭窗口、按 Esc、点遮罩）。
 * 用独立 app 挂载，任何页面/工具函数里都能直接 await。
 */
export function confirmPayer(options = {}) {
  return new Promise((resolve) => {
    const host = document.createElement('div')
    host.className = 'pc-host'
    document.body.appendChild(host)
    let app = null
    let done = false
    const finish = (val) => {
      if (done) return
      done = true
      resolve(val)
      setTimeout(() => {
        try { app && app.unmount() } catch (e) { /* ignore */ }
        host.remove()
      }, 140)
    }
    app = createApp({
      name: 'PayerConfirmHost',
      render: () => h(PayerConfirmDialog, {
        ...options,
        onPick: (v) => finish(v),
        onCancel: () => finish('')
      })
    })
    app.mount(host)
  })
}

export default confirmPayer
