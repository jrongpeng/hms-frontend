<template>
  <section class="reg-card" data-section="item">
    <div class="card-head"><span class="head-bar" /><h3>项目信息</h3>
      <el-tag v-if="items.length" size="small" type="primary" effect="plain" class="head-chip">{{ physicalTypeText(form.physicalTypeFlag) }}</el-tag>
      <span class="head-summary">已选 {{ selected.length }} 行 · 留痕 {{ logs.length }} · 合计 <b>{{ money(totalReceivable) }}</b></span>
      <el-button size="small" :disabled="!selected.length" @click="batchDiscount">统一设折扣</el-button>
      <el-button size="small" :disabled="!selected.length" @click="batchPrice">批量改价</el-button>
    </div>
    <div class="card-body">
      <!-- 4.1 套餐选择 -->
      <div class="pkg-row">
        <div class="pkg-field">
          <label class="field-label req">套餐</label>
          <el-select v-model="packageId" class="pkg-select" filterable remote clearable
            :automatic-dropdown="true" :remote-method="remotePackages" :loading="pkgLoading"
            placeholder="聚焦即展开，输入套餐名称 / 简码 / 拼音检索" @focus="loadPackages('')" @change="onPackageChange">
            <el-option v-for="p in packageOptions" :key="p.packageId" :label="p.packageName" :value="p.packageId">
              <div class="pkg-opt">
                <span class="pkg-opt-name" :title="p.packageName">{{ p.packageName }}</span>
                <span class="pkg-opt-price">{{ money(p.price) }}</span>
              </div>
              <div class="pkg-opt-sub">{{ p.packageCode }} · {{ sexText(p.sexLimit) }} · {{ p.comboCount }} 个组合项目</div>
            </el-option>
          </el-select>
        </div>
        <div class="pkg-reads">
          <div><span>套餐编码</span><b>{{ pkg.code || '—' }}</b></div>
          <div><span>套餐类型</span><b>{{ packageTypeText(pkg.type) || '—' }}</b></div>
          <div><span>套餐价格</span><b class="price">{{ money(pkg.price) }}</b></div>
        </div>
      </div>
      <div v-if="matchWarning" class="match-warning" data-part="match-warning">
        <el-icon><WarningFilled /></el-icon><span>{{ matchWarning }}</span>
        <el-button size="small" type="warning" plain @click="forceContinue">强制继续</el-button>
        <el-button size="small" link @click="matchWarning = ''">忽略</el-button>
      </div>

      <!-- 4.6 形态一：内联快速添加行 -->
      <QuickAdd ref="quickRef" :added-codes="addedCodes" :default-dept-id="defaultDeptId"
        @add="addCombos" @open-picker="pickerVisible = true" @query-person-items="emit('query-person-items')" />

      <!-- 4.2 组合项目明细表：7 列紧凑版（科室下沉为名称小字，类别/套餐/性别/婚姻并入 tooltip） -->
      <el-table ref="tableRef" :data="visibleItems" border size="small" row-key="tempId" class="item-table"
        :row-class-name="rowClass" :header-cell-style="{ position: 'sticky', top: 0, zIndex: 3 }"
        @selection-change="selected = $event" @expand-change="onRowExpand" data-part="item-table">
        <el-table-column type="selection" width="42" />
        <el-table-column label="序号" width="60">
          <template #default="{ $index }">{{ $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="组合项目名称" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tooltip placement="top" :disabled="!row.packageName && !row.sexFlag && !row.marriageFlag">
              <template #content>
                <div v-if="row.packageName">所属套餐：{{ row.packageName }}（{{ packageTypeText(row.packageType) }}）</div>
                <div>体检类别：{{ physicalTypeText(row.physicalTypeFlag) }}</div>
                <div v-if="row.sexFlag || row.marriageFlag">性别：{{ sexText(row.sexFlag) }} · 婚姻：{{ marriageText(row.marriageFlag) }}</div>
              </template>
              <div class="name-cell">
                <div class="name-line">
                  <span :class="{ 'pkg-row-name': row.itemType === '1' }">{{ row.name }}</span>
                  <el-tag v-if="row.itemType === '1'" size="small" type="primary" effect="plain">套餐</el-tag>
                  <el-tag v-else-if="row.parentTempId" size="small" effect="plain">带出</el-tag>
                  <el-tag v-else size="small" type="success" effect="plain">手加</el-tag>
                </div>
                <div class="name-dept">{{ (row.deptName || '-').split('/').join(' / ') }}</div>
              </div>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="单价" width="88" align="right">
          <template #default="{ row }">
            <el-input-number v-if="discountAuth && row.itemType !== '1'" v-model="row.unitPrice" :min="0" :precision="2"
              :step="1" :controls="false" size="small" class="cell-input" @change="(v) => onPriceChange(row, v)" />
            <span v-else class="num-cell">{{ money(row.unitPrice) }}</span>
            <span v-if="row.priceChanged" class="changed-tag" title="已改价，改动留痕随单提交">改</span>
          </template>
        </el-table-column>
        <el-table-column label="折扣" width="64" align="right">
          <template #default="{ row }">
            <!-- max 放开到 100：让「95」进入自定义校验并自动纠正为 0.95，而非被组件静默 clamp -->
            <el-input-number v-if="row.unitPrice > 0 && row.itemType !== '1'" v-model="row.discount" :min="0" :max="100"
              :precision="2" :step="0.05" :controls="false" size="small" class="cell-input"
              :class="{ 'disc-changed': Number(row.discount) !== 1 }" @change="(v) => onDiscountChange(row, v)" />
            <span v-else class="num-cell locked">100%</span>
          </template>
        </el-table-column>
        <el-table-column label="折扣价" width="92" align="right">
          <template #default="{ row }"><span class="num-cell final">{{ money(row.finalPrice) }}</span></template>
        </el-table-column>
        <el-table-column label="支付方式" width="82">
          <template #default="{ row }">
            <el-select v-model="row.payType" size="small" class="cell-select" placeholder="选择">
              <el-option v-for="o in payTypes" :key="o.itemCode" :label="o.itemName" :value="o.itemCode" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="40" align="center">
          <template #default="{ row }">
            <el-button link type="danger" size="small" class="row-del" @click="removeRow(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div v-if="!items.length" class="empty-tip">请选择套餐，或在上方快速添加框输入项目名称 / 简码 / 科室添加</div>

      <!-- 4.4 费用汇总条：共N项 | 原价合计 | 优惠金额 | 减免(可输入) | 应收金额 | 实收金额 | 找零 | 重置/保存 -->
      <div class="sum-bar" data-part="sum-bar">
        <span>共 {{ visibleItems.length }} 项</span>
        <span>原价合计 <b>{{ money(totalOrigin) }}</b></span>
        <span>优惠金额 <b class="discount">{{ money(totalDiscount) }}</b></span>
        <span class="reduction">减免
          <el-input-number v-model="reduction" :min="0" :max="totalFinal" :precision="2" :controls="false" size="small" class="paid-input" @change="onReductionChange" />
        </span>
        <span>应收金额 <b class="receivable">{{ money(totalReceivable) }}</b></span>
        <span class="paid">实收金额
          <el-input-number v-model="totalPaid" :min="0" :precision="2" :controls="false" size="small" class="paid-input" />
        </span>
        <span>找零 <b>{{ money(changeAmount) }}</b></span>
        <el-button class="ml-auto" @click="emit('reset')">重置页面</el-button>
        <el-button type="primary" @click="emit('save')">保存信息</el-button>
      </div>
    </div>

    <!-- 4.6 形态三：居中弹窗（全量挑选） -->
    <ComboPicker :visible="pickerVisible" :dept-tree="deptTree" :already-codes="addedCodes"
      :dup-extra="existingCombos"
      @confirm="onPickerConfirm" @cancel="pickerVisible = false" @closed="quickRef?.closePanel()" />

    <!-- 批量设折扣：快捷百分比 + 大号输入框 -->
    <el-dialog v-model="batchDiscountVisible" title="统一折扣" width="352px" class="batch-dlg">
      <div class="bd-head"><span>已选 {{ selected.length }} 行</span></div>
      <div class="bd-body">
        <label class="bd-label">折扣率</label>
        <div class="bd-input-row">
          <el-input-number v-model="batchDiscountPercent" :min="0" :max="100" :precision="0" :controls="false" size="large" class="bd-input" />
          <span class="bd-unit">%</span>
        </div>
        <div class="bd-quick">
          <el-button v-for="p in [100, 95, 90, 85, 80]" :key="p" size="small"
            :type="batchDiscountPercent === p ? 'primary' : ''" @click="batchDiscountPercent = p">{{ p === 100 ? '原价' : p + '%' }}</el-button>
        </div>
        <p class="bd-tip">应用后写入改动留痕，随本单一起提交；单价为 0 的项目不受影响。</p>
      </div>
      <template #footer><el-button @click="batchDiscountVisible = false">取消</el-button>
        <el-button type="primary" @click="applyBatchDiscount">应用</el-button></template>
    </el-dialog>
    <!-- 批量改价：按均价换算快捷金额 + 大号输入框 + 改价原因 -->
    <el-dialog v-model="batchPriceVisible" title="批量改价" width="352px" class="batch-dlg">
      <div class="bd-head"><span>已选 {{ selected.length }} 行</span></div>
      <div class="bd-body">
        <label class="bd-label">单价</label>
        <div class="bd-input-row">
          <el-input-number v-model="batchPriceValue" :min="0" :precision="2" :controls="false" size="large" class="bd-input" />
          <span class="bd-unit">元</span>
        </div>
        <div class="bd-quick">
          <el-button v-for="p in [95, 90, 85, 80]" :key="p" size="small" @click="batchPriceValue = priceByPercent(p)">{{ p }}%</el-button>
        </div>
        <label class="bd-label mt8">改价原因</label>
        <el-input v-model="batchPriceReason" size="small" placeholder="填写本次批量改价原因（随单留痕）" />
        <p class="bd-tip">应用后写入改动留痕，需二次确认；单价为 0 的项目不受影响。</p>
      </div>
      <template #footer><el-button @click="batchPriceVisible = false">取消</el-button>
        <el-button type="primary" @click="applyBatchPrice">应用</el-button></template>
    </el-dialog>
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { WarningFilled } from '@element-plus/icons-vue'
import QuickAdd from './QuickAdd.vue'
import ComboPicker from './ComboPicker.vue'
import { regApi, money, fixed2 } from '@/utils/reg'
import { dupByItemCode, dupBlockHtml } from '@/utils/comboDup'
import { sortCombos } from '@/utils/sortText'

