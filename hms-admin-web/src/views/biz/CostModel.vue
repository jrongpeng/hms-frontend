<template>
  <div class="biz-page">
    <!-- 4 格 KPI：先把「有没有数据」摆在最前面 -->
    <div class="kpi-row">
      <div class="kpi" :class="coverageClass">
        <div class="kpi-t">项目成本覆盖率</div>
        <div class="kpi-v">{{ ov.coverage || 0 }}<i>%</i></div>
        <div class="kpi-s">已维护 {{ ov.maintained || 0 }} / 在用项目 {{ ov.itemTotal || 0 }}</div>
      </div>
      <div class="kpi" @click="tab = 'item'; filter = 'done'; loadItems()">
        <div class="kpi-t">已维护单位成本</div>
        <div class="kpi-v">{{ ov.maintained || 0 }}</div>
        <div class="kpi-s">未维护 {{ unmaintained }} 个 · 点此只看已维护</div>
      </div>
      <div class="kpi" @click="tab = 'item'; filter = 'todo'; loadItems()">
        <div class="kpi-t">成本项分类</div>
        <div class="kpi-v">{{ ov.categoryCount || 0 }}</div>
        <div class="kpi-s">人力 / 耗材 / 折旧 / 场地 / 其他 · 点此补录</div>
      </div>
      <div class="kpi" @click="tab = 'intent'; loadIntents()">
        <div class="kpi-t">已录续签意向</div>
        <div class="kpi-v">{{ it.recorded || 0 }}</div>
        <div class="kpi-s">续签 {{ it.renewCnt || 0 }} · 待定 {{ it.pendingCnt || 0 }} · 不续 {{ it.declineCnt || 0 }}</div>
      </div>
    </div>

    <section class="biz-card">
      <div class="list-toolbar">
        <el-radio-group v-model="tab" size="small" @change="onTab">
          <el-radio-button label="item">项目单位成本</el-radio-button>
          <el-radio-button label="pkg">套餐实算毛利</el-radio-button>
          <el-radio-button label="intent">续签意向</el-radio-button>
        </el-radio-group>

        <el-select v-if="tab !== 'item'" v-model="year" class="sel-year" clearable placeholder="全部年度" @change="onTab">
          <el-option v-for="y in years" :key="y" :label="String(y) + ' 年度'" :value="y" />
        </el-select>

        <el-input v-if="tab === 'item'" v-model="kw" class="kw" clearable placeholder="项目名称 / 编码 / 科室"
          @keyup.enter="loadItems()" />
        <el-select v-if="tab === 'item'" v-model="filter" class="sel-year" @change="loadItems()">
          <el-option label="全部项目" value="" />
          <el-option label="只看已维护" value="done" />
          <el-option label="只看未维护" value="todo" />
        </el-select>
        <el-input v-if="tab === 'pkg'" v-model="pkgKw" class="kw" clearable placeholder="套餐编码 / 名称"
          @keyup.enter="loadPackages()" />

        <div class="bar-right">
          <el-button :icon="Download" @click="exportTab">导出</el-button>
          <el-button :icon="Refresh" @click="onTab">刷新</el-button>
        </div>
      </div>

      <!-- 一、项目单位成本 -->
      <div v-show="tab === 'item'" class="list-table">
        <div class="sum">
          单位成本 = 该项目所有成本项之和（<b>实算</b>）；未维护的项目在套餐毛利里回退「收费额 × 科室成本率」估算，并逐行标注。
          当前展示 {{ items.rows.length }} / {{ items.total }} 个项目，已维护 {{ items.maintainedTotal || 0 }} 个。
          <span v-if="items.errMsg" class="warn-t">加载失败：{{ items.errMsg }}</span>
        </div>
        <div class="tbl">
          <el-table :data="items.rows" v-loading="loading" size="small" border height="100%"
            empty-text="没有匹配的项目">
            <el-table-column prop="itemCode" label="项目编码" width="96" class-name="nowrap" />
            <el-table-column prop="itemName" label="项目名称" min-width="200" show-overflow-tooltip />
            <el-table-column prop="deptName" label="科室" width="100" show-overflow-tooltip />
            <el-table-column label="收费" width="88" align="right">
              <template #default="{ row }">{{ money(row.price) }}</template>
            </el-table-column>
            <el-table-column label="单位成本" width="92" align="right">
              <template #default="{ row }">{{ money(row.unitCost) }}</template>
            </el-table-column>
            <el-table-column prop="costRows" label="成本项" width="66" align="center" />
            <el-table-column label="毛利" width="90" align="right">
              <template #default="{ row }">
                <span :class="{ neg: Number(row.gross) < 0 }">{{ money(row.gross) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="毛利率" width="82" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="tagOf(row.grossRate)" disable-transitions>{{ row.grossRate || 0 }}%</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="成本来源" width="86" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="COST_SOURCE_TAG[row.costSource] || 'info'" disable-transitions>
                  {{ COST_SOURCE_NAME[row.costSource] || '估算' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="86" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openItem(row)">维护成本</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- 二、套餐实算毛利 -->
      <div v-show="tab === 'pkg'" class="list-table">
        <div class="sum">
          整体毛利率 <b>{{ pkg.grossRate || 0 }}%</b>（收费额 {{ money(pkg.totalRevenue) }} · 成本 {{ money(pkg.totalCost) }} ·
          毛利 {{ money(pkg.totalGross) }}），共 {{ pkg.total || 0 }} 个套餐有成交，下表按收费额倒序展示前 {{ (pkg.rows || []).length }} 个。
          <span v-if="pkg.errMsg" class="warn-t">加载失败：{{ pkg.errMsg }}</span>
          <span class="muted">{{ pkg.costBasis }}</span>
        </div>
        <div class="tbl">
          <el-table :data="pkg.rows" v-loading="loading" size="small" border height="100%"
            empty-text="该年度没有套餐成交">
            <el-table-column prop="pkgCode" label="套餐编码" width="96" class-name="nowrap" />
            <el-table-column prop="pkgName" label="套餐名称" min-width="240" show-overflow-tooltip />
            <el-table-column prop="itemRows" label="项目行" width="70" align="center" />
            <el-table-column label="实算行" width="76" align="center">
              <template #default="{ row }">
                <span :class="row.doneRows >= row.itemRows ? 'ok-t' : 'warn-t'">{{ row.doneRows }}</span>
              </template>
            </el-table-column>
            <el-table-column label="收费额" width="96" align="right">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column label="成本" width="96" align="right">
              <template #default="{ row }">{{ money(row.cost) }}</template>
            </el-table-column>
            <el-table-column label="毛利" width="96" align="right">
              <template #default="{ row }">
                <span :class="{ neg: Number(row.gross) < 0 }">{{ money(row.gross) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="毛利率" width="82" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="tagOf(row.grossRate)" disable-transitions>{{ row.grossRate || 0 }}%</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="成本来源" width="92" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="COST_SOURCE_TAG[row.costSource] || 'info'" disable-transitions>
                  {{ COST_SOURCE_NAME[row.costSource] || '估算' }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- 三、续签意向 -->
      <div v-show="tab === 'intent'" class="list-table">
        <div class="sum">
          意向续约率 <b>{{ it.intentRate === null || it.intentRate === undefined ? '—' : it.intentRate + '%' }}</b>
          （已录 {{ it.recorded || 0 }} 份，其中续签 {{ it.renewCnt || 0 }} 份，预计金额 {{ money(it.expectAmount) }}）。
          <span class="muted">{{ it.note }}</span>
        </div>
        <div class="tbl">
          <el-table :data="it.rows" v-loading="loading" size="small" border height="100%" empty-text="暂无合同">
            <el-table-column prop="contractNo" label="合同号" width="110" class-name="nowrap" />
            <el-table-column prop="contractName" label="合同名称" min-width="180" show-overflow-tooltip />
            <el-table-column prop="companyName" label="单位" min-width="150" show-overflow-tooltip />
            <el-table-column prop="endDate" label="到期日" width="104" class-name="nowrap" />
            <el-table-column label="合同金额" width="96" align="right">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column label="意向" width="80" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="intentTag(row.intent)" disable-transitions>{{ row.intentName }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="预计金额" width="96" align="right">
              <template #default="{ row }">{{ money(row.expectAmount) }}</template>
            </el-table-column>
            <el-table-column prop="note" label="备注" min-width="160" show-overflow-tooltip />
            <el-table-column prop="recordedBy" label="录入人" width="90" />
            <el-table-column label="操作" width="86" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openIntent(row)">录入意向</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </section>

    <!-- 成本维护抽屉 -->
    <el-drawer v-model="itemDrawer" :title="'成本维护 · ' + (curItem.itemName || '')" size="520px" destroy-on-close>
      <div class="dr">
        <div class="dr-tip">
          项目 <b>{{ curItem.itemName }}</b>（{{ curItem.itemCode }} · {{ curItem.deptName || '未分科' }}）收费 {{ money(curItem.price) }}。
          一个项目可拆多条成本项（如「人力 8 元 + 耗材 3 元」），保存时整组覆盖；留空或 0 表示该项不参与成本。
        </div>
        <div class="dr-row dr-hd">
          <span>成本项</span><span>单位成本（元）</span><span>备注</span><span></span>
        </div>
        <div v-for="(r, i) in draft" :key="i" class="dr-row">
          <el-select v-model="r.catCode" size="small" placeholder="选择成本项">
            <el-option v-for="c in categories" :key="c.catCode" :label="c.catName" :value="c.catCode" />
          </el-select>
          <el-input-number v-model="r.unitCost" size="small" :min="0" :precision="2" :controls="false" />
          <el-input v-model="r.remark" size="small" placeholder="如：一次摊销" />
          <el-button link type="danger" :icon="Delete" @click="draft.splice(i, 1)" />
        </div>
        <el-button class="add-row" :icon="Plus" @click="draft.push({ catCode: '', unitCost: 0, remark: '' })">添加成本项</el-button>
        <div class="dr-sum">合计单位成本 <b>{{ money(draftCost) }}</b> · 毛利 {{ money((curItem.price || 0) - draftCost) }}</div>
      </div>
      <template #footer>
        <el-button @click="itemDrawer = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveItem">保存成本</el-button>
      </template>
    </el-drawer>

    <!-- 续签意向抽屉 -->
    <el-drawer v-model="intentDrawer" :title="'续签意向 · ' + (curIntent.contractNo || '')" size="440px" destroy-on-close>
      <el-form label-width="96px" class="dr-form">
        <el-form-item label="合同">
          <div class="ro">{{ curIntent.contractName }}<br /><span class="muted">{{ curIntent.companyName }} · 到期 {{ curIntent.endDate }}</span></div>
        </el-form-item>
        <el-form-item label="意向">
          <el-radio-group v-model="intentForm.intent">
            <el-radio-button label="RENEW">续签</el-radio-button>
            <el-radio-button label="PENDING">待定</el-radio-button>
            <el-radio-button label="DECLINE">不续签</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="预计金额">
          <el-input-number v-model="intentForm.expectAmount" :min="0" :precision="2" :controls="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="预计人数">
          <el-input-number v-model="intentForm.expectPeople" :min="0" :controls="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="intentForm.note" type="textarea" :rows="3" placeholder="如：对方要求增加职业健康项目，8 月定" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="intentDrawer = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveIntent">保存意向</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Delete, Download, Plus, Refresh } from '@element-plus/icons-vue'
import { costApi, COST_SOURCE_NAME, COST_SOURCE_TAG } from '@/utils/costModel'

const tab = ref('item')
const year = ref('')
const kw = ref('')
const pkgKw = ref('')
const filter = ref('')
const loading = ref(false)
const saving = ref(false)
const years = [2027, 2026, 2025, 2024]

const ov = ref({})
const items = ref({ rows: [], total: 0, maintainedTotal: 0 })
const pkg = ref({ rows: [] })
const it = ref({ rows: [] })
const categories = ref([])

const itemDrawer = ref(false)
const intentDrawer = ref(false)
const curItem = ref({})
const curIntent = ref({})
const draft = ref([])
const intentForm = ref({ intent: 'PENDING', expectAmount: 0, expectPeople: 0, note: '' })

const unmaintained = computed(() => Math.max(0, (ov.value.itemTotal || 0) - (ov.value.maintained || 0)))
const draftCost = computed(() => draft.value.reduce((s, r) => s + (Number(r.unitCost) || 0), 0))
const coverageClass = computed(() => {
  const c = Number(ov.value.coverage || 0)
  if (c >= 90) return ''
  return c > 0 ? 'warn' : 'danger'
})

const money = (v) => {
  const n = Number(v || 0)
  return '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
const tagOf = (rate) => {
  const n = Number(rate || 0)
  return n >= 30 ? 'success' : n >= 10 ? 'warning' : 'danger'
}
const intentTag = (i) => (i === 'RENEW' ? 'success' : i === 'DECLINE' ? 'danger' : i === 'PENDING' ? 'warning' : 'info')

async function loadSummary() {
  try {
    const r = await costApi.summary(year.value)
    ov.value = r.data || r || {}
  } catch (e) {
    ov.value = {}
  }
}

async function loadItems() {
  loading.value = true
  try {
    const r = await costApi.items({ keyword: kw.value, filter: filter.value, limit: 200 })
    items.value = r.data || r || { rows: [], total: 0 }
    if (!items.value.rows) items.value.rows = []
  } catch (e) {
    items.value = { rows: [], total: 0, errMsg: e && e.message ? e.message : '接口异常' }
  } finally {
    loading.value = false
  }
}

async function loadPackages() {
  loading.value = true
  try {
    const r = await costApi.packages({ year: year.value, keyword: pkgKw.value, limit: 60 })
    pkg.value = r.data || r || { rows: [] }
    if (!pkg.value.rows) pkg.value.rows = []
  } catch (e) {
    pkg.value = { rows: [], errMsg: e && e.message ? e.message : '接口异常' }
  } finally {
    loading.value = false
  }
}

async function loadIntents() {
  loading.value = true
  try {
    const r = await costApi.intents(year.value)
    it.value = r.data || r || { rows: [] }
    if (!it.value.rows) it.value.rows = []
  } catch (e) {
    it.value = { rows: [], errMsg: e && e.message ? e.message : '接口异常' }
  } finally {
    loading.value = false
  }
}

async function loadCategories() {
  try {
    const r = await costApi.categories()
    const d = r.data || r || {}
    categories.value = d.rows || d.categories || (Array.isArray(d) ? d : [])
  } catch (e) {
    categories.value = []
  }
}

function onTab() {
  if (tab.value === 'item') loadItems()
  else if (tab.value === 'pkg') loadPackages()
  else loadIntents()
  loadSummary()
}

function openItem(row) {
  curItem.value = row
  draft.value = (row.detail || []).map((d) => ({ catCode: d.catCode, unitCost: Number(d.unitCost) || 0, remark: d.remark || '' }))
  if (!draft.value.length) draft.value = [{ catCode: 'LABOR', unitCost: 0, remark: '' }]
  itemDrawer.value = true
}

async function saveItem() {
  saving.value = true
  try {
    const rows = draft.value.filter((r) => r.catCode).map((r) => ({ catCode: r.catCode, unitCost: Number(r.unitCost) || 0, remark: r.remark || '' }))
    await costApi.saveItem({ itemCode: curItem.value.itemCode, rows })
    ElMessage.success('成本已保存（整组覆盖）')
    itemDrawer.value = false
    await loadItems()
    await loadSummary()
  } catch (e) {
    /* 拦截器已提示 */
  } finally {
    saving.value = false
  }
}

function openIntent(row) {
  curIntent.value = row
  intentForm.value = {
    intent: row.intent === 'NONE' ? 'PENDING' : row.intent,
    expectAmount: Number(row.expectAmount) || 0,
    expectPeople: Number(row.expectPeople) || 0,
    note: row.note || ''
  }
  intentDrawer.value = true
}

async function saveIntent() {
  saving.value = true
  try {
    await costApi.saveIntent({ contractNo: curIntent.value.contractNo, ...intentForm.value })
    ElMessage.success('意向已录入')
    intentDrawer.value = false
    await loadIntents()
    await loadSummary()
  } catch (e) {
    /* 拦截器已提示 */
  } finally {
    saving.value = false
  }
}

function exportTab() {
  let head = []
  let body = []
  if (tab.value === 'item') {
    head = ['项目编码', '项目名称', '科室', '收费', '单位成本', '成本项数', '毛利', '毛利率%', '成本来源']
    body = items.value.rows.map((r) => [r.itemCode, r.itemName, r.deptName, r.price, r.unitCost, r.costRows, r.gross, r.grossRate, COST_SOURCE_NAME[r.costSource] || '估算'])
  } else if (tab.value === 'pkg') {
    head = ['套餐编码', '套餐名称', '项目行', '实算行', '收费额', '成本', '毛利', '毛利率%', '成本来源']
    body = pkg.value.rows.map((r) => [r.pkgCode, r.pkgName, r.itemRows, r.doneRows, r.amount, r.cost, r.gross, r.grossRate, COST_SOURCE_NAME[r.costSource] || '估算'])
  } else {
    head = ['合同号', '合同名称', '单位', '到期日', '合同金额', '意向', '预计金额', '备注', '录入人']
    body = it.value.rows.map((r) => [r.contractNo, r.contractName, r.companyName, r.endDate, r.amount, r.intentName, r.expectAmount, r.note, r.recordedBy])
  }
  if (!body.length) {
    ElMessage.warning('当前页签没有可导出的数据')
    return
  }
  const csv = [head.join(','), ...body.map((b) => b.map((c) => '"' + String(c === null || c === undefined ? '' : c).replace(/"/g, '""') + '"').join(','))].join('\r\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = '成本模型-' + tab.value + '-' + new Date().toISOString().slice(0, 10) + '.csv'
  a.click()
  URL.revokeObjectURL(a.href)
  ElMessage.success('已导出当前页签')
}

onMounted(async () => {
  await loadCategories()
  await loadSummary()
  await loadItems()
})
</script>

<style scoped>
.biz-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 560px; gap: 10px; }
.kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px;
  padding: 8px 12px; cursor: pointer; transition: box-shadow .16s; }
.kpi:hover { box-shadow: 0 2px 10px rgba(15, 118, 110, .12); }
.kpi.warn { border-left-color: #d97706; }
.kpi.danger { border-left-color: #dd4a3a; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 20px; font-weight: 700; color: #111827; line-height: 1.24; font-variant-numeric: tabular-nums; }
.kpi-v i { font-size: 12px; font-style: normal; font-weight: 500; color: #6b7280; margin-left: 2px; }
.kpi-s { font-size: 10.5px; color: #9ca3af; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.biz-card { flex: 1; min-height: 0; background: #fff; border: 1px solid #eceef3; border-radius: 10px;
  padding: 10px 12px 8px; display: flex; flex-direction: column; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 168px; }
.list-toolbar .sel-year { width: 124px; }
.bar-right { margin-left: auto; display: flex; gap: 8px; }
.list-table { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.tbl { flex: 1; min-height: 0; }
.muted { color: #9ca3af; font-size: 11.5px; }
.neg { color: #dd4a3a; font-weight: 600; }
.ok-t { color: #0f766e; font-weight: 600; }
.warn-t { color: #d97706; }

.sum { background: #f4f8fc; border-left: 3px solid #0f766e; border-radius: 6px; padding: 8px 12px;
  font-size: 12.5px; color: #1f2937; line-height: 1.8; margin-bottom: 10px; }
.sum b { color: #0f766e; font-size: 14px; }

.dr { padding: 0 4px; }
.dr-tip { background: #f4f8fc; border-left: 3px solid #0f766e; border-radius: 6px; padding: 8px 12px;
  font-size: 12.5px; color: #374151; line-height: 1.8; margin-bottom: 10px; }
.dr-row { display: grid; grid-template-columns: 132px 120px 1fr 32px; gap: 8px; align-items: center; margin-bottom: 8px; }
.dr-hd { font-size: 11.5px; color: #9ca3af; margin-bottom: 4px; }
.add-row { margin-top: 2px; }
.dr-sum { margin-top: 12px; font-size: 12.5px; color: #374151; }
.dr-sum b { color: #0f766e; font-size: 14px; }
.dr-form .ro { font-size: 12.5px; color: #374151; line-height: 1.7; }
</style>
