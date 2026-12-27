<template>
  <div class="diag-cond-panel">
    <div class="cond-bar">
      <div class="cond-head-left">
        <span class="cond-title">判断条件 · {{ row.diagName || row.diag_name || row.diagCode || row.diag_code }}</span>
        <span class="cond-sub">按顺序判断：首条直接判断，后续按 AND / OR 与前一条结果组合</span>
      </div>
      <div class="cond-ops">
        <el-button size="small" type="primary" plain :icon="Plus" @click="addCondition">新增条件</el-button>
        <el-button size="small" type="success" plain :loading="building" @click="autoBuild">自动生成</el-button>
        <el-button size="small" :loading="loading" @click="load">刷新</el-button>
        <el-button size="small" @click="testVisible = true">自动诊断测试</el-button>
      </div>
    </div>
    <el-table :data="conditions" border size="small" max-height="300">
      <el-table-column type="index" label="#" width="42" align="center" />
      <el-table-column label="项目字段" min-width="140">
        <template #default="{ row: r }"><el-input v-model="r.fieldName" size="small" placeholder="如：血红蛋白" /></template>
      </el-table-column>
      <el-table-column label="显示名称" min-width="140">
        <template #default="{ row: r }"><el-input v-model="r.fieldLabel" size="small" placeholder="如：血红蛋白(g/L)" /></template>
      </el-table-column>
      <el-table-column label="运算符" width="110">
        <template #default="{ row: r }">
          <el-select v-model="r.operator" size="small" style="width:100px">
            <el-option v-for="o in operators" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column label="阈值" min-width="120">
        <template #default="{ row: r }">
          <el-input v-model="r.threshold" size="small" :placeholder="r.operator === 'ABNORMAL' ? '可留空（按参考区间）' : '如：110'" />
        </template>
      </el-table-column>
      <el-table-column label="逻辑" width="90">
        <template #default="{ row: r }">
          <el-select v-model="r.logic" size="small" style="width:80px">
            <el-option label="AND" value="AND" /><el-option label="OR" value="OR" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column label="启用" width="70" align="center">
        <template #default="{ row: r }"><el-checkbox v-model="r.enabled" :true-label="1" :false-label="0" /></template>
      </el-table-column>
      <el-table-column label="操作" width="70" align="center">
        <template #default="{ $index }"><el-button link type="danger" size="small" @click="conditions.splice($index, 1)">删除</el-button></template>
      </el-table-column>
      <template #empty><div class="empty-tip">暂无判断条件，点击「新增条件」开始配置</div></template>
    </el-table>
    <div class="cond-foot">
      <span class="cond-tip">示例：字段=血红蛋白，运算符&lt;，阈值=110 → 命中「贫血」诊断</span>
      <div class="foot-right">
        <el-button size="small" @click="addCondition">新增条件</el-button>
        <el-button size="small" type="primary" :loading="saving" @click="save">保存条件</el-button>
      </div>
    </div>

    <el-drawer v-model="testVisible" title="自动诊断测试" size="min(680px, 94vw)" append-to-body>
      <div class="test-tip">输入体检项目结果值，系统按已保存的判断条件自动跳出匹配的诊断。</div>
      <el-table :data="testItems" border size="small">
        <el-table-column label="项目字段" min-width="180">
          <template #default="{ row: r }"><el-input v-model="r.fieldName" size="small" placeholder="如：血红蛋白" /></template>
        </el-table-column>
        <el-table-column label="结果值" min-width="160">
          <template #default="{ row: r }"><el-input v-model="r.value" size="small" placeholder="如：98" /></template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }"><el-button link type="danger" size="small" @click="testItems.splice($index, 1)">删除</el-button></template>
        </el-table-column>
      </el-table>
      <div class="mt8"><el-button size="small" @click="testItems.push({ fieldName: '', value: '' })">新增结果</el-button>
        <el-button size="small" type="primary" :loading="matching" @click="runMatch">开始匹配</el-button></div>
      <el-alert v-if="matched.length" class="mt8" type="success" :closable="false"
        :title="`自动跳出诊断 ${matched.length} 项：${matched.map(x => x.diagName || x.diagCode).join('、')}`" />
      <el-alert v-else-if="tested" class="mt8" type="info" :closable="false" title="未匹配到诊断，请检查条件阈值与输入值" />
    </el-drawer>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { mdApi } from '@/utils/md'

