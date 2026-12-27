<template>
  <div class="quick-add" data-part="quick-add" ref="rootRef" @mousedown="onRootMousedown">
    <div class="qa-row">
      <div class="qa-input-wrap">
        <el-input ref="inputRef" v-model="keyword" class="qa-input" placeholder="输入组合名称 / 拼音 / 简码 / 科室检索"
          @input="onInput" @keydown="onKeydown" @compositionstart="composing = true"
          @compositionend="onCompositionEnd" @focus="onFocus" @blur="onBlur" @paste="onPaste">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <div v-if="panelVisible" class="qa-panel" data-part="quick-panel">
          <div class="qa-panel-head">
            <el-switch v-model="onlyDept" size="small" active-text="仅看本科室" @change="doSearch" />
            <span class="qa-tip">↑↓ 定位 · Enter 添加 · 双击添加 · Esc 收起</span>
          </div>
          <div class="qa-cols"><span>组合项目名称</span><span>价格</span><span>性别</span></div>
          <div class="qa-list">
            <div v-for="(r, idx) in results" :key="r.comboCode" class="qa-item"
              :class="{ active: idx === activeIdx, added: addedSet.has(r.comboCode) }"
              @mouseenter="activeIdx = idx" @click="onItemClick(r)" @dblclick="addOne(r)">
              <span class="qa-name" :title="r.comboName">{{ r.comboName }}</span>
              <span class="qa-price">{{ money(r.price) }}</span>
              <span class="qa-sex">{{ sexText(r.sexFlag) }}</span>
              <span v-if="addedSet.has(r.comboCode)" class="qa-added">已添加</span>
            </div>
            <div v-if="!results.length" class="qa-empty">未匹配到组合项目</div>
          </div>
          <div class="qa-panel-foot">共 {{ results.length }} 条{{ loadingMore ? ' · 加载中…' : '' }}（输入名称 / 拼音可缩小范围）</div>
        </div>
      </div>
      <el-button class="qa-browse" @click="openPicker">浏览全部项目(F2)</el-button>
      <el-button class="qa-browse" @click="emit('query-person-items')">查询人员项目</el-button>
      <span class="qa-hint">输入即出结果，添加后焦点保留，可连续添加</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { regApi, money } from '@/utils/reg'
import { sortCombos } from '@/utils/sortText'

const props = defineProps({
  addedCodes: { type: Array, default: () => [] },
  deptId: { type: String, default: '' },
  defaultDeptId: { type: String, default: '' }
})
const emit = defineEmits(['add', 'open-picker', 'ready', 'query-person-items'])

const inputRef = ref(null)
const rootRef = ref(null)
const keyword = ref('')
const results = ref([])
const activeIdx = ref(0)
const panelVisible = ref(false)
const composing = ref(false)
const loadingMore = ref(false)
const onlyDept = ref(localStorage.getItem('reg_quick_only_dept') === '1')
let timer = null
let blurTimer = null
let searchSeq = 0
let pointerInRoot = false // 鼠标是否按在组件内（面板项点击时输入框会先失焦，需避免误收起）
const addedSet = computed(() => new Set(props.addedCodes))
watch(onlyDept, (v) => localStorage.setItem('reg_quick_only_dept', v ? '1' : '0'))
watch(() => props.addedCodes, () => { /* 已添加灰标实时刷新 */ })

const sexText = (v) => ({ '0': '不限', '1': '男', '2': '女' })[String(v ?? '0')] || '不限'

function onFocus() { clearTimeout(blurTimer); panelVisible.value = true; doSearch() }
/** 输入框失焦：延迟收起，给面板内点击留出时间；若鼠标按在组件内则不收起。 */
function onBlur() {
  clearTimeout(blurTimer)
  blurTimer = setTimeout(() => { if (!pointerInRoot) panelVisible.value = false }, 120)
}
/** 鼠标按下标记：判断焦点去向是否在组件内。 */
function onRootMousedown() { pointerInRoot = true; setTimeout(() => { pointerInRoot = false }, 200) }
/** 点击组件外部时立即收起面板。 */
function onDocMousedown(e) {
  if (!panelVisible.value) return
  if (rootRef.value && !rootRef.value.contains(e.target)) { clearTimeout(blurTimer); panelVisible.value = false }
}
function onInput() { if (!composing.value) debounce() }
function onCompositionEnd() { composing.value = false; debounce() }
function debounce() { clearTimeout(timer); timer = setTimeout(doSearch, 200) }

/** 循环分页把命中组合项目全部取回（后端单次上限 100），不做 30 条截断。 */
async function fetchAllCombos(kw, deptId) {
  const size = 100
  const first = await regApi.combos({ keyword: kw, deptId, current: 1, size })
  const records = Array.isArray(first?.records) ? [...first.records] : []
  const total = Number(first?.total || records.length)
  const pages = Math.min(Math.ceil(total / size), 50) // 安全上限 50 页（5000 条），防异常总量
  if (pages > 1) {
    for (let p = 2; p <= pages; p++) {
      const part = await regApi.combos({ keyword: kw, deptId, current: p, size })
      if (Array.isArray(part?.records)) records.push(...part.records)
    }
  }
  return records
}

