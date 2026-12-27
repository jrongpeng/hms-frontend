<template>
  <MdShell :title="title" class="md-page">
    <template #tags>
      <el-tag type="info" size="small" effect="plain">编码前缀 {{ config.prefix }}</el-tag>
      <el-tag type="info" size="small" effect="plain">共 {{ loaded ? total : '—' }} 条</el-tag>
    </template>
    <template #sub>体检知识库主数据 · 编码自动生成（可手工改写）· 名称同院区唯一 · 被引用数据禁止删除，仅允许停用</template>
    <template #actions>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增</el-button>
      <el-button :icon="CircleCheck" :disabled="!selected.length" @click="batchStatus(1)">批量启用</el-button>
      <el-button :icon="CircleClose" :disabled="!selected.length" @click="batchStatus(0)">批量停用</el-button>
      <el-button :icon="Refresh" @click="reload">刷新</el-button>
    </template>

    <div class="md-card">
      <ProTable ref="tableRef" :columns="columns" :fetch="fetchRows" :selectable="true"
        :expandable="['item', 'package', 'combo'].includes(module)" :actions="true"
        :action-width="132"
        :page-code="`md-${module}`" :storage-key="`md-cols-${module}`"
        @selection-change="v => selected = v" @export="exportCsv" @expand-change="onExpandChange">
        <template #toolbar>
          <span class="tb-tip">
            <b v-if="selected.length" class="sel-count">已选 {{ selected.length }} 条 · </b>
            单击列头筛选、点排序图标切换；行首箭头展开明细/结果模板
          </span>
        </template>
      <template #expand="s">
        <ResultTemplatePanel v-if="module === 'item'" :item="s.row" />
        <PackageDetailPanel v-else-if="module === 'package'" :row="s.row" />
        <ComboDetailPanel v-else-if="module === 'combo'" :row="s.row"
          :tab="comboTabs[s.row[codeKey]] || 'exam'"
          @update:tab="(t) => comboTabs[s.row[codeKey]] = t" @saved="reload" />
      </template>

      <template v-for="c in columns" :key="c.prop" #[`col-${c.prop}`]="s">
        <el-tag v-if="c.render === 'status'" :type="Number(s.row[c.prop]) === 1 ? 'success' : 'info'" size="small">
          {{ Number(s.row[c.prop]) === 1 ? '启用' : '停用' }}
        </el-tag>
        <el-tag v-else-if="c.render === 'flag'" :type="Number(s.row[c.prop]) === 1 ? 'success' : 'info'" size="small">
          {{ Number(s.row[c.prop]) === 1 ? '是' : '否' }}
        </el-tag>
        <span v-else-if="c.render === 'money'" class="money">{{ money(s.row[c.prop]) }}</span>
        <span v-else-if="c.render === 'code'" class="code" :class="{ 'row-new': highlightCode === s.row[codeKey] }">{{ s.row[c.prop] }}</span>
        <span v-else-if="c.render && c.render.startsWith('dict:')">{{ dictLabel(c.render.slice(5), s.row[c.prop]) }}</span>
        <el-popover v-else-if="c.render === 'count'" placement="top" :width="260" trigger="hover"
          @show="loadRefPreview(s.row)">
          <template #reference><el-button link type="primary" size="small">{{ s.row[c.prop] }}</el-button></template>
          <div class="pop-list">
            <div class="pop-title">{{ s.row[nameKey] }} · 明细预览</div>
            <div v-for="(x, i) in refPreview" :key="i" class="pop-row">{{ i + 1 }}. {{ x }}</div>
            <div v-if="!refPreview.length" class="pop-empty">暂无明细</div>
          </div>
        </el-popover>
        <span v-else>{{ s.row[c.prop] ?? '-' }}</span>
      </template>

      <template #actions="s">
        <el-button link type="primary" size="small" @click="openEdit(s.row)">编辑</el-button>
        <el-dropdown trigger="click" class="act-more" @command="(cmd) => onRowCommand(cmd, s.row)">
          <el-button link type="primary" size="small">更多<el-icon class="act-caret"><ArrowDown /></el-icon></el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-if="module === 'item'" command="tpl">结果模板</el-dropdown-item>
              <el-dropdown-item v-if="module === 'package'" command="pkgDetail">套餐明细</el-dropdown-item>
              <el-dropdown-item v-if="module === 'combo'" command="examItems">体检项目</el-dropdown-item>
              <el-dropdown-item v-if="module === 'combo'" command="chargeItems">收费项目</el-dropdown-item>
              <el-dropdown-item command="copy">复制新增</el-dropdown-item>
              <el-dropdown-item v-if="config.preview" command="preview">预览</el-dropdown-item>
              <el-dropdown-item command="status" divided>{{ Number(s.row.statusFlag) === 1 ? '停用' : '启用' }}</el-dropdown-item>
              <el-dropdown-item command="del" divided>删除</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>
    </ProTable>
    </div>

    <MdEditor :visible="editorVisible" :module="module" :title="title" :config="config.editor"
      :code-key="codeKey" :name-key="nameKey" :row="editorRow" :copy-from="copyFrom" :dept-options="deptOptions"
      @cancel="editorVisible = false" @saved="onSaved" />

    <!-- 引用检查 / 查看引用 -->
    <el-dialog v-model="refDlg" title="引用关系检查（三级删除保护）" width="520px">
      <el-alert :type="refInfo.count > 0 ? 'warning' : 'success'" :closable="false" show-icon
        :title="refInfo.count > 0 ? `已被 ${refInfo.count} 处引用，禁止删除` : '无引用，可安全删除'" />
      <el-table :data="refInfo.details || []" border size="small" class="mt10">
        <el-table-column prop="label" label="引用来源" />
        <el-table-column prop="count" label="引用数" width="100" align="right" />
      </el-table>
      <template #footer><el-button @click="refDlg = false">关闭</el-button></template>
    </el-dialog>

    <!-- 套餐预览树 -->
    <el-drawer v-model="previewDlg" :title="`套餐预览 · ${previewRow?.[nameKey] || ''}`" size="44%">
      <el-alert type="info" :closable="false" show-icon class="mb10"
        title="套餐 → 组合项目 → 体检项目" description="展开该套餐包含的组合与项目树，用于核对主从关系。" />
      <el-tree :data="previewTree" :props="{ label: 'label', children: 'children' }" default-expand-all />
    </el-drawer>
  </MdShell>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, CircleCheck, CircleClose, Refresh, ArrowDown } from '@element-plus/icons-vue'
