/**
 * 必填 / 格式校验失败时的「闪红框」通用工具。
 *
 * 约定：字段容器（.f / .el-form-item / 任意包裹层）上写 data-k="字段键"，
 * 保存前把不合格字段的键传进来，这里负责加 .hms-bad（红框 + 连闪三下），
 * 用户一改值就自动摘掉。样式定义在 src/styles/index.scss 的「必填校验失败」段。
 */

/** 给一个元素加闪红框（先移除再加，保证动画能重播） */
export function flashBad(el) {
  if (!el || !el.classList) return
  el.classList.remove('hms-bad')
  // 强制回流，避免同一帧内 remove/add 被浏览器合并导致动画不重播
  void el.offsetWidth
  el.classList.add('hms-bad')
}

/** 清掉某个字段的红框 */
export function clearBad(el) {
  if (el && el.classList) el.classList.remove('hms-bad')
}

/** 清掉 root 内所有红框 */
export function clearAllBad(root = document) {
  root.querySelectorAll('.hms-bad').forEach((el) => el.classList.remove('hms-bad'))
}

/** 找到 root 内 key 对应的字段容器 */
export function byKey(key, root = document) {
  return root.querySelector(`[data-k="${key}"]`)
}

/**
 * 按 keys 依次点亮红框，并把第一个滚到可视区、尽力聚焦。
 * @returns {Element|null} 第一个出错的容器
 */
export function markBad(keys, root = document) {
  const first = []
  ;(keys || []).forEach((k) => {
    const el = byKey(k, root)
    if (el) {
      flashBad(el)
      first.push(el)
    }
  })
  const head = first[0] || null
  if (head) {
    head.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const input = head.querySelector('input:not([type=hidden]), select, textarea')
    if (input) input.focus({ preventScroll: true })
  }
  return head
}

/** 输入 / 选择时自动摘红框（事件委托用） */
export function clearBadFromEvent(ev) {
  const t = ev && ev.target
  const box = t && t.closest ? t.closest('[data-k]') : null
  if (box) clearBad(box)
}

/* ---------- 常用格式判断 ---------- */
/** 空值（空串、纯空格、占位破折号）一律算没填 */
export const isBlank = (v) => {
  const s = String(v == null ? '' : v).trim()
  return s === '' || s === '—' || s === '-' || s === '无'
}
export const isMobile = (v) => /^1[3-9]\d{9}$/.test(String(v || '').trim())
export const isTel = (v) => /^0\d{2,3}-?\d{7,8}(-\d{1,6})?$/.test(String(v || '').trim())
/** 电话：手机或座机都算合格 */
export const isPhone = (v) => isMobile(v) || isTel(v)
export const isZip = (v) => /^\d{6}$/.test(String(v || '').trim())
export const isAreaCode = (v) => /^\d{6}$/.test(String(v || '').trim())
export const isCreditCode = (v) => /^[0-9A-Za-z]{18}$/.test(String(v || '').trim())
export const isEmail = (v) => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(String(v || '').trim())
