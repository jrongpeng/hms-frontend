<template>
  <div class="body3d" :style="{ height: height }">
    <div class="b3d-layout">
      <!-- 左侧：部位目录 -->
      <aside class="b3d-side" :class="{ open: drawerOpen }">
        <div class="b3d-side-head">
          <el-input v-model="keyword" size="small" placeholder="搜索部位名称 / 编码" clearable />
          <el-select v-model="systemFilter" size="small" placeholder="按系统筛选" clearable class="b3d-sys-select">
            <el-option v-for="s in map.systems" :key="s.code" :label="s.name" :value="s.code" />
          </el-select>
        </div>
        <div class="b3d-side-body" v-loading="loading">
          <div v-for="group in groups" :key="group.code" class="b3d-group">
            <div class="b3d-group-title" @click="toggleSystem(group.code)">
              <span class="dot" :style="{ background: group.color }" />
              <span class="name" :class="{ off: hiddenSystems.has(group.code) }">{{ group.name }}</span>
              <span class="count">{{ group.items.length }}</span>
            </div>
            <div
              v-for="p in group.items"
              :key="p.id"
              class="b3d-item"
              :class="{ active: p.id === selectedId }"
              @click="select(p.id)"
            >
              <span class="nm">{{ p.name }}</span>
              <span class="cd">{{ p.code }}</span>
              <span v-if="suggestionCount(p.id)" class="bd">{{ suggestionCount(p.id) }}</span>
            </div>
          </div>
          <el-empty v-if="!groups.length && !loading" description="没有匹配的部位" :image-size="60" />
        </div>
      </aside>

      <!-- 中间：3D 画布 -->
      <section class="b3d-stage">
        <canvas ref="canvasRef" class="b3d-canvas" />
        <div class="b3d-labels"><div v-if="labelText" class="b3d-label" :style="labelStyle">{{ labelText }}</div></div>
        <div class="b3d-toolbar">
          <el-button size="small" @click="resetView">重置视角</el-button>
          <el-button size="small" @click="showAll">显示全部</el-button>
          <el-button size="small" @click="selectedId = null">取消选择</el-button>
        </div>
        <div class="b3d-hint">拖动旋转 · 滚轮/双指缩放 · 点击部位查看关联诊断建议</div>
        <div v-if="!webglOk" class="b3d-fallback">
          <h3>当前浏览器不支持 WebGL</h3>
          <p>请使用最新版 Chrome / Edge / Safari / 手机浏览器，或在浏览器设置中启用硬件加速。</p>
          <p class="sub">部位与诊断建议的关联数据仍可在左侧目录中查看。</p>
        </div>
        <div v-else-if="errorMsg" class="b3d-fallback">
          <h3>3D 渲染初始化失败</h3>
          <p>{{ errorMsg }}</p>
        </div>
      </section>

      <!-- 右侧：部位详情 + 诊断建议 -->
      <aside class="b3d-detail">
        <template v-if="selectedPart">
          <div class="b3d-detail-head">
            <div>
              <span class="nm">{{ selectedPart.name }}</span>
              <span class="cd">{{ selectedPart.code }}</span>
            </div>
            <el-tag size="small" effect="plain">{{ systemName(selectedPart.system) }}</el-tag>
          </div>
          <p class="b3d-desc">{{ selectedPart.description }}</p>
          <div class="b3d-stats">
            <div class="st"><b>{{ selectedSuggestions.length }}</b><span>关联建议</span></div>
            <div class="st" v-for="sv in severityOrder" :key="sv.key">
              <b :style="{ color: severityMeta(sv.key).color }">{{ countBySeverity(sv.key) }}</b>
              <span>{{ severityMeta(sv.key).label }}</span>
            </div>
          </div>
          <div class="b3d-sub">诊断建议</div>
          <div v-if="!selectedSuggestions.length" class="b3d-empty">该部位暂无关联诊断建议</div>
          <ul v-else class="b3d-sugg">
            <li v-for="s in selectedSuggestions" :key="s.id" class="sugg" @click="$emit('suggestion-click', s)">
              <div class="sg-top">
                <span class="sg-sev" :style="{ background: severityMeta(s.severity).bg, color: severityMeta(s.severity).color }">
                  {{ severityMeta(s.severity).label }}
                </span>
                <span class="sg-title">{{ s.title }}</span>
              </div>
              <div class="sg-meta">
                <span v-if="s.department" class="sg-dept">{{ s.department }}</span>
                <span v-if="s.category" class="sg-cat">{{ s.category }}</span>
              </div>
              <div v-if="s.evidence" class="sg-line"><b>依据</b>{{ s.evidence }}</div>
              <div v-if="s.advice" class="sg-line"><b>建议</b>{{ s.advice }}</div>
            </li>
          </ul>
        </template>
        <div v-else class="b3d-empty-panel">
          <el-empty description="点击人体模型上的部位，查看名称与关联诊断建议" :image-size="70" />
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
/**
 * 人体 3D 结构图组件（体检系统可复用）
 * 依赖：three (^0.149+)、element-plus（el-input / el-select / el-tag / el-empty）
 * 数据：body-parts-map.json（部位主数据 + 诊断建议示例）
 */
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import * as THREE from 'three'
import { buildBodyModel, setHighlight } from './bodyModel.js'
import { body3dApi, SEVERITY, indexSuggestions, normalizeMap } from './api.js'

