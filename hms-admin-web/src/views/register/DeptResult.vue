<template>
  <div class="page">
<div class="page-card scan-card">
      <div class="scan-row">
        <el-input ref="scanRef" v-model="visitNo" size="large" clearable
          :placeholder="scanFocused ? '' : '刷体检号'" class="visit-input"
          @focus="scanFocused = true" @blur="scanFocused = false"
          @keyup.enter="scan" @clear="clearScan">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <template v-if="scanned">
          <span class="pi-name" :style="{ color: colorOfRow(person) }">{{ person.name || '-' }}</span>
          <span class="pi-tag">{{ person.gender || '-' }} · {{ person.age ?? '-' }}岁</span>
          <span class="pi-tag">体检号 {{ person.visitNo || '-' }}</span>
          <span class="pi-tag">档案号 {{ person.archiveNo || '-' }}</span>
          <span class="pi-tag">证件 {{ person.idCard || '-' }}</span>
          <span class="pi-tag">电话 {{ person.phone || '-' }}</span>
          <span class="pi-tag">套餐 {{ person.packageName || '-' }}</span>
          <span class="pi-tag">团体 {{ person.companyName || '个人' }}</span>
          <span class="pi-tag">院区 {{ person.campusName || person.campusId || '-' }}</span>
          <span class="pi-tag">{{ person.examDate || '-' }}</span>
          <span class="pi-tag">{{ examTypeName }}</span>
          <span class="pi-photos">
            <el-image v-if="person.idcardPhoto" :src="person.idcardPhoto" :preview-src-list="[person.idcardPhoto]"
              class="pi-photo" fit="cover" title="身份证照片" />
            <span v-else class="pi-photo-empty" title="暂无身份证照片">证件照</span>
            <el-image v-if="person.sitePhoto" :src="person.sitePhoto" :preview-src-list="[person.sitePhoto]"
              class="pi-photo" fit="cover" title="现场拍照" />
            <span v-else class="pi-photo-empty" title="暂未现场拍照">现场照</span>
          </span>
        </template>
        <div class="scan-actions">
          <el-button type="primary" plain :icon="UserFilled" @click="openDeptDrawer">科室人员</el-button>
        </div>
      </div>
    </div>
<template v-if="scanned">
      <!-- 主表格：组合项目；子表格：该组合下的体检项目结果 + 诊断建议 + 科室小结 -->
      <div class="page-card">
        <div class="card-title">
          组合项目（按科室）
          <el-tag size="small" type="info">未检 {{ comboStats.unexamined }} · 已检 {{ comboStats.examined }} · 弃检 {{ comboStats.abandoned }}</el-tag>
        </div>
        <div class="filter-row">
          <span class="fl-label">科室</span>
          <el-select v-model="dept" clearable filterable placeholder="请选择科室"
            style="width:240px" @change="onDeptChange">
            <el-option v-for="o in depts" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <el-tag type="info">该科室 {{ filteredCombos.length }} 个组合项目</el-tag>
          <el-button :icon="Refresh" @click="scan">重新读取</el-button>
        </div>
<el-table ref="comboTableRef" :data="filteredCombos" border size="small"
          :row-key="comboKey" :expand-row-keys="expandedComboKeys" accordion
          class="mt12" @expand-change="onComboExpand">
          <el-table-column type="expand">
            <template #default="{ row }">
              <div class="combo-panel">
                <el-table :data="panel(row).items" border size="small"
                  v-loading="panel(row).loading" max-height="360">
                  <el-table-column label="体检项目名称" min-width="180" show-overflow-tooltip>
                    <template #default="s">
                      <span>{{ s.row.itemName }}</span>
                      <div class="cell-sub text-muted">{{ s.row.itemCode }} · {{ s.row.refRange || '-' }}{{ s.row.unit ? ' ' + s.row.unit : '' }}</div>
                    </template>
                  </el-table-column>
                  <el-table-column label="录入结果" min-width="300">
                    <template #default="s">
                      <el-select v-model="s.row.resultList" multiple filterable remote allow-create default-first-option
                        reserve-keyword :ref="(el) => { if (el) s.row.selectRef = el }"
                        :remote-method="(q) => remoteTemplates(s.row, q)" :loading="s.row.tplLoading"
                        :loading-text="'加载中…'" :no-match-text="'无匹配模板，回车录入自定义结果'"
                        placeholder="键盘直接录入或检索模板，回车采纳" class="result-select"
                        @focus="loadTemplates(s.row)" @keyup.enter="onResultEnter($event, s.row)"
                        @change="onResultChange(row, s.row)">
                        <el-option v-for="t in s.row.templates" :key="t.templateText" :label="t.templateText" :value="t.templateText">
                          <div class="tpl-opt">
                            <span>{{ t.templateText }}</span>
                            <el-tag v-if="t.positiveFlag && t.positiveFlag !== '正常'" size="small" type="danger" effect="plain">{{ t.positiveFlag }}</el-tag>
                          </div>
                        </el-option>
                      </el-select>
                    </template>
                  </el-table-column>
                  <el-table-column label="阳性标志" width="120">
                    <template #default="s">
                      <el-select v-model="s.row.positiveFlag" size="small">
                        <el-option v-for="o in positiveOptions" :key="o" :label="o" :value="o" />
                      </el-select>
                    </template>
                  </el-table-column>
                  <el-table-column label="科室小结" width="110">
                    <template #default="s">
                      <el-select v-model="s.row.deptSummary" size="small">
                        <el-option v-for="o in ['是', '否']" :key="o" :label="o" :value="o" />
                      </el-select>
                    </template>
                  </el-table-column>
                </el-table>