const props = defineProps({
  form: { type: Object, required: true },
  dictMap: { type: Object, default: () => ({}) },
  config: { type: Object, default: () => ({}) },
  deptTree: { type: Array, default: () => [] }
})
const emit = defineEmits(['save', 'package-change', 'query-person-items', 'reset'])

const quickRef = ref(null)
const tableRef = ref(null)
const packageId = ref(null)
const packageOptions = ref([])
const pkgLoading = ref(false)
const pkg = reactive({ code: '', type: '', price: 0, name: '' })
const items = ref([])
const selected = ref([])
const logs = ref([])
const pickerVisible = ref(false)
const matchWarning = ref('')
const forced = ref(false)
const totalPaid = ref(0)
const reduction = ref(0) // 减免：手工输入，范围 0 ~ 折后合计
const batchDiscountVisible = ref(false)
const batchDiscountPercent = ref(100) // 折扣快捷百分比：100=原价
const batchPriceVisible = ref(false)
const batchPriceValue = ref(0)
const batchPriceReason = ref('') // 批量改价原因，写入留痕（替代原套餐名称备注）
const discountAuth = computed(() => props.config.discountAuth !== false)
const defaultDeptId = computed(() => props.deptTree[0]?.deptId || '')
const payTypes = computed(() => props.dictMap.payType || [])
const addedCodes = computed(() => items.value.filter((x) => x.itemType !== '1').map((x) => x.sourceId))
// 套餐汇总行仅用于承载套餐金额口径，不在明细表展示；展开行改为每行独立
const visibleItems = computed(() => sortCombos(items.value.filter((x) => x.itemType !== '1')))

