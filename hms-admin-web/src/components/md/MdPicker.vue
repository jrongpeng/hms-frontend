<template>
  <el-dialog :model-value="visible" :title="title" width="1020px" top="6vh"
    :close-on-click-modal="false" @update:model-value="v => !v && $emit('cancel')">
    <div class="picker">
      <div class="pane tree-pane">
        <div class="pane-head">科室分类</div>
        <el-input v-model="treeKeyword" size="small" clearable placeholder="筛选科室" class="mb8" />
        <el-tree :data="treeData" :props="{ label: 'name', children: 'children' }"
          default-expand-all highlight-current :filter-node-method="filterNode" ref="treeRef"
          @node-click="onNodeClick" class="pane-tree" />
      </div>
      <div class="pane cand-pane">
        <div class="pane-head">{{ mode === 'item' ? '候选体检项目' : '候选组合项目' }}
          <span class="pane-sub">仅显示启用且未被包含的记录</span>
        </div>
        <el-input v-model="keyword" size="small" clearable placeholder="名称 / 编码 / 简码模糊搜索"
          class="mb8" @keyup.enter="load" />
        <el-table ref="candRef" :data="candidates" border stripe height="360" size="small"
          v-loading="loading" @selection-change="v => checked = v">
          <el-table-column type="selection" width="44" />
          <el-table-column prop="code" label="编码" width="110" />
          <el-table-column prop="name" :label="mode === 'item' ? '项目名称' : '组合名称'" min-width="150" />
          <el-table-column prop="deptName" label="所属科室" width="104" />
          <el-table-column prop="price" label="单价" width="92" align="right">
            <template #default="s">{{ money(s.row.price) }}</template>
          </el-table-column>
        </el-table>
        <div class="pane-foot">
          <el-button size="small" @click="selectAll">全选当前页</el-button>
          <el-button size="small" type="primary" :disabled="!checked.length" @click="addToBasket">
            加入已选篮（{{ checked.length }}）
          </el-button>
        </div>
      </div>
      <div class="pane basket-pane">
        <div class="pane-head">已选篮（{{ basket.length }}）
          <el-button link type="primary" size="small" :disabled="!basket.length" @click="basket = []">清空</el-button>
        </div>
        <div class="basket-list">
          <div v-for="(r, i) in basket" :key="r.code" class="basket-row">
            <span class="basket-name" :title="r.name">{{ r.name }}</span>
            <span class="basket-code">{{ r.code }}</span>
            <el-button link type="danger" size="small" @click="basket.splice(i, 1)">×</el-button>
          </div>
          <el-empty v-if="!basket.length" description="从中间表格勾选后加入" :image-size="60" />
        </div>
      </div>
    </div>
    <template #footer>
      <span class="picker-tip">支持跨科室多选；重复项目自动拦截，确认后一次写回明细表</span>
      <el-button @click="$emit('cancel')">取消</el-button>
      <el-button type="primary" :disabled="!basket.length" @click="$emit('confirm', basket)">
        确认添加（{{ basket.length }}）
      </el-button>
    </template>
  </el-dialog>
</template>
<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { mdApi, money } from '@/utils/md'
import { sortCombos, deptOptions as deptOptRows } from '@/utils/sortText'

const props = defineProps({
  visible: Boolean,
  mode: { type: String, default: 'item' },      // item | combo
  exclude: { type: Array, default: () => [] },  // 已在明细中的编码
  deptOptions: { type: Array, default: () => [] }
})
const emit = defineEmits(['confirm', 'cancel'])
const title = computed(() => props.mode === 'item' ? '选择体检项目（左科室树 + 中候选 + 右已选篮）' : '选择组合项目（左科室树 + 中候选 + 右已选篮）')

const keyword = ref('')
const treeKeyword = ref('')
const loading = ref(false)
const candidates = ref([])
const checked = ref([])
const basket = ref([])
const deptCode = ref('')
const treeRef = ref()
const candRef = ref()