<div class="summary-grid">
                  <div class="summary-block">
                    <div class="sub-title">
                      <span>诊断建议</span>
                      <el-button size="small" type="primary" plain :icon="Plus" @click="openDiagDrawer(row)">添加诊断建议</el-button>
                      <el-button size="small" plain @click="autoMatchAdvice(row, panel(row))">按条件匹配</el-button>
                    </div>
                    <el-table :data="panel(row).adviceList" border size="small" max-height="240">
                      <el-table-column type="index" label="序号" width="58" align="center" />
                      <el-table-column label="诊断名称" min-width="150" show-overflow-tooltip>
                        <template #default="s">
                          <el-tag v-if="s.row.diagCode" size="small" effect="plain">{{ s.row.diagName || s.row.diagCode }}</el-tag>
                          <span v-else class="text-muted">自定义</span>
                        </template>
                      </el-table-column>
                      <el-table-column label="诊断建议内容" min-width="260">
                        <template #default="s">
                          <el-input v-model="s.row.content" type="textarea" :autosize="{ minRows: 1, maxRows: 3 }"
                            maxlength="300" placeholder="请输入诊断建议，如：建议低脂饮食，适量运动，定期复查" />
                        </template>
                      </el-table-column>
                      <el-table-column label="操作" width="72" align="center">
                        <template #default="s">
                          <el-button link type="danger" size="small" @click="panel(row).adviceList.splice(s.$index, 1)">删除</el-button>
                        </template>
                      </el-table-column>
                      <template #empty><div class="empty-tip">暂无诊断建议，可点击「添加诊断建议」或「按条件匹配」</div></template>
                    </el-table>
                  </div>
                  <div class="summary-block">
                    <div class="sub-title"><span>科室小结</span></div>
                    <el-input v-model="panel(row).summaryText" type="textarea" :rows="6" maxlength="1000" show-word-limit
                      placeholder="请输入本科室检查情况小结（如：一般情况可，心肺听诊未见明显异常，腹软，肝脾肋下未及…）" />
                  </div>
                </div>
