<template>
  <div class="page">
    <el-alert type="info" :closable="false" show-icon class="mb12"
      :title="`知识库维护 · ${title}（V2.0 二级菜单）`"
      description="按院区权限过滤，只返回当前用户院区可见的数据；沿用分院独享与全院共享配置。父菜单为「知识库维护」，二级为体检项目、组合项目、套餐维护。" />

    <ProTable ref="tableRef" :columns="columns" :fetch="fetchRows" :page-code="`kb-${type}`" :actions="true" :action-width="150">
      <template #toolbar>
        <el-select v-model="campus" clearable placeholder="按院区权限过滤" style="width:180px" @change="tableRef?.load()">
          <el-option label="总院区" value="总院" /><el-option label="东院区" value="东院" /><el-option label="西院区" value="西院" />
        </el-select>
        <el-button type="primary" @click="openEdit()">新增{{ title }}</el-button>
        <el-tag type="info">当前可见 {{ totalCount }} 条</el-tag>
      </template>
      <template #col-examType="s">{{ examTypeName(s.row.examType) }}</template>
      <template #col-shareScopeName="s">
        <el-tag :type="s.row.shareScope === 1 ? 'warning' : 'success'" size="small">{{ s.row.shareScopeName }}</el-tag>
      </template>
      <template #actions="s">
        <el-button link type="primary" size="small" @click="openEdit(s.row)">编辑</el-button>
      </template>
    </ProTable>

    <el-dialog v-model="editDlg" :title="`${editForm.id ? '编辑' : '新增'}${title}`" width="520px">
      <el-form label-width="110px">
        <el-form-item label="名称"><el-input v-model="editForm.name" /></el-form-item>
        <el-form-item label="体检类型">
          <el-select v-model="editForm.examType" style="width:100%">
            <el-option v-for="t in examTypes" :key="t.itemCode" :label="t.itemName" :value="t.itemCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="价格(¥)"><el-input-number v-model="editForm.price" :min="0" :precision="2" /></el-form-item>
        <el-form-item label="共享范围">
          <el-radio-group v-model="editForm.shareScope">
            <el-radio :value="2">全院共享</el-radio>
            <el-radio :value="1">分院独享</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="所属院区">
          <el-select v-model="editForm.campusName" style="width:100%">
            <el-option label="总院" value="总院" /><el-option label="东院" value="东院" /><el-option label="西院" value="西院" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="type !== 'exam-items'" label="包含项编码">
          <el-input v-model="editForm.children" placeholder="逗号分隔，如 ITEM-001,ITEM-002" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDlg = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { v2Api, v2Try, logAction, demoExamTypes, demoKb } from '@/utils/v2'

const props = defineProps({
  type: { type: String, required: true },
  title: { type: String, required: true }
})
const PAGE = `kb-${props.type}`
const tableRef = ref()
const campus = ref('')
const totalCount = ref(0)
const examTypes = ref(demoExamTypes)
const columns = [
  { prop: 'id', label: '编码', minWidth: 140 },
  { prop: 'name', label: '名称', minWidth: 170, search: true },
  { prop: 'examType', label: '体检类型', width: 130 },
  ...(props.type !== 'exam-items' ? [{ prop: 'includeCodes', label: '包含项', minWidth: 180 }] : []),
  { prop: 'price', label: '价格(¥)', width: 110 },
  { prop: 'shareScopeName', label: '共享范围', width: 120 },
  { prop: 'campusName', label: '院区', width: 100 }
]
const examTypeName = (c) => examTypes.value.find((t) => t.itemCode === c)?.itemName || c || '-'

const apiOf = () => props.type === 'exam-items' ? v2Api.kbExamItems : props.type === 'combo-items' ? v2Api.kbComboItems : v2Api.kbPackages
const demoOf = () => props.type === 'exam-items' ? demoKb.examItems : props.type === 'combo-items' ? demoKb.comboItems : demoKb.packages

async function fetchRows(params = {}) {
  const remote = await v2Try(apiOf()(campus.value || undefined), demoOf())
  // el-table 把 children 视为树形子节点，字符串 children 会触发 WeakMap 异常；统一改名 includeCodes
  const normalize = (list) => list.map((r) => {
    const { children, ...rest } = r
    return { ...rest, includeCodes: children ?? r.includeCodes ?? '' }
  })
  let rows = Array.isArray(remote) && remote.length ? normalize(remote) : normalize(demoOf())
  // 前端再按院区权限收窄：全院共享始终可见，分院独享仅本区可见
  if (campus.value) rows = rows.filter((r) => Number(r.shareScope) === 2 || r.campusName === campus.value)
  const ignore = new Set(['pageNum', 'pageSize', 'orderBy', 'orderType', '_t'])
  rows = rows.filter((r) => Object.keys(params).every((k) => {
    if (ignore.has(k)) return true
    const v = params[k]
    if (v === '' || v == null || Array.isArray(v)) return true
    return String(r[k] ?? '').includes(String(v))
  }))
  totalCount.value = rows.length
  const pn = Number(params.pageNum) || 1
  const ps = Number(params.pageSize) || 10
  return { list: rows.slice((pn - 1) * ps, pn * ps), total: rows.length }
}

const editDlg = ref(false)
const editForm = reactive({ id: '', name: '', examType: 'HEALTH', price: 0, shareScope: 2, campusName: '总院', children: '' })
function openEdit(row) {
  Object.assign(editForm, row ? {
    id: row.id, name: row.name, examType: row.examType || 'HEALTH',
    price: Number(row.price) || 0, shareScope: Number(row.shareScope) || 2,
    campusName: row.campusName || '总院', children: row.includeCodes || ''
  } : { id: '', name: '', examType: 'HEALTH', price: 0, shareScope: 2, campusName: '总院', children: '' })
  editDlg.value = true
}
async function save() {
  if (!editForm.name) return ElMessage.warning('请填写名称')
  const data = { type: props.type, code: editForm.id || '', name: editForm.name, examType: editForm.examType,
    price: editForm.price, shareScope: editForm.shareScope, campusName: editForm.campusName, children: editForm.children }
  await v2Try(v2Api.kbSave(data), {})
  logAction(PAGE, 'kb.save', `保存${props.title}：${editForm.name}`)
  ElMessage.success(`${props.title}已保存（按院区权限过滤）`)
  editDlg.value = false
  tableRef.value?.load()
}
onMounted(async () => {
  examTypes.value = await v2Try(v2Api.examTypes(), demoExamTypes)
  logAction(PAGE, 'page.open', `打开知识库维护-${props.title}`)
})
</script>
<style scoped lang="scss">
.mb12 { margin-bottom:12px; }
</style>
