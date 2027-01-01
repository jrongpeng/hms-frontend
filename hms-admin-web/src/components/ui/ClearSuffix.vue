<template>
  <span class="hms-clr-host" aria-hidden="true"></span>
</template>

<script setup>
/**
 * 全局「文本框内 ×」清空按钮
 * 在 MainLayout 挂载一次，自动给页面上所有普通文本输入框 / 多行文本框注入一个框内 × 按钮：
 *   - 有值才显示，点一下清空（触发原生 input/change，v-model 照常生效）
 *   - 自动跳过：select / 日期时间 / 数字 / 级联 / 开关 / 密码 / 只读 / 禁用 / 已开 clearable / 带后缀图标的输入框
 *   - 动态弹窗、抽屉、表格行内编辑（DOM 后插入）由 MutationObserver 兜住
 */
import { onMounted, onUnmounted } from 'vue'

const SKIP_CLOSEST = [
  '.el-select', '.el-select-v2', '.el-date-editor', '.el-input-number', '.el-cascader',
  '.el-time-picker', '.el-time-select', '.el-color-picker', '.el-slider', '.el-transfer',
  '.el-upload', '.hms-no-clr'
].join(',')

const SKIP_TYPE = new Set([
  'number', 'range', 'date', 'datetime-local', 'time', 'month', 'week',
  'password', 'file', 'color', 'checkbox', 'radio', 'hidden', 'image', 'submit', 'button'
])

let mo = null
let rafId = 0
let observerPrefix = 'hmsclr'

function hasSuffixContent(wrap) {
  const inner = wrap.querySelector('.el-input__suffix-inner')
  if (inner && inner.children.length) return true
  return false
}

function syncBtn(input) {
  const wrap = input.closest('.el-input__wrapper')
  if (!wrap) return
  const btn = wrap.querySelector(':scope > .hms-clr')
  if (!btn) return
  const on = !!String(input.value || '').trim() && !input.disabled && !input.readOnly
  btn.style.display = on ? 'flex' : 'none'
}

function setValue(input, val) {
  input.value = val
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  try { input.focus() } catch (e) { /* ignore */ }
  syncBtn(input)
}

function attach(input) {
  if (!input || input.type === undefined) return
  if (SKIP_TYPE.has(input.type)) return
  if (input.disabled || input.readOnly) return
  if (input.closest(SKIP_CLOSEST)) return
  const wrap = input.closest('.el-input__wrapper')
  if (!wrap) return
  if (wrap.querySelector(':scope > .hms-clr')) { syncBtn(input); return }
  // 已经自带 clearable 的，交给 Element 自己的 ×，不重复加
  const box = input.closest('.el-input')
  if (box && box.querySelector('.el-input__clear')) return
  // 带后缀图标（搜索、日历、单位等）的跳过，避免叠图标
  if (hasSuffixContent(wrap)) return

  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'hms-clr'
  btn.tabIndex = -1
  btn.title = '清空'
  btn.setAttribute('aria-label', '清空')
  btn.textContent = '×'
  btn.style.display = 'none'
  btn.addEventListener('mousedown', (e) => e.preventDefault())
  btn.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    setValue(input, '')
  })
  wrap.appendChild(btn)
  wrap.classList.add('hms-clearable')
  syncBtn(input)
}

function attachTextarea(ta) {
  if (ta.disabled || ta.readOnly || ta.closest('.hms-no-clr')) return
  if (ta.dataset[observerPrefix] === '1') return
  if (ta.value === undefined || ta.value === null) return
  const host = ta.parentElement
  if (!host || host.querySelector(':scope > .hms-clr-ta')) return
  ta.dataset[observerPrefix] = '1'
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'hms-clr hms-clr-ta'
  btn.tabIndex = -1
  btn.title = '清空'
  btn.setAttribute('aria-label', '清空')
  btn.textContent = '×'
  btn.style.display = String(ta.value || '').trim() ? 'flex' : 'none'
  btn.addEventListener('mousedown', (e) => e.preventDefault())
  btn.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    ta.value = ''
    ta.dispatchEvent(new Event('input', { bubbles: true }))
    ta.dispatchEvent(new Event('change', { bubbles: true }))
    try { ta.focus() } catch (err) { /* ignore */ }
    btn.style.display = 'none'
  })
  ta.addEventListener('input', () => {
    btn.style.display = String(ta.value || '').trim() ? 'flex' : 'none'
  })
  host.appendChild(btn)
}

function scan() {
  document.querySelectorAll('.el-input__inner').forEach(attach)
  document.querySelectorAll('textarea.el-textarea__inner').forEach(attachTextarea)
  document.querySelectorAll('input').forEach(attachNative)
  document.querySelectorAll('textarea').forEach(attachNativeArea)
  document.querySelectorAll('button.hms-clr-native').forEach((b) => {
    const i = b.parentElement && b.parentElement.querySelector('input,textarea')
    if (i) placeNative(i, b)
  })
}

/* ---- 原生（非 Element）文本输入框 ---- */
const NATIVE_TYPES = ['text', 'search', 'tel', 'email', 'url', '']

function skipNative(input) {
  const t = (input.getAttribute('type') || 'text').toLowerCase()
  if (NATIVE_TYPES.indexOf(t) < 0) return true
  if (input.disabled || input.readOnly) return true
  if (input.closest(SKIP_CLOSEST)) return true
  if (input.closest('.el-input__wrapper, .el-textarea, .el-autocomplete, .el-tree-select, .el-upload')) return true
  // 太窄的（页码跳转、行内小格子）不插，避免挡住数字
  if (input.getBoundingClientRect().width < 90) return true
  return false
}

