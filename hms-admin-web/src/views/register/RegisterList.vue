<template>
  <!--
    现场登记列表页
    - 顶部：筛选区（ProTable 多条件 + 单击列头筛选 + 清除全部筛选 + 分页）
    - 主体：表格（门诊号 / 人员信息 / 套餐 / 状态 / 操作：修改·详情·删除）
    - 右侧：固定快捷操作竖栏（QuickActionBar）
    - 子界面：人员信息修改抽屉 / 项目信息修改抽屉 / 个人结算抽屉 / 打印内容弹窗
  -->
  <div class="page reg-list">
    <!-- ============ 顶部提示区 ============ -->
    <div class="reg-hints">
      <span class="reg-hint-left"><el-icon><InfoFilled /></el-icon>点击列头筛选，值域不超过 5 项的下拉选择，其余输入关键字</span>
      <span class="reg-hint-right">
        <span class="reg-hint-count">结果 <b>{{ totalText }}</b> 人</span>
        <el-button link type="primary" size="small" @click="tableRef?.clearAllFilters()">清除全部筛选</el-button>
      </span>
    </div>

    <div class="reg-layout">
      <!-- ============ 主区：表格 ============ -->
      <div class="reg-main">
        <ProTable ref="tableRef" :columns="columns" :fetch="fetch" selectable actions expandable
          row-key="id" :action-width="150" storage-key="hms-cols-register" page-code="register-list"
          default-expand-first
          @selection-change="onSelect" @expand-change="onExpandChange">
          <template #toolbar>
            <h2 class="reg-title">现场登记列表</h2>
          </template>

          <!-- 打印：打印方式由系统参数 print.guide.engine 决定（积木报表 / iText / HTML）；右侧下拉提供「预览」 -->
          <template #toolbar-extra>
            <div class="jimu-print-group">
              <el-button type="primary" :icon="Printer" :loading="guidePrinting" @click="printGuide()">打印</el-button>
              <el-dropdown trigger="click" @command="onGuideCommand">
                <el-button type="primary" class="jimu-caret" :icon="ArrowDown" />
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="preview" :icon="View">预览</el-dropdown-item>
                    <el-dropdown-item command="print" :icon="Printer">打印</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag size="small" type="info" class="guide-engine-tag" effect="plain">{{ engineLabel }}</el-tag>
            </div>
          </template>

          <!-- 体检号 -->
          <template #col-visitNo="{ row }">
            <span class="reg-visitno">{{ row.visitNo }}</span>
          </template>

          <!-- 姓名（单位/VIP 标记） -->
          <template #col-name="{ row }">
            <span class="reg-name">{{ row.name }}</span>
            <span v-if="row.flag" class="reg-flag" :class="'flag-' + row.flag">{{ row.flag }}</span>
          </template>

          <!-- 性别 -->
          <template #col-gender="{ row }">
            <span :style="{ color: colorOfRow(row) }">{{ genderText(row.gender) }}</span>
          </template>

          <!-- 年龄 -->
          <template #col-age="{ row }">{{ row.age }}岁</template>

          <!-- 单位合同名称 -->
          <template #col-companyName="{ row }">
            <span :class="{ 'cell-muted': !row.companyName || row.companyName === '—' }">{{ row.companyName || '—' }}</span>
          </template>

          <!-- 套餐名称：蓝色链接 -->
          <template #col-packageName="{ row }">
            <span class="reg-pkg-link">{{ row.packageName || '—' }}</span>
          </template>

          <!-- 总价 -->
          <template #col-totalPrice="{ row }">
            <span class="reg-price">{{ money(row.totalPrice) }}</span>
          </template>

          <!-- 展开行：组合项目 + HIS 结算 -->
          <template #expand="{ row }">
            <div class="exp-inner">
              <!-- 组合项目区 -->
              <div class="mini">
                <div class="mini-h">
                  <b>组合项目</b>
                  <span class="mini-r">
                    <span class="mini-sum">原价 <em>{{ money(comboOriginal(row)) }}</em></span>
                    <span class="mini-sum">总价 <em class="hot">{{ money(comboTotal(row)) }}</em></span>
                    <el-button size="small" type="primary" class="mini-btn solid" @click="openSettle(row)">个人结算</el-button>
                    <el-button size="small" class="mini-btn" @click="openProjectEdit(row)">项目修改</el-button>
                    <el-button size="small" class="mini-btn" @click="tip('HIS')">HIS</el-button>
                    <el-button size="small" class="mini-btn" @click="tip('结算')">结算</el-button>
                    <span class="mini-settleno">结算编号 {{ row.settleNo || 'JS2026100001' }}</span>
                    <el-button link type="primary" size="small" @click="tip('单据打印')">单据打印</el-button>
                  </span>
                </div>
                <el-table :data="comboItems(row)" border size="small" class="mini-table">
                  <el-table-column type="index" label="序号" width="48" align="center" />
                  <el-table-column prop="itemName" label="组合项目名称" min-width="150" />
                  <el-table-column prop="deptName" label="科室" width="96" />
                  <el-table-column prop="price" label="原价" width="80" align="right">
                    <template #default="s">{{ money(s.row.price) }}</template>
                  </el-table-column>
                  <el-table-column prop="discount" label="折扣" width="64" align="center" />
                  <el-table-column label="折后" width="80" align="right">
                    <template #default="s">{{ money(Number(s.row.price) * Number(s.row.discount ?? 1)) }}</template>
                  </el-table-column>
                  <el-table-column prop="status" label="项目状态" width="90" align="center" />
                  <el-table-column prop="settleStatus" label="结算状态" width="90" align="center">
                    <template #default="s"><span class="tag-ok">{{ s.row.settleStatus }}</span></template>
                  </el-table-column>
                  <el-table-column prop="payStatus" label="付费状态" width="90" align="center">
                    <template #default="s"><span class="tag-ok">{{ s.row.payStatus }}</span></template>
                  </el-table-column>
                </el-table>
              </div>

              <!-- HIS 结算区 -->
              <div class="mini his">
                <div class="mini-h">
                  <b>HIS 结算</b>
                  <span class="mini-r">
                    <span class="mini-settleno">结算编号 {{ row.settleNo || 'JS2026100001' }}</span>
                    <el-button link type="primary" size="small" @click="tip('单据打印')">单据打印</el-button>
                  </span>
                </div>
                <el-table :data="payItems(row)" border size="small" class="mini-table">
                  <el-table-column label="付费体检号" prop="visitNo" min-width="120" />
                  <el-table-column label="付费姓名" prop="name" width="90" />
                  <el-table-column label="付费状态" prop="payStatus" width="90" align="center">
                    <template #default="s"><span class="tag-ok">{{ s.row.payStatus }}</span></template>
                  </el-table-column>
                  <el-table-column label="付费方式" prop="payMethod" width="100" align="center" />
                  <el-table-column label="结算编号" prop="settleNo" min-width="130" />
                  <el-table-column label="结算状态" prop="settleStatus" width="90" align="center">
                    <template #default="s"><span class="tag-ok">{{ s.row.settleStatus }}</span></template>
                  </el-table-column>
                  <el-table-column label="结算方式" prop="settleMethod" width="80" align="center" />
                  <el-table-column label="操作" width="150" align="center" fixed="right">
                    <template #default>
                      <el-button link type="primary" size="small" @click="tip('反结算')">反结算</el-button>
                      <el-button link size="small" @click="tip('收费')">收费</el-button>
                      <el-button link size="small" @click="tip('退费')">退费</el-button>
                    </template>
                  </el-table-column>
                </el-table>
              </div>
            </div>
          </template>

          <template #actions="{ row }">
            <el-button link type="danger" @click="onDelete(row)">删除</el-button>
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button link @click="openPersonEdit(row)">修改</el-button>
          </template>
        </ProTable>

        <!-- ============ 底部统计栏 ============ -->
        <div class="reg-stat">
          <span class="stat-male"><i class="dot" />男 {{ statMale }} 人</span>
          <span class="stat-female"><i class="dot" />女 {{ statFemale }} 人</span>
          <span class="stat-all">共 {{ statTotal }} 人</span>
          <span class="stat-price">总价合计 {{ money(statPrice) }}</span>
        </div>
      </div>

      <!-- ============ 右侧固定快捷操作竖栏 ============ -->
      <QuickActionBar class="reg-quick" @action="onQuickAction" @open-print="openPrint" />
    </div>

    <!-- ============ 详情抽屉（只读，独立页面） ============ -->
    <PersonDetailDrawer v-model="detailVisible" :row="current" :dict-map="dictMap" />

    <!-- ============ 子抽屉 ============ -->
    <PersonEditDrawer v-model="personEditVisible" :row="current" :dict-map="dictMap"
      @save="onPersonSaved" @modify-info="onModifyInfo" @select-unit="onSelectUnit"
      @read-card="tip('读卡功能')" @disconnect="tip('断开读卡器')" @card-settings="tip('读卡设置')"
      @modify-unit="tip('修改人员单位')" @his-modify="tip('HIS 档案修改')" />
    <ProjectEditDrawer v-model="projectEditVisible" :row="current" @save="onProjectSaved" />
    <PersonalSettlementDrawer v-model="settleVisible" :row="current" @save="onSettleSaved" />

    <!-- ============ 打印内容弹窗 ============ -->
    <PrintContentDialog v-model="printVisible" :target-label="printTarget" @confirm="onPrintConfirm" />

    <!-- ============ 导检单预览弹窗（打印方式随系统参数变化） ============ -->
    <el-dialog v-model="guidePreviewVisible" :title="`导检单预览（${previewEngineLabel}）`" width="1020px" top="4vh"
      append-to-body destroy-on-close class="jimu-preview-dlg">
      <div class="jimu-preview-meta">
        <span>体检号：<b>{{ previewVisitNo || '—' }}</b></span>
        <span>打印方式：<b>{{ previewEngineLabel }}</b></span>
        <span class="jimu-tip">{{ previewNote || '系统参数 print.guide.engine 控制出单通道；预览即实际输出，可点「打印」直接出单' }}</span>
      </div>
      <div class="jimu-preview-wrap">
        <iframe v-if="previewSrc || previewHtml" ref="guideIframe" :src="previewSrc || undefined"
          :srcdoc="previewHtml || undefined" class="jimu-preview-frame" frameborder="0"
          title="导检单预览" @load="onGuideFrameLoaded" />
        <div v-else class="jimu-preview-empty">正在生成导检单…</div>
      </div>
      <template #footer>
        <el-button @click="guidePreviewVisible = false">关闭</el-button>
        <el-button type="primary" :icon="Printer" @click="printGuideFrame">打印</el-button>
      </template>
    </el-dialog>

    <!-- ============ 选择单位弹窗 ============ -->
    <el-dialog v-model="unitDlg" title="选择单位" width="560px" append-to-body>
      <el-input v-model="unitKeyword" placeholder="请输入单位名称检索" clearable />
      <el-table :data="unitOptions" size="small" style="margin-top:8px" highlight-current-row
        @current-change="(r) => (pickedUnit = r)">
        <el-table-column prop="name" label="单位名称" />
        <el-table-column prop="contact" label="联系人" width="100" />
      </el-table>
      <template #footer>
        <el-button @click="unitDlg = false">取消</el-button>
        <el-button type="primary" @click="confirmUnit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