const treeData = computed(() => {
  const groups = new Map()
  for (const r of candidates.value) {
    const k = r.deptName || '未分科'
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(r)
  }
  const kids = deptOptRows(candidates.value).map((name) => {
    const children = [] // 仅用于计数
    return { name: `${name}（${groups.get(name).length}）`, code: groups.get(name)[0]?.deptId || '', children }
  })
  return [{ name: '全部科室', code: '', children: kids }]
})
watch(treeKeyword, (v) => treeRef.value?.filter(v))
const filterNode = (v, d) => !v || String(d.name || '').includes(v)

function onNodeClick(node) {
  deptCode.value = node.code || ''
  load()
}

async function load() {
  loading.value = true
  try {
    const params = { keyword: keyword.value, exclude: props.exclude.join(',') }
    if (props.mode === 'item') params.deptCode = deptCode.value
    const rows = props.mode === 'item'
      ? await mdApi.itemCandidates(params)
      : await mdApi.comboCandidates(params)
    candidates.value = sortCombos((Array.isArray(rows) ? rows : []).map((r) => ({
      code: props.mode === 'item' ? r.itemCode : r.comboCode,
      name: props.mode === 'item' ? r.itemName : r.comboName,
      deptId: r.deptId || '', deptName: r.deptName || '', unit: r.unit || '',
      price: Number(r.price || 0), statusFlag: r.statusFlag
    })))
  } catch (e) {
    ElMessage.error(e?.message || '候选数据加载失败')
    candidates.value = []
  } finally { loading.value = false }
}

function selectAll() { candidates.value.forEach((r) => candRef.value?.toggleRowSelection(r, true)) }
function addToBasket() {
  const exist = new Set(basket.value.map((x) => x.code))
  let dup = 0
  for (const r of checked.value) {
    if (exist.has(r.code) || props.exclude.includes(r.code)) { dup++; continue }
    exist.add(r.code)
    basket.value.push({ ...r })
  }
  if (dup) ElMessage.warning(`已拦截 ${dup} 个重复项目`)
  candRef.value?.clearSelection()
}

watch(() => props.visible, (v) => {
  if (v) { basket.value = []; checked.value = []; keyword.value = ''; deptCode.value = ''; load() }
})
onMounted(() => { if (props.visible) load() })
</script>
<style scoped lang="scss">
.picker { display: flex; gap: 10px; height: 470px; }
.pane { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px; display: flex; flex-direction: column; background: #fff; min-width: 0; }
.tree-pane { width: 190px; flex: 0 0 190px; }
.cand-pane { flex: 1; min-width: 0; }
.basket-pane { width: 220px; flex: 0 0 220px; }
.pane-head { font-weight: 600; font-size: 13px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; }
.pane-sub { font-weight: 400; font-size: 11px; color: #9ca3af; }
.pane-tree { flex: 1; overflow: auto; font-size: 12px; }
.pane-foot { display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; }
.basket-list { flex: 1; overflow: auto; }
.basket-row { display: flex; align-items: center; gap: 6px; padding: 5px 4px; border-bottom: 1px dashed #eee; font-size: 12px; }
.basket-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.basket-code { color: #9ca3af; font-family: Consolas, monospace; }
.mb8 { margin-bottom: 8px; }
.picker-tip { float: left; font-size: 11px; color: #9ca3af; line-height: 32px; }
/* 窄窗口：三栏改上下堆叠，避免已选篮被裁、中间表格被压成一条 */
@media (max-width: 980px) {
  .picker { flex-direction: column; height: auto; }
  .tree-pane, .basket-pane { width: auto; flex: 0 0 auto; }
  .tree-pane { max-height: 150px; }
  .basket-pane { max-height: 160px; }
  .cand-pane :deep(.el-table) { height: 300px !important; }
  :deep(.el-dialog__body) { overflow-y: auto; max-height: calc(100vh - 210px); }
}
</style>
