<template>
  <div class="page">
<ProTable ref="tableRef" :columns="columns" :fetch="fetch" actions action-width="240" storage-key="hms-cols-kb">
      <template #toolbar>
        <el-button v-perm="'kb:conclusion'" type="primary" :icon="Plus" @click="openEdit()">新建结论</el-button>
        <el-button :icon="Document" @click="logDrawer = true">匹配调用日志</el-button>
      </template>
      <template #col-visibility="{ row }"><el-tag size="small" :type="visType(row.visibility)">{{ row.visibility }}</el-tag></template>
      <template #col-source="{ row }">
        <span v-if="row.source !== '本人'" class="source">来源医生：{{ row.source }}</span><span v-else>本人</span>
      </template>
      <template #col-auditStatus="{ row }"><el-tag size="small" :type="row.auditStatus === '已通过' ? 'success' : row.auditStatus === '待审核' ? 'warning' : 'info'">{{ row.auditStatus }}</el-tag></template>
      <template #actions="{ row }">
        <el-button v-perm="'kb:conclusion'" link type="primary" @click="openEdit(row)">编辑</el-button>
        <el-button v-perm="'kb:conclusion'" link type="warning" :disabled="!canAudit(row)" @click="submitAudit(row)">提交审核</el-button>
        <el-button v-perm="'kb:conclusion:delete'" link type="danger" @click="remove(row)">删除</el-button>
      </template>
    </ProTable>
<el-dialog v-model="editDlg" :title="editing.id ? '编辑结论' : '新建结论'" width="640px">
      <el-form :model="editing" label-width="100px">
        <el-form-item label="结论标题" required><el-input v-model="editing.title" placeholder="简明描述结论" /></el-form-item>
        <el-form-item label="适用科室"><el-select v-model="editing.dept" style="width:100%"><el-option v-for="d in ['内科','外科','检验科','影像科','超声科','心电室','全科']" :key="d" :label="d" :value="d" /></el-select></el-form-item>
        <el-form-item label="结论正文" required><el-input v-model="editing.body" type="textarea" :rows="5" /></el-form-item>
        <el-form-item label="分享给其他医生"><el-checkbox v-model="shareEnabled">分享此结论（默认私有）</el-checkbox></el-form-item>
        <el-form-item v-if="shareEnabled" label="选择人员">
          <el-select v-model="editing.sharedTo" multiple collapse-tags placeholder="可多选系统人员" style="width:100%">
            <el-option v-for="d in doctorOptions" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDlg = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
<el-drawer v-model="logDrawer" title="知识库匹配调用日志" size="700px">
      <el-table :data="logs" border size="small">
        <el-table-column prop="visitNo" label="体检号" width="165" />
        <el-table-column prop="item" label="项目" width="120" />
        <el-table-column prop="rule" label="命中规则" min-width="160" />
        <el-table-column prop="conclusion" label="候选结论" min-width="160" />
        <el-table-column prop="adopted" label="采纳结果" width="100" />
        <el-table-column prop="time" label="调用时间" width="160" />
      </el-table>
    </el-drawer>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { Plus, Document } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, configApi, safeCall } from '@/api'
import { mdApi } from '@/utils/md'

const tableRef = ref()
const rows = ref([])
const doctorOptions = ref([])
onMounted(async () => {
  try { doctorOptions.value = await mdApi.doctorOptions('') } catch (e) { doctorOptions.value = [] }
})
const editDlg = ref(false)
const shareEnabled = ref(false)
const editing = ref({})
const logDrawer = ref(false)
const logs = []

const columns = [
  { prop: 'title', label: '结论标题', minWidth: 220, search: true },
  { prop: 'dept', label: '科室', width: 100 },
  { prop: 'visibility', label: '可见性', width: 100, search: true, searchType: 'select', options: [
    { value: '私有', label: '私有' }, { value: '分享', label: '分享' }, { value: '公共', label: '公共' }, { value: '待审核', label: '待审核' }
  ] },
  { prop: 'source', label: '来源', width: 150 },
  { prop: 'auditStatus', label: '审核状态', width: 110 },
  { prop: 'updatedAt', label: '更新时间', width: 165, sortable: true }
]
const fetch = (params) => fetchList('/admin/kb/conclusion/list', params, rows.value)
function visType(v) { return v === '公共' ? 'success' : v === '分享' ? 'primary' : v === '待审核' ? 'warning' : 'info' }
function canAudit(row) { return row.source === '本人' && ['草稿', '私有', '分享'].includes(row.auditStatus) }
function openEdit(row) {
  editing.value = row ? { ...row, sharedTo: [...(row.sharedTo || [])] } : { id: '', title: '', dept: '内科', body: '', visibility: '私有', source: '本人', auditStatus: '草稿', updatedAt: '', sharedTo: [] }
  shareEnabled.value = (editing.value.sharedTo || []).length > 0 || editing.value.visibility === '分享'
  editDlg.value = true
}
async function save() {
  if (!editing.value.title?.trim() || !editing.value.body?.trim()) return ElMessage.warning('请填写标题与结论正文')
  const now = new Date().toLocaleString('zh-CN').replace(/\//g, '-')
  if (editing.value.id) {
    const i = rows.value.findIndex((r) => r.id === editing.value.id)
    rows.value[i] = { ...editing.value, visibility: shareEnabled.value ? '分享' : '私有', sharedTo: shareEnabled.value ? editing.value.sharedTo : [], updatedAt: now }
  } else {
    rows.value.unshift({ ...editing.value, id: `K${Date.now()}`, visibility: shareEnabled.value ? '分享' : '私有', source: '本人', auditStatus: '草稿', sharedTo: shareEnabled.value ? editing.value.sharedTo : [], updatedAt: now })
  }
  await safeCall(configApi.save({ key: 'kb.conclusion.log', action: editing.value.id ? 'EDIT' : 'CREATE', title: editing.value.title, sharedTo: shareEnabled.value ? editing.value.sharedTo : [] }))
  ElMessage.success('结论已保存，编辑与分享操作已留痕')
  editDlg.value = false; tableRef.value?.load()
}
async function submitAudit(row) {
  row.auditStatus = '待审核'; row.visibility = '待审核'
  await safeCall(configApi.save({ key: 'kb.conclusion.log', action: 'SUBMIT_AUDIT', id: row.id }))
  ElMessage.success('已提交审核，可在「结论审核」页面处理')
  tableRef.value?.load()
}
async function remove(row) {
  await ElMessageBox.confirm(`确认删除结论「${row.title}」？删除操作会留痕且可查。`, '删除确认', { type: 'warning' })
  rows.value = rows.value.filter((r) => r.id !== row.id)
  await safeCall(configApi.save({ key: 'kb.conclusion.log', action: 'DELETE', id: row.id, title: row.title }))
  ElMessage.success('已删除，删除留痕已记录')
  tableRef.value?.load()
}
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
.source { color:#1668dc; }
</style>