/**
 * 现场登记列表页 —— 集成快捷竖栏、三个子抽屉与打印内容弹窗。
 * 列表数据来自后端真实登记接口；所有保存动作成功后刷新表格。
 */
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import QuickActionBar from '@/components/reg/QuickActionBar.vue'
import PrintContentDialog from '@/components/reg/PrintContentDialog.vue'
import PersonDetailDrawer from '@/components/reg/PersonDetailDrawer.vue'
import PersonEditDrawer from '@/components/reg/PersonEditDrawer.vue'
import ProjectEditDrawer from '@/components/reg/ProjectEditDrawer.vue'
import PersonalSettlementDrawer from '@/components/reg/PersonalSettlementDrawer.vue'
import { fetchList, safeCall, chiefApi, flowApi } from '@/api'
import { genderText } from '@/api/mock'
import { initStatusDict, colorOfRow } from '@/utils/personStatus'
import { regApi } from '@/utils/reg'
import { v2Api } from '@/utils/v2'
import { printGuideByEngine, buildGuidePreview, resolveGuideEngine, guideEngineMeta, hideJimuToolbar, dispatchPrint } from '@/utils/printEngine'
import { useRouter } from 'vue-router'
import { InfoFilled, Printer, ArrowDown, View } from '@element-plus/icons-vue'

