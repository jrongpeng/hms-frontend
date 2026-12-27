<template>
  <!--
    项目修改弹窗（三栏式项目选配，对齐参考界面）
    - 顶部：tab【项目修改/项目调换】+ 人员信息(姓名/性别/年龄/套餐/体检号) + 合计 + ×关闭
    - 三栏：① 组合项目（已选，搜索/复选/全部取消）② 新加入项目（待新增，空状态提示）③ 可选项目（科室下拉+搜索/复选/加入所选）
    - 底部：项目原价 / 调整后应付 / 取消 / 查看AI生成
    - 交互：左栏勾选要移除、右栏勾选要新增 → 加入所选 → 进中栏 → 确定后 emit save
  -->
  <el-dialog v-model="visible" width="min(1180px, 94vw)" top="4vh" class="ped-project-dialog"
    :close-on-click-modal="true" destroy-on-close append-to-body
    :show-close="false" align-center>
    <div class="pmd-wrap">
      <!-- ===== 顶部 ===== -->
      <div class="pmd-head">
        <div class="pmd-tabs">
          <button type="button" class="pmd-tab" :class="{ active: tab === 'edit' }" @click="tab = 'edit'">项目修改</button>
          <button type="button" class="pmd-tab" :class="{ active: tab === 'swap' }" @click="tab = 'swap'">项目调换</button>
        </div>
        <div class="pmd-person">
          <b>{{ row.name || '—' }}</b>
          <span>{{ genderText(row.gender) }} · {{ row.age }}岁</span>
          <span class="pmd-pkg-tag">{{ row.packageName || '—' }}</span>
          <span class="pmd-visitno">体检号 {{ row.visitNo || '—' }}</span>
        </div>
        <div class="pmd-total-head">合计 <b>{{ money(adjustedTotal) }}</b></div>
        <button type="button" class="pmd-close" title="关闭" @click="visible = false">✕</button>
      </div>

      <!-- ===== 三栏主体 ===== -->
      <div class="pmd-cols">
        <!-- ① 组合项目（已选） -->
        <div class="pmd-col">
          <div class="pmd-col-head">
            <span class="pmd-col-title">组合项目 <em>{{ selectedItems.length }}</em></span>
          </div>
          <el-input v-model="leftKeyword" size="small" clearable placeholder="名称 / 科室" class="pmd-search" />
          <div class="pmd-list">
            <label v-for="it in filteredSelected" :key="it.itemName" class="pmd-item">
              <el-checkbox v-model="removeSet" :value="it.itemName" class="pmd-cb" />
              <span class="pmd-item-main">
                <span class="pmd-item-name">{{ it.itemName }}</span>
                <span class="pmd-item-dept">{{ it.deptName }}</span>
              </span>
              <span class="pmd-item-price">{{ Number(it.price || 0).toFixed(2) }}</span>
            </label>
            <div v-if="!filteredSelected.length" class="pmd-empty-inline">无组合项目</div>
          </div>
          <div class="pmd-col-foot">
            <span>待移除 <b>{{ removeSet.length }}</b> 项</span>
            <el-button link type="primary" size="small" @click="cancelRemove">全部取消</el-button>
          </div>
        </div>

        <!-- ② 新加入项目 -->
        <div class="pmd-col">
          <div class="pmd-col-head">
            <span class="pmd-col-title">新加入项目 <em>{{ addedItems.length }}</em></span>
            <el-button link size="small" @click="clearAdded">清空</el-button>
          </div>
          <div class="pmd-subtotal">折后合计 <b>¥{{ Number(addedTotal).toFixed(2) }}</b></div>
          <div class="pmd-list pmd-list-center">
            <template v-if="addedItems.length">
              <label v-for="it in addedItems" :key="it.itemName" class="pmd-item">
                <el-checkbox :model-value="true" class="pmd-cb" @change="(v) => toggleAddedRemove(it, v)" />
                <span class="pmd-item-main">
                  <span class="pmd-item-name">{{ it.itemName }}</span>
                  <span class="pmd-item-dept">{{ it.deptName }}</span>
                </span>
                <span class="pmd-item-price">{{ Number(it.price || 0).toFixed(2) }}</span>
              </label>
            </template>
            <div v-else class="pmd-placeholder">
              <div class="pmd-play">▶</div>
              <div>从右侧选项目</div>
              <div>点「加入所选」新增到这里</div>
            </div>
          </div>
          <div class="pmd-col-foot pmd-foot-right">已加入 <b>{{ addedItems.length }}</b> 项</div>
        </div>

        <!-- ③ 可选项目 -->
        <div class="pmd-col">
          <div class="pmd-col-head">
            <span class="pmd-col-title">可选项目 <em>{{ filteredOptional.length }}</em></span>
          </div>
          <div class="pmd-opt-tools">
            <el-select v-model="deptFilter" size="small" clearable placeholder="全部科室" class="pmd-dept-sel">
              <el-option v-for="d in deptOptions" :key="d" :label="d" :value="d" />
            </el-select>
            <el-input v-model="rightKeyword" size="small" clearable placeholder="名称 / 拼音" class="pmd-search" />
          </div>
          <div class="pmd-list">
            <label v-for="it in filteredOptional" :key="it.itemName" class="pmd-item">
              <el-checkbox v-model="addSet" :value="it.itemName" class="pmd-cb" />
              <span class="pmd-item-main">
                <span class="pmd-item-name">{{ it.itemName }}</span>
                <span class="pmd-item-dept">{{ it.deptName }}</span>
              </span>
              <span class="pmd-item-price">{{ Number(it.price || 0).toFixed(2) }}</span>
            </label>
            <div v-if="!filteredOptional.length" class="pmd-empty-inline">无匹配项目</div>
          </div>
          <div class="pmd-col-foot pmd-foot-right">
            <span>勾选后加入</span>
            <el-button size="small" type="primary" @click="addSelected">加入所选</el-button>
          </div>
        </div>
      </div>

      <!-- ===== 底部 ===== -->
      <div class="pmd-foot">
        <div class="pmd-foot-sum">
          <span>项目原价 <b>{{ money(originalTotal) }}</b></span>
          <span>调整后应付 <b class="hot">{{ money(adjustedTotal) }}</b></span>
        </div>
        <div class="pmd-foot-btns">
          <el-button size="small" @click="visible = false">取消</el-button>
          <el-button size="small" type="primary" @click="onSave">查看AI生成</el-button>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
