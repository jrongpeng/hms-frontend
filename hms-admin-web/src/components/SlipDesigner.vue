<template>
  <div class="designer">
    <div class="designer-toolbar">
      <el-alert type="info" :closable="false" show-icon class="grow"
        :title="`${isBarcode ? '条码单' : '导检单'}设计器`"
        :description="`从左侧字段库拖入画布（也可点 + 添加），在画布中拖动字段调整位置；右侧可精确设置坐标、尺寸与样式。纸张 ${tpl.pageWidth}×${tpl.pageHeight} mm，导出按 mm 原样打印。`" />
      <el-button :icon="RefreshLeft" @click="resetTpl">恢复默认</el-button>
      <el-button :icon="View" @click="preview">预览打印</el-button>
      <el-button type="primary" :icon="Check" :loading="saving" @click="save">保存模板</el-button>
    </div>

    <div class="designer-body">
      <!-- 左：字段库 -->
      <div class="panel field-lib">
        <div class="panel-title">字段库 <span class="text-muted">拖动或点 + 添加到画布</span></div>
        <div v-for="g in groups" :key="g.key" class="field-group">
          <div class="group-title">{{ g.name }} <span class="text-muted">{{ g.list.length }} 项</span></div>
          <div v-for="f in g.list" :key="f.key" class="field-item" draggable="true"
            :data-key="f.key" @dragstart="onLibDragStart($event, f)" @dblclick="addField(f)">
            <span class="fi-label">{{ f.label }}</span>
            <el-button link type="primary" size="small" :icon="Plus" @click.stop="addField(f)" />
          </div>
        </div>
        <div class="lib-tip text-muted">提示：画布内字段可直接拖动改位置，单击选中后在右侧编辑；双击字段可删除。</div>
      </div>

      <!-- 中：画布 -->
      <div class="panel canvas-wrap">
        <div class="panel-title">
          设计画布 <span class="text-muted">{{ tpl.templateName }} · {{ tpl.pageWidth }}×{{ tpl.pageHeight }}mm</span>
          <el-tag size="small" type="info" class="ml8">已放置 {{ tpl.fields.length }} 个字段</el-tag>
        </div>
        <div class="canvas-scroll">
          <div ref="canvasRef" class="designer-canvas" :style="canvasStyle"
            @dragover.prevent @drop="onCanvasDrop">
            <div v-for="(f, i) in tpl.fields" :key="f.key + '-' + i" class="canvas-field"
              :class="{ active: selected === i, ['g-' + f.group]: true }"
              :data-key="f.key" :data-index="i" draggable="true"
              :style="fieldStyle(f)" @click.stop="selected = i"
              @dblclick.stop="removeField(i)" @dragstart="onFieldDragStart($event, i)"
              @mousedown="onFieldMouseDown($event, i)">
              <span class="cf-label">{{ f.label }}</span>
              <span class="cf-val">{{ sampleValue(f.key) }}</span>
            </div>
            <div v-if="!tpl.fields.length" class="canvas-empty">从左侧拖入字段开始设计</div>
          </div>
        </div>
        <div class="canvas-legend">
          <span><i class="dot personal"></i>个人信息</span>
          <span><i class="dot item"></i>项目信息</span>
          <span><i class="dot barcode"></i>条码与其他</span>
          <span class="text-muted">坐标单位 mm · 双击删除 · 拖动移动</span>
        </div>
      </div>

      <!-- 右：属性 -->
      <div class="panel prop-panel">
        <div class="panel-title">模板属性</div>
        <el-form label-width="92px" size="small" class="prop-form">
          <el-form-item label="模板名称"><el-input v-model="tpl.templateName" /></el-form-item>
          <el-form-item label="纸张宽(mm)"><el-input-number v-model="tpl.pageWidth" :min="30" :max="420" :step="5" @change="onPaperChange" /></el-form-item>
          <el-form-item label="纸张高(mm)"><el-input-number v-model="tpl.pageHeight" :min="20" :max="600" :step="5" @change="onPaperChange" /></el-form-item>
          <el-form-item label="方向">
            <el-select v-model="tpl.pageOrientation" style="width:100%">
              <el-option label="纵向" value="portrait" /><el-option label="横向" value="landscape" />
            </el-select>
          </el-form-item>
          <el-form-item label="单据标题"><el-input v-model="tpl.title" /></el-form-item>
          <el-form-item label="默认字号"><el-input-number v-model="tpl.fontSize" :min="8" :max="28" /></el-form-item>
          <template v-if="isBarcode">
            <el-divider content-position="left">条码显示样式</el-divider>
            <el-form-item label="条码类型">
              <el-select v-model="tpl.barcodeStyle" style="width:100%">
                <el-option v-for="s in barcodeStyles" :key="s" :label="s" :value="s" />
              </el-select>
            </el-form-item>
            <el-form-item label="条码高(mm)"><el-input-number v-model="tpl.barcodeHeight" :min="6" :max="80" /></el-form-item>
            <el-form-item label="显示文字"><el-switch v-model="tpl.barcodeShowText" :active-value="1" :inactive-value="0" /></el-form-item>
          </template>
        </el-form>

        <template v-if="current">
          <el-divider content-position="left">字段属性 · {{ current.label }}</el-divider>
          <el-form label-width="92px" size="small" class="prop-form">
            <el-form-item label="显示名称"><el-input v-model="current.label" /></el-form-item>
            <el-form-item label="X(mm)"><el-input-number v-model="current.x" :min="0" :max="tpl.pageWidth" /></el-form-item>
            <el-form-item label="Y(mm)"><el-input-number v-model="current.y" :min="0" :max="tpl.pageHeight" /></el-form-item>
            <el-form-item label="宽(mm)"><el-input-number v-model="current.w" :min="8" :max="tpl.pageWidth" /></el-form-item>
            <el-form-item label="高(mm)"><el-input-number v-model="current.h" :min="3" :max="60" /></el-form-item>
            <el-form-item label="字号(px)"><el-input-number v-model="current.fontSize" :min="7" :max="30" /></el-form-item>
            <el-form-item label="对齐">
              <el-select v-model="current.align" style="width:100%">
                <el-option label="左" value="left" /><el-option label="中" value="center" /><el-option label="右" value="right" />
              </el-select>
            </el-form-item>
            <el-form-item label="加粗"><el-switch v-model="current.bold" /></el-form-item>
          </el-form>
          <div class="prop-actions">
            <el-button size="small" @click="moveField(-1)">上移</el-button>
            <el-button size="small" @click="moveField(1)">下移</el-button>
            <el-button size="small" type="danger" plain @click="removeField(selected)">删除字段</el-button>
          </div>
        </template>
        <el-empty v-else description="单击画布中的字段以编辑属性" :image-size="60" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, RefreshLeft, View, Check } from '@element-plus/icons-vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'