const router = useRouter()
const tableRef = ref()
/** 项目修改结果按体检号本地留存，刷新表格后仍保持 */
const projectOverrides = new Map()
const selected = ref([])
const totalText = ref('0')
const current = ref({})
const detailVisible = ref(false)
const personEditVisible = ref(false)
const projectEditVisible = ref(false)
const settleVisible = ref(false)
const printVisible = ref(false)
const printTarget = ref('')
/* 导检单：打印方式由系统参数 print.guide.engine 决定（预览弹窗 / 打印） */
const guidePreviewVisible = ref(false)
const previewSrc = ref('')
const previewHtml = ref('')
const previewVisitNo = ref('')
const previewEngineLabel = ref('积木报表')
const previewNote = ref('')
const previewBlob = ref(null)
const previewEngine = ref('JIMU')
const guideIframe = ref(null)
const guidePrinting = ref(false)
const engineLabel = ref('积木报表')
const dictMap = ref({})
const unitDlg = ref(false)
const unitKeyword = ref('')
const pickedUnit = ref(null)
const unitOptions = [
  { name: '星辰科技', contact: '李经理' }, { name: '远航集团', contact: '王主管' },
  { name: '市第一中学', contact: '张老师' }
]

const money = (v) => '¥' + Number(v || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 表格列：严格按参考界面列顺序 */
const columns = [
  { prop: 'index', label: '序号', width: 46, minWidth: 46 },
  { prop: 'visitNo', label: '体检号', width: 100, minWidth: 100, search: true, sortable: true },
  { prop: 'name', label: '姓名', width: 80, minWidth: 80, search: true },
  { prop: 'gender', label: '性别', width: 54, minWidth: 54, search: true, searchType: 'select', options: [{ label: '男', value: 1 }, { label: '女', value: 2 }] },
  { prop: 'age', label: '年龄', width: 60, minWidth: 60, search: true, filterType: 'range' },
  { prop: 'companyName', label: '单位合同名称', width: 100, minWidth: 100, search: true },
  { prop: 'packageName', label: '套餐名称', width: 112, minWidth: 112, search: true },
  { prop: 'totalPrice', label: '总价', width: 96, minWidth: 96, align: 'right', filterType: 'range' },
  { prop: 'remark', label: '备注', width: 54, minWidth: 54 },
  { prop: 'outpatientNo', label: '门诊号', width: 76, minWidth: 76 },
  // 五个日期列：登记 / 体检 / 总检 / 审核 / 报告打印
  { prop: 'regDate', label: '登记日期', width: 106, minWidth: 106, search: true, searchType: 'daterange' },
  { prop: 'examDate', label: '体检日期', width: 106, minWidth: 106, search: true, searchType: 'daterange' },
  { prop: 'chiefDate', label: '总检日期', width: 106, minWidth: 106, search: true, searchType: 'daterange' },
  { prop: 'auditDate', label: '审核日期', width: 106, minWidth: 106, search: true, searchType: 'daterange' },
  { prop: 'reportPrintDate', label: '报告打印日期', width: 118, minWidth: 118, search: true, searchType: 'daterange' },
  // 人员信息表其余字段：默认隐藏，可在「列设置」里勾出来
  { prop: 'statusText', label: '人员状态', width: 100, minWidth: 100, defaultHidden: true },
  { prop: 'archiveNo', label: '档案号', width: 104, minWidth: 104, defaultHidden: true },
  { prop: 'idCard', label: '身份证号', width: 176, minWidth: 176, defaultHidden: true },
  { prop: 'phone', label: '手机号', width: 118, minWidth: 118, defaultHidden: true },
  { prop: 'originalPrice', label: '原价', width: 96, minWidth: 96, align: 'right', defaultHidden: true },
  { prop: 'operator', label: '登记人', width: 92, minWidth: 92, defaultHidden: true },
  { prop: 'checkinTime', label: '登记时间', width: 120, minWidth: 120, search: true, searchType: 'daterange', defaultHidden: true }
]

/* ---------- 顶部统计 ---------- */
const statRows = ref([])
const statMale = computed(() => statRows.value.filter((r) => String(r.gender) === '1').length)
const statFemale = computed(() => statRows.value.filter((r) => String(r.gender) === '2').length)
const statTotal = computed(() => statRows.value.length)
const statPrice = computed(() => statRows.value.reduce((s, r) => s + Number(r.totalPrice || 0), 0))

/* ---------- 展开行数据 ---------- */
function comboItems(row) { return Array.isArray(row?.combos) ? row.combos : [] }
function payItems(row) { return Array.isArray(row?.pays) ? row.pays : [] }
function comboOriginal(row) { return comboItems(row).reduce((s, c) => s + Number(c.price || 0), 0) }
function comboTotal(row) { return comboItems(row).reduce((s, c) => s + Number(c.price || 0) * Number(c.discount ?? 1), 0) }
function onExpandChange(row, expandedRows) { /* 展开态由 ProTable 管理，保留扩展点 */ }

onMounted(async () => {
  initStatusDict()
  try { dictMap.value = (await regApi.dictAll()) || {} } catch (e) { dictMap.value = {} }
  // 顶部「打印」按钮展示当前系统的导检单打印方式（print.guide.engine）
  refreshEngineLabel()
})

/** 后端真实数据不带组合/收费明细时保持为空，由接口补齐；仅叠加本地项目修改结果 */
function fillDetail(row) {
  const override = projectOverrides.get(row.visitNo)
  if (override) row.combos = override.map((c) => ({ ...c }))
  if (!Array.isArray(row.combos)) row.combos = []
  if (!Array.isArray(row.pays)) row.pays = []
}

/** 拉取列表：读主干真实登记数据。 */
async function fetch(params) {
  try {
    // 只透传后端声明的查询字段，剔除 ProTable 的 filters 等前端专用参数，避免 GET 参数绑定异常
    const q = {
      pageNum: params?.pageNum || 1,
      pageSize: params?.pageSize || 20,
      visitNo: params?.visitNo || '',
      name: params?.name || '',
      gender: Array.isArray(params?.gender) ? '' : (params?.gender || ''),
      companyName: params?.companyName || '',
      packageName: params?.packageName || '',
      keyword: params?.keyword || ''
    }
    const data = await flowApi.visitList(q)
    const list = Array.isArray(data) ? data : (data?.list || [])
    list.forEach((r, i) => { if (r.index === undefined) r.index = ((params?.pageNum || 1) - 1) * (params?.pageSize || 20) + i + 1; fillDetail(r) })
    totalText.value = String(data?.total ?? list.length)
    statRows.value = list
    return { list, total: Number(data?.total ?? list.length) }
  } catch (e) {
    totalText.value = '0'; statRows.value = []
    return { list: [], total: 0 }
  }
}
function onSelect(v) { selected.value = v }
function tip(msg) { ElMessage.info(msg) }

/* ---------- 表格操作 ---------- */
function openDetail(row) { current.value = row; detailVisible.value = true }
function openPersonEdit(row) { current.value = row; personEditVisible.value = true }
function openProjectEdit(row) { current.value = row; projectEditVisible.value = true }
function openSettle(row) { current.value = row; settleVisible.value = true }
async function onDelete(row) {
  try {
    await ElMessageBox.confirm(`确认删除 ${row.name}（${row.visitNo}）的登记记录？`, '删除确认', { type: 'warning' })
  } catch (e) { return }
  await safeCall(chiefApi.remove?.(row.id))
  ElMessage.success('已删除')
  tableRef.value?.load()
}

/* ---------- 保存回调：统一刷新列表 ---------- */
function onPersonSaved(payload) {
  Object.assign(current.value, payload.form)
  if (payload.updateArchive) tip('已同步更新人员档案')
  ElMessage.success('人员信息已修改')
  tableRef.value?.load()
}
function onProjectSaved(payload) {
  if (Array.isArray(payload.items)) {
    current.value.combos = payload.items
    if (payload.row?.visitNo) projectOverrides.set(payload.row.visitNo, payload.items.map((c) => ({ ...c })))
  }
  if (payload.packageName) current.value.packageName = payload.packageName
  tableRef.value?.load()
}
function onSettleSaved(payload) {
  ElMessage.success(`结算完成，实收 ${payload.form.received}`)
  tableRef.value?.load()
}

/* ---------- 人员抽屉内嵌按钮 ---------- */
function onModifyInfo() { tip('修改证件信息') }
function onSelectUnit() { unitDlg.value = true; pickedUnit.value = null }
function confirmUnit() {
  if (!pickedUnit.value) { ElMessage.warning('请选择单位'); return }
  current.value.companyName = pickedUnit.value.name
  unitDlg.value = false
  ElMessage.success(`已选择单位：${pickedUnit.value.name}`)
}

/* ---------- 右侧快捷竖栏动作分发 ---------- */
function onQuickAction(key) {
  const map = {
    quickRegister: () => router.push('/onsite-register'),
    preview: () => { if (!selected.value.length) return tip('请先选择人员'); openDetail(selected.value[0]) },
    preConsult: () => tip('检前问诊'),
    enqueue: () => tip('入队'),
    idVerify: () => tip('人证核验'),
    exportList: () => tip('导出列表'),
    syncExam: () => tip('同步体检'),
    view360: () => tip('360视图'),
    consensus: () => tip('共识问卷'),
    clinicAppointment: () => tip('诊间预约')
  }
  ;(map[key] || (() => tip(key)))()
}

/* ---------- 打印内容弹窗 ---------- */
function openPrint() {
  const r = selected.value[0]
  if (!r) return tip('请先选择人员')
  printTarget.value = r ? `${r.name} · ${r.visitNo}` : ''
  current.value = r || {}
  printVisible.value = true
}
async function onPrintConfirm({ keys, items, mode }) {
  const r = current.value
  if (!r?.visitNo) { ElMessage.warning('请先选择人员'); return }
  const results = []
  if (keys.includes('guide')) {
    // 导检单打印方式由系统参数 print.guide.engine 决定：积木报表 / iText / HTML
    if (mode === 'preview') {
      await previewGuide(r)
      results.push({ ok: true, message: `导检单已按「${previewEngineLabel.value}」预览（${r.visitNo}）` })
    } else {
      results.push(await printGuide(r))
    }
  }
  if (keys.includes('barcode')) {
    const r0 = r
    try {
      const res = await dispatchPrint('BARCODE', r0, { pageCode: 'register-list', fileName: `条码单-${r0.visitNo}` })
      results.push({ ok: true, message: res.message })
    } catch (e) { results.push({ ok: false, message: e?.message || '条码单打印失败' }) }
  }
  const others = items.filter((i) => !['guide', 'barcode'].includes(i.key)).map((i) => i.label)
  const prefix = mode === 'preview' ? '已预览' : '已打印'
  if (results.length) {
    const ok = results.every((x) => x.ok)
    ElMessage[ok ? 'success' : 'warning'](`${prefix}：${results.map((x) => x.message).join('；')}`)
  }
  if (others.length) tip(`${prefix}：${others.join('、')}`)
  printVisible.value = false
}

/* ---------- 导检单：按系统参数 print.guide.engine 选择出单通道 ---------- */

/** 取勾选人员（未勾选给出提示） */
function guideTargetRow() {
  const r = selected.value[0]
  if (!r?.visitNo) {
    ElMessage.warning('请先在列表中勾选要预览 / 打印的人员')
    return null
  }
  return r
}

/** 顶部按钮上的打印方式标签，跟随系统参数变化 */
async function refreshEngineLabel() {
  const engine = await resolveGuideEngine()
  engineLabel.value = guideEngineMeta(engine).label
}

/** 打印导检单：统一交后端打印服务（有打印机 → 真实出纸；无 → PDF 落 print.pdf.dir） */
async function printGuide(row) {
  const r = row?.visitNo ? row : guideTargetRow()
  if (!r) return { ok: false, message: '请先在列表中勾选要打印的人员' }
  guidePrinting.value = true
  try {
    const res = await dispatchPrint('GUIDE', r, { pageCode: 'register-list', fileName: `导检单-${r.visitNo}` })
    ElMessage({ type: 'success', showClose: true, duration: res.mode === 'PRINTER' ? 5000 : 9000, message: res.message })
    return { ok: true, message: res.message }
  } catch (e) {
    const msg = e?.message || '导检单打印失败'
    ElMessage.error(msg)
    return { ok: false, message: msg }
  } finally { guidePrinting.value = false }
}

/** 预览导检单：三种通道分别用积木报表 iframe / PDF blob / 本地模板 HTML 呈现 */
async function previewGuide(row) {
  const r = row?.visitNo ? row : guideTargetRow()
  if (!r) return
  previewVisitNo.value = r.visitNo
  previewSrc.value = ''
  previewHtml.value = ''
  previewNote.value = ''
  previewBlob.value = null
  previewEngineLabel.value = '生成中…'
  guidePreviewVisible.value = true
  try {
    const info = await buildGuidePreview(r)
    previewEngine.value = info.engine
    previewEngineLabel.value = info.engineLabel
    engineLabel.value = info.engineLabel
    previewNote.value = info.note || ''
    previewBlob.value = info.blob || null
    if (info.kind === 'html') previewHtml.value = info.html || ''
    else previewSrc.value = info.url || ''
  } catch (e) {
    previewNote.value = `预览生成失败：${e?.message || '请检查后端服务'}`
    ElMessage.error(e?.message || '导检单预览失败')
  }
}

function onGuideCommand(cmd) {
  if (cmd === 'print') return printGuide()
  return previewGuide()
}

/** 预览加载完成后隐藏积木报表自带的翻页工具栏，只留单据本体 */
function onGuideFrameLoaded() {
  if (previewEngine.value === 'JIMU') hideJimuToolbar(guideIframe.value?.contentWindow)
}

/** 预览弹窗内打印：统一交后端打印服务出单（真实打印机 / 虚拟打印机落 PDF） */
async function printGuideFrame() {
  const r = selected.value.find((x) => x.visitNo === previewVisitNo.value) || guideTargetRow() || { visitNo: previewVisitNo.value }
  guidePrinting.value = true
  try {
    const res = await dispatchPrint('GUIDE', r, { pageCode: 'register-list', fileName: `导检单-${previewVisitNo.value}` })
    ElMessage({ type: 'success', showClose: true, duration: res.mode === 'PRINTER' ? 5000 : 9000, message: res.message })
  } catch (e) {
    ElMessage.error(e?.message || '导检单打印失败')
  } finally { guidePrinting.value = false }
}
</script>

<style scoped>
/* ===== 顶部提示区 ===== */
.reg-list { padding: 0; }
.reg-hints { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px;
  background: #f4f7fb; border: 1px solid #eef1f5; border-radius: 6px; margin-bottom: 10px; }
.reg-hint-left { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: #8f959e; }
.reg-hint-right { display: inline-flex; align-items: center; gap: 12px; }
.reg-hint-count { font-size: 11.5px; color: #8f959e; }
.reg-hint-count b { color: #1a73e8; }

.reg-layout { display: flex; gap: 12px; align-items: flex-start; }
.reg-main { min-width: 0; flex: 1 1 auto; }
.reg-quick { flex: 0 0 74px; }
.reg-title { margin: 0; font-size: 15px; font-weight: 600; color: #1f2329; }

/* 打印按钮组：主按钮「打印」+ 下拉「预览」+ 打印方式标签（系统参数 print.guide.engine） */
.jimu-print-group { display: inline-flex; align-items: center; gap: 6px; margin-right: 8px; }
.jimu-print-group .jimu-caret { padding-left: 6px; padding-right: 6px; }
.guide-engine-tag { margin-left: 2px; }
.jimu-preview-empty { display: flex; align-items: center; justify-content: center; height: 100%; color: #98a2b3; font-size: 13px; }
.jimu-preview-meta { display: flex; align-items: center; gap: 18px; font-size: 12.5px; color: #5a6472; margin-bottom: 8px; }
.jimu-preview-meta b { color: #1a73e8; font-family: 'SFMono-Regular', Consolas, monospace; }
.jimu-preview-meta .jimu-tip { color: #98a2b3; }
.jimu-preview-wrap { height: 66vh; border: 1px solid #e5e9f0; border-radius: 6px; overflow: hidden; background: #fff; }
.jimu-preview-frame { width: 100%; height: 100%; display: block; border: 0; }
.reg-visitno { font-family: 'SFMono-Regular', Consolas, monospace; font-size: 12px; color: #3a4a5c; }

/* 表头文字单行不换行（对齐参考界面紧凑单行表头）；列超宽时表格横向滚动 */
.reg-main :deep(.pro-table .el-table) { min-width: 930px; }
.reg-main :deep(.th-text) { white-space: nowrap; }
.reg-main :deep(.el-table__header-wrapper th) { white-space: nowrap; }
.reg-main :deep(.el-button + .el-button) { margin-left: 4px; }

/* ===== 主表单元格 ===== */
.reg-name { font-weight: 600; color: #1f2329; font-size: 12.5px; }
.reg-flag { display: inline-block; margin-left: 5px; padding: 0 4px; border-radius: 3px; font-size: 10px; line-height: 16px; }
.flag-单位 { color: #b26a00; background: #fff3e0; border: 1px solid #ffd591; }
.flag-VIP { color: #b37feb; background: #f9f0ff; border: 1px solid #d3adf7; }
.cell-muted { color: #c0c6d0; }
.reg-pkg-link { font-size: 12.5px; font-weight: 500; }
.reg-price { font-size: 12.5px; color: #1f2329; font-weight: 500; }

/* ===== 展开行：组合项目 + HIS 结算 ===== */
.exp-inner { padding: 2px 8px 8px 40px; background: #fff; }
.mini { margin: 6px 0 10px; }
.mini-h { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; font-size: 12px; }
.mini-h > b { color: #1f2329; }
.mini-r { display: inline-flex; align-items: center; gap: 8px; margin-left: auto; flex-wrap: wrap; }
.mini-sum { font-size: 11px; color: #8f959e; }
.mini-sum em { font-style: normal; color: #1f2329; font-weight: 600; }
.mini-sum em.hot { color: #e5484d; }
.mini-settleno { font-size: 11px; color: #8f959e; font-family: 'SFMono-Regular', Consolas, monospace; }
.mini-btn { height: 24px !important; padding: 0 8px !important; font-size: 11px !important; }
.mini-btn.solid { background: #1a73e8 !important; border-color: #1a73e8 !important; color: #fff !important; }
.mini-table { width: 100%; font-size: 11px; }
.mini-table :deep(th.el-table__cell) { background: #fafbfd; color: #8f959e; font-weight: 500; padding: 3px 0; }
.mini-table :deep(td.el-table__cell) { padding: 3px 0; }
.tag-ok { color: #2f9e44; font-size: 11px; }

/* ===== 底部统计栏 ===== */
.reg-stat { display: flex; align-items: center; gap: 16px; padding: 8px 12px; margin-top: 8px;
  background: #f4f7fb; border: 1px solid #eef1f5; border-radius: 6px; font-size: 12px; color: #5b6b7c; }
.reg-stat .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 4px; }
.stat-male .dot { background: #1a73e8; }
.stat-female .dot { background: #e5484d; }
.stat-price { margin-left: auto; font-weight: 600; color: #1f2329; }
</style>