let seq = 0
const tempId = () => `T${Date.now().toString(36)}-${++seq}`
const sexText = (v) => ({ '0': '不限', '1': '男', '2': '女' })[v] || '不限'
const marriageText = (v) => ({ '1': '未婚', '2': '已婚', '3': '离异', '4': '丧偶' })[v] || '不限'
const physicalTypeText = (v) => (props.dictMap.physicalType || []).find((x) => x.itemCode === v)?.itemName || '健康体检'
const packageTypeText = (v) => ({ '1': '基础', '2': '专项', '3': '高端', '4': '入职', '5': '团检' })[v] || v || '—'

// ---------------- 套餐检索与联动 ----------------
async function loadPackages(keyword = '') {
  pkgLoading.value = true
  try {
    const r = await regApi.packages({ keyword, physicalTypeFlag: props.form.physicalTypeFlag,
      sexFlag: props.form.sexFlag, current: 1, size: 20 })
    packageOptions.value = r?.records || []
  } catch (e) { packageOptions.value = [] } finally { pkgLoading.value = false }
}
let pkgTimer = null
function remotePackages(q) { clearTimeout(pkgTimer); pkgTimer = setTimeout(() => loadPackages(q), 300) }
// 页面加载即预热热门套餐，保证聚焦下拉时立即有数据（默认态先加载前 20 条热门套餐）
onMounted(() => { loadPackages('') })
async function onPackageChange(id) {
  if (!id) { pkg.code = ''; pkg.type = ''; pkg.price = 0; pkg.name = ''; return }
  const d = await regApi.packageDetail(id)
  if (!d) { ElMessage.error('套餐详情加载失败'); return }
  pkg.code = d.packageCode; pkg.type = d.packageType; pkg.price = Number(d.price || 0); pkg.name = d.packageName
  // 4.1-4 适用性校验
  const bad = []
  if (d.sexLimit && d.sexLimit !== '0' && props.form.sexFlag && d.sexLimit !== props.form.sexFlag) bad.push(`适用性别为${sexText(d.sexLimit)}`)
  if (d.marriageLimit && d.marriageLimit !== '0' && props.form.marriageFlag && d.marriageLimit !== props.form.marriageFlag) bad.push(`适用婚否为${marriageText(d.marriageLimit)}`)
  const norm = (v) => String(v || '').replace(/^0+/, '')
  if (d.physicalTypeFlag && props.form.physicalTypeFlag && norm(d.physicalTypeFlag) !== norm(props.form.physicalTypeFlag)) bad.push('体检类别不匹配')
  matchWarning.value = bad.length ? `套餐与人员信息不匹配：${bad.join('、')}` : ''
  if (bad.length && !forced.value) { highlightMatch(); return }
  matchWarning.value = ''
  await applyPackageCombos(d)
  emit('package-change', { packageId: id, packageCode: pkg.code, packageName: pkg.name, packagePrice: pkg.price, packageType: pkg.type })
}
function highlightMatch() { ElMessage.warning('套餐与人员信息不匹配，可点击「强制继续」') }
async function forceContinue() { forced.value = true; matchWarning.value = '';
  const d = await regApi.packageDetail(packageId.value); if (d) await applyPackageCombos(d) }

