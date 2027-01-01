<template>
  <div class="wb-mask">
    <div class="workbench">
      <!-- 4.1 顶部受检人信息区 -->
      <div class="wb-top">
        <div class="wb-top-left">
          <div class="wb-title">总检诊台 <el-tag size="small" type="warning" effect="plain">编辑锁 · {{ person.lockOwner || '本人' }}</el-tag></div>
          <div class="person-grid">
            <span>体检号 <b>{{ person.visitNo }}</b></span>
            <span>姓名 <b>{{ person.name }}</b></span>
            <span>用户等级 <b>{{ person.userLevel }}</b></span>
            <span>年龄 <b>{{ person.age }}{{ person.ageUnit }}</b></span>
            <span>婚姻 <b>{{ person.marriage }}</b></span>
            <span>体检日期 <b>{{ person.examDate }}</b></span>
            <span>体检类别 <b>{{ person.examTypeName }}</b></span>
            <span>工作单位 <b>{{ person.companyName }}</b></span>
            <span>联系电话 <b>{{ person.phone }}</b></span>
            <span>现住址 <b>{{ person.address }}</b></span>
            <span>人员备注 <b>{{ person.remark }}</b></span>
            <span>公务员参保 <b>{{ person.insurance }}</b></span>
            <span>是否怀孕 <b>{{ person.pregnant }}</b></span>
          </div>
          <div class="ai-tip"><el-icon><MagicStick /></el-icon> {{ tip.aiTip || person.aiTip || '阳性结果 AI 分析完成，异常诊断 AI 分析完成' }}</div>
        </div>
        <div class="wb-top-right">
          <el-button size="small" icon="Printer" @click="quick('导检单')">导检单</el-button>
          <el-button size="small" @click="quick('指派会诊科室')">指派会诊科室</el-button>
          <el-button size="small" @click="quick('科室体检')">科室体检</el-button>
          <el-button size="small" @click="quick('复检管理')">复检管理</el-button>
          <el-button size="small" @click="quick('预览报告')">预览报告</el-button>
          <el-button size="small" @click="quick('问卷查看')">问卷查看</el-button>
          <el-button size="small" type="danger" plain @click="close">关闭</el-button>
        </div>
      </div>

      <!-- 中部：结果页签 + 体检结论 -->
      <div class="wb-mid">
        <div class="mid-left">
          <el-tabs v-model="resultTab" size="small" class="result-tabs">
            <el-tab-pane label="综述排序" name="summary">
              <el-table :data="results" size="small" border height="150" :default-sort="{ prop: 'level', order: 'descending' }">
                <el-table-column prop="deptName" label="科室" width="90" />
                <el-table-column prop="groupName" label="组合项目" min-width="130" />
                <el-table-column prop="itemName" label="项目" min-width="110" />
                <el-table-column prop="rawText" label="结果" width="90" />
                <el-table-column prop="level" label="状态" width="80">
                  <template #default="{row}"><span :class="row.level === '异常' ? 'abnormal' : ''">{{ row.level }}</span></template>
                </el-table-column>
              </el-table>
            </el-tab-pane>
            <el-tab-pane label="结果明细" name="detail">
              <el-table :data="results" size="small" border height="150">
                <el-table-column prop="deptName" label="科室" width="90" />
                <el-table-column prop="itemName" label="项目" min-width="130" />
                <el-table-column prop="rawText" label="结果" width="90" />
                <el-table-column prop="refRange" label="参考范围" width="100" />
                <el-table-column prop="unit" label="单位" width="70" />
                <el-table-column prop="abnormal" label="标识" width="80" />
              </el-table>
            </el-tab-pane>
            <el-tab-pane label="上次体检" name="last">
              <el-table :data="historyResults" size="small" border height="150">
                <el-table-column prop="itemName" label="项目" min-width="130" />
                <el-table-column prop="rawText" label="上次结果" />
                <el-table-column prop="unit" label="单位" width="70" />
              </el-table>
            </el-tab-pane>
            <el-tab-pane label="上上次体检" name="last2">
              <el-table :data="historyResults" size="small" border height="150">
                <el-table-column prop="itemName" label="项目" min-width="130" />
                <el-table-column prop="rawText" label="上上次结果" />
                <el-table-column prop="unit" label="单位" width="70" />
              </el-table>
            </el-tab-pane>
          </el-tabs>
          <div class="conclusion-area">
            <div class="area-label">体检结论 <el-checkbox v-model="tip.autoUpdate">自动更新诊断</el-checkbox></div>
            <el-input v-model="conclusion" type="textarea" :rows="3" placeholder="输入总检综合结论，如：所检项目合格" />
          </div>
          <div class="diag-search">
            <div class="area-label">诊断检索</div>
            <el-input v-model="diagKeyword" size="small" clearable placeholder="按诊断编码 / 诊断结果检索" @input="searchDiag" />
            <el-radio-group v-model="diagFont" size="small" class="font-ctl">
              <el-radio-button value="large">大</el-radio-button>
              <el-radio-button value="default">中</el-radio-button>
              <el-radio-button value="small">小</el-radio-button>
            </el-radio-group>
            <el-table :data="diagCandidates" size="small" height="130" border :row-class-name="() => `font-${diagFont}`">
              <el-table-column prop="diagCode" label="编码" width="80" />
              <el-table-column prop="diagName" label="诊断名称" min-width="120" />
              <el-table-column prop="suggestion" label="临床意义/建议" min-width="160" show-overflow-tooltip />
              <el-table-column label="星级" width="80"><template #default="{row}">{{ row.star }}星</template></el-table-column>
              <el-table-column label="操作" width="80" fixed="right">
                <template #default="{row}"><el-button link type="primary" size="small" @click="addDiag(row)">添加诊断</el-button></template>
              </el-table-column>
            </el-table>
          </div>
        </div>

        <!-- 4.4 左栏 阳性发现 -->
        <div class="mid-positive">
          <div class="col-head">
            <span class="col-title">阳性发现</span>
            <span class="stat">启用 <b>{{ enabledCount }}</b> 条 · 停用 {{ positives.length - enabledCount }} 条</span>
          </div>
          <div class="pos-tools">
            <el-checkbox v-model="reportShowAll" size="small">报告显示</el-checkbox>
            <el-button link type="primary" size="small" @click="toggleAllPositive">{{ allEnabled ? '全部停用' : '全部启用' }}</el-button>
          </div>
          <div class="pos-list">
            <div v-for="g in groupedPositives" :key="g.name" class="pos-group">
              <div class="pos-group-title">
                【{{ g.name }}】
                <el-button link size="small" :type="g.topFlag ? 'warning' : 'primary'" @click="toggleGroupTop(g)">{{ g.topFlag ? '取消置顶' : '置顶' }}</el-button>
                <el-button link size="small" :type="g.noduleFlag ? 'danger' : 'primary'" @click="toggleGroupNodule(g)">{{ g.noduleFlag ? '取消上报' : '结节上报' }}</el-button>
              </div>
              <div v-for="p in g.rows" :key="p.id" class="pos-row">
                <div class="pos-row-main">
                  <el-switch :model-value="p.enabled" size="small" @change="v => { p.enabled = v; updatePositive(p) }" />
                  <span class="pos-item">{{ p.itemName }}</span>
                  <b class="pos-value">{{ p.rawText }}</b>
                  <span class="pos-arrow" :class="p.arrow">{{ p.arrow }}</span>
                  <span class="pos-ref">{{ p.refRange }} {{ p.unit }}</span>
                </div>
                <div class="pos-ai"><el-tag size="small" type="success" effect="plain">AI补充</el-tag> {{ p.aiNote }}</div>
              </div>
            </div>
            <el-empty v-if="!groupedPositives.length" description="暂无阳性发现" :image-size="40" />
          </div>
        </div>

        <!-- 4.5 右栏 已选诊断 -->
        <div class="mid-diag">
          <div class="col-head">
            <span class="col-title">已选诊断</span>
            <span class="stat">共 {{ selectedDiags.length }} 条</span>
          </div>
          <div class="diag-tools">
            <el-checkbox v-model="allChecked" size="small" @change="toggleCheckAll">全选</el-checkbox>
            <el-button link size="small" @click="batchDiag('合并')">合并</el-button>
            <el-button link size="small" @click="batchDiag('置顶')">置顶</el-button>
            <el-button link size="small" @click="batchDiag('置底')">置底</el-button>
            <el-button link size="small" @click="batchDiag('上移')">上移</el-button>
            <el-button link size="small" @click="batchDiag('下移')">下移</el-button>
            <el-button link size="small" @click="batchDiag('隐藏')">隐藏</el-button>
            <el-button link size="small" @click="batchDiag('上报')">上报</el-button>
            <el-button link size="small" type="danger" @click="batchDiag('删除')">删除</el-button>
            <el-button link size="small" @click="batchDiag('批量发短信')">短信</el-button>
            <el-button link size="small" @click="batchDiag('按星级排序')">星级排序</el-button>
            <el-button link size="small" @click="batchDiag('我的随访')">随访</el-button>
            <el-button link size="small" @click="batchDiag('同步')">同步</el-button>
            <el-button link size="small" type="danger" @click="clearDiags">清空</el-button>
          </div>
          <div class="diag-list">
            <div v-for="(d, i) in selectedDiags" :key="d.diagCode" class="diag-row" :class="{ hidden: !d.reportFlag }">
              <el-checkbox v-model="d.checked" size="small" />
              <span class="diag-idx">{{ i + 1 }}</span>
              <el-icon class="diag-ico"><Shop /></el-icon>
              <div class="diag-body">
                <div class="diag-name">{{ d.diagName }} <el-tag v-if="d.source === 'AI补充'" size="small" type="success" effect="plain">AI</el-tag></div>
                <div class="diag-sug">{{ d.suggestion }}</div>
                <div class="diag-meta">
                  <el-rate v-model="d.star" :max="5" size="small" @change="saveDiags" />
                  <el-checkbox v-model="d.reportUp" size="small" @change="saveDiags">上报</el-checkbox>
                  <el-checkbox v-model="d.syncFlag" size="small" @change="saveDiags">同步</el-checkbox>
                </div>
              </div>
            </div>
            <el-empty v-if="!selectedDiags.length" description="暂无诊断，请从检索区添加" :image-size="40" />
          </div>
        </div>
      </div>

      <!-- 4.6 底部状态与提交 -->
      <div class="wb-foot">
        <div class="foot-info">
          <div v-if="tip.revokeReason" class="revoke">撤销总检原因：{{ tip.revokeReason }}</div>
          <div v-if="tip.auditReason" class="revoke">撤销审核原因：{{ tip.auditReason }}</div>
          <div class="sys-tip"><el-icon><InfoFilled /></el-icon> 保存或提交时会将 AI 生成的诊断加入诊断库</div>
        </div>
        <div class="foot-btns">
          <el-button @click="close">退出</el-button>
          <el-button @click="revoke(false)">撤销总检总审</el-button>
          <el-button @click="revoke(true)">重新总检</el-button>
          <el-button @click="doSubmit('save')">总检保存</el-button>
          <el-button type="primary" @click="doSubmit('submit')">总检提交</el-button>
          <el-button type="success" @click="doSubmit('audit')">总检提交并审核</el-button>
        </div>
      </div>
    </div>

    <!-- 复检管理：合并原「查看复检项目」与「复检项目选择」两窗，原型页内嵌 -->
    <el-dialog
      v-model="reexamOpen"
      title="复检管理"
      width="1240px"
      top="2vh"
      destroy-on-close
      class="reexam-dlg"
    >
      <iframe v-if="reexamSrc" :src="reexamSrc" class="reexam-frame" frameborder="0"></iframe>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { MagicStick, Shop, InfoFilled } from '@element-plus/icons-vue'