<div class="save-row">
                  <el-button type="primary" :icon="Check" :loading="saving"
                    :disabled="!panel(row).items.length" @click="saveResults(row)">保存结果</el-button>
                  <el-button :icon="Edit" :disabled="!panel(row).items.length" @click="editResults(row)">修改</el-button>
                  <span class="text-muted">刷体检号后已有结果直接回显到下方子表格；修改后再次保存即可覆盖。</span>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="comboName" label="组合项目名称" min-width="220" show-overflow-tooltip />
          <el-table-column label="状态" width="100" align="center">
            <template #default="s">
              <span class="combo-status" :class="'st-' + statusOf(s.row)">{{ statusNameOf(s.row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态操作" width="120" align="center">
            <template #default="s">
              <el-dropdown trigger="click" @command="(cmd) => changeComboStatus(s.row, cmd)">
                <el-button link type="primary" size="small" @click.stop>状态操作
                  <el-icon class="el-icon--right"><ArrowDown /></el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="0" :disabled="statusOf(s.row) === '0'">未检</el-dropdown-item>
                    <el-dropdown-item command="2" :disabled="statusOf(s.row) === '2'">弃检</el-dropdown-item>
                    <el-dropdown-item disabled>已检</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </template>
          </el-table-column>
          <template #empty><div class="empty-tip">当前科室暂无组合项目</div></template>
        </el-table>
        <div class="mt8 text-muted">状态颜色：<span class="combo-status st-0">未检</span> / <span class="combo-status st-1">已检</span> / <span class="combo-status st-2">弃检</span>。</div>
      </div>
<div class="page-card">
        <div class="card-title">已保存结果</div>
        <el-table :data="saved" border size="small" max-height="240">
          <el-table-column prop="deptName" label="科室" width="110" />
          <el-table-column prop="comboName" label="组合项目" width="140" />
          <el-table-column prop="itemName" label="项目" min-width="150" />
          <el-table-column prop="rawText" label="结果" min-width="160" />
          <el-table-column prop="positiveFlag" label="阳性标志" width="90" />
          <el-table-column prop="deptSummary" label="小结" width="70" />
          <el-table-column prop="createdAt" label="录入时间" width="160" />
        </el-table>
        <el-empty v-if="!saved.length" description="暂无已保存结果" :image-size="55" />
      </div>
    </template>
    <el-empty v-else description="请先刷体检号" :image-size="90" />
<!-- 右侧抽屉：科室未检人员 / 已检人员 -->
    <el-drawer v-model="deptDrawer" direction="rtl" size="820px"
      :title="`科室人员 · ${drawerDept || '全部科室'}`" class="dept-drawer">
      <div class="drawer-bar">
        <span class="fl-label">科室</span>
        <el-select v-model="drawerDept" clearable filterable placeholder="全部科室" style="width:190px" @change="loadDeptPersons">
          <el-option v-for="o in drawerDepts" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
        <el-button size="small" :icon="Refresh" @click="loadDeptPersons">刷新</el-button>
        <span class="text-muted">未检 {{ drawerData.unexamined.length }} 人 · 已检 {{ drawerData.examined.length }} 人</span>
      </div>
      <el-tabs v-model="drawerTab" class="drawer-tabs">
        <el-tab-pane :label="`未检人员（${drawerData.unexamined.length}）`" name="unexamined">
          <el-table :data="drawerData.unexamined" border size="small" max-height="580" v-loading="drawerLoading">
            <el-table-column prop="visitNo" label="体检号" width="138" />
            <el-table-column label="姓名" width="76"><template #default="s"><span :style="{ color: colorOfRow(s.row) }">{{ s.row.name }}</span></template></el-table-column>
            <el-table-column label="性别/年龄" width="86">
              <template #default="{ row }">{{ row.gender || '-' }} / {{ row.age ?? '-' }}岁</template>
            </el-table-column>
            <el-table-column prop="phone" label="电话" width="112" />
            <el-table-column label="未检组合项目" min-width="170" show-overflow-tooltip>
              <template #default="{ row }">{{ row.pendingCombos || row.comboSummary || '-' }}</template>
            </el-table-column>
            <el-table-column prop="registerTime" label="登记时间" width="150" />
            <el-table-column label="操作" width="76" fixed="right" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="pickFromDrawer(row)">录入</el-button>
              </template>
            </el-table-column>
            <template #empty><div class="empty-tip">当前科室暂无未检人员</div></template>
          </el-table>
        </el-tab-pane>
        <el-tab-pane :label="`已检人员（${drawerData.examined.length}）`" name="examined">
          <el-table :data="drawerData.examined" border size="small" max-height="580" v-loading="drawerLoading">
            <el-table-column prop="visitNo" label="体检号" width="138" />
            <el-table-column label="姓名" width="76"><template #default="s"><span :style="{ color: colorOfRow(s.row) }">{{ s.row.name }}</span></template></el-table-column>
            <el-table-column label="性别/年龄" width="86">
              <template #default="{ row }">{{ row.gender || '-' }} / {{ row.age ?? '-' }}岁</template>
            </el-table-column>
            <el-table-column prop="phone" label="电话" width="112" />
            <el-table-column label="已检组合项目" min-width="170" show-overflow-tooltip>
              <template #default="{ row }">{{ row.doneCombos || row.comboSummary || '-' }}</template>
            </el-table-column>
            <el-table-column prop="registerTime" label="登记时间" width="150" />
            <el-table-column label="操作" width="76" fixed="right" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="pickFromDrawer(row)">查看</el-button>
              </template>
            </el-table-column>
            <template #empty><div class="empty-tip">当前科室暂无已检人员</div></template>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-drawer>
<!-- 右侧抽屉：诊断管理全量诊断 -->
    <el-drawer v-model="diagDrawer" direction="rtl" size="900px" title="诊断建议 · 诊断管理">
      <div class="drawer-bar">
        <el-input v-model="diagKeyword" clearable placeholder="检索诊断名称 / 编码 / 科室" style="width:300px"
          @keyup.enter="loadDiagCatalog" @clear="loadDiagCatalog" />
        <el-button type="primary" :icon="Search" @click="loadDiagCatalog">检索</el-button>
        <el-button type="primary" plain :icon="Plus" @click="openDiagEdit()">新增诊断</el-button>
        <span class="text-muted">共 {{ diagTotal }} 条诊断</span>
      </div>
      <el-table :data="diagRows" border size="small" max-height="580" v-loading="diagLoading">
        <el-table-column prop="diag_code" label="诊断编码" width="130" show-overflow-tooltip />
        <el-table-column label="诊断名称" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.diag_result || '-' }}</template>
        </el-table-column>
        <el-table-column label="建议内容" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">{{ row.suggestion || '-' }}</template>
        </el-table-column>
        <el-table-column prop="dept_name" label="所属科室" width="140" show-overflow-tooltip />
        <el-table-column label="操作" width="180" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="pickDiagnosis(row)">选用</el-button>
            <el-button link type="primary" size="small" @click="openDiagEdit(row)">修改</el-button>
            <el-button link type="danger" size="small" @click="removeDiagnosis(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty><div class="empty-tip">未检索到诊断，可点击「新增诊断」写入诊断管理</div></template>
      </el-table>
      <div class="diag-pager">
        <el-pagination background layout="total,prev,pager,next" :total="diagTotal"
          v-model:current-page="diagPage" :page-size="diagPageSize" @current-change="loadDiagCatalog" />
      </div>
    </el-drawer>
<!-- 诊断新增 / 修改 -->
    <el-dialog v-model="diagEditVisible" :title="diagEditing ? '修改诊断' : '新增诊断建议'" width="640px"
      :close-on-click-modal="false">
      <el-form :model="diagForm" label-width="110px">
        <el-form-item label="诊断编码" required>
          <el-input v-model="diagForm.diagCode" :disabled="!!diagEditing" placeholder="如 ZD3000001" />
        </el-form-item>
        <el-form-item label="诊断名称" required>
          <el-input v-model="diagForm.diagResult" placeholder="请输入诊断名称（诊断结果）" />
        </el-form-item>
        <el-form-item label="所属科室">
          <el-input v-model="diagForm.deptName" placeholder="如 检验科" />
        </el-form-item>
        <el-form-item label="建议内容">
          <el-input v-model="diagForm.suggestion" type="textarea" :rows="4" maxlength="500"
            placeholder="请输入该诊断对应的建议内容" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="diagEditVisible = false">取消</el-button>
        <el-button type="primary" :loading="diagSaving" @click="saveDiagnosis">保存到诊断管理</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, computed, nextTick, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, Refresh, Check, UserFilled, ArrowDown, Plus, Edit } from '@element-plus/icons-vue'