import { SLIP_FIELD_DEFS, FIELD_GROUP_NAME, FIELD_GROUP_ORDER, defaultTemplate, normalizeTemplate, renderSlipHtml } from '@/utils/slipTemplate'
import { printHtml } from '@/utils/print'

const props = defineProps({ type: { type: String, default: 'GUIDE' } })
const emit = defineEmits(['saved'])
const isBarcode = computed(() => props.type === 'BARCODE')
const PAGE = 'slip-design'
const STORE_KEY = () => `hms_v3_slip_template_${props.type}`
const barcodeStyles = ['CODE128', 'CODE39', 'EAN13', 'ITF', 'QR']

const tpl = reactive(defaultTemplate(props.type))
const fieldsDef = ref(SLIP_FIELD_DEFS)
const selected = ref(-1)
const saving = ref(false)
const canvasRef = ref()
const scale = ref(1)
const GUIDE_LAYOUT = {
  slipTitle: { x: 10, y: 8, w: 190, h: 16, fontSize: 18, align: 'center', bold: true },
  visitNo: { x: 10, y: 28, w: 56, h: 12, fontSize: 11, align: 'left', bold: false },
  name: { x: 70, y: 28, w: 54, h: 12, fontSize: 12, align: 'left', bold: false },
  gender: { x: 128, y: 28, w: 24, h: 12, fontSize: 11, align: 'left', bold: false },
  age: { x: 156, y: 28, w: 44, h: 12, fontSize: 11, align: 'left', bold: false },
  phone: { x: 10, y: 44, w: 60, h: 12, fontSize: 11, align: 'left', bold: false },
  archiveNo: { x: 70, y: 44, w: 54, h: 12, fontSize: 11, align: 'left', bold: false },
  examDate: { x: 128, y: 44, w: 72, h: 12, fontSize: 11, align: 'left', bold: false },
  packageName: { x: 10, y: 60, w: 80, h: 12, fontSize: 11, align: 'left', bold: false },
  companyName: { x: 96, y: 60, w: 54, h: 12, fontSize: 11, align: 'left', bold: false },
  examType: { x: 154, y: 60, w: 46, h: 12, fontSize: 11, align: 'left', bold: false },
  dept: { x: 10, y: 86, w: 34, h: 16, fontSize: 11, align: 'center', bold: false },
  itemName: { x: 46, y: 86, w: 92, h: 16, fontSize: 11, align: 'left', bold: false },
  place: { x: 140, y: 86, w: 26, h: 16, fontSize: 11, align: 'center', bold: false },
  itemCode: { x: 168, y: 86, w: 16, h: 16, fontSize: 10, align: 'center', bold: false },
  signer: { x: 166, y: 86, w: 18, h: 16, fontSize: 11, align: 'center', bold: false },
  nextPlace: { x: 186, y: 86, w: 18, h: 16, fontSize: 11, align: 'center', bold: false },
  note: { x: 166, y: 86, w: 34, h: 16, fontSize: 10, align: 'left', bold: false },
  comboList: { x: 10, y: 230, w: 190, h: 18, fontSize: 10, align: 'left', bold: false },
  footerNote: { x: 10, y: 276, w: 190, h: 12, fontSize: 10, align: 'center', bold: false }
}
function normalizeGuideLayout(rawFields) {
  return rawFields.map((f) => {
    const layout = GUIDE_LAYOUT[f.key] || {}
    return {
      ...f,
      x: Number(f.x) || layout.x || 10,
      y: Number(f.y) || layout.y || 20,
      w: Number(f.w) || layout.w || 50,
      h: Number(f.h) || layout.h || 20,
      fontSize: Number(f.fontSize) || layout.fontSize || 12,
      align: f.align || layout.align || 'left',
      bold: layout.bold ?? !!f.bold
    }
  })
}
const current = computed(() => selected.value >= 0 ? tpl.fields[selected.value] : null)
const groups = computed(() => FIELD_GROUP_ORDER.map((g) => ({
  key: g, name: FIELD_GROUP_NAME[g], list: fieldsDef.value.filter((f) => f.group === g)
})))