import { v2Api, v2Try, logAction, currentUser } from '@/utils/v2'

/**
 * 总检诊台工作台（覆盖层），依据《总检界面提示词.md》第四节。
 * 提示词 /api/medicare/* 接口以本系统 /admin/v2/general/* 同等语义实现并带兜底。
 */
const props = defineProps({ visitNo: { type: String, required: true } })
const emit = defineEmits(['close', 'submitted'])
const PAGE = 'general-check'
const ctx = () => ({ visitNo: props.visitNo, userId: currentUser().username || 'admin', userName: currentUser().realName || '总检医生', campusName: person.value.campusName || '总院区' })

const person = ref({})
const tip = ref({})
const conclusion = ref('')
const results = ref([])
const historyResults = ref([])
const positives = ref([])
const diagCandidates = ref([])
const diagKeyword = ref('')
const diagFont = ref('default')
const selectedDiags = ref([])
const resultTab = ref('summary')
const reportShowAll = ref(true)
const allChecked = ref(false)
const reexamOpen = ref(false)
const reexamSrc = ref('')

const enabledCount = computed(() => positives.value.filter(p => p.enabled).length)
const allEnabled = computed(() => positives.value.length > 0 && enabledCount.value === positives.value.length)
const groupedPositives = computed(() => {
  const map = new Map()
  positives.value.filter(p => p.enabled).forEach(p => {
    if (!map.has(p.groupName)) map.set(p.groupName, { name: p.groupName, rows: [], topFlag: 0, noduleFlag: 0 })
    const g = map.get(p.groupName)
    g.rows.push(p)
    g.topFlag = g.topFlag || (p.topFlag ? 1 : 0)
    g.noduleFlag = g.noduleFlag || (p.noduleFlag ? 1 : 0)
  })
  return [...map.values()].sort((a, b) => b.topFlag - a.topFlag)
})