const props = defineProps({
  /** 覆盖内置数据；不传则走 api 层（本地示例或后端接口） */
  mapData: { type: Object, default: null },
  /** 数据源：'local' 示例数据 / 'remote' 后端接口 */
  source: { type: String, default: 'local' },
  height: { type: String, default: '620px' },
  autoRotate: { type: Boolean, default: false }
})
const emit = defineEmits(['select', 'suggestion-click', 'ready'])

const canvasRef = ref(null)
const map = ref(normalizeMap({}))
const loading = ref(false)
const errorMsg = ref('')
const webglOk = ref(true)
const keyword = ref('')
const systemFilter = ref('')
const selectedId = ref(null)
const hoveredId = ref(null)
const drawerOpen = ref(false)
const hiddenSystems = ref(new Set())
const labelText = ref('')
const labelStyle = ref({})

const IS_TOUCH = typeof window !== 'undefined' &&
  (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window)
const QUALITY = IS_TOUCH ? 'low' : 'high'

const severityOrder = [
  { key: 'critical' }, { key: 'warning' }, { key: 'notice' }, { key: 'info' }
]

let renderer, scene, camera, model, rafId, resizeObs
const view = { theta: 0.42, phi: 1.42, radius: 2.45, target: new THREE.Vector3(0, 1.02, 0) }
const pointers = new Map()
let dragMode = null, pinchLast = null, downInfo = null
const raycaster = new THREE.Raycaster()
const ndc = new THREE.Vector2()

const systemMap = computed(() => new Map(map.value.systems.map((s) => [s.code, s])))
const partMap = computed(() => new Map(map.value.parts.map((p) => [p.id, p])))
const suggestionIndex = computed(() => indexSuggestions(map.value.suggestions || []))

const selectedPart = computed(() => (selectedId.value ? partMap.value.get(selectedId.value) : null))
const selectedSuggestions = computed(() => (selectedId.value ? suggestionIndex.value.get(selectedId.value) || [] : []))

const groups = computed(() => {
  const kw = (keyword.value || '').trim().toLowerCase()
  const sys = systemFilter.value
  const out = []
  map.value.systems.forEach((s) => {
    const items = map.value.parts.filter((p) => {
      if (p.system !== s.code) return false
      if (sys && p.system !== sys) return false
      if (!kw) return true
      return (p.name || '').toLowerCase().includes(kw) ||
        (p.nameEn || '').toLowerCase().includes(kw) ||
        (p.code || '').toLowerCase().includes(kw)
    })
    if (items.length) out.push({ code: s.code, name: s.name, color: s.color, items })
  })
  return out
})

function severityMeta(key) { return SEVERITY[key] || SEVERITY.info }
function systemName(code) { return (systemMap.value.get(code) || {}).name || code }
function suggestionCount(pid) { return (suggestionIndex.value.get(pid) || []).length }
function countBySeverity(key) { return selectedSuggestions.value.filter((s) => s.severity === key).length }

function toggleSystem(code) {
  const next = new Set(hiddenSystems.value)
  next.has(code) ? next.delete(code) : next.add(code)
  hiddenSystems.value = next
  applyVisibility()
}
function showAll() {
  hiddenSystems.value = new Set()
  applyVisibility()
}

function checkWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch (e) { return false }
}

