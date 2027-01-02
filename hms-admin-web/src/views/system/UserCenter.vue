<template>
  <div class="page uc">
    <!-- KPI -->
    <div class="uc-kpis">
      <div class="kpi hi">
        <span class="kv">{{ kpi.users || 0 }}</span>
        <span class="kl">账号总数</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.activeUsers || 0 }}</span>
        <span class="kl">启用中</span>
      </div>
      <div class="kpi" :class="{ hot: (kpi.lockedUsers || 0) > 0 }">
        <span class="kv">{{ kpi.lockedUsers || 0 }}</span>
        <span class="kl">锁定中</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.roles || 0 }}</span>
        <span class="kl">角色</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.menus || 0 }}</span>
        <span class="kl">功能点</span>
      </div>
      <div class="kpi" :class="{ hot: (kpi.noRoleUsers || 0) > 0 }">
        <span class="kv">{{ kpi.noRoleUsers || 0 }}</span>
        <span class="kl">未分配角色</span>
      </div>
    </div>

    <div v-if="myScope" class="uc-mine">
      <span class="um-label">我的数据范围</span>
      <span class="um-val" :class="{ danger: myScope.denied }">{{ myScopeText }}</span>
      <span v-if="myScope.anonymous" class="um-hint">当前无登录上下文，按不限制处理</span>
      <span v-else class="um-hint">仅影响院区/科室隔离与内容级别，不影响账号本身权限</span>
    </div>

    <el-tabs v-model="tab" class="uc-tabs">
      <!-- ============ 用户管理 ============ -->
      <el-tab-pane label="用户管理" name="user">
        <div class="uc-bar">
          <el-input v-model="uKeyword" placeholder="账号 / 姓名 / 手机 / 工号" style="width:210px" clearable
            @keyup.enter="reloadUser" @clear="reloadUser" />
          <el-select v-model="uStatus" placeholder="全部状态" style="width:120px" clearable @change="reloadUser">
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
          <el-select v-model="uRoleId" placeholder="全部角色" style="width:150px" clearable filterable @change="reloadUser">
            <el-option v-for="r in roles" :key="r.id" :label="r.roleName" :value="r.id" />
          </el-select>
          <el-button type="primary" :icon="Plus" @click="openUser()">新建用户</el-button>
          <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
        <el-button :icon="Download" @click="exportTab('user')">导出</el-button>
        </div>

        <ProTable ref="uTable" :columns="uColumns" :fetch="fetchUser" actions :action-width="150"
          storage-key="hms-cols-system-user-v3" page-code="/system/user" hide-export>
          <template #col-username="{ row }">
            <div class="u-cell">
              <span class="u-name">{{ row.username }}</span>
              <span class="u-sub">{{ row.realName || '—' }}</span>
            </div>
          </template>
          <template #col-orgName="{ row }">
            <div class="u-cell">
              <span class="u-name">{{ row.campusName || '—' }}</span>
              <span class="u-sub">{{ row.deptName || '全院' }}</span>
            </div>
          </template>
          <template #col-status="{ row }">
            <el-tag v-if="row.locked" type="danger" size="small">锁定</el-tag>
            <el-tag v-else-if="row.status === 1" type="success" size="small">启用</el-tag>
            <el-tag v-else type="info" size="small" effect="plain">停用</el-tag>
          </template>
          <template #col-roleNames="{ row }">
            <span v-if="row.roleNames">{{ row.roleNames }}</span>
            <span v-else class="muted">未分配</span>
          </template>
          <template #col-scopeCount="{ row }">
            <span :class="{ muted: !row.scopeCount }">{{ row.scopeCount || 0 }} 条</span>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" size="small" @click="openUser(row)">编辑</el-button>
            <el-button link type="primary" size="small" @click="resetPwd(row)">重置密码</el-button>
            <el-dropdown trigger="click" @command="c => onUserCmd(c, row)">
              <el-button link type="info" size="small" :icon="MoreFilled" />
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-if="row.locked" command="unlock">解锁</el-dropdown-item>
                  <el-dropdown-item command="status">{{ row.status === 1 ? '停用账号' : '启用账号' }}</el-dropdown-item>
                  <el-dropdown-item command="del" divided>删除用户</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 角色管理 ============ -->
      <el-tab-pane label="角色管理" name="role">
        <div class="uc-bar">
          <el-input v-model="rKeyword" placeholder="角色编码 / 名称" style="width:190px" clearable @input="loadRoles" />
          <el-button type="primary" :icon="Plus" @click="openRole()">新建角色</el-button>
          <span class="bar-hint">角色决定「能看到哪些菜单/功能点」，用户可多角色叠加</span>
        </div>
        <el-table :data="roles" size="small" border class="role-table" v-loading="roleLoading">
          <el-table-column prop="roleCode" label="角色编码" width="122">
            <template #default="{ row }"><span class="mono">{{ row.roleCode }}</span></template>
          </el-table-column>
          <el-table-column prop="roleName" label="角色名称" min-width="146">
            <template #default="{ row }">
              {{ row.roleName }}
              <el-tag v-if="row.builtIn" size="small" effect="plain" style="margin-left:6px">内置</el-tag>
              <em v-if="row.roleType === 2" class="rt-ent">企业</em>
            </template>
          </el-table-column>
          <el-table-column label="用户数" width="58" align="right">
            <template #default="{ row }">{{ row.userCount || 0 }}</template>
          </el-table-column>
          <el-table-column label="功能点" width="62" align="right">
            <template #default="{ row }">{{ row.menuCount || 0 }}</template>
          </el-table-column>
          <el-table-column label="状态" width="64" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small"
                :effect="row.status === 1 ? 'dark' : 'plain'">{{ row.status === 1 ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openAuth(row)">授权</el-button>
              <el-button link type="primary" size="small" @click="openRole(row)">编辑</el-button>
              <el-dropdown trigger="click" @command="c => onRoleCmd(c, row)">
                <el-button link type="info" size="small" :icon="MoreFilled" />
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="del" :disabled="row.builtIn">删除角色</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- ============ 数据权限 ============ -->
      <el-tab-pane label="数据权限" name="scope">
        <div class="uc-bar">
          <el-input v-model="sKeyword" placeholder="账号 / 姓名" style="width:190px" clearable
            @keyup.enter="reloadScope" @clear="reloadScope" />
          <el-select v-model="sScopeType" placeholder="全部范围" style="width:130px" clearable @change="reloadScope">
            <el-option v-for="t in dict.scopeTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
          <el-select v-model="sExpire" placeholder="全部状态" style="width:130px" clearable @change="reloadScope">
            <el-option label="有效" :value="2" />
            <el-option label="已过期" :value="1" />
          </el-select>
          <el-button :icon="Refresh" @click="reloadScope">刷新</el-button>
        <el-button :icon="Download" @click="exportTab('scope')">导出</el-button>
          <span class="bar-hint">数据级别：完整查看 / 仅项目结果 / 不可查看；范围：全院 / 指定院区 / 指定科室</span>
        </div>
        <ProTable ref="sTable" :columns="sColumns" :fetch="fetchScope" actions :action-width="80"
          storage-key="hms-cols-system-scope-v3" page-code="/system/data-scope" hide-export>
          <template #col-username="{ row }">
            <div class="u-cell">
              <span class="u-name">{{ row.username }}</span>
              <span class="u-sub">{{ row.realName || '—' }}</span>
            </div>
          </template>
          <template #col-roleNames="{ row }">
            <span v-if="row.roleNames">{{ row.roleNames }}</span>
            <span v-else class="muted">未分配</span>
          </template>
          <template #col-dataLevelName="{ row }">
            <el-tag :type="row.dataLevel === 1 ? 'success' : (row.dataLevel === 2 ? 'warning' : 'danger')"
              size="small" effect="plain">{{ row.dataLevelName }}</el-tag>
          </template>
          <template #col-scopeTypeName="{ row }">
            <span>{{ row.scopeTypeName }}</span>
            <el-tag v-if="row.expired" type="info" size="small" effect="plain" style="margin-left:4px">已过期</el-tag>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" size="small" @click="openScope(row)">配置</el-button>
          </template>
        </ProTable>
      </el-tab-pane>
    </el-tabs>

    <!-- ============ 用户抽屉 ============ -->
    <el-drawer v-model="userDrawer" :title="userForm.id ? '编辑用户' : '新建用户'" size="520px" destroy-on-close>
      <el-form :model="userForm" label-width="96px" class="uc-form">
        <el-form-item label="登录账号" required>
          <el-input v-model="userForm.username" :disabled="!!userForm.id" placeholder="3-32 位字母/数字/_ . @ -" />
        </el-form-item>
        <el-form-item label="姓名" required>
          <el-input v-model="userForm.realName" placeholder="真实姓名" />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model="userForm.phone" placeholder="用于短信通知与报告交付" />
        </el-form-item>
        <el-form-item label="工号">
          <el-input v-model="userForm.jobNo" placeholder="院内工号，可空" />
        </el-form-item>
        <el-form-item label="用户类型">
          <el-radio-group v-model="userForm.userType" :disabled="!!userForm.id">
            <el-radio :value="1">院内</el-radio>
            <el-radio :value="2">企业</el-radio>
            <el-radio :value="3">客户</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="所属院区">
          <el-select v-model="userForm.campusId" placeholder="不选表示全院" clearable filterable style="width:100%">
            <el-option v-for="c in campusList" :key="c.id" :label="c.campusName" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属科室">
          <el-select v-model="userForm.deptId" placeholder="不选表示不限科室" clearable filterable style="width:100%">
            <el-option v-for="d in deptList" :key="d.id" :label="d.deptName" :value="d.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="折扣权限">
          <el-input-number v-model="userForm.maxDiscountRate" :min="0" :max="100" :step="5" :precision="2"
            controls-position="right" style="width:130px" />
          <span class="form-hint">最低可打到 % 折</span>
        </el-form-item>
        <el-form-item label="角色" required>
          <el-select v-model="userForm.roleIds" multiple collapse-tags collapse-tags-tooltip
            placeholder="至少选择一个角色" style="width:100%">
            <el-option v-for="r in roles" :key="r.id" :label="r.roleName + '（' + r.roleCode + '）'" :value="r.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="初始密码" v-if="!userForm.id">
          <el-input v-model="userForm.password" placeholder="留空默认 123456" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="userForm.status" :active-value="1" :inactive-value="0"
            active-text="启用" inactive-text="停用" />
        </el-form-item>
        <el-alert type="info" :closable="false" show-icon
          title="数据权限（可查看哪些院区/科室的体检数据）在「数据权限」页签单独配置" />
      </el-form>
      <template #footer>
        <el-button @click="userDrawer = false">取消</el-button>
        <el-button type="primary" :loading="userBusy" @click="saveUser">保存</el-button>
      </template>
    </el-drawer>

    <!-- ============ 角色抽屉 ============ -->
    <el-drawer v-model="roleDrawer" :title="roleForm.id ? '编辑角色' : '新建角色'" size="440px" destroy-on-close>
      <el-form :model="roleForm" label-width="88px">
        <el-form-item label="角色编码" required>
          <el-input v-model="roleForm.roleCode" :disabled="roleForm.builtIn"
            placeholder="如 QC_DOCTOR，字母数字下划线" />
        </el-form-item>
        <el-form-item label="角色名称" required>
          <el-input v-model="roleForm.roleName" placeholder="如 质控医生" />
        </el-form-item>
        <el-form-item label="角色类型">
          <el-radio-group v-model="roleForm.roleType" :disabled="roleForm.builtIn">
            <el-radio :value="1">院内</el-radio>
            <el-radio :value="2">企业</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="roleForm.status" :active-value="1" :inactive-value="0"
            active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="roleDrawer = false">取消</el-button>
        <el-button type="primary" :loading="roleBusy" @click="saveRole">保存</el-button>
      </template>
    </el-drawer>

    <!-- ============ 授权抽屉 ============ -->
    <el-drawer v-model="authDrawer" :title="'功能授权 · ' + (authRole.roleName || '')" size="440px" destroy-on-close>
      <div class="auth-hd">
        <span>勾选该角色可见的菜单与功能点</span>
        <div>
          <el-button link type="primary" size="small" @click="checkAllAuth(true)">全选</el-button>
          <el-button link type="primary" size="small" @click="checkAllAuth(false)">清空</el-button>
        </div>
      </div>
      <el-tree ref="authTree" :data="menuTree" show-checkbox node-key="id" default-expand-all
        :props="{ label: 'menuName', children: 'children' }" class="auth-tree">
        <template #default="{ data }">
          <span class="auth-node">
            {{ data.menuName }}
            <em class="auth-code">{{ data.menuCode }}</em>
          </span>
        </template>
      </el-tree>
      <template #footer>
        <span class="auth-cnt">已选 {{ authCount }} 个功能点</span>
        <el-button @click="authDrawer = false">取消</el-button>
        <el-button type="primary" :loading="authBusy" @click="saveAuth">保存授权</el-button>
      </template>
    </el-drawer>

    <!-- ============ 数据权限抽屉 ============ -->
    <el-drawer v-model="scopeDrawer" :title="'数据权限 · ' + (scopeUser.realName || '')" size="720px" destroy-on-close>
      <div class="scope-tip">
        数据级别决定「看到什么内容」（完整查看 / 仅项目结果 / 不可查看），范围决定「看到哪些人的数据」；
        临时授权可设置起止时间，到期自动失效。
      </div>
      <el-table :data="scopeRows" size="small" border class="scope-table">
        <el-table-column label="数据级别" width="130">
          <template #default="{ row }">
            <el-select v-model="row.dataLevel" size="small" style="width:100%">
              <el-option v-for="t in dict.dataLevels" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="范围类型" width="118">
          <template #default="{ row }">
            <el-select v-model="row.scopeType" size="small" style="width:100%" @change="row.scopeIds = []">
              <el-option v-for="t in dict.scopeTypes" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="范围" min-width="150">
          <template #default="{ row }">
            <span v-if="row.scopeType === 1" class="muted">全院</span>
            <el-select v-else v-model="row.scopeIds" multiple collapse-tags collapse-tags-tooltip size="small"
              :placeholder="row.scopeType === 2 ? '选择院区' : '选择科室'" style="width:100%">
              <el-option v-for="c in (row.scopeType === 2 ? campusList : deptList)" :key="c.id"
                :label="row.scopeType === 2 ? c.campusName : c.deptName" :value="c.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="生效时间" width="160">
          <template #default="{ row }">
            <el-date-picker v-model="row.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss"
              placeholder="不限" size="small" style="width:100%" />
          </template>
        </el-table-column>
        <el-table-column label="失效时间" width="160">
          <template #default="{ row }">
            <el-date-picker v-model="row.endTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss"
              placeholder="不限" size="small" style="width:100%" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="60" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="scopeRows.splice($index, 1)">删</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-button :icon="Plus" size="small" class="scope-add" @click="addScopeRow">加一条权限</el-button>
      <template #footer>
        <el-button @click="scopeDrawer = false">取消</el-button>
        <el-button type="primary" :loading="scopeBusy" @click="saveScope">保存（整体覆盖）</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, ref, computed, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, MoreFilled, Download } from '@element-plus/icons-vue'
import ProTable from '@/components/ProTable.vue'
import { systemApi } from '@/api'

const tab = ref('user')
const kpi = ref({})
const roles = ref([])
const menuTree = ref([])
const dict = ref({ dataLevels: [], scopeTypes: [], roles: [] })
const campusList = ref([])
const deptList = ref([])

// ---------- 用户 ----------
const uTable = ref()
/* 顶部「导出」：用户管理 / 数据权限各一个，只导当前页 */
function exportTab (which) {
  const t = which === 'scope' ? sTable.value : uTable.value
  if (t && t.doExport) t.doExport()
  else ElMessage.warning('表格还没准备好')
}
const uKeyword = ref('')
const uStatus = ref('')
const uRoleId = ref('')
const uColumns = [
  { prop: 'username', label: '账号 / 姓名', width: 138 },
  { prop: 'roleNames', label: '角色', minWidth: 96, showOverflowTooltip: true },
  { prop: 'status', label: '状态', width: 78, align: 'center' },
  { prop: 'scopeCount', label: '数据权限', width: 106, align: 'right' },
  { prop: 'orgName', label: '归属', width: 108, defaultHidden: true },
  { prop: 'phone', label: '手机号', width: 110, defaultHidden: true },
  { prop: 'jobNo', label: '工号', width: 84, defaultHidden: true },
  { prop: 'createdAt', label: '创建时间', width: 150, defaultHidden: true }
]

async function fetchUser(params) {
  const r = await systemApi.userPage({
    keyword: uKeyword.value || undefined,
    status: uStatus.value === '' ? undefined : uStatus.value,
    roleId: uRoleId.value || undefined,
    page: params.page,
    size: params.size
  })
  return { list: r?.list || [], total: r?.total || 0 }
}
function reloadUser() { uTable.value?.load() }

// ---------- 数据权限 ----------
const sTable = ref()
const sKeyword = ref('')
const sScopeType = ref('')
const sExpire = ref('')
const sColumns = [
  { prop: 'username', label: '账号 / 姓名', width: 138 },
  { prop: 'roleNames', label: '角色', minWidth: 96, showOverflowTooltip: true },
  { prop: 'dataLevelName', label: '数据级别', width: 86, align: 'center' },
  { prop: 'scopeTypeName', label: '范围', width: 108 },
  { prop: 'scopeCount', label: '授权条数', width: 78, align: 'right', defaultHidden: true },
  { prop: 'endTime', label: '最近到期', width: 108, defaultHidden: true }
]
async function fetchScope(params) {
  const r = await systemApi.scopePage({
    keyword: sKeyword.value || undefined,
    scopeType: sScopeType.value || undefined,
    expireState: sExpire.value || undefined,
    page: params.page,
    size: params.size
  })
  return { list: r?.list || [], total: r?.total || 0 }
}
function reloadScope() { sTable.value?.load() }

// ---------- 公共加载 ----------
async function loadKpi() {
  try { kpi.value = (await systemApi.overview()) || {} } catch (e) { kpi.value = {} }
}
async function loadRoles() {
  roleLoading.value = true
  try {
    roles.value = (await systemApi.roleList({ keyword: rKeyword.value || undefined })) || []
  } finally { roleLoading.value = false }
}
async function loadRefs() {
  try { campusList.value = (await systemApi.campus()) || [] } catch (e) { campusList.value = [] }
  try { deptList.value = (await systemApi.dept()) || [] } catch (e) { deptList.value = [] }
  try { dict.value = (await systemApi.dict()) || { dataLevels: [], scopeTypes: [] } } catch (e) { /* 忽略 */ }
  try { menuTree.value = (await systemApi.menuTree()) || [] } catch (e) { menuTree.value = [] }
}

function refreshAll() {
  loadKpi(); loadRoles(); reloadUser(); reloadScope(); loadMyScope()
}

// ---------- 我的数据范围（执行层实际生效值） ----------
const myScope = ref(null)
const LEVEL_TEXT = { 1: '完整查看', 2: '仅项目结果', 3: '不可查看' }
const myScopeText = computed(() => {
  const s = myScope.value
  if (!s) return '—'
  const lv = LEVEL_TEXT[Number(s.dataLevel)] || '完整查看'
  if (s.denied) return `${lv} · 全部数据不可见`
  const ids = s.campusIds || []
  const depts = s.deptNames || []
  if (Number(s.scopeType) === 2 && ids.length) {
    const names = ids.map((id) => campusList.value.find((c) => String(c.id) === String(id))?.campusName || String(id))
    return `${lv} · 院区：${names.join('、')}`
  }
  if (Number(s.scopeType) === 3 && depts.length) return `${lv} · 科室：${depts.join('、')}`
  return `${lv} · 全院`
})
async function loadMyScope() {
  try { myScope.value = await systemApi.scopeEffective() } catch (e) { myScope.value = null }
}

// ---------- 用户抽屉 ----------
const userDrawer = ref(false)
const userBusy = ref(false)
const userForm = ref({})
function openUser(row) {
  if (row) {
    userForm.value = {
      id: row.id, username: row.username, realName: row.realName, phone: row.phone || '',
      jobNo: row.jobNo || '', userType: row.userType || 1, campusId: row.campusId || null,
      deptId: row.deptId || null, maxDiscountRate: Number(row.maxDiscountRate ?? 100),
      roleIds: String(row.roleIds || '').split(',').filter(Boolean).map((v) => Number(v)),
      status: row.status ?? 1, password: ''
    }
  } else {
    userForm.value = {
      id: null, username: '', realName: '', phone: '', jobNo: '', userType: 1,
      campusId: campusList.value[0]?.id || null, deptId: null, maxDiscountRate: 100,
      roleIds: [], status: 1, password: ''
    }
  }
  userDrawer.value = true
}
async function saveUser() {
  const f = userForm.value
  if (!f.username || !f.realName) return ElMessage.warning('请填写登录账号与姓名')
  if (!f.roleIds || !f.roleIds.length) return ElMessage.warning('请至少选择一个角色')
  userBusy.value = true
  try {
    if (f.id) {
      await systemApi.userUpdate(f.id, {
        realName: f.realName, phone: f.phone, jobNo: f.jobNo, campusId: f.campusId, deptId: f.deptId,
        maxDiscountRate: f.maxDiscountRate, status: f.status, roleIds: f.roleIds
      })
      ElMessage.success('用户已更新')
    } else {
      await systemApi.userCreate({
        username: f.username, realName: f.realName, phone: f.phone, jobNo: f.jobNo,
        userType: f.userType, campusId: f.campusId, deptId: f.deptId,
        maxDiscountRate: f.maxDiscountRate, roleIds: f.roleIds, status: f.status,
        password: f.password || undefined
      })
      ElMessage.success('用户已创建，初始密码 ' + (f.password || '123456'))
    }
    userDrawer.value = false
    refreshAll()
  } catch (e) { /* 拦截器已提示 */ } finally { userBusy.value = false }
}

async function resetPwd(row) {
  try {
    const { value } = await ElMessageBox.prompt(
      '将重置「' + row.realName + '（' + row.username + '）」的登录密码，并清零失败次数与锁定状态。',
      '重置密码',
      { inputPlaceholder: '留空则重置为 123456', inputValue: '', confirmButtonText: '确认重置' }
    )
    await systemApi.userResetPwd(row.id, value || '')
    ElMessage.success('密码已重置为 ' + (value || '123456'))
  } catch (e) { /* 取消或已提示 */ }
}

async function toggleStatus(row) {
  const next = row.status === 1 ? 0 : 1
  try {
    await ElMessageBox.confirm(
      (next === 1 ? '启用' : '停用') + '账号「' + row.realName + '」？' + (next === 0 ? '停用后该账号无法登录。' : ''),
      next === 1 ? '启用账号' : '停用账号', { confirmButtonText: next === 1 ? '启用' : '停用' }
    )
    await systemApi.userStatus(row.id, next)
    ElMessage.success(next === 1 ? '已启用' : '已停用')
    refreshAll()
  } catch (e) { /* 取消 */ }
}

async function unlock(row) {
  await systemApi.userUnlock(row.id)
  ElMessage.success('已解锁')
  refreshAll()
}

function onUserCmd(cmd, row) {
  if (cmd === 'unlock') return unlock(row)
  if (cmd === 'status') return toggleStatus(row)
  if (cmd === 'del') return delUser(row)
}

async function delUser(row) {
  try {
    await ElMessageBox.confirm('删除用户「' + row.realName + '（' + row.username + '）」？删除后该账号无法登录，历史操作日志保留。',
      '删除用户', { confirmButtonText: '删除' })
    await systemApi.userDelete(row.id)
    ElMessage.success('已删除')
    refreshAll()
  } catch (e) { /* 取消或已提示 */ }
}

// ---------- 角色 ----------
const rKeyword = ref('')
const roleLoading = ref(false)
const roleDrawer = ref(false)
const roleBusy = ref(false)
const roleForm = ref({})
function openRole(row) {
  roleForm.value = row
    ? { id: row.id, roleCode: row.roleCode, roleName: row.roleName, roleType: row.roleType, status: row.status, builtIn: row.builtIn }
    : { id: null, roleCode: '', roleName: '', roleType: 1, status: 1, builtIn: false }
  roleDrawer.value = true
}
async function saveRole() {
  const f = roleForm.value
  if (!f.roleCode || !f.roleName) return ElMessage.warning('请填写角色编码与名称')
  roleBusy.value = true
  try {
    if (f.id) {
      await systemApi.roleUpdate(f.id, { roleCode: f.roleCode, roleName: f.roleName, status: f.status })
      ElMessage.success('角色已更新')
    } else {
      await systemApi.roleCreate({ roleCode: f.roleCode, roleName: f.roleName, roleType: f.roleType, status: f.status })
      ElMessage.success('角色已创建，请继续为其授权')
    }
    roleDrawer.value = false
    refreshAll()
  } catch (e) { /* 拦截器已提示 */ } finally { roleBusy.value = false }
}
async function delRole(row) {
  try {
    await ElMessageBox.confirm('删除角色「' + row.roleName + '」？该角色的功能授权会一并清除。', '删除角色',
      { confirmButtonText: '删除' })
    await systemApi.roleDelete(row.id)
    ElMessage.success('已删除')
    refreshAll()
  } catch (e) { /* 取消或已提示 */ }
}

function onRoleCmd(cmd, row) {
  if (cmd === 'del') return delRole(row)
}

// ---------- 授权抽屉 ----------
const authDrawer = ref(false)
const authBusy = ref(false)
const authTree = ref()
const authRole = ref({})
const authCount = ref(0)
async function openAuth(row) {
  authRole.value = row
  authDrawer.value = true
  const detail = await systemApi.roleDetail(row.id)
  await nextTick()
  authTree.value?.setCheckedKeys([])
  const ids = (detail?.menuIds || []).map((v) => Number(v))
  // 只勾叶子，父节点由树自动半选；父级编码无需重复勾选
  const leafIds = ids.filter((id) => !hasChild(id))
  authTree.value?.setCheckedKeys(leafIds)
  authCount.value = ids.length
}
function hasChild(id) {
  let found = false
  const walk = (arr) => {
    for (const n of arr) {
      if (n.id === id) { found = (n.children || []).length > 0; return }
      if (n.children?.length) walk(n.children)
    }
  }
  walk(menuTree.value)
  return found
}
function checkAllAuth(val) {
  const all = []
  const walk = (arr) => arr.forEach((n) => { if (n.children?.length) walk(n.children); else all.push(n.id) })
  walk(menuTree.value)
  authTree.value?.setCheckedKeys(val ? all : [])
  authCount.value = val ? all.length : 0
}
async function saveAuth() {
  const checked = authTree.value?.getCheckedKeys() || []
  const half = authTree.value?.getHalfCheckedKeys() || []
  authBusy.value = true
  try {
    await systemApi.roleSaveMenus(authRole.value.id, [...half, ...checked])
    ElMessage.success('授权已保存，相关用户下次登录生效')
    authDrawer.value = false
    loadRoles(); loadKpi()
  } catch (e) { /* 拦截器已提示 */ } finally { authBusy.value = false }
}

// ---------- 数据权限抽屉 ----------
const scopeDrawer = ref(false)
const scopeBusy = ref(false)
const scopeUser = ref({})
const scopeRows = ref([])
function addScopeRow() {
  scopeRows.value.push({ dataLevel: 1, scopeType: 1, scopeIds: [], startTime: null, endTime: null })
}
async function openScope(row) {
  scopeUser.value = { userId: row.userId, realName: row.realName }
  const list = (await systemApi.scopeOfUser(row.userId)) || []
  scopeRows.value = list.map((s) => ({
    dataLevel: Number(s.dataLevel) || 1,
    scopeType: Number(s.scopeType) || 1,
    scopeIds: String(s.scopeIds || '').split(',').filter(Boolean).map((v) => Number(v)),
    startTime: s.startTime || null,
    endTime: s.endTime || null
  }))
  if (!scopeRows.value.length) addScopeRow()
  scopeDrawer.value = true
}
async function saveScope() {
  for (const r of scopeRows.value) {
    if (r.scopeType !== 1 && (!r.scopeIds || !r.scopeIds.length)) {
      return ElMessage.warning('指定院区/科室时请选择具体范围')
    }
  }
  scopeBusy.value = true
  try {
    await systemApi.scopeSave(scopeUser.value.userId, scopeRows.value)
    ElMessage.success('数据权限已保存，相关用户下次登录生效')
    scopeDrawer.value = false
    reloadScope(); loadKpi()
  } catch (e) { /* 拦截器已提示 */ } finally { scopeBusy.value = false }
}

onMounted(async () => {
  await loadRefs()
  loadKpi()
  loadRoles()
  loadMyScope()
})
</script>

<style scoped>
.uc { display: flex; flex-direction: column; gap: 10px; --el-color-primary: #0f766e; }
.uc-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; }
.uc-kpis .kpi { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; }
.uc-kpis .kv { font-size: 20px; font-weight: 700; color: #111827; line-height: 1.2; }
.uc-kpis .kl { font-size: 11.5px; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.uc-kpis .kpi.hi { border-color: #0f766e55; background: #f2fbf9; }
.uc-kpis .kpi.hi .kv { color: #0f766e; }
.uc-kpis .kpi.hot { border-color: #dd4a3a44; background: #fef4f3; }
.uc-kpis .kpi.hot .kv { color: #dd4a3a; }
.uc-mine { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 7px 10px; border: 1px dashed #0f766e55; border-radius: 8px; background: #f7fbfa; }
.uc-mine .um-label { font-size: 11.5px; font-weight: 600; color: #0f766e; }
.uc-mine .um-val { font-size: 12px; font-weight: 600; color: #111827; }
.uc-mine .um-val.danger { color: #dd4a3a; }
.uc-mine .um-hint { font-size: 11px; color: #9ca3af; }
.uc-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.bar-hint { font-size: 11.5px; color: #9ca3af; }
.role-table { width: 100%; }
.rt-ent { font-style: normal; font-size: 10.5px; color: #0f766e; background: #eef7f5; border-radius: 4px; padding: 0 4px; margin-left: 4px; vertical-align: 1px; }
.auth-hd { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: #6b7280; padding-bottom: 6px; }
.auth-tree { height: calc(100vh - 210px); overflow: auto; }
.auth-node { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; }
.auth-code { font-style: normal; font-size: 10.5px; color: #9ca3af; }
.auth-cnt { font-size: 12px; color: #6b7280; margin-right: 10px; }
.scope-tip { font-size: 12px; color: #6b7280; background: #f9fafb; border: 1px solid #eef2f7; border-radius: 8px; padding: 8px 10px; margin-bottom: 8px; line-height: 1.6; }
.scope-add { margin-top: 8px; }
.form-hint { font-size: 11.5px; color: #9ca3af; margin-left: 8px; }
.muted { color: #9ca3af; }
.u-cell { display: flex; flex-direction: column; gap: 1px; line-height: 1.35; min-width: 0; }
.u-name { font-size: 13px; color: #111827; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.u-sub { font-size: 11px; color: #9ca3af; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mono { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; }
</style>