import { colorOfRow } from '@/utils/personStatus'
import { v2Api, v2Try, logAction } from '@/utils/v2'
import { mdApi } from '@/utils/md'
import { sortCombos } from '@/utils/sortText'

const PAGE = 'dept-result'
const route = useRoute()
const visitNo = ref('')
const scanRef = ref()
const comboTableRef = ref()
const scanFocused = ref(false)
const scanning = ref(false)
const saving = ref(false)
const scanned = ref(false)
const person = ref({})
const combos = ref([])
const depts = ref([])
const dept = ref('')
const saved = ref([])
const positiveOptions = ['正常', 'A', 'B', 'C', 'D']
const expandedComboKeys = ref([])
const panels = reactive({})
const matchTimers = reactive({})

// 科室人员右侧抽屉
const deptDrawer = ref(false)
const drawerTab = ref('unexamined')
const drawerDept = ref('')
const drawerLoading = ref(false)
const drawerDepts = ref([])
const drawerData = ref({ unexamined: [], examined: [] })

// 诊断建议右侧抽屉 + 编辑弹窗
const diagDrawer = ref(false)
const diagKeyword = ref('')
const diagRows = ref([])
const diagTotal = ref(0)
const diagPage = ref(1)
const diagPageSize = 50
const diagLoading = ref(false)
const diagEditVisible = ref(false)
const diagEditing = ref(null)
const diagSaving = ref(false)
const diagPanelKey = ref('')
const diagForm = reactive({ diagCode: '', diagResult: '', suggestion: '', deptName: '' })

const examTypeName = computed(() => ({
  HEALTH: '健康体检', OCCUP: '职业病体检', CERT: '健康证体检', STUDENT: '学生体检',
  '1': '健康体检', '2': '职业病体检'
}[person.value.examType] || person.value.examType || '-'))
const filteredCombos = computed(() => dept.value ? combos.value.filter((c) => c.deptName === dept.value) : combos.value)
const comboKey = (c) => `${c?.comboCode || ''}@${c?.itemId || ''}`
const statusOf = (row) => String(row?.status ?? '0')
const statusNameOf = (row) => ({ '0': '未检', '1': '已检', '2': '弃检' }[statusOf(row)] || '未检')
const comboStats = computed(() => {
  const s = { unexamined: 0, examined: 0, abandoned: 0 }
  for (const c of combos.value) {
    const st = statusOf(c)
    if (st === '1') s.examined++
    else if (st === '2') s.abandoned++
    else s.unexamined++
  }
  return s
})

function panel(row) {
  const key = comboKey(row)
  if (!key || key === '@') return { items: [], loading: false, loaded: false, summaryText: '', adviceList: [] }
  if (!panels[key]) panels[key] = { items: [], loading: false, loaded: false, summaryText: '', adviceList: [] }
  return panels[key]
}

