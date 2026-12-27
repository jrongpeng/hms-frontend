<template>
  <div class="md-sub-panel">
    <div class="panel-head">
      <span class="panel-title">组合项目明细 · {{ row.comboName }}</span>
      <div class="tab-switch">
        <button type="button" :class="{ on: activeTab === 'exam' }" @click="switchTab('exam')">
          体检项目明细（{{ examRows.length }}）
        </button>
        <button type="button" :class="{ on: activeTab === 'charge' }" @click="switchTab('charge')">
          收费项目明细（{{ chargeRows.length }}）
        </button>
      </div>
      <el-button link type="primary" size="small" :loading="loading" @click="load">刷新</el-button>
      <el-button link type="warning" size="small" @click="openEdit">修改{{ activeTab === 'exam' ? '体检项目' : '收费项目' }}明细</el-button>
    </div>

    <!-- 子表格 1：体检项目明细 -->
    <div v-show="activeTab === 'exam'">
      <el-table :data="examRows" v-loading="loading" border size="small" max-height="300" row-key="itemCode">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="itemCode" label="项目编码" width="112" />
        <el-table-column prop="itemName" label="项目名称" min-width="160" show-overflow-tooltip />
        <el-table-column prop="deptName" label="所属科室" width="100" show-overflow-tooltip />
        <el-table-column prop="unit" label="单位" width="68" />
        <el-table-column label="单价" width="100" align="right">
          <template #default="{ row }">{{ money(row.unitPrice) }}</template>
        </el-table-column>
        <el-table-column prop="qty" label="数量" width="62" align="center" />
        <el-table-column label="小计" width="100" align="right">
          <template #default="{ row }">{{ money(Number(row.unitPrice || 0) * Number(row.qty || 1)) }}</template>
        </el-table-column>
        <el-table-column label="默认勾选" width="82" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="Number(row.defaultFlag) === 1 ? 'success' : 'info'" effect="plain">
              {{ Number(row.defaultFlag) === 1 ? '是' : '否' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="sortNo" label="排序" width="62" align="center" />
        <template #empty><div class="empty-tip">该组合项目暂无体检项目明细</div></template>
      </el-table>
    </div>

    <!-- 子表格 2：收费项目明细 -->
    <div v-show="activeTab === 'charge'">
      <el-table :data="chargeRows" v-loading="loading" border size="small" max-height="300" row-key="chargeCode">
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="chargeCode" label="收费编码" width="128" />
        <el-table-column prop="chargeName" label="收费项目名称" min-width="160" show-overflow-tooltip />
        <el-table-column label="收费类型" width="96">
          <template #default="{ row }">{{ row.chargeTypeName || '-' }}</template>
        </el-table-column>
        <el-table-column label="单位" width="68">
          <template #default="{ row }">{{ row.unit || '-' }}</template>
        </el-table-column>
        <el-table-column label="单价" width="100" align="right">
          <template #default="{ row }">{{ money(row.unitPrice) }}</template>
        </el-table-column>
        <el-table-column prop="qty" label="数量" width="62" align="center" />
        <el-table-column label="小计" width="100" align="right">
          <template #default="{ row }">{{ money(row.subtotal ?? Number(row.unitPrice || 0) * Number(row.qty || 1)) }}</template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="130" show-overflow-tooltip />
        <template #empty><div class="empty-tip">该组合项目暂无收费项目明细</div></template>
      </el-table>
      <div class="charge-sum">
        收费项目合计：<b>{{ money(chargeTotal) }}</b>
        <span class="src">（{{ chargeSource === 'manual' ? '收费项目关联表' : '按体检项目价格自动生成' }}）</span>
      </div>
    </div>

    <!-- ===== 修改明细弹窗：根据当前活动 tab 编辑对应明细 ===== -->
    <el-dialog v-model="editVisible" :title="`修改${editTab === 'exam' ? '体检项目' : '收费项目'}明细 · ${row.comboName}`"
      width="1000px" top="6vh" append-to-body :close-on-click-modal="false" class="combo-edit-dlg">
      <el-alert type="info" :closable="false" show-icon class="mb8"
        :title="editTab === 'exam' ? '可增删体检项目、修改单价/数量/默认勾选/排序，保存后同步回写组合项目原价。'
                                  : '可增删收费项目、修改单价/数量/排序，保存后覆盖该组合项目的收费明细。'" />
      <div class="edit-toolbar">
        <el-button type="primary" size="small" :icon="Plus" @click="openPicker">添加{{ editTab === 'exam' ? '体检项目' : '收费项目' }}</el-button>
        <el-button size="small" :icon="Delete" :disabled="!editSelected.length" @click="removeChecked">批量删除</el-button>
        <span class="edit-count">共 {{ editRows.length }} 行</span>
      </div>

      <!-- 体检项目明细编辑表 -->
      <el-table v-if="editTab === 'exam'" :data="editRows" border stripe size="small" height="420" row-key="_rid"
        @selection-change="v => editSelected = v">
        <el-table-column type="selection" width="42" />
        <el-table-column label="序号" width="54"><template #default="s">{{ s.$index + 1 }}</template></el-table-column>
        <el-table-column prop="itemCode" label="项目编码" width="112" />
        <el-table-column prop="itemName" label="项目名称" min-width="140" show-overflow-tooltip />
        <el-table-column prop="deptName" label="所属科室" width="96" show-overflow-tooltip />
        <el-table-column label="单价" width="124" align="right">
          <template #default="s"><el-input-number v-model="s.row.unitPrice" :min="0" :precision="2" size="small" style="width:104px" /></template>
        </el-table-column>
        <el-table-column label="数量" width="86">
          <template #default="s"><el-input-number v-model="s.row.qty" :min="1" :max="99" :precision="0" size="small" style="width:70px" /></template>
        </el-table-column>
        <el-table-column label="小计" width="96" align="right">
          <template #default="s"><span class="money-cell">{{ money(Number(s.row.unitPrice || 0) * Number(s.row.qty || 1)) }}</span></template>
        </el-table-column>
        <el-table-column label="默认勾选" width="84" align="center">
          <template #default="s"><el-switch :model-value="Number(s.row.defaultFlag) === 1"
            @update:model-value="v => s.row.defaultFlag = v ? 1 : 0" /></template>
        </el-table-column>
        <el-table-column label="排序" width="76">
          <template #default="s"><el-input-number v-model="s.row.sortNo" :min="0" :max="9999" :precision="0" size="small" controls-position="right" style="width:62px" /></template>
        </el-table-column>
        <el-table-column label="操作" width="64" fixed="right">
          <template #default="s"><el-button link type="danger" size="small" @click="removeRow(s.row)">删除</el-button></template>
        </el-table-column>
        <template #empty><div class="empty-tip">暂无明细，请点击“添加体检项目”</div></template>
      </el-table>

      <!-- 收费项目明细编辑表 -->
      <el-table v-else :data="editRows" border stripe size="small" height="420" row-key="_rid"
        @selection-change="v => editSelected = v">
        <el-table-column type="selection" width="42" />
        <el-table-column label="序号" width="54"><template #default="s">{{ s.$index + 1 }}</template></el-table-column>
        <el-table-column prop="chargeCode" label="收费编码" width="120" />
        <el-table-column prop="chargeName" label="收费项目名称" min-width="150" show-overflow-tooltip />
        <el-table-column label="收费类型" width="92"><template #default="s">{{ s.row.chargeTypeName || '-' }}</template></el-table-column>
        <el-table-column label="单位" width="64"><template #default="s">{{ s.row.unit || '-' }}</template></el-table-column>
        <el-table-column label="单价" width="124" align="right">
          <template #default="s"><el-input-number v-model="s.row.unitPrice" :min="0" :precision="2" size="small" style="width:104px" /></template>
        </el-table-column>
        <el-table-column label="数量" width="86">
          <template #default="s"><el-input-number v-model="s.row.qty" :min="1" :max="99" :precision="0" size="small" style="width:70px" /></template>
        </el-table-column>
        <el-table-column label="小计" width="96" align="right">
          <template #default="s"><span class="money-cell">{{ money(Number(s.row.unitPrice || 0) * Number(s.row.qty || 1)) }}</span></template>
        </el-table-column>
        <el-table-column label="排序" width="76">
          <template #default="s"><el-input-number v-model="s.row.sortNo" :min="0" :max="9999" :precision="0" size="small" controls-position="right" style="width:62px" /></template>
        </el-table-column>
        <el-table-column label="操作" width="64" fixed="right">
          <template #default="s"><el-button link type="danger" size="small" @click="removeRow(s.row)">删除</el-button></template>
        </el-table-column>
        <template #empty><div class="empty-tip">暂无明细，请点击“添加收费项目”</div></template>
      </el-table>

      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>

    <!-- ===== 候选选择弹窗 ===== -->
    <el-dialog v-model="pickerVisible" :title="`选择${editTab === 'exam' ? '体检项目' : '收费项目'}`" width="820px"
      top="10vh" append-to-body :close-on-click-modal="false">
      <el-input v-model="pickKeyword" size="small" clearable placeholder="名称 / 编码模糊搜索" class="mb8"
        @keyup.enter="loadPick" />
      <el-table :data="pickRows" border stripe size="small" height="380" v-loading="pickLoading"
        @selection-change="v => pickChecked = v">
        <el-table-column type="selection" width="44" />
        <el-table-column :prop="editTab === 'exam' ? 'itemCode' : 'chargeCode'" label="编码" width="120" />
        <el-table-column :prop="editTab === 'exam' ? 'itemName' : 'chargeName'" :label="editTab === 'exam' ? '项目名称' : '收费项目名称'" min-width="160" />
        <el-table-column prop="deptName" label="所属科室" width="110">
          <template #default="s">{{ s.row.deptName || '-' }}</template>
        </el-table-column>
        <el-table-column label="单价" width="100" align="right">
          <template #default="s">{{ money(s.row.price) }}</template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="pickerVisible = false">取消</el-button>
        <el-button type="primary" :disabled="!pickChecked.length" @click="confirmPick">加入明细（{{ pickChecked.length }}）</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Delete } from '@element-plus/icons-vue'
import { mdApi, money } from '@/utils/md'
import { sortCombos } from '@/utils/sortText'
const props = defineProps({
  row: { type: Object, required: true },
  tab: { type: String, default: 'exam' }
})
const emit = defineEmits(['update:tab', 'saved'])

const activeTab = ref(props.tab === 'charge' ? 'charge' : 'exam')
watch(() => props.tab, (v) => { if (v === 'exam' || v === 'charge') activeTab.value = v })
function switchTab(t) {
  activeTab.value = t
  emit('update:tab', t)
}

const loading = ref(false)
const examRows = ref([])
const chargeRows = ref([])
const chargeTotal = ref(0)
const chargeSource = ref('')

async function load() {
  const code = props.row?.comboCode
  if (!code) { examRows.value = []; chargeRows.value = []; return }
  loading.value = true
  try {
    const [detail, charge] = await Promise.all([
      mdApi.detail('combo', code).catch(() => null),
      mdApi.comboChargeItems(code).catch(() => null)
    ])
    examRows.value = sortCombos(Array.isArray(detail?.details) ? detail.details : [])
    chargeRows.value = sortCombos(Array.isArray(charge?.items) ? charge.items : [])
    chargeTotal.value = Number(charge?.total || 0)
    chargeSource.value = charge?.source || ''
  } finally { loading.value = false }
}
onMounted(load)
watch(() => props.row?.comboCode, load)

// ============ 修改明细弹窗 ============
let rid = 0
const nextRid = () => `r${Date.now()}_${++rid}`
const editVisible = ref(false)
const editTab = ref('exam')
const editRows = ref([])
const editSelected = ref([])
const saving = ref(false)

function openEdit() {
  editTab.value = activeTab.value
  editSelected.value = []
  const src = editTab.value === 'exam' ? examRows.value : chargeRows.value
  editRows.value = src.map((r) => ({ ...r, _rid: nextRid() }))
  editVisible.value = true
}

function removeRow(r) {
  const i = editRows.value.findIndex((x) => x._rid === r._rid)
  if (i >= 0) editRows.value.splice(i, 1)
}
function removeChecked() {
  const ids = new Set(editSelected.value.map((x) => x._rid))
  editRows.value = editRows.value.filter((x) => !ids.has(x._rid))
  editSelected.value = []
}

async function saveEdit() {
  const code = props.row?.comboCode
  if (!code) return ElMessage.error('缺少组合项目编码')
  saving.value = true
  try {
    if (editTab.value === 'exam') {
      const details = editRows.value.map((r, i) => ({
        itemCode: r.itemCode, qty: Number(r.qty || 1), unitPrice: Number(r.unitPrice || 0),
        defaultFlag: Number(r.defaultFlag) === 1 ? 1 : 0, sortNo: Number(r.sortNo ?? (i + 1) * 10)
      }))
      await mdApi.comboExamItemsSave({ comboCode: code, details })
    } else {
      const details = editRows.value.map((r, i) => ({
        chargeCode: r.chargeCode, qty: Number(r.qty || 1), unitPrice: Number(r.unitPrice || 0),
        sortNo: Number(r.sortNo ?? (i + 1) * 10),
        chargeName: r.chargeName || '', chargeTypeName: r.chargeTypeName || '', unit: r.unit || ''
      }))
      await mdApi.comboChargeItemsSave({ comboCode: code, details })
    }
    ElMessage.success('明细已保存')
    editVisible.value = false
    await load()
    emit('saved')
  } catch (e) {
    ElMessage.error(e?.message || '保存明细失败')
  } finally { saving.value = false }
}

// ============ 候选选择 ============
const pickerVisible = ref(false)
const pickKeyword = ref('')
const pickRows = ref([])
const pickChecked = ref([])
const pickLoading = ref(false)

async function loadPick() {
  pickLoading.value = true
  try {
    const existing = editRows.value.map((r) => (editTab.value === 'exam' ? r.itemCode : r.chargeCode)).filter(Boolean)
    const rows = editTab.value === 'exam'
      ? await mdApi.itemCandidates({ keyword: pickKeyword.value, exclude: existing.join(',') })
      : await mdApi.chargeCandidates({ keyword: pickKeyword.value, exclude: existing.join(',') })
    pickRows.value = Array.isArray(rows) ? rows : []
  } catch (e) {
    ElMessage.error(e?.message || '候选加载失败')
    pickRows.value = []
  } finally { pickLoading.value = false }
}
function openPicker() {
  pickKeyword.value = ''
  pickChecked.value = []
  loadPick()
  pickerVisible.value = true
}
function confirmPick() {
  for (const r of pickChecked.value) {
    if (editTab.value === 'exam') {
      if (editRows.value.some((x) => x.itemCode === r.itemCode)) continue
      editRows.value.push({
        _rid: nextRid(), itemCode: r.itemCode, itemName: r.itemName, deptName: r.deptName,
        unit: r.unit || '', unitPrice: Number(r.price || 0), qty: 1, defaultFlag: 1,
        sortNo: (editRows.value.length + 1) * 10
      })
    } else {
      if (editRows.value.some((x) => x.chargeCode === r.chargeCode)) continue
      editRows.value.push({
        _rid: nextRid(), chargeCode: r.chargeCode, chargeName: r.chargeName,
        chargeTypeName: chargeTypeName(r.chargeType), unit: r.unit || '',
        unitPrice: Number(r.price || 0), qty: 1, sortNo: (editRows.value.length + 1) * 10
      })
    }
  }
  pickerVisible.value = false
}
function chargeTypeName(t) {
  return ({ '01': '体检费', '02': '材料费', '03': '挂号费', '04': '加项费', '05': '报告邮寄费' })[t] || '其他'
}
</script>

<style scoped lang="scss">
.md-sub-panel { padding: 10px 12px 12px; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 6px; }
.panel-head { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; flex-wrap: wrap; }
.panel-title { font-weight: 600; font-size: 13px; color: #1f2937; }
.tab-switch { display: inline-flex; border: 1px solid #d1d5db; border-radius: 6px; overflow: hidden; background: #fff; }
.tab-switch button { border: 0; background: transparent; padding: 4px 12px; font-size: 12px; color: #4b5563; cursor: pointer; }
.tab-switch button + button { border-left: 1px solid #d1d5db; }
.tab-switch button.on { background: #1668dc; color: #fff; font-weight: 600; }
.charge-sum { margin-top: 8px; font-size: 12px; color: #4b5563; }
.charge-sum b { color: #1668dc; font-family: Consolas, monospace; }
.charge-sum .src { color: #9ca3af; }
.empty-tip { color: #9ca3af; font-size: 12px; padding: 12px 0; text-align: center; }
.edit-toolbar { display: flex; align-items: center; gap: 10px; margin: 4px 0 10px; }
.edit-count { font-size: 12px; color: #6b7280; }
.money-cell { font-family: Consolas, monospace; color: #1668dc; }
.mb8 { margin-bottom: 8px; }
</style>
