<template>
  <MdShell class="op-page" title="操作人员">
    <template #tags>
      <el-tag type="info" size="small" effect="plain">主数据·操作人员</el-tag>
      <el-tag type="info" size="small" effect="plain">共 {{ total }} 条</el-tag>
    </template>
    <template #sub>工号全局唯一；权限默认按角色带入，可按需增减；可检科室支持多选</template>
    <template #actions>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增操作人员</el-button>
      <el-button :icon="Refresh" @click="load">刷新</el-button>
    </template>

    <div class="md-card">
      <ProTable ref="tableRef" :columns="columns" :fetch="fetchRows" :actions="true" :action-width="200"
        row-key="operatorId" page-code="md-operator" storage-key="md-cols-operator" :page-size="20"
        @selection-change="v => selected = v" @export="exportCsv">
        <template #toolbar>
          <span class="tb-tip"><b v-if="selected.length" class="sel-count">已选 {{ selected.length }} 条 · </b>单击列头筛选、点列头排序图标切换排序；列头徽标可单个清除</span>
        </template>
        <template #col-passwordText="{ row }">
          <span v-if="Number(row.passwordSet) === 1" class="pwd-mask">******</span>
          <span v-else class="text-muted">未设置</span>
        </template>
        <template #col-roleName="{ row }">
          <el-tag size="small" effect="plain">{{ row.roleName || '-' }}</el-tag>
        </template>
        <template #col-discountText="{ row }">
          <el-tag v-if="Number(row.discountFlag) === 1" type="warning" size="small" effect="plain">最高 {{ fmtRate(row.discountRate) }}%</el-tag>
          <span v-else class="text-muted">无</span>
        </template>
        <template #col-signatureText="{ row }">
          <img v-if="isImg(row.signature)" :src="row.signature" class="sig-img" alt="签名" />
          <span v-else-if="row.signature" class="sig-text">{{ row.signature }}</span>
          <span v-else class="text-muted">-</span>
        </template>
        <template #col-statusText="{ row }">
          <el-tag :type="Number(row.statusFlag) === 1 ? 'success' : 'info'" size="small">{{ row.statusText }}</el-tag>
        </template>
        <template #actions="{ row }">
          <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
          <el-button link :type="Number(row.statusFlag) === 1 ? 'warning' : 'success'" size="small"
            @click="toggleStatus(row)">{{ Number(row.statusFlag) === 1 ? '停用' : '启用' }}</el-button>
          <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
        </template>
      </ProTable>
    </div>

    <el-drawer v-model="dlg" :title="editing ? '编辑操作人员' : '新增操作人员'" size="min(760px, 94vw)"
      :close-on-click-modal="false" class="md-drawer" @closed="dlg = false">
      <el-form :model="form" label-position="top" size="default" class="md-drawer-form">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="工号" required>
              <el-input v-model="form.operatorCode" maxlength="32" placeholder="如：OP0001" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="姓名" required>
              <el-input v-model="form.operatorName" maxlength="64" placeholder="操作人员姓名" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="手机号">
              <el-input v-model="form.phone" maxlength="11" placeholder="11 位手机号" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="密码">
              <el-input v-model="form.password" type="password" show-password maxlength="32"
                :placeholder="editing ? '留空则不修改密码' : '6-32 位登录密码'" autocomplete="new-password" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="角色" required>
              <el-select v-model="form.roleCode" style="width:100%" placeholder="请选择角色" @change="onRoleChange">
                <el-option v-for="r in options.roles" :key="r.roleCode" :label="r.roleName" :value="r.roleCode" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="体检科室">
              <el-select v-model="form.examDeptCode" clearable filterable style="width:100%" placeholder="请选择体检科室">
                <el-option v-for="d in options.examDepts" :key="d.code" :label="d.name" :value="d.code" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="权限">
              <el-select v-model="form.permissionCodes" multiple collapse-tags collapse-tags-tooltip filterable
                style="width:100%" placeholder="选择角色后自动带入，可按需增减">
                <el-option v-for="p in options.permissions" :key="p.code" :label="`${p.name}（${p.code}）`" :value="p.code" />
              </el-select>
              <div class="hint">已选 {{ form.permissionCodes.length }} 项；切换角色会自动带入该角色默认权限</div>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="可检科室">
              <div class="dept-pick">
                <el-select v-model="form.inspectDeptCodes" multiple filterable clearable collapse-tags
                  collapse-tags-tooltip :max-collapse-tags="4" style="flex:1" placeholder="可选择多个可检科室（可复选）">
                  <template #header>
                    <div class="sel-all-bar">
                      <el-checkbox :model-value="inspectAllChecked" :indeterminate="inspectPartChecked"
                        @change="toggleAllInspect">全选（{{ options.examDepts.length }} 个科室）</el-checkbox>
                      <el-button link size="small" :disabled="!form.inspectDeptCodes.length" @click="form.inspectDeptCodes = []">清空</el-button>
                    </div>
                  </template>
                  <el-option v-for="d in options.examDepts" :key="d.code" :label="d.name" :value="d.code" />
                </el-select>
                <el-button size="small" :icon="Select" @click="selectAllInspect">全选</el-button>
                <el-button size="small" :disabled="!form.inspectDeptCodes.length" @click="form.inspectDeptCodes = []">清空</el-button>
              </div>
              <div class="hint">已选 {{ form.inspectDeptCodes.length }} / {{ options.examDepts.length }} 个科室；可下拉复选，或点「全选」一次选中全部</div>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="签名">
              <div class="sig-box">
                <img v-if="isImg(form.signature)" :src="form.signature" class="sig-preview" alt="签名预览" />
                <el-input v-else v-model="form.signature" maxlength="64" placeholder="可填写签名文字，或点击右侧上传签名图片" style="flex:1" />
                <input ref="sigInput" type="file" accept="image/*" style="display:none" @change="onSigFile" />
                <el-button size="small" @click="sigInput?.click()">上传签名图片</el-button>
                <el-button v-if="form.signature" size="small" @click="form.signature = ''">清除</el-button>
              </div>
              <div class="hint">支持文字签名或上传图片（≤200KB，自动压缩存储为 dataURL）</div>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="折扣权限">
              <div class="discount-line">
                <el-switch v-model="form.discountFlag" :active-value="1" :inactive-value="0" />
                <el-input-number v-model="form.discountRate" :min="0" :max="100" :precision="2" :step="1"
                  :disabled="form.discountFlag !== 1" controls-position="right" style="width:120px" />
                <span class="text-muted">%</span>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="排序号">
              <el-input-number v-model="form.sortNo" :min="0" :max="99999" controls-position="right" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-switch v-model="form.statusFlag" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-drawer>
  </MdShell>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Select } from '@element-plus/icons-vue'
