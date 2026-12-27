<!--
  检前问诊（方案三 · 卡片病历 + 购物车）
  版式：深色顶栏 / 6 段问诊卡片 3×2 / 左「项目库」批量勾选 / 右「已选项目」购物车。
  数据：患者与已选项目取 inspectApi.detail，项目库取 inspectApi.item-lib（pe_combo），
       套餐取 regApi.packages（pe_package，加入时按 pe_package_combo 展开成组合项目），
       保存走 inspectApi.items-update 真实写回 pe_order_item 并重算登记单金额。
  说明：6 段问诊文本暂无后端表，先按体检号本地暂存，界面明确标注，不谎称已落库。
-->
<template>
  <teleport to="body">
    <div v-if="modelValue" class="inq-mask" @click.self="close">
      <div class="inq-dlg">
        <header class="inq-top">
          <div class="badge">诊</div>
          <div class="who">
            <h1>{{ person.name || '—' }} <em>检前问诊</em></h1>
            <div class="line">
              <span>{{ person.sex || '—' }} · <b>{{ person.age || '—' }}</b> 岁</span>
              <span>门诊号 <b>{{ person.clinicNo || '—' }}</b></span>
              <span>体检号 <b>{{ person.no || '—' }}</b></span>
              <span>套餐 <b>{{ person.pkgName || '—' }}</b></span>
              <span>问诊时间 <b>{{ nowText }}</b></span>
            </div>
          </div>
          <div class="grow"></div>
          <span class="lock" :title="TEXT_TIP">病历文本本地暂存</span>
          <button class="x" title="关闭" @click="close">×</button>
        </header>

        <div class="ask">
          <div v-for="(f, i) in FIELDS" :key="f.k" class="acard" :class="{ filled: !!texts[f.k] }">
            <div class="h">
              <span class="ic">{{ ICONS[i] }}</span>
              <span class="num" :class="{ on: !!texts[f.k] }">{{ (texts[f.k] || '').length }} / 1000</span>
            </div>
            <div class="af">
              <label>{{ f.label }}</label>
              <textarea v-model="texts[f.k]" maxlength="1000" :placeholder="f.ph" />
            </div>
          </div>
        </div>

        <div class="work">
          <section class="card-w">
            <div class="lib-hd">
              <span class="t">项目库</span>
              <span class="n">{{ libCntText }}</span>
              <div class="seg">
                <button :class="{ on: mode === 'combo' }" @click="switchMode('combo')">组合项目</button>
                <button :class="{ on: mode === 'pkg' }" @click="switchMode('pkg')">套餐</button>
              </div>
            </div>
            <!-- 下拉复选框：输入即过滤，回车勾选第一项；已勾选项以 chip 展示 -->
            <div ref="pickerEl" class="picker">
              <div class="pk-box" :class="{ open: dropOpen }" @click="openDrop">
                <span v-for="c in ckItems" :key="c.key" class="chip" :title="c.name">
                  {{ c.name }}<em v-if="c.dept || c.category">{{ c.dept || c.category }}</em>
                  <button class="chip-x" @click.stop="toggleCk(c.key)">×</button>
                </span>
                <input ref="qEl" v-model="q" class="pk-input"
                  :placeholder="ckItems.length ? '' : (mode === 'combo' ? '输入项目名称或简码，回车选中第一项' : '输入套餐名称或编码，回车选中第一个')"
                  @focus="dropOpen = true" @keydown="onKeydown" />
                <span class="pk-caret">▾</span>
              </div>
            </div>

            <!-- 选项面板：占满卡片剩余空间，列表内部滚动，底部固定「加入已选」 -->
            <div v-if="dropOpen" class="drop">
              <div class="drop-hd">
                <span class="drop-t">{{ mode === 'combo' ? '组合项目' : '套餐' }}</span>
                <span class="drop-n">{{ resText }}</span>
                <span class="grow" />
                <button class="mini" @click.stop="toggleAll">{{ allOn ? '取消全选' : '全选当前' }}</button>
                <button class="mini" @click.stop="closeDrop">收起</button>
                <button class="go" :disabled="!ck.length || adding" @click.stop="batchAdd">{{ adding ? '加入中…' : `加入已选（${ck.length}）` }}</button>
              </div>
              <div ref="dropListEl" class="drop-list">
                <div v-if="loadingCur" class="empty small">正在读取…</div>
                <div v-else-if="!dropRows.length" class="empty small"><b>没有匹配</b>换个关键词试试</div>
                <template v-else>
                  <div v-for="(r, i) in dropRows" :key="r.key" class="opt"
                    :class="{ on: ck.includes(r.key), hl: i === hl }"
                    @mouseenter="hl = i" @click.stop="toggleCk(r.key)">
                    <span class="ck" :class="{ on: ck.includes(r.key) }" />
                    <span class="opt-name">{{ r.name }}</span>
                    <span class="opt-dept">{{ mode === 'combo' ? (r.dept || '—') : (r.category || '—') }}</span>
                    <span class="opt-sub">{{ mode === 'combo' ? (r.category || '') : (r.comboCount + ' 项') }}</span>
                    <span class="opt-price">{{ r.price ? money(r.price) : '—' }}</span>
                  </div>
                </template>
              </div>
              <div class="drop-ft">
                <span>已勾选 <b>{{ ck.length }}</b> 项<em v-if="mode === 'pkg' && ck.length"> · 套餐加入时展开成明细</em></span>
                <span class="grow" />
                <em>↑↓ 移动 · Enter 选中 · Esc 收起</em>
              </div>
            </div>

            <!-- 待加入预览：勾了什么一眼可见 -->
            <div v-else class="cklist">
              <div class="cklist-hd">待加入 <b>{{ ck.length }}</b> 项<span v-if="ck.length"> · 回车可继续勾选</span></div>
              <div class="cklist-body">
                <div v-if="!ck.length" class="empty small">还没勾选：输入关键字后按 Enter 选中第一项，或点行勾选</div>
                <template v-else>
                  <div v-for="c in ckItems" :key="c.key" class="ckrow">
                    <span class="ck on" />
                    <span class="ckrow-n">{{ c.name }}</span>
                    <span class="tag">{{ c.dept || c.category || '—' }}</span>
                    <span class="ckrow-p">{{ c.price ? money(c.price) : '—' }}</span>
                    <button class="x" title="取消勾选" @click="toggleCk(c.key)">×</button>
                  </div>
                </template>
              </div>
            </div>
          </section>

          <aside class="cart">
            <div class="cart-hd">
              <span class="ico">✓</span><span class="t">已选项目</span>
              <span class="n">{{ picked.length }} 项</span>
              <span class="grow" />
              <button class="clr" @click="clearPicked">清空</button>
            </div>
            <div class="cart-list">
              <div v-if="loadingDetail" class="empty"><b>正在读取已选项目</b>请稍候</div>
              <div v-else-if="!picked.length" class="empty"><b>已选为空</b>在左侧勾选项目后点「加入已选」</div>
              <template v-else>
                <div v-for="(r, i) in picked" :key="r.key" class="line">
                  <span class="i">{{ i + 1 }}</span>
                  <div class="n">{{ r.name }}<small>{{ r.dept || '组合项目' }} · 数量 1<span v-if="!r.itemId"> · 待新增</span></small></div>
                  <span class="p" :class="{ z: !r.price }">{{ r.price ? money(r.price) : '免费' }}</span>
                  <button class="x" title="移除" @click="removePicked(r.key)">×</button>
                </div>
              </template>
            </div>
            <div class="cart-ft">
              <div class="r"><span class="k">原价合计</span><span class="v">{{ money(sumOrigin) }}</span></div>
              <div class="r"><span class="k">优惠</span><span class="v">{{ money(sumOrigin - sumPay) }}</span></div>
              <div class="big"><span class="k">应收</span><span class="v">{{ money(sumPay) }}<small>元</small></span></div>
              <div class="btns">
                <button class="btn" :disabled="saving" @click="close">取消</button>
                <button class="btn pri" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存问诊' }}</button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import { inspectApi, tryApi } from '@/utils/page1'