import ProTable from '@/components/ProTable.vue'
import MdShell from './MdShell.vue'
import MdEditor from './MdEditor.vue'
import ResultTemplatePanel from '@/views/md/ResultTemplatePanel.vue'
import PackageDetailPanel from '@/views/md/PackageDetailPanel.vue'
import ComboDetailPanel from '@/views/md/ComboDetailPanel.vue'
import { mdApi, money, dictLabel } from '@/utils/md'
import { logAction, v2Try } from '@/utils/v2'

const props = defineProps({
  module: { type: String, required: true },
  title: { type: String, required: true },
  config: { type: Object, required: true },   // { prefix, searchFields, columns, editor, preview }
  codeKey: { type: String, required: true },
  nameKey: { type: String, required: true }
})
// 启停用列后端存 0/1，列头筛选面板与条件标签统一显示「启用/停用」
const STATUS_TEXT = { 0: '停用', 1: '启用' }
// 科室类列（执行科室/所属科室）列头筛选做成科室下拉：值为科室名称，后端按名称近似匹配，
// 避免手输名称写错字导致「有筛选标签但结果不变」
const deptNameOptions = computed(() => (deptOptions.value || []).map((d) => d.name).filter(Boolean))
const columns = computed(() => (props.config.columns || []).map((c) => {
  let col = (c.render === 'status' && !c.filterOptionText) ? { ...c, filterOptionText: STATUS_TEXT } : c
  if (c.filterOptionsFrom === 'dept' && deptNameOptions.value.length) {
    col = { ...col, filterOptions: deptNameOptions.value }
  }
  return col
}))