function clearScan() {
  scanned.value = false; person.value = {}; combos.value = []; depts.value = []
  dept.value = ''; saved.value = []; expandedComboKeys.value = []
  Object.keys(panels).forEach((k) => delete panels[k])
}

async function scan() {
  const no = visitNo.value.trim()
  if (!no) return ElMessage.warning('请先扫描或输入体检号')
  scanning.value = true
  try {
    // 未匹配体检号后端返回业务错误（BUG-002），直接透传其 message，不回落演示人员
    const r = await v2Api.deptResultScan(no)
    if (!r || !r.person) throw new Error('未读取到人员信息')
    person.value = r.person || {}
    combos.value = sortCombos(Array.isArray(r.combos) ? r.combos : (Array.isArray(r.items) ? r.items : []))
    depts.value = Array.isArray(r.depts) ? r.depts : []
    scanned.value = true
    expandedComboKeys.value = []
    Object.keys(panels).forEach((k) => delete panels[k])
    if (depts.value.length && (!dept.value || !depts.value.some((d) => d.value === dept.value))) {
      dept.value = depts.value[0].value
    }
    // 先加载已保存结果，展开子表格时直接回显
    await loadSaved()
    await nextTick()
    await autoExpandFirstCombo()
    logAction(PAGE, 'dept.result.scan', `刷体检号 ${no}，带出 ${combos.value.length} 个组合项目`)
    ElMessage.success(`已读取：${person.value.name || '-'}（${combos.value.length} 个组合项目）`)
  } catch (e) {
    // 刷号失败必须清空人员态，禁止沿用上一位人员数据造成结果错配（BUG-002）
    scanned.value = false; person.value = {}; combos.value = []; depts.value = []
    Object.keys(panels).forEach((k) => delete panels[k])
    ElMessage.error(e?.message || '刷号失败')
  } finally {
    scanning.value = false
    await nextTick()
    scanRef.value?.focus?.()
  }
}

async function onDeptChange() {
  expandedComboKeys.value = []
  await nextTick()
  await autoExpandFirstCombo()
  logAction(PAGE, 'dept.result.filter', `按科室过滤：${dept.value || '全部'}`)
}

/** 默认展开当前科室下第一个组合项目（后端已按科室排序号 + 组合排序号升序返回）。 */
async function autoExpandFirstCombo() {
  const first = filteredCombos.value?.[0]
  if (!first) return
  const key = comboKey(first)
  expandedComboKeys.value = [key]
  await loadPanel(first)
}

async function onComboExpand(row, expandedRows) {
  const keys = (Array.isArray(expandedRows) ? expandedRows : [])
    .map((r) => comboKey(r))
    .filter((k) => k && k !== '@')
  expandedComboKeys.value = keys
  if (keys.includes(comboKey(row))) await loadPanel(row)
}

async function loadPanel(row) {
  const p = panel(row)
  if (p.loaded || p.loading) return
  p.loading = true
  try {
    const list = await v2Try(v2Api.deptResultComboItems(row.comboCode), [])
    p.items = (Array.isArray(list) ? list : []).map((x) => {
      const dft = String(x.defaultResult || '').trim()
      return {
        ...x,
        comboName: row.comboName,
        resultList: dft ? [dft] : [],
        templates: [],
        tplLoading: false,
        positiveFlag: '正常',
        deptSummary: '是'
      }
    })
    applySavedToPanel(row, p)
    p.loaded = true
    await loadSummary(row, p)
    // 默认结果/已保存结果存在时，直接按诊断管理里的条件自动跳出诊断建议
    await autoMatchAdvice(row, p)
    logAction(PAGE, 'dept.result.combo', `展开组合项目 ${row.comboName}，${p.items.length} 个体检项目`)
  } finally { p.loading = false }
}

async function loadSummary(row, p) {
  const res = await v2Try(v2Api.deptResultSummary(
    person.value.visitNo || visitNo.value.trim(), row?.deptName || dept.value || '', row?.comboName || ''), null)
  if (res) {
    p.summaryText = res.summaryText || ''
    const list = Array.isArray(res.adviceList) ? res.adviceList : []
    p.adviceList = list.map((x) => ({
      diagCode: x.diagCode || '', diagName: x.diagName || '', content: x.content || x.advice || ''
    })).filter((x) => x.content)
  }
  if (!p.adviceList.length) p.adviceList = [{ diagCode: '', diagName: '', content: '' }]
}

/** 修改组合状态：只允许手工设「未检 / 弃检」；「已检」由保存结果自动完成。 */
async function changeComboStatus(row, status) {
  const st = String(status)
  if (st === '1') return
  if (statusOf(row) === st) return
  try {
    const res = await v2Api.deptResultComboStatus({
      visitNo: person.value.visitNo || visitNo.value.trim(),
      comboCode: row.comboCode,
      comboName: row.comboName,
      status: st
    })
    row.status = res?.status || st
    row.statusName = res?.statusName || statusNameOf(row)
    ElMessage.success(`组合项目「${row.comboName}」已标记为 ${row.statusName}`)
    logAction(PAGE, 'dept.result.combo.status', `${row.comboName} → ${row.statusName}`)
    if (deptDrawer.value) loadDeptPersons()
  } catch (e) {
    ElMessage.error(e?.message || '状态修改失败')
  }
}