async function loadAll() {
  const [p, t, r, ps, ds, sel] = await Promise.all([
    v2Try(v2Api.generalPerson(props.visitNo), {}),
    v2Try(v2Api.generalTip(props.visitNo), {}),
    v2Try(v2Api.generalResults(props.visitNo), []),
    v2Try(v2Api.generalPositive(props.visitNo), []),
    v2Try(v2Api.generalDiagSearch(''), []),
    v2Try(v2Api.generalDiagList(props.visitNo), [])
  ])
  person.value = p || {}
  tip.value = t || {}
  conclusion.value = t?.conclusion || ''
  results.value = r || []
  historyResults.value = (r || []).map(x => ({ ...x, rawText: x.rawText + '（历史）' }))
  // 规范化 enabled 为布尔（el-switch 需要布尔值；后端数字 1 直接绑定会被组件改写为 false）
  const norm = (arr) => (arr || []).map(x => ({ ...x, enabled: x.enabled === true || Number(x.enabled) === 1 }))
  positives.value = norm(ps || [])
  diagCandidates.value = ds || []
  selectedDiags.value = (sel || []).map(x => ({ ...x, checked: false }))
}

async function searchDiag() {
  diagCandidates.value = await v2Try(v2Api.generalDiagSearch(diagKeyword.value), [])
}