async function applyPackageCombos(d) {
  // 先移除上一次该套餐带出的、未被手工改价/改折扣的行（manualDiscount=true 不覆盖）
  const keep = items.value.filter((r) => !(r.packageCode === d.packageCode && !r.manualDiscount))
  items.value = keep
  // 套餐带出的组合与明细里已有组合按「体检项目编号」查重，同编号的不带入并弹提醒
  const cands = (d.comboList || [])
    .filter((c) => !addedCodes.value.includes(c.comboCode))
    .map((c) => ({ comboCode: String(c.comboCode), comboName: c.comboName }))
  const blockedCodes = await blockByItemDup(cands)
  const pkgTemp = tempId()
  const discount = levelDiscount()
  items.value.push(makeRow({
    tempId: pkgTemp, itemType: '1', sourceType: '1', sourceId: d.packageCode, name: d.packageName,
    deptId: '', deptName: '—', originPrice: Number(d.price || 0), unitPrice: Number(d.price || 0),
    discount: 1, payType: '1', packageName: d.packageName, packageType: d.packageType,
    physicalTypeFlag: d.physicalTypeFlag, packageCode: d.packageCode, subList: []
  }))
  let added = 0, skipped = 0
  for (const c of d.comboList || []) {
    if (addedCodes.value.includes(c.comboCode)) { skipped++; continue }
    if (blockedCodes.includes(String(c.comboCode))) { skipped++; continue }
    // 4.1-5 孕妇剔除放射类组合项目
    if (props.form.sexFlag === '2' && props.form.pregnantFlag === '1' && /放射|DR|CT|X光|胸片|钼靶/i.test(c.comboName || '')) { skipped++; continue }
    const price = Number(c.price || 0)
    items.value.push(makeRow({
      tempId: tempId(), parentTempId: pkgTemp, itemType: '2', sourceType: '1', sourceId: c.comboCode,
      name: c.comboName, deptId: c.deptId, deptName: c.deptName, originPrice: price, unitPrice: price,
      discount: price > 0 ? discount : 1, allowDiscount: c.allowDiscount !== 0,
      payType: '1', packageName: d.packageName, packageType: d.packageType,
      physicalTypeFlag: d.physicalTypeFlag, packageCode: d.packageCode,
      sexFlag: c.sexFlag, marriageFlag: c.marriageFlag, subList: c.subList || []
    }))
    added++
  }
  if (skipped) ElMessage.info(`已剔除 ${skipped} 项（重复或放射类项目）`)
  ElMessage.success(`套餐「${d.packageName}」带出 ${added} 个组合项目`)
}
function levelDiscount() {
  const m = props.config.defaultUserLevelDiscount || {}
  return Number(m[props.form.userLevelFlag] ?? 1)
}

