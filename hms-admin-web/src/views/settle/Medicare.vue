<template>
  <div class="yb-page">
    <!-- ============ 看板 ============ -->
    <div class="yb-kpi">
      <div class="k"><b>{{ kpi.settleMonth }}</b><span>本月结算单</span></div>
      <div class="k"><b>{{ money(kpi.fundMonth) }}</b><span>本月统筹支付</span></div>
      <div class="k"><b>{{ money(kpi.selfMonth) }}</b><span>本月个人自付</span></div>
      <div class="k"><b>{{ kpi.unupload }}</b><span>待上传</span></div>
      <div class="k"><b>{{ kpi.rejectOpen }}</b><span>待处理拒付</span></div>
      <div class="k"><b>{{ kpi.catalogCount }}</b><span>目录映射</span></div>
      <div class="k k-wide">
        <b class="k-adapter">{{ adapterText }}</b>
        <span>上传通道 · 统筹比例 {{ kpi.fundRatio }}%</span>
      </div>
    </div>

    <el-tabs v-model="tab" class="yb-tabs">
      <!-- ==================== 医保结算单 ==================== -->
      <el-tab-pane label="医保结算单" name="settle">
        <div class="yb-bar">
          <el-input v-model="stKeyword" placeholder="结算单号 / 就诊号 / 体检号 / 姓名" clearable style="width: 260px"
            @keyup.enter="reloadSettle" @clear="reloadSettle" />
          <el-select v-model="stUpload" placeholder="全部上传状态" clearable style="width: 150px" @change="reloadSettle">
            <el-option label="全部上传状态" value="" />
            <el-option label="未上传" :value="0" />
            <el-option label="已上传待回执" :value="1" />
            <el-option label="回执成功" :value="2" />
            <el-option label="拒付" :value="3" />
          </el-select>
          <el-button @click="reloadSettle">查询</el-button>
          <span class="yb-hint">共 {{ stTotal }} 张</span>
        </div>
        <ProTable ref="settleTableRef" :columns="settleColumns" :fetch="fetchSettle" actions :action-width="168"
          storage-key="hms-cols-medicare-settle" page-code="/settle/medicare" hide-export>
          <template #toolbar>
            <el-button type="primary" class="yb-primary" @click="openSettle()">新建医保结算</el-button>
          </template>
          <template #col-insuranceType="{ row }">
            <span class="yb-badge info">{{ insuranceText(row.insuranceType) }}</span>
          </template>
          <template #col-totalAmount="{ row }">{{ money(row.totalAmount) }}</template>
          <template #col-fundAmount="{ row }"><span class="yb-fund">{{ money(row.fundAmount) }}</span></template>
          <template #col-selfAmount="{ row }">{{ money(row.selfAmount) }}</template>
          <template #col-uploadStatus="{ row }">
            <span class="yb-badge" :class="uploadClass(row.uploadStatus, row.status)">{{ uploadText(row.uploadStatus, row.status) }}</span>
          </template>
          <template #actions="{ row }">
            <template v-if="row && row.id">
              <el-button link type="primary" @click="openSettleDetail(row)">详情</el-button>
              <el-button v-if="row.status === 1 && row.uploadStatus !== 2" link @click="uploadSettle(row)">上传</el-button>
              <el-button v-if="row.status === 1 && row.uploadStatus !== 2" link type="danger"
                @click="cancelSettle(row)">作废</el-button>
                      </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ==================== 目录映射 ==================== -->
      <el-tab-pane label="医保目录映射" name="catalog">
        <div class="yb-bar">
          <el-input v-model="catKeyword" placeholder="本地编码 / 名称 / 医保编码" clearable style="width: 220px"
            @keyup.enter="reloadCatalog" @clear="reloadCatalog" />
          <el-select v-model="catType" placeholder="全部类型" clearable style="width: 132px" @change="reloadCatalog">
            <el-option label="全部类型" value="" />
            <el-option label="诊疗项目" value="ITEM" />
            <el-option label="耗材" value="MATERIAL" />
            <el-option label="药品" value="DRUG" />
          </el-select>
          <el-button @click="reloadCatalog">查询</el-button>
          <span class="yb-hint">已映射 {{ catTotal }} 条 · 未映射 {{ unmatchedTotal }} 个项目</span>
        </div>
        <ProTable ref="catTableRef" :columns="catColumns" :fetch="fetchCatalog" actions :action-width="120"
          storage-key="hms-cols-medicare-catalog" page-code="/settle/medicare" hide-export>
          <template #toolbar>
            <el-button type="primary" class="yb-primary" @click="openCatalog()">新建映射</el-button>
          </template>
          <template #col-ybCategory="{ row }">
            <span class="yb-badge" :class="categoryClass(row.ybCategory)">{{ row.ybCategory || '—' }}</span>
          </template>
          <template #col-selfRatio="{ row }">{{ row.selfRatio === null ? '—' : Number(row.selfRatio) + '%' }}</template>
          <template #col-limitPrice="{ row }">{{ row.limitPrice === null ? '—' : money(row.limitPrice) }}</template>
          <template #col-status="{ row }">
            <span class="yb-badge" :class="row.status === 1 ? 'ok' : 'off'">{{ row.status === 1 ? '启用' : '停用' }}</span>
          </template>
          <template #actions="{ row }">
            <template v-if="row && row.id">
              <el-button link @click="openCatalog(row)">改</el-button>
              <el-button link type="danger" @click="removeCatalog(row)">删除</el-button>
                      </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ==================== 拒付台账 ==================== -->
      <el-tab-pane label="拒付台账" name="reject">
        <div class="yb-bar">
          <el-input v-model="rjKeyword" placeholder="结算单号 / 体检号 / 拒付原因" clearable style="width: 240px"
            @keyup.enter="reloadReject" @clear="reloadReject" />
          <el-select v-model="rjStatus" placeholder="全部处理状态" clearable style="width: 150px" @change="reloadReject">
            <el-option label="全部处理状态" value="" />
            <el-option label="待处理" :value="0" />
            <el-option label="已整改" :value="1" />
            <el-option label="已申诉" :value="2" />
            <el-option label="放弃" :value="3" />
          </el-select>
          <el-button @click="reloadReject">查询</el-button>
          <span class="yb-hint">共 {{ rjTotal }} 笔</span>
        </div>
        <ProTable ref="rjTableRef" :columns="rjColumns" :fetch="fetchReject" actions :action-width="168"
          storage-key="hms-cols-medicare-reject" page-code="/settle/medicare" hide-export>
          <template #col-rejectAmount="{ row }"><span class="yb-self">{{ money(row.rejectAmount) }}</span></template>
          <template #col-handleStatus="{ row }">
            <span class="yb-badge" :class="rjClass(row.handleStatus)">{{ rjText(row.handleStatus) }}</span>
          </template>
          <template #actions="{ row }">
            <template v-if="row && row.id">
              <template v-if="row.handleStatus === 0">
                <el-button link type="primary" @click="handleReject(row, 1)">整改</el-button>
                <el-button link @click="handleReject(row, 2)">申诉</el-button>
                <el-button link type="danger" @click="handleReject(row, 3)">放弃</el-button>
              </template>
              <span v-else class="yb-done">{{ row.handler || '—' }}</span>
                      </template>
          </template>
        </ProTable>
      </el-tab-pane>
    </el-tabs>

    <!-- ============ 结算单弹窗 ============ -->
    <el-dialog v-model="stDlg" :title="stForm.id ? '编辑医保结算单' : '新建医保结算'" width="1000px" append-to-body destroy-on-close>
      <div class="yb-form">
        <el-input v-model="stForm.visitNo" placeholder=" " clearable /><label>就诊号</label>
        <el-input v-model="stForm.peNo" placeholder=" " clearable /><label>体检号</label>
        <el-input v-model="stForm.personName" placeholder=" " clearable /><label>姓名</label>
        <el-input v-model="stForm.idCardNo" placeholder=" " clearable /><label>证件号</label>
        <el-select v-model="stForm.insuranceType" placeholder=" ">
          <el-option label="职工医保" value="EMPLOYEE" />
          <el-option label="居民医保" value="RESIDENT" />
          <el-option label="离休" value="RETIRE" />
          <el-option label="其他" value="OTHER" />
        </el-select><label>参保类型</label>
        <el-input v-model="stForm.insuranceNo" placeholder=" " clearable /><label>医保卡号 / 电子凭证</label>
        <el-input-number v-model="stForm.fundRatio" :min="0" :max="100" :step="5" controls-position="right" style="width:100%" /><label>统筹比例(%)</label>
        <el-input-number v-model="stForm.accountAmount" :min="0" :precision="2" :step="10" controls-position="right" style="width:100%" /><label>个人账户支付</label>
        <el-input v-model="stForm.remark" placeholder=" " clearable /><label>备注</label>
      </div>

      <div class="yb-sec">
        <div class="yb-sec-head">
          <b>结算明细</b>
          <span class="yb-hint">选项目即按目录映射自动算「纳入 / 统筹 / 自付」，未映射项目全额自付</span>
          <el-button size="small" class="yb-primary" @click="addItem">＋ 添加一行</el-button>
        </div>
        <el-table :data="stForm.items" size="small" border max-height="300">
          <el-table-column label="体检项目" min-width="230">
            <template #default="{ row }">
              <el-select v-model="row.itemCode" filterable remote reserve-keyword placeholder="输入编码或名称搜索"
                :remote-method="searchItems" :loading="itemLoading" style="width: 100%" @change="(v) => pickItem(row, v)">
                <el-option v-for="o in itemOptions" :key="o.itemCode" :label="o.itemCode + ' ' + o.itemName"
                  :value="o.itemCode" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="金额" width="112">
            <template #default="{ row }">
              <el-input-number v-model="row.amount" :min="0" :precision="2" :step="10" size="small"
                controls-position="right" style="width:100%" />
            </template>
          </el-table-column>
          <el-table-column prop="ybCategory" label="类别" width="70" align="center">
            <template #default="{ row }"><span class="yb-badge" :class="categoryClass(row.ybCategory)">{{ row.ybCategory || '—' }}</span></template>
          </el-table-column>
          <el-table-column prop="ybAmount" label="纳入" width="94" align="right">
            <template #default="{ row }">{{ money(row.ybAmount) }}</template>
          </el-table-column>
          <el-table-column prop="fundAmount" label="统筹" width="94" align="right">
            <template #default="{ row }"><span class="yb-fund">{{ money(row.fundAmount) }}</span></template>
          </el-table-column>
          <el-table-column prop="selfAmount" label="自付" width="94" align="right">
            <template #default="{ row }">{{ money(row.selfAmount) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="62" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" @click="stForm.items.splice($index, 1)">删</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="yb-empty">点「添加一行」录入结算明细</div></template>
        </el-table>
      </div>

      <div class="yb-total">
        <span>总金额 <b>{{ money(sumTotal) }}</b></span>
        <span>纳入医保 <b>{{ money(sumYb) }}</b></span>
        <span>统筹支付 <b class="yb-fund">{{ money(sumFund) }}</b></span>
        <span>个人自付 <b>{{ money(sumSelf) }}</b></span>
        <span>个人账户 <b>{{ money(stForm.accountAmount || 0) }}</b></span>
        <span>现金 <b class="yb-self">{{ money(cashAmount) }}</b></span>
      </div>

      <template #footer>
        <el-button @click="stDlg = false">取消</el-button>
        <el-button :loading="trying" @click="tryCalc">试算</el-button>
        <el-button type="primary" class="yb-primary" :loading="saving" @click="saveSettle">保存</el-button>
      </template>
    </el-dialog>

    <!-- ============ 结算单详情抽屉 ============ -->
    <el-drawer v-model="stDrawer" :title="'医保结算单详情'" size="720px" append-to-body>
      <div v-loading="stLoading" class="yb-detail">
        <template v-if="stDetail">
          <div class="yb-head">
            <div class="yb-no">
              <span class="yb-code">{{ stDetail.settleNo }}</span>
              <span class="yb-badge" :class="uploadClass(stDetail.uploadStatus, stDetail.status)">{{ uploadText(stDetail.uploadStatus, stDetail.status) }}</span>
            </div>
            <div class="yb-grid">
              <div v-for="g in stGrid" :key="g.label" class="gi">
                <label>{{ g.label }}</label>
                <div>{{ g.value === '' || g.value === null || g.value === undefined ? '—' : g.value }}</div>
              </div>
            </div>
          </div>
          <div class="yb-sec">
            <div class="yb-sec-head"><b>明细</b></div>
            <el-table :data="stDetail.items || []" size="small" border max-height="380">
              <el-table-column prop="itemName" label="项目" min-width="150" />
              <el-table-column prop="ybCategory" label="类别" width="66" align="center" />
              <el-table-column prop="amount" label="金额" width="88" align="right">
                <template #default="{ row }">{{ money(row.amount) }}</template>
              </el-table-column>
              <el-table-column prop="ybAmount" label="纳入" width="88" align="right">
                <template #default="{ row }">{{ money(row.ybAmount) }}</template>
              </el-table-column>
              <el-table-column prop="fundAmount" label="统筹" width="88" align="right">
                <template #default="{ row }">{{ money(row.fundAmount) }}</template>
              </el-table-column>
              <el-table-column prop="selfAmount" label="自付" width="88" align="right">
                <template #default="{ row }">{{ money(row.selfAmount) }}</template>
              </el-table-column>
              <el-table-column label="匹配" width="72" align="center">
                <template #default="{ row }">
                  <span class="yb-badge" :class="row.matched ? 'ok' : 'warn'">{{ row.matched ? '已匹配' : '未匹配' }}</span>
                </template>
              </el-table-column>
              <template #empty><div class="yb-empty">无明细</div></template>
            </el-table>
          </div>
        </template>
      </div>
      <template #footer>
        <el-button @click="openReject(stDetail)">登记拒付</el-button>
        <el-button @click="stDrawer = false">关闭</el-button>
      </template>
    </el-drawer>

    <!-- ============ 目录映射弹窗 ============ -->
    <el-dialog v-model="catDlg" :title="catForm.id ? '修改医保目录映射' : '新建医保目录映射'" width="620px" append-to-body destroy-on-close>
      <div class="yb-form two">
        <el-select v-model="catForm.catalogType" :disabled="!!catForm.id" placeholder=" ">
          <el-option label="诊疗项目" value="ITEM" />
          <el-option label="耗材" value="MATERIAL" />
          <el-option label="药品" value="DRUG" />
        </el-select><label>目录类型</label>
        <el-select v-model="catForm.itemCode" filterable remote reserve-keyword placeholder=" " :disabled="!!catForm.id"
          :remote-method="searchItems" :loading="itemLoading" style="width:100%" @change="(v) => pickCatItem(v)">
          <el-option v-for="o in itemOptions" :key="o.itemCode" :label="o.itemCode + ' ' + o.itemName" :value="o.itemCode" />
        </el-select><label>本地项目</label>
        <el-input v-model="catForm.ybCode" placeholder=" " clearable /><label>医保目录编码</label>
        <el-input v-model="catForm.ybName" placeholder=" " clearable /><label>医保目录名称</label>
        <el-select v-model="catForm.ybCategory" placeholder=" ">
          <el-option label="甲类" value="甲" />
          <el-option label="乙类" value="乙" />
          <el-option label="丙类" value="丙" />
        </el-select><label>目录类别</label>
        <el-input-number v-model="catForm.selfRatio" :min="0" :max="100" :step="5" controls-position="right" style="width:100%" /><label>乙类先行自付(%)</label>
        <el-input-number v-model="catForm.limitPrice" :min="0" :precision="2" :step="10" controls-position="right" style="width:100%" /><label>医保限价</label>
        <el-select v-model="catForm.status" placeholder=" ">
          <el-option label="启用" :value="1" />
          <el-option label="停用" :value="0" />
        </el-select><label>状态</label>
        <el-input v-model="catForm.remark" placeholder=" " clearable /><label>备注</label>
      </div>
      <template #footer>
        <el-button @click="catDlg = false">取消</el-button>
        <el-button type="primary" class="yb-primary" :loading="saving" @click="saveCatalog">保存</el-button>
      </template>
    </el-dialog>

    <!-- ============ 拒付登记弹窗 ============ -->
    <el-dialog v-model="rjDlg" title="登记医保拒付" width="520px" append-to-body destroy-on-close>
      <div class="yb-form one">
        <el-input v-model="rjForm.settleNo" placeholder=" " :disabled="!!rjForm.settleId" /><label>结算单号</label>
        <el-input v-model="rjForm.rejectCode" placeholder=" " clearable /><label>拒付码</label>
        <el-input v-model="rjForm.rejectReason" placeholder=" " type="textarea" :rows="2" /><label>拒付原因</label>
        <el-input-number v-model="rjForm.rejectAmount" :min="0" :precision="2" :step="10" controls-position="right" style="width:100%" /><label>拒付金额</label>
      </div>
      <template #footer>
        <el-button @click="rjDlg = false">取消</el-button>
        <el-button type="primary" class="yb-primary" :loading="saving" @click="saveReject">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'