async function loadTemplates(row) {
  if (row.templates.length) return
  row.tplLoading = true
  try {
    const list = await v2Try(v2Api.deptResultTemplates(row.itemCode, ''), [])
    row.templates = onlyOwnTemplates(list, row.itemCode)
  } finally { row.tplLoading = false }
}
async function remoteTemplates(row, q) {
  row.tplLoading = true
  try {
    const list = await v2Try(v2Api.deptResultTemplates(row.itemCode, q || ''), [])
    row.templates = onlyOwnTemplates(list, row.itemCode)
  } finally { row.tplLoading = false }
}
/** 只保留本项目自己在「主数据 · 体检项目」里维护的模板；通用模板（item_code 为空）不算 */
function onlyOwnTemplates(list, itemCode) {
  if (!itemCode) return []
  return (Array.isArray(list) ? list : []).filter(t => (t.itemCode === itemCode || t.item_code === itemCode))
}
function onResultEnter(e, row) {
  logAction(PAGE, 'dept.result.template', `项目 ${row.itemName} 回车确认结果：${(row.resultList || []).join('、')}`)
  setTimeout(() => {
    const sel = row.selectRef
    if (sel && typeof sel.blur === 'function') sel.blur()
  }, 0)
}
function onResultChange(row, item) {
  logAction(PAGE, 'dept.result.result-change', `项目 ${item.itemName} 结果：${(item.resultList || []).join('、')}`)
  const key = comboKey(row)
  if (matchTimers[key]) clearTimeout(matchTimers[key])
  matchTimers[key] = setTimeout(() => autoMatchAdvice(row, panel(row)), 500)
}

/** 诊断管理里配置的判断条件命中后，自动把诊断与建议带入当前组合的诊断建议表。 */
async function autoMatchAdvice(row, p) {
  const items = (p.items || [])
    .map((x) => ({ fieldName: x.itemName, value: (x.resultList || []).join(',') }))
    .filter((x) => x.value)
  if (!items.length) return
  try {
    const list = await v2Try(mdApi.diagnosisMatch({ items }), [])
    let added = 0
    for (const d of Array.isArray(list) ? list : []) {
      const code = d.diagCode || d.diag_code
      if (!code || p.adviceList.some((a) => a.diagCode === code)) continue
      p.adviceList.push({
        diagCode: code,
        diagName: d.diagName || d.diag_result || code,
        content: d.suggestion || d.diagName || d.diag_result || code
      })
      added++
    }
    if (added) {
      p.adviceList = p.adviceList.filter((a) => String(a.content || '').trim() || a.diagCode)
      ElMessage.success(`按判断条件自动跳出 ${added} 条诊断建议`)
    }
  } catch (e) { /* 匹配接口失败不阻断录入 */ }
}

async function loadSaved() {
  const list = await v2Try(v2Api.deptResultList(visitNo.value.trim()), [])
  saved.value = Array.isArray(list) ? list : []
}

/** 把已保存结果回填到组合项目子表格的输入框中，供刷号后直接查看或修改。 */
function applySavedToPanel(row, p) {
  if (!p || !saved.value.length) return
  const mix = (s) => String(s || '').split(/[、,，;；]/).map((x) => x.trim()).filter(Boolean)
  for (const r of p.items || []) {
    const hit = saved.value.find((x) => (row?.comboName && x.comboName === row.comboName || !x.comboName)
      && (x.itemName === r.itemName || x.itemCode === r.itemCode))
    if (!hit) continue
    r.resultList = mix(hit.rawText)
    r.positiveFlag = hit.positiveFlag || hit.abnormal || '正常'
    r.deptSummary = hit.deptSummary || '是'
    r.savedText = hit.rawText || ''
  }
}

/** 「修改」：从已保存结果重新载入当前组合项目，避免旧编辑态覆盖数据库值。 */
async function editResults(row) {
  const p = panel(row)
  if (!p.items.length) return
  await loadSaved()
  applySavedToPanel(row, p)
  await loadSummary(row, p)
  ElMessage.success(`已载入「${row.comboName || ''}」的保存结果，可直接修改后再次保存`)
  logAction(PAGE, 'dept.result.edit', `载入已保存结果进行编辑：${row.comboName || ''}`)
}

