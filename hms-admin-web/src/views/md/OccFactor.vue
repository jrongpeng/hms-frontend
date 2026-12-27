<template>
  <div class="occ-page">
    <header class="occ-head">
      <div class="h-left">
        <div class="h-title">
          <span>职业病危害因素配置</span>
          <el-tag size="small" effect="plain" type="info">GBZ 188—2025</el-tag>
          <el-tag size="small" effect="plain" type="info">危害因素 {{ stat.factorTotal || '—' }} 项</el-tag>
          <el-tag size="small" effect="plain" type="success">关联组合项目 {{ stat.linkTotal || '—' }} 条</el-tag>
        </div>
        <div class="h-sub">
          第 5~9 章（化学 65 · 粉尘 9 · 物理 8 · 生物 5 · 特殊作业 10）共 97 项危害因素；
          每项按「上岗前 / 在岗期间 / 离岗时 / 应急」挂现有主数据组合项目，名称一致与近似自动带出，可人工增删。
        </div>
      </div>
      <div class="h-right">
        <el-button :icon="DataLine" @click="openDiff">名称对照</el-button>
        <el-button :icon="Refresh" @click="reloadAll">刷新</el-button>
      </div>
    </header>

    <div class="occ-body">
      <aside class="occ-tree occ-card">
        <div class="card-title">检查因素分类</div>
        <div class="tree-list">
          <div v-for="t in tree" :key="t.scope" class="tree-item" :class="{ on: scope === t.scope }"
            @click="pickScope(t.scope)">
            <span class="t-name">{{ t.scope }}</span>
            <span class="t-count">{{ t.count }}</span>
          </div>
        </div>
        <div class="tree-foot">
          名称近似或系统缺失的项目见「名称对照」，已导出 Excel 供确认。
        </div>
      </aside>

      <section class="occ-list occ-card">
        <div class="list-toolbar">
          <el-input v-model="keyword" placeholder="危害因素名称 / 编码 / 拼音简码" clearable :prefix-icon="Search"
            style="width: 250px" @keyup.enter="search" @clear="search" />
          <el-select v-model="statusFlag" placeholder="状态" clearable style="width: 110px" @change="search">
            <el-option label="启用" value="1" />
            <el-option label="停用" value="0" />
          </el-select>
          <el-button type="primary" :icon="Search" @click="search">查询</el-button>
          <span class="bar-tip">共 {{ total }} 项 · 单击行维护体检项目配置</span>
        </div>
        <div class="list-table">
          <el-table :data="rows" v-loading="loading" height="100%" size="small" border
            :row-class-name="rowClass" @row-click="(r) => openDetail(r)">
            <el-table-column prop="factorCode" label="GBZ条款" width="88">
              <template #default="{ row }"><span class="code">{{ row.factorCode }}</span></template>
            </el-table-column>
            <el-table-column prop="factorName" label="危害因素" min-width="170" show-overflow-tooltip />
            <el-table-column prop="factorScope" label="所属类别" width="92">
              <template #default="{ row }"><span class="scope-tag">{{ row.factorScope }}</span></template>
            </el-table-column>
            <el-table-column label="已配类别" width="140">
              <template #default="{ row }">
                <span v-for="c in catsOf(row)" :key="c" class="cat-chip">{{ c }}</span>
                <span v-if="!catsOf(row).length" class="muted">未配置</span>
              </template>
            </el-table-column>
            <el-table-column prop="linkCount" label="组合项目" width="78" align="right">
              <template #default="{ row }"><b :class="{ zero: !row.linkCount }">{{ row.linkCount }}</b></template>
            </el-table-column>
            <el-table-column label="状态" width="70">
              <template #default="{ row }">
                <el-tag :type="Number(row.statusFlag) === 1 ? 'success' : 'info'" size="small">
                  {{ Number(row.statusFlag) === 1 ? '启用' : '停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="74" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click.stop="openDetail(row)">配置</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="pager">
          <el-pagination background size="small" layout="total, sizes, prev, pager, next" :total="total"
            v-model:current-page="pageNum" v-model:page-size="pageSize" :page-sizes="[20, 30, 50, 100]"
            @current-change="loadList" @size-change="search" />
        </div>
      </section>
    </div>

    <!-- 右侧详情抽屉 -->
    <el-drawer v-model="drawer" size="min(1100px, 86%)" direction="rtl" :with-header="false" class="occ-drawer">
      <div v-if="factor" class="dw">
        <div class="dw-head">
          <div class="dw-head-l">
            <div class="dw-name">
              {{ factor.factorName }}
              <span class="code">{{ factor.factorCode }}</span>
              <el-tag size="small" effect="plain">{{ factor.factorScope }}</el-tag>
              <el-tag v-if="factor.riskType" size="small" effect="plain" type="warning">{{ factor.riskType }}</el-tag>
            </div>
            <div class="dw-sub">
              在岗期间周期：{{ factor.onjobCycle || '按 GBZ188 推荐' }} · 离岗时周期：{{ factor.offjobCycle || '按 GBZ188 推荐' }}
              · 拼音简码 {{ factor.pinyinCode || '-' }}
            </div>
          </div>
          <div class="dw-head-r">
            <el-switch :model-value="Number(factor.statusFlag) === 1" active-text="启用" inactive-text="停用"
              inline-prompt @change="onStatus" />
            <el-button :icon="Close" circle size="small" @click="drawer = false" />
          </div>
        </div>

        <el-tabs v-model="tab" class="dw-tabs">
          <el-tab-pane label="体检项目配置" name="exam">
            <div class="cat-bar">
              <el-radio-group v-model="cat" size="small">
                <el-radio-button v-for="c in OCC_CATS" :key="c" :value="c">{{ c }}（{{ realCount(c) }}<i v-if="missCount(c)" class="miss-num">+{{ missCount(c) }}缺</i>）</el-radio-button>
              </el-radio-group>
              <div class="cat-bar-r">
                <el-button type="primary" size="small" :icon="Plus" @click="openPick(cat)">添加组合项目</el-button>
                <el-button size="small" :icon="Files" @click="copyFromOther(cat)">从其他类别复制</el-button>
              </div>
            </div>

            <div class="cat-note">
              <b>{{ cat }}</b>：{{ CAT_NOTE[cat] }}
            </div>

            <el-table :data="linksByCat[cat] || []" size="small" border height="calc(100% - 108px)" empty-text="该类别暂无组合项目，点右上角「添加组合项目」">
              <el-table-column label="序号" width="58" align="center">
                <template #default="{ $index }">{{ $index + 1 }}</template>
              </el-table-column>
              <el-table-column prop="comboName" label="组合项目" min-width="150" show-overflow-tooltip>
                <template #default="{ row }">
                  <span v-if="row.matchType === 'missing'" class="miss-tip">系统暂无，建议新增</span>
                  <span v-else :class="{ 'txt-off': Number(row.comboStatus) !== 1 }">{{ row.comboName || '（组合项目已删除）' }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="comboCode" label="编码" width="106">
                <template #default="{ row }"><span v-if="row.matchType === 'missing'" class="muted">—</span><span v-else class="code">{{ row.comboCode }}</span></template>
              </el-table-column>
              <el-table-column prop="deptName" label="执行科室" width="110" show-overflow-tooltip>
                <template #default="{ row }"><span class="muted">{{ row.deptName || '—' }}</span></template>
              </el-table-column>
              <el-table-column prop="refName" label="GBZ188 原文项目" min-width="130" show-overflow-tooltip>
                <template #default="{ row }"><span class="muted">{{ row.refName || '—' }}</span></template>
              </el-table-column>
              <el-table-column label="匹配" width="94" align="center">
                <template #default="{ row }">
                  <el-tag size="small" :type="row.matchType === 'exact' ? 'success' : row.matchType === 'approx' ? 'warning' : 'info'">
                    {{ MATCH_TEXT[row.matchType] || row.matchType || '手工' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="必检" width="66" align="center">
                <template #default="{ row }">
                  <span v-if="row.matchType === 'missing'" class="muted">—</span>
                  <el-switch v-else :model-value="Number(row.mustFlag) === 1" size="small" @change="(v) => onMust(row, v)" />
                </template>
              </el-table-column>
              <el-table-column label="操作" width="66" align="center">
                <template #default="{ row }">
                  <el-button link type="danger" size="small" @click="removeLink(row)">移除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>

          <el-tab-pane label="基本信息" name="base">
            <el-form :model="form" label-width="104px" class="dw-form" label-position="left">
              <div class="form-grid">
                <el-form-item label="危害因素名称"><el-input v-model="form.factorName" /></el-form-item>
                <el-form-item label="所属类别">
                  <el-select v-model="form.factorScope" style="width: 100%">
                    <el-option v-for="s in SCOPE_OPTIONS" :key="s" :label="s" :value="s" />
                  </el-select>
                </el-form-item>
                <el-form-item label="在岗期间周期"><el-input v-model="form.onjobCycle" placeholder="如：1 年" /></el-form-item>
                <el-form-item label="离岗时周期"><el-input v-model="form.offjobCycle" placeholder="如：离岗时 90 天内" /></el-form-item>
                <el-form-item label="拼音简码"><el-input v-model="form.pinyinCode" placeholder="留空自动生成" /></el-form-item>
                <el-form-item label="排序号"><el-input-number v-model="form.sortNo" :min="0" :max="9999" controls-position="right" style="width: 100%" /></el-form-item>
              </div>
              <el-form-item label="职业禁忌证"><el-input v-model="form.banDisease" type="textarea" :rows="3" /></el-form-item>
              <el-form-item label="职业病（目标疾病）"><el-input v-model="form.occDisease" type="textarea" :rows="3" /></el-form-item>
              <el-form-item label="判断标准"><el-input v-model="form.judgeStd" type="textarea" :rows="2" /></el-form-item>
              <el-form-item label="防护措施"><el-input v-model="form.protect" type="textarea" :rows="2" /></el-form-item>
              <el-form-item label="主要症状"><el-input v-model="form.symptoms" type="textarea" :rows="2" /></el-form-item>
              <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
              <div class="form-foot">
                <el-button type="primary" :loading="saving" @click="saveFactor">保存基本信息</el-button>
                <el-button @click="resetForm">还原</el-button>
              </div>
            </el-form>
          </el-tab-pane>

          <el-tab-pane label="名称对照" name="diff">
            <el-alert type="info" :closable="false" show-icon class="mb10"
              title="GBZ188 必检项目名称与系统现有组合项目「相近但不一致」的对照"
              description="系统按别名规则自动挂到最接近的组合项目，确认无误可保留；不认可可到「体检项目配置」移除后手工添加。" />
            <div class="diff-sec">
              <div class="diff-title">名称近似（{{ factorApprox.length }}）</div>
              <el-table :data="factorApprox" size="small" border max-height="260" empty-text="本因素无名称近似项">
                <el-table-column prop="refName" label="GBZ188 原文项目" min-width="170" show-overflow-tooltip />
                <el-table-column prop="comboName" label="系统组合项目" min-width="180" show-overflow-tooltip />
                <el-table-column prop="comboCode" label="编码" width="106">
                  <template #default="{ row }"><span class="code">{{ row.comboCode }}</span></template>
                </el-table-column>
                <el-table-column prop="checkCategory" label="类别" width="88" />
                <el-table-column label="差异说明" min-width="170">
                  <template #default="{ row }">
                    <span class="muted">「{{ row.refName }}」→「{{ row.comboName }}」</span>
                  </template>
                </el-table-column>
              </el-table>
            </div>
            <div class="diff-sec">
              <div class="diff-title">系统无对应组合项目（{{ factorMissing.length }}）</div>
              <el-table :data="factorMissing" size="small" border max-height="240" empty-text="本因素无缺失项">
                <el-table-column prop="refName" label="GBZ188 必检项目" min-width="200" show-overflow-tooltip />
                <el-table-column prop="checkCategory" label="类别" width="96" />
                <el-table-column label="处理建议" min-width="200">
                  <template #default><span class="muted">建议在「主数据·组合项目」新增同名/近似组合项目后回头挂接</span></template>
                </el-table-column>
              </el-table>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
      <div v-else class="dw-loading">加载中…</div>
    </el-drawer>

    <!-- 添加组合项目 -->
    <el-dialog v-model="pickDlg" :title="`添加组合项目 · ${pickCat}`" width="820px" top="8vh" class="occ-pick">
      <div class="pick-bar">
        <el-input v-model="pickKeyword" placeholder="组合项目名称 / 编码" clearable :prefix-icon="Search"
          style="width: 260px" @keyup.enter="loadPick" @clear="loadPick" />
        <el-button @click="loadPick">查询</el-button>
        <span class="bar-tip">已选 {{ pickSel.length }} 项 · 列表已排除该类别已挂的组合项目</span>
      </div>
      <el-table :data="pickRows" v-loading="pickLoading" size="small" border height="380"
        ref="pickTable" @selection-change="(v) => (pickSel = v)" empty-text="没有匹配的组合项目">
        <el-table-column type="selection" width="42" />
        <el-table-column prop="comboCode" label="编码" width="106">
          <template #default="{ row }"><span class="code">{{ row.comboCode }}</span></template>
        </el-table-column>
        <el-table-column prop="comboName" label="组合项目" min-width="200" show-overflow-tooltip />
        <el-table-column prop="execDeptName" label="执行科室" width="140" show-overflow-tooltip />
        <el-table-column label="价格" width="96" align="right">
          <template #default="{ row }"><span class="code">{{ Number(row.comboPrice || 0).toFixed(2) }}</span></template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="pickDlg = false">取消</el-button>
        <el-button type="primary" :loading="pickSaving" @click="confirmPick">确定添加（{{ pickSel.length }}）</el-button>
      </template>
    </el-dialog>

    <!-- 全量名称对照 -->
    <el-dialog v-model="diffDlg" title="名称对照（GBZ188 必检项目 × 现有组合项目）" width="900px" top="6vh">
      <el-tabs v-model="diffTab">
        <el-tab-pane :label="`名称近似（${diffData.approx.length}）`" name="approx">
          <el-table :data="diffData.approx" size="small" border height="440" v-loading="diffLoading">
            <el-table-column prop="gbzName" label="GBZ188 必检项目" min-width="170" show-overflow-tooltip />
            <el-table-column prop="comboName" label="系统组合项目" min-width="180" show-overflow-tooltip />
            <el-table-column prop="comboCode" label="编码" width="106">
              <template #default="{ row }"><span class="code">{{ row.comboCode }}</span></template>
            </el-table-column>
            <el-table-column prop="deptName" label="执行科室" width="110" show-overflow-tooltip />
            <el-table-column prop="factorCount" label="涉及因素" width="84" align="right" />
            <el-table-column prop="factors" label="涉及危害因素" min-width="200" show-overflow-tooltip />
          </el-table>
        </el-tab-pane>
        <el-tab-pane :label="`未匹配（${diffData.missing.length}）`" name="missing">
          <el-table :data="diffData.missing" size="small" border height="440" v-loading="diffLoading">
            <el-table-column prop="gbzName" label="GBZ188 必检项目" min-width="240" show-overflow-tooltip />
            <el-table-column prop="factorCount" label="涉及因素数" width="110" align="right" />
            <el-table-column label="处理建议" min-width="220">
              <template #default><span class="muted">系统无此组合项目，建议新增后挂接</span></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
      <template #footer><el-button @click="diffDlg = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, Plus, Refresh, Close, DataLine, Files } from '@element-plus/icons-vue'
import { occApi, OCC_CATS, MATCH_TEXT } from '@/utils/occ'

const SCOPE_OPTIONS = ['化学因素类', '粉尘类', '物理因素类', '生物因素类', '特殊作业类']
const CAT_NOTE = {
  上岗前: '上岗前职业健康检查的必检组合项目（GBZ188 各节 x.y.1）。',
  在岗期间: '在岗期间定期检查（x.y.2），周期见基本信息里的「在岗期间周期」。',
  离岗时: '离岗时职业健康检查（x.y.3），应在离岗后 90 天内完成。',
  应急: '应急健康检查（x.y.4，仅部分因素规定）。'
}

const stat = reactive({ factorTotal: 0, linkTotal: 0, comboUsed: 0, approxCount: 0, missingCount: 0 })
const tree = ref([])
const scope = ref('全部')
const keyword = ref('')
const statusFlag = ref('')
const rows = ref([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = ref(30)
const loading = ref(false)

const drawer = ref(false)
const tab = ref('exam')
const curId = ref(null)
const factor = ref(null)
const form = reactive({})
const links = ref([])
const cat = ref('上岗前')
const saving = ref(false)

const pickDlg = ref(false)
const pickCat = ref('上岗前')
const pickKeyword = ref('')
const pickRows = ref([])
const pickSel = ref([])
const pickLoading = ref(false)
const pickSaving = ref(false)
const pickTable = ref()

const diffDlg = ref(false)
const diffTab = ref('approx')
const diffLoading = ref(false)
const diffData = reactive({ approx: [], missing: [] })

const linksByCat = computed(() => {
  const m = {}
  OCC_CATS.forEach((c) => (m[c] = []))
  links.value.forEach((l) => {
    if (!m[l.checkCategory]) m[l.checkCategory] = []
    m[l.checkCategory].push(l)
  })
  return m
})
const factorApprox = computed(() => links.value.filter((l) => l.matchType === 'approx'))
const factorMissing = computed(() =>
  links.value.filter((l) => l.matchType === 'missing' || !l.comboCode)
)

const realCount = (c) => (linksByCat.value[c] || []).filter((l) => l.matchType !== 'missing').length
const missCount = (c) => (linksByCat.value[c] || []).filter((l) => l.matchType === 'missing').length

function catsOf(row) {
  const s = String(row.catNames || '')
  return s ? s.split(',').filter(Boolean) : []
}

async function loadTree() {
  try {
    tree.value = (await occApi.tree()) || []
  } catch (e) {
    tree.value = []
  }
}
async function loadStat() {
  try {
    Object.assign(stat, (await occApi.summary()) || {})
  } catch (e) { /* 统计失败不影响主流程 */ }
}
async function loadList() {
  loading.value = true
  try {
    const d = await occApi.page({
      scope: scope.value,
      keyword: keyword.value,
      statusFlag: statusFlag.value,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    })
    rows.value = d?.records || []
    total.value = Number(d?.total || 0)
  } catch (e) {
    rows.value = []
    ElMessage.error(e?.message || '列表加载失败')
  } finally {
    loading.value = false
  }
}
function pickScope(s) {
  scope.value = s
  pageNum.value = 1
  loadList()
}
function search() {
  pageNum.value = 1
  loadList()
}
function reloadAll() {
  loadTree()
  loadStat()
  loadList()
}
function rowClass({ row }) {
  return Number(row.linkCount) ? '' : 'row-empty'
}

async function openDetail(row) {
  curId.value = row.id
  drawer.value = true
  tab.value = 'exam'
  cat.value = '上岗前'
  factor.value = null
  await loadDetail()
}
async function loadDetail() {
  try {
    const d = await occApi.detail(curId.value)
    factor.value = d?.factor || null
    links.value = d?.links || []
    Object.assign(form, {
      id: factor.value?.id,
      factorCode: factor.value?.factorCode,
      factorName: factor.value?.factorName,
      factorScope: factor.value?.factorScope,
      pinyinCode: factor.value?.pinyinCode,
      onjobCycle: factor.value?.onjobCycle,
      offjobCycle: factor.value?.offjobCycle,
      banDisease: factor.value?.banDisease,
      occDisease: factor.value?.occDisease,
      judgeStd: factor.value?.judgeStd,
      protect: factor.value?.protect,
      symptoms: factor.value?.symptoms,
      sortNo: Number(factor.value?.sortNo || 10),
      statusFlag: Number(factor.value?.statusFlag ?? 1),
      remark: factor.value?.remark
    })
    // 默认切到有内容的类别
    const first = OCC_CATS.find((c) => (linksByCat.value[c] || []).length)
    if (first) cat.value = first
  } catch (e) {
    ElMessage.error(e?.message || '详情加载失败')
  }
}

async function onStatus(v) {
  try {
    await occApi.status(curId.value, v ? 1 : 0)
    factor.value.statusFlag = v ? 1 : 0
    ElMessage.success(v ? '已启用' : '已停用')
    loadList()
  } catch (e) {
    ElMessage.error(e?.message || '操作失败')
  }
}

async function openPick(c) {
  pickCat.value = c
  pickKeyword.value = ''
  pickSel.value = []
  pickDlg.value = true
  await loadPick()
}
async function loadPick() {
  pickLoading.value = true
  try {
    const list = (await occApi.comboOptions({ keyword: pickKeyword.value, limit: 300 })) || []
    const used = new Set((linksByCat.value[pickCat.value] || []).map((l) => l.comboCode))
    pickRows.value = list.filter((r) => !used.has(r.comboCode))
    pickSel.value = []
  } catch (e) {
    pickRows.value = []
    ElMessage.error(e?.message || '候选加载失败')
  } finally {
    pickLoading.value = false
  }
}
async function confirmPick() {
  if (!pickSel.value.length) return ElMessage.warning('请先勾选组合项目')
  pickSaving.value = true
  let ok = 0
  try {
    for (const r of pickSel.value) {
      await occApi.addLink({
        factorId: curId.value,
        checkCategory: pickCat.value,
        comboCode: r.comboCode,
        refName: '',
        matchType: 'manual',
        mustFlag: 1
      })
      ok++
    }
    ElMessage.success(`已添加 ${ok} 个组合项目到「${pickCat.value}」`)
    pickDlg.value = false
    cat.value = pickCat.value
    await loadDetail()
    loadStat()
  } catch (e) {
    ElMessage.error(e?.message || `添加失败（成功 ${ok} 项）`)
  } finally {
    pickSaving.value = false
  }
}

async function onMust(row, v) {
  try {
    await occApi.toggleMust(row.id, v ? 1 : 0)
    row.mustFlag = v ? 1 : 0
  } catch (e) {
    ElMessage.error(e?.message || '操作失败')
  }
}
async function removeLink(row) {
  try {
    await ElMessageBox.confirm(
      `从「${row.checkCategory}」移除组合项目「${row.comboName || row.comboCode}」？`,
      '移除确认',
      { type: 'warning', confirmButtonText: '移除', cancelButtonText: '取消' }
    )
    await occApi.removeLink(row.id)
    ElMessage.success('已移除')
    await loadDetail()
    loadStat()
    loadList()
  } catch (e) {
    if (e !== 'cancel' && e?.message && !String(e.message).includes('cancel')) ElMessage.error(e?.message || '移除失败')
  }
}
async function copyFromOther(c) {
  const src = OCC_CATS.find((x) => x !== c && (linksByCat.value[x] || []).length)
  if (!src) return ElMessage.warning('其他类别暂无可复制的组合项目')
  try {
    await ElMessageBox.confirm(
      `把「${src}」的 ${linksByCat.value[src].length} 个组合项目复制到「${c}」？（已存在的会自动跳过）`,
      '从其他类别复制',
      { type: 'info', confirmButtonText: '复制', cancelButtonText: '取消' }
    )
    const exist = new Set((linksByCat.value[c] || []).map((l) => l.comboCode))
    let ok = 0
    for (const l of linksByCat.value[src]) {
      if (l.matchType === 'missing' || exist.has(l.comboCode)) continue
      await occApi.addLink({
        factorId: curId.value,
        checkCategory: c,
        comboCode: l.comboCode,
        refName: l.refName,
        matchType: l.matchType || 'manual',
        mustFlag: l.mustFlag ?? 1
      })
      ok++
    }
    ElMessage.success(`已复制 ${ok} 项到「${c}」`)
    cat.value = c
    await loadDetail()
    loadStat()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e?.message || '复制失败')
  }
}

async function saveFactor() {
  if (!String(form.factorName || '').trim()) return ElMessage.warning('危害因素名称不能为空')
  saving.value = true
  try {
    const d = await occApi.save({ ...form })
    ElMessage.success('已保存')
    factor.value.factorName = form.factorName
    factor.value.factorScope = form.factorScope
    factor.value.statusFlag = form.statusFlag
    if (d?.id) curId.value = d.id
    loadList()
    loadTree()
    loadStat()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
function resetForm() {
  if (factor.value) {
    form.factorName = factor.value.factorName
    form.factorScope = factor.value.factorScope
    form.onjobCycle = factor.value.onjobCycle
    form.offjobCycle = factor.value.offjobCycle
    form.pinyinCode = factor.value.pinyinCode
    form.sortNo = Number(factor.value.sortNo || 10)
    form.banDisease = factor.value.banDisease
    form.occDisease = factor.value.occDisease
    form.judgeStd = factor.value.judgeStd
    form.protect = factor.value.protect
    form.symptoms = factor.value.symptoms
    form.remark = factor.value.remark
  }
}

async function openDiff() {
  diffDlg.value = true
  diffLoading.value = true
  try {
    const d = await occApi.diff()
    diffData.approx = d?.approx || []
    diffData.missing = d?.missing || []
  } catch (e) {
    ElMessage.error(e?.message || '对照加载失败')
  } finally {
    diffLoading.value = false
  }
}

onMounted(() => reloadAll())
</script>

<style scoped lang="scss">
.occ-page { display: flex; flex-direction: column; gap: 12px; height: calc(100vh - 116px); min-height: 520px; }

.occ-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap;
  background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 14px 20px;
}
.occ-head .h-left { min-width: 0; flex: 1 1 auto; }
.occ-head .h-title { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 17px; font-weight: 600; color: #111827; }
.occ-head .h-sub { margin-top: 6px; font-size: 12px; color: #9ca3af; line-height: 1.6; }
.occ-head .h-right { display: flex; gap: 8px; flex: none; }

.occ-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 232px minmax(0, 1fr); gap: 12px; }
.occ-card { background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; min-height: 0; min-width: 0; }

.card-title { font-size: 13px; font-weight: 600; color: #1f2937; padding-left: 9px; border-left: 3px solid #0f766e; line-height: 1.2; margin-bottom: 12px; }

.tree-list { flex: 1; min-height: 0; overflow: auto; }
.tree-item {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 10px; margin-bottom: 4px; border-radius: 8px; cursor: pointer;
  font-size: 13px; color: #374151; border: 1px solid transparent;
}
.tree-item:hover { background: #f2faf8; }
.tree-item.on { background: #e8f5f2; color: #0f766e; font-weight: 600; border-color: #bfe6de; }
.tree-item .t-count { font-size: 11px; color: #6b7280; background: #f3f4f6; border-radius: 9px; padding: 1px 7px; }
.tree-item.on .t-count { background: #fff; color: #0f766e; }
.tree-foot { margin-top: 10px; font-size: 11px; color: #9ca3af; line-height: 1.6; border-top: 1px dashed #eceef3; padding-top: 8px; }

.list-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .bar-tip, .pick-bar .bar-tip { margin-left: auto; font-size: 11px; color: #9ca3af; }
.list-table { flex: 1; min-height: 0; }
.pager { display: flex; justify-content: flex-end; padding-top: 10px; }

.code { font-family: Consolas, monospace; font-size: 12px; }
.muted { color: #9ca3af; font-size: 12px; }
.zero { color: #dd4a3a; }
.txt-off { color: #b0b6c1; text-decoration: line-through; }
.miss-tip { color: #c2410c; font-size: 11.5px; }
.miss-num { font-style: normal; color: #c2410c; font-size: 11px; margin-left: 2px; }
.scope-tag { font-size: 11.5px; color: #4b5563; background: #f3f4f6; border-radius: 4px; padding: 1px 6px; }
.cat-chip { display: inline-block; font-size: 10.5px; color: #0f766e; background: #e8f5f2; border-radius: 9px; padding: 1px 6px; margin: 0 4px 2px 0; white-space: nowrap; }

.dw { height: 100%; display: flex; flex-direction: column; }
.dw-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 2px 4px 12px; border-bottom: 1px solid #eceef3; }
.dw-name { display: flex; align-items: center; gap: 8px; font-size: 17px; font-weight: 600; color: #111827; flex-wrap: wrap; }
.dw-sub { margin-top: 6px; font-size: 12px; color: #9ca3af; }
.dw-head-r { display: flex; align-items: center; gap: 12px; flex: none; }
.dw-tabs { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.dw-tabs :deep(.el-tabs__content) { flex: 1; min-height: 0; overflow: hidden; }
.dw-tabs :deep(.el-tab-pane) { height: 100%; overflow: auto; }
.dw-loading { padding: 40px; text-align: center; color: #9ca3af; }

.cat-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.cat-bar-r { display: flex; gap: 8px; }
.cat-note { font-size: 12px; color: #6b7280; background: #f7fbfa; border: 1px solid #e6f2ef; border-radius: 6px; padding: 6px 10px; margin-bottom: 10px; }
.cat-note b { color: #0f766e; }

.dw-form { padding-right: 6px; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18px; }
.form-foot { display: flex; gap: 10px; padding: 4px 0 12px; }
.diff-sec { margin-bottom: 14px; }
.diff-title { font-size: 12.5px; font-weight: 600; color: #1f2937; margin-bottom: 6px; }
.mb10 { margin-bottom: 10px; }
.pick-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }

:deep(.el-table) { font-size: 12.5px; --el-table-border-color: #eef0f4; --el-table-header-bg-color: #f7f8fa; }
:deep(.el-table th.el-table__cell) { background: #f7f8fa !important; color: #4b5563; font-weight: 600; }
:deep(.el-table .cell) { font-size: 12px; }
:deep(.el-table .row-empty td) { color: #6b7280; }

/* 窄屏：分类树横排到顶部，列表吃满宽度 */
@media (max-width: 1080px) {
  .occ-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .occ-tree { padding-bottom: 10px; }
  .tree-list { display: flex; gap: 6px; overflow-x: auto; flex: none; }
  .tree-item { flex: none; margin-bottom: 0; }
  .tree-foot { display: none; }
}
</style>
