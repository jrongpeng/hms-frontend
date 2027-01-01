<template>
  <div class="biz-page">
    <!-- 6 格 KPI -->
    <div class="kpi-row">
      <div class="kpi">
        <div class="kpi-t">年度收费额</div>
        <div class="kpi-v">{{ money(ov.revenue) }}</div>
        <div class="kpi-s">{{ ov.orderCnt || 0 }} 单 · {{ ov.persons || 0 }} 人 · 笔均 {{ money(ov.avgPrice) }}</div>
      </div>
      <div class="kpi">
        <div class="kpi-t">估算毛利</div>
        <div class="kpi-v">{{ money(ov.gross) }}</div>
        <div class="kpi-s">估算成本 {{ money(ov.cost) }}</div>
      </div>
      <div class="kpi" :class="rateClass(ov.grossRate)">
        <div class="kpi-t">毛利率（估算）</div>
        <div class="kpi-v">{{ ov.grossRate || 0 }}<i>%</i></div>
        <div class="kpi-s">按科室成本率反算</div>
      </div>
      <div class="kpi" @click="tab = 'pkg'; loadPackages()">
        <div class="kpi-t">在售套餐销量</div>
        <div class="kpi-v">{{ ov.pkgCnt || 0 }}</div>
        <div class="kpi-s">套餐订单 {{ ov.pkgOrders || 0 }} 单</div>
      </div>
      <div class="kpi" @click="tab = 'renew'; loadRenewals()">
        <div class="kpi-t">合同续约率</div>
        <div class="kpi-v">{{ ov.renewRate === null || ov.renewRate === undefined ? '—' : ov.renewRate }}<i v-if="ov.renewRate !== null && ov.renewRate !== undefined">%</i></div>
        <div class="kpi-s">到期 {{ (ov.renewDetail && ov.renewDetail.expired) || 0 }} 份 · 续签 {{ (ov.renewDetail && ov.renewDetail.renewed) || 0 }} 份</div>
      </div>
      <div class="kpi">
        <div class="kpi-t">合同金额 / 实收</div>
        <div class="kpi-v">{{ money(ov.contractAmount) }}</div>
        <div class="kpi-s">{{ ov.contractCnt || 0 }} 份 · 实收 {{ money(ov.contractReceived) }}</div>
      </div>
    </div>

    <section class="biz-card">
      <div class="list-toolbar">
        <el-radio-group v-model="tab" size="small" @change="onTab">
          <el-radio-button label="pkg">套餐毛利</el-radio-button>
          <el-radio-button label="renew">客户续约</el-radio-button>
          <el-radio-button label="channel">渠道 ROI</el-radio-button>
          <el-radio-button label="item">项目盈亏</el-radio-button>
        </el-radio-group>

        <el-select v-model="year" class="sel-year" @change="reloadAll">
          <el-option v-for="y in years" :key="y" :label="String(y) + ' 年度'" :value="y" />
        </el-select>

        <el-input v-if="tab === 'pkg' || tab === 'item'" v-model="kw" class="kw" clearable
          :placeholder="tab === 'pkg' ? '套餐编码 / 名称' : '项目名称 / 科室'"
          @keyup.enter="tab === 'pkg' ? loadPackages() : loadItems()" />

        <div class="bar-right">
          <el-button :icon="Download" @click="exportTab">导出</el-button>
          <el-button :icon="Coin" @click="openRates">成本率</el-button>
          <el-button :icon="Refresh" @click="reloadAll">刷新</el-button>
        </div>
      </div>

      <!-- 一、套餐毛利 -->
      <div v-show="tab === 'pkg'" class="list-table">
        <div class="sum">
          整体毛利率 <b>{{ pkg.grossRate || 0 }}%</b>（收费额 {{ money(pkg.totalRevenue) }} · 估算成本 {{ money(pkg.totalCost) }} · 毛利 {{ money(pkg.totalGross) }}），
          共 {{ pkg.total || 0 }} 个套餐有成交，下表按成交单数排序展示前 {{ (pkg.rows || []).length }} 个。
          <span v-if="pkg.errMsg" class="warn-t">加载失败：{{ pkg.errMsg }}</span>
          <span class="muted">{{ pkg.costBasis }}</span>
        </div>
        <div class="tbl">
          <el-table :data="pkg.rows" v-loading="loading" size="small" border height="100%" empty-text="该年度没有套餐成交">
            <el-table-column prop="pkgCode" label="套餐编码" width="88" class-name="nowrap" />
            <el-table-column prop="pkgName" label="套餐名称" min-width="170" show-overflow-tooltip />
            <el-table-column prop="orderCnt" label="成交单" width="66" align="center" />
            <el-table-column prop="personCnt" label="人数" width="58" align="center" />
            <el-table-column label="收费额" width="92" align="right">
              <template #default="{ row }">{{ money(row.receivable) }}</template>
            </el-table-column>
            <el-table-column label="实收" width="88" align="right">
              <template #default="{ row }">{{ money(row.paid) }}</template>
            </el-table-column>
            <el-table-column label="笔均" width="84" align="right">
              <template #default="{ row }">{{ money(row.avgPrice) }}</template>
            </el-table-column>
            <el-table-column label="估算成本" width="92" align="right">
              <template #default="{ row }">{{ money(row.cost) }}</template>
            </el-table-column>
            <el-table-column label="毛利" width="92" align="right">
              <template #default="{ row }">
                <span :class="{ neg: Number(row.gross) < 0 }">{{ money(row.gross) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="毛利率" width="78" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="tagOf(row.grossRate)" disable-transitions>{{ row.grossRate || 0 }}%</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="成本" width="70" align="center">
              <template #default="{ row }">
                <span :class="row.costKnown ? 'muted' : 'warn-t'">{{ row.costKnown ? '有明细' : '无明细' }}</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- 二、客户续约 -->
      <div v-show="tab === 'renew'" class="list-table">
        <div class="sum">
          合同续约率 <b>{{ rn.rate === null ? '—' : rn.rate + '%' }}</b>（到期 {{ rn.expired || 0 }} 份，续签 {{ rn.renewed || 0 }} 份）；
          单位延续率 <b>{{ rn.unitRate === null ? '—' : rn.unitRate + '%' }}</b>（本年度有参检 {{ rn.unitBase || 0 }} 个单位，次年仍参检 {{ rn.unitKept || 0 }} 个）。
          <span class="muted">{{ rn.note }}</span>
        </div>
        <div class="split">
          <div class="side-lg">
            <div class="side-hd">合同与续签<span class="side-sub">按到期日倒序</span></div>
            <div class="tbl">
              <el-table :data="rn.rows" v-loading="loading" size="small" border height="100%" empty-text="暂无合同">
                <el-table-column prop="contractNo" label="合同号" width="96" class-name="nowrap" />
                <el-table-column prop="contractName" label="合同名称" min-width="180" show-overflow-tooltip />
                <el-table-column label="起止" width="168" class-name="nowrap">
                  <template #default="{ row }">{{ row.startDate }} ~ {{ row.endDate }}</template>
                </el-table-column>
                <el-table-column label="金额" width="88" align="right">
                  <template #default="{ row }">{{ money(row.amount) }}</template>
                </el-table-column>
                <el-table-column prop="people" label="人数" width="60" align="center" />
                <el-table-column label="续签" width="72" align="center">
                  <template #default="{ row }">
                    <el-tag v-if="!row.expired" size="small" type="info" disable-transitions>未到期</el-tag>
                    <el-tag v-else-if="row.renewed" size="small" type="success" disable-transitions>已续签</el-tag>
                    <el-tag v-else size="small" type="danger" disable-transitions>未续签</el-tag>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </div>
          <div class="side-sm">
            <div class="side-hd">单位延续<span class="side-sub">当年参检人数</span></div>
            <div class="tbl">
              <el-table :data="rn.unitRows" size="small" border height="100%" empty-text="该年度没有单位参检">
                <el-table-column prop="unitName" label="单位" min-width="150" show-overflow-tooltip />
                <el-table-column prop="personCnt" label="人数" width="58" align="center" />
                <el-table-column label="次年" width="66" align="center">
                  <template #default="{ row }">
                    <el-tag size="small" :type="row.nextYear ? 'success' : 'info'" disable-transitions>
                      {{ row.nextYear ? '有' : '无' }}
                    </el-tag>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </div>
        </div>
      </div>

      <!-- 三、渠道 ROI -->
      <div v-show="tab === 'channel'" class="list-table">
        <div class="sum">
          实收合计 <b>{{ money(ch.totalPaid) }}</b>，渠道成本合计 {{ money(ch.totalCost) }}，渠道毛利 {{ money(ch.totalGross) }}。
          <span class="muted">{{ ch.costBasis }}</span>
        </div>
        <div class="tbl">
          <el-table :data="ch.rows" v-loading="loading" size="small" border height="100%" empty-text="该年度没有订单">
            <el-table-column label="渠道" width="120">
              <template #default="{ row }">{{ row.channelName || row.channel }}</template>
            </el-table-column>
            <el-table-column prop="orderCnt" label="订单" width="72" align="center" />
            <el-table-column prop="personCnt" label="人数" width="58" align="center" />
            <el-table-column label="应收" width="94" align="right">
              <template #default="{ row }">{{ money(row.receivable) }}</template>
            </el-table-column>
            <el-table-column label="实收" width="98" align="right">
              <template #default="{ row }">{{ money(row.paid) }}</template>
            </el-table-column>
            <el-table-column label="收款率" width="80" align="center">
              <template #default="{ row }">{{ row.collectRate || 0 }}%</template>
            </el-table-column>
            <el-table-column label="客单价" width="90" align="right">
              <template #default="{ row }">{{ money(row.avgPrice) }}</template>
            </el-table-column>
            <el-table-column label="服务成本" width="96" align="right">
              <template #default="{ row }">{{ money(row.serviceCost) }}</template>
            </el-table-column>
            <el-table-column label="获客成本" width="96" align="right">
              <template #default="{ row }">{{ money(row.acqCost) }}</template>
            </el-table-column>
            <el-table-column label="渠道毛利" width="96" align="right">
              <template #default="{ row }">
                <span :class="{ neg: Number(row.gross) < 0 }">{{ money(row.gross) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="ROI" width="88" align="center">
              <template #default="{ row }">
                <span v-if="row.roi !== null && row.roi !== undefined">{{ row.roi }}</span>
                <span v-else class="muted">未维护</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- 四、项目盈亏 -->
      <div v-show="tab === 'item'" class="list-table">
        <div class="sum">
          共 {{ item.total || 0 }} 个检查项目有收费记录，其中负毛利 <b>{{ item.lossCnt || 0 }}</b> 个；
          收费额 {{ money(item.totalRevenue) }}，估算毛利 {{ money(item.totalGross) }}（{{ item.grossRate || 0 }}%）。
          <span class="muted">{{ item.costBasis }}</span>
        </div>
        <div class="tbl">
          <el-table :data="item.rows" v-loading="loading" size="small" border height="100%" empty-text="该年度没有项目收费记录">
            <el-table-column prop="itemName" label="检查项目" min-width="180" show-overflow-tooltip />
            <el-table-column prop="deptName" label="科室" width="86" show-overflow-tooltip />
            <el-table-column prop="execCnt" label="次数" width="58" align="center" />
            <el-table-column label="收费额" width="92" align="right">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column label="均价" width="82" align="right">
              <template #default="{ row }">{{ money(row.unitPrice) }}</template>
            </el-table-column>
            <el-table-column label="让价" width="82" align="right">
              <template #default="{ row }">
                <span :class="{ neg: Number(row.discountLoss) > 0 }">{{ money(row.discountLoss) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="成本率" width="76" align="center">
              <template #default="{ row }">{{ row.costRate || 0 }}%</template>
            </el-table-column>
            <el-table-column label="估算成本" width="92" align="right">
              <template #default="{ row }">{{ money(row.cost) }}</template>
            </el-table-column>
            <el-table-column label="毛利" width="92" align="right">
              <template #default="{ row }">
                <span :class="{ neg: Number(row.gross) < 0 }">{{ money(row.gross) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="毛利率" width="78" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="tagOf(row.grossRate)" disable-transitions>{{ row.grossRate || 0 }}%</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="盈亏" width="72" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="row.loss ? 'danger' : 'success'" disable-transitions>
                  {{ row.loss ? '亏损' : '盈利' }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </section>

    <!-- 成本率抽屉 -->
    <el-drawer v-model="rateOpen" title="成本率维护" :size="880" append-to-body>
      <div class="dr">
        <div class="dr-tip">
          {{ rate.note }}
        </div>
        <el-table :data="rate.rows" v-loading="rateLoading" size="small" border max-height="560">
          <el-table-column prop="rateTypeName" label="类型" width="72" align="center" />
          <el-table-column prop="rateKey" label="对象" min-width="130" show-overflow-tooltip />
          <el-table-column label="成本率 %" width="118" align="center">
            <template #default="{ row }">
              <el-input-number v-model="row.ratePct" :min="0" :max="100" :step="1" :precision="1"
                :controls="false" size="small" style="width:96px" class="hms-no-clr" />
            </template>
          </el-table-column>
          <el-table-column label="来源" width="84" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="Number(row.sourceFlag) === 1 ? 'success' : 'info'" disable-transitions>
                {{ row.sourceName }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="说明" min-width="150" show-overflow-tooltip />
          <el-table-column label="更新" width="120" class-name="nowrap">
            <template #default="{ row }">
              <span class="muted">{{ row.updatedBy || '—' }} {{ (row.updatedAt || '').replace('T', ' ').slice(5, 16) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="saveRate(row)">保存</el-button>
              <el-button link size="small" @click="resetRate(row)">恢复默认</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh, Coin, Download } from '@element-plus/icons-vue'
import { bizApi } from '@/utils/bizAnalysis'

const tab = ref('pkg')
const year = ref('')
const years = ref([])
const kw = ref('')
const loading = ref(false)

const ov = reactive({})
const pkg = reactive({ rows: [] })
const rn = reactive({ rows: [], unitRows: [] })
const ch = reactive({ rows: [] })
const item = reactive({ rows: [] })

const rateOpen = ref(false)
const rateLoading = ref(false)
const rate = reactive({ rows: [], note: '' })

function money (v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '0.00'
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function tagOf (v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return 'info'
  if (n < 0) return 'danger'
  if (n < 20) return 'warning'
  if (n < 45) return 'info'
  return 'success'
}
function rateClass (v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return ''
  if (n < 20) return 'danger'
  if (n < 45) return 'warn'
  return ''
}

async function loadOverview () {
  try {
    const r = await bizApi.overview(year.value || undefined)
    Object.assign(ov, r || {})
    if (r && Array.isArray(r.years) && r.years.length) {
      years.value = r.years
      if (!year.value) year.value = r.year
    }
  } catch (e) { /* 拦截器已提示 */ }
}

async function loadPackages () {
  loading.value = true
  try {
    const r = await bizApi.packages({ year: year.value, keyword: kw.value || undefined, limit: 60 })
    Object.assign(pkg, r || { rows: [] })
    if (r && r.rows) pkg.rows = r.rows
  } catch (e) {
    pkg.rows = []
    pkg.errMsg = String((e && (e.message || e.msg)) || e).slice(0, 120)
  } finally {
    loading.value = false
  }
}

async function loadRenewals () {
  loading.value = true
  try {
    const r = await bizApi.renewals(year.value)
    Object.assign(rn, r || {})
    rn.rows = (r && r.rows) || []
    rn.unitRows = (r && r.unitRows) || []
  } catch (e) {
    rn.rows = []
    rn.unitRows = []
  } finally {
    loading.value = false
  }
}

async function loadChannels () {
  loading.value = true
  try {
    const r = await bizApi.channels(year.value)
    Object.assign(ch, r || {})
    ch.rows = (r && r.rows) || []
  } catch (e) {
    ch.rows = []
  } finally {
    loading.value = false
  }
}

async function loadItems () {
  loading.value = true
  try {
    const r = await bizApi.items({ year: year.value, keyword: kw.value || undefined, sort: 'gross', limit: 80 })
    Object.assign(item, r || {})
    item.rows = (r && r.rows) || []
  } catch (e) {
    item.rows = []
  } finally {
    loading.value = false
  }
}

function onTab () {
  kw.value = ''
  if (tab.value === 'pkg') loadPackages()
  else if (tab.value === 'renew') loadRenewals()
  else if (tab.value === 'channel') loadChannels()
  else loadItems()
}

function reloadAll () {
  loadOverview()
  onTab()
}

/* 导出当前页签：CSV（带 BOM，Excel 直接打开不乱码）。续约页签把合同段与单位段合成一个文件 */
const TAB_NAME = { pkg: '套餐毛利', renew: '客户续约', channel: '渠道ROI', item: '项目盈亏' }

function csvDown (name, blocks) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  const lines = []
  blocks.forEach((b, i) => {
    if (i) lines.push('')
    b.forEach((row) => lines.push(row.map(esc).join(',')))
  })
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

function exportTab () {
  const y = year.value || ''
  const t = tab.value
  const nul = (v) => (v === null || v === undefined ? '' : v)
  if (t === 'pkg') {
    if (!(pkg.rows || []).length) return ElMessage.warning('当前页签没有数据可导出')
    csvDown(`套餐毛利_${y}年度.csv`, [[
      ['套餐编码', '套餐名称', '成交单', '人数', '收费额', '实收', '笔均', '估算成本', '毛利', '毛利率(%)', '成本口径'],
      ...(pkg.rows || []).map((r) => [r.pkgCode, r.pkgName, r.orderCnt, r.personCnt, r.receivable, r.paid, r.avgPrice, r.cost, r.gross, r.grossRate, r.costKnown ? '有明细' : '无明细'])
    ]])
  } else if (t === 'renew') {
    if (!(rn.rows || []).length && !(rn.unitRows || []).length) return ElMessage.warning('当前页签没有数据可导出')
    csvDown(`客户续约_${y}年度.csv`, [
      [
        ['合同与续签（续约率 ' + nul(rn.rate) + '%，到期 ' + nul(rn.expired) + ' 份，续签 ' + nul(rn.renewed) + ' 份）'],
        ['合同号', '合同名称', '开始日期', '结束日期', '金额', '人数', '是否到期', '是否续签'],
        ...(rn.rows || []).map((r) => [r.contractNo, r.contractName, r.startDate, r.endDate, r.amount, r.people, r.expired ? '已到期' : '未到期', r.renewed ? '已续签' : '未续签'])
      ],
      [
        ['单位延续（本年度参检 ' + nul(rn.unitBase) + ' 个，次年仍参检 ' + nul(rn.unitKept) + ' 个）'],
        ['单位', '当年参检人数', '次年是否参检'],
        ...(rn.unitRows || []).map((r) => [r.unitName, r.personCnt, r.nextYear ? '有' : '无'])
      ]
    ])
  } else if (t === 'channel') {
    if (!(ch.rows || []).length) return ElMessage.warning('当前页签没有数据可导出')
    csvDown(`渠道ROI_${y}年度.csv`, [[
      ['渠道', '订单', '人数', '应收', '实收', '收款率(%)', '客单价', '服务成本', '获客成本', '渠道毛利', 'ROI'],
      ...(ch.rows || []).map((r) => [r.channelName || r.channel, r.orderCnt, r.personCnt, r.receivable, r.paid, r.collectRate, r.avgPrice, r.serviceCost, r.acqCost, r.gross, r.roi === null || r.roi === undefined ? '未维护' : r.roi])
    ]])
  } else {
    if (!(item.rows || []).length) return ElMessage.warning('当前页签没有数据可导出')
    csvDown(`项目盈亏_${y}年度.csv`, [[
      ['检查项目', '科室', '次数', '收费额', '均价', '让价', '成本率(%)', '估算成本', '毛利', '毛利率(%)', '盈亏'],
      ...(item.rows || []).map((r) => [r.itemName, r.deptName, r.execCnt, r.amount, r.unitPrice, r.discountLoss, r.costRate, r.cost, r.gross, r.grossRate, r.loss ? '亏损' : '盈利'])
    ]])
  }
  ElMessage.success(`已导出「${TAB_NAME[t]}」${y} 年度数据`)
}

async function openRates () {
  rateOpen.value = true
  rateLoading.value = true
  try {
    const r = await bizApi.costRates()
    rate.rows = (r && r.rows) || []
    rate.note = (r && r.note) || ''
  } catch (e) {
    rate.rows = []
  } finally {
    rateLoading.value = false
  }
}

async function saveRate (row) {
  try {
    await bizApi.saveCostRate({
      rateType: row.rateType,
      rateKey: row.rateKey,
      rateValue: Number(row.ratePct) / 100,
      remark: row.remark
    })
    ElMessage.success(`${row.rateTypeName}「${row.rateKey}」成本率已保存为 ${row.ratePct}%`)
    row.sourceFlag = 1
    row.sourceName = '手工维护'
    reloadAll()
  } catch (e) { /* 拦截器已提示 */ }
}

async function resetRate (row) {
  try {
    const r = await bizApi.resetCostRate({ rateType: row.rateType, rateKey: row.rateKey })
    const v = Number((r && r.rateValue) || 0) * 100
    row.ratePct = Math.round(v * 10) / 10
    row.sourceFlag = 9
    row.sourceName = '默认值'
    ElMessage.success('已恢复默认成本率')
    reloadAll()
  } catch (e) { /* 拦截器已提示 */ }
}

onMounted(async () => {
  await loadOverview()
  await loadPackages()
})
</script>

<style scoped>
.biz-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 560px; gap: 10px; }
.kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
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
.list-toolbar .kw { width: 158px; }
.list-toolbar .sel-year { width: 118px; }
.bar-right { margin-left: auto; display: flex; gap: 8px; }
.list-table { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.tbl { flex: 1; min-height: 0; }
.muted { color: #9ca3af; font-size: 11.5px; }
.neg { color: #dd4a3a; font-weight: 600; }
.warn-t { color: #d97706; }

.sum { background: #f4f8fc; border-left: 3px solid #0f766e; border-radius: 6px; padding: 8px 12px;
  font-size: 12.5px; color: #1f2937; line-height: 1.8; margin-bottom: 10px; }
.sum b { color: #0f766e; font-size: 14px; }

.split { flex: 1; min-height: 0; display: flex; gap: 10px; }
.side-lg { flex: 1; min-width: 0; display: flex; flex-direction: column; border-right: 1px solid #f0f2f6; padding-right: 10px; }
.side-sm { width: 304px; flex: 0 0 304px; display: flex; flex-direction: column; }
.side-hd { font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 6px; }
.side-sub { font-weight: 400; color: #9ca3af; font-size: 11px; margin-left: 6px; }

.dr { padding: 0 4px; }
.dr-tip { background: #f4f8fc; border-left: 3px solid #0f766e; border-radius: 6px; padding: 8px 12px;
  font-size: 12.5px; color: #374151; line-height: 1.8; margin-bottom: 10px; }
</style>