// ---------------- 明细行模型与价格联动 ----------------
function makeRow(o) {
  const unit = Number(o.unitPrice || 0)
  const disc = Number(o.discount ?? 1)
  return {
    tempId: o.tempId, parentTempId: o.parentTempId || '', itemType: o.itemType || '2',
    sourceType: o.sourceType || '2', sourceId: o.sourceId || '', name: o.name || '',
    deptId: o.deptId || '', deptName: o.deptName || '', originPrice: Number(o.originPrice || 0),
    unitPrice: unit, discount: unit === 0 ? 1 : disc, finalPrice: round2(unit * (unit === 0 ? 1 : disc)),
    qty: o.qty || 1, payStatus: '0', execStatus: '0', auditStatus: '0', discardFlag: 0,
    reverseItemId: null, remark: o.remark || '', manualDiscount: false, priceChanged: false,
    payType: o.payType || '1', physicalTypeFlag: o.physicalTypeFlag || props.form.physicalTypeFlag,
    packageName: o.packageName || '', packageType: o.packageType || '', packageCode: o.packageCode || '',
    sexFlag: o.sexFlag || '', marriageFlag: o.marriageFlag || '', subList: o.subList || [],
    expanded: false, allowDiscount: o.allowDiscount !== false
  }
}
const round2 = (v) => Math.round(Number(v || 0) * 100) / 100
function recompute(row) { row.finalPrice = row.unitPrice === 0 ? 0 : round2(row.unitPrice * row.discount) }
function pushLog(row, field, oldV, newV) {
  logs.value.push({ sourceId: row.sourceId, fieldName: field, oldValue: fixed2(oldV), newValue: fixed2(newV),
    operator: '系统管理员', time: new Date().toLocaleString('zh-CN') })
}
function onPriceChange(row, v, silent = false) {
  const old = row.__lastPrice ?? row.originPrice
  let n = Number(v)
  if (!Number.isFinite(n) || n < 0) { ElMessage.warning('价格必须 ≥ 0'); row.unitPrice = old; recompute(row); return }
  n = round2(n)
  row.unitPrice = n
  if (n === 0) row.discount = 1
  if (n !== Number(row.originPrice)) row.priceChanged = true
  else row.priceChanged = false
  recompute(row)
  if (!silent && n !== old) { pushLog(row, 'unitPrice', old, n); row.manualDiscount = true; row.__lastPrice = n }
}
function onDiscountChange(row, v, silent = false) {
  const old = row.__lastDiscount ?? 1
  let n = Number(v)
  if (n > 1) n = round2(n / 100) // 输入 95 -> 0.95
  if (!Number.isFinite(n) || n < 0 || n > 1) {
    ElMessage.warning('折扣范围 0~1，输入 95 将自动纠正为 0.95；越界已回弹上次合法值')
    row.discount = old; recompute(row); return
  }
  n = round2(n)
  row.discount = n
  recompute(row)
  if (!silent && n !== old) { pushLog(row, 'discount', old, n); row.manualDiscount = true; row.__lastDiscount = n }
}
function removeRow(row) {
  if (row.itemType === '1') {
    ElMessageBox.confirm('删除套餐行将级联移除其带出的组合项目，是否继续？', '删除确认', { type: 'warning' })
      .then(() => { items.value = items.value.filter((x) => x.tempId !== row.tempId && x.parentTempId !== row.tempId); resetTotals() })
      .catch(() => {})
  } else { items.value = items.value.filter((x) => x.tempId !== row.tempId); resetTotals() }
}
function resetTotals() { /* 合计为 computed，自动刷新 */ }
// 展开时懒加载下挂小项（每行独立展开，互不影响）
function onRowExpand(row, expandedRows) {
  const opened = Array.isArray(expandedRows)
    ? expandedRows.some((r) => r.tempId === row.tempId)
    : !!expandedRows
  if (opened && !(row.subList || []).length && row.sourceId) {
    regApi.comboSubs(row.sourceId).then((list) => { row.subList = list || [] }).catch(() => {})
  }
}
const rowClass = () => ''

// ---------------- 添加项目（三种形态共用） ----------------
/** 组合明细缓存：按体检项目编号判定重复用 */
const subsCache = new Map()
async function comboSubsOf(code) {
  const k = String(code || '').trim()
  if (!k) return []
  if (subsCache.has(k)) return subsCache.get(k)
  let list = []
  try { list = (await regApi.comboSubs(k)) || [] } catch (e) { list = [] }
  const arr = (list || []).map((x) => ({
    code: String(x.subCode ?? x.code ?? x.itemCode ?? '').trim(),
    name: x.subName || x.name || x.itemName || ''
  })).filter((x) => x.code)
  subsCache.set(k, arr)
  return arr
}
/** 已有组合行（参与按编号重复校验） */
const existingCombos = computed(() => items.value
  .filter((r) => r.itemType !== '1' && r.sourceId)
  .map((r) => ({ comboCode: String(r.sourceId), comboName: r.name || String(r.sourceId) })))