const tableRef = ref()
const selected = ref([])
const total = ref(0)
const loaded = ref(false)
const deptOptions = ref([])
const highlightCode = ref('')
const editorVisible = ref(false)
const editorRow = ref(null)
const copyFrom = ref(null)
const refDlg = ref(false)
const refInfo = ref({ count: 0, details: [] })
const previewDlg = ref(false)
const previewRow = ref(null)
const previewTree = ref([])
const refPreview = ref([])
const comboTabs = reactive({})
const expandedKeys = reactive({})

async function fetchRows(params = {}) {
  const d = await mdApi.page(props.module, params)
  total.value = Number(d?.total || 0)
  loaded.value = true
  return { list: d?.records || [], total: total.value }
}
function reload() { tableRef.value?.load() }
function toggleTpl(row) { tableRef.value?.toggleExpand?.(row) }
function onExpandChange(row, expanded) {
  const code = row?.[props.codeKey]
  if (!code) return
  expandedKeys[code] = expanded
  if (expanded && props.module === 'combo' && !comboTabs[code]) comboTabs[code] = 'exam'
}
function openPackageDetail(row) {
  tableRef.value?.toggleExpand?.(row)
}
function openComboDetail(row, tab) {
  const code = row[props.codeKey]
  comboTabs[code] = tab
  if (!expandedKeys[code]) tableRef.value?.toggleExpand?.(row)
}

function openCreate() { editorRow.value = null; copyFrom.value = null; editorVisible.value = true }
function openEdit(row) { editorRow.value = row; copyFrom.value = null; editorVisible.value = true }
function openCopy(row) {
  editorRow.value = null; copyFrom.value = { ...row }; editorVisible.value = true
}
function onSaved({ code, continueAdd }) {
  logAction(`md-${props.module}`, 'md.page.saved', `保存 ${code}${continueAdd ? '（继续新增）' : ''}`)
  if (continueAdd) { reload(); return }
  editorVisible.value = false
  highlightCode.value = code
  reload()
  setTimeout(() => { highlightCode.value = '' }, 3000)
}

async function batchStatus(flag) {
  const codes = selected.value.map((r) => r[props.codeKey]).filter(Boolean)
  if (!codes.length) return ElMessage.warning('请先勾选记录')
  try {
    await mdApi.status(props.module, codes, flag, `md-${props.module}`)
    ElMessage.success(`已${flag === 1 ? '启用' : '停用'} ${codes.length} 条（停用不影响历史单据）`)
    logAction(`md-${props.module}`, 'md.page.status', `批量${flag === 1 ? '启用' : '停用'} ${codes.join(',')}`)
    reload()
  } catch (e) { ElMessage.error(e?.message || '操作失败') }
}
// 行操作收纳进「更多」：列宽有限，不能把 6 个文字按钮并排铺开（会把数据列挤没）
function onRowCommand(cmd, row) {
  if (cmd === 'tpl') return toggleTpl(row)
  if (cmd === 'pkgDetail') return openPackageDetail(row)
  if (cmd === 'examItems') return openComboDetail(row, 'exam')
  if (cmd === 'chargeItems') return openComboDetail(row, 'charge')
  if (cmd === 'copy') return openCopy(row)
  if (cmd === 'preview') return openPreview(row)
  if (cmd === 'status') return toggleStatus(row)
  if (cmd === 'del') return openDelete(row)
}

async function toggleStatus(row) {
  const flag = Number(row.statusFlag) === 1 ? 0 : 1
  try {
    await mdApi.status(props.module, [row[props.codeKey]], flag, `md-${props.module}`)
    ElMessage.success(`已${flag === 1 ? '启用' : '停用'} ${row[props.nameKey]}`)
    reload()
  } catch (e) { ElMessage.error(e?.message || '操作失败') }
}