const D = '/admin/v2/medicare-settle'
const tab = ref('settle')
const saving = ref(false)
const trying = ref(false)

const kpi = reactive({ settleMonth: 0, fundMonth: 0, selfMonth: 0, unupload: 0, rejectOpen: 0, catalogCount: 0, adapter: 'NONE', fundRatio: '70' })
const adapterText = computed(() => ({ NONE: '未配置', MOCK: '模拟通道', HIS: 'HIS 前置机' }[kpi.adapter] || kpi.adapter))

function money(v) {
  const n = Number(v || 0)
  return '¥' + n.toFixed(2)
}
function insuranceText(v) {
  return ({ EMPLOYEE: '职工', RESIDENT: '居民', RETIRE: '离休', OTHER: '其他' }[v] || v || '—')
}
function uploadText(s, st) {
  if (st === 2) return '已作废'
  return ({ 0: '未上传', 1: '待回执', 2: '回执成功', 3: '拒付' }[s] || '未上传')
}
function uploadClass(s, st) {
  if (st === 2) return 'off'
  return ({ 0: 'warn', 1: 'info', 2: 'ok', 3: 'bad' }[s] || 'warn')
}
function categoryClass(c) {
  return ({ 甲: 'ok', 乙: 'info', 丙: 'bad' }[c] || 'off')
}
function rjText(s) {
  return ({ 0: '待处理', 1: '已整改', 2: '已申诉', 3: '放弃' }[s] || '—')
}
function rjClass(s) {
  return ({ 0: 'bad', 1: 'ok', 2: 'info', 3: 'off' }[s] || 'off')
}

