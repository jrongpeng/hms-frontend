<template>
  <div class="page tat">
    <!-- 顶部操作条 -->
    <div class="tat-bar">
      <el-date-picker v-model="range" type="daterange" value-format="YYYY-MM-DD" range-separator="至"
        start-placeholder="开始日期" end-placeholder="结束日期" style="width:250px" :clearable="false"
        @change="refreshAll" />
      <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
        <el-button :icon="Download" @click="exportTab">导出</el-button>
      <el-button :icon="Download" @click="exportOverview">导出总览</el-button>
      <span class="bar-hint">
        统计区间 {{ range?.[0] }} ~ {{ range?.[1] }}
        <template v-if="quality.personCount"> · 覆盖 {{ quality.personCount }} 人</template>
      </span>
    </div>

    <!-- 全局 KPI -->
    <div class="tat-kpis">
      <div class="kpi hi">
        <span class="kv">{{ kpi.personCount || 0 }}</span>
        <span class="kl">区间体检人数</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.checked || 0 }}</span>
        <span class="kl">已到检</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.deptDone || 0 }}</span>
        <span class="kl">科室已完成</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.repGen || 0 }}</span>
        <span class="kl">报告已生成</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.repOut || 0 }}</span>
        <span class="kl">报告已发出</span>
      </div>
      <div class="kpi" :class="{ hot: (kpi.openTimeout || 0) > 0 }">
        <span class="kv">{{ kpi.openTimeout || 0 }}</span>
        <span class="kl">在途超时 <em class="kls">末日未完成</em></span>
      </div>
      <div class="kpi">
        <span class="kv">{{ dur(kpi.p50TotalMin) }}</span>
        <span class="kl">全流程中位 <em class="kls">开单→发出</em></span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.repOutRate || 0 }}%</span>
        <span class="kl">报告发出率 <em class="kls">已发/已生成</em></span>
      </div>
    </div>

    <el-tabs v-model="tab" class="tat-tabs" @tab-change="onTabChange">
      <!-- ============ 时效总览 ============ -->
      <el-tab-pane label="时效总览" name="overview">
        <div class="stg-grid">
          <div v-for="s in stages" :key="s.stage" class="stg" :class="{ warn: (s.overRate || 0) >= 30, off: !s.enabled }">
            <div class="stg-hd">
              <span class="stg-name">{{ s.stageName }}</span>
              <el-tag size="small" type="info" effect="plain">{{ s.targetMin }}′ 目标</el-tag>
            </div>
            <div class="stg-p50" :class="{ empty: !s.n }" :title="'P50 中位耗时'">{{ s.n ? dur(s.p50Min) : '无样本' }}</div>
            <div class="stg-sub">
              <span>均值 {{ dur(s.avgMin) }}</span>
              <span>P90 {{ dur(s.p90Min) }}</span>
              <span>最大 {{ dur(s.maxMin) }}</span>
            </div>
            <div class="stg-bar">
              <div class="bar-bg">
                <div class="bar-fg" :class="{ red: (s.overRate || 0) >= 30 }"
                  :style="{ width: Math.min(100, s.overRate || 0) + '%' }"></div>
              </div>
              <span class="bar-txt">超阈 {{ s.overCount || 0 }} 人 · {{ s.overRate || 0 }}%</span>
            </div>
            <div class="stg-ft">
              <span>样本 {{ s.n || 0 }} 人</span>
              <span v-if="s.missing">缺数据 {{ s.missing }}</span>
              <span v-if="s.estN" class="est">估算样本 {{ s.estN }}（未采到检时间）</span>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-hd">近 7 日流转</div>
          <div class="trend-wrap"><div class="trend">
            <div v-for="d in trendShow" :key="d.date" class="tr-col">
              <div class="tr-bars">
                <div class="tr-b b1" :style="{ height: barH(d.registered) + 'px' }"
                  :title="'登记 ' + d.registered + ' 人'"></div>
                <div class="tr-b b2" :style="{ height: barH(d.deptDone) + 'px' }"
                  :title="'科室完成 ' + d.deptDone + ' 人'"></div>
                <div class="tr-b b3" :style="{ height: barH(d.repGen) + 'px' }"
                  :title="'报告生成 ' + d.repGen + ' 人'"></div>
              </div>
              <div class="tr-x">{{ d.date.slice(5) }}</div>
              <div class="tr-n">{{ d.registered }}/{{ d.deptDone }}/{{ d.repGen }}</div>
            </div>
          </div>
          </div>
          <div class="trend-legend">
            <span class="lg"><i class="dot d1"></i>登记</span>
            <span class="lg"><i class="dot d2"></i>科室完成</span>
            <span class="lg"><i class="dot d3"></i>报告生成</span>
          </div>
        </div>

        <el-alert v-if="qualityNote" type="info" :closable="false" class="q-note">
          <template #title>数据完整度：{{ qualityNote }}</template>
        </el-alert>
      </el-tab-pane>

      <!-- ============ 科室工作量 ============ -->
      <el-tab-pane label="科室工作量" name="dept">
        <div class="panel">
          <div class="panel-hd">
            各科室录结果工作量（按人次降序）
            <span class="hd-sub">共 {{ deptRows.length }} 个科室</span>
          </div>
          <el-table :data="deptRows" size="small" border stripe max-height="calc(100vh - 340px)">
            <el-table-column type="index" label="#" width="44" align="center" />
            <el-table-column prop="deptName" label="科室" min-width="90" show-overflow-tooltip />
            <el-table-column prop="persons" label="人次" width="72" align="right" sortable />
            <el-table-column prop="items" label="条目" width="88" align="right" sortable>
              <template #default="{ row }">
                <div>{{ row.items }}</div>
                <div class="cell-sub">均 {{ row.avgItems }}/人</div>
              </template>
            </el-table-column>
            <el-table-column label="异常/阳性" width="88" align="right">
              <template #default="{ row }">
                <div :class="{ red: row.abnormalCnt > 0 }">{{ row.abnormalCnt }}</div>
                <div class="cell-sub" :class="{ red: row.positiveCnt > 0 }">阳 {{ row.positiveCnt }}</div>
              </template>
            </el-table-column>
            <el-table-column label="平均完成" width="84" align="right">
              <template #default="{ row }">{{ dur(row.avgMin) }}</template>
            </el-table-column>
            <el-table-column label="首条 → 末条（跨度）" min-width="128">
              <template #default="{ row }">
                <div class="mono">{{ (row.firstAt || '').slice(5, 16) || '—' }}</div>
                <div class="cell-sub mono">→ {{ (row.lastAt || '').slice(5, 16) || '—' }} · {{ dur(row.spanMin) }}</div>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- ============ 超时预警 ============ -->
      <el-tab-pane label="超时预警" name="timeout">
        <div class="panel">
          <div class="tz-bar">
            <el-date-picker v-model="tzDate" type="date" value-format="YYYY-MM-DD" placeholder="日期"
              style="width:148px" :clearable="false" @change="loadTimeout" />
            <el-select v-model="tzStage" placeholder="全部阶段" style="width:160px" clearable @change="loadTimeout">
              <el-option v-for="s in stages" :key="s.stage" :label="s.stageName" :value="s.stage" />
            </el-select>
            <el-radio-group v-model="tzScope" @change="loadTimeout">
              <el-radio-button value="open">在途</el-radio-button>
              <el-radio-button value="all">全部（含已完成）</el-radio-button>
            </el-radio-group>
            <span class="tz-stat">
              共 <b>{{ tzSummary.total || 0 }}</b> 条，超目标 <b class="warn-txt">{{ tzSummary.overTarget || 0 }}</b>，
              超警戒 <b class="red">{{ tzSummary.overWarn || 0 }}</b>
            </span>
          </div>
          <el-table :data="tzRows" size="small" border stripe max-height="calc(100vh - 380px)">
            <el-table-column type="index" label="#" width="36" align="center" />
            <el-table-column label="体检号 / 姓名" min-width="132">
              <template #default="{ row }">
                <div class="mono">{{ row.peNo }}</div>
                <div class="cell-sub">{{ row.name }} · {{ row.done ? '已完成' : '在途' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="滞留阶段" width="86">
              <template #default="{ row }">
                <el-tooltip :content="row.stageName" placement="top">
                  <el-tag size="small" effect="plain">{{ row.stage }}</el-tag>
                </el-tooltip>
                <span class="cell-inline">{{ row.stageName }}</span>
              </template>
            </el-table-column>
            <el-table-column label="进入时间" width="104">
              <template #default="{ row }"><span class="mono">{{ (row.startAt || '').slice(5, 16) || '—' }}</span></template>
            </el-table-column>
            <el-table-column label="已耗时 / 目标" width="104" align="right">
              <template #default="{ row }">
                <div :class="{ red: row.level >= 2, orange: row.level === 1 }">{{ dur(row.elapsedMin) }}</div>
                <div class="cell-sub">目标 {{ row.targetMin }}′</div>
              </template>
            </el-table-column>
            <el-table-column label="超出" width="76" align="right">
              <template #default="{ row }">
                <span :class="{ red: row.overMin > 0 }">{{ row.overMin > 0 ? dur(row.overMin) : '—' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="等级" width="74" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.level >= 2" type="danger" size="small" effect="dark">超警戒</el-tag>
                <el-tag v-else-if="row.level === 1" type="warning" size="small">超目标</el-tag>
                <el-tag v-else type="success" size="small" effect="plain">正常</el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- ============ 报告抽检 ============ -->
      <el-tab-pane label="报告抽检" name="sample">
        <div class="sm-kpis">
          <div class="kpi">
            <span class="kv">{{ smStats.total || 0 }}</span>
            <span class="kl">抽检份数（{{ smDate }}）</span>
          </div>
          <div class="kpi">
            <span class="kv">{{ smStats.reportTotal || 0 }}</span>
            <span class="kl">当日报告总数</span>
          </div>
          <div class="kpi">
            <span class="kv">{{ smStats.ratio || 0 }}%</span>
            <span class="kl">抽检比例</span>
          </div>
          <div class="kpi">
            <span class="kv">{{ smStats.pass || 0 }}</span>
            <span class="kl">通过</span>
          </div>
          <div class="kpi" :class="{ hot: (smStats.fail || 0) > 0 }">
            <span class="kv">{{ smStats.fail || 0 }}</span>
            <span class="kl">不通过</span>
          </div>
          <div class="kpi">
            <span class="kv">{{ smStats.pending || 0 }}</span>
            <span class="kl">待判定</span>
          </div>
        </div>

        <div class="sm-bar">
          <el-date-picker v-model="smDate" type="date" value-format="YYYY-MM-DD" placeholder="抽检日期"
            style="width:148px" :clearable="false" @change="reloadSample" />
          <el-input-number v-model="smRatio" :min="0.1" :max="100" :step="0.5" :precision="1"
            style="width:120px" controls-position="right" />
          <span class="unit">% 比例</span>
          <el-button type="primary" :icon="MagicStick" :loading="smBusy" @click="doAutoSample">按比例抽样</el-button>
          <el-button :icon="Plus" @click="openAdd">手工添加</el-button>
          <el-select v-model="smJudge" placeholder="判定状态" style="width:130px" clearable @change="reloadSample">
            <el-option label="待判定" :value="0" />
            <el-option label="通过" :value="1" />
            <el-option label="不通过" :value="2" />
          </el-select>
          <el-input v-model="smKeyword" placeholder="单号 / 体检号 / 姓名" style="width:200px" clearable
            @keyup.enter="reloadSample" @clear="reloadSample" />
        </div>

        <ProTable ref="smTable" :columns="smColumns" :fetch="fetchSample" actions :action-width="150"
          storage-key="hms-cols-tat-sample" page-code="/tat/sample" hide-export @load-error="onLoadError">
          <template #col-judge="{ row }">
            <el-tag v-if="row.judge === 1" type="success" size="small">通过</el-tag>
            <el-tag v-else-if="row.judge === 2" type="danger" size="small">不通过</el-tag>
            <el-tag v-else type="info" size="small" effect="plain">待判定</el-tag>
          </template>
          <template #col-source="{ row }">
            <span class="muted">{{ row.source === 'auto' ? '自动' : '手工' }}</span>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" size="small" @click="openJudge(row)">
              {{ row.judge === 0 ? '判定' : '改判' }}
            </el-button>
            <el-button link type="danger" size="small" @click="delSample(row)">删除</el-button>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 阈值配置 ============ -->
      <el-tab-pane label="阈值配置" name="config">
        <div class="panel">
          <div class="panel-hd">
            五段时效阈值（分钟）
            <span class="hd-sub">目标 = 计入超阈的界限；警戒 = 再超即标红</span>
          </div>
          <el-table :data="cfgRows" size="small" border>
            <el-table-column prop="stageCode" label="阶段" width="48" align="center" />
            <el-table-column prop="stageName" label="名称" min-width="100" />
            <el-table-column label="目标（分钟）" width="124">
              <template #default="{ row }">
                <el-input-number v-model="row.targetMin" :min="0" :max="100000" :step="10" size="small"
                  controls-position="right" style="width:104px" />
              </template>
            </el-table-column>
            <el-table-column label="警戒（分钟）" width="124">
              <template #default="{ row }">
                <el-input-number v-model="row.warnMin" :min="0" :max="200000" :step="10" size="small"
                  controls-position="right" style="width:104px" />
              </template>
            </el-table-column>
            <el-table-column label="启用" width="58" align="center">
              <template #default="{ row }">
                <el-switch v-model="row.enabled" :active-value="1" :inactive-value="0" />
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="口径说明" min-width="132" show-overflow-tooltip />
          </el-table>
          <div class="cfg-ft">
            <el-button type="primary" :icon="Check" :loading="cfgBusy" @click="saveCfg">保存阈值</el-button>
            <el-button :icon="RefreshLeft" @click="loadCfg">重置</el-button>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 判定弹窗 -->
    <el-dialog v-model="judgeDialog" title="抽检判定" width="470px" append-to-body>
      <div class="jd-info">
        <span class="mono">{{ cur.peNo }}</span>
        <span>{{ cur.personName }}</span>
        <span class="muted">{{ cur.unitName || '—' }}</span>
      </div>
      <el-form label-width="88px">
        <el-form-item label="判定结论">
          <el-radio-group v-model="judgeForm.judge">
            <el-radio :value="1">通过</el-radio>
            <el-radio :value="2">不通过</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="judgeForm.judge === 2" label="问题类型">
          <el-select v-model="judgeForm.issueType" placeholder="选择问题类型" style="width:100%" clearable>
            <el-option v-for="t in issueTypes" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="judgeForm.judge === 2" label="问题描述">
          <el-input v-model="judgeForm.issueDesc" type="textarea" :rows="3" maxlength="200" show-word-limit
            placeholder="写清哪一项与事实/规范不符" />
        </el-form-item>
        <el-form-item label="抽检人">
          <el-input v-model="judgeForm.checker" placeholder="默认当前登录人" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="judgeDialog = false">取消</el-button>
        <el-button type="primary" :loading="judgeBusy" @click="submitJudge">保存判定</el-button>
      </template>
    </el-dialog>

    <!-- 手工添加弹窗 -->
    <el-dialog v-model="addDialog" title="手工添加抽检" width="470px" append-to-body>
      <el-form label-width="88px">
        <el-form-item label="体检号">
          <el-input v-model="addForm.peNo" placeholder="如 TJ202612200001" />
        </el-form-item>
        <el-form-item label="报告号">
          <el-input v-model="addForm.reportNo" placeholder="可留空" />
        </el-form-item>
        <el-form-item label="抽检日期">
          <el-date-picker v-model="addForm.sampleDate" type="date" value-format="YYYY-MM-DD" style="width:100%" />
        </el-form-item>
        <el-form-item label="抽检人">
          <el-input v-model="addForm.checker" placeholder="默认当前登录人" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addDialog = false">取消</el-button>
        <el-button type="primary" :loading="addBusy" @click="submitAdd">添加</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, Download, MagicStick, Plus, Check, RefreshLeft } from '@element-plus/icons-vue'
import ProTable from '@/components/ProTable.vue'
import { tatApi } from '@/api'

const tab = ref('overview')
const range = ref([shiftDay(-6), today()])
const kpi = ref({})
const stages = ref([])
const trend = ref([])
const quality = ref({})
const deptRows = ref([])

const tzDate = ref(range.value[1])
const tzStage = ref('')
const tzScope = ref('open')
const tzRows = ref([])
const tzSummary = ref({})

const smDate = ref(range.value[1])
const smRatio = ref(10)
const smJudge = ref(null)
const smKeyword = ref('')
const smStats = ref({})
const smBusy = ref(false)
const smTable = ref(null)
/* 顶部「导出」：标本状态只导当前页 */
function exportTab () {
  if (smTable.value && smTable.value.doExport) smTable.value.doExport()
  else ElMessage.warning('表格还没准备好')
}

const cfgRows = ref([])
const cfgBusy = ref(false)

const judgeDialog = ref(false)
const judgeBusy = ref(false)
const cur = ref({})
const judgeForm = reactive({ judge: 1, issueType: '', issueDesc: '', checker: '' })

const addDialog = ref(false)
const addBusy = ref(false)
const addForm = reactive({ peNo: '', reportNo: '', sampleDate: today(), checker: '' })

const issueTypes = ['结论与项目不符', '漏项/少项', '数值超参考范围未提示', '阳性未汇总', '建议不当', '排版/打印错误', '其他']

const qualityNote = computed(() => {
  const q = quality.value
  if (!q.personCount) return ''
  const parts = []
  parts.push(`登记 ${q.hasRegTime || 0}`)
  parts.push(`科室完成 ${q.hasDeptDone || 0}`)
  parts.push(`报告生成 ${q.hasRepGen || 0}`)
  parts.push(`报告发出 ${q.hasRepOut || 0}`)
  if (!q.hasCheckin && !q.hasQueueCheckin) parts.push('到检时间未采集（S1/S2 暂无真实样本）')
  return parts.join(' · ')
})

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function shiftDay(n, base) {
  const b = base || today()
  const d = new Date(b.replace(/-/g, '/') + ' 00:00:00')
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 分钟 → 人类可读时长；0 视为未采集显示「—」 */
function dur(min) {
  const m = Math.round(Number(min) || 0)
  if (m <= 0) return '—'
  if (m < 60) return m + '分'
  if (m < 1440) return Math.floor(m / 60) + '时' + (m % 60) + '分'
  return Math.floor(m / 1440) + '天' + Math.floor((m % 1440) / 60) + '时'
}

const trendShow = computed(() => (trend.value || []).slice(-14))

function barH(v) {
  const max = Math.max(1, ...trendShow.value.map((d) => Math.max(d.registered || 0, d.deptDone || 0, d.repGen || 0)))
  return Math.max(2, Math.round(((Number(v) || 0) / max) * 96))
}

async function loadSummary() {
  try {
    const r = await tatApi.summary({ startDate: range.value?.[0], endDate: range.value?.[1] })
    const d = r || {}
    kpi.value = d.kpi || {}
    stages.value = d.stages || []
    quality.value = d.dataQuality || {}
  } catch (e) {
    ElMessage.error('TAT 总览加载失败：' + (e?.message || e))
  }
}

async function loadTrend() {
  try {
    const r = await tatApi.trend({ startDate: range.value?.[0], endDate: range.value?.[1] })
    trend.value = r || []
  } catch (e) {
    trend.value = []
  }
}

async function loadDept() {
  try {
    const r = await tatApi.dept({ startDate: range.value?.[0], endDate: range.value?.[1] })
    deptRows.value = r || []
  } catch (e) {
    deptRows.value = []
  }
}

async function loadTimeout() {
  try {
    const r = await tatApi.timeout({ date: tzDate.value, stage: tzStage.value || undefined, scope: tzScope.value })
    tzSummary.value = r || {}
    tzRows.value = r?.list || []
  } catch (e) {
    tzSummary.value = {}
    tzRows.value = []
  }
}

async function loadSampleStats() {
  try {
    const r = await tatApi.sampleStats({ date: smDate.value })
    smStats.value = r || {}
  } catch (e) {
    smStats.value = {}
  }
}

async function loadCfg() {
  try {
    const r = await tatApi.config()
    cfgRows.value = r || []
  } catch (e) {
    cfgRows.value = []
  }
}

function reloadSample() {
  loadSampleStats()
  smTable.value?.load && smTable.value.load()
}

async function refreshAll() {
  await Promise.all([loadSummary(), loadTrend()])
  if (tab.value === 'dept') loadDept()
  if (tab.value === 'timeout') loadTimeout()
  if (tab.value === 'sample') reloadSample()
  if (tab.value === 'config') loadCfg()
}

function onTabChange(name) {
  if (name === 'dept' && !deptRows.value.length) loadDept()
  if (name === 'timeout') { if (tzDate.value === today()) tzDate.value = range.value?.[1] || today(); if (!tzRows.value.length) loadTimeout() }
  if (name === 'sample') { if (smDate.value === today()) smDate.value = range.value?.[1] || today(); reloadSample() }
  if (name === 'config' && !cfgRows.value.length) loadCfg()
}

// ---------- 科室工作量 ----------
// 科室量小（几十行），直接全量展示，不接 ProTable 的服务端分页
// ---------- 抽检 ----------
const smColumns = [
  { prop: 'sampleNo', label: '抽检单号', width: 150 },
  { prop: 'peNo', label: '体检号', width: 140 },
  { prop: 'personName', label: '姓名', width: 96 },
  { prop: 'unitName', label: '单位', minWidth: 180, showOverflowTooltip: true, defaultHidden: true },
  { prop: 'judge', label: '判定', width: 90, align: 'center' },
  { prop: 'issueType', label: '问题类型', width: 150, defaultHidden: true },
  { prop: 'issueDesc', label: '问题描述', minWidth: 200, showOverflowTooltip: true, defaultHidden: true },
  { prop: 'source', label: '来源', width: 76, align: 'center' },
  { prop: 'checker', label: '抽检人', width: 100, defaultHidden: true },
  { prop: 'createdAt', label: '抽样时间', width: 150, defaultHidden: true }
]

async function fetchSample(params) {
  const r = await tatApi.samplePage({
    date: smDate.value || undefined,
    keyword: smKeyword.value || undefined,
    judge: smJudge.value === null || smJudge.value === '' ? undefined : smJudge.value,
    page: params.page,
    size: params.size
  })
  return { list: r?.list || [], total: r?.total || 0 }
}

async function doAutoSample() {
  if (!smDate.value) return ElMessage.warning('请先选择抽检日期')
  smBusy.value = true
  try {
    const r = await tatApi.sampleAuto({ date: smDate.value, ratio: (smRatio.value || 10) / 100, limit: 200 })
    const d = r || {}
    ElMessage.success(`从 ${d.candidates || 0} 份报告里抽出 ${d.created || 0} 份`)
    reloadSample()
  } catch (e) {
    ElMessage.error('抽样失败：' + (e?.message || e))
  } finally {
    smBusy.value = false
  }
}

function openAdd() {
  addForm.peNo = ''
  addForm.reportNo = ''
  addForm.sampleDate = smDate.value || today()
  addForm.checker = ''
  addDialog.value = true
}

async function submitAdd() {
  if (!addForm.peNo.trim()) return ElMessage.warning('请填写体检号')
  addBusy.value = true
  try {
    await tatApi.sampleAdd({ ...addForm })
    ElMessage.success('已添加')
    addDialog.value = false
    reloadSample()
  } catch (e) {
    ElMessage.error('添加失败：' + (e?.message || e))
  } finally {
    addBusy.value = false
  }
}

function openJudge(row) {
  cur.value = row
  judgeForm.judge = row.judge === 2 ? 2 : 1
  judgeForm.issueType = row.issueType || ''
  judgeForm.issueDesc = row.issueDesc || ''
  judgeForm.checker = row.checker || ''
  judgeDialog.value = true
}

async function submitJudge() {
  if (judgeForm.judge === 2 && !judgeForm.issueType) return ElMessage.warning('不通过请选择问题类型')
  judgeBusy.value = true
  try {
    await tatApi.sampleJudge(cur.value.id, { ...judgeForm })
    ElMessage.success('判定已保存')
    judgeDialog.value = false
    reloadSample()
  } catch (e) {
    ElMessage.error('保存失败：' + (e?.message || e))
  } finally {
    judgeBusy.value = false
  }
}

async function delSample(row) {
  try {
    await ElMessageBox.confirm(`确定删除抽检记录 ${row.sampleNo}？`, '删除抽检', { type: 'warning' })
  } catch (e) {
    return
  }
  try {
    await tatApi.sampleDel(row.id)
    ElMessage.success('已删除')
    reloadSample()
  } catch (e) {
    ElMessage.error('删除失败：' + (e?.message || e))
  }
}

// ---------- 阈值 ----------
async function saveCfg() {
  cfgBusy.value = true
  try {
    const payload = cfgRows.value.map((r) => ({
      stageCode: r.stageCode,
      stageName: r.stageName,
      targetMin: r.targetMin,
      warnMin: r.warnMin,
      sortNo: r.sortNo,
      enabled: r.enabled
    }))
    const r = await tatApi.saveConfig(payload)
    cfgRows.value = r || cfgRows.value
    ElMessage.success('阈值已保存')
    loadSummary()
  } catch (e) {
    ElMessage.error('保存失败：' + (e?.message || e))
  } finally {
    cfgBusy.value = false
  }
}

function onLoadError(msg) {
  ElMessage.error('列表加载失败：' + (msg || ''))
}

function exportOverview() {
  const head = ['阶段', '名称', '目标(分)', '样本数', '均值(分)', 'P50(分)', 'P90(分)', '最大(分)', '超阈人数', '超阈率(%)']
  const lines = [head.join(',')]
  stages.value.forEach((s) => {
    lines.push([s.stage, s.stageName, s.targetMin, s.n, s.avgMin, s.p50Min, s.p90Min, s.maxMin, s.overCount, s.overRate].join(','))
  })
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `TAT总览_${range.value?.[0]}_${range.value?.[1]}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

onMounted(() => {
  loadSummary()
  loadTrend()
})
</script>

<style scoped>
.tat { display: flex; flex-direction: column; gap: 12px; padding: 14px 16px 20px; }
.tat-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.tat-bar > * { flex: 0 0 auto; }
.bar-hint { font-size: 12px; color: #6b7280; margin-left: 4px; }

.tat-kpis, .sm-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
  gap: 10px;
}
.kpi {
  background: #fff;
  border: 1px solid #e6e8eb;
  border-radius: 10px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.kpi .kv { font-size: 20px; font-weight: 700; color: #111827; line-height: 1.2; }
.kpi .kls { font-style: normal; font-weight: 400; color: #9ca3af; font-size: 10px; }
.kpi .kl { font-size: 11.5px; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kpi.hi { border-color: #0f766e55; background: #f2fbf9; }
.kpi.hi .kv { color: #0f766e; }
.kpi.hot { border-color: #dd4a3a55; background: #fef5f4; }
.kpi.hot .kv { color: #dd4a3a; }

.tat-tabs { background: transparent; }
:deep(.tat-tabs .el-tabs__header) { margin-bottom: 10px; }

.stg-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(238px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
.stg {
  background: #fff;
  border: 1px solid #e6e8eb;
  border-radius: 10px;
  padding: 11px 13px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.stg.warn { border-color: #f0b1a8; background: #fffafa; }
.stg.off { opacity: .55; }
.stg-hd { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.stg-name { font-size: 13px; font-weight: 600; color: #111827; }
.stg-p50 { font-size: 22px; font-weight: 700; color: #0f766e; line-height: 1.15; }
.stg-p50.empty { font-size: 14px; font-weight: 500; color: #9ca3af; }
.stg.warn .stg-p50 { color: #dd4a3a; }
.stg-sub { display: flex; gap: 10px; font-size: 11.5px; color: #6b7280; flex-wrap: wrap; }
.stg-bar { display: flex; align-items: center; gap: 8px; }
.bar-bg { flex: 1; height: 6px; background: #f1f2f4; border-radius: 4px; overflow: hidden; }
.bar-fg { height: 100%; background: #0f766e; border-radius: 4px; }
.bar-fg.red { background: #dd4a3a; }
.bar-txt { font-size: 11.5px; color: #6b7280; white-space: nowrap; }
.stg-ft { display: flex; gap: 10px; font-size: 11.5px; color: #9ca3af; flex-wrap: wrap; }
.stg-ft .est { color: #b45309; }

.panel {
  background: #fff;
  border: 1px solid #e6e8eb;
  border-radius: 10px;
  padding: 12px 14px 14px;
  margin-bottom: 12px;
}
.panel-hd {
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  margin-bottom: 10px;
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.panel-hd .hd-sub { font-weight: 400; font-size: 11.5px; color: #9ca3af; }

.trend-wrap { overflow-x: auto; overflow-y: hidden; }
.trend { display: flex; align-items: flex-end; gap: 6px; padding: 4px 2px 0; min-height: 130px; min-width: max-content; }
.tr-col { flex: 0 0 46px; width: 46px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.tr-bars { display: flex; align-items: flex-end; gap: 2px; height: 100px; }
.tr-b { width: 8px; border-radius: 3px 3px 0 0; background: #94a3b8; }
.tr-b.b1 { background: #93c5fd; }
.tr-b.b2 { background: #0f766e; }
.tr-b.b3 { background: #f59e0b; }
.tr-x { font-size: 11px; color: #6b7280; }
.tr-n { font-size: 10.5px; color: #9ca3af; white-space: nowrap; }
.trend-legend { display: flex; gap: 14px; margin-top: 8px; font-size: 11.5px; color: #6b7280; }
.trend-legend .dot { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 4px; }
.trend-legend .dot.d1 { background: #93c5fd; }
.trend-legend .dot.d2 { background: #0f766e; }
.trend-legend .dot.d3 { background: #f59e0b; }

.q-note { margin-top: 2px; }

.tz-bar, .sm-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.tz-bar > *, .sm-bar > * { flex: 0 0 auto; }
.tz-stat { font-size: 12px; color: #6b7280; margin-left: 4px; }
.tz-stat b { color: #111827; }
.tz-stat .warn-txt { color: #b45309; }
.tz-stat .red { color: #dd4a3a; margin-left: 2px; }
.unit { font-size: 12px; color: #6b7280; margin-left: -4px; }

.cell-sub { font-size: 10.5px; color: #9ca3af; line-height: 1.35; }
.cell-inline { font-size: 10.5px; color: #6b7280; margin-left: 4px; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.muted { color: #9ca3af; }
.sep { color: #cbd5e1; margin: 0 4px; }
.red { color: #dd4a3a; }
.orange { color: #b45309; }

.cfg-ft { display: flex; gap: 8px; margin-top: 12px; }
.jd-info {
  display: flex;
  gap: 10px;
  align-items: baseline;
  padding: 8px 10px;
  background: #f8fafc;
  border-radius: 8px;
  margin-bottom: 12px;
  font-size: 13px;
}
</style>
