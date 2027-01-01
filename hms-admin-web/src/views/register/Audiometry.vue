<template>
  <div class="aud" ref="rootEl">
    <!-- 顶部：体检号 + 待检列表 -->
    <div class="aud-bar">
      <span class="bar-tt">电测听</span>
      <el-input v-model="peNo" class="no-inp" placeholder="刷入或输入体检号" clearable
        @keyup.enter="query" @input="onNoInput" />
      <el-button type="primary" :loading="loading" @click="query">查询</el-button>
      <el-button plain @click="openList">待检列表</el-button>
      <span class="bar-tip" :class="{ bad: !!warnText }">{{ warnText || tips }}</span>
      <span class="bar-sp" />
      <span v-if="person" class="bar-who">
        <b>{{ person.name }}</b>
        <i>{{ person.sex }} · {{ person.age }}岁</i>
        <em v-if="hasItem">{{ itemName }}</em>
        <em v-else class="no">未含电测听项目</em>
      </span>
    </div>

    <!-- 人员描述栏（对齐老系统 el-descriptions 5 列） -->
    <div class="aud-desc">
      <div class="d-item"><label>体检号</label><span>{{ person?.peNo || '—' }}</span></div>
      <div class="d-item"><label>体检类别</label><span>{{ person?.physicalType || '—' }}</span></div>
      <div class="d-item"><label>姓名</label><span>{{ person?.name || '—' }}</span></div>
      <div class="d-item"><label>性别</label><span>{{ person?.sex || '—' }}</span></div>
      <div class="d-item"><label>年龄</label><span>{{ person?.age ? person.age + '岁' : '—' }}</span></div>
      <div class="d-item"><label>工种</label><span>{{ person?.job || '—' }}</span></div>
      <div class="d-item"><label>接害工龄</label>
        <el-input v-model="meta.noiseYears" class="mini" placeholder="年" :disabled="!canEdit" @input="markDirty" />
        <span class="u">年</span>
      </div>
      <div class="d-item"><label>部门</label><span>{{ person?.deptName || '—' }}</span></div>
      <div class="d-item"><label>联系电话</label><span>{{ person?.phone || '—' }}</span></div>
      <div class="d-item"><label>工作单位</label><span class="ell">{{ person?.unit || '—' }}</span></div>
      <div class="d-item"><label>危害因素</label><span class="ell">{{ person?.hazardFactor || '—' }}</span></div>
      <div class="d-item"><label>结论口径</label>
        <el-select v-model="meta.examType" class="mini sel" :disabled="!canEdit" size="small" @change="markDirty">
          <el-option v-for="o in EXAM_TYPES" :key="o" :label="o" :value="o" />
        </el-select>
      </div>
    </div>

    <!-- 主体：左 14 / 右 10 -->
    <div class="aud-main">
      <div class="pane-left">
        <div class="tabs">
          <button v-for="t in TABS" :key="t.key" class="tab" :class="{ on: activeTab === t.key }"
            @click="activeTab = t.key">{{ t.title }}</button>
        </div>

        <div class="divider">{{ activeTab === 'air' ? '气导数据信息' : '骨导数据信息' }}</div>

        <!-- 频率录入表 -->
        <table class="grid">
          <thead>
            <tr>
              <th class="gh"></th>
              <th v-for="f in FREQS" :key="f">{{ f }}HZ</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="gh">右耳检测值</td>
              <td v-for="f in FREQS" :key="f">
                <el-input v-model="cellModel[activeTab + 'R'][f]" class="cell hms-no-clr" size="small" :disabled="!canEdit"
                  @input="markDirty" @keydown="onKey($event, 'R', f)" />
              </td>
            </tr>
            <tr>
              <td class="gh">左耳检测值</td>
              <td v-for="f in FREQS" :key="f">
                <el-input v-model="cellModel[activeTab + 'L'][f]" class="cell hms-no-clr" size="small" :disabled="!canEdit"
                  @input="markDirty" @keydown="onKey($event, 'L', f)" />
              </td>
            </tr>
          </tbody>
        </table>

        <!-- 计算值 -->
        <div class="divider">{{ activeTab === 'air' ? '气导计算值' : '骨导计算值' }}</div>
        <div class="vals">
          <div v-for="g in VAL_GROUPS" :key="g.title" class="vg">
            <div class="vg-tt">{{ g.title }}</div>
            <div v-for="it in g.items" :key="it.key" class="vr">
              <label :title="it.full">{{ it.label }}</label>
              <el-input :model-value="valOf(g.scope, it.key)" class="cell ro" size="small" disabled />
            </div>
          </div>
        </div>

        <div class="extra">
          <div class="er">
            <label>中度以上传导性耳聋</label>
            <el-select v-model="meta.conductive" size="small" class="mini sel" :disabled="!canEdit">
              <el-option label="无" value="否" />
              <el-option label="有" value="是" />
            </el-select>
          </div>
          <div class="er grow">
            <label>{{ activeTab === 'air' ? '气导分析结果' : '骨导分析结果' }}</label>
            <el-input v-if="activeTab === 'air'" v-model="airText" type="textarea" :rows="3" :disabled="!canEdit"
              placeholder="点「计算（气导）」自动生成，可手工修改" />
            <el-input v-else v-model="boneText" type="textarea" :rows="3" :disabled="!canEdit"
              placeholder="点「计算（骨导）」自动生成，可手工修改" />
          </div>
        </div>
      </div>

      <div class="pane-right">
        <div class="divider">图像数据</div>
        <div class="chart-box">
          <div class="chart-tt">右耳听力图（气导实线 / 骨导虚线）</div>
          <svg :viewBox="'0 0 ' + CW + ' ' + CH" class="chart">
            <g>
              <line v-for="db in GRID_DB" :key="'g' + db" :x1="PAD.l" :x2="CW - PAD.r" :y1="chartY(db)"
                :y2="chartY(db)" class="gl" />
              <text v-for="db in GRID_DB" :key="'t' + db" :x="6" :y="chartY(db) + 3.5" class="gt">{{ db }}</text>
            </g>
            <g>
              <text v-for="(f, i) in FREQS" :key="'x' + f" :x="chartX(i)" :y="CH - 10" class="gt"
                text-anchor="middle">{{ LBL[f] }}</text>
            </g>
            <polyline :points="pathOf(activeTab + 'R', activeTab)" class="ln air" />
            <polyline :points="pathOf(activeTab + 'R', 'bone')" class="ln bone" />
            <circle v-for="(p, i) in pointsOf(activeTab + 'R', activeTab)" :key="'pa' + i" :cx="p[0]" :cy="p[1]"
              r="3.2" class="dot air" />
            <circle v-for="(p, i) in pointsOf(activeTab + 'R', 'bone')" :key="'pb' + i" :cx="p[0]" :cy="p[1]"
              r="3.2" class="dot bone" />
          </svg>
        </div>
        <div class="chart-box">
          <div class="chart-tt">左耳听力图（气导实线 / 骨导虚线）</div>
          <svg :viewBox="'0 0 ' + CW + ' ' + CH" class="chart">
            <g>
              <line v-for="db in GRID_DB" :key="'g' + db" :x1="PAD.l" :x2="CW - PAD.r" :y1="chartY(db)"
                :y2="chartY(db)" class="gl" />
              <text v-for="db in GRID_DB" :key="'t' + db" :x="6" :y="chartY(db) + 3.5" class="gt">{{ db }}</text>
            </g>
            <g>
              <text v-for="(f, i) in FREQS" :key="'x' + f" :x="chartX(i)" :y="CH - 10" class="gt"
                text-anchor="middle">{{ LBL[f] }}</text>
            </g>
            <polyline :points="pathOf(activeTab + 'L', activeTab)" class="ln air" />
            <polyline :points="pathOf(activeTab + 'L', 'bone')" class="ln bone" />
            <circle v-for="(p, i) in pointsOf(activeTab + 'L', activeTab)" :key="'pa' + i" :cx="p[0]" :cy="p[1]"
              r="3.2" class="dot air" />
            <circle v-for="(p, i) in pointsOf(activeTab + 'L', 'bone')" :key="'pb' + i" :cx="p[0]" :cy="p[1]"
              r="3.2" class="dot bone" />
          </svg>
        </div>
        <div class="level-box">
          <div class="lv">
            <label>听力分级</label>
            <span class="chip" :class="levelKey">{{ res.level || '未计算' }}</span>
          </div>
          <div class="lv">
            <label>异常</label>
            <span class="chip" :class="res.abnormal === '是' ? 'm2' : 'ok'">{{ res.abnormal === '是' ? '是' : '否' }}</span>
          </div>
          <div class="lv line">
            <label>医师结论</label>
            <el-input v-model="opinion" type="textarea" :rows="3" :disabled="!canEdit"
              placeholder="保存前可修改，保存后写入科室结果" />
          </div>
          <div class="lv kv">
            <label>年龄修正</label>
            <span>{{ corrText }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部（照抄老系统按钮顺序） -->
    <div class="aud-foot">
      <el-button type="danger" plain :disabled="!person" @click="clearCalc">清除计算结果</el-button>
      <span class="foot-sp" />
      <el-button v-if="activeTab === 'air'" type="success" :loading="calculating" :disabled="!canEdit"
        @click="calcNow('air')">计算（气导）</el-button>
      <el-button v-else type="success" :loading="calculating" :disabled="!canEdit"
        @click="calcNow('bone')">计算（骨导）</el-button>
      <el-button type="primary" :loading="saving" :disabled="!canEdit" @click="save">保 存</el-button>
      <el-button @click="cancel">取 消</el-button>
    </div>

    <!-- 待检列表（自绘面板，避免 el-drawer 遮罩问题） -->
    <div v-if="listOpen" class="sheet-mask" @click.self="listOpen = false">
      <div class="sheet">
        <div class="sheet-hd">
          <b>电测听待检 / 已录</b>
          <el-input v-model="listKw" class="mini" placeholder="体检号或姓名" clearable style="width: 200px"
            @keyup.enter="loadList" />
          <el-button size="small" @click="loadList">筛选</el-button>
          <span class="bar-sp" />
          <el-button size="small" text @click="listOpen = false">关闭</el-button>
        </div>
        <div class="sheet-bd">
          <table class="list">
            <thead>
              <tr>
                <th>体检号</th><th>姓名</th><th>性别</th><th>年龄</th><th>项目</th><th>状态</th><th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in listRows" :key="r.peNo + r.itemId">
                <td class="mono">{{ r.peNo }}</td>
                <td>{{ r.name }}</td>
                <td>{{ r.sexName }}</td>
                <td>{{ r.age }}</td>
                <td>{{ r.itemName }}</td>
                <td>
                  <span class="chip" :class="r.saved ? levelCls(r.level) : 'none'">
                    {{ r.saved ? '已录·' + (r.level || '—') : '未录入' }}
                  </span>
                </td>
                <td><el-button link type="primary" size="small" @click="pickRow(r)">打开</el-button></td>
              </tr>
              <tr v-if="!listRows.length">
                <td colspan="7" class="empty">没有匹配的记录</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { audiometryApi } from '@/utils/audiometry'

const FREQS = [125, 250, 500, 1000, 2000, 3000, 4000, 6000, 8000]
const LBL = { 125: '125', 250: '250', 500: '500', 1000: '1K', 2000: '2K', 3000: '3K', 4000: '4K', 6000: '6K', 8000: '8K' }
const TABS = [
  { key: 'air', title: '听力测试（气导）' },
  { key: 'bone', title: '听力测试（骨导）' }
]
const EXAM_TYPES = ['普通', '岗前', '在岗', '离岗']
const GRID_DB = [0, 25, 50, 75, 100, 120]

/* 计算值分组（对齐老系统 12 项） */
const VAL_GROUPS = [
  {
    title: '左耳', scope: 'l', items: [
      { key: 'avg', label: '左耳平均值', full: '左耳平均值（250/500/1K/2K）' },
      { key: 'speechAvg', label: '左耳语频平均(修正)', full: '左耳语频平均听阈修正值' },
      { key: 'speechMax', label: '左耳语频最高(修正)', full: '左耳语频最高听阈修正值' },
      { key: 'hfMax', label: '左耳高频最高(修正)', full: '左耳高频最高听阈修正值' },
      { key: 'weight', label: '左耳加权(修正)', full: '左耳加权听阈修正值' },
      { key: 'weightRaw', label: '左耳加权(不修正)', full: '左耳加权值（不修正）' }
    ]
  },
  {
    title: '右耳', scope: 'r', items: [
      { key: 'avg', label: '右耳平均值', full: '右耳平均值（250/500/1K/2K）' },
      { key: 'speechAvg', label: '右耳语频平均(修正)', full: '右耳语频平均听阈修正值' },
      { key: 'speechMax', label: '右耳语频最高(修正)', full: '右耳语频最高听阈修正值' },
      { key: 'hfMax', label: '右耳高频最高(修正)', full: '右耳高频最高听阈修正值' },
      { key: 'weight', label: '右耳加权(修正)', full: '右耳加权听阈修正值' },
      { key: 'weightRaw', label: '右耳加权(不修正)', full: '右耳加权值（不修正）' }
    ]
  },
  {
    title: '双耳', scope: 'both', items: [
      { key: 'speechAvg', label: '双耳语频平均(修正)', full: '双耳语频平均听阈修正值' },
      { key: 'hfAvg', label: '双耳高频平均(修正)', full: '双耳高频平均听阈修正值' },
      { key: 'hfAvgRaw', label: '双耳高频(不修正)', full: '双耳高频平均听阈（不修正）' }
    ]
  }
]

const route = useRoute()
const rootEl = ref(null)
const peNo = ref('')
const loading = ref(false)
const saving = ref(false)
const calculating = ref(false)
const person = ref(null)
const personId = ref(null)
const orderId = ref(null)
const itemId = ref(0)
const itemName = ref('')
const hasItem = ref(false)
const activeTab = ref('air')
const tips = ref('刷入体检号后录入左右耳听阈，点「计算」出派生值与结论，再点「保存」写入科室结果')
const warnText = ref('')

const blankEar = () => {
  const o = {}
  FREQS.forEach((f) => (o[f] = null))
  return o
}
const raw = reactive({ airL: blankEar(), airR: blankEar(), boneL: blankEar(), boneR: blankEar() })
const meta = reactive({ age: '', sexFlag: '', sexName: '', examType: '普通', conductive: '否', noiseYears: '' })

const res = ref({ values: null, level: '', abnormal: '否', opinion: '' })
const airText = ref('')
const boneText = ref('')
const airEdited = ref(false)
const boneEdited = ref(false)
const opinion = ref('')
const dirty = ref(false)

const cellModel = computed(() => ({
  airL: raw.airL,
  airR: raw.airR,
  boneL: raw.boneL,
  boneR: raw.boneR
}))
const canEdit = computed(() => !!person.value && hasItem.value)
const corrText = computed(() => {
  const c = res.value.values?.corr
  if (!c) return '—'
  return [500, 1000, 2000, 3000, 4000, 6000].map((f) => (c[f] == null ? 0 : c[f])).join(' / ')
})
const levelKey = computed(() => levelCls(res.value.level))
function levelCls(lv) {
  const map = { 正常: 'ok', 轻度: 'm1', 中度: 'm2', 中重度: 'm3', 重度: 'm4', 极重度: 'm5' }
  return map[lv] || 'none'
}

/* ---------- 录入 ---------- */
function markDirty() {
  dirty.value = true
  warnText.value = ''
}
function onNoInput() {
  warnText.value = ''
}
function onKey(e, side, freq) {
  // 老系统录入跳格：回车/右方向键去下一个频率，左方向键回上一个
  if (!['Enter', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return
  e.preventDefault()
  const i = FREQS.indexOf(freq)
  const next = FREQS[e.key === 'ArrowLeft' ? i - 1 : i + 1]
  if (next == null) return
  const row = e.target.closest('td')?.parentElement
  const idx = Array.from(row?.children || []).findIndex((td) => td.contains(e.target))
  const nextCell = row?.children[idx + (e.key === 'ArrowLeft' ? -1 : 1)]
  const inp = nextCell?.querySelector('input')
  if (inp) {
    inp.focus()
    inp.select?.()
  }
}

/* ---------- 查询 ---------- */
function resetAll() {
  person.value = null
  personId.value = null
  orderId.value = null
  itemId.value = 0
  itemName.value = ''
  hasItem.value = false
  res.value = { values: null, level: '', abnormal: '否', opinion: '' }
  airText.value = ''
  boneText.value = ''
  airEdited.value = false
  boneEdited.value = false
  opinion.value = ''
  dirty.value = false
  Object.keys(raw).forEach((k) => (raw[k] = blankEar()))
  Object.assign(meta, { age: '', sexFlag: '', sexName: '', examType: '普通', conductive: '否', noiseYears: '' })
}

async function query() {
  const no = peNo.value.trim().toUpperCase()
  if (!no) {
    warnText.value = '请先录入体检号'
    return
  }
  loading.value = true
  warnText.value = ''
  try {
    const d = await audiometryApi.entry(no)
    resetAll()
    person.value = d.person || null
    personId.value = d.personId
    orderId.value = d.orderId
    hasItem.value = !!d.hasAudiometry
    const first = (d.matched || [])[0]
    itemId.value = first?.itemId || 0
    itemName.value = first?.name || ''
    Object.assign(meta, {
      age: d.person?.age ?? '',
      sexFlag: d.person?.sexFlag || '',
      sexName: d.person?.sex || '',
      examType: d.defaultExamType || '普通',
      conductive: '否',
      noiseYears: ''
    })
    if (!hasItem.value) {
      warnText.value = '该人员本次登记未含电测听项目'
      return
    }
    tips.value = d.saved ? '已带出上次录入结果，改完点「计算」再「保存」' : '录入左右耳听阈后点「计算（气导）」'
    if (d.saved) fillFrom(d.saved)
  } catch (e) {
    ElMessage.error(e.message || '查询失败')
    warnText.value = e.message || '查询失败'
  } finally {
    loading.value = false
  }
}

function fillFrom(rec) {
  if (!rec) return
  itemId.value = rec.itemId ?? itemId.value
  itemName.value = rec.itemName || itemName.value
  Object.assign(meta, {
    age: rec.age ?? meta.age,
    sexFlag: rec.sexFlag || meta.sexFlag,
    sexName: rec.sexName || meta.sexName,
    examType: rec.examType || meta.examType,
    conductive: rec.conductive || '否',
    noiseYears: rec.noiseYears == null ? '' : rec.noiseYears
  })
  ;['airL', 'airR', 'boneL', 'boneR'].forEach((k) => {
    const src = rec[k] || {}
    FREQS.forEach((f) => (raw[k][f] = src[f] == null || src[f] === '' ? null : Number(src[f])))
  })
  res.value = {
    values: rec.values || null,
    level: rec.level || '',
    abnormal: rec.abnormal || '否',
    opinion: rec.opinion || ''
  }
  airText.value = rec.airResult || ''
  boneText.value = rec.boneResult || ''
  airEdited.value = false
  boneEdited.value = false
  opinion.value = rec.opinion || ''
}

/* ---------- 计算 ---------- */
function payload() {
  return {
    peNo: peNo.value.trim().toUpperCase(),
    personId: personId.value,
    orderId: orderId.value,
    itemId: itemId.value,
    itemName: itemName.value,
    examDate: person.value?.examDate || '',
    age: meta.age,
    sexFlag: meta.sexFlag,
    sexName: meta.sexName,
    examType: meta.examType,
    conductive: meta.conductive,
    noiseYears: meta.noiseYears === '' ? null : meta.noiseYears,
    airL: raw.airL,
    airR: raw.airR,
    boneL: raw.boneL,
    boneR: raw.boneR,
    airResult: airEdited.value ? airText.value : '',
    boneResult: boneEdited.value ? boneText.value : '',
    opinion: opinion.value
  }
}

function hasAnyRaw(kind) {
  const keys = kind === 'air' ? ['airL', 'airR'] : ['boneL', 'boneR']
  return keys.some((k) => FREQS.some((f) => raw[k][f] != null && String(raw[k][f]).trim() !== ''))
}

async function calcNow(kind) {
  if (!person.value) {
    warnText.value = '请先刷入体检号'
    return
  }
  if (!hasItem.value) {
    warnText.value = '该人员未预约电测听项目'
    return
  }
  if (!hasAnyRaw(kind)) {
    warnText.value = kind === 'air' ? '请先录入气导听阈' : '请先录入骨导听阈'
    return
  }
  calculating.value = true
  try {
    const d = await audiometryApi.calc(payload())
    if (d) {
      res.value = {
        values: d.values || null,
        level: d.level || '',
        abnormal: d.abnormal || '否',
        opinion: d.opinion || ''
      }
      if (!airEdited.value) airText.value = d.airResult || ''
      if (!boneEdited.value) boneText.value = d.boneResult || ''
      if (!opinion.value) opinion.value = d.opinion || ''
      warnText.value = ''
      tips.value = '已计算（' + (kind === 'air' ? '气导' : '骨导') + '），可切 tab 继续录另一组，或直接保存'
      dirty.value = false
    }
  } catch (e) {
    ElMessage.error(e.message || '计算失败')
    warnText.value = e.message || '计算失败'
  } finally {
    calculating.value = false
  }
}

function clearCalc() {
  Object.keys(raw).forEach((k) => (raw[k] = blankEar()))
  res.value = { values: null, level: '', abnormal: '否', opinion: '' }
  airText.value = ''
  boneText.value = ''
  airEdited.value = false
  boneEdited.value = false
  opinion.value = ''
  warnText.value = ''
  dirty.value = true
  tips.value = '已清除计算结果与录入值，可重新录入'
}

/* ---------- 保存 ---------- */
async function save() {
  if (!hasItem.value) {
    warnText.value = '该人员未预约电测听项目，不能保存'
    return
  }
  if (!res.value.values) {
    warnText.value = '请先点「计算」生成结果再保存'
    return
  }
  saving.value = true
  try {
    const d = await audiometryApi.save(payload())
    if (d) fillFrom(d)
    dirty.value = false
    warnText.value = ''
    tips.value = '已保存到电测听记录，并写入科室结果 ' + new Date().toLocaleTimeString()
    ElMessage.success('已保存，结论已写入科室结果')
  } catch (e) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

function cancel() {
  resetAll()
  peNo.value = ''
  tips.value = '已取消当前录入'
}

/* ---------- 取值 ---------- */
function valOf(scope, key) {
  const v = res.value.values?.[activeTab.value]
  if (!v) return '—'
  let n = null
  if (scope === 'both') n = v.both?.[key]
  else n = v[scope]?.[key]
  return n == null ? '—' : n
}

/* ---------- 待检列表 ---------- */
const listOpen = ref(false)
const listKw = ref('')
const listRows = ref([])

async function openList() {
  listOpen.value = true
  await loadList()
}
async function loadList() {
  try {
    const d = await audiometryApi.list({ keyword: listKw.value.trim(), size: 200 })
    listRows.value = d?.records || []
  } catch (e) {
    listRows.value = []
  }
}
function pickRow(row) {
  if (!row) return
  peNo.value = row.peNo
  listOpen.value = false
  nextTick(query)
}

/* ---------- 听力图 ---------- */
const CW = 340
const CH = 190
const PAD = { l: 34, r: 12, t: 14, b: 26 }
const chartX = (i) => PAD.l + (i * (CW - PAD.l - PAD.r)) / (FREQS.length - 1)
const chartY = (db) => PAD.t + (Math.min(Math.max(db, 0), 120) / 120) * (CH - PAD.t - PAD.b)

function pointsOf(earKey, kind) {
  const pts = []
  FREQS.forEach((f, i) => {
    const v = raw[earKey]?.[f]
    if (v == null || String(v).trim() === '') return
    pts.push([chartX(i), chartY(Number(v))])
  })
  return pts
}
function pathOf(earKey, kind) {
  return pointsOf(earKey, kind)
    .map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1))
    .join(' ')
}

onMounted(() => {
  const q = String(route.query.no || '').trim()
  if (q) {
    peNo.value = q.toUpperCase()
    query()
  }
})
</script>

<style scoped>
.aud {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 12px 10px;
  background: #eef1f5;
  font-size: 12.5px;
  color: #1f2d2b;
  box-sizing: border-box;
  overflow: hidden;
}

/* 顶部条 */
.aud-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0 0;
  flex: 0 0 auto;
}
.bar-tt {
  font-weight: 700;
  font-size: 14px;
  color: #0f766e;
}
.no-inp {
  width: 190px;
}
.bar-tip {
  font-size: 12px;
  color: #6b7c7a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 46%;
}
.bar-tip.bad {
  color: #b23a30;
  font-weight: 600;
}
.bar-sp {
  flex: 1;
}
.bar-who {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.bar-who b {
  font-size: 13px;
  color: #143a35;
}
.bar-who i {
  font-style: normal;
  color: #6b7c7a;
}
.bar-who em {
  font-style: normal;
  color: #0f766e;
  background: #e8f5f3;
  border-radius: 4px;
  padding: 1px 6px;
}
.bar-who em.no {
  color: #b23a30;
  background: #fdeceb;
}

/* 描述栏 */
.aud-desc {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px 10px;
  background: #fff;
  border: 1px solid #dfe5ec;
  border-radius: 10px;
  padding: 8px 10px;
}
.d-item {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.d-item label {
  flex: 0 0 auto;
  color: #7b8a88;
  font-size: 12px;
}
.d-item span {
  min-width: 0;
  color: #1f2d2b;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.d-item span.ell {
  max-width: 100%;
}
.d-item .u {
  color: #7b8a88;
  font-weight: 400;
  font-size: 11.5px;
}
.mini {
  width: 78px;
}
.mini.sel {
  width: 84px;
}

/* 主体 */
.aud-main {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 14fr 10fr;
  gap: 10px;
}
.pane-left,
.pane-right {
  min-height: 0;
  background: #fff;
  border: 1px solid #dfe5ec;
  border-radius: 10px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
}

.tabs {
  display: flex;
  gap: 6px;
  flex: 0 0 auto;
}
.tab {
  border: 1px solid #d8e0e6;
  background: #f6f8fa;
  color: #4a5a58;
  border-radius: 8px 8px 0 0;
  padding: 5px 14px;
  font-size: 12.5px;
  cursor: pointer;
}
.tab.on {
  background: #0f766e;
  border-color: #0f766e;
  color: #fff;
  font-weight: 700;
}

.divider {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 700;
  color: #0f766e;
  border-left: 3px solid #0f766e;
  padding-left: 6px;
  margin-top: 2px;
}

/* 频率录入 */
.grid {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  flex: 0 0 auto;
}
.grid th,
.grid td {
  border: 1px solid #e7ecf2;
  text-align: center;
  padding: 2px;
  font-size: 11.5px;
  color: #5b6a68;
}
.grid th {
  background: #f4f7f9;
  font-weight: 600;
}
.grid th.gh,
.grid td.gh {
  width: 76px;
  background: #f9fbfc;
  color: #3c4b49;
  font-weight: 600;
  text-align: right;
  padding-right: 5px;
  white-space: nowrap;
}
.cell :deep(.el-input__wrapper) {
  padding: 0 2px;
}
.cell :deep(.el-input__inner) {
  height: 24px;
  line-height: 24px;
  text-align: center;
  font-size: 11.5px;
}
.cell.ro :deep(.el-input__inner) {
  background: #f6f8fa;
  color: #143a35;
  font-weight: 600;
}

/* 计算值 */
.vals {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  flex: 0 0 auto;
}
.vg {
  border: 1px solid #eef2f6;
  border-radius: 8px;
  padding: 5px 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  background: #fcfdfe;
}
.vg-tt {
  font-size: 11.5px;
  font-weight: 700;
  color: #0f766e;
}
.vr {
  display: flex;
  align-items: center;
  gap: 4px;
}
.vr label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 11px;
  line-height: 1.3;
  color: #5b6a68;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.vr .cell {
  flex: 0 0 52px;
  width: 52px;
}

.extra {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  flex: 0 0 auto;
}
.er {
  display: flex;
  align-items: center;
  gap: 6px;
}
.er.grow {
  flex: 1;
  align-items: flex-start;
}
.er label {
  flex: 0 0 auto;
  color: #5b6a68;
  font-size: 12px;
  white-space: nowrap;
}
.er.grow label {
  padding-top: 5px;
}

/* 图像 */
.chart-box {
  flex: 0 0 auto;
  border: 1px solid #eef2f6;
  border-radius: 8px;
  padding: 4px 6px;
}
.chart-tt {
  font-size: 11.5px;
  font-weight: 600;
  color: #4a5a58;
}
.chart {
  width: 100%;
  height: auto;
  display: block;
}
.gl {
  stroke: #e7ecf2;
  stroke-width: 1;
}
.gt {
  font-size: 9px;
  fill: #94a5a2;
}
.ln {
  fill: none;
  stroke-width: 1.6;
}
.ln.air,
.dot.air {
  stroke: #1a4fa0;
  fill: #fff;
}
.ln.bone {
  stroke: #b23a30;
  stroke-dasharray: 4 3;
}
.dot.bone {
  stroke: #b23a30;
  fill: #fff;
}

.level-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 0 0 auto;
}
.lv {
  display: flex;
  align-items: center;
  gap: 8px;
}
.lv.line {
  align-items: flex-start;
}
.lv label {
  flex: 0 0 62px;
  color: #7b8a88;
  font-size: 12px;
  padding-top: 4px;
}
.lv.kv span {
  color: #143a35;
  font-weight: 600;
}

.chip {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
}
.chip.ok {
  background: #e8f5f3;
  color: #0f766e;
}
.chip.m1 {
  background: #fff4e5;
  color: #b7791f;
}
.chip.m2 {
  background: #fdeceb;
  color: #b23a30;
}
.chip.m3 {
  background: #fbe7e4;
  color: #9a2f26;
}
.chip.m4 {
  background: #f9dad6;
  color: #84241c;
}
.chip.m5 {
  background: #f2c5bf;
  color: #6d1a13;
}
.chip.none {
  background: #f1f4f7;
  color: #7b8a88;
}

/* 底部 */
.aud-foot {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0 0;
}
.foot-sp {
  flex: 1;
}

/* 待检面板 */
.sheet-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 35, 32, 0.32);
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sheet {
  width: min(960px, 92vw);
  max-height: 82vh;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 18px 48px rgba(16, 46, 40, 0.22);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.sheet-hd {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid #eef2f6;
}
.sheet-hd b {
  font-size: 13.5px;
  color: #143a35;
}
.sheet-bd {
  overflow: auto;
  padding: 0 12px 12px;
}
.list {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.list th,
.list td {
  border-bottom: 1px solid #eef2f6;
  padding: 6px 8px;
  text-align: left;
  white-space: nowrap;
}
.list th {
  position: sticky;
  top: 0;
  background: #f7fafb;
  color: #4a5a58;
  font-weight: 600;
}
.list td.mono {
  font-family: ui-monospace, Menlo, Consolas, monospace;
  color: #143a35;
}
.list td.empty {
  text-align: center;
  color: #9aa8a5;
  padding: 24px;
}
</style>