async function doSearch() {
  const seq = ++searchSeq
  try {
    const kw = keyword.value.trim()
    const deptId = onlyDept.value ? (props.defaultDeptId || props.deptId) : ''
    loadingMore.value = true
    const list = await fetchAllCombos(kw, deptId)
    if (seq !== searchSeq) return // 过期请求丢弃，避免竞态覆盖新结果
    // 全站统一：执行科室升序 → 组合项目名称升序
    results.value = sortCombos(list)
    activeIdx.value = 0
  } catch (e) { if (seq === searchSeq) results.value = [] }
  finally { if (seq === searchSeq) loadingMore.value = false }
}
function onKeydown(e) {
  if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx.value = Math.min(results.value.length - 1, activeIdx.value + 1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx.value = Math.max(0, activeIdx.value - 1) }
  else if (e.key === 'Enter') { e.preventDefault(); const r = results.value[activeIdx.value]; if (r) addOne(r) }
  else if (e.key === 'Escape') { panelVisible.value = false }
  else if (e.key === 'F2') { e.preventDefault(); openPicker() }
}
/** 打开「浏览全部项目」弹窗：先收起快速添加浮层，避免弹窗背后残留下拉框。 */
function openPicker() {
  clearTimeout(blurTimer)
  panelVisible.value = false
  emit('open-picker')
}
function onItemClick(r) { if (addedSet.value.has(r.comboCode)) ElMessage.warning('该组合项目已添加，不可重复添加') }
function addOne(r) {
  if (!r || addedSet.value.has(r.comboCode)) { ElMessage.warning('已存在，不可重复添加'); return }
  emit('add', [r])
  keyword.value = ''
  results.value = []
  activeIdx.value = 0
  focusInput()
}
function onPaste(e) {
  const text = (e.clipboardData || window.clipboardData)?.getData('text') || ''
  if (!text.includes('\n')) return
  e.preventDefault()
  batchAdd(text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean))
}
async function batchAdd(lines) {
  let ok = 0, fail = 0
  const picked = []
  for (const line of lines) {
    try {
      const r = await regApi.combos({ keyword: line, current: 1, size: 5 })
      const hit = (r?.records || []).find((x) => x.comboName === line || x.comboCode === line || x.shortCode === line)
        || (r?.records || [])[0]
      if (hit && !addedSet.value.has(hit.comboCode) && !picked.some((p) => p.comboCode === hit.comboCode)) { picked.push(hit); ok++ }
      else fail++
    } catch (e) { fail++ }
  }
  if (picked.length) emit('add', picked)
  ElMessage.info(`批量添加：成功 ${ok} 条 / 失败 ${fail} 条`)
  focusInput()
}
function focusInput() { setTimeout(() => { inputRef.value?.focus?.(); panelVisible.value = true; doSearch() }, 30) }
/** 关闭浮层并失焦：弹窗关闭后焦点会回到输入框，需主动收起避免下拉重新出现。 */
function closePanel() {
  clearTimeout(blurTimer)
  panelVisible.value = false
  setTimeout(() => inputRef.value?.blur?.(), 0)
}
function onGlobalKey(e) { if (e.key === 'F2') { e.preventDefault(); openPicker() } }
onMounted(() => {
  window.addEventListener('keydown', onGlobalKey)
  document.addEventListener('mousedown', onDocMousedown)
  emit('ready', { focus: focusInput, search: doSearch })
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKey)
  document.removeEventListener('mousedown', onDocMousedown)
  clearTimeout(timer); clearTimeout(blurTimer)
})
defineExpose({ focusInput, doSearch, closePanel })
</script>

<style scoped>
.quick-add { margin-bottom: 10px; }
.qa-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.qa-input-wrap { position: relative; flex: 1 1 320px; min-width: 220px; max-width: 520px; }
.qa-browse { height: 32px; }
.qa-hint { font-size: 12px; color: #627d98; }
.qa-panel { position: absolute; top: 36px; left: 0; width: 100%; min-width: 480px; z-index: 30;
  background: #fff; border: 1px solid #d7e3ef; border-radius: 8px; box-shadow: 0 8px 24px rgba(31,45,61,.14); }
.qa-panel-head { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-bottom: 1px solid #e5edf4; }
.qa-tip { margin-left: auto; font-size: 11px; color: #9aabbb; }
.qa-cols, .qa-item { display: grid; grid-template-columns: 1fr 96px 56px; gap: 8px; align-items: center;
  padding: 6px 12px; font-size: 13px; }
.qa-cols { color: #627d98; background: #f6f9fc; font-size: 12px; }
.qa-list { max-height: 340px; overflow-y: auto; }
.qa-item { cursor: pointer; border-bottom: 1px solid #f1f6fa; position: relative; }
.qa-item:hover, .qa-item.active { background: #eaf2fc; }
.qa-item.added { color: #9aabbb; background: #fafbfc; }
.qa-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qa-price { text-align: right; color: #2563b8; font-variant-numeric: tabular-nums; }
.qa-sex { text-align: center; color: #5b7a99; }
.qa-added { position: absolute; right: 8px; top: 6px; font-size: 11px; color: #9aabbb; }
.qa-empty { padding: 18px; text-align: center; color: #9aabbb; font-size: 12px; }
.qa-panel-foot { padding: 6px 12px; font-size: 11px; color: #9aabbb; border-top: 1px solid #e5edf4; }
</style>