/* ---------------- 看板 ---------------- */
async function loadKpi() {
  const d = await safeCall(request.get(D + '/summary', { silent: true }), null)
  if (d) Object.assign(kpi, d)
}

/* ---------------- 结算单 ---------------- */
const settleTableRef = ref(null)
const stKeyword = ref('')
const stUpload = ref('')
const stTotal = ref(0)
const settleColumns = [
  { prop: 'settleNo', label: '结算单号', width: 158 },
  { prop: 'visitNo', label: '就诊号', width: 152 },
  { prop: 'peNo', label: '体检号', width: 152 },
  { prop: 'personName', label: '姓名', width: 100 },
  { prop: 'insuranceType', label: '参保', width: 84 },
  { prop: 'totalAmount', label: '总金额', width: 96, align: 'right' },
  { prop: 'fundAmount', label: '统筹', width: 96, align: 'right' },
  { prop: 'selfAmount', label: '自付', width: 96, align: 'right' },
  { prop: 'uploadStatus', label: '上传', width: 100 },
  { prop: 'createTime', label: '创建时间', width: 132 }
]
function fetchSettle(params) {
  return fetchList(D + '/settle/list', {
    uploadStatus: stUpload.value === '' ? undefined : stUpload.value,
    keyword: stKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { stTotal.value = r.total; return r })
}
function reloadSettle() { settleTableRef.value?.load?.(); loadKpi() }

const stDlg = ref(false)
const stForm = reactive({ id: null, settleNo: '', visitNo: '', peNo: '', personName: '', idCardNo: '', insuranceType: 'EMPLOYEE', insuranceNo: '', fundRatio: 70, accountAmount: 0, remark: '', items: [] })
const sumTotal = computed(() => stForm.items.reduce((s, it) => s + (Number(it.amount) || 0), 0))
const sumYb = computed(() => stForm.items.reduce((s, it) => s + (Number(it.ybAmount) || 0), 0))
const sumFund = computed(() => stForm.items.reduce((s, it) => s + (Number(it.fundAmount) || 0), 0))
const sumSelf = computed(() => stForm.items.reduce((s, it) => s + (Number(it.selfAmount) || 0), 0))
const cashAmount = computed(() => Math.max(0, sumSelf.value - (Number(stForm.accountAmount) || 0)))

const itemOptions = ref([])
const itemLoading = ref(false)
async function searchItems(kw) {
  itemLoading.value = true
  try {
    const d = await safeCall(request.get(D + '/catalog/options', { params: { keyword: kw || undefined, size: 60 }, silent: true }), [])
    itemOptions.value = Array.isArray(d) ? d : []
  } finally { itemLoading.value = false }
}
function pickItem(row, code) {
  const o = itemOptions.value.find((x) => x.itemCode === code)
  if (o) {
    row.itemName = o.itemName
    if (!row.amount || Number(row.amount) === 0) row.amount = Number(o.price || 0)
    row.ybCategory = o.ybCategory || ''
  }
}
function addItem() { stForm.items.push({ itemCode: '', itemName: '', amount: 0, ybCategory: '', ybAmount: 0, fundAmount: 0, selfAmount: 0 }) }
function openSettle() {
  Object.assign(stForm, { id: null, settleNo: '', visitNo: '', peNo: '', personName: '', idCardNo: '', insuranceType: 'EMPLOYEE', insuranceNo: '', fundRatio: Number(kpi.fundRatio || 70), accountAmount: 0, remark: '', items: [] })
  addItem()
  searchItems('')
  stDlg.value = true
}
async function tryCalc() {
  if (!stForm.items.filter((it) => it.itemCode || it.itemName).length) return ElMessage.warning('请先添加结算明细')
  trying.value = true
  try {
    const d = await safeCall(request.post(D + '/settle/preview', {
      items: stForm.items.map((it) => ({ itemCode: it.itemCode, itemName: it.itemName, amount: it.amount })),
      fundRatio: stForm.fundRatio
    }, { silent: true }), null)
    if (!d) return
    stForm.items = (d.items || []).map((it) => ({ ...it }))
    ElMessage.success(`试算完成：统筹 ${money(d.fundAmount)}，自付 ${money(d.selfAmount)}`)
  } finally { trying.value = false }
}
async function saveSettle() {
  if (!stForm.visitNo) return ElMessage.warning('请填写就诊号')
  if (!stForm.items.filter((it) => it.itemCode || it.itemName).length) return ElMessage.warning('请至少添加一行结算明细')
  saving.value = true
  try {
    const body = {
      id: stForm.id || undefined,
      visitNo: stForm.visitNo,
      peNo: stForm.peNo,
      personName: stForm.personName,
      idCardNo: stForm.idCardNo,
      insuranceType: stForm.insuranceType,
      insuranceNo: stForm.insuranceNo,
      fundRatio: stForm.fundRatio,
      accountAmount: stForm.accountAmount,
      operator: 'admin',
      remark: stForm.remark,
      items: stForm.items.map((it) => ({ itemCode: it.itemCode, itemName: it.itemName, amount: it.amount }))
    }
    const d = await safeCall(request.post(D + '/settle/save', body, { silent: true }), null)
    if (!d) return
    ElMessage.success(`已保存：${d.settleNo}，统筹 ${money(d.fundAmount)}，自付 ${money(d.selfAmount)}`)
    stDlg.value = false
    reloadSettle()
  } finally { saving.value = false }
}
async function uploadSettle(row) {
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/settle/upload', { settleId: row.id }, { silent: true }), null)
    if (!d) return
    ElMessage.success(`已上传（${d.adapter}），回执号 ${d.receiptNo}`)
    reloadSettle()
  } finally { saving.value = false }
}
async function cancelSettle(row) {
  let reason = ''
  try {
    const r = await ElMessageBox.prompt(`作废 ${row.settleNo}？请填写作废原因`, '作废医保结算单', {
      inputPlaceholder: '如：重复结算 / 参保信息录错',
      inputValidator: (v) => (v && v.trim() ? true : '请填写作废原因')
    })
    reason = r.value
  } catch { return }
  const d = await safeCall(request.post(D + '/settle/cancel', { id: row.id, reason }, { silent: true }), null)
  if (!d) return
  ElMessage.success('已作废')
  reloadSettle()
}

