<template>
  <div class="dept-exam">
    <!-- ===== 工作区 ===== -->
    <main class="workspace">
      <div class="ws-card">
        <div class="ws-body">
          <div class="main-row">
            <!-- 左栏 -->
            <aside class="left-col">
              <div class="offline-bar" v-if="queue.length">
                <span class="dot"></span>
                <span class="txt">
                  本地待同步 <b>{{ queuePending }}</b> 条<template v-if="queueFailed"> · 失败 <b class="bad">{{ queueFailed }}</b></template>
                </span>
                <button class="btn xs" :disabled="queueSyncing" @click="syncQueue(false)">{{ queueSyncing ? '同步中…' : '立即同步' }}</button>
                <button class="btn xs ghost" v-if="queueFailed" @click="syncFailed">重试失败</button>
              </div>
              <div class="person-card">
                <div class="person-top">
                  <input v-model="visitInput" placeholder="输入体检号回车接诊" @keydown.enter="scanByInput">
                  <button class="btn primary xs" @click="scanByInput">查询</button>
                </div>
                <div class="person-name">
                  <b>{{ person.name || '—' }}</b>
                  <span class="tag" :class="person.pstatus === '总检完成' ? 'ok' : 'wait'">{{ person.pstatus || '未检' }}</span>
                </div>
                <div class="person-meta">{{ person.sex }} · {{ person.age }} · {{ person.marry }} · {{ person.ptype }}</div>
                <div class="field-grid">
                  <div class="field" v-for="f in personFields" :key="f.k" :title="f.v">
                    <label>{{ f.k }}</label><div>{{ f.v || '—' }}</div>
                  </div>
                </div>
                <div class="progress-row">
                  <div class="ring" :style="{ background: `conic-gradient(var(--primary) ${progress}%,var(--bd) 0)` }">
                    <i>{{ progress }}%</i>
                  </div>
                  <div class="progress-info">
                    已录 <b>{{ doneItems }}/{{ allItems }}</b> 项 · 已检组合
                    <b>{{ deptCombos.filter(c => c.status === '已检').length }}/{{ deptCombos.length }}</b>
                  </div>
                </div>
              </div>

              <div class="sec-head">
                <b>本科室组合项目</b>
                <span class="cnt">{{ deptCombos.length }}</span>
                <select class="dept-sel sec-dept" v-model="workDept" title="切换本科室" @change="onDeptChange">
                  <option v-for="d in deptChoices" :key="d" :value="d">{{ d }}</option>
                </select>
                <select class="dept-sel sec-dept" v-model.number="round" title="复查轮次（体检号不变）" @change="onRoundChange">
                  <option v-for="r in roundOptions" :key="r.roundNo" :value="r.roundNo">{{ r.label }}</option>
                </select>
                <button class="btn xs" @click="createReexam">复查登记</button>
                <div class="chips">
                  <span class="chip" v-for="f in ['all','未检','已检','弃检']" :key="f"
                    :class="{ on: comboFilter === f }" @click="comboFilter = f">{{ f === 'all' ? '全部' : f }}</span>
                </div>
              </div>
              <div>
                <div class="combo-card" v-for="c in filteredCombos" :key="c.id"
                  :class="{ active: curId === c.id }" @click="selectCombo(c.id)">
                  <div class="cc-line"><b>{{ c.name }}</b><span class="tag" :class="tagClass(c.status)">{{ c.status }}</span></div>
                  <div class="cc-code">{{ c.id }} · 已录 {{ comboDone(c) }}/{{ c.items.length }} · 共 {{ c.items.length }} 项{{ c.reason ? ' · ' + c.reason : '' }}{{ c.pendingSync ? ' · 待同步' : '' }}</div>
                  <div class="cc-bar" :style="{ width: (c.items.length ? comboDone(c) / c.items.length * 100 : 0) + '%' }"></div>
                </div>
                <div class="muted" v-if="!filteredCombos.length" style="font-size:11px;padding:8px">{{ deptCombos.length ? '无符合状态的组合项目' : '本科室暂无组合项目' }}</div>
              </div>

              <div class="other-bar" @click="otherOpen = !otherOpen">
                <span>其他科室项目（只读）<b>{{ otherRows.length }}</b></span>
                <span class="arw">{{ otherOpen ? '▾' : '▸' }}</span>
              </div>
              <div class="other-list" v-if="otherOpen">
                <div class="other-item" v-for="(o, i) in otherRows" :key="i">
                  <span class="nm">{{ o.name }}</span><span class="vl">{{ o.val }}</span><span class="dp">{{ o.dept }}</span>
                </div>
                <div class="muted" v-if="!otherRows.length" style="font-size:11px;padding:8px">无其他科室项目</div>
              </div>
            </aside>

            <!-- 右栏 -->
            <section class="right-col">
              <div class="item-head" v-if="curCombo">
                <b>{{ curCombo.name }}</b>
                <span class="tag" :class="tagClass(curCombo.status)">{{ curCombo.status }}</span>
                <span class="code">{{ curCombo.id }}</span>
                <span class="entry-line">
                  科室 {{ curCombo.dept || '一般检查' }} · {{ curCombo.doctor || '—' }} · {{ curCombo.time || '—' }}
                </span>
                <span class="meta">
                  <span>已录 {{ comboDone(curCombo) }}/{{ curCombo.items.length }} 项</span>
                  <span class="lock" v-if="curCombo.status === '已检'">已锁定，点「修改」解锁</span>
                </span>
              </div>
              <div class="muted" v-else style="padding:18px;font-size:12px">本科室暂无组合项目 · 可在顶部切换科室或重新刷号</div>
              <div class="tbl-wrap">
                <table class="item">
                  <thead>
                    <tr>
                      <th class="col-idx" style="width:36px">#</th>
                      <th style="min-width:140px">项目名称</th>
                      <th style="min-width:230px">本次结果</th>
                      <th>单位</th><th>参考值</th>
                      <th>提示</th>
                      <th v-if="isReexam">原结果（初检）</th>
                      <th v-if="isReexam">变化</th>
                      <template v-if="!isReexam"><th>上次</th><th>上上次</th></template>
                      <th style="width:52px">模板</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(it, idx) in visibleItems" :key="it.name"
                      :class="{ sel: selected.includes(it.name), locked: curCombo && curCombo.status === '已检' }">
                      <td class="muted col-idx">{{ String(idx + 1).padStart(2, '0') }}</td>
                      <td>{{ it.name }}</td>
                      <td>
                        <input class="res-input" v-model="it.result" :readonly="curCombo && curCombo.status === '已检'"
                          placeholder="—" @focus="onResultFocus($event, it)" @input="onResultInput(it)"
                          @keydown="onResultKey($event, it)">
                      </td>
                      <td class="muted">{{ it.unit || '—' }}</td>
                      <td class="muted">{{ it.ref || '—' }}</td>
                      <td><span class="hint-tag" :class="it.hintType || 'bad'" v-if="it.hint">{{ it.hint }}</span><span class="muted" v-else>—</span></td>
                      <td class="muted" v-if="!isReexam">{{ it.last || '—' }}</td>
                      <td class="muted" v-if="isReexam">{{ it.origin || '—' }}</td>
                      <td v-if="isReexam">
                        <span class="hint-tag" :class="/转阴|好转/.test(it.changeFlag) ? 'ok' : (/加重|新增/.test(it.changeFlag) ? 'bad' : 'warn')" v-if="it.changeFlag">{{ it.changeFlag }}</span>
                        <span class="muted" v-else>—</span>
                      </td>
                      <template v-if="!isReexam"><td class="muted">{{ it.last2 || '—' }}</td></template>
                      <td><button type="button" class="mini ic" title="取结果模板" @click="showTplFor($event, it)">⎘</button></td>
                    </tr>
                    <tr class="empty-row" v-if="!visibleItems.length"><td colspan="9">无符合筛选条件的项目</td></tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <!-- 底部建议区 -->
          <div class="tips-row" :class="{ collapsed: tipsCollapsed }">
            <div class="tip-box">
              <div class="tip-h"><b>医生建议</b><div class="sp">
                <button class="btn xs light" @click="toast('协助诊断：接口待接入', 'bad')">协助诊断</button>
                <button class="btn xs light" @click="addDiagnosis">＋添加诊断</button></div></div>
              <div class="tip-b">
                <table class="dx">
                  <thead><tr><th>诊断编码</th><th>诊断结果</th><th></th></tr></thead>
                  <tbody>
                  <tr v-for="(d, i) in dxList" :key="i">
                    <td class="code">{{ d.code }}</td><td>{{ d.name }}</td>
                    <td class="x" @click="delDx(i)">✕</td>
                  </tr>
                  <tr v-if="!dxList.length"><td colspan="3" class="muted">暂无诊断建议</td></tr>
                </tbody></table>
              </div>
              <div class="tip-foot"><span>写入报告章节：总检建议</span></div>
            </div>
            <div class="tip-box">
              <div class="tip-h"><b>诊断建议</b><div class="sp"><button class="btn xs light" @click="refTemplate">引用模板</button></div></div>
              <div class="tip-b"><textarea class="tip-ta" v-model="adviceText" @input="adviceManual = true"></textarea></div>
              <div class="tip-foot"><span>写入报告章节：总检建议</span></div>
            </div>
            <div class="tip-box">
              <div class="tip-h"><b>科室小结</b><div class="sp"><button class="btn xs light" @click="genSummary">按结果生成</button></div></div>
              <div class="tip-b"><textarea class="tip-ta" v-model="summaryText"></textarea></div>
              <div class="tip-foot"><span>归属科室：{{ curCombo?.dept || '一般检查' }}</span><span class="r">{{ summaryText.length }} 字</span></div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- ===== 右侧快捷操作 ===== -->
    <div class="quick">
      <div class="quick-item" v-for="k in quickOrder" :key="k" :class="{ 'q-submit': k === 'submit' }"
        draggable="true" @click="quickAct(k)" @dragstart="dragStart($event, k)" @dragend="dragEnd"
        @dragover.prevent="dragOver($event, k)" @drop.prevent="dropOn(k)">
        <span class="ic">{{ QMAP[k][0] }}</span><span class="tx">{{ QMAP[k][1] }}</span>
      </div>
    </div>

    <!-- ===== 模板联想弹层 ===== -->
    <div class="tpl-pop" v-if="tplPop.show" :style="tplPop.style">
      <div v-for="(t, i) in tplPop.list" :key="i" :class="{ hi: tplPop.hi === i }" @click="pickTpl(t)">{{ t }}</div>
      <div class="muted" v-if="!tplPop.list.length" style="cursor:default">{{ tplPop.hasTpl ? '无匹配模板' : '该项目暂未维护结果模板' }}，Enter 保留手输</div>
    </div>

    <!-- ===== 列头筛选浮层 ===== -->
    <div class="filter-pop" v-if="fltPop.show" :style="fltPop.style">
      <template v-if="fltPop.kind === 'hint'">
        <div style="margin-bottom:5px"><b>提示筛选</b></div>
        <select v-model="fltPop.val">
          <option value="">全部</option><option value="C 偏低">C 偏低</option><option value="偏高">偏高</option><option value="正常">正常（无提示）</option>
        </select>
        <div class="row"><button class="btn xs primary" @click="applyHintFlt">筛选</button><button class="btn xs" @click="fltPop.show = false">取消</button></div>
      </template>
      <template v-else>
        <div style="margin-bottom:5px"><b>项目名称检索</b></div>
        <input v-model="fltPop.val" placeholder="输入关键字" @keydown.enter="applyNameFlt">
        <div class="row"><button class="btn xs primary" @click="applyNameFlt">筛选</button><button class="btn xs" @click="fltPop.show = false">取消</button></div>
      </template>
    </div>

    <!-- ===== 遮罩 + 抽屉 ===== -->
    <div class="overlay" :class="{ show: anyDrawer }" @click="closeDrawers"></div>
    <aside class="drawer" :class="{ show: drawer === 'scan' }">
      <div class="drawer-h"><b>刷号接诊</b><button class="x" @click="closeDrawers">✕</button></div>
      <div class="drawer-b">
        <div class="scan-top">
          <input v-model="scanNo" placeholder="输入体检号回车接诊" @keydown.enter="scanByDrawer">
          <button class="btn primary" @click="scanByDrawer">接诊</button>
        </div>
        <div class="person-row" v-for="p in scanCandidates" :key="p.no" @click="scanIn(p.no)">
          <span class="no">{{ p.no }}</span>
          <span class="info"><b>{{ p.name }}</b> · {{ p.sex }}<div>{{ p.ptype }} · {{ p.org }}</div></span>
          <span class="rt">{{ p.examCnt }}<br><span class="tag" :class="p.pstatus === '未检' ? 'wait' : 'ok'">{{ p.pstatus }}</span></span>
        </div>
        <div class="muted" v-if="!scanCandidates.length" style="padding:12px">暂无可接诊人员</div>
      </div>
    </aside>

    <aside class="drawer" :class="{ show: drawer === 'persons' }">
      <div class="drawer-h"><b>体检人员</b><button class="x" @click="closeDrawers">✕</button></div>
      <div class="drawer-b">
        <div class="tabs">
          <div class="tab" v-for="t in ['已检','未检']" :key="t" :class="{ on: personTab === t }" @click="personTab = t">
            {{ t }}（{{ personTab == '已检' ? examinedList.length : unexaminedList.length }}）
          </div>
        </div>
        <select class="dept-sel" v-model="workDept" @change="onDeptChange">
          <option v-for="d in deptChoices" :key="d" :value="d">{{ d }}</option>
        </select>
        <div class="scan-top">
          <input v-model="personKw" placeholder="按姓名 / 体检号检索" @keydown.enter="renderPersonTable">
          <button class="btn" @click="renderPersonTable">检索</button>
        </div>
        <table class="plist">
          <thead><tr>
            <th>体检号</th><th>姓名·性别</th>
            <th>体检类别 <span class="flt" @click="openPersonFilter($event, 'ptype')">▾</span></th>
            <th>体检日期 <span class="flt" @click="openPersonFilter($event, 'date')">▾</span></th>
            <th>状态</th>
          </tr></thead>
          <tbody>
            <tr v-for="p in personTable" :key="p.no" @click="scanIn(p.no)">
              <td>{{ p.no }}</td>
              <td><b>{{ p.name }}</b> · {{ p.sex }}<div class="muted">{{ p.age }} · {{ p.org }}</div></td>
              <td>{{ p.ptype }}</td><td>{{ p.date }}</td>
              <td><span class="tag" :class="p.pstatus === '未检' ? 'wait' : 'ok'">{{ p.pstatus === '未检' ? '未检' : '已检' }}</span></td>
            </tr>
            <tr v-if="!personTable.length"><td colspan="5" class="muted">无人员</td></tr>
          </tbody>
        </table>
      </div>
    </aside>

    <!-- ===== 排版规则说明抽屉 ===== -->
    <aside class="drawer rules-drawer" :class="{ show: rulesOpen }">
      <div class="drawer-h"><b>排版规则说明</b><button class="x" @click="rulesOpen = false">✕</button></div>
      <div class="drawer-b">
        <ul class="rules">
          <li><b>视觉</b>：主色 #0D7C85 / 深 #0A646C，浅底 #EAF6F7；正文 13px、表格 12px、标签 10.5px；卡片白底圆角 10、细边框 + 极浅投影。</li>
          <li><b>结构</b>：系统头 56px；工作区卡片占满剩余高度；主体上「左 300px 固定 + 右自适应」、下「三块等高建议区（可收起）」。</li>
          <li><b>左栏</b>：人员卡（查询 / 姓名状态 / 四行字段 / 进度环）、组合项目卡（状态标签 + 进度条 + 选中主色条）、其他科室只读折叠条。</li>
          <li><b>右栏</b>：组合项目标题 + meta；录入表 9 列，本次结果大输入框、异常提示标签、已检锁定行。</li>
          <li><b>建议区</b>：医生建议两列小表、诊断建议 textarea + 引用模板、科室小结 textarea + 按结果生成。</li>
          <li><b>快捷操作</b>：右侧竖排固定窄条仅 5 按钮（提交 / 修改 / 弃检 / 体检人员 / 刷号接诊），图标在上文字在下，按住可拖动排序并记忆。</li>
          <li><b>交互</b>：结果框 = 模板联想框（↑↓ 选择、Enter 填入、Esc 关闭）；刷号接诊 / 体检人员右侧抽屉，Esc / ✕ / 遮罩关闭；列头单击筛选；选中行亮底 + 下划线。</li>
          <li><b>适配</b>：1440×900 / 1280×800 一屏可用，主体内部滚动，页面本身无整页滚动条；矮屏自动压缩建议区。</li>
        </ul>
      </div>
    </aside>

    <div class="toasts">
      <div class="toast" :class="t.type" v-for="t in toasts" :key="t.id">{{ t.msg }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { v2Api, v2Try, logAction, currentUser, loadParams } from '@/utils/v2'
import { enqueue, onChange as onQueueChange, flushNow, retryFailed, startAutoFlush } from '@/utils/offlineQueue'
import { sortCombos, sortDeptNames } from '@/utils/sortText'

const route = useRoute()
const orgName = ref('')
const operator = computed(() => currentUser().realName || currentUser().username || '宋秋刚')

/* ============ 状态 ============ */
const visitInput = ref('')
const person = ref({})
const combos = ref([])
const curId = ref('C0101')
const comboFilter = ref('all')
const selected = ref([])
const otherOpen = ref(false)
const tipsCollapsed = ref(false)
const scanned = ref(false)
const apiDown = ref(false)
/* 离线暂存队列状态：后端不可达时先落本地，联网后自动回传 */
const queue = ref([])
const queuePending = computed(() => queue.value.filter((t) => !t.failed).length)
const queueFailed = computed(() => queue.value.filter((t) => t.failed).length)
const queueSyncing = ref(false)
async function syncQueue(silent = true) {
  if (queueSyncing.value) return
  if (!queue.value.length) { if (!silent) toast('没有待同步的数据', 'ok'); return }
  queueSyncing.value = true
  const r = await flushNow()
  queueSyncing.value = false
  if (r.offline) { if (!silent) toast('当前网络不可用，稍后会自动重试', 'bad'); return }
  if (r.done) {
    toast(`已同步 ${r.done} 条到后端`, 'ok')
    if (person.value?.no) refreshPersons().catch(() => {})
  }
  if (queueFailed.value) toast(`有 ${queueFailed.value} 条同步失败（多为登录失效或数据校验），请处理后再点同步`, 'bad')
  else if (!r.done && queuePending.value && !silent) toast('仍有数据未同步，稍后自动重试', 'bad')
}
async function syncFailed() {
  await retryFailed()
  await syncQueue(false)
}
const scanNo = ref('')
const drawer = ref('')
const rulesOpen = ref(false)
const dxList = ref([])
const adviceText = ref('')
const summaryText = ref('')
const QMAP = { submit: ['✔', '提交'], modify: ['✎', '修改'], abandon: ['⊘', '弃检'], persons: ['☰', '体检人员'], scan: ['⇥', '刷号接诊'] }
const quickOrder = ref(['submit', 'modify', 'abandon', 'persons', 'scan'])
const dragKey = ref(null)
const toasts = ref([])
let toastSeq = 0
function toast(msg, type = '') {
  const id = ++toastSeq
  toasts.value.push({ id, msg, type })
  setTimeout(() => { toasts.value = toasts.value.filter(t => t.id !== id) }, 2200)
}

/* 人员抽屉筛选状态 */
const personTab = ref('未检')
/* 当前本科室：左侧「本科室组合项目」与人员抽屉共用，切换后按该科室重新取组合 */
const baseDepts = ['一般检查', '内科', '外科', '妇科', '眼科', '耳鼻喉科', 'B超', '检验科', '心电图', '放射科']
const workDept = ref('一般检查')
const deptOptions = ref([...baseDepts])
const personKw = ref('')
const personPtype = ref('')
const personRange = ref([])

/* 复查轮次：体检号不变，1 初检 / 2 第1次复查 …（后端 pe_reexam_batch） */
const round = ref(1)
const roundList = ref([{ roundNo: 1, label: '初检' }])
const roundOptions = computed(() => (roundList.value && roundList.value.length ? roundList.value : [{ roundNo: 1, label: '初检' }]))
const isReexam = computed(() => Number(round.value || 1) > 1)
function onRoundChange() {
  if (!person.value.no || !scanned.value) { round.value = 1; return }
  scanIn(person.value.no)
}
async function createReexam() {
  const no = person.value.no
  if (!no || !scanned.value) { toast('请先刷号接诊', 'bad'); return }
  const reason = window.prompt('复查原因（如：肺部啰音复查 / 血压复查）', '复查')
  if (reason === null) return
  const planDate = window.prompt('计划复查日期（YYYY-MM-DD，可留空）', '') || ''
  try {
    const r = await v2Api.reexamCreate({ no, reason: String(reason).trim(), planDate: String(planDate).trim() })
    const rn = r?.roundNo || 2
    toast(`已登记第 ${rn - 1} 次复查（复制 ${r?.copiedItems || 0} 项，含原值快照）`, 'ok')
    round.value = rn
    await scanIn(no)
  } catch (e) {
    toast('复查登记失败：' + (e?.message || '接口异常'), 'bad')
  }
}

/* 模板联想 / 筛选浮层 */
const tplPop = reactive({ show: false, list: [], hi: -1, idx: '', style: {}, hasTpl: false })
const fltPop = reactive({ show: false, kind: '', val: '', style: {} })
const itemFilter = ref(null) // {kind,val}

/* ============ 计算属性 ============ */
const personFields = computed(() => [
  { k: '体检号', v: person.value.no }, { k: '单位', v: person.value.org },
  { k: '体检日期', v: person.value.date }, { k: '手机', v: person.value.phone }
])
const allItems = computed(() => deptCombos.value.reduce((a, c) => a + c.items.length, 0))
const doneItems = computed(() => deptCombos.value.reduce((a, c) => a + c.items.filter(i => i.result !== '').length, 0))
const progress = computed(() => allItems.value ? Math.round(doneItems.value / allItems.value * 100) : 0)
/** 本科室组合项目：按当前科室过滤；其他科室进「其他科室项目（只读）」 */
const deptCombos = computed(() => sortCombos(combos.value.filter(c => (c.dept || '一般检查') === workDept.value)))
/** 科室下拉选项：接口返回的科室 + 组合实际科室 + 基础科室，去重后按科室升序 */
const deptChoices = computed(() => {
  const set = new Set()
  for (const d of deptOptions.value) if (d) set.add(d)
  for (const c of combos.value) if (c.dept) set.add(c.dept)
  for (const d of baseDepts) set.add(d)
  return sortDeptNames([...set], combos.value)
})
const filteredCombos = computed(() => deptCombos.value.filter(c => comboFilter.value === 'all' || c.status === comboFilter.value))
// 只在本科室组合里回落；本室没有组合时保持 null，右栏显示空态，不能串到别的科室的组合
const curCombo = computed(() => deptCombos.value.find(c => c.id === curId.value) || deptCombos.value[0] || null)
/** 同一轮次内「同科室 + 同组合编码」只保留一张卡，避免同一组合渲染成「在检 + 未检」两张 */
function dedupeCombos(list) {
  const seen = new Map()
  const out = []
  ;(list || []).forEach(c => {
    const k = `${c.dept || ''}|${c.comboCode || c.name || ''}`
    const idx = seen.get(k)
    if (idx === undefined) { seen.set(k, out.length); out.push(c); return }
    const rank = x => (x.status === '已检' ? 2 : x.status === '在检' ? 1 : 0)
    if (rank(c) > rank(out[idx])) out[idx] = c
  })
  return out
}
const comboDone = (c) => c.items.filter(i => i.result !== '').length
const tagClass = (st) => ({ '已检': 'ok', '未检': 'wait', '弃检': 'bad' }[st] || 'gray')
const visibleItems = computed(() => {
  const c = curCombo.value
  if (!c) return []
  const f = itemFilter.value
  return c.items.filter(it => {
    if (!f) return true
    if (f.kind === 'hint') return (it.hint || '正常') === f.val
    if (f.kind === 'name') return it.name.includes(f.val)
    return true
  })
})
/** 其他科室项目（只读）：本科室以外的组合，均来自本次接诊的真实项目。 */
const otherRows = computed(() => {
  const others = combos.value.filter(c => (c.dept || '一般检查') !== workDept.value)
  if (!others.length) return []
  return others.map(c => ({
    name: c.name,
    val: `已录 ${comboDone(c)}/${c.items.length} 项`,
    dept: c.dept || '未指定科室'
  }))
})
const scanCandidates = ref([])
const anyDrawer = computed(() => !!drawer.value || rulesOpen.value)
const unexaminedList = ref([])
const examinedList = ref([])
const personTable = ref([])

/* ============ 真实接口映射 ============ */
function mapStatus(st) { return ({ '0': '未检', '1': '已检', '2': '弃检' }[String(st)] || '未检') }
/**
 * 数值型且有参考范围时判异常：高于上限=偏高，低于下限=偏低；文本型结果 / 没有范围都不判。
 * 支持 90-139.99、90~139、18.5–23.9、<5.2、>1.0、≤ / ≥ 等写法。
 */
function calcHint(result, refRange) {
  const empty = { hint: '', hintType: '' }
  const raw = String(result ?? '').trim()
  if (!raw || !refRange) return empty
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return empty   /* 非纯数值（如「阴性」「未见异常」）不按范围判 */
  const v = Number(raw)
  const r = String(refRange).replace(/[–—~～至]/g, '-').replace(/[＜]/g, '<').replace(/[＞]/g, '>')
    .replace(/[≤]/g, '<').replace(/[≥]/g, '>')
  let lo = NaN, hi = NaN
  const m2 = r.match(/(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)/)
  if (m2) { lo = Number(m2[1]); hi = Number(m2[2]) } else {
    const ml = r.match(/<\s*(-?\d+(?:\.\d+)?)/); if (ml) hi = Number(ml[1])
    const mg = r.match(/>\s*(-?\d+(?:\.\d+)?)/); if (mg) lo = Number(mg[1])
  }
  if (!isNaN(lo) && !isNaN(hi) && lo > hi) { const t = lo; lo = hi; hi = t }
  if (!isNaN(hi) && v > hi) return { hint: '↑ 偏高', hintType: 'bad' }
  if (!isNaN(lo) && v < lo) return { hint: '↓ 偏低', hintType: 'warn' }
  return { hint: '正常', hintType: 'ok' }   /* 有范围、在范围内 → 明确标正常，让用户看到已判定 */
}
async function loadItemTemplates(item, keyword = '') {
  if (item.templates && item.templates.length && !keyword) return item.templates
  const list = await v2Try(v2Api.deptResultTemplates(item.itemCode || item.name, keyword), [])
  const code = item.itemCode || ''
  // 只认「主数据 · 体检项目」里给这个项目维护的模板；通用模板（item_code 为空）和别的项目的都不要
  const arr = (Array.isArray(list) ? list : [])
    .filter(t => code && (t.itemCode === code || t.item_code === code))
    .map(t => t.templateText || t.template_text || t)
    .filter(Boolean)
  item.templates = arr
  return item.templates
}
async function loadComboItems(c) {
  if (!c) return
  if (!c.comboCode) { c.items = []; return }
  // 已加载过且已有小项时不重复请求（避免切换组合时被空结果覆盖）
  if (Array.isArray(c.items) && c.items.length) return
  let list = null
  try {
    list = await v2Api.deptResultComboItems(c.comboCode)
  } catch (e) {
    c.items = []
    c.itemsError = e?.message || '接口异常'
    toast(`组合「${c.name}」明细读取失败：${c.itemsError}`, 'bad')
    return
  }
  c.itemsError = ''
  if (Array.isArray(list) && list.length) {
    const saved = await v2Try(v2Api.deptResultList(person.value.no, round.value), [])
    // 复查轮次：带出登记时快照的原结果与后端判定好的变化
    const origins = isReexam.value
      ? await v2Try(v2Api.deptResultVisitItems(person.value.no, round.value), [])
      : []
    c.items = list.map(x => {
      const raw = String(x.defaultResult || '')
      const hit = saved.find(r => r.itemCode === x.itemCode || r.itemName === x.itemName)
      const result = hit ? (hit.rawText || '') : raw
      const h = calcHint(result, x.refRange)
      const o = (origins || []).find(z => z.itemCode === x.itemCode || z.itemName === x.itemName)
      return {
        name: x.itemName, result, unit: x.unit || '', ref: x.refRange || '',
        hint: h.hint, hintType: h.hintType, last: '', last2: '', itemCode: x.itemCode,
        origin: o ? (o.originValue || '') : '', changeFlag: o ? (o.changeFlag || '') : '',
        templates: [], hintFromResult: true
      }
    })
    c.sample = false
  } else {
    c.items = []
  }
}
// 扫码接诊后，并行预取全部组合的小项明细，避免左侧卡片先显示 0 项、点击后才加载
async function preloadAllComboItems(list) {
  await Promise.all((list || []).map(c => loadComboItems(c).catch(() => {})))
}

/* ============ 交互 ============ */
/** 切换本科室：左侧组合项目按新科室重取，右栏自动落到该科室第一条组合 */
async function onDeptChange() {
  comboFilter.value = 'all'
  selected.value = []
  itemFilter.value = null
  fltPop.show = false
  const first = deptCombos.value[0]
  if (!first) {
    curId.value = ''
    toast(`本科室（${workDept.value}）暂无组合项目`, 'bad')
    refreshPersons()
    return
  }
  curId.value = first.id
  await loadComboItems(first)
  await loadAdvice(person.value.no, first)
  refreshPersons()
  toast(`已切换到 ${workDept.value}，共 ${deptCombos.value.length} 个组合`, 'ok')
}
function selectCombo(id) {
  curId.value = id; selected.value = []; fltPop.show = false; itemFilter.value = null
  const c = deptCombos.value.find(x => x.id === id) || combos.value.find(x => x.id === id)
  if (c) loadComboItems(c)
}
function toggleOther() { otherOpen.value = !otherOpen.value }
function toggleTips() { tipsCollapsed.value = !tipsCollapsed.value }
function refreshPage() { selected.value = []; itemFilter.value = null; fltPop.show = false; toast('页面已刷新', 'ok') }
function toggleSel(name, on) { on ? (selected.value.includes(name) || selected.value.push(name)) : (selected.value = selected.value.filter(x => x !== name)) }

function quickAct(k) {
  if (k === 'submit') submitCombo()
  else if (k === 'modify') modifyCombo()
  else if (k === 'abandon') abandonCombo()
  else if (k === 'persons') openPersons()
  else if (k === 'scan') openScan()
}
/** 区分「后端不可达」与「业务校验失败」：前者走本地暂存队列，后者直接报错 */
function isOfflineError(e) {
  if (!e) return true
  const s = e?.response?.status
  if (!s) return true
  if (s >= 500) return true
  return /响应为空|Network Error|timeout|ECONNREFUSED/i.test(String(e?.message || ''))
}
async function submitCombo() {
  const c = curCombo.value
  if (!c) return
  if (c.status === '弃检') return toast('弃检项目需先撤销弃检才能修改后提交', 'bad')
  if (!c.items.some(i => i.result !== '')) return toast('请先录入至少一项结果', 'bad')
  const filled = c.items.filter(i => i.result !== '')
  const savePayload = {
    visitNo: person.value.no, deptName: c.dept || '一般检查',
    comboCode: c.comboCode || c.id, comboName: c.name,
    round: round.value || 1,
    items: filled.map(i => ({
      deptName: c.dept || '一般检查', comboName: c.name,
      itemCode: i.itemCode || i.name, itemName: i.name,
      rawText: i.result, unit: i.unit || '', refRange: i.ref || '',
      abnormal: (i.hintType === 'bad' || i.hintType === 'warn') ? '异常' : '正常',
      positiveFlag: (i.hintType === 'bad' || i.hintType === 'warn') ? 'B' : '正常', deptSummary: '是', templateCode: ''
    }))
  }
  const summaryPayload = {
    visitNo: person.value.no, deptName: c.dept || '一般检查', comboName: c.name,
    comboCode: c.comboCode || c.id, summaryText: summaryText.value,
    adviceList: [
      ...dxList.value.map(d => ({ diagCode: d.code, diagName: d.name, content: '' })),
      ...(String(adviceText.value || '').trim() ? [{ content: String(adviceText.value).trim() }] : [])
    ]
  }
  const stampLocal = (pending) => {
    c.status = '已检'
    c.doctor = operator.value
    c.time = new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-')
    c.pendingSync = pending
    selected.value = []
  }
  try {
    const res = await v2Api.deptResultSave(savePayload)
    await v2Api.deptResultSummarySave(summaryPayload).catch(() => {})
    stampLocal(false)
    toast(`${c.name} 已提交（${res?.saved ?? filled.length} 项），状态变为已检并锁定`, 'ok')
    logAction('dept-exam', 'submit', `提交 ${c.name}，${filled.length} 项`)
    await refreshPersons()
  } catch (e) {
    // 网络/服务不可用：请求层已把内容写入本地队列，这里只更新界面状态并标记「待同步」
    if (e?.offlineQueued || isOfflineError(e)) {
      if (!e?.offlineQueued) {
        // 极少数情况（例如请求层被 config.offline=false 排除）兜底再入队一次
        enqueue({ url: '/admin/v2/dept-result/save', data: savePayload, label: `${person.value.no} ${c.name} 结果`, type: 'result-save' })
        enqueue({ url: '/admin/v2/dept-result/summary/save', data: summaryPayload, label: `${person.value.no} ${c.name} 建议小结`, type: 'summary-save' })
      }
      stampLocal(true)
      apiDown.value = true
      toast(`${c.name} 后端不可用，已暂存本地（${queuePending.value} 条待同步），网络恢复后自动上传`, 'bad')
      logAction('dept-exam', 'submit.offline', `离线暂存 ${c.name}，${filled.length} 项`)
    } else {
      toast('保存失败：' + (e?.message || '接口异常'), 'bad')
    }
  }
}
async function modifyCombo() {
  const c = curCombo.value
  if (!c) return
  if (c.status === '弃检') {
    try { await ElMessageBox.confirm('该项目当前为弃检状态，需先撤销弃检才能修改。是否撤销？', '撤销弃检', { type: 'warning' }) }
    catch { return }
    await changeStatus(c, '0')
    c.status = '未检'; c.reason = ''; c.doctor = ''; c.time = ''
    toast('已撤销弃检，现可修改', 'ok'); return
  }
  if (c.status !== '已检') return toast('当前为未检状态，可直接录入', 'ok')
  await changeStatus(c, '0')
  c.status = '未检'; c.doctor = ''; c.time = ''
  toast('已解锁，可修改后重新提交', 'ok')
}
async function abandonCombo() {
  const c = curCombo.value
  if (!c) return
  if (c.status === '弃检') return toast('该项目已弃检', 'bad')
  let reason
  try {
    const r = await ElMessageBox.prompt('填写弃检理由', '弃检', { inputValue: '受检人主动放弃', inputPlaceholder: '弃检理由' })
    reason = r.value
  } catch { return }
  await changeStatus(c, '2')
  c.status = '弃检'; c.reason = reason || '受检人主动放弃'
  c.items.forEach(i => { i.result = '' })
  selected.value = []
  toast(`${c.name} 已弃检（${c.reason}）`, 'bad')
}
async function changeStatus(c, st) {
  if (c.sample) return
  const payload = { visitNo: person.value.no, comboCode: c.comboCode || c.id, comboName: c.name, status: st }
  try {
    await v2Api.deptResultComboStatus(payload)
  } catch (e) {
    if (e?.offlineQueued || isOfflineError(e)) {
      if (!e?.offlineQueued) {
        enqueue({ url: '/admin/v2/dept-result/combo-status', data: payload, label: `${person.value.no} ${c.name} 状态`, type: 'combo-status' })
      }
      c.pendingSync = true
      toast('后端不可用，状态变更已暂存本地，联网后自动同步', 'bad')
    }
  }
}

/* 模板联想 */
async function onResultFocus(e, it) {
  const c = curCombo.value
  if (!c || c.status === '已检') return
  closeTpl()
  await loadItemTemplates(it)
  tplPop.list = (it.templates || []).slice()
  tplPop.hasTpl = (it.templates || []).length > 0
  tplPop.idx = it.name
  if (!tplPop.hasTpl) return /* 没有结果模板就不弹 */
  openTplPop(e.target)
}
/**
 * 身高、体重都填好后自动算体重指数（BMI = 体重kg ÷ 身高m²，保留 1 位），写进同组合的「体重指数」行。
 * 只认名称匹配：含「身高」/「体重」（排除「体重指数」「BMI」）。
 */
function autoBmi(combo, src) {
  const nm = String(src?.name || '')
  const isH = /身高/.test(nm)
  const isW = /体重/.test(nm) && !/指数|BMI/i.test(nm)
  if (!isH && !isW) return
  const items = combo?.items || []
  const nameOf = (i) => String(items[i]?.name || '')
  const hi = items.findIndex((_, i) => /身高/.test(nameOf(i)))
  const wi = items.findIndex((_, i) => /体重/.test(nameOf(i)) && !/指数|BMI/i.test(nameOf(i)))
  const bi = items.findIndex((_, i) => /体重指数|BMI/i.test(nameOf(i)))
  if (hi < 0 || wi < 0 || bi < 0) return
  const num = (v) => parseFloat(String(v ?? '').replace(/[^\d.]/g, ''))
  const hv = num(items[hi].result)
  const wv = num(items[wi].result)
  if (!(hv > 0) || !(wv > 0)) return
  const bmi = Math.round((wv / ((hv / 100) * (hv / 100))) * 10) / 10
  const bit = items[bi]
  bit.result = String(bmi)
  const bh = calcHint(bit.result, bit.ref)
  bit.hint = bh.hint; bit.hintType = bh.hintType
}

/** 医生手动改过「诊断建议」后不再自动覆盖 */
const adviceManual = ref(false)
/**
 * 按当前组合的异常项自动生成「诊断建议」整段文字：BMI 偏低/偏高、血压、脉搏、其它数值异常各给一句。
 * 只在医生没手动编辑过时写入 adviceText。
 */
function adviceByAbn(c) {
  if (!c) return ''
  const tips = []
  const seen = new Set()
  const add = (k, t) => { if (!seen.has(k)) { seen.add(k); tips.push(t) } }
  ;(c.items || []).forEach((it) => {
    const v = String(it.result == null ? '' : it.result).trim()
    if (!v) return
    const nm = String(it.name || '')
    if (/体重指数|BMI/i.test(nm)) {
      const n = parseFloat(v)
      if (!isNaN(n)) {
        if (n < 18.5) add('bmiL', `体重指数 ${v}，低于 18.5 属体重不足，建议合理加强营养、增加优质蛋白摄入，配合适量运动。`)
        else if (n > 23.99) add('bmiH', `体重指数 ${v}，高于 24 属超重，建议控制总热量、低盐低脂饮食并坚持有氧运动。`)
      }
      return
    }
    if (/收缩压|舒张压/.test(nm)) {
      if (it.hintType === 'bad') add('bp', `血压 ${v} mmHg 偏高，建议不同日复测血压，必要时到心血管内科就诊。`)
      else if (it.hintType === 'warn') add('bp', `血压 ${v} mmHg 偏低，如伴头晕、乏力请及时就诊。`)
      return
    }
    if (/脉搏/.test(nm)) {
      if (it.hintType === 'bad') add('pulse', `脉搏 ${v} 次/分 偏快，建议静息后复测，持续偏快请到内科就诊。`)
      else if (it.hintType === 'warn') add('pulse', `脉搏 ${v} 次/分 偏慢，如伴胸闷、乏力请到内科就诊。`)
      return
    }
    if (/身高|体重/.test(nm)) return
    if (it.hintType === 'bad' || it.hintType === 'warn')
      add(`abn:${nm}`, `${nm} 结果异常（${v}${it.unit && it.unit !== '—' ? ' ' + it.unit : ''}，参考值 ${it.ref || '—'}），建议复查或专科随诊。`)
  })
  return tips.join('')
}
function syncAdvice(c) {
  // 诊断条目先自动同步（与「诊断建议」文本是否被手改无关）
  if (c) syncAutoDiag(c)
  if (adviceManual.value) return
  const gen = adviceByAbn(c)
  if (adviceText.value === gen) return
  if (String(adviceText.value || '').trim() && adviceText.value !== autoAdvice.value) return
  adviceText.value = gen
  autoAdvice.value = gen
}
const autoAdvice = ref('')

/** 自动加入的诊断条目编码（只维护这一批，删掉的不再加回） */
const diagAuto = ref([])
const diagRemoved = ref({})
function autoDiagWanted(c) {
  const want = []
  const seen = new Set()
  const add = (code, txt) => { if (!seen.has(code)) { seen.add(code); want.push({ code, txt }) } }
  ;(c?.items || []).forEach((it) => {
    const v = String(it.result == null ? '' : it.result).trim()
    if (!v) return
    const nm = String(it.name || '')
    if (/体重指数|BMI/i.test(nm)) {
      const n = parseFloat(v)
      if (!isNaN(n)) {
        if (n < 18.5) add('4153', '体重不足')
        else if (n > 23.99) add('3622', '超体重')
      }
      return
    }
    if (/收缩压|舒张压/.test(nm)) {
      // 方向跟着结果走：偏高「血压偏高」、偏低「血压偏低」，不一律给「明显增高」
      if (it.hintType === 'bad') add('66', '血压偏高')
      else if (it.hintType === 'warn') add('5', '血压偏低')
      return
    }
    if (/脉搏|心率/.test(nm)) {
      if (it.hintType === 'bad') add('5850', '心动过速')
      else if (it.hintType === 'warn') add('6070', '心动过缓')
      return
    }
  })
  return want
}
function syncAutoDiag(c) {
  const want = autoDiagWanted(c)
  diagAuto.value.slice().forEach((code) => {
    if (want.some(w => w.code === code)) return
    const i = dxList.value.findIndex(d => d.code === code)
    if (i >= 0) dxList.value.splice(i, 1)
    diagAuto.value = diagAuto.value.filter(x => x !== code)
  })
  want.forEach((w) => {
    if (diagRemoved.value[w.code]) return
    if (dxList.value.some(d => d.code === w.code)) return
    dxList.value.push({ code: w.code, name: w.txt })
    diagAuto.value.push(w.code)
  })
}

async function onResultInput(it) {
  const c = curCombo.value
  if (!c) return
  const h = calcHint(it.result, it.ref); it.hint = h.hint; it.hintType = h.hintType
  autoBmi(c, it)
  syncAdvice(c)
  if (tplPop.show) {
    const q = (it.result || '').trim()
    tplPop.list = (it.templates || []).filter(t => !q || t.includes(q))
    tplPop.hi = -1; tplPop.style = tplPop.style // keep
  }
}
function openTplPop(el) {
  const r = el.getBoundingClientRect()
  tplPop.show = true
  tplPop.style = { left: r.left + 'px', top: (r.bottom + 2) + 'px', width: r.width + 'px' }
}
function closeTpl() { tplPop.show = false; tplPop.hi = -1; tplPop.list = [] }
function pickTpl(v) {
  const c = curCombo.value
  const it = c?.items.find(i => i.name === tplPop.idx)
  if (it) { it.result = v; const h = calcHint(v, it.ref); it.hint = h.hint; it.hintType = h.hintType; autoBmi(c, it); if (c) syncAdvice(c) }
  closeTpl(); toast('已填入模板：' + v, 'ok')
}
function onResultKey(e, it) {
  if (!tplPop.show) return
  if (e.key === 'Escape') { closeTpl(); return }
  if (e.key === 'ArrowDown') { e.preventDefault(); tplPop.hi = Math.min(tplPop.hi + 1, tplPop.list.length - 1); return }
  if (e.key === 'ArrowUp') { e.preventDefault(); tplPop.hi = Math.max(tplPop.hi - 1, 0); return }
  if (e.key === 'Enter') {
    e.preventDefault()
    if (tplPop.hi >= 0 && tplPop.list[tplPop.hi]) pickTpl(tplPop.list[tplPop.hi])
    else { closeTpl(); toast('保留手输值') }
  }
}
async function showTplFor(e, it) {
  const c = curCombo.value
  if (!c || c.status === '已检') return
  await loadItemTemplates(it)
  tplPop.list = (it.templates || []).slice(); tplPop.hasTpl = (it.templates || []).length > 0; tplPop.idx = it.name
  if (!tplPop.hasTpl) { closeTpl(); toast('该项目暂无结果模板，可直接手输'); return }
  const inp = e.target.closest('tr')?.querySelector('.res-input') || e.target
  openTplPop(inp); inp.focus?.()
}

/* 列头筛选 */
function openFilter(e, kind) {
  e.stopPropagation()
  const b = e.currentTarget.getBoundingClientRect()
  fltPop.show = true; fltPop.kind = kind; fltPop.val = ''
  fltPop.style = { left: b.left + 'px', top: (b.bottom + 4) + 'px' }
}
function applyHintFlt() {
  itemFilter.value = fltPop.val ? { kind: 'hint', val: fltPop.val === '正常' ? '' : fltPop.val } : null
  fltPop.show = false; toast(fltPop.val ? '已按提示筛选' : '已清除筛选')
}
function applyNameFlt() {
  const v = (fltPop.val || '').trim()
  itemFilter.value = v ? { kind: 'name', val: v } : null
  fltPop.show = false; toast(v ? '已按名称检索' : '已清除检索')
}

/* 建议区 */
function delDx(i) {
  const d = dxList.value[i]
  if (d && diagAuto.value.indexOf(d.code) >= 0) {
    diagRemoved.value[d.code] = 1
    diagAuto.value = diagAuto.value.filter(x => x !== d.code)
  }
  dxList.value.splice(i, 1)
  toast('已删除诊断', 'ok')
}
async function addDiagnosis() {
  let code, name
  try {
    const r1 = await ElMessageBox.prompt('诊断编码', '添加诊断', { inputPlaceholder: '如 4153' })
    code = r1.value
    const r2 = await ElMessageBox.prompt('诊断结果', '添加诊断', { inputPlaceholder: '如 体重不足' })
    name = r2.value
  } catch { return }
  if (code && name) { dxList.value.push({ code: code.trim(), name: name.trim() }); toast('已添加诊断', 'ok') }
}
function refTemplate() {
  adviceText.value = '请针对上述异常项定期复查；注意低盐低脂饮食，规律作息，适量运动；如有不适请及时到相应专科就诊。'
  adviceManual.value = true
  toast('已引用模板', 'ok')
}
function genSummary() {
  const c = curCombo.value
  if (!c) return
  const ab = c.items.filter(i => i.result !== '').map(i => `${i.name} ${i.result}${i.unit}`).join('，')
  summaryText.value = `${c.name}：${ab || '暂无录入结果'}。`
  toast('已按本次结果生成科室小结', 'ok')
}

/* 抽屉 */
function closeDrawers() { drawer.value = ''; rulesOpen.value = false; closeTpl(); fltPop.show = false }
function openScan() {
  drawer.value = 'scan'; scanNo.value = ''
  v2Api.deptResultDeptPersons('').then(r => {
    const all = [...(r?.unexamined || []), ...(r?.examined || [])]
    if (all.length) scanCandidates.value = all.map(mapPersonFromApi)
  }).catch(() => {})
}
function mapPersonFromApi(p) {
  return {
    no: p.visitNo, name: p.name || '—', sex: p.gender || '-',
    age: p.age != null ? `${p.age} 岁` : '-', marry: '-',
    ptype: (p.packageName || '健康体检'), pstatus: p.pendingCount > 0 ? '未检' : '已检',
    date: (p.registerTime || '').slice(0, 10) || '-', org: p.packageName || '个人',
    idno: '-', phone: p.phone || '-', doctor: '', dtime: '',
    examCnt: `已检 ${p.doneCount || 0} / 应检 ${(p.doneCount || 0) + (p.pendingCount || 0)}`
  }
}
function scanByDrawer() { if (scanNo.value.trim()) scanIn(scanNo.value.trim()) }
function scanByInput() { if (visitInput.value.trim()) scanIn(visitInput.value.trim()); else toast('请输入体检号', 'bad') }
async function scanIn(no) {
  let r = null
  try {
    // 不能用 v2Try 吞错：接口不可用/登录失效时若静默回落演示数据，会被误判为“扫不出项目”
    r = await v2Api.deptResultScan(no, round.value)
    apiDown.value = false
  } catch (e) {
    apiDown.value = true
    toast(`接口不可用（${e?.response?.status || e?.code || '网络'}）：${e?.message || '无法连接后端'}`, 'bad')
    return
  }
  try {
    if (r?.found && r?.person) {
      // 复查轮次清单：初检 + 各次复查（下拉可直接切换）
      if (Array.isArray(r.rounds) && r.rounds.length) roundList.value = r.rounds
      round.value = r.round || round.value || 1
      const p = r.person
      person.value = {
        no: p.visitNo || no, name: p.name || '—', sex: p.gender || '-',
        age: p.age != null ? `${p.age} 岁` : '-', marry: p.marriage || '-',
        ptype: ({ HEALTH: '健康体检', OCCUP: '职业健康', CERT: '健康证', STUDENT: '学生体检' }[p.examType]) || p.examType || '健康体检',
        pstatus: p.statusName || '登记', date: p.examDate || '-', org: p.companyName || '个人',
        idno: p.idCard || '-', phone: p.phone || '-', doctor: '', dtime: '', examCnt: ''
      }
      combos.value = dedupeCombos((r.combos || []).map(c => ({
        id: c.comboCode || c.comboName, name: c.comboName, status: mapStatus(c.status),
        doctor: '', time: '', reason: '', dept: c.deptName || '一般检查',
        comboCode: c.comboCode, sample: false, items: []
      })))
      applyDeptFromScan(r)
      scanned.value = true
      visitInput.value = no
      preloadAllComboItems(combos.value)
      if (deptCombos.value.length) { curId.value = deptCombos.value[0].id; await loadComboItems(deptCombos.value[0]) }
      else curId.value = ''
      await loadAdvice(r.person.visitNo || no, deptCombos.value[0])
      toast(`已接诊 ${person.value.name}（${no}）· 实时数据`, 'ok')
    } else if (r?.person) {
      const p = r.person
      person.value = { no, name: p.name || no, sex: p.gender || '-', age: p.age ? `${p.age} 岁` : '-', marry: '-', ptype: '健康体检', pstatus: '未检', date: p.examDate || '-', org: p.companyName || '个人', idno: p.idCard || '-', phone: p.phone || '-', doctor: '', dtime: '', examCnt: '' }
      combos.value = dedupeCombos((r.combos || []).map(c => ({ id: c.comboCode || c.comboName, name: c.comboName, status: mapStatus(c.status), doctor: '', time: '', reason: '', dept: c.deptName || '一般检查', comboCode: c.comboCode, sample: false, items: [] })))
      applyDeptFromScan(r)
      scanned.value = true
      preloadAllComboItems(combos.value)
      if (deptCombos.value.length) { curId.value = deptCombos.value[0].id; await loadComboItems(deptCombos.value[0]) }
      else curId.value = ''
      toast(`已接诊（${no}）`, 'ok')
    } else {
      toast('未找到体检号 ' + no, 'bad')
    }
  } catch (e) {
    toast('刷号失败：' + (e?.message || '接口异常'), 'bad')
  }
  closeDrawers()
  selected.value = []; comboFilter.value = 'all'; itemFilter.value = null
}
/** 扫码结果回填科室下拉：接口 depts 优先；当前科室不在本人项目里时回落到一般检查/第一个 */
function applyDeptFromScan(r) {
  const ds = (r?.depts || []).map(d => (typeof d === 'string' ? d : (d.value || d.label))).filter(Boolean)
  if (ds.length) deptOptions.value = ds
  const names = combos.value.map(c => c.dept || '一般检查')
  if (!names.includes(workDept.value)) {
    workDept.value = names.includes('一般检查') ? '一般检查' : (names[0] || '一般检查')
  }
}
async function loadAdvice(no, combo) {
  // 换人/换组合时重置建议归属：清掉上一个受检人的手写标记与自动文本
  adviceManual.value = false
  autoAdvice.value = ''
  adviceText.value = ''
  diagAuto.value = []
  diagRemoved.value = {}
  const r = await v2Try(v2Api.deptResultSummary(no, combo?.dept || '', combo?.name || ''), null)
  if (r) {
    summaryText.value = r.summaryText || ''
    if (Array.isArray(r.adviceList) && r.adviceList.length)
      dxList.value = r.adviceList.map(a => ({ code: a.diagCode || '', name: a.diagName || a.content || '' }))
    const texts = (r.adviceList || []).map(a => a.content).filter(t => t)
    if (texts.length) { adviceText.value = texts.join('\n'); adviceManual.value = true }
  }
  // 没有历史建议时，按当前组合已录的异常项自动下一条
  syncAdvice(combo || curCombo.value)
}
function openPersons() {
  drawer.value = 'persons'; renderPersonTable()
  v2Api.deptResultDeptPersons(workDept.value).then(r => {
    const u = (r?.unexamined || []).map(mapPersonFromApi)
    const e = (r?.examined || []).map(mapPersonFromApi)
    if (u.length || e.length) { unexaminedList.value = u; examinedList.value = e; renderPersonTable() }
  }).catch(() => {})
}
function renderPersonTable() {
  let list = personTab.value === '已检' ? [...examinedList.value] : [...unexaminedList.value]
  const kw = (personKw.value || '').trim()
  if (kw) list = list.filter(p => (p.name || '').includes(kw) || (p.no || '').includes(kw))
  if (personPtype.value) list = list.filter(p => p.ptype === personPtype.value)
  if (personRange.value?.length === 2) {
    const [a, b] = personRange.value
    list = list.filter(p => (!a || p.date >= a) && (!b || p.date <= b))
  }
  personTable.value = list
}
function openPersonFilter(e, kind) {
  e.stopPropagation()
  const b = e.currentTarget.getBoundingClientRect()
  fltPop.show = true; fltPop.kind = kind === 'ptype' ? 'personPtype' : 'personDate'; fltPop.val = ''
  fltPop.style = { left: b.left + 'px', top: (b.bottom + 4) + 'px' }
}

/* 快捷拖动排序 */
function dragStart(e, k) { dragKey.value = k; e.dataTransfer.effectAllowed = 'move'; e.currentTarget.classList.add('drag') }
function dragEnd(e) { e.currentTarget.classList.remove('drag') }
function dragOver(e, k) { document.querySelectorAll('.quick-item').forEach(x => x.classList.remove('drop-before')); e.currentTarget.classList.add('drop-before') }
function dropOn(k) {
  if (!dragKey.value || dragKey.value === k) return
  const arr = quickOrder.value.slice()
  const from = arr.indexOf(dragKey.value), to = arr.indexOf(k)
  arr.splice(from, 1); arr.splice(to, 0, dragKey.value)
  quickOrder.value = arr
  try { localStorage.setItem('deptExamQuick', JSON.stringify(arr)) } catch (_) {}
  document.querySelectorAll('.quick-item').forEach(x => x.classList.remove('drop-before'))
  toast('快捷操作顺序已保存', 'ok')
}
async function refreshPersons() {
  try {
    const r = await v2Api.deptResultDeptPersons(workDept.value)
    unexaminedList.value = (r?.unexamined || []).map(mapPersonFromApi)
    examinedList.value = (r?.examined || []).map(mapPersonFromApi)
    renderPersonTable()
  } catch (_) {}
}
function onGlobalClick(e) {
  if (tplPop.show && !e.target.closest('.tpl-pop') && !e.target.classList.contains('res-input') && !e.target.classList.contains('tpl-cell')) closeTpl()
  if (fltPop.show && !e.target.closest('.filter-pop') && !e.target.classList.contains('flt')) fltPop.show = false
}
function onGlobalKey(e) {
  if (e.key === 'Escape') { closeTpl(); fltPop.show = false; closeDrawers() }
}
onMounted(async () => {
  loadParams().then((pm) => { orgName.value = pm['print.center.name'] || '' }).catch(() => {})
  document.addEventListener('click', onGlobalClick)
  document.addEventListener('keydown', onGlobalKey)
  startAutoFlush()
  onQueueChange((list) => { queue.value = list })
  try {
    const saved = JSON.parse(localStorage.getItem('deptExamQuick') || 'null')
    if (Array.isArray(saved) && saved.length === 5) quickOrder.value = saved
  } catch (_) {}
  const from = Array.isArray(route.query?.visitNo) ? route.query.visitNo[0] : (route.query?.visitNo || '')
  if (from) { visitInput.value = from; await scanIn(from) }
  logAction('dept-exam', 'page.open', '打开科室体检工作站')
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onGlobalClick)
  document.removeEventListener('keydown', onGlobalKey)
})
</script>