/**
 * ProjectEditDrawer —— 项目修改弹窗（三栏式选配，复刻参考界面）
 * v-model 控制显隐；row 为列表行；内部维护已选/待移除/待新增三态，save 时输出最终项目清单。
 */
import { ref, computed, watch } from 'vue'
import { mdApi } from '@/utils/md'
import { ElMessage } from 'element-plus'
import { genderText } from '@/api/mock'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  row: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue', 'save'])
const visible = computed({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) })

const money = (v) => '¥' + Number(v || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const tab = ref('edit')
const leftKeyword = ref('')
const rightKeyword = ref('')
const deptFilter = ref('')
const selectedItems = ref([])   // 左栏：已选组合项目
const addedItems = ref([])      // 中栏：新加入项目
const removeSet = ref([])       // 左栏待移除的 itemName
const addSet = ref([])          // 右栏待加入的 itemName
const optionalItems = ref([])   // 右栏可选项目池（接口加载）

async function loadOptional() {
  try {
    const list = await mdApi.itemCandidates({})
    optionalItems.value = (Array.isArray(list) ? list : []).map((i) => ({
      itemName: i.itemName || i.name || '', deptName: i.deptName || '', price: Number(i.price || 0), pinyin: i.pinyin || ''
    }))
  } catch (e) { optionalItems.value = [] }
}
watch(() => props.modelValue, async (open) => {
  if (!open) return
  await loadOptional()
  tab.value = 'edit'
  leftKeyword.value = ''; rightKeyword.value = ''; deptFilter.value = ''
  selectedItems.value = (props.row?.combos || []).map((c) => ({ ...c }))
  addedItems.value = []
  removeSet.value = []
  addSet.value = []
})

const deptOptions = computed(() => ['全部科室', ...Array.from(new Set(optionalItems.value.map((i) => i.deptName))).filter(Boolean)])
const filteredSelected = computed(() => selectedItems.value.filter((it) => {
  if (!leftKeyword.value) return true
  const k = leftKeyword.value.toLowerCase()
  return (it.itemName || '').toLowerCase().includes(k) || (it.deptName || '').toLowerCase().includes(k)
}))
const filteredOptional = computed(() => optionalItems.value.filter((it) => {
  if (deptFilter.value && deptFilter.value !== '全部科室' && it.deptName !== deptFilter.value) return false
  if (!rightKeyword.value) return true
  const k = rightKeyword.value.toLowerCase()
  return (it.itemName || '').toLowerCase().includes(k) || (it.pinyin || '').toLowerCase().includes(k)
}))

const originalTotal = computed(() => selectedItems.value.reduce((s, i) => s + Number(i.price || 0), 0))
const addedTotal = computed(() => addedItems.value.reduce((s, i) => s + Number(i.price || 0) * Number(i.discount ?? 1), 0))
const adjustedTotal = computed(() => originalTotal.value + addedTotal.value)

function cancelRemove() { removeSet.value = [] }
function clearAdded() { addedItems.value = [] }
function toggleAddedRemove(it, checked) {
  if (!checked) addedItems.value = addedItems.value.filter((x) => x.itemName !== it.itemName)
}
function addSelected() {
  const picked = optionalItems.value.filter((i) => addSet.value.includes(i.itemName))
    .filter((i) => !selectedItems.value.some((s) => s.itemName === i.itemName))
    .filter((i) => !addedItems.value.some((a) => a.itemName === i.itemName))
    .map((i) => ({ ...i, discount: 1, status: '登记', settleStatus: '未结算', payStatus: '未付费' }))
  if (!picked.length) { ElMessage.warning('请先勾选要加入的项目'); return }
  addedItems.value.push(...picked)
  addSet.value = []
  ElMessage.success(`已加入 ${picked.length} 项`)
}
function onSave() {
  const finalItems = selectedItems.value.filter((i) => !removeSet.value.includes(i.itemName)).concat(addedItems.value)
  emit('save', { row: { ...props.row }, items: finalItems, removed: removeSet.value.slice(), added: addedItems.value.map((i) => ({ ...i })) })
  ElMessage.success('项目调整已保存')
  visible.value = false
}
</script>

<style scoped>
.pmd-wrap { display: flex; flex-direction: column; gap: 0; }
/* 顶部 */
.pmd-head { display: flex; align-items: center; gap: 12px; padding-bottom: 10px; border-bottom: 1px solid #eef1f5; }
.pmd-tabs { display: flex; gap: 4px; }
.pmd-tab { border: 1px solid #e2e8ef; background: #f7f9fb; color: #5b6b7c; border-radius: 6px 6px 0 0;
  padding: 5px 12px; font-size: 12px; cursor: pointer; }
.pmd-tab.active { background: #eef4fb; border-color: #b9d4f5; color: #1a73e8; font-weight: 600; }
.pmd-person { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #5b6b7c; }
.pmd-person b { color: #1f2329; font-size: 13px; }
.pmd-pkg-tag { color: #1a73e8; background: #eef4fb; border-radius: 3px; padding: 1px 5px; }
.pmd-visitno { color: #9aa7b6; font-size: 11px; }
.pmd-total-head { margin-left: auto; font-size: 12px; color: #8f959e; }
.pmd-total-head b { color: #e5484d; font-size: 13px; }
.pmd-close { border: none; background: transparent; font-size: 15px; color: #9aa7b6; cursor: pointer; padding: 2px 6px; }
.pmd-close:hover { color: #1f2329; }
/* 三栏 */
.pmd-cols { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; padding: 12px 0; }
.pmd-col { display: flex; flex-direction: column; min-width: 0; border: 1px solid #e8edf3; border-radius: 8px; overflow: hidden; }
.pmd-col-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px;
  background: #fafbfd; border-bottom: 1px solid #eef1f5; }
.pmd-col-title { font-size: 12px; font-weight: 600; color: #1f2329; }
.pmd-col-title em { font-style: normal; color: #1a73e8; }
.pmd-search { padding: 8px 10px 6px; }
.pmd-subtotal { padding: 0 10px 6px; font-size: 11px; color: #8f959e; }
.pmd-subtotal b { color: #1f2329; }
.pmd-list { flex: 1 1 auto; min-height: 280px; max-height: 340px; overflow-y: auto; padding: 0 6px 6px; }
.pmd-list-center { display: flex; flex-direction: column; }
.pmd-item { display: flex; align-items: center; gap: 6px; padding: 5px 6px; border-radius: 4px; cursor: pointer; }
.pmd-item:hover { background: #f4f8fd; }
.pmd-cb { margin-right: 0 !important; }
.pmd-item-main { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
.pmd-item-name { font-size: 12px; color: #1f2329; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pmd-item-dept { font-size: 10px; color: #aeb9c6; }
.pmd-item-price { margin-left: auto; font-size: 11px; color: #5b6b7c; font-variant-numeric: tabular-nums; }
.pmd-empty-inline { padding: 20px; text-align: center; color: #c0c9d4; font-size: 12px; }
.pmd-placeholder { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 4px; color: #c0c9d4; font-size: 12px; text-align: center; }
.pmd-play { font-size: 28px; color: #d8dee7; }
.pmd-opt-tools { padding: 8px 10px 6px; display: flex; flex-direction: column; gap: 6px; }
.pmd-dept-sel { width: 100%; }
.pmd-col-foot { display: flex; align-items: center; justify-content: space-between; padding: 7px 10px;
  background: #fafbfd; border-top: 1px solid #eef1f5; font-size: 11px; color: #8f959e; }
.pmd-col-foot b { color: #1a73e8; }
.pmd-foot-right { justify-content: flex-end; gap: 8px; }
/* 底部 */
.pmd-foot { display: flex; align-items: center; justify-content: space-between; padding-top: 10px; border-top: 1px solid #eef1f5; }
.pmd-foot-sum { display: flex; gap: 18px; font-size: 12px; color: #5b6b7c; }
.pmd-foot-sum b { color: #1f2329; font-size: 13px; }
.pmd-foot-sum b.hot { color: #e5484d; }
.pmd-foot-btns { display: flex; gap: 8px; }
</style>