/* ---------------- 详情 ---------------- */
const stDrawer = ref(false)
const stLoading = ref(false)
const stDetail = ref(null)
const stGrid = computed(() => {
  const d = stDetail.value || {}
  return [
    { label: '就诊号', value: d.visitNo },
    { label: '体检号', value: d.peNo },
    { label: '姓名', value: d.personName },
    { label: '证件号', value: d.idCardNo },
    { label: '参保类型', value: insuranceText(d.insuranceType) },
    { label: '医保卡号', value: d.insuranceNo },
    { label: '总金额', value: money(d.totalAmount) },
    { label: '纳入范围', value: money(d.ybAmount) },
    { label: '统筹支付', value: money(d.fundAmount) },
    { label: '个人自付', value: money(d.selfAmount) },
    { label: '个人账户', value: money(d.accountAmount) },
    { label: '现金支付', value: money(d.cashAmount) },
    { label: '统筹比例', value: d.fundRatio === null || d.fundRatio === undefined ? '—' : Number(d.fundRatio) + '%' },
    { label: '上传通道', value: d.adapterCode || '—' },
    { label: '回执号', value: d.receiptNo },
    { label: '上传时间', value: d.uploadTime },
    { label: '经办人', value: d.operator },
    { label: '创建时间', value: d.createTime },
    { label: '备注', value: d.remark },
    { label: '作废原因', value: d.voidReason }
  ]
})
async function openSettleDetail(row) {
  stDetail.value = null
  stDrawer.value = true
  stLoading.value = true
  try {
    stDetail.value = await safeCall(request.get(D + '/settle/detail', { params: { id: row.id }, silent: true }), null)
  } finally { stLoading.value = false }
}