<style scoped lang="scss">
.dept-exam {
  --primary: #0D7C85; --primary-d: #0A646C; --primary-l: #EAF6F7; --primary-l2: #F4FAFB;
  --t1: #12262D; --t2: #2A4A54; --t3: #7C929C; --t4: #A6B8BF;
  --bd: #E3ECEE; --bd2: #EEF4F5;
  --ok: #0D7C85; --ok-bg: #E7F4F4; --warn: #C4700A; --warn-bg: #FFF3E4; --bad: #C0392B; --bad-bg: #FDECEC;
  --shadow: 0 1px 3px rgba(13, 124, 133, .06);
  box-sizing: border-box; font: 13px/1.5 -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif;
  color: var(--t1); background: var(--primary-l2); height: 100%; width: 100%;
  display: flex; flex-direction: column; overflow: hidden; padding-right: 98px;
  * { box-sizing: border-box; }
  button { font: inherit; cursor: pointer; }
}
.btn { border: 1px solid var(--bd); background: #fff; color: var(--t2); border-radius: 6px; padding: 5px 11px; font-size: 12px; transition: .15s; }
.btn:hover { border-color: var(--primary); color: var(--primary); }
.btn.primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn.primary:hover { background: var(--primary-d); }
.btn.light { background: var(--primary-l); border-color: transparent; color: var(--primary); }
.btn.xs { padding: 3px 8px; font-size: 11px; }
.tag { display: inline-block; padding: 1px 7px; border-radius: 9px; font-size: 10.5px; line-height: 16px; white-space: nowrap; }
.tag.ok { background: var(--ok-bg); color: var(--ok); }
.tag.wait { background: var(--warn-bg); color: var(--warn); }
.tag.bad { background: var(--bad-bg); color: var(--bad); }
.tag.gray { background: #F0F4F5; color: var(--t3); }
.muted { color: var(--t3); }

.sys-head { height: 56px; flex: 0 0 56px; background: #fff; border-bottom: 1px solid var(--bd); display: flex; align-items: center; padding: 0 18px; gap: 12px; }
.logo { width: 30px; height: 30px; border-radius: 7px; background: linear-gradient(135deg, var(--primary), var(--primary-d)); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 15px; letter-spacing: -1px; }
.crumb { font-size: 14px; color: var(--t2); font-weight: 600; }
.crumb span { color: var(--t3); font-weight: 400; margin: 0 5px; }
.crumb b { color: var(--t1); }
.head-right { margin-left: auto; display: flex; align-items: center; gap: 14px; }
.dot { width: 7px; height: 7px; border-radius: 50%; background: #22B07D; display: inline-block; margin-right: 6px; }
.org { font-size: 12px; color: var(--t2); }
.proto { padding: 2px 8px; border: 1px solid var(--bd); border-radius: 10px; font-size: 11px; color: var(--t3); }
.avatar { width: 28px; height: 28px; border-radius: 50%; background: var(--primary-l); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; }

.workspace { flex: 1; min-height: 0; display: flex; flex-direction: column; margin: 10px 12px; }
.ws-card { background: #fff; border: 1px solid var(--bd); border-radius: 10px; box-shadow: var(--shadow); flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.ws-head { flex: 0 0 auto; display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--bd2); }
.ws-head h2 { margin: 0; font-size: 14px; font-weight: 700; }
.ws-head .sub { font-size: 11px; color: var(--t3); }
.ws-head .acts { margin-left: auto; display: flex; gap: 8px; }
.ws-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.main-row { flex: 1; min-height: 0; display: flex; gap: 10px; padding: 10px; }
.left-col { width: 300px; flex: 0 0 300px; overflow-y: auto; overflow-x: hidden; padding-right: 2px; }
.right-col { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }
::-webkit-scrollbar { width: 7px; height: 7px; }
::-webkit-scrollbar-thumb { background: #D3E2E4; border-radius: 4px; }
::-webkit-scrollbar-track { background: transparent; }

.person-card { border: 1px solid var(--bd); border-radius: 9px; padding: 11px; background: linear-gradient(180deg, var(--primary-l2), #fff); }
.offline-bar { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; padding: 6px 8px; border-radius: 8px; border: 1px solid #F5C6A0; background: #FFF7EC; color: #8A4B00; font-size: 11.5px; }
.offline-bar .dot { width: 7px; height: 7px; border-radius: 50%; background: #E07B00; flex: none; animation: offline-pulse 1.2s infinite; }
.offline-bar .txt { flex: 1; }
.offline-bar .txt b { color: #B4530A; }
.offline-bar .txt b.bad { color: #C0392B; }
.offline-bar .btn.ghost { background: #fff; }
@keyframes offline-pulse { 0%, 100% { opacity: 1 } 50% { opacity: .35 } }
.tag.pending, .tag.pendingSync { background: #FFF1DE; color: #B4530A; border: 1px solid #F0C79A; }
.person-top { display: flex; align-items: center; gap: 8px; }
.person-top input { flex: 1; min-width: 0; height: 28px; border: 1px solid var(--bd); border-radius: 6px; padding: 0 8px; font-size: 12px; outline: none; }
.person-top input:focus { border-color: var(--primary); }
.person-name { display: flex; align-items: center; gap: 8px; margin: 10px 0 2px; }
.person-name b { font-size: 17px; letter-spacing: 1px; }
.person-meta { font-size: 11.5px; color: var(--t2); margin-bottom: 9px; }
.field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 8px; }
.field { border: 1px solid var(--bd2); border-radius: 6px; background: #fff; padding: 5px 7px; min-width: 0; }
.field label { display: block; font-size: 10px; color: var(--t3); margin-bottom: 1px; }
.field div { font-size: 11.5px; color: var(--t1); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.progress-row { display: flex; align-items: center; gap: 10px; margin-top: 11px; padding-top: 10px; border-top: 1px dashed var(--bd); }
.ring { width: 52px; height: 52px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: 0 0 52px; }
.ring i { width: 40px; height: 40px; border-radius: 50%; background: #fff; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: 13px; font-weight: 700; color: var(--primary); }
.progress-info { font-size: 11px; color: var(--t2); line-height: 1.7; }
.progress-info b { color: var(--primary); font-size: 13px; }

.sec-head { display: flex; align-items: center; gap: 6px; margin: 13px 0 7px; flex-wrap: wrap; row-gap: 4px; }
.sec-head b { font-size: 12.5px; white-space: nowrap; }
.sec-head .cnt { font-size: 11px; color: var(--t3); }
.chips { display: flex; gap: 5px; margin-left: auto; width: 100%; justify-content: flex-end; flex-wrap: wrap; }
/* 本科室切换下拉：标题右侧紧凑样式 */
.sec-dept { height: 22px; margin: 0; padding: 0 4px; font-size: 11px; border-radius: 4px; max-width: 104px; color: var(--primary); background: var(--primary-l); border-color: transparent; }
.chip { font-size: 10.5px; padding: 2px 7px; border-radius: 10px; border: 1px solid var(--bd); color: var(--t3); background: #fff; cursor: pointer; }
.chip.on { background: var(--primary-l); border-color: var(--primary); color: var(--primary); }
.combo-card { position: relative; border: 1px solid var(--bd); border-radius: 8px; background: #fff; padding: 9px 10px 12px; margin-bottom: 7px; cursor: pointer; overflow: hidden; transition: .15s; }
.combo-card:hover { border-color: #9CCFD3; }
.combo-card.active { border-color: var(--primary); background: var(--primary-l2); }
.combo-card.active:before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--primary); }
.cc-line { display: flex; align-items: center; gap: 6px; }
.cc-line b { font-size: 12.5px; }
.cc-code { font-size: 10.5px; color: var(--t3); margin-top: 3px; }
.cc-bar { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--primary); opacity: .75; }
.other-bar { border: 1px dashed var(--bd); border-radius: 8px; padding: 8px 10px; font-size: 11.5px; color: var(--t2); cursor: pointer; display: flex; align-items: center; background: #fff; }
.other-bar .arw { margin-left: auto; color: var(--t3); }
.other-list { margin-top: 6px; border: 1px solid var(--bd2); border-radius: 7px; background: #fff; overflow: hidden; }
.other-item { display: flex; gap: 6px; padding: 6px 8px; border-bottom: 1px solid var(--bd2); font-size: 11px; }
.other-item:last-child { border-bottom: 0; }
.other-item .nm { color: var(--t1); flex: 1; }
.other-item .vl { color: var(--t2); }
.other-item .dp { color: var(--t3); font-size: 10.5px; }

.item-head { border: 1px solid var(--bd); border-radius: 8px 8px 0 0; border-bottom: 0; background: var(--primary-l2); padding: 9px 12px; display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.item-head b { font-size: 14px; }
.item-head .code { font-size: 11px; color: var(--t3); }
.item-head .meta { margin-left: auto; font-size: 10.5px; color: var(--t3); display: flex; gap: 10px; flex-wrap: wrap; }
.item-head .lock { color: var(--warn); }
.tbl-wrap { flex: 1; min-height: 0; overflow: auto; border: 1px solid var(--bd); border-radius: 0 0 8px 8px; background: #fff; }
table.item { width: 100%; border-collapse: collapse; font-size: 12px; }
table.item th { position: sticky; top: 0; z-index: 2; background: #F7FAFB; color: var(--t2); font-weight: 600; font-size: 11px; text-align: left; padding: 7px 8px; border-bottom: 1px solid var(--bd); white-space: nowrap; }
table.item th .flt { color: var(--primary); cursor: pointer; margin-left: 3px; font-size: 10px; }
table.item th.col-idx, table.item td.col-idx { text-align: center; color: var(--t3); font-size: 11px; }
.mini.ic { border: 1px solid var(--bd); background: #fff; color: var(--primary); border-radius: 5px; width: 24px; height: 24px; line-height: 1; font-size: 13px; padding: 0; }
.mini.ic:hover { border-color: var(--primary); background: var(--primary-l); }
.item-head .entry-line { font-size: 12px; color: var(--t2); }
.item-head .meta { margin-left: auto; }
table.item td { padding: 4px 8px; border-bottom: 1px solid var(--bd2); height: 34px; vertical-align: middle; }
table.item tr.sel td { background: #EAF6F7; text-decoration: underline; text-decoration-color: #BFE0E2; }
table.item tr.locked td { background: #FBFDFD; }
table.item tr:hover td { background: var(--primary-l2); }
table.item tr.sel:hover td { background: #E1F1F2; }
.res-input { width: 100%; height: 28px; border: 1px solid var(--bd); border-radius: 5px; padding: 0 7px; font-size: 12px; outline: none; background: #fff; }
.res-input:focus { border-color: var(--primary); box-shadow: 0 0 0 2px rgba(13, 124, 133, .1); }
.res-input[readonly] { background: #F5F8F8; color: var(--t3); }
.hint-tag { font-size: 10.5px; padding: 1px 6px; border-radius: 8px; }
.hint-tag.warn { background: var(--warn-bg); color: var(--warn); }
.hint-tag.bad { background: var(--bad-bg); color: var(--bad); }
.hint-tag.ok { background: #e7f7ef; color: #12805a; }
.tpl-cell { font-size: 10.5px; color: var(--primary); cursor: pointer; }
.empty-row td { text-align: center; color: var(--t3); height: 80px; }

.tips-row { flex: 0 0 182px; height: 182px; display: flex; gap: 10px; padding: 0 10px 10px; }
.tips-row.collapsed { height: 0; padding: 0; overflow: hidden; flex-basis: 0; }
.tip-box { flex: 1; min-width: 0; border: 1px solid var(--bd); border-radius: 9px; background: #fff; display: flex; flex-direction: column; overflow: hidden; }
.tip-h { display: flex; align-items: center; gap: 6px; padding: 7px 10px; border-bottom: 1px solid var(--bd2); background: var(--primary-l2); }
.tip-h b { font-size: 12px; }
.tip-h .sp { margin-left: auto; display: flex; gap: 6px; }
.tip-b { flex: 1; min-height: 0; overflow: auto; padding: 8px 10px; }
table.dx { width: 100%; border-collapse: collapse; font-size: 11.5px; }
table.dx th { text-align: left; color: var(--t3); font-weight: 600; font-size: 10.5px; padding: 2px 4px 4px; border-bottom: 1px solid var(--bd); }
table.dx td { padding: 3px 4px; border-bottom: 1px solid var(--bd2); }
table.dx .code { color: var(--primary); width: 88px; }
table.dx .x { color: var(--bad); cursor: pointer; width: 18px; text-align: center; }
textarea.tip-ta { width: 100%; height: 100%; min-height: 70px; resize: none; border: 0; outline: none; font: inherit; font-size: 12px; color: var(--t1); line-height: 1.6; }
.tip-foot { display: flex; align-items: center; gap: 8px; padding: 5px 10px; border-top: 1px solid var(--bd2); font-size: 10.5px; color: var(--t3); }
.tip-foot .r { margin-left: auto; }

.quick { position: fixed; right: 0; top: 50%; transform: translateY(-50%); width: 92px; background: #fff; border: 1px solid var(--bd); border-right: 0; border-radius: 10px 0 0 10px; box-shadow: -2px 0 10px rgba(18, 38, 45, .06); padding: 8px 6px; z-index: 40; }
.quick-item { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; height: 60px; margin-bottom: 5px; border: 1px solid transparent; border-radius: 8px; color: var(--t2); cursor: grab; user-select: none; transition: .12s; position: relative; }
.quick-item:last-child { margin-bottom: 0; }
.quick-item:hover { background: var(--primary-l2); border-color: var(--bd); }
.quick-item .ic { font-size: 20px; line-height: 1; color: var(--primary); }
.quick-item .tx { font-size: 11px; }
.quick-item.q-submit { background: var(--primary); color: #fff; }
.quick-item.q-submit .ic { color: #fff; }
.quick-item.drag { opacity: .35; }
.quick-item.drop-before:before { content: ""; position: absolute; left: 4px; right: 4px; top: -3px; height: 2px; background: var(--primary); border-radius: 2px; }

.tpl-pop { position: fixed; z-index: 60; background: #fff; border: 1px solid var(--bd); border-radius: 6px; box-shadow: 0 6px 20px rgba(18, 38, 45, .14); max-height: 204px; overflow: auto; min-width: 140px; }
.tpl-pop div { padding: 5px 9px; font-size: 12px; cursor: pointer; }
.tpl-pop div:hover, .tpl-pop div.hi { background: var(--primary-l); color: var(--primary); }
.filter-pop { position: fixed; z-index: 60; background: #fff; border: 1px solid var(--bd); border-radius: 7px; box-shadow: 0 6px 20px rgba(18, 38, 45, .14); padding: 8px; min-width: 150px; font-size: 12px; }
.filter-pop select, .filter-pop input { width: 100%; height: 26px; border: 1px solid var(--bd); border-radius: 5px; margin-bottom: 5px; padding: 0 6px; font-size: 11px; }
.filter-pop .row { display: flex; gap: 5px; }
.filter-pop .btn { flex: 1; }

.overlay { position: fixed; inset: 0; background: rgba(18, 38, 45, .32); z-index: 50; display: none; }
.overlay.show { display: block; }
.drawer { position: fixed; top: 0; right: 0; bottom: 0; width: 520px; max-width: 94vw; background: #fff; z-index: 51; box-shadow: -6px 0 24px rgba(18, 38, 45, .12); transform: translateX(102%); transition: transform .22s ease; display: flex; flex-direction: column; }
.drawer.show { transform: translateX(0); }
.drawer.rules-drawer { width: 460px; }
.drawer-h { height: 52px; flex: 0 0 52px; display: flex; align-items: center; padding: 0 16px; border-bottom: 1px solid var(--bd); }
.drawer-h b { font-size: 15px; }
.drawer-h .x { margin-left: auto; font-size: 18px; color: var(--t3); cursor: pointer; border: 0; background: none; }
.drawer-b { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px; }
.scan-top { display: flex; gap: 8px; margin-bottom: 12px; }
.scan-top input { flex: 1; height: 34px; border: 1px solid var(--bd); border-radius: 6px; padding: 0 10px; outline: none; }
.scan-top input:focus { border-color: var(--primary); }
.tabs { display: flex; gap: 6px; margin-bottom: 12px; border-bottom: 1px solid var(--bd2); }
.tab { padding: 7px 14px; font-size: 12px; color: var(--t3); cursor: pointer; border-bottom: 2px solid transparent; }
.tab.on { color: var(--primary); border-color: var(--primary); font-weight: 600; }
.person-row { display: flex; align-items: center; gap: 10px; padding: 10px; border: 1px solid var(--bd); border-radius: 8px; margin-bottom: 8px; cursor: pointer; transition: .12s; }
.person-row:hover { border-color: var(--primary); background: var(--primary-l2); }
.person-row .no { font-family: ui-monospace, Consolas, monospace; font-size: 12px; color: var(--primary); width: 88px; flex: 0 0 88px; }
.person-row .info { flex: 1; min-width: 0; }
.person-row .info b { font-size: 13px; }
.person-row .info div { font-size: 10.5px; color: var(--t3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.person-row .rt { text-align: right; font-size: 10.5px; color: var(--t3); }
table.plist { width: 100%; border-collapse: collapse; font-size: 11.5px; }
table.plist th { position: sticky; top: 0; background: #F7FAFB; padding: 6px; border-bottom: 1px solid var(--bd); text-align: left; color: var(--t2); font-size: 11px; z-index: 2; }
table.plist th .flt { color: var(--primary); cursor: pointer; }
table.plist td { padding: 6px; border-bottom: 1px solid var(--bd2); }
table.plist tr { cursor: pointer; }
table.plist tr:hover td { background: var(--primary-l2); }
.dept-sel { height: 30px; border: 1px solid var(--bd); border-radius: 6px; padding: 0 8px; font-size: 12px; margin-bottom: 10px; outline: none; }

.toasts { position: fixed; top: 66px; left: 50%; transform: translateX(-50%); z-index: 80; display: flex; flex-direction: column; gap: 7px; align-items: center; }
.toast { background: #12262D; color: #fff; padding: 8px 15px; border-radius: 7px; font-size: 12px; box-shadow: 0 4px 14px rgba(18, 38, 45, .2); animation: tin .2s ease; }
.toast.ok { background: var(--primary); }
.toast.bad { background: #A53127; }
@keyframes tin { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
.rules li { margin-bottom: 7px; font-size: 12px; color: var(--t2); }
.rules b { color: var(--t1); }
@media (max-height: 820px) { .tips-row { flex-basis: 158px; height: 158px; } .quick-item { height: 54px; } }
@media (max-height: 720px) { .tips-row { flex-basis: 128px; height: 128px; } .quick-item { height: 48px; } .quick-item .ic { font-size: 17px; } }
</style>