async function loadData() {
  loading.value = true
  try {
    if (props.mapData) {
      map.value = normalizeMap(props.mapData)
    } else {
      body3dApi.source = props.source
      const [m, suggestions] = await Promise.all([
        body3dApi.fetchBodyPartsMap(),
        body3dApi.fetchSuggestions()
      ])
      map.value = { ...normalizeMap(m), suggestions: suggestions && suggestions.length ? suggestions : (m.suggestions || []) }
    }
  } catch (e) {
    errorMsg.value = e.message || '数据加载失败'
  } finally {
    loading.value = false
  }
}

function initScene() {
  const canvas = canvasRef.value
  const stage = canvas.parentElement
  const w = stage.clientWidth || 600
  const h = stage.clientHeight || 600

  renderer = new THREE.WebGLRenderer({ canvas, antialias: !IS_TOUCH, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.5 : 2))
  renderer.setSize(w, h, false)
  renderer.setClearColor(0xf4f7fb, 1)

  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(38, w / h, 0.05, 60)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8d3e0, 1.05))
  const key = new THREE.DirectionalLight(0xffffff, 1.35)
  key.position.set(2.2, 3.4, 2.6)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xdce6f2, 0.55)
  fill.position.set(-2.4, 1.2, -1.8)
  scene.add(fill)

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.47, 64),
    new THREE.MeshBasicMaterial({ color: 0xd3dded, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  )
  ring.rotation.x = -Math.PI / 2
  scene.add(ring)

  model = buildBodyModel(THREE, map.value, { quality: QUALITY })
  scene.add(model.group)
  applyVisibility()
  updateCamera()
  bindPointer(canvas)
  emit('ready', model)

  resizeObs = new ResizeObserver(() => resize())
  resizeObs.observe(stage)
  animate()
}

function applyVisibility() {
  if (!model) return
  model.parts.forEach((entry) => {
    const hidden = hiddenSystems.value.has(entry.system)
    const isSurface = entry.layer === 'surface'
    entry.holder.visible = !hidden && !isSurface
  })
  refreshHighlight()
}

function updateCamera() {
  const { theta, phi, radius, target } = view
  camera.position.set(
    target.x + radius * Math.sin(phi) * Math.sin(theta),
    target.y + radius * Math.cos(phi),
    target.z + radius * Math.sin(phi) * Math.cos(theta)
  )
  camera.lookAt(target)
}
function clampView() {
  view.phi = Math.min(Math.max(view.phi, 0.22), Math.PI - 0.22)
  view.radius = Math.min(Math.max(view.radius, 0.85), 6)
}
function resetView() {
  view.theta = 0.42; view.phi = 1.42; view.radius = 2.45
  view.target.set(0, 1.02, 0)
  updateCamera()
}

function pinchState() {
  const pts = [...pointers.values()]
  return {
    dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
    cx: (pts[0].x + pts[1].x) / 2,
    cy: (pts[0].y + pts[1].y) / 2
  }
}

function bindPointer(canvas) {
  canvas.style.touchAction = 'none'
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) { dragMode = 'rotate'; downInfo = { x: e.clientX, y: e.clientY, t: Date.now(), moved: 0 } }
    else if (pointers.size === 2) { dragMode = 'pinch'; pinchLast = pinchState() }
  })
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) { if (!IS_TOUCH) hoverAt(e.clientX, e.clientY); return }
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    p.x = e.clientX; p.y = e.clientY
    if (downInfo) downInfo.moved += Math.abs(dx) + Math.abs(dy)
    if (dragMode === 'rotate' && pointers.size === 1) {
      view.theta -= dx * 0.0085; view.phi -= dy * 0.0085
      clampView(); updateCamera()
    } else if (dragMode === 'pinch' && pointers.size === 2) {
      const now = pinchState()
      if (pinchLast) {
        if (pinchLast.dist > 0 && now.dist > 0) view.radius *= (pinchLast.dist / now.dist)
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0)
        const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1)
        const scale = view.radius * 0.0016
        view.target.addScaledVector(right, -(now.cx - pinchLast.cx) * scale)
          .addScaledVector(up, (now.cy - pinchLast.cy) * scale)
        view.target.y = Math.min(Math.max(view.target.y, 0.3), 1.7)
      }
      pinchLast = now; clampView(); updateCamera()
    }
  })
  const end = (e) => {
    const wasSingle = pointers.size === 1
    pointers.delete(e.pointerId)
    if (wasSingle && downInfo && downInfo.moved < 8 && Date.now() - downInfo.t < 400) pick(e.clientX, e.clientY)
    downInfo = null
    if (pointers.size === 0) { dragMode = null; pinchLast = null }
    else if (pointers.size === 1) { dragMode = 'rotate'; pinchLast = null }
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault()
    view.radius *= Math.exp(e.deltaY * 0.0012)
    clampView(); updateCamera()
  }, { passive: false })
}