const canvasStyle = computed(() => ({
  width: `${tpl.pageWidth * scale.value}px`,
  height: `${tpl.pageHeight * scale.value}px`
}))
function fieldStyle(f) {
  const minH = f.group === 'item' ? 18 : 16
  const h = Math.max(Number(f.h) || minH, minH)
  const hPx = Math.ceil(h * scale.value)
  return {
    left: `${f.x * scale.value}px`, top: `${f.y * scale.value}px`,
    width: `${f.w * scale.value}px`, height: `${hPx}px`,
    minHeight: `${hPx}px`,
    fontSize: `${Math.max(11, f.fontSize * scale.value * 0.9)}px`,
    textAlign: f.align, fontWeight: f.bold ? 700 : 400
  }
}
function recalcScale() {
  const wrap = canvasRef.value?.parentElement
  const avail = (wrap?.clientWidth || 620) - 24
  scale.value = Math.min(2.5, Math.max(1.1, avail / tpl.pageWidth))
}
function onPaperChange() { recalcScale() }

const sampleSlip = {
  visitNo: '1202612060000', name: '张伟', gender: '男', age: 36,
  archiveNo: 'DA20261206000001', packageName: '入职体检套餐', examDate: '2026-12-06',
  companyName: '星辰科技有限公司', campusName: '总院区', examType: 'HEALTH',
  idCard: '330101199001011234', phone: '13800001234', address: '杭州市西湖区', emergencyContact: '李娜',
  items: [
    { dept: '检验科', itemName: '血常规、肝肾功能', place: '2F 东侧采血区', itemCode: 'ITEM-001', comboName: '基础检验组合', sortNo: 1 },
    { dept: '影像科', itemName: '胸部 DR 正位', place: '1F 西侧影像区', itemCode: 'ITEM-003', comboName: '影像检查组合', sortNo: 2 }
  ],
  combos: [{ comboName: '基础检验组合', guideSortNo: 1 }, { comboName: '影像检查组合', guideSortNo: 2 }]
}
function sampleValue(key) {
  if (key === 'barcode') return '|||| |||| ||||'
  if (key === 'slipTitle') return tpl.title
  if (key === 'footerNote') return '请按导检顺序完成检查'
  if (key === 'comboList') return '组合项目清单'
  if (['dept', 'itemName', 'place', 'itemCode', 'comboName', 'sortNo'].includes(key)) return `${key} 列`
  const v = sampleSlip[key]
  return v == null || v === '' ? '-' : String(v)
}