async function saveResults(row) {
  const p = panel(row)
  saving.value = true
  const no = person.value.visitNo || visitNo.value.trim()
  const deptName = row?.deptName || dept.value || '全部科室'
  const comboName = row?.comboName || ''
  const comboCode = row?.comboCode || ''
  try {
    const rows = p.items.map((r) => ({
      deptName: row?.deptName || dept.value || '',
      comboName,
      itemCode: r.itemCode,
      itemName: r.itemName,
      unit: r.unit || '',
      refRange: r.refRange || '',
      rawText: (r.resultList || []).join('、'),
      abnormal: r.positiveFlag === '正常' ? '正常' : '异常',
      positiveFlag: r.positiveFlag || '正常',
      deptSummary: r.deptSummary || '是',
      templateCode: ''
    }))
    // 保存前再做一次条件匹配，确保刚录入的结果也能触发诊断
    await autoMatchAdvice(row, p)
    const res = await v2Api.deptResultSave({
      visitNo: no, deptName, comboName, comboCode, items: rows
    })
    const advice = p.adviceList.map((x) => ({
      content: String(x.content || '').trim(), diagCode: x.diagCode || '', diagName: x.diagName || ''
    })).filter((x) => x.content)
    await v2Api.deptResultSummarySave({
      visitNo: no, deptName, comboName, comboCode,
      summaryText: p.summaryText || '', adviceList: advice
    })
    row.status = res?.comboStatus || '1'
    row.statusName = res?.comboStatusName || '已检'
    logAction(PAGE, 'dept.result.save', `保存结果：${comboName}，${rows.length} 项，诊断建议 ${advice.length} 条`)
    ElMessage.success(`结果已保存（${res?.saved ?? rows.length} 项），组合项目已标记为已检`)
    await loadSaved()
    if (deptDrawer.value) loadDeptPersons()
  } catch (e) {
    ElMessage.error(e?.message || '结果保存失败')
  } finally { saving.value = false }
}

// ---------------- 右侧抽屉：科室未检 / 已检人员 ----------------
async function openDeptDrawer() {
  drawerDept.value = dept.value || ''
  drawerTab.value = 'unexamined'
  deptDrawer.value = true
  await loadDeptPersons()
  logAction(PAGE, 'dept.result.dept.drawer', `打开科室人员抽屉：${drawerDept.value || '全部科室'}`)
}
async function loadDeptPersons() {
  drawerLoading.value = true
  try {
    const r = await v2Try(v2Api.deptResultDeptPersons(drawerDept.value || ''), { unexamined: [], examined: [], depts: [] })
    const fmtRow = (x) => ({ ...x, registerTime: x?.registerTime ? String(x.registerTime).replace('T', ' ').slice(0, 19) : '' })
    drawerData.value = {
      unexamined: Array.isArray(r?.unexamined) ? r.unexamined.map(fmtRow) : [],
      examined: Array.isArray(r?.examined) ? r.examined.map(fmtRow) : []
    }
    const ds = Array.isArray(r?.depts) ? r.depts : []
    if (ds.length) drawerDepts.value = ds.map((x) => ({ value: x, label: x }))
  } finally { drawerLoading.value = false }
}
async function pickFromDrawer(row) {
  deptDrawer.value = false
  visitNo.value = row.visitNo
  const targetDept = drawerDept.value
  await scan()
  if (targetDept && depts.value.some((d) => d.value === targetDept) && dept.value !== targetDept) {
    dept.value = targetDept
    await onDeptChange()
  }
}