import { operatorApi } from '@/utils/md'
import MdShell from '@/components/md/MdShell.vue'
import ProTable from '@/components/ProTable.vue'

const tableRef = ref()
const selected = ref([])
const total = ref(0)
const saving = ref(false)
const dlg = ref(false)
const editing = ref(false)
const sigInput = ref(null)
const options = reactive({ roles: [], permissions: [], rolePermissions: {}, examDepts: [] })
const form = reactive({
  operatorId: '', operatorCode: '', operatorName: '', phone: '', password: '', roleCode: '', permissionCodes: [],
  examDeptCode: '', inspectDeptCodes: [], signature: '', discountFlag: 0, discountRate: 100,
  statusFlag: 1, sortNo: 10, remark: ''
})

// 列定义：密码/折扣/签名/状态用派生文本列，保证「单击列头筛选」的值域可读（1/0 不出现在筛选里）
const columns = [
  { prop: 'operatorCode', label: '工号', width: 100 },
  { prop: 'operatorName', label: '姓名', width: 100 },
  { prop: 'phoneText', label: '手机号', width: 130 },
  { prop: 'passwordText', label: '密码', width: 100, align: 'center' },
  { prop: 'roleName', label: '角色', width: 120 },
  { prop: 'permText', label: '权限', minWidth: 220 },
  { prop: 'examDeptName', label: '体检科室', width: 120 },
  { prop: 'inspectText', label: '可检科室', minWidth: 160 },
  { prop: 'discountText', label: '折扣权限', width: 120, align: 'center' },
  { prop: 'signatureText', label: '签名', width: 100, align: 'center' },
  { prop: 'statusText', label: '状态', width: 86, align: 'center' }
]

const permMap = computed(() => Object.fromEntries((options.permissions || []).map((p) => [p.code, p.name])))
// 可检科室多选：全选 / 半选状态
const allDeptCodes = computed(() => (options.examDepts || []).map((d) => d.code))
const inspectAllChecked = computed(() => allDeptCodes.value.length > 0 && form.inspectDeptCodes.length === allDeptCodes.value.length)
const inspectPartChecked = computed(() => form.inspectDeptCodes.length > 0 && form.inspectDeptCodes.length < allDeptCodes.value.length)
function selectAllInspect() { form.inspectDeptCodes = [...allDeptCodes.value] }
function toggleAllInspect(checked) { form.inspectDeptCodes = checked ? [...allDeptCodes.value] : [] }
const isImg = (v) => typeof v === 'string' && v.startsWith('data:image')
const fmtRate = (v) => Number(v ?? 100).toFixed(0)
function permSummary(row) {
  const codes = String(row.permissionCodes || '').split(',').filter(Boolean)
  if (!codes.length) return '-'
  const names = codes.map((c) => permMap.value[c] || c)
  return names.length > 3 ? `${names.slice(0, 3).join('、')} 等 ${names.length} 项` : names.join('、')
}