const props = defineProps({ row: { type: Object, required: true } })
const operators = [
  { label: '=', value: '=' }, { label: '≠', value: '!=' }, { label: '>', value: '>' },
  { label: '≥', value: '>=' }, { label: '<', value: '<' }, { label: '≤', value: '<=' },
  { label: '包含', value: 'contains' }, { label: '异常', value: 'ABNORMAL' },
  { label: '正则', value: 'regex' }, { label: '不包含', value: 'notcontains' }
]
const loading = ref(false)
const saving = ref(false)
const building = ref(false)
const matching = ref(false)
const tested = ref(false)
const testVisible = ref(false)
const conditions = ref([])
const testItems = ref([{ fieldName: '血红蛋白', value: '' }])
const matched = ref([])
const diagCode = () => props.row?.diagCode || props.row?.diag_code || ''

async function load() {
  const code = diagCode()
  if (!code) { conditions.value = []; return }
  loading.value = true
  try { conditions.value = await mdApi.diagnosisConditions(code) || [] }
  catch (e) { conditions.value = [] }
  finally { loading.value = false }
}
function addCondition() {
  conditions.value.push({ fieldName: '', fieldLabel: '', operator: '=', threshold: '', logic: 'AND', enabled: 1, sortNo: conditions.value.length + 1 })
}
async function save() {
  if (!diagCode()) { ElMessage.warning('诊断编码为空，无法保存条件'); return }
  saving.value = true
  try {
    const r = await mdApi.diagnosisConditionsSave({ diagCode: diagCode(), conditions: conditions.value })
    ElMessage.success(`已保存 ${r?.saved ?? conditions.value.length} 条判断条件`)
    await load()
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { saving.value = false }
}
async function autoBuild() {
  try {
    await ElMessageBox.confirm(
      '将按诊断库自动生成判断条件：诊断名如「项目+增高/降低」→ 生成阈值条件；影像/文本诊断 → 按原系统阳性配置关键字生成「包含」条件。已有人工条件的诊断会被跳过，重复执行只重建自动条件。',
      '自动生成判断条件', { type: 'info', confirmButtonText: '开始生成', cancelButtonText: '取消' }
    )
  } catch (e) { return }
  building.value = true
  try {
    const r = await mdApi.diagnosisConditionsAutoBuild({ dryRun: false, overwrite: true })
    ElMessage.success(`已生成 ${r?.plannedConditions ?? 0} 条条件，覆盖诊断 ${r?.plannedDiags ?? 0} 个；写入 ${r?.inserted ?? 0} 条`)
    await load()
  } catch (e) { ElMessage.error(e?.message || '自动生成失败') }
  finally { building.value = false }
}
async function runMatch() {
  matching.value = true
  tested.value = true
  try { matched.value = await mdApi.diagnosisMatch({ items: testItems.value }) || [] }
  catch (e) { matched.value = []; ElMessage.error(e?.message || '匹配失败') }
  finally { matching.value = false }
}
onMounted(load)
</script>
<style scoped lang="scss">
.diag-cond-panel { width: 100%; padding: 4px 2px 2px; }
.cond-bar { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.cond-head-left { display: flex; flex-direction: column; gap: 4px; }
.cond-title { font-weight: 600; font-size: 13px; color: #1f2937; padding-left: 9px; border-left: 3px solid #1668dc; line-height: 1.2; }
.cond-sub { font-size: 11px; color: #9ca3af; padding-left: 12px; }
.cond-ops { display: flex; gap: 8px; flex-wrap: wrap; }
.cond-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-top: 10px; }
.cond-foot .foot-right { display: flex; gap: 8px; }
.cond-tip, .test-tip { color: #9ca3af; font-size: 11px; }
.mt8 { margin-top: 8px; }
.empty-tip { color: #9ca3af; font-size: 12px; padding: 10px 0; text-align: center; }
</style>