// ---------------- 右侧抽屉：诊断管理（检索 / 选用 / 新增 / 修改 / 删除） ----------------
async function openDiagDrawer(row) {
  diagPanelKey.value = comboKey(row)
  diagPage.value = 1
  diagKeyword.value = ''
  diagDrawer.value = true
  await loadDiagCatalog()
  logAction(PAGE, 'dept.result.diag.drawer', `打开诊断建议抽屉：${row?.comboName || ''}`)
}
async function loadDiagCatalog() {
  diagLoading.value = true
  try {
    const r = await v2Try(v2Api.catalog('diagnosis', {
      keyword: diagKeyword.value || '', pageNum: diagPage.value, pageSize: diagPageSize
    }), { list: [], total: 0 })
    diagRows.value = Array.isArray(r?.list) ? r.list : []
    diagTotal.value = Number(r?.total || 0)
  } finally { diagLoading.value = false }
}
function pickDiagnosis(row) {
  const p = panels[diagPanelKey.value]
  if (!p) return ElMessage.warning('请先展开一个组合项目')
  const content = String(row.suggestion || row.diag_result || '').trim()
  if (!content) return ElMessage.warning('该诊断暂无建议内容，请先修改补充')
  p.adviceList = p.adviceList.filter((a) => a.content)
  p.adviceList.push({
    diagCode: row.diag_code || '', diagName: row.diag_result || '', content
  })
  ElMessage.success('已加入当前组合的诊断建议')
}
function openDiagEdit(row) {
  diagEditing.value = row || null
  Object.assign(diagForm, {
    diagCode: row?.diag_code || `ZD${Date.now()}`,
    diagResult: row?.diag_result || '',
    suggestion: row?.suggestion || '',
    deptName: row?.dept_name || ''
  })
  diagEditVisible.value = true
}
async function saveDiagnosis() {
  if (!diagForm.diagCode.trim()) return ElMessage.warning('请填写诊断编码')
  if (!diagForm.diagResult.trim()) return ElMessage.warning('请填写诊断名称')
  diagSaving.value = true
  try {
    if (diagEditing.value) {
      await v2Api.catalogSave({
        type: 'diagnosis', id: diagEditing.value.id,
        data: { diag_result: diagForm.diagResult.trim(), suggestion: diagForm.suggestion, dept_name: diagForm.deptName }
      })
      ElMessage.success('诊断已修改')
    } else {
      await v2Api.catalogCreate({
        type: 'diagnosis',
        data: {
          diag_code: diagForm.diagCode.trim(), diag_result: diagForm.diagResult.trim(),
          suggestion: diagForm.suggestion, dept_name: diagForm.deptName,
          sort_no: 10, status: 1, star_level: '', creator: '科室录结果'
        }
      })
      ElMessage.success('诊断建议已保存到诊断管理')
    }
    diagEditVisible.value = false
    await loadDiagCatalog()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally { diagSaving.value = false }
}
async function removeDiagnosis(row) {
  try {
    await ElMessageBox.confirm(`确认删除诊断「${row.diag_result || ''}」？`, '删除诊断', { type: 'warning' })
  } catch (e) { return }
  try {
    await v2Api.catalogDelete({ type: 'diagnosis', ids: [row.id] })
    ElMessage.success('诊断已删除（可在回收站恢复）')
    await loadDiagCatalog()
  } catch (e) { ElMessage.error(e?.message || '删除失败') }
}

onMounted(async () => {
  await nextTick()
  const from = Array.isArray(route.query?.visitNo) ? route.query.visitNo[0] : (route.query?.visitNo || '')
  if (from) {
    visitNo.value = from
    await scan()
    logAction(PAGE, 'page.open.from.inspect', `由在检管理跳转，自动刷号 ${from}`)
  } else {
    logAction(PAGE, 'page.open', '打开科室结果录入')
  }
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.mt12 { margin-top: 12px; }
.mt8 { margin-top: 8px; }
.text-muted { color: #8a94a6; font-size: 12px; }
.card-title { font-weight: 600; margin-bottom: 12px; display: flex; align-items: center; gap: 8px; }
.scan-card { margin-bottom: 14px; }
.scan-row { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; }
.scan-actions { margin-left: auto; }
.visit-input { width: 200px; }
.pi-name { font-weight: 700; font-size: 15px; }
.pi-tag { font-size: 12px; color: #4b5563; background: #f3f6fa; border: 1px solid #e3e9f0; border-radius: 4px; padding: 2px 8px; line-height: 22px; }
.pi-photos { display: inline-flex; align-items: center; gap: 6px; }
.pi-photo { width: 30px; height: 30px; border-radius: 4px; border: 1px solid #d5dde6; cursor: zoom-in; background: #f3f6fa; vertical-align: middle; }
.pi-photo-empty { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 30px; border: 1px dashed #cfd8e3; border-radius: 4px; color: #9aa6b4; font-size: 11px; background: #fafbfd; }
.filter-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.fl-label { font-size: 13px; color: #374151; }
.page-card { background: #fff; border: 1px solid #e6edf5; border-radius: 8px; padding: 16px; margin-bottom: 14px; }
.combo-panel { padding: 2px 0 6px; }
.result-select { width: 100%; }
.cell-sub { font-size: 11px; margin-top: 2px; }
.tpl-opt { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.save-row { display: flex; align-items: center; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
.combo-status { font-weight: 600; }
.combo-status.st-0 { color: #909399; }
.combo-status.st-1 { color: #16a34a; }
.combo-status.st-2 { color: #e5484d; }
.summary-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 14px; margin-top: 16px; }
.summary-block { border: 1px solid #e6edf5; border-radius: 8px; padding: 12px; background: #fafcff; min-width: 0; }
.sub-title { display: flex; align-items: center; justify-content: space-between; font-weight: 600; font-size: 13px; color: #1f2d3d; margin-bottom: 10px; gap: 8px; flex-wrap: wrap; }
.sub-title::before { content: ''; width: 3px; height: 14px; background: #2563b8; border-radius: 2px; margin-right: 6px; }
.sub-title > span:first-child { margin-right: auto; }
.drawer-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.drawer-tabs :deep(.el-tabs__content) { padding-top: 4px; }
.diag-pager { display: flex; justify-content: flex-end; margin-top: 12px; }
@media (max-width: 1100px) {
  .summary-grid { grid-template-columns: 1fr; }
}
</style>