/** 待加组合与已有组合按体检项目编号是否重复（只比对「已有 vs 新加」，同批套餐内部重叠不算），重复的弹提醒 */
async function blockByItemDup(cands, existing) {
  const ex = existing || existingCombos.value
  const exCodes = new Set(ex.map((x) => x.comboCode))
  const all = [...ex, ...cands]
  const blocked = await dupByItemCode(all, comboSubsOf)
  const mine = blocked.filter((b) => !exCodes.has(b.comboCode) && b.hits.some((h) => exCodes.has(h.comboCode)))
  if (!mine.length) return []
  ElMessageBox.alert(dupBlockHtml(mine), '组合项目明细重复（按体检项目编号）',
    { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' }).catch(() => {})
  return mine.map((b) => b.comboCode)
}
async function addCombos(rows) {
  let ok = 0
  const discount = levelDiscount()
  // 先按「体检项目编号」拦重复：与明细里已有组合、以及本次一起加的组合同编号即弹提醒
  const fresh = (rows || []).filter((c) => !addedCodes.value.includes(c.comboCode))
  const blockedCodes = await blockByItemDup(fresh.map((c) => ({ comboCode: String(c.comboCode), comboName: c.comboName })))
  for (const c of rows) {
    if (addedCodes.value.includes(c.comboCode)) { ElMessage.warning(`${c.comboName} 已存在`); continue }
    if (blockedCodes.includes(String(c.comboCode))) continue
    if (props.form.sexFlag === '2' && props.form.pregnantFlag === '1' && /放射|DR|CT|X光|胸片|钼靶/i.test(c.comboName || '')) {
      ElMessage.warning(`孕妇已自动剔除放射类项目：${c.comboName}`); continue
    }
    const price = Number(c.price || 0)
    let subList = c.subList || []
    if (!subList.length) { try { subList = await regApi.comboSubs(c.comboCode) || [] } catch (e) { /* ignore */ } }
    items.value.push(makeRow({ tempId: tempId(), parentTempId: '', itemType: '2', sourceType: '2',
      sourceId: c.comboCode, name: c.comboName, deptId: c.deptId, deptName: c.deptName,
      originPrice: price, unitPrice: price, discount: price > 0 ? discount : 1,
      allowDiscount: c.allowDiscount !== 0, payType: '1', packageName: pkg.name, packageType: pkg.type,
      physicalTypeFlag: props.form.physicalTypeFlag, sexFlag: c.sexFlag, marriageFlag: c.marriageFlag,
      subList }))
    ok++
  }
  if (ok) ElMessage.success(`已添加 ${ok} 个组合项目`)
}
async function onPickerConfirm(rows) { pickerVisible.value = false; await addCombos(rows); await nextTick() }

// ---------------- 批量操作 ----------------
function batchDiscount() { batchDiscountPercent.value = 100; batchDiscountVisible.value = true }
function applyBatchDiscount() {
  const d = round2(Number(batchDiscountPercent.value || 0) / 100)
  let n = 0
  for (const row of selected.value) {
    if (row.itemType === '1' || row.unitPrice === 0) continue
    onDiscountChange(row, d); n++
  }
  batchDiscountVisible.value = false
  ElMessage.success(`已对 ${n} 行设置折扣 ${batchDiscountPercent.value}%`)
}
/** 按选中行均价换算 95/90/85/80% 的取整金额，作为改价快捷项 */
function priceByPercent(p) {
  const priced = selected.value.filter((r) => r.itemType !== '1' && Number(r.originPrice) > 0)
  if (!priced.length) return 0
  const avg = priced.reduce((a, r) => a + Number(r.originPrice), 0) / priced.length
  return round2(avg * p / 100)
}
function batchPrice() { batchPriceValue.value = priceByPercent(95); batchPriceReason.value = ''; batchPriceVisible.value = true }
function applyBatchPrice() {
  const targets = selected.value.filter((r) => r.itemType !== '1')
  if (!targets.length) { batchPriceVisible.value = false; return }
  ElMessageBox.confirm(`确认将所选 ${targets.length} 行单价改为 ¥${money(batchPriceValue.value)}？改动将留痕。`, '批量改价确认', { type: 'warning' })
    .then(() => {
      let n = 0
      for (const row of targets) {
        onPriceChange(row, batchPriceValue.value)
        if (batchPriceReason.value.trim()) logs.value.push({ sourceId: row.sourceId, fieldName: 'batchPriceReason',
          oldValue: '', newValue: batchPriceReason.value.trim(), operator: '系统管理员', time: new Date().toLocaleString('zh-CN') })
        n++
      }
      batchPriceVisible.value = false
      ElMessage.success(`已批量改价 ${n} 行`)
    }).catch(() => {})
}

// ---------------- 汇总：严格按 原价→折后→减免→应收→优惠→找零 口径 ----------------
// 套餐汇总行已不在明细表展示，金额口径同步排除，避免套餐价与组合项目重复计费
const totalOrigin = computed(() => round2(visibleItems.value.reduce((a, b) => a + Number(b.originPrice || 0), 0)))
const totalFinal = computed(() => round2(visibleItems.value.reduce((a, b) => a + Number(b.finalPrice || 0), 0))) // 折后合计
const totalReceivable = computed(() => round2(Math.max(0, totalFinal.value - Number(reduction.value || 0)))) // 应收 = 折后 − 减免
const totalDiscount = computed(() => round2(totalOrigin.value - totalReceivable.value)) // 优惠 = 原价 − 应收（只读自动算）
const changeAmount = computed(() => round2(Math.max(0, Number(totalPaid.value || 0) - totalReceivable.value))) // 找零 ≥ 0
function onReductionChange() {
  // 减免超出折后合计自动截断
  if (Number(reduction.value || 0) > totalFinal.value) reduction.value = totalFinal.value
  if (Number(reduction.value || 0) < 0) reduction.value = 0
}

// ---------------- 对外：报文与校验 ----------------
function snapshot() {
  return {
    order: { packageId: packageId.value, packageCode: pkg.code, packageName: pkg.name,
      packagePrice: pkg.price, packageType: pkg.type, physicalTypeFlag: props.form.physicalTypeFlag,
      totalOrigin: totalOrigin.value, totalFinal: totalFinal.value, reduction: Number(reduction.value || 0),
      totalReceivable: totalReceivable.value, totalPaid: Number(totalPaid.value || 0),
      packageRemark: props.form.packageNameRemark || '',
      examYear: props.form.examYear || '',
      groupDesc: props.form.groupDesc || '' },
    items: items.value.map((r) => ({
      tempId: r.tempId, parentTempId: r.parentTempId, itemType: r.itemType, sourceType: r.sourceType,
      sourceId: r.sourceId, name: r.name, deptId: r.deptId, deptName: r.deptName,
      originPrice: r.originPrice, unitPrice: r.unitPrice, discount: r.discount, finalPrice: r.finalPrice,
      qty: r.qty, payStatus: r.payStatus, manualDiscount: r.manualDiscount, priceChanged: r.priceChanged,
      remark: r.remark, payType: r.payType, subList: r.subList
    })),
    payments: (Number(totalPaid.value || 0) > 0
      ? [{ payType: '1', amount: round2(Math.min(Number(totalPaid.value || 0), totalReceivable.value)) }]
      : []),
    logs: logs.value
  }
}
function validate() {
  const errs = []
  if (!packageId.value) errs.push('套餐')
  if (!items.value.some((r) => r.itemType !== '1')) errs.push('至少一个组合项目')
  return errs
}
function reset(keep = {}) {
  items.value = []; logs.value = []; selected.value = []
  packageId.value = null; pkg.code = ''; pkg.type = ''; pkg.price = 0; pkg.name = ''
  totalPaid.value = 0; reduction.value = 0; batchPriceReason.value = ''; matchWarning.value = ''; forced.value = false
  if (keep.packageId) { packageId.value = keep.packageId; onPackageChange(keep.packageId) }
}
function focusQuick() { quickRef.value?.focusInput() }
defineExpose({ snapshot, validate, reset, addCombos, focusQuick, loadPackages, onPackageChange,
  getItems: () => items.value, getLogs: () => logs.value })
</script>

<style scoped>
/* 视觉规范：白底卡片 / 1px 浅边框 / 圆角9px / 极轻投影 / 卡片头35px / 左侧蓝色竖条 */
.reg-card { background: #fff; border: 1px solid #eef1f5; border-radius: 9px; box-shadow: 0 1px 4px rgba(31,45,61,.04); min-width: 0; }
.card-head { display: flex; align-items: center; gap: 8px; min-height: 35px; padding: 8px 16px; border-bottom: 1px solid #eef1f5; }
.head-bar { width: 3px; height: 13px; background: #1a73e8; border-radius: 2px; }
.card-head h3 { margin: 0; font-size: 14px; color: #1f2329; font-weight: 600; }
.head-chip { font-size: 11px; }
.head-summary { margin-left: auto; font-size: 11.5px; color: #55606e; }
.head-summary b { color: #e5484d; font-variant-numeric: tabular-nums; }
.card-body { padding: 12px 16px 14px; }
.pkg-row { display: flex; gap: 20px; align-items: flex-end; margin-bottom: 10px; }
.pkg-field { flex: 0 0 44%; }
.field-label { font-size: 12px; color: #627d98; display: block; margin-bottom: 4px; }
.field-label.req::before { content: '*'; color: #e5484d; margin-right: 3px; }
.pkg-reads { display: flex; gap: 24px; padding-bottom: 4px; }
.pkg-reads div { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: #627d98; }
.pkg-reads b { font-size: 13px; color: #1f2d3d; font-weight: 600; }
.pkg-reads b.price { color: #2563b8; }
.pkg-opt { display: flex; justify-content: space-between; gap: 12px; }
.pkg-opt-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pkg-opt-price { color: #2563b8; font-variant-numeric: tabular-nums; flex: 0 0 auto; }
.pkg-opt-sub { font-size: 11px; color: #9aabbb; line-height: 16px; }
.match-warning { display: flex; align-items: center; gap: 8px; background: #fff7e6; border: 1px solid #ffd591;
  color: #ad6800; padding: 7px 12px; border-radius: 6px; font-size: 12px; margin-bottom: 10px; }
.item-table, .fee-table { width: 100%; }
/* 组合项目表：行高32 / 表头浅底 / 悬停浅蓝 / 勾选行淡蓝 / 无斑马纹 */
.item-table :deep(.el-table__header th) { background: #fafbfd; font-size: 12px; height: 32px; padding: 0; }
.item-table :deep(.el-table__cell) { padding: 4px 0; height: 32px; font-size: 12.5px; }
.item-table :deep(.el-table__row:hover > td) { background: #eef5ff !important; }
.num-cell { font-variant-numeric: tabular-nums; }
.num-cell.final { color: #e5484d; font-weight: 600; }
.num-cell.locked { color: #8f959e; }
.cell-input, .cell-select { width: 100%; }
.cell-input.disc-changed :deep(.el-input__wrapper) { background: #eef5ff !important; box-shadow: 0 0 0 1px #b6d4fa inset !important; }
.changed-tag { color: #f79009; font-size: 11px; margin-left: 3px; border: 1px solid #ffd8a8; border-radius: 3px; padding: 0 3px; }
.name-cell { line-height: 1.35; }
.name-line { display: flex; align-items: center; gap: 6px; }
.name-dept { font-size: 11px; color: #8f959e; }
.pkg-row-name { font-weight: 600; color: #1f2329; }
.expand-btn { padding: 0 2px; margin-right: 2px; }
.row-del { opacity: .35; }
.item-table :deep(.el-table__row:hover) .row-del { opacity: 1; }
:deep(.pkg-line) { background: #f2f7fd !important; }
.empty-tip { text-align: center; color: #9aabbb; font-size: 12px; padding: 16px; border: 1px dashed #d7e3ef; border-radius: 6px; }
.sub-expand { background: #f8fbfe; border: 1px solid #d7e3ef; border-radius: 6px; padding: 10px; margin-top: 4px; }
.sub-head { font-size: 12px; color: #2563b8; margin-bottom: 6px; }
.sub-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.sub-table th, .sub-table td { border: 1px solid #e5edf4; padding: 5px 10px; text-align: left; }
.sub-table th { background: #eef4fa; color: #627d98; }
.sub-empty { text-align: center; color: #9aabbb; }
.sub-title { font-size: 13px; font-weight: 600; color: #1f2329; margin: 14px 0 8px; }
.mt8 { margin-top: 8px; }
.w100 { width: 100%; }
.sum-bar { position: sticky; bottom: 0; display: flex; align-items: center; gap: 14px; margin-top: 14px;
  padding: 10px 14px; background: #f6f9fc; border: 1px solid #eef1f5; border-radius: 8px; z-index: 5; flex-wrap: wrap; }
.sum-bar span { font-size: 12px; color: #55606e; white-space: nowrap; }
.sum-bar b { font-size: 14px; color: #1f2329; margin-left: 5px; font-variant-numeric: tabular-nums; }
.sum-bar b.discount { color: #f79009; }
.sum-bar b.receivable { color: #1a73e8; font-size: 17px; }
.paid-input { width: 100px; margin-left: 4px; }
.ml-auto { margin-left: auto; }
/* 批量弹层 */
.bd-head { text-align: right; font-size: 12px; color: #8f959e; margin-bottom: 6px; }
.bd-body { padding: 4px 2px; }
.bd-label { display: block; font-size: 13px; color: #1f2329; font-weight: 600; margin-bottom: 6px; }
.bd-input-row { display: flex; align-items: center; gap: 8px; }
.bd-input { width: 100%; }
.bd-unit { font-size: 15px; color: #55606e; }
.bd-quick { display: flex; gap: 8px; margin-top: 12px; }
.bd-quick .el-button { flex: 1; margin: 0; padding: 6px 0; }
.bd-tip { font-size: 11px; color: #8f959e; margin: 12px 0 0; line-height: 1.5; }
.tip { font-size: 12px; color: #8f959e; }
</style>