function visibleMeshes(list) {
  return list.filter((m) => m.visible && m.parent && m.parent.visible)
}

function pick(clientX, clientY) {
  const canvas = canvasRef.value
  const rect = canvas.getBoundingClientRect()
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(ndc, camera)
  let pid = null
  const organ = raycaster.intersectObjects(visibleMeshes(model.organMeshes), false)
  if (organ.length) pid = organ[0].object.userData.partId
  else {
    const surface = raycaster.intersectObjects(visibleMeshes(model.surfaceMeshes), false)
    if (surface.length) pid = surface[0].object.userData.partId
  }
  select(pid)
}

function hoverAt(clientX, clientY) {
  const canvas = canvasRef.value
  const rect = canvas.getBoundingClientRect()
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(ndc, camera)
  let pid = null
  const organ = raycaster.intersectObjects(visibleMeshes(model.organMeshes), false)
  if (organ.length) pid = organ[0].object.userData.partId
  else {
    const surface = raycaster.intersectObjects(visibleMeshes(model.surfaceMeshes), false)
    if (surface.length) pid = surface[0].object.userData.partId
  }
  if (pid !== hoveredId.value) { hoveredId.value = pid; refreshHighlight() }
}

function select(pid) {
  selectedId.value = pid
  refreshHighlight()
  if (pid) emit('select', { part: partMap.value.get(pid), suggestions: suggestionIndex.value.get(pid) || [] })
}

function refreshHighlight() {
  if (!model) return
  model.parts.forEach((entry) => {
    const active = entry.id === selectedId.value || entry.id === hoveredId.value
    setHighlight(THREE, entry, active, entry.id === selectedId.value ? '#ff6a00' : '#2f6bff')
  })
  const id = selectedId.value || hoveredId.value
  const entry = id ? model.partIndex.get(id) : null
  if (!entry) { labelText.value = ''; return }
  const v = entry.center.clone().project(camera)
  const rect = canvasRef.value.getBoundingClientRect()
  labelText.value = entry.name
  labelStyle.value = {
    left: (v.x * 0.5 + 0.5) * rect.width + 'px',
    top: (-v.y * 0.5 + 0.5) * rect.height + 'px'
  }
}

function animate() {
  rafId = requestAnimationFrame(animate)
  if (props.autoRotate) { view.theta += 0.005; updateCamera() }
  if (renderer && scene && camera) renderer.render(scene, camera)
  refreshHighlight()
}

function resize() {
  if (!renderer || !canvasRef.value) return
  const stage = canvasRef.value.parentElement
  const w = stage.clientWidth, h = stage.clientHeight
  if (!w || !h) return
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h, false)
}

watch(() => props.source, loadData)

onMounted(async () => {
  webglOk.value = checkWebGL()
  await loadData()
  if (!webglOk.value) return
  try { initScene() } catch (e) { errorMsg.value = e.message }
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  resizeObs?.disconnect()
  if (renderer) { renderer.dispose(); renderer = null }
})
</script>

