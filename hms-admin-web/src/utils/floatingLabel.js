/**
 * 全局浮动标签（第二种：标签压在输入框上边框线上）
 * ---------------------------------------------------------------------------
 * 一套机制覆盖三类入口：
 *  1) Element Plus 的 el-input / el-textarea —— 把 placeholder 镜像到容器 data-ph，
 *     由 CSS 的 ::before 画出来；原生 placeholder 变透明，只留作 :placeholder-shown 判定。
 *  2) 「纯文本」el-form（整个表单只有文本框）—— 直接用表单项的 label 文案当浮动标签，
 *     静态 label 收掉，输入框占满整行。
 *  3) 手写的原生 <input>/<textarea> —— 有静态 label（.rl/.lb/label）就把 label 收掉、
 *     把文案画到输入框边框上；没有 label 的（检索框）用 placeholder 当标签，聚焦/有值时上浮。
 *
 * 不处理：数字输入框、级联、颜色、分页跳页、穿梭框、表格单元格里的输入框。
 */

const SKIP = [
  '.el-select',
  '.el-date-editor',
  '.el-input-number',
  '.el-cascader',
  '.el-color-picker',
  '.el-pagination',
  '.el-transfer'
].join(',')

// 表单项里出现这些控件，就不算「纯文本表单」
const RICH = [
  '.el-select',
  '.el-switch',
  '.el-radio',
  '.el-checkbox',
  '.el-date-editor',
  '.el-input-number',
  '.el-cascader',
  '.el-slider',
  '.el-upload',
  '.el-rate'
].join(',')

// 原生 input 的静态标签常见写法
const NATIVE_LABEL = '.rl, .lb, .lbl, .label, .field-label, .form-label'
// 这些原生控件不是文本框（date / time 系列允许，它们只能靠静态标签，不能用 placeholder 模式）
const NATIVE_SKIP_TYPE = new Set([
  'checkbox', 'radio', 'file', 'color', 'range', 'hidden', 'image',
  'button', 'submit', 'reset'
])
const NATIVE_DATE_TYPE = new Set(['date', 'time', 'datetime-local', 'month', 'week'])

function readText(el) {
  const ph = el.getAttribute('placeholder')
  return ph && ph.trim() ? ph.trim() : ''
}

function textOf(el) {
  if (!el) return ''
  const t = (el.textContent || '').replace(/\s+/g, ' ').trim()
  return t.replace(/[*＊]/g, ' *').replace(/\s+/g, ' ').trim()
}