import { regApi } from '@/utils/reg'
import { sortCombos } from '@/utils/sortText'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  row: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'saved'])

const FIELDS = [
  { k: 'chief', label: '主诉', ph: '本次就诊主要症状与持续时间' },
  { k: 'hist', label: '病史', ph: '既往史、过敏史、用药史、家族史' },
  { k: 'exam', label: '体检', ph: '生命体征、心肺腹及专科查体' },
  { k: 'diag', label: '初步诊断', ph: '按主次列出初步诊断' },
  { k: 'deal', label: '处理', ph: '检查、用药、随访等处理意见' },
  { k: 'advice', label: '嘱托', ph: '饮食、运动、复诊注意事项' }
]
const ICONS = ['壹', '贰', '叁', '肆', '伍', '陆']
const TEXT_TIP = '6 段问诊文本暂无后端表，按体检号暂存在本机浏览器；项目变更会真实写回登记单'

const texts = reactive({})
const person = reactive({ no: '', name: '', sex: '', age: '', clinicNo: '', pkgName: '' })
const nowText = ref('')

const mode = ref('combo')
const q = ref('')
const ck = ref([])
const lib = ref([])
const pkgs = ref([])
const loadingLib = ref(false)
const loadingPkg = ref(false)
const loadingDetail = ref(false)
const adding = ref(false)
const saving = ref(false)

const picked = ref([])
const origin = ref([]) // 打开时的原始项目（带 itemId），用于算删除差集

