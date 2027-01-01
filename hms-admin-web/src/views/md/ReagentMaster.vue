<template>
  <div class="rgt-page">
    <div class="kpi-row">
      <div class="kpi"><div class="kpi-t">试剂品种</div><div class="kpi-v">{{ ov.reagentTotal || 0 }}</div></div>
      <div class="kpi"><div class="kpi-t">在库批号</div><div class="kpi-v">{{ ov.batchTotal || 0 }}</div></div>
      <div class="kpi warn"><div class="kpi-t">临期批号</div><div class="kpi-v">{{ ov.batchExpiring || 0 }}</div></div>
      <div class="kpi danger"><div class="kpi-t">已过期批号</div><div class="kpi-v">{{ ov.batchExpired || 0 }}</div></div>
      <div class="kpi warn"><div class="kpi-t">库存低于下限</div><div class="kpi-v">{{ ov.batchLow || 0 }}</div></div>
      <div class="kpi danger"><div class="kpi-t">待处理提醒</div><div class="kpi-v">{{ ov.alertPending || 0 }}</div>
        <div class="kpi-sub">逾期 {{ ov.alertOverdue || 0 }}</div>
      </div>
    </div>

    <section class="rgt-card">
      <div class="list-toolbar">
        <el-button type="primary" :icon="Plus" @click="openCreate">新增试剂</el-button>
        <el-input v-model="kw" placeholder="编码 / 名称 / 厂家 / 批号" clearable :prefix-icon="Search"
          class="kw" @keyup.enter="refresh" @clear="refresh" />
        <el-select v-if="tab === 'reagent'" v-model="fStatus" placeholder="状态" clearable class="sel" @change="refresh">
          <el-option label="启用" :value="1" />
          <el-option label="停用" :value="0" />
        </el-select>
        <el-select v-if="tab === 'reagent'" v-model="fExpire" placeholder="效期筛选" clearable class="sel" @change="refresh">
          <el-option label="30 天内到期" value="30" />
          <el-option label="60 天内到期" value="60" />
          <el-option label="90 天内到期" value="90" />
          <el-option label="已过期" value="expired" />
        </el-select>
        <el-select v-if="tab === 'batch'" v-model="bExpire" placeholder="效期筛选" clearable class="sel" @change="refresh">
          <el-option label="30 天内到期" value="30" />
          <el-option label="60 天内到期" value="60" />
          <el-option label="已过期" value="expired" />
        </el-select>
        <el-select v-if="tab === 'batch'" v-model="bStatus" placeholder="批号状态" clearable class="sel" @change="refresh">
          <el-option label="正常" :value="1" />
          <el-option label="临期" :value="2" />
          <el-option label="过期" :value="3" />
          <el-option label="用尽" :value="4" />
          <el-option label="停用" :value="9" />
        </el-select>
        <el-select v-if="tab === 'flow'" v-model="fFlowType" placeholder="流水类型" clearable class="sel" @change="refresh">
          <el-option label="入库" value="IN" />
          <el-option label="出库" value="OUT" />
          <el-option label="退库" value="RETURN" />
          <el-option label="报废" value="SCRAP" />
        </el-select>
        <el-button :icon="Search" @click="refresh">查询</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
        <div class="bar-right">
          <el-radio-group v-model="tab" size="small" @change="onTab">
            <el-radio-button label="reagent">试剂档案</el-radio-button>
            <el-radio-button label="batch">批号效期</el-radio-button>
            <el-radio-button label="flow">出入库流水</el-radio-button>
          </el-radio-group>
          <el-button plain :icon="RefreshRight" @click="scanAlerts">扫描到期提醒</el-button>
        </div>
      </div>

      <!-- 试剂档案 -->
      <div v-if="tab === 'reagent'" class="list-table">
        <el-table class="exp-main" ref="reagentTableRef" :data="rows" v-loading="loading" height="100%" size="small" border @row-dblclick="(r) => openDetail(r)">
          <el-table-column prop="reagentCode" label="编码" width="80">
            <template #default="{ row }"><span class="code">{{ row.reagentCode }}</span></template>
          </el-table-column>
          <el-table-column prop="reagentName" label="试剂名称" min-width="150" show-overflow-tooltip />
          <el-table-column prop="spec" label="规格" min-width="110" show-overflow-tooltip />
          <el-table-column prop="manufacturer" label="生产厂家" width="100" show-overflow-tooltip />
          <el-table-column prop="storageCondition" label="储存" width="70" />
          <el-table-column label="批号 / 库存" width="100" align="center">
            <template #default="{ row }">
              <span class="code">{{ row.batchCount || 0 }}</span>
              <span class="sep">/</span>
              <span>{{ fmtNum(row.totalQty) }}{{ row.measureUnit || '' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="nearestExpire" label="最近效期" width="92">
            <template #default="{ row }">{{ row.nearestExpire || '—' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="70" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="Number(row.status) === 1 ? 'success' : 'info'" effect="light">
                {{ row.statusName }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click.stop="openDetail(row)">批号</el-button>
              <el-button link type="primary" size="small" @click.stop="openEdit(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click.stop="removeReagent(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="empty">暂无试剂档案，点左上角「新增试剂」开始建账</div></template>
        </el-table>
      </div>

      <!-- 批号效期 -->
      <div v-if="tab === 'batch'" class="list-table">
        <el-table ref="batchTableRef" :data="batches" v-loading="batchLoading" height="100%" size="small" border>
          <el-table-column prop="batchNo" label="批号" width="110">
            <template #default="{ row }"><span class="code">{{ row.batchNo }}</span></template>
          </el-table-column>
          <el-table-column prop="reagentName" label="试剂名称" min-width="140" show-overflow-tooltip />
          <el-table-column prop="productionDate" label="生产日期" width="96" />
          <el-table-column prop="expireDate" label="有效期至" width="96" />
          <el-table-column label="剩余" width="104">
            <template #default="{ row }">
              <span class="due-tag" :class="expireClass(row.daysLeft)">{{ expireText(row.daysLeft) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="库存" width="100" align="right">
            <template #default="{ row }">
              <span :class="{ low: Number(row.minQty) > 0 && Number(row.qty) <= Number(row.minQty) }">
                {{ fmtNum(row.qty) }}{{ row.measureUnit || '' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="minQty" label="下限" width="70" align="right">
            <template #default="{ row }">{{ row.minQty ? fmtNum(row.minQty) : '—' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="70" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="batchTagType(row.status)" effect="light">{{ row.statusName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openFlow(row, 'OUT')">出库</el-button>
              <el-button link type="primary" size="small" @click="openFlow(row, 'IN')">入库</el-button>
              <el-button link type="primary" size="small" @click="openFlow(row, 'SCRAP')">报废</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="empty">还没有批号，先在试剂档案里「加批号」</div></template>
        </el-table>
      </div>

      <!-- 出入库流水 -->
      <div v-if="tab === 'flow'" class="list-table">
        <el-table ref="flowTableRef" :data="flows" v-loading="flowLoading" height="100%" size="small" border>
          <el-table-column prop="flowDate" label="日期" width="96" />
          <el-table-column label="类型" width="80" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="flowTagType(row.flowType)" effect="light">{{ row.flowTypeName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="reagentName" label="试剂名称" min-width="140" show-overflow-tooltip />
          <el-table-column prop="batchNo" label="批号" width="110">
            <template #default="{ row }"><span class="code">{{ row.batchNo || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="数量" width="100" align="right">
            <template #default="{ row }">{{ fmtNum(row.qty) }}{{ row.measureUnit || '' }}</template>
          </el-table-column>
          <el-table-column prop="target" label="领用 / 经办" width="130" show-overflow-tooltip />
          <el-table-column prop="operator" label="操作人" width="90" />
          <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
          <template #empty><div class="empty">还没有出入库记录</div></template>
        </el-table>
      </div>

      <div class="pager">
        <el-pagination background size="small" layout="total, sizes, prev, pager, next" :total="curTotal"
          v-model:current-page="pageNum" v-model:page-size="pageSize" :page-sizes="[20, 30, 50, 100]"
          @current-change="loadCurrent" @size-change="refresh" />
      </div>
    </section>

    <!-- 新增 / 编辑试剂 -->
    <el-dialog v-model="dlg" :title="form.reagentId ? '编辑试剂' : '新增试剂'" width="760px" top="9vh"
      :close-on-click-modal="false" destroy-on-close>
      <el-form :model="form" label-position="top">
        <div class="grid2">
          <el-form-item label="试剂编码">
            <el-input v-model="form.reagentCode" placeholder="留空自动生成 SJ0001" />
          </el-form-item>
          <el-form-item label="试剂名称" required>
            <el-input v-model="form.reagentName" placeholder="如：肌酐测定试剂盒（酶法）" />
          </el-form-item>
          <el-form-item label="规格"><el-input v-model="form.spec" placeholder="如：R1:4×60ml R2:4×15ml" /></el-form-item>
          <el-form-item label="计量单位"><el-input v-model="form.measureUnit" placeholder="盒 / 瓶 / ml" /></el-form-item>
          <el-form-item label="生产厂家"><el-input v-model="form.manufacturer" /></el-form-item>
          <el-form-item label="供应商"><el-input v-model="form.supplier" /></el-form-item>
          <el-form-item label="储存条件">
            <el-select v-model="form.storageCondition" placeholder="请选择" style="width:100%">
              <el-option label="2-8℃" value="2-8℃" />
              <el-option label="常温" value="常温" />
              <el-option label="-20℃" value="-20℃" />
            </el-select>
          </el-form-item>
          <el-form-item label="效期提前预警（天）">
            <el-input v-model="form.warnDays" placeholder="30" />
          </el-form-item>
          <el-form-item label="库存下限">
            <el-input v-model="form.minQty" placeholder="低于该值触发库存提醒" />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="form.status" style="width:100%">
              <el-option label="启用" :value="1" />
              <el-option label="停用" :value="0" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveReagent">保存</el-button>
      </template>
    </el-dialog>

    <!-- 批号建档 -->
    <el-dialog v-model="batchDlg" :title="'新增批号 · ' + (batchForm.reagentName || '')" width="600px"
      :close-on-click-modal="false" destroy-on-close>
      <el-form :model="batchForm" label-position="top">
        <div class="grid2">
          <el-form-item label="批号" required><el-input v-model="batchForm.batchNo" placeholder="如：B260601" /></el-form-item>
          <el-form-item label="生产日期">
            <el-date-picker v-model="batchForm.productionDate" type="date" value-format="YYYY-MM-DD"
              placeholder="选择日期" style="width:100%" />
          </el-form-item>
          <el-form-item label="有效期至" required>
            <el-date-picker v-model="batchForm.expireDate" type="date" value-format="YYYY-MM-DD"
              placeholder="选择日期" style="width:100%" />
          </el-form-item>
          <el-form-item label="期初库存">
            <el-input v-model="batchForm.qty" placeholder="0" />
          </el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="batchForm.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="batchDlg = false">取消</el-button>
        <el-button type="primary" :loading="batchSaving" @click="saveBatch">保存</el-button>
      </template>
    </el-dialog>

    <!-- 出入库 -->
    <el-dialog v-model="flowDlg" :title="flowTitle" width="560px" :close-on-click-modal="false" destroy-on-close>
      <el-form :model="flowForm" label-position="top">
        <div class="flow-hint">
          {{ flowForm.reagentName }} · 批号 {{ flowForm.batchNo }} · 当前库存
          <b>{{ fmtNum(flowForm.currentQty) }}{{ flowForm.measureUnit || '' }}</b>
        </div>
        <div class="grid2">
          <el-form-item label="类型">
            <el-select v-model="flowForm.flowType" style="width:100%">
              <el-option label="入库" value="IN" />
              <el-option label="出库" value="OUT" />
              <el-option label="退库" value="RETURN" />
              <el-option label="报废" value="SCRAP" />
            </el-select>
          </el-form-item>
          <el-form-item label="数量" required><el-input v-model="flowForm.qty" placeholder="0" /></el-form-item>
          <el-form-item label="发生日期">
            <el-date-picker v-model="flowForm.flowDate" type="date" value-format="YYYY-MM-DD"
              placeholder="默认今天" style="width:100%" />
          </el-form-item>
          <el-form-item label="领用科室 / 经办人"><el-input v-model="flowForm.target" /></el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="flowForm.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="flowDlg = false">取消</el-button>
        <el-button type="primary" :loading="flowSaving" @click="saveFlow">保存</el-button>
      </template>
    </el-dialog>

    <!-- 试剂详情抽屉 -->
    <el-drawer v-model="drawer" :title="cur.reagentName || '试剂档案'" size="760px">
      <div v-loading="detailLoading" class="drawer-body">
        <div class="arc-head">
          <div class="arc-title">
            <span class="code">{{ cur.reagentCode }}</span>
            <b>{{ cur.reagentName }}</b>
            <el-tag size="small" :type="Number(cur.status) === 1 ? 'success' : 'info'" effect="light">
              {{ cur.statusName }}
            </el-tag>
          </div>
          <div class="arc-sub">
            {{ [cur.spec, cur.manufacturer, cur.storageCondition].filter(Boolean).join(' · ') || '—' }}
          </div>
        </div>
        <div class="arc-grid">
          <div class="gi"><label>供应商</label><div>{{ cur.supplier || '—' }}</div></div>
          <div class="gi"><label>计量单位</label><div>{{ cur.measureUnit || '—' }}</div></div>
          <div class="gi"><label>预警天数</label><div>{{ cur.warnDays || '—' }} 天</div></div>
          <div class="gi"><label>库存下限</label><div>{{ cur.minQty ? fmtNum(cur.minQty) : '—' }}</div></div>
          <div class="gi"><label>在库批号</label><div>{{ cur.batchCount || 0 }} 个</div></div>
          <div class="gi"><label>可用库存</label><div>{{ fmtNum(cur.totalQty) }}{{ cur.measureUnit || '' }}</div></div>
          <div class="gi"><label>最近效期</label><div>{{ cur.nearestExpire || '—' }}</div></div>
          <div class="gi"><label>备注</label><div>{{ cur.remark || '—' }}</div></div>
        </div>

        <div class="rec-head">
          <b>批号与效期</b>
          <el-button size="small" type="primary" plain @click="openBatchDialog(cur)">新增批号</el-button>
        </div>
        <el-table :data="cur.batches || []" size="small" border max-height="260">
          <el-table-column prop="batchNo" label="批号" width="110">
            <template #default="{ row }"><span class="code">{{ row.batchNo }}</span></template>
          </el-table-column>
          <el-table-column prop="expireDate" label="有效期至" width="96" />
          <el-table-column label="剩余" width="116">
            <template #default="{ row }">
              <span class="due-tag" :class="expireClass(row.daysLeft)">{{ expireText(row.daysLeft) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="库存" width="96" align="right">
            <template #default="{ row }">{{ fmtNum(row.qty) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="70" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="batchTagType(row.status)" effect="light">{{ row.statusName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openFlow(row, 'OUT')">出库</el-button>
              <el-button link type="primary" size="small" @click="openFlow(row, 'IN')">入库</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="empty">还没有批号</div></template>
        </el-table>

        <div class="rec-head"><b>最近出入库</b></div>
        <el-table :data="curFlows" size="small" border max-height="220">
          <el-table-column prop="flowDate" label="日期" width="96" />
          <el-table-column label="类型" width="80" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="flowTagType(row.flowType)" effect="light">{{ row.flowTypeName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="batchNo" label="批号" width="110">
            <template #default="{ row }"><span class="code">{{ row.batchNo || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="数量" width="90" align="right">
            <template #default="{ row }">{{ fmtNum(row.qty) }}</template>
          </el-table-column>
          <el-table-column prop="target" label="领用 / 经办" min-width="120" show-overflow-tooltip />
          <el-table-column prop="operator" label="操作人" width="90" />
          <template #empty><div class="empty">还没有出入库记录</div></template>
        </el-table>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '试剂台账_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Plus, RefreshRight, Search, Download } from '@element-plus/icons-vue'
import { assetApi } from '@/utils/asset'


const ov = ref({})
const tab = ref('reagent')
const kw = ref('')
const fStatus = ref('')
const fExpire = ref('')
const bExpire = ref('')
const bStatus = ref('')
const fFlowType = ref('')
const pageNum = ref(1)
const pageSize = ref(20)
const curTotal = ref(0)
const loading = ref(false)
const batchLoading = ref(false)
const flowLoading = ref(false)

const rows = ref([])
const batches = ref([])
const flows = ref([])

const dlg = ref(false)
const saving = ref(false)
const form = reactive({})

const batchDlg = ref(false)
const batchSaving = ref(false)
const batchForm = reactive({})

const flowDlg = ref(false)
const flowSaving = ref(false)
const flowForm = reactive({})
const flowTitle = computed(() => {
  const map = { IN: '试剂入库', OUT: '试剂出库', RETURN: '试剂退库', SCRAP: '试剂报废' }
  return map[flowForm.flowType] || '出入库登记'
})

const drawer = ref(false)
const detailLoading = ref(false)
const cur = ref({})
const curFlows = ref([])

function fmtNum(v) {
  if (v === null || v === undefined || v === '') return '0'
  const n = Number(v)
  if (Number.isNaN(n)) return String(v)
  return n === Math.round(n) ? String(n) : n.toFixed(2)
}

function expireClass(d) {
  const n = Number(d)
  if (d === null || d === undefined) return ''
  if (n < 0) return 'overtime'
  if (n === 0) return 'today'
  return n <= 30 ? 'soon' : 'ok'
}

function expireText(d) {
  const n = Number(d)
  if (d === null || d === undefined) return '—'
  if (n < 0) return '过期 ' + Math.abs(n) + ' 天'
  if (n === 0) return '今天到期'
  return '剩 ' + n + ' 天'
}

function batchTagType(s) {
  const n = Number(s)
  return n === 1 ? 'success' : n === 2 ? 'warning' : n === 3 ? 'danger' : n === 4 ? 'info' : 'info'
}

function flowTagType(t) {
  return t === 'IN' ? 'success' : t === 'OUT' ? 'primary' : t === 'RETURN' ? 'warning' : 'danger'
}

async function loadOverview() {
  try {
    ov.value = (await assetApi.overview()) || {}
  } catch (e) {
    ov.value = {}
  }
}

async function loadReagents() {
  loading.value = true
  try {
    const d = await assetApi.reagentPage({
      keyword: kw.value.trim(),
      status: fStatus.value === '' ? null : fStatus.value,
      expire: fExpire.value,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    })
    rows.value = (d && d.records) || []
    curTotal.value = (d && Number(d.total)) || 0
  } finally {
    loading.value = false
  }
}

async function loadBatches() {
  batchLoading.value = true
  try {
    const d = await assetApi.batchPage({
      keyword: kw.value.trim(),
      expire: bExpire.value,
      status: bStatus.value || null,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    })
    batches.value = (d && d.records) || []
    curTotal.value = (d && Number(d.total)) || 0
  } finally {
    batchLoading.value = false
  }
}

async function loadFlows() {
  flowLoading.value = true
  try {
    const d = await assetApi.flowPage({
      keyword: kw.value.trim(),
      flowType: fFlowType.value,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    })
    flows.value = (d && d.records) || []
    curTotal.value = (d && Number(d.total)) || 0
  } finally {
    flowLoading.value = false
  }
}

const reagentTableRef = ref(null)
const batchTableRef = ref(null)
const flowTableRef = ref(null)

function currentTable() {
  return tab.value === 'reagent' ? reagentTableRef.value
    : tab.value === 'batch' ? batchTableRef.value : flowTableRef.value
}

function loadCurrent() {
  if (tab.value === 'reagent') loadReagents()
  else if (tab.value === 'batch') loadBatches()
  else loadFlows()
  nextTick(() => {
    const t = currentTable()
    if (t && t.doLayout) t.doLayout()
  })
}

function refresh() {
  pageNum.value = 1
  loadCurrent()
  loadOverview()
}

function onTab() {
  pageNum.value = 1
  loadCurrent()
  nextTick(() => {
    setTimeout(() => {
      const t = currentTable()
      if (t && t.doLayout) t.doLayout()
    }, 60)
  })
}

function openCreate() {
  Object.assign(form, {
    reagentId: null,
    reagentCode: '',
    reagentName: '',
    spec: '',
    measureUnit: '盒',
    manufacturer: '',
    supplier: '',
    storageCondition: '2-8℃',
    warnDays: 30,
    minQty: 0,
    status: 1,
    remark: ''
  })
  dlg.value = true
  assetApi
    .reagentNextCode()
    .then((d) => {
      if (!form.reagentId && d && d.reagentCode) form.reagentCode = d.reagentCode
    })
    .catch(() => {})
}

async function openEdit(row) {
  try {
    const d = await assetApi.reagentDetail(row.reagentId)
    Object.assign(form, { ...d })
  } catch (e) {
    return
  }
  dlg.value = true
}

async function saveReagent() {
  if (!(form.reagentName || '').trim()) {
    ElMessage.warning('请填写试剂名称')
    return
  }
  saving.value = true
  try {
    await assetApi.reagentSave({ ...form })
    ElMessage.success(form.reagentId ? '已保存' : '已新增试剂')
    dlg.value = false
    refresh()
  } finally {
    saving.value = false
  }
}

function openBatchDialog(row) {
  Object.assign(batchForm, {
    reagentId: row.reagentId,
    reagentName: row.reagentName || row.name || '',
    batchNo: '',
    productionDate: '',
    expireDate: '',
    qty: 0,
    remark: ''
  })
  batchDlg.value = true
}

async function saveBatch() {
  if (!(batchForm.batchNo || '').trim()) {
    ElMessage.warning('请填写批号')
    return
  }
  if (!batchForm.expireDate) {
    ElMessage.warning('请选择有效期')
    return
  }
  batchSaving.value = true
  try {
    await assetApi.batchSave({ ...batchForm })
    ElMessage.success('批号已建档')
    batchDlg.value = false
    refresh()
    if (drawer.value && cur.value.reagentId) openDetail(cur.value)
  } finally {
    batchSaving.value = false
  }
}

function openFlow(row, type) {
  Object.assign(flowForm, {
    batchId: row.batchId,
    batchNo: row.batchNo,
    reagentName: row.reagentName,
    measureUnit: row.measureUnit,
    currentQty: row.qty,
    flowType: type,
    qty: '',
    flowDate: new Date().toISOString().slice(0, 10),
    target: '',
    remark: ''
  })
  flowDlg.value = true
}

async function saveFlow() {
  const qty = Number(flowForm.qty)
  if (!qty || qty <= 0) {
    ElMessage.warning('数量必须大于 0')
    return
  }
  flowSaving.value = true
  try {
    const d = await assetApi.flowSave({ ...flowForm })
    ElMessage.success('已登记，当前库存 ' + fmtNum(d && d.qtyAfter))
    flowDlg.value = false
    refresh()
    if (drawer.value && cur.value.reagentId) openDetail(cur.value)
  } finally {
    flowSaving.value = false
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  try {
    cur.value = (await assetApi.reagentDetail(row.reagentId)) || {}
    const f = await assetApi.flowPage({ reagentId: row.reagentId, pageNum: 1, pageSize: 20 })
    curFlows.value = (f && f.records) || []
  } finally {
    detailLoading.value = false
  }
}

async function removeReagent(row) {
  try {
    await ElMessageBox.confirm(
      `确定删除试剂「${row.reagentName}」？其批号、出入库流水与提醒会一并清掉。`,
      '删除确认',
      { type: 'warning', confirmButtonText: '删除' }
    )
  } catch (e) {
    return
  }
  await assetApi.reagentRemove([row.reagentId])
  ElMessage.success('已删除')
  if (rows.value.length === 1 && pageNum.value > 1) pageNum.value -= 1
  refresh()
}

async function scanAlerts() {
  const d = await assetApi.alertScan(30)
  ElMessage.success(
    `扫描完成：新建 ${d.created || 0} 条、刷新 ${d.updated || 0} 条、推送站内消息 ${d.pushed || 0} 条`
  )
  refresh()
}

onMounted(() => {
  loadOverview()
  loadReagents()
  nextTick(() => {
    setTimeout(() => {
      const t = currentTable()
      if (t && t.doLayout) t.doLayout()
    }, 80)
  })
})
</script>

<style scoped>
.rgt-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 540px; gap: 10px; }

.kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px; padding: 10px 12px; }
.kpi.warn { border-left-color: #d97706; }
.kpi.danger { border-left-color: #dd4a3a; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 22px; font-weight: 700; color: #111827; line-height: 1.25; font-variant-numeric: tabular-nums; }
.kpi-sub { font-size: 11px; color: #9ca3af; }

.rgt-card { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #fff;
  border: 1px solid #eceef3; border-radius: 10px; padding: 12px 14px; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 232px; }
.list-toolbar .sel { width: 128px; }
.bar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; }

.list-table { flex: 1; min-height: 0; }
.pager { display: flex; justify-content: flex-end; padding-top: 8px; }
.code { font-family: Consolas, monospace; font-size: 12px; color: #0f766e; }
.sep { margin: 0 4px; color: #cbd5e1; }
.empty { padding: 26px 0; font-size: 12px; color: #9ca3af; }
.low { color: #b91c1c; font-weight: 600; }

.due-tag { font-size: 10.5px; padding: 0 5px; border-radius: 4px; background: #f3f4f6; color: #6b7280; line-height: 16px; }
.due-tag.ok { background: #ecfdf5; color: #0f766e; }
.due-tag.soon { background: #fffbeb; color: #b45309; }
.due-tag.today { background: #fef2f2; color: #b91c1c; }
.due-tag.overtime { background: #fee2e2; color: #b91c1c; font-weight: 600; }

.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }
.flow-hint { background: #f8fafc; border: 1px solid #eef2f7; border-radius: 8px; padding: 8px 10px;
  font-size: 12px; color: #475569; margin-bottom: 10px; }

.drawer-body { display: flex; flex-direction: column; gap: 12px; }
.arc-head { border-bottom: 1px solid #eef0f4; padding-bottom: 10px; }
.arc-title { display: flex; align-items: center; gap: 10px; font-size: 15px; }
.arc-title b { font-size: 16px; }
.arc-sub { margin-top: 6px; font-size: 12px; color: #6b7280; }

.arc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px 12px; }
.gi { background: #f8fafc; border: 1px solid #eef2f7; border-radius: 8px; padding: 7px 10px; min-width: 0; }
.gi label { display: block; font-size: 10.5px; color: #94a3b8; font-weight: 600; }
.gi div { font-size: 12.5px; color: #1f2937; margin-top: 2px; word-break: break-word; }

.rec-head { display: flex; align-items: center; justify-content: space-between; margin-top: 2px; }
.rec-head b { font-size: 13px; color: #111827; }
</style>


