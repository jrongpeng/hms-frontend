<template>
  <div class="biz-page">
    <!-- 4 格 KPI：C 端到底带来了什么 -->
    <div class="kpi-row">
      <div class="kpi" @click="tab = 'member'; loadMembers()">
        <div class="kpi-t">电子会员卡</div>
        <div class="kpi-v">{{ ov.memberTotal || 0 }}</div>
        <div class="kpi-s">有效 {{ ov.memberActive || 0 }} · 已到期 {{ ov.memberExpired || 0 }} · 本月新增 {{ ov.memberNewThisMonth || 0 }}</div>
      </div>
      <div class="kpi" @click="tab = 'member'; loadMembers()">
        <div class="kpi-t">积分结余</div>
        <div class="kpi-v">{{ ov.pointBalance || 0 }}</div>
        <div class="kpi-s">累计发放 {{ ov.pointIssued || 0 }} · 已使用 {{ ov.pointUsed || 0 }}</div>
      </div>
      <div class="kpi" @click="tab = 'quiz'; loadQuiz()">
        <div class="kpi-t">健康问卷</div>
        <div class="kpi-v">{{ ov.quizTotal || 0 }}</div>
        <div class="kpi-s">今日 {{ ov.quizToday || 0 }} 份 · 推荐后已预约 {{ ov.quizConverted || 0 }} 人</div>
      </div>
      <div class="kpi" :class="{ warn: convRate < 20 }">
        <div class="kpi-t">推荐转化率</div>
        <div class="kpi-v">{{ convRate }}<i>%</i></div>
        <div class="kpi-s">已预约 {{ ov.quizConverted || 0 }} / 问卷 {{ ov.quizTotal || 0 }}</div>
      </div>
    </div>

    <section class="biz-card">
      <div class="list-toolbar">
        <el-radio-group v-model="tab" size="small" @change="onTab">
          <el-radio-button label="member">会员卡台账</el-radio-button>
          <el-radio-button label="quiz">问卷台账</el-radio-button>
          <el-radio-button label="dist">等级与推荐分布</el-radio-button>
          <el-radio-button label="content">C 端内容</el-radio-button>
        </el-radio-group>

        <el-input v-if="tab === 'member'" v-model="kw" class="kw" clearable placeholder="会员号 / 体检号 / 姓名"
          @keyup.enter="loadMembers()" />
        <el-select v-if="tab === 'member'" v-model="level" class="sel-year" @change="loadMembers()">
          <el-option label="全部等级" value="ALL" />
          <el-option label="白银会员" value="SILVER" />
          <el-option label="黄金会员" value="GOLD" />
          <el-option label="铂金会员" value="PLATINUM" />
          <el-option label="钻石会员" value="DIAMOND" />
        </el-select>

        <div class="bar-right">
          <el-button :icon="Download" @click="exportTab">导出</el-button>
          <el-button :icon="Refresh" @click="onTab">刷新</el-button>
        </div>
      </div>

      <!-- 一、会员卡台账 -->
      <div v-show="tab === 'member'" class="list-table">
        <div class="sum">
          一个体检号一张卡，积分按到检与评价发放（<b>{{ ov.pointRule || '到检 +100 / 评价 +20' }}</b>）。
          共 {{ members.total || 0 }} 张卡，当前展示 {{ (members.rows || []).length }} 张。
          <span v-if="members.errMsg" class="warn-t">加载失败：{{ members.errMsg }}</span>
        </div>
        <div class="tbl">
          <el-table :data="members.rows" v-loading="loading" size="small" border height="100%"
            empty-text="还没有会员卡（C 端首次打开会员卡会自动建卡）">
            <el-table-column prop="memberNo" label="会员号" width="104" class-name="nowrap" />
            <el-table-column prop="nameMasked" label="姓名" width="72" />
            <el-table-column label="性别 / 年龄" width="84" align="center">
              <template #default="{ row }">{{ (row.sexName || '-') + ' · ' + (row.age || '-') }}</template>
            </el-table-column>
            <el-table-column label="手机" width="112" class-name="nowrap">
              <template #default="{ row }">{{ row.phoneMasked || '-' }}</template>
            </el-table-column>
            <el-table-column label="等级" width="86" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="LEVEL_TAG[row.level] || 'info'" disable-transitions>{{ row.levelName }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="积分（可用 / 累计）" width="126" align="right">
              <template #default="{ row }">
                <b class="ok-t">{{ row.points }}</b><span class="muted"> / {{ row.pointsTotal }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="visitCount" label="到检" width="62" align="center" />
            <el-table-column prop="lastVisit" label="最近到检" width="96" class-name="nowrap" />
            <el-table-column label="有效期至" width="100" class-name="nowrap">
              <template #default="{ row }">
                <span :class="row.cardState === 'EXPIRED' ? 'warn-t' : ''">{{ row.expireDate }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="78" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openPoints(row)">积分明细</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <el-pagination class="pager" size="small" layout="total, prev, pager, next" :total="Number(members.total) || 0"
          :page-size="members.size || 20" :current-page="members.page || 1" @current-change="onPage" />
      </div>

      <!-- 二、问卷台账 -->
      <div v-show="tab === 'quiz'" class="list-table">
        <div class="sum">
          问卷答案直接决定推荐，是「客户到底想查什么」的一手数据。共 {{ quiz.total || 0 }} 份，
          推荐后已预约 {{ ov.quizConverted || 0 }} 人（按问卷时间之后是否有新订单判定）。
          <span v-if="quiz.errMsg" class="warn-t">加载失败：{{ quiz.errMsg }}</span>
        </div>
        <div class="tbl">
          <el-table :data="quiz.rows" v-loading="loading" size="small" border height="100%"
            empty-text="还没有问卷提交">
            <el-table-column prop="time" label="提交时间" width="110" class-name="nowrap" />
            <el-table-column prop="peNo" label="体检号" width="126" class-name="nowrap" />
            <el-table-column prop="purposeName" label="目的" width="102" show-overflow-tooltip />
            <el-table-column prop="ageName" label="年龄段" width="82" />
            <el-table-column prop="chronicName" label="既往" min-width="104" show-overflow-tooltip />
            <el-table-column prop="focusName" label="关注点" min-width="118" show-overflow-tooltip />
            <el-table-column prop="budgetName" label="预算" width="94" />
            <el-table-column prop="topPkgName" label="首选推荐" min-width="160" show-overflow-tooltip>
              <template #default="{ row }">
                <el-tooltip :content="'推荐前三：' + (row.topNames || '-')" placement="top" :show-after="200">
                  <span>{{ row.topPkgName || '-' }}</span>
                </el-tooltip>
              </template>
            </el-table-column>
            <el-table-column label="转化" width="76" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="Number(row.converted) > 0 ? 'success' : 'info'" disable-transitions>
                  {{ row.convertedName }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <el-pagination class="pager" size="small" layout="total, prev, pager, next" :total="Number(quiz.total) || 0"
          :page-size="quiz.size || 20" :current-page="quiz.page || 1" @current-change="onQuizPage" />
      </div>

      <!-- 三、分布 -->
      <div v-show="tab === 'dist'" class="dist-wrap">
        <div class="dist-col">
          <div class="dist-t">会员等级分布</div>
          <el-table :data="ov.levelDist || []" size="small" border empty-text="暂无会员">
            <el-table-column prop="levelName" label="等级" min-width="110" />
            <el-table-column prop="cnt" label="人数" width="90" align="right" />
            <el-table-column label="占比" width="90" align="right">
              <template #default="{ row }">{{ pct(row.cnt, ov.memberTotal) }}%</template>
            </el-table-column>
          </el-table>
        </div>
        <div class="dist-col">
          <div class="dist-t">问卷推荐首选 TOP5</div>
          <el-table :data="ov.topPackages || []" size="small" border empty-text="暂无问卷">
            <el-table-column prop="name" label="套餐" min-width="180" show-overflow-tooltip />
            <el-table-column prop="cnt" label="被推荐次数" width="110" align="right" />
          </el-table>
        </div>
        <div class="dist-col">
          <div class="dist-t">积分 TOP5 会员</div>
          <el-table :data="ov.topMembers || []" size="small" border empty-text="暂无会员">
            <el-table-column prop="memberNo" label="会员号" width="112" class-name="nowrap" />
            <el-table-column prop="nameMasked" label="姓名" width="80" />
            <el-table-column prop="levelName" label="等级" width="96" />
            <el-table-column prop="pointsTotal" label="累计积分" width="96" align="right" />
          </el-table>
        </div>
      </div>
    </section>

    <!-- 四、C 端内容（改完立即生效，不用重启后端） -->
    <section v-show="tab === 'content'" class="biz-card content-card">
      <div class="sum">
        C 端（小程序 / 公众号 H5 / 独立 H5）上展示的文案在这里改，<b>保存即生效</b>。
        当前科普来源：<b :class="faqSource === 'param' ? 'ok-t' : 'muted'">
          {{ faqSource === 'param' ? '自定义口径' : '内置默认' }}（{{ faqTotal }} 条）</b>
      </div>
      <div class="content-grid">
        <div class="content-col">
          <div class="dist-t">检前须知文案（参数 c.precheck.tips）</div>
          <el-input v-model="content.tips" type="textarea" :rows="6"
            placeholder="留空则回落到内置默认文案" />
          <div class="muted">C 端「检前须知」标题下的一段说明；固定的 6 条注意事项始终展示。</div>
        </div>
        <div class="content-col">
          <div class="dist-t">常见异常科普（参数 c.faq.items，JSON 数组）</div>
          <el-input v-model="content.faq" type="textarea" :rows="10"
            placeholder='[{"q":"标题","a":"说明"}]' />
          <div class="muted">
            格式 <code>[{"q":"标题","a":"说明"}]</code>，正文可写 <code>&lt;i&gt;下一步：&lt;/i&gt;</code> 强调异常项口径；
            留空则回落内置 8 条（页面不会空白）。
          </div>
        </div>
      </div>
      <div class="content-actions">
        <el-button :icon="Refresh" @click="loadContent">重新读取</el-button>
        <el-button :icon="MagicStick" @click="fillFaq">把当前口径贴进编辑框</el-button>
        <el-button type="primary" :loading="contentSaving" @click="saveContent">保存并生效</el-button>
      </div>
    </section>

    <!-- 积分明细抽屉 -->
    <el-drawer v-model="pointDrawer" title="积分明细" size="600px" :destroy-on-close="true">
      <div class="dr">
        <div class="dr-tip">
          会员 <b>{{ cur.memberNo }}</b> · {{ cur.nameMasked }} · {{ cur.levelName }} ·
          可用 <b>{{ cur.points || 0 }}</b> 分 / 累计 {{ cur.pointsTotal || 0 }} 分
        </div>
        <div class="tbl" style="height: 320px">
          <el-table :data="points.rows" v-loading="pointLoading" size="small" border height="100%"
            empty-text="暂无积分流水">
            <el-table-column prop="time" label="时间" width="122" class-name="nowrap" />
            <el-table-column prop="typeName" label="类型" width="92" />
            <el-table-column label="变动" width="80" align="right">
              <template #default="{ row }">
                <span :class="Number(row.changePoints) < 0 ? 'neg' : 'ok-t'">
                  {{ Number(row.changePoints) > 0 ? '+' + row.changePoints : row.changePoints }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="说明" min-width="180" show-overflow-tooltip />
          </el-table>
        </div>

        <div class="adj">
          <div class="dist-t">人工调整积分（写 ADJUST 流水，同步等级）</div>
          <div class="adj-row">
            <el-input v-model.number="adj.changePoints" class="adj-num" placeholder="±分值，如 200 或 -50" />
            <el-input v-model="adj.remark" class="adj-remark" placeholder="调整原因，如「投诉补偿」" />
            <el-button type="primary" :loading="saving" @click="doAdjust">保存调整</el-button>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Download, Refresh, MagicStick } from '@element-plus/icons-vue'
import { cOpsApi, LEVEL_TAG } from '@/utils/cOps'
import { configApi } from '@/api'
import request from '@/utils/request'

const tab = ref('member')
const loading = ref(false)
const saving = ref(false)
const kw = ref('')
const level = ref('ALL')

const ov = reactive({})
const members = reactive({ rows: [], total: 0, page: 1, size: 20 })
const quiz = reactive({ rows: [], total: 0, page: 1, size: 20 })

const pointDrawer = ref(false)
const pointLoading = ref(false)
const cur = reactive({})
const points = reactive({ rows: [] })
const adj = reactive({ changePoints: null, remark: '' })

const content = reactive({ tips: '', faq: '' })
const contentSaving = ref(false)
const faqSource = ref('builtin')
const faqTotal = ref(0)

const convRate = computed(() => {
  const total = Number(ov.quizTotal) || 0
  if (!total) return 0
  return Math.round(((Number(ov.quizConverted) || 0) * 100) / total)
})

function pct(a, b) {
  const t = Number(b) || 0
  if (!t) return 0
  return Math.round(((Number(a) || 0) * 100) / t)
}

async function loadOverview() {
  try {
    const r = await cOpsApi.overview()
    const d = r.data || r || {}
    Object.keys(d).forEach((k) => { ov[k] = d[k] })
  } catch (e) {
    /* 拦截器已提示 */
  }
}

async function loadMembers() {
  loading.value = true
  try {
    const r = await cOpsApi.members({ keyword: kw.value, level: level.value, page: members.page, size: members.size })
    const d = r.data || r || {}
    members.rows = d.list || []
    members.total = d.total || 0
    members.page = d.page || 1
    members.size = d.size || 20
    members.errMsg = ''
  } catch (e) {
    members.rows = []
    members.errMsg = e && e.message ? e.message : '接口异常'
  } finally {
    loading.value = false
  }
}

async function loadQuiz() {
  loading.value = true
  try {
    const r = await cOpsApi.quiz({ page: quiz.page, size: quiz.size })
    const d = r.data || r || {}
    quiz.rows = d.list || []
    quiz.total = d.total || 0
    quiz.page = d.page || 1
    quiz.size = d.size || 20
    quiz.errMsg = ''
  } catch (e) {
    quiz.rows = []
    quiz.errMsg = e && e.message ? e.message : '接口异常'
  } finally {
    loading.value = false
  }
}

function onTab() {
  if (tab.value === 'member') loadMembers()
  else if (tab.value === 'quiz') loadQuiz()
  else if (tab.value === 'content') loadContent()
  loadOverview()
}

// ---------------- C 端内容（参数化文案） ----------------
async function loadContent() {
  try {
    const [tips, faq, live] = await Promise.all([
      configApi.get('c.precheck.tips'),
      configApi.get('c.faq.items'),
      request.get('/c/portal/faq', { silent: true }).catch(() => null)
    ])
    content.tips = (tips && (tips.data || tips).value) || ''
    content.faq = (faq && (faq.data || faq).value) || ''
    const d = live && (live.data || live)
    if (d) {
      faqSource.value = d.source || 'builtin'
      faqTotal.value = d.total || 0
    }
  } catch (e) {
    ElMessage.warning('读取 C 端文案失败：' + ((e && e.message) || '接口异常'))
  }
}

/** 把 C 端当前实际生效的口径（可能是内置）贴进编辑框，方便在它基础上改。 */
async function fillFaq() {
  try {
    const r = await request.get('/c/portal/faq', { silent: true })
    const d = r.data || r || {}
    const list = (d.list || []).map((x) => ({ q: x.q, a: x.a }))
    content.faq = JSON.stringify(list, null, 2)
    ElMessage.success('已把当前生效的 ' + list.length + ' 条贴进编辑框，改完点「保存并生效」')
  } catch (e) {
    ElMessage.warning('读取当前口径失败：' + ((e && e.message) || '接口异常'))
  }
}

async function saveContent() {
  const raw = (content.faq || '').trim()
  if (raw) {
    let arr = null
    try {
      arr = JSON.parse(raw)
    } catch (e) {
      ElMessage.error('科普内容不是合法 JSON：' + e.message)
      return
    }
    if (!Array.isArray(arr)) {
      ElMessage.error('科普内容必须是 JSON 数组，形如 [{"q":"标题","a":"说明"}]')
      return
    }
    const bad = arr.find((x) => !x || !String(x.q || '').trim())
    if (bad) {
      ElMessage.error('每条都必须有 q（标题）；缺标题的条目会被 C 端跳过')
      return
    }
  }
  contentSaving.value = true
  try {
    await configApi.save({ key: 'c.precheck.tips', value: content.tips || '' })
    await configApi.save({ key: 'c.faq.items', value: raw })
    ElMessage.success('已保存，C 端刷新即生效（不用重启后端）')
    loadContent()
  } catch (e) {
    ElMessage.error('保存失败：' + ((e && e.message) || '接口异常'))
  } finally {
    contentSaving.value = false
  }
}

function onPage(p) {
  members.page = p
  loadMembers()
}

function onQuizPage(p) {
  quiz.page = p
  loadQuiz()
}

async function openPoints(row) {
  cur.memberNo = row.memberNo
  cur.nameMasked = row.nameMasked
  cur.levelName = row.levelName
  cur.points = row.points
  cur.pointsTotal = row.pointsTotal
  adj.changePoints = null
  adj.remark = ''
  points.rows = []
  pointDrawer.value = true
  await loadPoints()
}

async function loadPoints() {
  pointLoading.value = true
  try {
    const r = await cOpsApi.memberPoints(cur.memberNo)
    const d = r.data || r || {}
    points.rows = d.list || []
    if (d.member && d.member.points !== undefined) {
      cur.points = d.member.points
      cur.pointsTotal = d.member.pointsTotal
    }
  } catch (e) {
    points.rows = []
  } finally {
    pointLoading.value = false
  }
}

async function doAdjust() {
  const delta = Number(adj.changePoints) || 0
  if (!delta) {
    ElMessage.warning('请填写调整分值（可为负数）')
    return
  }
  saving.value = true
  try {
    const r = await cOpsApi.adjustPoint({ memberNo: cur.memberNo, changePoints: delta, remark: adj.remark })
    const d = r.data || {}
    cur.points = d.points
    cur.pointsTotal = d.pointsTotal
    cur.levelName = d.levelName
    ElMessage.success('积分已调整')
    adj.changePoints = null
    adj.remark = ''
    await loadPoints()
    await loadMembers()
    await loadOverview()
  } catch (e) {
    /* 拦截器已提示 */
  } finally {
    saving.value = false
  }
}

function exportTab() {
  let head = []
  let body = []
  if (tab.value === 'member') {
    head = ['会员号', '体检号', '姓名', '性别', '年龄', '手机', '等级', '可用积分', '累计积分', '到检次数', '最近到检', '入会日', '有效期至', '卡状态']
    body = (members.rows || []).map((r) => [r.memberNo, r.peNo, r.nameMasked, r.sexName, r.age, r.phoneMasked, r.levelName,
      r.points, r.pointsTotal, r.visitCount, r.lastVisit, r.joinDate, r.expireDate, r.cardStateName])
  } else if (tab.value === 'quiz') {
    head = ['提交时间', '体检号', '目的', '年龄段', '既往', '关注点', '预算', '首选推荐', '推荐前三', '转化']
    body = (quiz.rows || []).map((r) => [r.time, r.peNo, r.purposeName, r.ageName, r.chronicName, r.focusName,
      r.budgetName, r.topPkgName, r.topNames, r.convertedName])
  } else {
    head = ['等级', '人数', '占比%']
    body = (ov.levelDist || []).map((r) => [r.levelName, r.cnt, pct(r.cnt, ov.memberTotal)])
  }
  if (!body.length) {
    ElMessage.warning('当前页签没有可导出的数据')
    return
  }
  const csv = [head.join(','), ...body.map((b) => b.map((c) => '"' + String(c === null || c === undefined ? '' : c).replace(/"/g, '""') + '"').join(','))].join('\r\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'C端运营-' + tab.value + '-' + new Date().toISOString().slice(0, 10) + '.csv'
  a.click()
  URL.revokeObjectURL(a.href)
  ElMessage.success('已导出当前页签')
}

onMounted(async () => {
  await loadOverview()
  await loadMembers()
})
</script>

<style scoped>
.biz-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 560px; gap: 10px; }
.kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px;
  padding: 8px 12px; cursor: pointer; transition: box-shadow .16s; }
.kpi:hover { box-shadow: 0 2px 10px rgba(15, 118, 110, .12); }
.kpi.warn { border-left-color: #d97706; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 20px; font-weight: 700; color: #111827; line-height: 1.24; font-variant-numeric: tabular-nums; }
.kpi-v i { font-size: 12px; font-style: normal; font-weight: 500; color: #6b7280; margin-left: 2px; }
.kpi-s { font-size: 10.5px; color: #9ca3af; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.biz-card { flex: 1; min-height: 0; background: #fff; border: 1px solid #eceef3; border-radius: 10px;
  padding: 10px 12px 8px; display: flex; flex-direction: column; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 178px; }
.list-toolbar .sel-year { width: 130px; }
.bar-right { margin-left: auto; display: flex; gap: 8px; }
.list-table { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.tbl { flex: 1; min-height: 0; }
.pager { margin-top: 8px; justify-content: flex-end; }
.muted { color: #9ca3af; font-size: 11.5px; }
.neg { color: #dd4a3a; font-weight: 600; }
.ok-t { color: #0f766e; font-weight: 600; }
.warn-t { color: #d97706; }

.sum { background: #f4f8fc; border-left: 3px solid #0f766e; border-radius: 6px; padding: 8px 12px;
  font-size: 12.5px; color: #1f2937; line-height: 1.8; margin-bottom: 10px; }
.sum b { color: #0f766e; font-size: 14px; }

.dist-wrap { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; align-content: start; }
.dist-col { display: flex; flex-direction: column; gap: 6px; }
.dist-t { font-size: 12px; font-weight: 700; color: #0b2340; }
.content-card { gap: 0; }
.content-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 10px 12px 0; }
.content-col { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.content-col .muted { font-size: 11.5px; color: #6b7280; line-height: 1.6; }
.content-col :deep(textarea) { font-family: Consolas, 'Courier New', monospace; font-size: 12.5px; line-height: 1.6; }
.content-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 12px 12px; }
@media (max-width: 1100px) { .content-grid { grid-template-columns: 1fr; } }

.dr { padding: 0 4px; }
.dr-tip { background: #f4f8fc; border-left: 3px solid #0f766e; border-radius: 6px; padding: 8px 12px;
  font-size: 12.5px; color: #374151; line-height: 1.8; margin-bottom: 10px; }
.dr-tip b { color: #0f766e; }
.adj { margin-top: 14px; }
.adj-row { display: flex; gap: 8px; align-items: center; margin-top: 6px; }
.adj-num { width: 160px; }
.adj-remark { flex: 1; }
</style>