/* ---------- 下拉复选框（输入过滤 + 回车勾选第一项） ---------- */
const pickerEl = ref(null)
const qEl = ref(null)
const dropOpen = ref(false)
const hl = ref(0)
const MAX_DROP = 120
const loadingCur = computed(() => (mode.value === 'combo' ? loadingLib.value : loadingPkg.value))
const ckItems = computed(() => ck.value.map((k) => {
  const r = k.startsWith('c:')
    ? lib.value.find((x) => 'c:' + x.code === k)
    : pkgs.value.find((x) => 'p:' + x.packageId === k)
  if (!r) return null
  return { key: k, name: r.name, dept: r.dept || '', category: r.category || '', price: Number(r.price || 0) }
}).filter(Boolean))
const dropRows = computed(() => curRows.value.slice(0, MAX_DROP))
function openDrop() {
  dropOpen.value = true
  // 窄屏是上下堆叠 + 整列滚动：展开时把项目库卡片滚到顶部，让面板头（含「加入已选」）留在视野内
  if (window.innerWidth <= 960) {
    setTimeout(() => {
      const work = pickerEl.value?.closest('.work')
      const card = pickerEl.value?.closest('.card-w')
      if (!work || !card) return
      const delta = card.getBoundingClientRect().top - work.getBoundingClientRect().top
      work.scrollTop = Math.max(0, work.scrollTop + delta - 4)
    }, 90)
  }
  qEl.value?.focus({ preventScroll: true })
}
function closeDrop() {
  dropOpen.value = false
}
function onKeydown(e) {
  const rows = dropRows.value
  if (e.key === 'ArrowDown') {
    e.preventDefault(); dropOpen.value = true
    hl.value = Math.min(rows.length - 1, hl.value + 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    hl.value = Math.max(0, hl.value - 1)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const r = rows[hl.value] || rows[0]
    if (!r) return
    toggleCk(r.key)      // 回车选中第一项，再回车取消
    q.value = ''
    hl.value = 0
  } else if (e.key === 'Escape') {
    dropOpen.value = false
    if (qEl.value) qEl.value.blur()
  } else if (e.key === 'Backspace' && !q.value && ck.value.length) {
    toggleCk(ck.value[ck.value.length - 1]) // 输入框空时退格删最后一个 chip
  }
}
function onDocClick(e) {
  if (!dropOpen.value) return
  // 面板与 chips 输入框是一体的，点面板内部不收起（用 closest 判断，避免面板移出 picker 后被误判为点击外部）
  if (e.target.closest && e.target.closest('.picker, .drop')) return
  dropOpen.value = false
}
onMounted(() => document.addEventListener('click', onDocClick))
onUnmounted(() => document.removeEventListener('click', onDocClick))
watch(q, () => { hl.value = 0 })

const money = (n) => '¥' + Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const sumOrigin = computed(() => picked.value.reduce((a, x) => a + Number(x.price || 0), 0))
const sumPay = computed(() => picked.value.reduce((a, x) => a + Number(x.price || 0), 0))

const libRows = computed(() => {
  const k = q.value.trim().toLowerCase()
  return lib.value
    .filter((r) => !k || r.name.toLowerCase().includes(k) || (r.pinyin || '').toLowerCase().includes(k) || (r.shortCode || '').toLowerCase().includes(k) || (r.code || '').toLowerCase().includes(k))
    .map((r) => ({ ...r, key: 'c:' + r.code }))
})
const pkgRows = computed(() => {
  const k = q.value.trim().toLowerCase()
  return pkgs.value
    .filter((r) => !k || r.name.toLowerCase().includes(k) || (r.code || '').toLowerCase().includes(k))
    .map((r) => ({ ...r, key: 'p:' + r.packageId }))
})
const curRows = computed(() => (mode.value === 'combo' ? libRows.value : pkgRows.value))
const allOn = computed(() => curRows.value.length > 0 && curRows.value.every((r) => ck.value.includes(r.key)))
const libCntText = computed(() => (mode.value === 'combo' ? `共 ${lib.value.length} 项` : `共 ${pkgs.value.length} 个套餐`))
const resText = computed(() => (mode.value === 'combo' ? `${libRows.value.length} 项` : `${pkgRows.value.length} 个`))

const STORE_KEY = (no) => 'hms.inquiry.' + no
function loadLocalTexts(no) {
  FIELDS.forEach((f) => { texts[f.k] = '' })
  if (!no) return
  try {
    const raw = localStorage.getItem(STORE_KEY(no))
    if (!raw) return
    const o = JSON.parse(raw)
    FIELDS.forEach((f) => { if (typeof o[f.k] === 'string') texts[f.k] = o[f.k] })
  } catch (e) { /* 本地缓存损坏就按空处理 */ }
}
function saveLocalTexts() {
  if (!person.no) return
  try { localStorage.setItem(STORE_KEY(person.no), JSON.stringify({ ...texts })) } catch (e) { /* 忽略存储失败 */ }
}

function inPicked(code) {
  return picked.value.some((p) => p.code && p.code === code)
}
function toggleCk(key) {
  const i = ck.value.indexOf(key)
  if (i >= 0) ck.value.splice(i, 1)
  else ck.value.push(key)
}
function toggleAll() {
  const keys = curRows.value.map((r) => r.key)
  const on = keys.every((k) => ck.value.includes(k))
  ck.value = on ? ck.value.filter((k) => !keys.includes(k)) : Array.from(new Set(ck.value.concat(keys)))
}
function switchMode(m) {
  mode.value = m
  q.value = ''
  ck.value = []
  if (m === 'pkg' && !pkgs.value.length) loadPkgs()
}

function pushItem(x) {
  if (!x.code || inPicked(x.code)) return 0
  picked.value.push(x)
  return 1
}
async function batchAdd() {
  if (!ck.value.length) return
  adding.value = true
  let n = 0
  try {
    if (mode.value === 'combo') {
      ck.value.forEach((key) => {
        const r = lib.value.find((x) => 'c:' + x.code === key)
        if (r) n += pushItem({ key: 'n:' + r.code, code: r.code, name: r.name, dept: r.dept, deptId: r.deptId, price: Number(r.price || 0), disc: 100 })
      })
    } else {
      for (const key of ck.value) {
        const r = pkgs.value.find((x) => 'p:' + x.packageId === key)
        if (!r) continue
        // 套餐按 pe_package_combo 展开成组合项目，逐项写入，避免只挂一个"套餐"名字的假明细
        const d = await tryApi(regApi.packageDetail(r.packageId), null)
        const combos = d?.comboList || d?.combos || d?.items || []
        if (!combos.length) { ElMessage.warning(`套餐「${r.name}」暂无可用的组合明细，未加入`); continue }
        let got = 0
        combos.forEach((c) => {
          const code = c.comboCode || c.combo_code || c.code || ''
          got += pushItem({
            key: 'n:' + (code || c.comboName || c.name),
            code,
            name: c.comboName || c.combo_name || c.name || '',
            dept: c.deptName || c.dept_name || c.dept || '',
            deptId: c.deptId || c.dept_id || '',
            price: Number(c.price ?? c.comboPrice ?? c.origin ?? 0),
            disc: 100,
            fromPkg: r.name
          })
        })
        if (!got) ElMessage.info(`套餐「${r.name}」的 ${combos.length} 个项目都已在已选列表`)
        else n += got
      }
    }
  } finally {
    adding.value = false
    ck.value = []
    dropOpen.value = false
    q.value = ''
    hl.value = 0
  }
  ElMessage.success(n ? `已加入 ${n} 个项目` : '所选项均已在已选列表')
}
function removePicked(key) {
  picked.value = picked.value.filter((p) => p.key !== key)
}
function clearPicked() {
  if (!picked.value.length) return
  picked.value = []
}

async function loadLib() {
  loadingLib.value = true
  try {
    const d = await tryApi(inspectApi.itemLib({ size: 800 }), null)
    const raw = (d?.records || []).map((r) => ({
      code: String(r.code || ''),
      name: r.name || '',
      dept: r.dept || '',
      deptId: r.deptId || '',
      price: Number(r.price || 0),
      pinyin: r.pinyin || '',
      shortCode: r.shortCode || '',
      category: r.category || ''
    }))
    lib.value = sortCombos(raw)
  } finally {
    loadingLib.value = false
  }
}
async function loadPkgs() {
  loadingPkg.value = true
  try {
    const d = await tryApi(regApi.packages({ keyword: '', current: 1, size: 100 }), null)
    pkgs.value = (d?.records || []).map((r) => ({
      packageId: r.packageId,
      code: r.packageCode || '',
      name: r.packageName || '',
      price: Number(r.price || 0),
      originalPrice: Number(r.originalPrice || 0),
      comboCount: Number(r.comboCount || 0),
      category: r.category || '',
      desc: r.description || ''
    }))
  } finally {
    loadingPkg.value = false
  }
}
async function loadDetail() {
  if (!person.no) return
  loadingDetail.value = true
  try {
    const d = await tryApi(inspectApi.detail(person.no), null)
    const combos = d?.combos || []
    picked.value = combos.map((c) => ({
      key: 'i:' + c.itemId,
      itemId: String(c.itemId),
      code: c.code || '',
      name: c.name || '',
      dept: c.dept || '',
      price: Number(c.final ?? c.origin ?? 0),
      disc: Number(c.disc || 100)
    }))
    origin.value = picked.value.map((p) => ({ itemId: p.itemId, name: p.name }))
    if (d?.order?.pkgName) person.pkgName = d.order.pkgName
  } finally {
    loadingDetail.value = false
  }
}

function fillPerson(row) {
  person.no = row?.no && row.no !== '—' ? row.no : ''
  person.name = row?.name || ''
  person.sex = row?.sex || ''
  person.age = row?.age && row.age !== '—' ? row.age : ''
  person.clinicNo = row?.clinicNo || ''
  person.pkgName = row?.pkgName || ''
  const d = new Date()
  const p2 = (x) => String(x).padStart(2, '0')
  nowText.value = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`
}

watch(() => props.modelValue, (v) => {
  if (!v) return
  fillPerson(props.row)
  loadLocalTexts(person.no)
  picked.value = []
  origin.value = []
  ck.value = []
  q.value = ''
  dropOpen.value = false
  hl.value = 0
  mode.value = 'combo'
  if (!lib.value.length) loadLib()
  else loadingLib.value = false
  if (!pkgs.value.length) loadPkgs()
  loadDetail()
}, { immediate: true })

function close() {
  saveLocalTexts()
  emit('update:modelValue', false)
}

async function save() {
  if (!person.no) { ElMessage.error('缺少体检号，无法保存'); return }
  saveLocalTexts()
  const removed = origin.value.filter((o) => !picked.value.some((p) => p.itemId === o.itemId)).map((o) => o.itemId)
  const added = picked.value
    .filter((p) => !p.itemId && p.code)
    .map((p) => ({ code: p.code, name: p.name, dept: p.dept, deptId: p.deptId || '', price: Number(p.price || 0), disc: p.disc || 100 }))

  if (!removed.length && !added.length) {
    ElMessage.success(`项目无变化；病历文本已本地暂存（${filledCount()} / 6 段）`)
    emit('saved', { removed: 0, added: 0 })
    emit('update:modelValue', false)
    return
  }
  saving.value = true
  try {
    const r = await inspectApi.itemsUpdate({ no: person.no, removed, added })
    const tip = `已保存：新增 ${r?.added ?? added.length} 项、移除 ${r?.removed ?? removed.length} 项，应收 ${r?.total || money(sumPay.value)}`
    ElMessage.success(tip + (filledCount() ? `；病历 ${filledCount()}/6 段本地暂存` : ''))
    emit('saved', r || {})
    emit('update:modelValue', false)
  } catch (e) {
    ElMessage.error(e?.message || '保存失败：项目未能写回登记单')
  } finally {
    saving.value = false
  }
}
function filledCount() {
  return FIELDS.filter((f) => (texts[f.k] || '').trim()).length
}
</script>

<style scoped>
.inq-mask{position:fixed;inset:0;z-index:2200;background:rgba(15,23,42,.46);display:flex;align-items:center;justify-content:center;padding:18px}
.inq-dlg{width:min(1360px,96vw);height:min(900px,92vh);background:#EEF2F7;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 70px rgba(15,23,42,.34)}
.inq-dlg *{box-sizing:border-box}

/* 深色顶栏 */
.inq-top{flex-shrink:0;background:linear-gradient(100deg,#0F172A 0%,#1B2740 62%,#12303A 100%);color:#fff;padding:12px 18px;display:flex;align-items:center;gap:14px}
.inq-top .badge{width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#10B981,#34D399);display:grid;place-items:center;font-size:17px;font-weight:700;color:#04231A;flex-shrink:0}
.who h1{font-size:16px;font-weight:600;letter-spacing:.4px;display:flex;align-items:center;gap:9px;margin:0}
.who h1 em{font-style:normal;font-size:11px;font-weight:500;color:#8FE8C6;background:rgba(16,185,129,.16);border:1px solid rgba(16,185,129,.35);border-radius:20px;padding:2px 8px}
.who .line{margin-top:4px;display:flex;align-items:center;gap:14px;font-size:11.5px;color:#93A6BE;flex-wrap:wrap}
.who .line b{color:#E7EEF8;font-weight:600;font-variant-numeric:tabular-nums}
.inq-top .grow{flex:1}
.inq-top .lock{font-size:10.5px;color:#93A6BE;border:1px dashed rgba(147,166,190,.45);border-radius:20px;padding:2px 8px;white-space:nowrap}
.inq-top .x{width:30px;height:30px;border-radius:8px;border:0;background:none;color:#93A6BE;font-size:18px;line-height:1;cursor:pointer}
.inq-top .x:hover{background:rgba(255,255,255,.1);color:#fff}

/* 问诊卡片 */
.ask{flex-shrink:0;display:grid;grid-template-columns:repeat(3,1fr);gap:11px;padding:13px 16px 4px}
.acard{background:#fff;border-radius:12px;padding:9px 12px 7px;box-shadow:0 1px 3px rgba(15,23,42,.07),0 8px 24px rgba(15,23,42,.05);display:flex;flex-direction:column;border:1px solid rgba(226,232,240,.9)}
.acard .h{display:flex;align-items:center;gap:7px;height:16px;margin-bottom:2px}
.acard .h .ic{width:16px;height:16px;border-radius:5px;background:#E7F8F1;color:#059669;display:grid;place-items:center;font-size:9px;font-weight:700}
.acard .h .num{margin-left:auto;font-size:10px;color:#B4C0CF;font-variant-numeric:tabular-nums}
.acard .h .num.on{color:#059669;font-weight:600}
.af{position:relative;padding-top:6px}
.af label{position:absolute;top:0;left:8px;background:#fff;padding:0 4px;font-size:10px;color:#8B9AAE;letter-spacing:.3px}
.af textarea{width:100%;height:56px;border:1px solid #E2E8F0;border-radius:8px;padding:7px 9px;font-size:12.5px;line-height:1.6;resize:none;background:#FCFDFE;transition:.15s;outline:0;font-family:inherit;color:#0F172A}
.af textarea::placeholder{color:#B4C0CF}
.af textarea:focus{border-color:#10B981;background:#fff;box-shadow:0 0 0 3px rgba(16,185,129,.12)}
.acard.filled .af textarea{border-color:#BFE9D8;background:#F7FEFB}

/* 工作区 */
.work{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 366px;grid-template-rows:minmax(0,1fr);gap:13px;padding:9px 16px 13px;min-height:0}
.card-w{background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(15,23,42,.07),0 8px 24px rgba(15,23,42,.05);display:flex;flex-direction:column;min-height:0;overflow:hidden}

/* ---------- 下拉复选框 ---------- */
.picker{position:relative;z-index:20;flex-shrink:0;padding:11px 13px 9px;border-bottom:1px solid #EEF3F9}
.pk-box{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-height:34px;padding:5px 30px 5px 9px;border:1px solid #E2E8F0;border-radius:9px;background:#FCFDFE;cursor:text;transition:.15s}
.pk-box.open,.pk-box:hover{border-color:#10B981;background:#fff;box-shadow:0 0 0 3px rgba(16,185,129,.1)}
.chip{display:inline-flex;align-items:center;gap:4px;max-width:230px;height:22px;padding:0 3px 0 8px;border-radius:6px;background:#E7F8F1;color:#047857;font-size:11.5px;white-space:nowrap;overflow:hidden}
.chip em{font-style:normal;color:#6BAF97;font-size:10px;margin-left:3px}
.chip-x{border:0;background:none;color:#6BAF97;font-size:12px;line-height:1;cursor:pointer;padding:0 2px}
.chip-x:hover{color:#DC2626}
.pk-input{flex:1;min-width:96px;height:22px;border:0;background:none;outline:0;font-size:12.5px;color:#0F172A;font-family:inherit}
.pk-input::placeholder{color:#B4C0CF}
.pk-caret{position:absolute;right:10px;top:50%;transform:translateY(-50%);color:#B4C0CF;font-size:11px;pointer-events:none}
.drop{flex:1;min-height:0;display:flex;flex-direction:column;background:#fff;border-top:1px solid #EEF3F9}
.drop-hd{display:flex;align-items:center;gap:8px;padding:7px 10px;border-bottom:1px solid #EEF3F9;font-size:11px;color:#8B9AAE}
.drop-hd .drop-t{font-weight:600;color:#0F172A;font-size:11.5px}
.drop-hd .drop-n{color:#B4C0CF}
.drop-hd .grow{flex:1}
.drop-hd .mini{height:22px;padding:0 8px;border:1px solid #E2E8F0;border-radius:6px;background:#fff;font-size:10.5px;color:#64748B;cursor:pointer}
.drop-hd .mini:hover{border-color:#10B981;color:#059669}
.drop-hd .go{margin-left:2px;height:24px;padding:0 10px;border-radius:6px;background:#10B981;color:#fff;font-size:11px;font-weight:600;border:0;cursor:pointer;white-space:nowrap}
.drop-hd .go:hover:not(:disabled){background:#059669}
.drop-hd .go:disabled{background:#CBD5E1;cursor:default}
.drop-list{flex:1;overflow:auto;min-height:0;padding:4px}
.opt{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:pointer;font-size:12.5px}
.opt.hl{background:#F1F5F9}
.opt.on{background:#E7F8F1}
.opt.on.hl{background:#D8F3E8}
.opt-name{flex:1;min-width:0;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.opt-dept{flex-shrink:0;font-size:10.5px;color:#8B9AAE;background:#F1F5F9;border-radius:5px;padding:1.5px 6px;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.opt.on .opt-dept{background:#fff;color:#059669}
.opt-sub{flex-shrink:0;font-size:10.5px;color:#B4C0CF;max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.opt-price{flex-shrink:0;width:82px;text-align:right;font-size:11.5px;color:#059669;font-weight:600;font-variant-numeric:tabular-nums}
.drop-ft{display:flex;align-items:center;gap:8px;padding:7px 10px;border-top:1px solid #EEF3F9;font-size:11px;color:#64748B}
.drop-ft em{font-style:normal;color:#B4C0CF}
.drop-ft .go{margin-left:auto;height:26px;padding:0 12px;border-radius:7px;background:#10B981;color:#fff;font-size:11.5px;font-weight:600;border:0;cursor:pointer}
.drop-ft .go:hover:not(:disabled){background:#059669}
.drop-ft .go:disabled{background:#CBD5E1;cursor:default}

/* ---------- 待加入预览 ---------- */
.cklist{flex:1;display:flex;flex-direction:column;min-height:0}
.cklist-hd{flex-shrink:0;padding:8px 13px;font-size:11px;color:#8B9AAE;border-bottom:1px solid #EEF3F9}
.cklist-hd b{color:#0F172A}
.cklist-body{flex:1;overflow:auto;min-height:0;padding:6px 9px}
.ckrow{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;font-size:12.5px}
.ckrow:hover{background:#F8FAFC}
.ckrow-n{flex:1;min-width:0;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ckrow-p{color:#059669;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.ckrow .x{width:20px;height:20px;border:0;background:none;border-radius:5px;color:#B4C0CF;cursor:pointer}
.ckrow .x:hover{background:#FEE2E2;color:#DC2626}
.empty.small{padding:16px 10px;font-size:11.5px}
.lib-hd{flex-shrink:0;display:flex;align-items:center;gap:8px;padding:10px 13px;border-bottom:1px solid #EEF3F9}
.lib-hd .t{font-size:13px;font-weight:600;color:#0F172A}
.lib-hd .n{font-size:11px;color:#8B9AAE}
.seg{display:flex;background:#F1F5F9;border-radius:9px;padding:2px;margin-left:auto}
.seg button{height:25px;padding:0 12px;border-radius:7px;font-size:11.5px;color:#8B9AAE;border:0;background:none;cursor:pointer}
.seg button.on{background:#fff;color:#0F172A;font-weight:600;box-shadow:0 1px 2px rgba(15,23,42,.1)}
.searchbar{flex-shrink:0;display:flex;align-items:center;gap:9px;padding:9px 13px 8px;border-bottom:1px solid #EEF3F9}
.qf{position:relative;flex:1;padding-top:6px}
.qf label{position:absolute;top:0;left:9px;background:#fff;padding:0 4px;font-size:10px;color:#8B9AAE;z-index:1;letter-spacing:.2px}
.qf input{width:100%;height:31px;border:1px solid #E2E8F0;border-radius:8px;padding:0 10px;font-size:12.5px;background:#FCFDFE;outline:0;color:#0F172A}
.qf input:focus{border-color:#10B981;background:#fff;box-shadow:0 0 0 3px rgba(16,185,129,.1)}
.qf input::placeholder{color:#B4C0CF}
.searchbar .res{font-size:11px;color:#8B9AAE;white-space:nowrap}
.batch{display:none;flex-shrink:0;align-items:center;gap:10px;padding:7px 13px;background:#E7F8F1;border-bottom:1px solid #CDEFE2;font-size:12px;color:#059669}
.batch.on{display:flex}
.batch b{font-weight:700}
.batch .go{margin-left:auto;height:26px;padding:0 12px;border-radius:7px;background:#10B981;color:#fff;font-size:11.5px;font-weight:600;border:0;cursor:pointer}
.batch .go:hover{background:#059669}
.batch .go:disabled{opacity:.6;cursor:default}

.tbl{flex:1;overflow:auto;min-height:0}
table{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px}
th{position:sticky;top:0;z-index:2;background:#F8FAFC;text-align:left;font-size:11px;font-weight:600;color:#8B9AAE;padding:7px 10px;border-bottom:1px solid #E2E8F0;white-space:nowrap}
td{padding:7px 10px;border-bottom:1px solid #F1F5F9;color:#475569;vertical-align:middle}
tbody tr{cursor:pointer}
tbody tr:hover td{background:#F7FDFB}
tbody tr.on td{background:#E7F8F1}
td.idx{color:#B4C0CF;font-variant-numeric:tabular-nums;width:34px}
td.nm{color:#0F172A;font-weight:500;white-space:nowrap}
td.desc{color:#8B9AAE;font-size:11.5px;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;color:#059669;font-weight:600}
.w-idx{width:34px}.w-ck{width:32px}.w-dept{width:96px}.w-cat{width:96px}.w-price{width:88px;text-align:right}.w-desc{width:200px}
.tag{font-size:10px;padding:1.5px 6px;border-radius:5px;background:#F1F5F9;color:#8B9AAE;white-space:nowrap;margin-left:5px}
.tag.g{background:#E7F8F1;color:#059669}
.ck{width:15px;height:15px;border-radius:4px;border:1.5px solid #C7D2E0;display:inline-block;vertical-align:-2px;position:relative;background:#fff}
.ck.on{background:#10B981;border-color:#10B981}
.ck.on:after{content:"";position:absolute;left:4px;top:1px;width:4px;height:8px;border:2px solid #fff;border-top:0;border-left:0;transform:rotate(42deg)}
.sel-all{display:inline-flex;align-items:center;cursor:pointer}
.empty{padding:30px 12px;text-align:center;color:#B4C0CF;font-size:12px;line-height:1.9}
.empty b{display:block;color:#8B9AAE;font-size:12.5px;margin-bottom:4px}

/* 购物车 */
.cart{background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(15,23,42,.07),0 8px 24px rgba(15,23,42,.05);display:flex;flex-direction:column;min-height:0;overflow:hidden}
.cart-hd{flex-shrink:0;padding:11px 14px 9px;border-bottom:1px solid #EEF3F9;display:flex;align-items:center;gap:8px}
.cart-hd .ico{width:22px;height:22px;border-radius:7px;background:#0F172A;color:#fff;display:grid;place-items:center;font-size:11px}
.cart-hd .t{font-size:13px;font-weight:600;color:#0F172A}
.cart-hd .n{font-size:11px;color:#8B9AAE}
.cart-hd .grow{flex:1}
.cart-hd .clr{font-size:11px;color:#8B9AAE;padding:3px 6px;border-radius:6px;border:0;background:none;cursor:pointer}
.cart-hd .clr:hover{background:#F1F5F9;color:#DC2626}
.cart-list{flex:1;overflow:auto;min-height:0;padding:7px 9px}
.line{display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:9px}
.line:hover{background:#F8FAFC}
.line .i{width:18px;height:18px;border-radius:5px;background:#F1F5F9;color:#8B9AAE;font-size:10px;display:grid;place-items:center;flex-shrink:0;font-variant-numeric:tabular-nums}
.line .n{flex:1;min-width:0;font-size:12.5px;color:#0F172A;line-height:1.35}
.line .n small{display:block;font-size:10px;color:#B4C0CF;margin-top:2px}
.line .p{font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;color:#475569;white-space:nowrap}
.line .p.z{color:#B4C0CF}
.line .x{width:22px;height:22px;border-radius:6px;color:#B4C0CF;font-size:13px;line-height:1;flex-shrink:0;border:0;background:none;cursor:pointer}
.line .x:hover{background:#FEE2E2;color:#DC2626}
.cart-ft{flex-shrink:0;border-top:1px solid #E2E8F0;padding:11px 14px 13px;background:#FBFDFE}
.cart-ft .r{display:flex;align-items:baseline;gap:6px;margin-bottom:3px}
.cart-ft .r .k{font-size:11px;color:#8B9AAE}
.cart-ft .r .v{margin-left:auto;font-size:13px;color:#475569;font-variant-numeric:tabular-nums}
.cart-ft .big{display:flex;align-items:baseline;gap:6px;margin:7px 0 11px}
.cart-ft .big .k{font-size:12px;color:#475569}
.cart-ft .big .v{margin-left:auto;font-size:24px;font-weight:600;color:#059669;letter-spacing:-.8px;font-variant-numeric:tabular-nums}
.cart-ft .big .v small{font-size:12px;font-weight:400;color:#8B9AAE;margin-left:3px;letter-spacing:0}
.cart-ft .btns{display:flex;gap:9px}
.btn{height:34px;padding:0 16px;border-radius:9px;border:1px solid #E2E8F0;background:#fff;font-size:12.5px;color:#475569;cursor:pointer}
.btn:hover{border-color:#8B9AAE}
.btn.pri{flex:1;background:#10B981;border-color:#10B981;color:#fff;font-weight:600}
.btn.pri:hover{background:#059669}
.btn:disabled{opacity:.6;cursor:default}

@media(max-width:1180px){
  .work{grid-template-columns:minmax(0,1fr) 330px}
}
@media(max-width:960px){
  .inq-dlg{height:94vh}
  .ask{grid-template-columns:repeat(2,1fr)}
  .work{display:block;overflow:auto}
  .card-w{max-height:440px;margin-bottom:12px}
  .drop{flex:0 0 auto;max-height:min(300px,50vh)}
  .cart-list{max-height:280px}
  /* 窄屏先保证名称与价格看得全，科室/分类/说明让位；表格仍可横向滚动 */
  .col-cat,.col-desc,th.w-cat,th.w-desc{display:none}
}
</style>