function quick(action) {
  logAction(PAGE, 'quick', `${action}：${props.visitNo}`)
  v2Api.generalAction({ ...ctx(), action }).catch(() => {})
  if (action === '复检管理') {
    reexamSrc.value = `/prototypes/reexam-1.html?no=${encodeURIComponent(props.visitNo)}&t=${Date.now()}`
    reexamOpen.value = true
    return
  }
  ElMessage.info(`已触发：${action}（操作已留痕）`)
}

async function toggleAllPositive() {
  const target = !allEnabled.value
  positives.value.forEach(p => { p.enabled = target })
  await v2Try(v2Api.generalPositiveUpdate({ ...ctx(), id: 'all', enabled: target ? 1 : 0 }), {})
  ElMessage.success(target ? '已全部启用' : '已全部停用')
}
async function updatePositive(p) {
  await v2Try(v2Api.generalPositiveUpdate({ ...ctx(), id: p.id, enabled: p.enabled ? 1 : 0, topFlag: p.topFlag, noduleFlag: p.noduleFlag, reportShow: p.reportShow }), {})
  logAction(PAGE, 'positive.toggle', `${p.itemName} ${p.enabled ? '启用' : '停用'}`)
}
async function toggleGroupTop(g) {
  g.topFlag = g.topFlag ? 0 : 1
  for (const p of g.rows) {
    p.topFlag = g.topFlag
    await v2Try(v2Api.generalPositiveUpdate({ ...ctx(), id: p.id, topFlag: g.topFlag, enabled: p.enabled ? 1 : 0 }), {})
  }
  ElMessage.success(g.topFlag ? `【${g.name}】已置顶` : `【${g.name}】已取消置顶`)
}
async function toggleGroupNodule(g) {
  g.noduleFlag = g.noduleFlag ? 0 : 1
  for (const p of g.rows) {
    p.noduleFlag = g.noduleFlag
    await v2Try(v2Api.generalPositiveUpdate({ ...ctx(), id: p.id, noduleFlag: g.noduleFlag, enabled: p.enabled ? 1 : 0 }), {})
  }
  ElMessage.success(g.noduleFlag ? `【${g.name}】已标记结节上报` : `【${g.name}】已取消结节上报`)
}

async function addDiag(d) {
  const res = await v2Try(v2Api.generalDiagAdd({ ...ctx(), diagnoses: [d] }), null)
  if (res) {
    selectedDiags.value = (res || []).map(x => ({ ...x, checked: false }))
    ElMessage.success(`已添加诊断：${d.diagName}`)
  } else {
    ElMessage.warning(`「${d.diagName}」可能重复或与已选诊断互斥`)
  }
}
function toggleCheckAll() { selectedDiags.value.forEach(d => { d.checked = allChecked.value }) }