/** 标签是不是必填（label 里带 <i>*</i> 或直接写 * / ＊，以文案里是否出现星号为准，避免把图标 <i> 当星号） */
function hasRequiredStar(el) {
  if (!el) return false
  return /[*＊]/.test(el.textContent || '')
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function requiredStar(item) {
  const need = item.classList.contains('is-required') && !item.classList.contains('is-no-asterisk')
  return need ? ' *' : ''
}

/** 取「表单项 label / 纯文本表单」这一路的标签文案 */
function formItemLabel(box) {
  const item = box.closest('.el-form-item')
  if (!item) return ''
  const label = item.querySelector(':scope > .el-form-item__label')
  if (!label) return ''
  const text = textOf(label)
  if (!text) return ''
  // label 文案里自带星号时不再补一个，避免出现「体检类别 * *」
  return /[*＊]/.test(label.textContent || '') ? text : text + requiredStar(item)
}

function syncInput(box) {
  const wrapper = box.querySelector(':scope > .el-input__wrapper')
  if (!wrapper) return
  const inner = wrapper.querySelector(':scope > .el-input__inner')
  if (!inner) return

  const skip = box.closest(SKIP)
  // 有表单项 label 就优先用它（所有框的边框上都要有标签）；没有再用 placeholder 当标签
  const labeled = skip ? '' : formItemLabel(box)
  const ph = skip ? '' : readText(inner)
  const text = labeled || ph

  if (!text) {
    if (box.classList.contains('ff-input')) {
      box.classList.remove('ff-input', 'ff-labeled')
      box.removeAttribute('data-dup')
      wrapper.removeAttribute('data-ph')
      const old = box.querySelector(':scope > .ff-lb')
      if (old) old.remove()
      const oldTop = box.__ffTopLb
      if (oldTop) oldTop.remove()
      box.__ffTopLb = null
      box.classList.remove('ff-has-top')
    }
    return
  }
  if (wrapper.getAttribute('data-ph') !== text) wrapper.setAttribute('data-ph', text)
  box.classList.add('ff-input')
  box.classList.toggle('ff-labeled', !!labeled)

  // 标签画法：有表单项标签时，用一行真实文字排在输入框正上方（.ff-lb-top）。
  // 不能再压在输入框边框线上——Chrome 里 <input> 会把它自身矩形范围内的内容盖掉，
  // 压在边框上的字下半截就没了（用户看到的「字只显示一半」）。放在盒子外面一定是完整的。
  const content = box.parentElement && box.parentElement.classList.contains('el-form-item__content')
    ? box.parentElement
    : null
  const useTop = !!labeled && !!content

  if (useTop) {
    let top = box.__ffTopLb
    if (!top || !top.isConnected || top.parentElement !== content) {
      top = document.createElement('span')
      top.className = 'ff-lb ff-lb-top'
      content.insertBefore(top, box)
      box.__ffTopLb = top
    }
    if (top.textContent !== text) top.textContent = text
    box.classList.add('ff-has-top')
    // 盒内那份 span 不再需要
    const inBox = box.querySelector(':scope > .ff-lb')
    if (inBox) inBox.remove()
  } else {
    const oldTop = box.__ffTopLb
    if (oldTop) oldTop.remove()
    box.__ffTopLb = null
    box.classList.remove('ff-has-top')
    let lb = box.querySelector(':scope > .ff-lb')
    if (!lb) {
      lb = document.createElement('span')
      lb.className = 'ff-lb'
      box.appendChild(lb)
    }
    if (lb.textContent !== text) lb.textContent = text
  }
  // 占位文字与标签文案重复（如 标签“姓名”＋占位“姓名”）时，把占位收掉免得一行两遍
  const dup = !!labeled && !!ph && ph.replace(/[*＊\s]/g, '') === labeled.replace(/[*＊\s]/g, '')
  box.toggleAttribute('data-dup', dup)
}

function syncTextarea(box) {
  const inner = box.querySelector(':scope > .el-textarea__inner')
  if (!inner) return

  const skip = box.closest(SKIP)
  const labeled = skip ? '' : formItemLabel(box)
  const ph = skip ? '' : readText(inner)
  const text = labeled || ph

  if (!text) {
    if (box.classList.contains('ff-textarea')) {
      box.classList.remove('ff-textarea', 'ff-labeled')
      box.removeAttribute('data-dup')
      box.removeAttribute('data-ph')
    }
    return
  }
  if (box.getAttribute('data-ph') !== text) box.setAttribute('data-ph', text)
  box.classList.add('ff-textarea')
  box.classList.toggle('ff-labeled', !!labeled)
  const dup = !!labeled && !!ph && ph.replace(/[*＊\s]/g, '') === labeled.replace(/[*＊\s]/g, '')
  box.toggleAttribute('data-dup', dup)
}

/* ------------------------------------------------------------------ */
/* Element Plus 下拉框（el-select）                                     */
/* ------------------------------------------------------------------ */

// 表格单元格里的下拉、分页条里的每页条数、日期/数字/级联内部的都不动
const SELECT_SKIP = 'td, th, .el-table, .el-pagination, .el-transfer, .el-date-editor, .el-input-number, .el-cascader'

function clearSelect(box, wrapper) {
  box.classList.remove('ff-select', 'ff-labeled')
  if (wrapper) wrapper.removeAttribute('data-ph')
}

function syncSelect(box) {
  const wrapper = box.querySelector(':scope > .el-select__wrapper')
  if (!wrapper) return
  if (box.closest(SELECT_SKIP)) {
    clearSelect(box, wrapper)
    return
  }
  // 有表单项 label 就压到边框；没有就用下拉自身的占位文字当标签（聚焦时上浮，选中值后只显示值）
  const labeled = formItemLabel(box)
  const phEl = wrapper.querySelector('.el-select__placeholder')
  // 只有空值（is-transparent）时那个文案才是「占位」，有值时它是选中的显示值，不能拿来当标签
  const empty = !!phEl && phEl.classList.contains('is-transparent')
  const ph = empty ? (phEl.textContent || '').replace(/\s+/g, ' ').trim() : ''
  const text = labeled || (ph.length >= 2 ? ph : '')
  if (!text) {
    // 已经装饰过的保留（清空后还要用它把占位画回来），没装饰过的就按原样
    return
  }
  if (wrapper.getAttribute('data-ph') !== text) wrapper.setAttribute('data-ph', text)
  box.classList.add('ff-select')
  box.classList.toggle('ff-labeled', !!labeled)
}

/* ------------------------------------------------------------------ */
/* Element Plus 日期 / 时间选择器（el-date-editor）                      */
/* 单选（日历图标在左）与区间（开始日期 ~ 结束日期）共用一套              */
/* ------------------------------------------------------------------ */

const DATE_SKIP = 'td, th, .el-table, .el-pagination, .el-transfer'

function clearDate(box) {
  box.classList.remove('ff-date', 'ff-labeled')
  box.removeAttribute('data-ph')
}

function syncDate(box) {
  if (box.closest(DATE_SKIP)) {
    clearDate(box)
    return
  }
  // 日期控件框内是「选择日期 / 开始日期 / 结束日期」，不能当字段名：
  // 只在有表单项 label 时，把 label 压到边框线上；没有 label 的保持原样
  const labeled = formItemLabel(box)
  if (!labeled) {
    clearDate(box)
    return
  }
  if (box.getAttribute('data-ph') !== labeled) box.setAttribute('data-ph', labeled)
  box.classList.add('ff-date', 'ff-labeled')
}

/* ------------------------------------------------------------------ */
/* 原生 input / textarea                                               */
/* ------------------------------------------------------------------ */

function nativeLabelOf(input) {
  const parent = input.parentElement
  if (!parent) return null
  const isLabel = (x) =>
    !!x && (x.tagName === 'LABEL' || (x.matches && x.matches(NATIVE_LABEL)))
  const wrapsField = (x) => x.tagName === 'LABEL' && !!x.querySelector('input, textarea, select')

  // 输入框前面紧邻的标签
  let prev = input.previousElementSibling
  while (prev) {
    if (isLabel(prev) && !wrapsField(prev)) return prev
    prev = prev.previousElementSibling
  }
  // 父级里只有一个标签时也算（<label class="field"><span class="lb">…</span><input></label>）
  const pick = (box, self) => {
    if (!box) return null
    const cands = [...box.children].filter(
      (x) => x !== self && isLabel(x) && !wrapsField(x)
    )
    return cands.length === 1 ? cands[0] : null
  }
  const direct = pick(parent, input)
  if (direct) return direct
  // 再上提一层：<label class="field"><span class="lb">家庭地址</span><div class="with-btn"><input/></div></label>
  const gp = parent.parentElement
  if (gp && gp.tagName === 'LABEL') {
    const own = [...gp.children].filter((x) => x !== parent && isLabel(x) && !wrapsField(x))
    if (own.length === 1) return own[0]
  }
  // 祖父不是 label 时（如 .rf-line 里 input 被 .idgroup / .with-btn 包了一层）：
  // 取紧邻本容器前面的标签，否则会退化成拿 placeholder 当标签，与静态标签重复
  if (gp) {
    let p = parent.previousElementSibling
    while (p) {
      if (isLabel(p) && !wrapsField(p)) return p
      p = p.previousElementSibling
    }
  }
  return null
}

function nativeSkip(input) {
  if (input.closest('.el-input, .el-textarea, .el-select, .el-date-editor, .el-input-number, .el-cascader')) return true
  // .fld 是「自己带边框 + 自己画标签」的自定义字段盒（标签压在上边框线上），
  // 不能再被全局浮动标签接管：那会把框内标签换成 nff-lb 画到输入行上、盖住框里的值
  if (input.closest('.fld')) return true
  if (input.closest('td, th, .el-table, .el-pagination, .column-filter')) return true
  const type = (input.getAttribute('type') || 'text').toLowerCase()
  if (NATIVE_SKIP_TYPE.has(type)) return true
  return false
}

function firstOpaqueBg(el) {
  let node = el
  while (node && node.nodeType === 1) {
    const bg = getComputedStyle(node).backgroundColor
    if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') return bg
    node = node.parentElement
  }
  return '#fff'
}

function clearNative(input) {
  const next = input.nextElementSibling
  if (next && next.classList.contains('nff-lb')) next.remove()
  input.classList.remove('nff-ph')
  const label = input.__nffLabel
  if (label) {
    label.classList.remove('nff-hide')
    input.__nffLabel = null
  }
}

function syncNative(input) {
  if (nativeSkip(input)) return

  const isSelect = input.tagName === 'SELECT'
  const isDate = input.tagName === 'INPUT' && NATIVE_DATE_TYPE.has((input.getAttribute('type') || '').toLowerCase())
  const labelEl = nativeLabelOf(input)
  const labelText = textOf(labelEl)
  const phRaw = isSelect || isDate ? '' : readText(input)
  // 只有一个字符的「占位」不是字段名（结果格里的「—」之类），不当标签用
  const phText = phRaw.length >= 2 ? phRaw : ''
  const text = labelText || phText
  if (!text) {
    clearNative(input)
    return
  }

  // 有静态标签：标签常驻边框（占位文字/选中的值留作框内内容）；
  // 没有标签（原生 select / 日期控件没法用占位）：用 placeholder 当标签并在聚焦/有值时上浮
  const phMode = !labelText && !isSelect && !isDate

  const host = input.parentElement
  if (!host) return
  // 还不可见（抽屉收起、面板折叠）的先不动，等它出现（聚焦/节点变化）再补
  if (!input.offsetWidth && !input.offsetHeight) {
    clearNative(input)
    return
  }
  if (!host.classList.contains('nff-host')) host.classList.add('nff-host')
  host.style.setProperty('--nff-bg', firstOpaqueBg(host))

  if (labelEl && !labelEl.classList.contains('nff-hide')) {
    labelEl.classList.add('nff-hide')
    input.__nffLabel = labelEl
  }

  let span = input.nextElementSibling
  if (!span || !span.classList.contains('nff-lb')) {
    span = document.createElement('span')
    span.className = 'nff-lb'
    input.after(span)
  }
  // 必填的标签：字用红色，星号单独一个 <i> 也画成红色（只有文案文字时星号没法单独上色）
  const req = !!labelText && hasRequiredStar(labelEl)
  const plain = req ? text.replace(/[*＊]/g, '').replace(/\s+/g, ' ').trim() : text
  const html = req ? escHtml(plain) + '<i class="nff-star">*</i>' : escHtml(text)
  if (span.__nffHtml !== html) {
    span.innerHTML = html
    span.__nffHtml = html
  }
  span.classList.toggle('nff-req', req)

  input.classList.toggle('nff-ph', phMode)

  // 量位置：host 已经是定位容器，offsetLeft/Top 相对 host
  const cs = getComputedStyle(input)
  const padLeft = parseFloat(cs.paddingLeft) || 0
  const top = input.offsetTop
  const left = input.offsetLeft
  const h = input.offsetHeight
  span.style.setProperty('--nff-top', top + 'px')
  span.style.setProperty('--nff-left', left + 9 + 'px')
  span.style.setProperty('--nff-center', top + h / 2 + 'px')
  span.style.setProperty('--nff-left-rest', left + padLeft + 'px')
}

/* ------------------------------------------------------------------ */
/* 安装                                                                */
/* ------------------------------------------------------------------ */

export function installFloatingLabel(router) {
  const pending = new Set()
  const nativePending = new Set()
  let queued = false

  const markPureForms = () => {
    document.querySelectorAll('.el-form').forEach((f) => {
      f.classList.toggle('ff-pure', !f.querySelector(RICH))
    })
  }

  const flush = () => {
    queued = false
    markPureForms()
    pending.forEach((box) => {
      if (!box.isConnected) return
      if (box.classList.contains('el-date-editor')) syncDate(box)
      else if (box.classList.contains('el-select')) syncSelect(box)
      else if (box.classList.contains('el-textarea')) syncTextarea(box)
      else syncInput(box)
    })
    pending.clear()
    nativePending.forEach((input) => {
      if (input.isConnected) syncNative(input)
    })
    nativePending.clear()
  }

  const addNative = (node) => {
    if (!node || node.nodeType !== 1) return
    if (node.matches('input, textarea, select')) nativePending.add(node)
    node.querySelectorAll('input, textarea, select').forEach((x) => nativePending.add(x))
  }

  const add = (node) => {
    if (!node || node.nodeType !== 1) return
    if (node.matches('.el-input, .el-textarea, .el-select, .el-date-editor, .el-form')) pending.add(node)
    node
      .querySelectorAll('.el-input, .el-textarea, .el-select, .el-date-editor, .el-form')
      .forEach((x) => pending.add(x))
    // 组件内部的原生 input 交给 EP 那一路，这里只收手写的
    if (!node.closest || !node.closest('.el-input, .el-textarea')) addNative(node)
  }

  const schedule = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(flush)
  }

  const fullScan = () => {
    document.querySelectorAll('.el-input').forEach((x) => pending.add(x))
    document.querySelectorAll('.el-textarea').forEach((x) => pending.add(x))
    document.querySelectorAll('.el-select').forEach((x) => pending.add(x))
    document.querySelectorAll('.el-date-editor').forEach((x) => pending.add(x))
    document.querySelectorAll('input, textarea, select').forEach((x) => nativePending.add(x))
    schedule()
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'attributes') {
        const t = r.target
        if (t.matches && t.matches('.el-input__inner, .el-textarea__inner, input, textarea')) {
          const box = t.closest('.el-input, .el-textarea')
          if (box) pending.add(box)
          else if (t.matches('input, textarea')) nativePending.add(t)
        }
        continue
      }
      r.addedNodes.forEach(add)
      // 标签文案里的『*』是 v-if 切的（如体检类别决定哪些字段必填）：
      // 增删都发生在已隐藏的 label 里， floated 的 .nff-lb 是另一份文本，必须重同步
      const t = r.target.nodeType === 1 ? r.target.closest('.nff-host, .el-input, .el-textarea') : null
      if (t) {
        const f = t.querySelector('input, textarea, select')
        if (f) nativePending.add(f)
        if (t.matches('.el-input')) pending.add(t)
        if (t.matches('.el-textarea')) pending.add(t)
      }
    }
    schedule()
  })

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['placeholder']
  })

  // 尺寸变化后重算原生标签位置
  let resizeTimer = null
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      document.querySelectorAll('input, textarea, select').forEach((x) => nativePending.add(x))
      schedule()
    }, 120)
  })

  // 输入框获得焦点时补扫一次：抽屉/面板刚展开、之前因不可见被跳过的，这里补上并校准位置
  document.addEventListener(
    'focusin',
    (e) => {
      const t = e.target
      if (!t || !t.matches) return
      if (t.matches('input, textarea, select')) nativePending.add(t)
      const box = t.closest && t.closest('.el-input, .el-textarea, .el-select, .el-date-editor')
      if (box) pending.add(box)
      schedule()
    },
    true
  )

  // 鼠标移入时补扫一次：晚渲染/刚展开的输入框先补上浮动标签，hover 抬升才有标签可抬
  const NEEDS_DECOR = '.el-input:not(.ff-input), .el-textarea:not(.ff-textarea), .el-select:not(.ff-select), .el-date-editor:not(.ff-date)'
  document.addEventListener(
    'mouseover',
    (e) => {
      const t = e.target
      if (!t || !t.closest) return
      const box = t.closest(NEEDS_DECOR)
      if (box) {
        pending.add(box)
        schedule()
      }
      const native = t.matches && t.matches('input, textarea') ? t : null
      if (native && !native.closest('.el-input, .el-textarea')) {
        nativePending.add(native)
        schedule()
      }
    },
    true
  )

  fullScan()

  if (router && router.afterEach) {
    router.afterEach(() => {
      setTimeout(fullScan, 80)
      setTimeout(fullScan, 500)
    })
  }
}