async function loadOptions() {
  try {
    const d = await operatorApi.options() || {}
    options.roles = d.roles || []
    options.permissions = d.permissions || []
    options.rolePermissions = d.rolePermissions || {}
    options.examDepts = d.examDepts || []
  } catch (e) {
    ElMessage.error(e?.message || '下拉选项加载失败')
  }
}

// 行派生字段：列头筛选读的是这些文本列，筛选条件同时翻译成后端参数（keyword/roleCode/examDeptCode/statusFlag）
function decorate(r) {
  // 表格列不支持 overflow tooltip，这里直接把长文本压成「前2项 等N项」，保证单行不换行
  const codes = String(r.permissionCodes || '').split(',').filter(Boolean)
  const pNames = codes.map((c) => permMap.value[c] || c)
  const permText = !pNames.length ? '-'
    : (pNames.length > 2 ? `${pNames.slice(0, 2).join('、')} 等${pNames.length}项` : pNames.join('、'))
  const depts = String(r.inspectDeptNames || '').split(',').filter(Boolean)
  const inspectText = !depts.length ? '-'
    : (depts.length > 2 ? `${depts.slice(0, 2).join('、')} 等${depts.length}个` : depts.join('、'))
  return {
    ...r,
    phoneText: r.phone || '-',
    passwordText: Number(r.passwordSet) === 1 ? '已设置' : '未设置',
    permText,
    examDeptName: r.examDeptName || '-',
    inspectText,
    discountText: Number(r.discountFlag) === 1 ? `最高 ${fmtRate(r.discountRate)}%` : '无',
    signatureText: r.signature ? (isImg(r.signature) ? '图片签名' : r.signature) : '-',
    statusText: Number(r.statusFlag) === 1 ? '启用' : '停用'
  }
}
async function fetchRows(p = {}) {
  const f = p.filters || {}
  const kw = f.operatorName || f.operatorCode || f.phoneText || f.permText || ''
  const roleCode = f.roleName
    ? (options.roles.find((r) => r.roleName === f.roleName)?.roleCode)
    : undefined
  const examDeptCode = f.examDeptName
    ? (options.examDepts.find((d) => d.name === f.examDeptName)?.code)
    : undefined
  const statusFlag = f.statusText === '启用' ? '1' : f.statusText === '停用' ? '0' : undefined
  try {
    const d = await operatorApi.page({
      current: p.pageNum || 1, size: p.pageSize || 20,
      keyword: kw || undefined, roleCode, examDeptCode, statusFlag
    }) || {}
    total.value = Number(d.total || 0)
    return { list: (d.records || []).map(decorate), total: total.value }
  } catch (e) {
    total.value = 0
    ElMessage.error(e?.message || '操作人员加载失败')
    return { list: [], total: 0 }
  }
}
function load() { tableRef.value?.load() }

// 导出当前页（列头筛选生效后的行）
function exportCsv() {
  const rows = tableRef.value?.rows || []
  if (!rows.length) return ElMessage.warning('当前页没有可导出的数据')
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'
  const csv = '\ufeff' + [
    columns.map((c) => esc(c.label)).join(','),
    ...rows.map((r) => columns.map((c) => esc(r[c.prop])).join(','))
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = '操作人员主数据.csv'
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function resetForm() {
  Object.assign(form, {
    operatorId: '', operatorCode: '', operatorName: '', phone: '', password: '', roleCode: '', permissionCodes: [],
    examDeptCode: '', inspectDeptCodes: [], signature: '', discountFlag: 0, discountRate: 100,
    statusFlag: 1, sortNo: 10, remark: ''
  })
}
function openCreate() { editing.value = false; resetForm(); dlg.value = true }
async function openEdit(row) {
  editing.value = true
  resetForm()
  let d = row
  try { d = await operatorApi.detail(row.operatorId) || row } catch (e) { /* 使用行数据兜底 */ }
  Object.assign(form, {
    operatorId: d.operatorId,
    operatorCode: d.operatorCode || '',
    operatorName: d.operatorName || '',
    phone: d.phone || '',
    password: '',
    roleCode: d.roleCode || '',
    permissionCodes: String(d.permissionCodes || '').split(',').filter(Boolean),
    examDeptCode: d.examDeptCode || '',
    inspectDeptCodes: String(d.inspectDeptCodes || '').split(',').filter(Boolean),
    signature: d.signature || '',
    discountFlag: Number(d.discountFlag || 0),
    discountRate: Number(d.discountRate ?? 100),
    statusFlag: Number(d.statusFlag ?? 1),
    sortNo: Number(d.sortNo ?? 10),
    remark: d.remark || ''
  })
  dlg.value = true
}
function onRoleChange(roleCode) {
  const defaults = options.rolePermissions?.[roleCode] || []
  form.permissionCodes = [...defaults]
  if (roleCode) ElMessage.success(`已按角色带入 ${defaults.length} 项默认权限，可继续调整`)
}

function onSigFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) { ElMessage.warning('请选择图片文件'); return }
  if (file.size > 200 * 1024) { ElMessage.warning('签名图片不能超过 200KB'); return }
  const reader = new FileReader()
  reader.onload = () => { form.signature = String(reader.result || '') }
  reader.onerror = () => ElMessage.error('签名图片读取失败')
  reader.readAsDataURL(file)
}