async function batchDiag(op) {
  const checked = selectedDiags.value.filter(d => d.checked)
  if (!checked.length) return ElMessage.warning('请先勾选诊断')
  if (op === '删除') {
    try {
      await ElMessageBox.confirm(`确认删除选中 ${checked.length} 条诊断？`, '提示', { type: 'warning' })
    } catch (e) { return }
    const res = await v2Try(v2Api.generalDiagRemove({ ...ctx(), diagCodes: checked.map(d => d.diagCode) }), null)
    selectedDiags.value = (res || []).map(x => ({ ...x, checked: false }))
    ElMessage.success('已删除选中诊断')
    return
  }
  if (op === '上移' || op === '下移') {
    const delta = op === '上移' ? -1 : 1
    const arr = [...selectedDiags.value]
    checked.forEach(d => {
      const i = arr.findIndex(x => x.diagCode === d.diagCode)
      const j = i + delta
      if (i >= 0 && j >= 0 && j < arr.length) { arr[i] = arr[j]; arr[j] = d }
    })
    selectedDiags.value = arr
    return saveDiags()
  }
  if (op === '按星级排序') {
    selectedDiags.value = [...selectedDiags.value].sort((a, b) => b.star - a.star)
    return saveDiags()
  }
  checked.forEach(d => {
    if (op === '置顶') d.topFlag = 1
    if (op === '置底') d.bottomFlag = 1
    if (op === '隐藏') d.reportFlag = 0
    if (op === '上报') d.reportUp = true
    if (op === '同步') d.syncFlag = true
    if (op === '合并') d.suggestion = (d.suggestion || '') + '【已合并】'
  })
  if (op === '批量发短信' || op === '我的随访') {
    v2Api.generalAction({ ...ctx(), action: op, count: checked.length }).catch(() => {})
    return ElMessage.success(`${op}操作已提交（${checked.length} 条）`)
  }
  await saveDiags()
  ElMessage.success(`${op}操作已完成`)
}
async function clearDiags() {
  try { await ElMessageBox.confirm('确认清空全部已选诊断？', '提示', { type: 'warning' }) } catch (e) { return }
  const res = await v2Try(v2Api.generalDiagRemove({ ...ctx(), clear: true }), [])
  selectedDiags.value = []
  ElMessage.success('已清空诊断')
}
async function saveDiags() {
  const rows = selectedDiags.value.map((d, i) => ({ ...d, sortNo: i + 1 }))
  selectedDiags.value = await v2Try(v2Api.generalDiagUpdate({ ...ctx(), rows }), rows)
}

async function doSubmit(mode) {
  if (mode !== 'save' && !conclusion.value.trim()) return ElMessage.warning('请填写总检结论')
  const res = await v2Try(v2Api.generalSubmit({
    ...ctx(), mode, conclusion: conclusion.value,
    autoUpdate: tip.value.autoUpdate, aiAdded: true,
    diagnoses: selectedDiags.value.map((d, i) => ({ ...d, sortNo: i + 1 }))
  }), null)
  if (res) {
    ElMessage.success(res.message || '提交成功')
    emit('submitted', res)
    close()
  } else {
    ElMessage.error('提交失败，请稍后重试')
  }
}
async function revoke(recheck) {
  try {
    const reason = await ElMessageBox.prompt(recheck ? '请输入重新总检原因' : '请输入撤销总检总审原因', '提示', {
      inputValue: recheck ? '重新总检' : '结论需复核', inputPattern: /\S+/, inputErrorMessage: '原因不能为空'
    })
    const res = await v2Try(v2Api.generalRevoke({ ...ctx(), recheck, reason: reason.value }), null)
    if (res) {
      ElMessage.success(recheck ? '已重新总检' : '已撤销总检总审')
      emit('submitted', res)
      close()
    }
  } catch (e) { /* 取消 */ }
}
function close() {
  v2Api.generalUnlock(ctx()).catch(() => {})
  emit('close')
}

onMounted(async () => {
  await loadAll()
  await v2Try(v2Api.generalLock(ctx()), null)
  logAction(PAGE, 'page.open', '打开总检诊台：' + props.visitNo)
  if (person.value.visitNo) person.value.lockOwner = ctx().userName
})
</script>