/* ---------------- 目录映射 ---------------- */
const catTableRef = ref(null)
const catKeyword = ref('')
const catType = ref('')
const catTotal = ref(0)
const unmatchedTotal = ref(0)
const catColumns = [
  { prop: 'itemCode', label: '本地编码', width: 118 },
  { prop: 'itemName', label: '本地名称', minWidth: 150 },
  { prop: 'ybCode', label: '医保编码', width: 132 },
  { prop: 'ybName', label: '医保名称', minWidth: 150 },
  { prop: 'ybCategory', label: '类别', width: 76 },
  { prop: 'selfRatio', label: '先行自付', width: 96, align: 'right' },
  { prop: 'limitPrice', label: '限价', width: 96, align: 'right' },
  { prop: 'status', label: '状态', width: 80 }
]
function fetchCatalog(params) {
  return fetchList(D + '/catalog/list', {
    type: catType.value || undefined,
    keyword: catKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { catTotal.value = r.total; return r })
}
async function loadUnmatched() {
  const d = await safeCall(request.get(D + '/catalog/unmatched', { params: { page: 1, size: 1 }, silent: true }), null)
  if (d) unmatchedTotal.value = Number(d.total) || 0
}
function reloadCatalog() { catTableRef.value?.load?.(); loadUnmatched(); loadKpi() }

const catDlg = ref(false)
const catForm = reactive({ id: null, catalogType: 'ITEM', itemCode: '', itemName: '', ybCode: '', ybName: '', ybCategory: '乙', selfRatio: 0, limitPrice: 0, status: 1, remark: '' })
function openCatalog(row) {
  if (row) Object.assign(catForm, { id: row.id, catalogType: row.catalogType, itemCode: row.itemCode, itemName: row.itemName, ybCode: row.ybCode || '', ybName: row.ybName || '', ybCategory: row.ybCategory || '乙', selfRatio: Number(row.selfRatio || 0), limitPrice: Number(row.limitPrice || 0), status: row.status, remark: row.remark || '' })
  else Object.assign(catForm, { id: null, catalogType: 'ITEM', itemCode: '', itemName: '', ybCode: '', ybName: '', ybCategory: '乙', selfRatio: 0, limitPrice: 0, status: 1, remark: '' })
  searchItems('')
  catDlg.value = true
}
function pickCatItem(code) {
  const o = itemOptions.value.find((x) => x.itemCode === code)
  if (o) catForm.itemName = o.itemName
}
async function saveCatalog() {
  if (!catForm.itemCode) return ElMessage.warning('请选择本地项目')
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/catalog/save', {
      id: catForm.id || undefined,
      catalogType: catForm.catalogType,
      itemCode: catForm.itemCode,
      itemName: catForm.itemName,
      ybCode: catForm.ybCode,
      ybName: catForm.ybName,
      ybCategory: catForm.ybCategory,
      selfRatio: catForm.selfRatio,
      limitPrice: catForm.limitPrice,
      status: catForm.status,
      remark: catForm.remark,
      operator: 'admin'
    }, { silent: true }), null)
    if (!d) return
    ElMessage.success('已保存映射')
    catDlg.value = false
    reloadCatalog()
  } finally { saving.value = false }
}
async function removeCatalog(row) {
  try {
    await ElMessageBox.confirm(`删除「${row.itemName}」的医保映射？删除后该项目结算将按未匹配全额自付。`, '删除映射')
  } catch { return }
  const d = await safeCall(request.post(D + '/catalog/delete', { id: row.id }, { silent: true }), null)
  if (!d) return
  ElMessage.success('已删除')
  reloadCatalog()
}