async function submit() {
  if (!form.operatorCode.trim()) return ElMessage.warning('请填写工号')
  if (!form.operatorName.trim()) return ElMessage.warning('请填写姓名')
  if (form.phone && !/^1[3-9]\d{9}$/.test(form.phone.trim())) return ElMessage.warning('手机号格式不正确（11 位手机号）')
  if (form.password && (form.password.length < 6 || form.password.length > 32)) return ElMessage.warning('密码长度应为 6-32 位')
  if (!form.roleCode) return ElMessage.warning('请选择角色')
  if (form.discountFlag === 1 && (form.discountRate < 0 || form.discountRate > 100)) return ElMessage.warning('最高折扣率范围为 0-100')
  saving.value = true
  try {
    await operatorApi.save({
      operatorId: form.operatorId || undefined,
      operatorCode: form.operatorCode.trim(),
      operatorName: form.operatorName.trim(),
      phone: (form.phone || '').trim(),
      password: form.password || '',
      roleCode: form.roleCode,
      permissionCodes: form.permissionCodes,
      examDeptCode: form.examDeptCode || '',
      inspectDeptCodes: form.inspectDeptCodes,
      signature: form.signature || '',
      discountFlag: form.discountFlag,
      discountRate: form.discountRate,
      statusFlag: form.statusFlag,
      sortNo: form.sortNo,
      remark: form.remark
    })
    ElMessage.success(editing.value ? '操作人员已更新' : '操作人员已新增')
    dlg.value = false
    await load()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally { saving.value = false }
}

async function toggleStatus(row) {
  const flag = Number(row.statusFlag) === 1 ? 0 : 1
  try {
    await operatorApi.status(row.operatorId, flag)
    ElMessage.success(flag === 1 ? '已启用' : '已停用')
    await load()
  } catch (e) { ElMessage.error(e?.message || '操作失败') }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`确认删除操作人员「${row.operatorName}（${row.operatorCode}）」？`, '删除确认',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
    await operatorApi.remove(row.operatorId)
    ElMessage.success('已删除')
    await load()
  } catch (e) {
    if (e !== 'cancel' && e?.message && !String(e.message).includes('取消')) ElMessage.error(e?.message || '删除失败')
  }
}

onMounted(async () => {
  await loadOptions()
})
</script>

<style scoped lang="scss">
.op-page :deep(.pro-table .toolbar) { padding: 0 0 10px; margin-bottom: 8px; background: transparent; border-radius: 0; }
.op-page :deep(.pro-table .active-filters) { padding: 0 0 10px; margin-bottom: 8px; background: transparent; border-radius: 0; }
.op-page :deep(.pro-table .pager) { padding: 10px 0 0; background: transparent; border-radius: 0; }
.sel-count { color: #1668dc; font-weight: 600; }
.text-muted { color: #9ca3af; }
.hint { font-size: 11px; color: #9ca3af; line-height: 1.5; margin-top: 2px; }
.sig-img { height: 28px; max-width: 84px; object-fit: contain; vertical-align: middle; }
.sig-text { font-family: 'Kaiti SC', 'STKaiti', cursive; font-size: 15px; color: #1f2937; }
.sig-box { display: flex; align-items: center; gap: 8px; width: 100%; }
.sig-preview { height: 46px; max-width: 200px; border: 1px dashed #dcdfe6; border-radius: 4px; object-fit: contain; background: #fff; }
.discount-line { display: flex; align-items: center; gap: 8px; }
.dept-pick { display: flex; align-items: center; gap: 8px; width: 100%; }
.sel-all-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 12px 6px; border-bottom: 1px solid #f0f2f5; }
.pwd-mask { font-family: Consolas, monospace; letter-spacing: 2px; color: #374151; }
.md-drawer-form :deep(.el-form-item) { margin-bottom: 14px; }
.md-drawer-form :deep(.el-form-item__label) { font-size: 12px; color: #4b5563; padding-bottom: 4px; line-height: 1.4; }
</style>