// ---------- 拖拽 ----------
let dragPayload = null
function onLibDragStart(e, f) {
  dragPayload = { mode: 'new', def: f }
  try { e.dataTransfer.setData('text/plain', f.key); e.dataTransfer.effectAllowed = 'copy' } catch (err) { /* ignore */ }
}
function onFieldDragStart(e, i) {
  dragPayload = { mode: 'move', index: i }
  try { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move' } catch (err) { /* ignore */ }
}
function onCanvasDrop(e) {
  e.preventDefault()
  const rect = canvasRef.value?.getBoundingClientRect()
  if (!rect) return
  const x = Math.max(0, Math.round((e.clientX - rect.left) / scale.value))
  const y = Math.max(0, Math.round((e.clientY - rect.top) / scale.value))
  if (dragPayload?.mode === 'new') addField(dragPayload.def, x, y)
  else if (dragPayload?.mode === 'move') {
    const f = tpl.fields[dragPayload.index]
    if (f) { f.x = Math.min(x, tpl.pageWidth - f.w); f.y = Math.min(y, tpl.pageHeight - f.h) }
    selected.value = dragPayload.index
  }
  dragPayload = null
}
// 鼠标按住拖动（比 HTML5 drag 更跟手，CDP 也可验证）
let moving = null
function onFieldMouseDown(e, i) {
  if (e.button !== 0) return
  const f = tpl.fields[i]
  moving = { i, sx: e.clientX, sy: e.clientY, ox: f.x, oy: f.y, moved: false }
  selected.value = i
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)
}
function onMouseMove(e) {
  if (!moving) return
  const dx = (e.clientX - moving.sx) / scale.value
  const dy = (e.clientY - moving.sy) / scale.value
  if (Math.abs(dx) + Math.abs(dy) < 1 && !moving.moved) return
  moving.moved = true
  const f = tpl.fields[moving.i]
  if (!f) return
  f.x = Math.max(0, Math.min(tpl.pageWidth - f.w, Math.round(moving.ox + dx)))
  f.y = Math.max(0, Math.min(tpl.pageHeight - f.h, Math.round(moving.oy + dy)))
}
function onMouseUp() {
  if (moving?.moved) {
    const f = tpl.fields[moving.i]
    logAction(PAGE, 'slip.field.drag', `拖动字段 ${f?.label} 到 (${f?.x},${f?.y})mm`)
  }
  moving = null
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
}