/* ---------------- 拒付 ---------------- */
const rjTableRef = ref(null)
const rjKeyword = ref('')
const rjStatus = ref('')
const rjTotal = ref(0)
const rjColumns = [
  { prop: 'settleNo', label: '结算单号', width: 158 },
  { prop: 'peNo', label: '体检号', width: 132 },
  { prop: 'rejectCode', label: '拒付码', width: 100 },
  { prop: 'rejectReason', label: '拒付原因', minWidth: 220 },
  { prop: 'rejectAmount', label: '拒付金额', width: 100, align: 'right' },
  { prop: 'handleStatus', label: '处理状态', width: 100 },
  { prop: 'createTime', label: '登记时间', width: 132 }
]
function fetchReject(params) {
  return fetchList(D + '/reject/list', {
    handleStatus: rjStatus.value === '' ? undefined : rjStatus.value,
    keyword: rjKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { rjTotal.value = r.total; return r })
}
function reloadReject() { rjTableRef.value?.load?.(); loadKpi() }

const rjDlg = ref(false)
const rjForm = reactive({ settleId: null, settleNo: '', rejectCode: '', rejectReason: '', rejectAmount: 0 })
function openReject(detail) {
  if (detail) Object.assign(rjForm, { settleId: detail.id, settleNo: detail.settleNo || '', rejectCode: '', rejectReason: '', rejectAmount: Number(detail.selfAmount || 0) })
  else Object.assign(rjForm, { settleId: null, settleNo: '', rejectCode: '', rejectReason: '', rejectAmount: 0 })
  rjDlg.value = true
}
async function saveReject() {
  if (!rjForm.rejectReason) return ElMessage.warning('请填写拒付原因')
  saving.value = true
  try {
    const d = await safeCall(request.post(D + '/reject/save', {
      settleId: rjForm.settleId || undefined,
      settleNo: rjForm.settleNo,
      rejectCode: rjForm.rejectCode,
      rejectReason: rjForm.rejectReason,
      rejectAmount: rjForm.rejectAmount,
      operator: 'admin'
    }, { silent: true }), null)
    if (!d) return
    ElMessage.success('已登记拒付')
    rjDlg.value = false
    stDrawer.value = false
    reloadReject(); reloadSettle(); loadKpi()
  } finally { saving.value = false }
}
async function handleReject(row, status) {
  const label = ({ 1: '整改', 2: '申诉', 3: '放弃' })[status]
  if (status === 3) {
    try { await ElMessageBox.confirm('放弃后该笔拒付不再跟踪，确定？', '放弃拒付') } catch { return }
  }
  const d = await safeCall(request.post(D + '/reject/handle', { id: row.id, handleStatus: status, handler: 'admin', handleNote: label }, { silent: true }), null)
  if (!d) return
  ElMessage.success(`已标记「${label}」`)
  reloadReject(); loadKpi()
}

onMounted(() => { loadKpi(); loadUnmatched() })
</script>

<style scoped>
.yb-page { padding: 4px 2px 12px; }
.yb-kpi { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.yb-kpi .k { flex: 1 1 118px; min-width: 118px; background: #f7fafc; border: 1px solid #e6eef6; border-radius: 8px; padding: 8px 12px; }
.yb-kpi .k b { display: block; font-size: 17px; color: #0b2340; line-height: 1.25; }
.yb-kpi .k span { font-size: 11.5px; color: #7b8a9a; }
.yb-kpi .k-wide { flex: 1.4 1 180px; background: #eef8f6; border-color: #cdeae4; }
.k-adapter { color: #0f766e !important; font-size: 15px !important; }
.yb-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.yb-hint { font-size: 12px; color: #8a97a6; }
.yb-primary { background: #0f766e; border-color: #0f766e; }
.yb-fund { color: #0f766e; font-weight: 600; }
.yb-self { color: #b45309; font-weight: 600; }
.yb-badge { display: inline-block; padding: 1px 7px; border-radius: 10px; font-size: 11.5px; line-height: 18px; background: #eef2f7; color: #5b6b7c; }
.yb-badge.ok { background: #e6f7f2; color: #0f766e; }
.yb-badge.info { background: #eef2fb; color: #3f5b8f; }
.yb-badge.warn { background: #fff5e6; color: #b45309; }
.yb-badge.bad { background: #fdecec; color: #c0392b; }
.yb-badge.off { background: #f2f4f6; color: #98a2ad; }
.yb-done { font-size: 12px; color: #8a97a6; }
.yb-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 14px; padding-top: 8px; }
.yb-form.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.yb-form.one { grid-template-columns: minmax(0, 1fr); }
.yb-form > label { font-size: 11.5px; color: #6b7b8c; margin-top: -12px; }
.yb-sec { margin-top: 12px; }
.yb-sec-head { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.yb-sec-head b { font-size: 13px; color: #0b2340; }
.yb-sec-head .yb-hint { flex: 1; }
.yb-empty { color: #9aa6b2; font-size: 12px; padding: 12px 0; text-align: center; }
.yb-total { display: flex; gap: 18px; flex-wrap: wrap; margin-top: 10px; padding: 10px 12px; background: #f7fafc; border: 1px solid #e6eef6; border-radius: 8px; font-size: 12.5px; color: #5b6b7c; }
.yb-total b { color: #0b2340; margin-left: 4px; }
.yb-detail { padding: 0 2px; }
.yb-head { border-bottom: 1px dashed #e2e9f0; padding-bottom: 10px; margin-bottom: 10px; }
.yb-no { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.yb-code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 14px; color: #0b2340; font-weight: 600; }
.yb-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px 14px; }
.yb-grid .gi label { display: block; font-size: 11px; color: #8a97a6; margin-bottom: 2px; }
.yb-grid .gi div { font-size: 12.5px; color: #24313f; word-break: break-all; }
</style>