<style scoped lang="scss">
.wb-mask { position: fixed; inset: 0; background: rgba(15,23,42,.55); z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 16px; }
.workbench { width: 100%; height: 100%; max-width: 1920px; background: #f4f7fb; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 12px 40px rgba(0,0,0,.3); }
.wb-top { background: #fff; padding: 12px 16px; display: flex; justify-content: space-between; gap: 16px; border-bottom: 1px solid #e5e9f0; }
.wb-title { font-weight: 700; font-size: 16px; color: #1e293b; margin-bottom: 8px; display: flex; align-items: center; gap: 8px; }
.person-grid { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 12px; color: #64748b; }
.person-grid b { color: #1e293b; font-weight: 600; }
.ai-tip { color: #16a34a; font-size: 12px; margin-top: 6px; display: flex; align-items: center; gap: 4px; }
.wb-top-right { display: flex; flex-wrap: wrap; gap: 6px; align-content: flex-start; justify-content: flex-end; max-width: 520px; }
.wb-mid { flex: 1; display: grid; grid-template-columns: minmax(420px, 1.35fr) minmax(320px, 1fr) minmax(340px, 1.05fr); gap: 10px; padding: 10px 12px; min-height: 0; }
.mid-left, .mid-positive, .mid-diag { background: #fff; border-radius: 6px; padding: 10px; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.result-tabs { flex: 0 0 auto; }
.conclusion-area { margin-top: 8px; }
.area-label { font-size: 13px; font-weight: 600; color: #334155; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; }
.diag-search { margin-top: 8px; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.diag-search .el-input { margin-bottom: 6px; }
.font-ctl { position: absolute; right: 24px; margin-top: -34px; }
:deep(.font-large) { font-size: 15px; } :deep(.font-small) { font-size: 11px; }
.col-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
.col-title { font-weight: 700; font-size: 14px; color: #1e293b; }
.stat { font-size: 12px; color: #64748b; }
.pos-tools { display: flex; justify-content: space-between; margin-bottom: 6px; }
.pos-list, .diag-list { flex: 1; overflow: auto; min-height: 0; }
.pos-group { border: 1px solid #e2e8f0; border-radius: 4px; margin-bottom: 8px; }
.pos-group-title { background: #f1f5f9; padding: 5px 8px; font-size: 12px; font-weight: 600; color: #334155; display: flex; gap: 8px; align-items: center; }
.pos-row { padding: 6px 8px; border-bottom: 1px dashed #eef2f7; }
.pos-row-main { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 12px; }
.pos-item { color: #334155; }
.pos-value { color: #1668dc; }
.pos-arrow { color: #d9001b; font-weight: 700; }
.pos-ref { color: #94a3b8; }
.pos-ai { font-size: 11px; color: #64748b; margin-top: 4px; display: flex; align-items: center; gap: 4px; }
.diag-tools { display: flex; flex-wrap: wrap; gap: 2px 6px; margin-bottom: 6px; border-bottom: 1px solid #eef2f7; padding-bottom: 6px; }
.diag-tools .el-button { margin-left: 0; padding: 2px 4px; font-size: 12px; }
.diag-row { display: flex; gap: 6px; padding: 6px 4px; border-bottom: 1px dashed #eef2f7; font-size: 12px; }
.diag-row.hidden { opacity: .5; }
.diag-idx { color: #94a3b8; min-width: 16px; }
.diag-ico { color: #1668dc; margin-top: 2px; }
.diag-body { flex: 1; }
.diag-name { font-weight: 600; color: #1e293b; }
.diag-sug { color: #64748b; margin: 2px 0; }
.diag-meta { display: flex; align-items: center; gap: 10px; }
.wb-foot { background: #fff; border-top: 1px solid #e5e9f0; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.foot-info { font-size: 12px; color: #64748b; }
.revoke { color: #d9001b; margin-bottom: 2px; }
.sys-tip { display: flex; align-items: center; gap: 4px; }
.foot-btns { display: flex; gap: 8px; flex-wrap: wrap; }
.abnormal { color: #d9001b; font-weight: 600; }
@media (max-width: 1400px) { .wb-mid { grid-template-columns: 1fr 1fr; grid-template-rows: auto auto; overflow: auto; } .mid-diag { grid-column: span 2; } }
/* 复检管理弹窗：内嵌原型页，弹窗自身按视口定高，iframe 吃满 body 不留白边 */
:deep(.reexam-dlg) { display: flex; flex-direction: column; height: calc(100vh - 96px); }
:deep(.reexam-dlg) .el-dialog__header { padding: 12px 16px; border-bottom: 1px solid #e5e9f0; }
:deep(.reexam-dlg) .el-dialog__body { flex: 1; min-height: 0; padding: 0; overflow: hidden; }
.reexam-frame { display: block; width: 100%; height: 100%; border: 0; background: #f3f5f7; }
</style>