function attachNative(input) {
  if (!input || input.tagName !== 'INPUT') return
  if (input.dataset.hmsClr === '1') return
  if (skipNative(input)) return
  const host = input.parentElement
  if (!host || host.querySelector(':scope > .hms-clr-native')) return
  input.dataset.hmsClr = '1'
  if (getComputedStyle(host).position === 'static') host.classList.add('hms-clr-rel')
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'hms-clr hms-clr-native'
  btn.tabIndex = -1
  btn.title = '清空'
  btn.setAttribute('aria-label', '清空')
  btn.textContent = '×'
  btn.addEventListener('mousedown', (e) => e.preventDefault())
  btn.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    try { input.focus() } catch (err) { /* ignore */ }
    syncNative(input)
  })
  host.appendChild(btn)
  input.classList.add('hms-clr-inp')
  syncNative(input)
}

function syncNative(input) {
  const host = input.parentElement
  if (!host) return
  const btn = host.querySelector(':scope > .hms-clr-native')
  if (!btn) return
  const on = !!String(input.value || '').trim() && !input.disabled && !input.readOnly
  btn.style.display = on ? 'flex' : 'none'
  placeNative(input, btn)
}

/* 按输入框自身几何把 × 落到框内右侧居中（兼容浮动标签、label 在上的结构） */
function placeNative(input, btn) {
  const host = input.parentElement
  if (!host) return
  if (btn.classList.contains('hms-clr-ta')) return
  const io = input.getBoundingClientRect()
  const ho = host.getBoundingClientRect()
  if (!io.width || !io.height || !ho.width || !ho.height) return
  const top = io.top - ho.top + (io.height - 16) / 2
  const right = ho.right - io.right + 8
  btn.style.top = Math.round(top) + 'px'
  btn.style.right = Math.round(right) + 'px'
  btn.style.transform = 'none'
}

function attachNativeArea(ta) {
  if (!ta || ta.classList.contains('el-textarea__inner')) return
  if (ta.dataset.hmsClrTa === '1') return
  if (ta.disabled || ta.readOnly || ta.closest('.hms-no-clr')) return
  if (ta.getBoundingClientRect().width < 90) return
  const host = ta.parentElement
  if (!host || host.querySelector(':scope > .hms-clr-native')) return
  ta.dataset.hmsClrTa = '1'
  if (getComputedStyle(host).position === 'static') host.classList.add('hms-clr-rel')
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'hms-clr hms-clr-native hms-clr-ta'
  btn.tabIndex = -1
  btn.title = '清空'
  btn.setAttribute('aria-label', '清空')
  btn.textContent = '×'
  btn.style.display = String(ta.value || '').trim() ? 'flex' : 'none'
  btn.addEventListener('mousedown', (e) => e.preventDefault())
  btn.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    ta.value = ''
    ta.dispatchEvent(new Event('input', { bubbles: true }))
    ta.dispatchEvent(new Event('change', { bubbles: true }))
    try { ta.focus() } catch (err) { /* ignore */ }
    btn.style.display = 'none'
  })
  ta.addEventListener('input', () => {
    btn.style.display = String(ta.value || '').trim() ? 'flex' : 'none'
  })
  host.appendChild(btn)
}

function schedule() {
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    scan()
  })
}

function onInput(e) {
  const t = e.target
  if (!t || !t.classList) return
  if (t.classList.contains('el-input__inner')) syncBtn(t)
  else if (t.tagName === 'INPUT') syncNative(t)
}

function onFocusIn(e) {
  const t = e.target
  if (!t || !t.classList) return
  if (t.classList.contains('el-input__inner')) syncBtn(t)
  else if (t.tagName === 'INPUT') syncNative(t)
}

onMounted(() => {
  scan()
  document.addEventListener('input', onInput, true)
  document.addEventListener('focusin', onFocusIn, true)
  document.addEventListener('change', onInput, true)
  mo = new MutationObserver(schedule)
  mo.observe(document.body, { childList: true, subtree: true })
  // 慢速兜底：有些值由程序异步回填
  const timer = setInterval(scan, 1500)
  onUnmounted(() => clearInterval(timer))
})

onUnmounted(() => {
  document.removeEventListener('input', onInput, true)
  document.removeEventListener('focusin', onFocusIn, true)
  document.removeEventListener('change', onInput, true)
  if (mo) { mo.disconnect(); mo = null }
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0 }
})
</script>

<style>
/* 全局：注入按钮样式（非 scoped，动态节点才会生效） */
.el-input__wrapper.hms-clearable { position: relative; padding-right: 26px; }
button.hms-clr {
  position: absolute;
  right: 7px;
  top: 50%;
  transform: translateY(-50%);
  width: 16px;
  height: 16px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #e6edf0;
  color: #7b8794;
  font-size: 12px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 2;
  transition: background .12s, color .12s;
}
button.hms-clr:hover { background: #d6e1e5; color: #33475b; }

/* 多行文本框：右上角 */
.el-textarea { position: relative; }
button.hms-clr.hms-clr-ta { top: 10px; right: 9px; transform: none; }
.el-textarea:has(> .hms-clr-ta) .el-textarea__inner { padding-right: 28px; }

/* 原生输入框：父容器定位 + 框内留白 */
.hms-clr-rel { position: relative !important; }
button.hms-clr.hms-clr-native { right: 8px; }
input.hms-clr-inp { padding-right: 26px !important; }
.hms-clr-rel > textarea:has(+ .hms-clr-ta) { padding-right: 28px; }

/* 打印时不出现 */
@media print {
  button.hms-clr { display: none !important; }
}
</style>