function addField(def, x, y) {
  if (tpl.fields.some((f) => f.key === def.key)) {
    ElMessage.warning(`「${def.label}」已在画布中`)
    return
  }
  const isBc = isBarcode.value
  const idx = tpl.fields.filter((f) => f.group === def.group).length
  tpl.fields.push({
    key: def.key, label: def.label, group: def.group,
    x: x != null ? x : (isBc ? 4 : 10) + (idx % 2) * (isBc ? 38 : 90),
    y: y != null ? y : (isBc ? 10 : 28) + Math.floor(idx / 2) * (isBc ? 8 : 16) + (def.group === 'item' ? (isBc ? 14 : 58) : 0),
    w: def.group === 'item' ? (isBc ? 30 : 50) : (isBc ? 34 : 60),
    h: isBc ? 8 : (def.group === 'item' ? 16 : 12), fontSize: tpl.fontSize, align: 'left', bold: false, show: true
  })
  selected.value = tpl.fields.length - 1
  logAction(PAGE, 'slip.field.add', `添加字段 ${def.label}`)
}
function removeField(i) {
  if (i < 0 || i >= tpl.fields.length) return
  const f = tpl.fields[i]
  tpl.fields.splice(i, 1)
  selected.value = -1
  logAction(PAGE, 'slip.field.remove', `移除字段 ${f.label}`)
}
function moveField(step) {
  const i = selected.value
  const j = i + step
  if (i < 0 || j < 0 || j >= tpl.fields.length) return
  const arr = tpl.fields
  ;[arr[i], arr[j]] = [arr[j], arr[i]]
  selected.value = j
}

// ---------- 加载 / 保存 / 预览 ----------
function applyTemplate(raw) {
  const t = normalizeTemplate(raw, props.type)
  Object.keys(tpl).forEach((k) => delete tpl[k])
  Object.assign(tpl, t)
  if (!isBarcode.value) tpl.fields = normalizeGuideLayout(tpl.fields)
  selected.value = -1
  recalcScale()
}
async function load() {
  const remote = await v2Try(v2Api.slipTemplate(props.type), null)
  let raw = remote
  if (!raw || !Array.isArray(raw.fields) || !raw.fields.length) {
    try {
      const local = JSON.parse(localStorage.getItem(STORE_KEY()) || 'null')
      if (local && Array.isArray(local.fields) && local.fields.length) raw = local
    } catch (e) { /* ignore */ }
  }
  try { localStorage.removeItem(STORE_KEY()) } catch (e) { /* ignore */ }
  applyTemplate(raw || defaultTemplate(props.type))
  fieldsDef.value = await v2Try(v2Api.slipFields(), SLIP_FIELD_DEFS)
  tpl.fields.forEach((f) => { f.h = Math.max(Number(f.h) || 16, f.group === 'item' ? 18 : 16) })
  if (!isBarcode.value) tpl.fields = normalizeGuideLayout(tpl.fields)
  logAction(PAGE, 'page.open', `打开${isBarcode.value ? '条码单' : '导检单'}设计器`)
}
async function save() {
  saving.value = true
  try {
    const payload = JSON.parse(JSON.stringify(tpl))
    const r = await v2Try(v2Api.slipTemplateSave(payload), null)
    try { localStorage.setItem(STORE_KEY(), JSON.stringify(payload)) } catch (e) { /* ignore */ }
    if (r) applyTemplate(r)
    ElMessage.success(`${tpl.templateName} 已保存（${tpl.fields.length} 个字段）${r?.persisted ? '，已落库' : '，本地已缓存'}`)
    logAction(PAGE, 'slip.template.save', `保存${tpl.templateName}，字段 ${tpl.fields.length} 个`)
    emit('saved', payload)
  } finally { saving.value = false }
}
async function resetTpl() {
  try {
    await ElMessageBox.confirm('恢复默认模板会清除当前字段布局，是否继续？', '恢复默认', { type: 'warning' })
  } catch (e) { return }
  await v2Try(v2Api.slipTemplateReset(props.type), null)
  try { localStorage.removeItem(STORE_KEY()) } catch (e) { /* ignore */ }
  applyTemplate(defaultTemplate(props.type))
  ElMessage.success('已恢复默认模板')
  logAction(PAGE, 'slip.template.reset', '恢复默认模板')
}
async function preview() {
  const html = renderSlipHtml(sampleSlip, JSON.parse(JSON.stringify(tpl)), props.type)
  try {
    await printHtml(html, { title: `${tpl.templateName}-预览` })
    ElMessage.success('预览已发送至打印机')
    logAction(PAGE, 'slip.preview', `预览${tpl.templateName}`)
  } catch (e) {
    ElMessage.error(e.message || '预览失败')
  }
}

