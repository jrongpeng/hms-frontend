<template>
  <div class="tpl-panel" @click.stop>
    <div class="tpl-head">
      <span class="tpl-title">结果模板 <em>{{ rows.length }}</em></span>
      <span class="tpl-sub">{{ item?.itemName || '' }}（{{ itemCode }}）· 维护后科室录结果下拉即时生效</span>
      <el-input v-model="keyword" size="small" clearable class="top-search" placeholder="结果文本 / 拼音 / 科室"
        style="width:210px;margin-left:auto" @keyup.enter="load" @clear="load" />
      <el-button size="small" :icon="Search" class="top-search" @click="load">查询</el-button>
      <el-button size="small" type="primary" :icon="Plus" @click="openCreate">新增模板</el-button>
      <el-button size="small" :icon="Refresh" @click="load">刷新</el-button>
    </div>

    <div class="tpl-body">
    <el-table :data="rows" v-loading="loading" border size="small" max-height="320" row-key="templateCode"
      style="width:100%;min-width:986px">
      <el-table-column type="index" label="#" width="46" align="center" />
      <el-table-column prop="templateText" label="名称（结果文本）" min-width="220" show-overflow-tooltip>
        <template #default="s">{{ s.row.templateText || s.row.templateName || '-' }}</template>
      </el-table-column>
      <el-table-column prop="abnormalLevel" label="异常等级" width="96" align="center">
        <template #default="s">
          <el-tag :type="levelType(s.row.abnormalLevel)" size="small" effect="plain">
            {{ s.row.abnormalLevel || '正常' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="pinyinCode" label="拼音码" width="120" show-overflow-tooltip />
      <el-table-column prop="deptName" label="科室" width="110" show-overflow-tooltip />
      <el-table-column prop="resultType" label="结果类型" width="86" align="center">
        <template #default="s">{{ resultTypeLabel(s.row.resultType) }}</template>
      </el-table-column>
      <el-table-column prop="sortNo" label="排序" width="68" align="right" />
      <el-table-column prop="statusFlag" label="状态" width="72" align="center">
        <template #default="s">
          <el-tag :type="Number(s.row.statusFlag) === 1 ? 'success' : 'info'" size="small" effect="plain">
            {{ Number(s.row.statusFlag) === 1 ? '启用' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="168" fixed="right">
        <template #default="s">
          <el-button link type="primary" size="small" @click="openEdit(s.row)">编辑</el-button>
          <el-button link :type="Number(s.row.statusFlag) === 1 ? 'warning' : 'success'" size="small"
            @click="toggleStatus(s.row)">{{ Number(s.row.statusFlag) === 1 ? '停用' : '启用' }}</el-button>
          <el-button link type="danger" size="small" @click="remove(s.row)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty><div class="tpl-empty">该项目暂无结果模板，可点击「新增模板」</div></template>
    </el-table>
    </div>

    <el-dialog v-model="dlg" :title="editing ? '编辑结果模板' : '新增结果模板'" width="520px"
      append-to-body @closed="dlg = false">
      <el-form :model="form" label-width="120px" size="small">
        <el-form-item label="名称（结果文本）" required>
          <el-input v-model="form.templateText" maxlength="512" placeholder="结果文本即名称，如：未见明显异常" />
        </el-form-item>
        <el-form-item label="异常等级">
          <el-select v-model="form.abnormalLevel" style="width:100%">
            <el-option v-for="o in ['正常','A','B','C','D']" :key="o" :label="o" :value="o" />
          </el-select>
        </el-form-item>
        <el-form-item label="拼音码">
          <el-input v-model="form.pinyinCode" maxlength="32" placeholder="拼音简码，如：wjmyc（未见明显异常）" />
        </el-form-item>
        <el-form-item label="结果类型">
          <el-select v-model="form.resultType" clearable style="width:100%">
            <el-option label="数值" value="1" /><el-option label="文本" value="2" />
            <el-option label="阴阳性" value="3" /><el-option label="选项" value="4" />
          </el-select>
        </el-form-item>
        <el-form-item label="科室">
          <el-input v-model="form.deptName" maxlength="64" placeholder="可留空" />
        </el-form-item>
        <el-form-item label="排序号">
          <el-input-number v-model="form.sortNo" :min="0" :max="99999" controls-position="right" style="width:100%" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.statusFlag" :active-value="1" :inactive-value="0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button size="small" @click="dlg = false">取消</el-button>
        <el-button size="small" type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, Plus, Refresh } from '@element-plus/icons-vue'
import { tplApi } from '@/utils/md'
import { logAction } from '@/utils/v2'

const props = defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['changed'])

const itemCode = computed(() => props.item?.itemCode || '')
const rows = ref([])
const keyword = ref('')
const loading = ref(false)
const saving = ref(false)
const dlg = ref(false)
const editing = ref(false)
const form = reactive({
  templateCode: '', templateName: '', templateText: '', abnormalLevel: '正常', pinyinCode: '',
  resultType: '', deptName: '', sortNo: 10, statusFlag: 1
})

const resultTypeLabel = (v) => ({ 1: '数值', 2: '文本', 3: '阴阳性', 4: '选项' }[String(v)] || '-')
const levelType = (v) => ({ '正常': 'success', 'A': 'warning', 'B': 'warning', 'C': 'danger', 'D': 'danger' }[v || '正常'] || 'info')

async function load() {
  if (!itemCode.value) return
  loading.value = true
  try {
    const d = await tplApi.list(itemCode.value, keyword.value)
    rows.value = d?.records || []
  } catch (e) {
    rows.value = []
    ElMessage.error(e?.message || '模板加载失败')
  } finally { loading.value = false }
}

function resetForm() {
  Object.assign(form, {
    templateCode: '', templateName: '', templateText: '', abnormalLevel: '正常', pinyinCode: '',
    resultType: '', deptName: props.item?.deptName || '', sortNo: 10, statusFlag: 1
  })
}
function openCreate() { editing.value = false; resetForm(); dlg.value = true }
function openEdit(row) {
  editing.value = true
  Object.assign(form, {
    templateCode: row.templateCode, templateName: row.templateName || row.templateText,
    templateText: row.templateText || row.templateName, pinyinCode: row.pinyinCode,
    abnormalLevel: row.abnormalLevel || '正常', resultType: row.resultType || '',
    deptName: row.deptName || '', sortNo: Number(row.sortNo || 10), statusFlag: Number(row.statusFlag || 0)
  })
  dlg.value = true
}

async function submit() {
  const name = form.templateText.trim()
  if (!name) return ElMessage.warning('请填写名称（结果文本）')
  saving.value = true
  try {
    await tplApi.save({
      templateCode: form.templateCode,
      itemCode: itemCode.value,
      itemName: props.item?.itemName || '',
      templateName: name,
      templateText: name,
      pinyinCode: form.pinyinCode.trim(),
      positiveFlag: form.abnormalLevel,
      abnormalLevel: form.abnormalLevel,
      resultType: form.resultType,
      deptName: form.deptName.trim(),
      sortNo: Number(form.sortNo || 10),
      statusFlag: Number(form.statusFlag)
    })
    ElMessage.success(editing.value ? '模板已更新' : '模板已新增')
    logAction('md-item', 'md.item.tpl.save', `${editing.value ? '编辑' : '新增'}模板 ${itemCode.value} / ${form.templateText}`)
    dlg.value = false
    await load()
    emit('changed')
  } catch (e) { ElMessage.error(e?.message || '保存失败') }
  finally { saving.value = false }
}

async function toggleStatus(row) {
  const flag = Number(row.statusFlag) === 1 ? 0 : 1
  try {
    await tplApi.status(row.templateCode, flag)
    ElMessage.success(flag === 1 ? '已启用' : '已停用')
    logAction('md-item', 'md.item.tpl.status', `${flag === 1 ? '启用' : '停用'}模板 ${row.templateCode}`)
    await load()
    emit('changed')
  } catch (e) { ElMessage.error(e?.message || '操作失败') }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`确认删除模板「${row.templateText || row.templateName}」？删除后科室录结果下拉将不再展示。`, '删除确认',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
    await tplApi.remove(row.templateCode)
    ElMessage.success('模板已删除')
    logAction('md-item', 'md.item.tpl.delete', `删除模板 ${row.templateCode}`)
    await load()
    emit('changed')
  } catch (e) {
    if (e !== 'cancel' && e?.message && !String(e.message).includes('取消')) ElMessage.error(e?.message || '删除失败')
  }
}

watch(itemCode, () => load())
onMounted(load)
</script>
<style scoped lang="scss">
.tpl-panel { padding: 8px 10px 12px; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 6px;
  position: sticky; left: 0; max-width: calc(100vw - 290px); box-sizing: border-box; }
.tpl-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.tpl-body { width: 100%; overflow-x: auto; }
.tpl-body :deep(.el-table) { width: 100%; }
.tpl-title { font-weight: 600; font-size: 13px; color: #1f2937; }
.tpl-title em { font-style: normal; color: #1668dc; margin-left: 4px; }
.tpl-sub { font-size: 11px; color: #9ca3af; }
.tpl-empty { color: #9ca3af; font-size: 12px; padding: 12px; }
</style>