async function openDelete(row) {
  const code = row[props.codeKey]
  let ref
  try { ref = await mdApi.checkReference(props.module, code) } catch (e) { ref = { count: 0, details: [] } }
  refInfo.value = ref || { count: 0, details: [] }
  if (Number(refInfo.value.count) > 0) {
    refDlg.value = true
    ElMessage.error(`已被 ${refInfo.value.count} 处引用，禁止删除；请改为「停用」`)
    return
  }
  try {
    const { value } = await ElMessageBox.prompt(
      `此操作不可恢复，将物理删除「${row[props.nameKey]}」（${code}）及其明细。请输入名称确认：`,
      '删除确认（高危数据）', { type: 'error', confirmButtonText: '仍要删除', cancelButtonText: '取消',
        inputPlaceholder: '输入名称', inputValidator: (v) => v === row[props.nameKey] || '名称不一致' })
    await mdApi.remove(props.module, code, value, `md-${props.module}`)
    ElMessage.success(`已删除 ${code}`)
    logAction(`md-${props.module}`, 'md.page.delete', `物理删除 ${code}（无引用，名称二次确认）`)
    reload()
  } catch (e) {
    if (e !== 'cancel' && e?.message && !String(e.message).includes('取消')) ElMessage.error(e?.message || '删除失败')
  }
}

async function loadRefPreview(row) {
  refPreview.value = []
  const code = row[props.codeKey]
  try {
    if (props.module === 'combo') {
      const d = await mdApi.detail('combo', code)
      refPreview.value = (d?.details || []).slice(0, 5).map((x) => x.itemName || x.itemCode)
    } else if (props.module === 'package') {
      const d = await mdApi.preview(code)
      refPreview.value = (d?.combos || []).slice(0, 5).map((x) => x.comboName || x.comboCode)
    } else if (props.module === 'item') {
      const d = await mdApi.checkReference('item', code)
      refPreview.value = [`被 ${d?.count || 0} 个组合项目引用`]
    }
  } catch (e) { /* 悬浮卡失败不影响列表 */ }
}
async function openPreview(row) {
  previewRow.value = row
  previewDlg.value = true
  try {
    const d = await mdApi.preview(row[props.codeKey])
    previewTree.value = (d?.combos || []).map((c) => ({
      label: `${c.comboName}（${c.comboCode}） · ${money(c.unitPrice)}`,
      children: (c.items || []).map((i) => ({ label: `${i.itemName}（${i.itemCode}） · ${money(i.unitPrice)}` }))
    }))
  } catch (e) { ElMessage.error(e?.message || '预览加载失败') }
}

function exportCsv() {
  const rows = tableRef.value?.rows || []
  if (!rows.length) return ElMessage.warning('当前页没有可导出的数据')
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'
  const csv = '\ufeff' + [
    columns.value.map((c) => esc(c.label)).join(','),
    ...rows.map((r) => columns.value.map((c) => esc(r[c.prop])).join(','))
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `${props.title}主数据.csv`
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  logAction(`md-${props.module}`, 'md.page.export', `导出 ${rows.length} 行`)
}

onMounted(async () => {
  deptOptions.value = await v2Try(mdApi.deptOptions(), [])
  logAction(`md-${props.module}`, 'page.open', `打开${props.title}主数据`)
})
</script>
<style scoped lang="scss">
.md-page :deep(.pro-table .toolbar) { padding: 0 0 10px; margin-bottom: 8px; background: transparent; border-radius: 0; }
.md-page :deep(.pro-table .active-filters) { padding: 0 0 10px; margin-bottom: 8px; background: transparent; border-radius: 0; }
.md-page :deep(.pro-table .pager) { padding: 10px 0 0; background: transparent; border-radius: 0; }
.sel-count { color: #1668dc; font-weight: 600; }
.code { font-family: Consolas, monospace; font-size: 12px; }
.money { font-family: Consolas, monospace; font-size: 12px; }
.row-new { background: #fff3b0; padding: 2px 4px; border-radius: 3px; }
.pop-title { font-weight: 600; margin-bottom: 6px; font-size: 12px; }
.pop-row { font-size: 12px; line-height: 20px; }
.pop-empty { font-size: 12px; color: #9ca3af; }
.mt10 { margin-top: 10px; }
.mb10 { margin-bottom: 10px; }
</style>