onMounted(() => { recalcScale(); load(); window.addEventListener('resize', recalcScale) })
onBeforeUnmount(() => {
  window.removeEventListener('resize', recalcScale)
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
})
watch(() => props.type, () => { load() })
</script>

<style scoped lang="scss">
.designer { display: flex; flex-direction: column; gap: 12px; }
.designer-toolbar { display: flex; align-items: flex-start; gap: 10px; }
.grow { flex: 1; }
.designer-body { display: grid; grid-template-columns: 220px minmax(360px, 1fr) 290px; gap: 12px; align-items: start; }
.panel { border: 1px solid #e5e9f0; border-radius: 8px; background: #fff; padding: 12px; }
.panel-title { font-weight: 600; font-size: 14px; margin-bottom: 10px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.text-muted { color: #8a94a6; font-weight: 400; font-size: 12px; }
.ml8 { margin-left: 8px; }
.field-group { margin-bottom: 12px; }
.group-title { font-size: 12px; color: #374151; background: #f4f7fb; padding: 5px 8px; border-radius: 4px; margin-bottom: 6px; display: flex; justify-content: space-between; }
.field-item { display: flex; align-items: center; justify-content: space-between; min-height: 30px; padding: 5px 6px 5px 9px; border: 1px solid #e8ecf2; border-radius: 5px; margin-bottom: 5px; cursor: grab; font-size: 12px; line-height: 1.45; background: #fff; transition: all .15s; }
.field-item:hover { border-color: #1668dc; background: #f5f9ff; }
.field-item:active { cursor: grabbing; }
.fi-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lib-tip { font-size: 11px; line-height: 1.6; margin-top: 8px; }
.canvas-scroll { overflow: auto; max-height: 620px; background: #eef1f5; border-radius: 6px; padding: 12px; }
.designer-canvas { position: relative; background: #fff; box-shadow: 0 2px 12px rgba(0,0,0,.12); margin: 0 auto; flex: 0 0 auto; }
.canvas-field { position: absolute; box-sizing: border-box; min-height: 16mm; border: 1px dashed #9db8dd; background: rgba(238,246,255,.82); border-radius: 4px; padding: 3px 8px; overflow: visible; cursor: move; white-space: nowrap; display: flex; flex-direction: column; justify-content: center; align-items: stretch; line-height: 1.15; }
.cf-label, .cf-val { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.canvas-field.active { border: 2px solid #1668dc; background: #e3f0ff; z-index: 3; }
.canvas-field.g-item { border-color: #7fc9a5; background: rgba(235,250,242,.85); }
.canvas-field.g-barcode { border-color: #e0b06a; background: rgba(255,248,232,.88); }
.cf-label { flex: 0 1 auto; min-height: 1.15em; color: #6b7280; font-size: .78em; line-height: 1.15; }
.cf-val { flex: 1 1 auto; min-height: 1.15em; color: #1f2937; line-height: 1.15; }
.canvas-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #9aa3b2; font-size: 13px; }
.canvas-legend { display: flex; gap: 12px; align-items: center; margin-top: 8px; font-size: 11px; color: #6b7280; flex-wrap: wrap; }
.dot { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; vertical-align: middle; }
.dot.personal { background: #9db8dd; } .dot.item { background: #7fc9a5; } .dot.barcode { background: #e0b06a; }
.prop-form { :deep(.el-form-item) { margin-bottom: 8px; } }
.prop-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
@media (max-width: 1400px) { .designer-body { grid-template-columns: 190px minmax(320px, 1fr) 260px; } }
</style>