<style scoped>
.body3d { width: 100%; background: #f4f7fb; border: 1px solid #e2e8f2; border-radius: 10px; overflow: hidden; }
.b3d-layout { display: flex; height: 100%; }
.b3d-side { width: 240px; flex: 0 0 240px; background: #fff; border-right: 1px solid #e2e8f2; display: flex; flex-direction: column; min-height: 0; }
.b3d-side-head { padding: 8px; border-bottom: 1px solid #e2e8f2; display: flex; flex-direction: column; gap: 6px; }
.b3d-sys-select { width: 100%; }
.b3d-side-body { flex: 1 1 auto; overflow: auto; padding: 4px 4px 12px; }
.b3d-group { margin-bottom: 4px; }
.b3d-group-title { display: flex; align-items: center; gap: 6px; padding: 6px 8px; font-size: 12px; color: #5b6b80; cursor: pointer; }
.b3d-group-title .dot { width: 8px; height: 8px; border-radius: 50%; }
.b3d-group-title .name { flex: 1; font-weight: 600; }
.b3d-group-title .name.off { text-decoration: line-through; opacity: .5; }
.b3d-group-title .count { font-size: 11px; color: #9aa7b8; }
.b3d-item { display: flex; align-items: center; gap: 6px; padding: 6px 10px; font-size: 13px; cursor: pointer; border-radius: 6px; }
.b3d-item:hover { background: #e8f0fe; }
.b3d-item.active { background: #2f6bff; color: #fff; }
.b3d-item .nm { flex: 1; }
.b3d-item .cd { font-size: 11px; color: #9aa7b8; background: #f1f4f9; padding: 1px 5px;border-radius: 5px; }
.b3d-item .bd { font-size: 11px; color: #2f6bff; background: #e8f0fe; padding: 1px 6px; border-radius: 999px; font-weight: 600; }
.b3d-item.active .cd, .b3d-item.active .bd { color: #fff; background: rgba(255,255,255,.22); }
.b3d-stage { flex: 1 1 auto; position: relative; min-width: 0; background: radial-gradient(circle at 50% 32%, #ffffff 0%, #eef3fa 62%, #e3eaf5 100%); }
.b3d-canvas { width: 100%; height: 100%; display: block; touch-action: none; cursor: grab; }
.b3d-labels { position: absolute; inset: 0; pointer-events: none; }
.b3d-label { position: absolute; transform: translate(-50%, -140%); background: rgba(31,39,51,.9); color: #fff; font-size: 12px; padding: 3px 9px; border-radius: 999px; white-space: nowrap; }
.b3d-toolbar { position: absolute; right: 10px; bottom: 10px; display: flex; gap: 6px; }
.b3d-hint { position: absolute; left: 10px; bottom: 10px; font-size: 11px; color: #5b6b80; background: rgba(255,255,255,.85); padding: 5px 9px; border-radius: 6px; }
.b3d-detail { width: 330px; flex: 0 0 330px; background: #fff; border-left: 1px solid #e2e8f2; overflow: auto; padding: 14px; }
.b3d-detail-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.b3d-detail-head .nm { font-size: 17px; font-weight: 600; margin-right: 8px; }
.b3d-detail-head .cd { font-size: 11px; color: #9aa7b8; background: #f1f4f9; padding: 1px 5px; border-radius: 5px; }
.b3d-desc { font-size: 12px; color: #5b6b80; line-height: 1.7; margin: 0 0 10px; }
.b3d-stats { display: flex; gap: 6px; margin-bottom: 12px; }
.b3d-stats .st { flex: 1; background: #f6f8fc; border: 1px solid #e2e8f2; border-radius: 8px; padding: 6px 2px; text-align: center; }
.b3d-stats .st b { display: block; font-size: 16px; }
.b3d-stats .st span { font-size: 11px; color: #5b6b80; }
.b3d-sub { font-size: 13px; font-weight: 600; margin-bottom: 8px; }
.b3d-sugg { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.b3d-sugg .sugg { border: 1px solid #e2e8f2; border-radius: 8px; padding: 9px 10px; cursor: pointer; }
.b3d-sugg .sugg:hover { border-color: #2f6bff; }
.sg-top { display: flex; align-items: center; gap: 6px; margin-bottom: 5px; }
.sg-sev { font-size: 11px; padding: 1px 6px; border-radius: 4px; font-weight: 600; }
.sg-title { font-size: 13px; font-weight: 600; }
.sg-meta { display: flex; gap: 6px; margin-bottom: 4px; }
.sg-dept { font-size: 11px; color: #2f6bff; background: #e8f0fe; padding: 1px 6px; border-radius: 4px; }
.sg-cat { font-size: 11px; color: #5b6b80; background: #f1f4f9; padding: 1px 6px; border-radius: 4px; }
.sg-line { font-size: 12px; line-height: 1.7; color: #42506a; }
.sg-line b { color: #5b6b80; margin-right: 6px; }
.b3d-empty { font-size: 12px; color: #5b6b80; text-align: center; padding: 18px 8px; background: #f7f9fc; border-radius: 8px; }
.b3d-fallback { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: #5b6b80; padding: 20px; background: rgba(244,247,251,.96); }
.b3d-fallback h3 { margin: 0 0 8px; color: #1f2733; }
.b3d-fallback .sub { font-size: 12px; }
@media (max-width: 900px) {
  .b3d-layout { flex-direction: column; }
  .b3d-side { position: absolute; z-index: 20; height: 100%; transform: translateX(-100%); transition: transform .2s; }
  .b3d-side.open { transform: none; }
  .b3d-stage { height: 52vh; }
  .b3d-detail { width: 100%; flex: 0 0 auto; max-height: 44vh; border-left: 0; border-top: 1px solid #e2e8f2; }
  .b3d-hint { display: none; }
}
</style>
