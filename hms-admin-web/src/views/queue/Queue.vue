<template>
  <div class="page qz">
    <!-- KPI -->
    <div class="qz-kpis">
      <div class="kpi hi">
        <span class="kv">{{ kpi.issued || 0 }}</span>
        <span class="kl">今日取号</span>
      </div>
      <div class="kpi" :class="{ hot: (kpi.waiting || 0) > 0 }">
        <span class="kv">{{ kpi.waiting || 0 }}</span>
        <span class="kl">候检中（最长 {{ longestMin }}′）</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.calling || 0 }}</span>
        <span class="kl">已呼号</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.testing || 0 }}</span>
        <span class="kl">检查中</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.finished || 0 }}</span>
        <span class="kl">已完成</span>
      </div>
      <div class="kpi" :class="{ hot: (kpi.skipped || 0) > 0 }">
        <span class="kv">{{ kpi.skipped || 0 }}</span>
        <span class="kl">已过号</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.avgWaitMin || 0 }}</span>
        <span class="kl">平均候检（分）</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.roomCount || 0 }}</span>
        <span class="kl">检查室窗口</span>
      </div>
    </div>

    <!-- 操作条 -->
    <div class="qz-bar">
      <el-date-picker v-model="date" type="date" value-format="YYYY-MM-DD" placeholder="排队日期"
        style="width:148px" :clearable="false" @change="refreshAll" />
      <el-select v-model="deptCode" placeholder="全部科室" style="width:180px" clearable filterable @change="onDeptChange">
        <el-option v-for="d in depts" :key="d.deptCode" :label="d.deptName + '（' + (d.waiting || 0) + ' 等在检）'" :value="d.deptCode" />
      </el-select>
      <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
        <el-button :icon="Download" @click="exportTab">导出</el-button>
      <el-button :icon="Promotion" type="primary" :disabled="!deptCode" @click="callNext">叫下一位</el-button>
      <el-button :icon="Tickets" :disabled="!deptCode" @click="openIssueDialog">取号</el-button>
      <el-button :icon="FullScreen" @click="openScreenWindow">大屏新窗口</el-button>
      <span class="bar-hint">队列日期 {{ date }}{{ deptCode ? ' · ' : '' }}{{ deptName || '' }}</span>
    </div>

    <el-tabs v-model="tab" class="qz-tabs">
      <!-- ============ 分诊取号 ============ -->
      <el-tab-pane label="分诊取号" name="issue">
        <div class="issue-wrap">
          <div class="dept-side">
            <div class="ds-hd">科室<span>{{ depts.length }}</span></div>
            <div class="ds-list">
              <div v-for="d in deptsSorted" :key="d.deptCode" class="ds-item"
                :class="{ on: d.deptCode === deptCode, busy: (d.waiting || 0) > 0 }" @click="pickDept(d.deptCode)">
                <span class="ds-name">{{ d.deptName }}</span>
                <span class="ds-badge" v-if="(d.waiting || 0) > 0">{{ d.waiting }}</span>
                <span class="ds-badge zero" v-else>0</span>
              </div>
            </div>
          </div>

          <div class="issue-main">
            <div v-if="!deptCode" class="empty-tip">先在左侧选择科室，再给候检人员取号</div>
            <template v-else>
              <div class="im-hd">
                <strong>{{ deptName }}</strong>
                <span class="mute">待入队 {{ persons.length }} 人 · 已取号 {{ tickets.length }} 张</span>
                <el-checkbox v-model="issueForm.priority">标为优先（老人 / 空腹 / 单位批次）</el-checkbox>
                <el-input v-model="issueForm.priorityReason" placeholder="优先原因（可空）" style="width:170px"
                  :disabled="!issueForm.priority" />
                <el-button type="primary" :icon="Plus" :disabled="!selectedPersons.length" @click="issueSelected">
                  取号（{{ selectedPersons.length }}）
                </el-button>
              </div>

              <div class="im-grid">
                <div class="im-panel">
                  <div class="ip-hd">可入队人员（当日登记且在检）</div>
                  <el-table :data="persons" height="100%" size="small" @selection-change="onSelPersons">
                    <el-table-column type="selection" width="40" />
                    <el-table-column label="姓名 / 体检号" min-width="120">
                      <template #default="{ row }">
                        <div class="cell-two">
                          <span class="c1">{{ row.name }}</span>
                          <span class="c2" :title="'手机 ' + (row.phone || '无')">{{ row.peNo }}</span>
                        </div>
                      </template>
                    </el-table-column>
                    <el-table-column label="性别/年龄" width="72">
                      <template #default="{ row }">{{ row.sexName || '-' }} / {{ row.age ?? '-' }}</template>
                    </el-table-column>
                    <el-table-column prop="unitName" label="单位" min-width="110" show-overflow-tooltip />
                    <el-table-column label="" width="54" fixed="right">
                      <template #default="{ row }">
                        <el-button link type="primary" @click="issueOne(row)">取号</el-button>
                      </template>
                    </el-table-column>
                  </el-table>
                </div>

                <div class="im-panel">
                  <div class="ip-hd">
                    <span>本日该科室排队</span>
                    <span class="mute">{{ tickets.length }} 张</span>
                  </div>
                  <el-table :data="tickets" height="100%" size="small">
                    <el-table-column label="票号" width="66">
                      <template #default="{ row }">
                        <div class="cell-two">
                          <span class="c1 mono">{{ row.ticketNo }}</span>
                          <span class="c2">{{ row.roomNo ? row.roomNo + ' 号窗' : '未分配' }}</span>
                        </div>
                      </template>
                    </el-table-column>
                    <el-table-column prop="personName" label="姓名" width="70" />
                    <el-table-column label="优先" width="52">
                      <template #default="{ row }">
                        <el-tag v-if="Number(row.priority) === 1" size="small" type="warning">优先</el-tag>
                        <span v-else class="mute">—</span>
                      </template>
                    </el-table-column>
                    <el-table-column prop="statusText" label="状态" width="72" />
                    <el-table-column label="等待" width="52">
                      <template #default="{ row }">
                        <span v-if="Number(row.status) === 1">{{ Math.max(0, Math.round((row.nowWaitSeconds || 0) / 60)) }}′</span>
                        <span v-else class="mute">—</span>
                      </template>
                    </el-table-column>
                    <el-table-column label="操作" min-width="130" fixed="right">
                      <template #default="{ row }">
                        <el-button v-if="canCall(row)" link type="primary" @click="doCall(row)">呼号</el-button>
                        <el-button v-if="Number(row.status) === 2" link type="primary" @click="doStart(row)">开始</el-button>
                        <el-button v-if="Number(row.status) === 3" link type="success" @click="doFinish(row)">完成</el-button>
                        <el-button v-if="canSkip(row)" link type="warning" @click="doSkip(row)">过号</el-button>
                      </template>
                    </el-table-column>
                  </el-table>
                </div>
              </div>
            </template>
          </div>
        </div>
      </el-tab-pane>

      <!-- ============ 队列看板 ============ -->
      <el-tab-pane label="队列看板" name="board">
        <ProTable ref="tableRef" :columns="columns" :fetch="fetchList" actions :action-width="188"
          storage-key="hms-cols-queue" page-code="/queue" hide-export @load-error="onLoadError">
          <template #toolbar-extra>
            <el-input v-model="keyword" placeholder="票号 / 姓名 / 体检号 / 手机" style="width:240px" clearable
              @keyup.enter="reload" @clear="reload" />
            <el-radio-group v-model="statusFilter" @change="reload">
              <el-radio-button :value="0">全部</el-radio-button>
              <el-radio-button :value="1">候检</el-radio-button>
              <el-radio-button :value="2">已呼号</el-radio-button>
              <el-radio-button :value="3">检查中</el-radio-button>
              <el-radio-button :value="4">已完成</el-radio-button>
              <el-radio-button :value="5">过号</el-radio-button>
            </el-radio-group>
            <el-button :icon="Promotion" type="primary" :disabled="!deptCode" @click="callNext">叫下一位</el-button>
            <el-button :icon="View" @click="openLogs">叫号流水</el-button>
          </template>
          <template #col-ticketNo="{ row }">
            <span class="mono">{{ row.ticketNo }}</span>
            <el-tag v-if="Number(row.priority) === 1" size="small" type="warning" style="margin-left:4px">优先</el-tag>
          </template>
          <template #col-personName="{ row }">
            <span>{{ row.personName }}</span>
            <span class="mute" v-if="row.age"> · {{ row.age }} 岁</span>
          </template>
          <template #col-status="{ row }">
            <el-tag size="small" :type="statusTagType(row.status)">{{ row.statusText }}</el-tag>
          </template>
          <template #col-wait="{ row }">
            <span v-if="Number(row.status) === 1">{{ Math.max(0, Math.round((row.nowWaitSeconds || 0) / 60)) }} 分</span>
            <span v-else-if="row.waitSeconds != null">{{ Math.max(0, Math.round(row.waitSeconds / 60)) }} 分</span>
            <span v-else class="mute">—</span>
          </template>
          <template #actions="{ row }">
            <el-button v-if="canCall(row)" link type="primary" @click="doCall(row)">呼号</el-button>
            <el-button v-if="Number(row.status) === 2" link type="primary" @click="doStart(row)">开始检查</el-button>
            <el-button v-if="Number(row.status) === 3" link type="success" @click="doFinish(row)">完成</el-button>
            <el-button v-if="canSkip(row)" link type="warning" @click="doSkip(row)">过号</el-button>
            <el-button v-if="canCancel(row)" link type="danger" @click="doCancel(row)">取消</el-button>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 叫号大屏 ============ -->
      <el-tab-pane label="叫号大屏" name="screen">
        <div class="screen-wrap">
          <div class="sw-bar">
            <span class="mute">大屏取 {{ date }} {{ deptName || '全部科室' }} 的实时队列（3 秒一帧，推送断了会自动转轮询）</span>
            <el-switch v-model="voice" active-text="语音播报" />
            <el-button :icon="FullScreen" @click="toggleFullscreen">全屏</el-button>
          </div>
          <div class="sw-body" ref="screenHost">
            <ScreenBoard :date="date" :dept-code="deptCode" :voice="voice" />
          </div>
        </div>
      </el-tab-pane>

      <!-- ============ 候检统计 ============ -->
      <el-tab-pane label="候检统计" name="stats">
        <div class="stats-wrap">
          <div class="st-bar">
            <el-date-picker v-model="statRange" type="daterange" value-format="YYYY-MM-DD"
              start-placeholder="开始日期" end-placeholder="结束日期" style="width:260px" @change="loadStats" />
            <el-button :icon="Refresh" @click="loadStats">查询</el-button>
            <span class="mute">合计取号 {{ stats.total?.issued || 0 }} · 完成 {{ stats.total?.finished || 0 }} · 过号 {{ stats.total?.skipped || 0 }} · 平均候检 {{ stats.total?.avgWaitMin || 0 }} 分</span>
          </div>
          <div class="st-grid">
            <div class="st-panel">
              <div class="ip-hd">科室候检与工作量</div>
              <el-table :data="stats.rows || []" height="100%" size="small" show-summary
                :summary-method="statsSummary">
                <el-table-column prop="deptName" label="科室" min-width="120" />
                <el-table-column prop="issued" label="取号" width="76" />
                <el-table-column prop="finished" label="完成" width="76" />
                <el-table-column prop="skipped" label="过号" width="76" />
                <el-table-column prop="avgWaitMin" label="平均候检(分)" width="118" />
                <el-table-column prop="maxWaitMin" label="最长候检(分)" width="118" />
                <el-table-column prop="avgServeMin" label="平均检查(分)" width="118" />
                <el-table-column prop="skipRate" label="过号率%" width="96" />
              </el-table>
            </div>
            <div class="st-panel">
              <div class="ip-hd">近段每日量</div>
              <el-table :data="stats.daily || []" height="100%" size="small">
                <el-table-column prop="date" label="日期" width="120" />
                <el-table-column prop="issued" label="取号" width="80" />
                <el-table-column prop="finished" label="完成" width="80" />
                <el-table-column prop="avgWaitMin" label="平均候检(分)" width="130" />
                <el-table-column label="完成率" min-width="120">
                  <template #default="{ row }">
                    <div class="bar"><i :style="{ width: barPct(row) }"></i></div>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </div>
        </div>
      </el-tab-pane>

      <!-- ============ 检查室窗口 ============ -->
      <el-tab-pane label="检查室窗口" name="rooms">
        <div class="rooms-wrap">
          <div class="rm-bar">
            <el-select v-model="roomDept" placeholder="选择科室" style="width:200px" filterable @change="loadRooms">
              <el-option v-for="d in depts" :key="d.deptCode" :label="d.deptName" :value="d.deptCode" />
            </el-select>
            <el-button :icon="Refresh" @click="loadRooms">刷新</el-button>
            <el-button type="primary" :icon="Plus" :disabled="!roomDept" @click="openRoomDialog(null)">新增窗口</el-button>
            <span class="mute">每个科室默认 1 号检查室；同一科室可加多窗口，叫号时按窗口号分配</span>
          </div>
          <el-table :data="rooms" height="100%" size="small" border>
            <el-table-column prop="deptName" label="科室" min-width="130" />
            <el-table-column prop="roomNo" label="窗口号" width="88" />
            <el-table-column prop="roomName" label="窗口名称" min-width="180" />
            <el-table-column prop="sortNo" label="排序" width="76" />
            <el-table-column label="状态" width="88">
              <template #default="{ row }">
                <el-tag size="small" :type="Number(row.statusFlag) === 1 ? 'success' : 'info'">
                  {{ Number(row.statusFlag) === 1 ? '启用' : '停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="备注" min-width="150" show-overflow-tooltip />
            <el-table-column label="操作" width="100" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openRoomDialog(row)">编辑</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 取号弹窗（无科室选中时从操作条触发，需先选科室） -->
    <el-dialog v-model="issueDialog" title="分诊取号" width="470px">
      <div class="dlg-row">
        <span class="dl">科室</span>
        <el-select v-model="deptCode" placeholder="选择科室" filterable style="width:100%">
          <el-option v-for="d in depts" :key="d.deptCode" :label="d.deptName" :value="d.deptCode" />
        </el-select>
      </div>
      <div class="dlg-row">
        <span class="dl">姓名</span>
        <el-input v-model="issueForm.personName" placeholder="散客可直接填姓名" />
      </div>
      <div class="dlg-row">
        <span class="dl">体检号</span>
        <el-input v-model="issueForm.peNo" placeholder="体检号（已有档案的填这个更准）" />
      </div>
      <div class="dlg-row">
        <span class="dl">优先</span>
        <div class="dlg-line">
          <el-checkbox v-model="issueForm.priority">标为优先</el-checkbox>
          <el-input v-model="issueForm.priorityReason" placeholder="优先原因" style="margin-left:8px" />
        </div>
      </div>
      <template #footer>
        <el-button @click="issueDialog = false">取消</el-button>
        <el-button type="primary" @click="issueByForm">取号</el-button>
      </template>
    </el-dialog>

    <!-- 窗口编辑 -->
    <el-dialog v-model="roomDialog" :title="roomForm.id ? '编辑检查室' : '新增检查室'" width="470px">
      <div class="dlg-row">
        <span class="dl">窗口号</span>
        <el-input v-model="roomForm.roomNo" placeholder="如 1 / 2 / A" :disabled="!!roomForm.id" />
      </div>
      <div class="dlg-row">
        <span class="dl">窗口名称</span>
        <el-input v-model="roomForm.roomName" placeholder="留空自动生成「科室+窗口号」" />
      </div>
      <div class="dlg-row">
        <span class="dl">排序</span>
        <el-input-number v-model="roomForm.sortNo" :min="0" :max="999" style="width:100%" />
      </div>
      <div class="dlg-row">
        <span class="dl">状态</span>
        <el-switch v-model="roomForm.enabled" active-text="启用" inactive-text="停用" />
      </div>
      <div class="dlg-row">
        <span class="dl">备注</span>
        <el-input v-model="roomForm.remark" placeholder="选填" />
      </div>
      <template #footer>
        <el-button @click="roomDialog = false">取消</el-button>
        <el-button type="primary" @click="saveRoom">保存</el-button>
      </template>
    </el-dialog>

    <!-- 叫号流水 -->
    <el-drawer v-model="logDrawer" title="叫号流水" size="560px">
      <el-table :data="logRows" size="small">
        <el-table-column prop="at" label="时间" width="92" />
        <el-table-column prop="ticketNo" label="票号" width="76" />
        <el-table-column prop="action" label="动作" width="88">
          <template #default="{ row }">
            <el-tag size="small" :type="actionTag(row.action)">{{ actionText(row.action) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态变化" width="126">
          <template #default="{ row }">
            <span class="mute">{{ row.fromStatus ?? '—' }} → {{ row.toStatus }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="detail" label="说明" min-width="150" show-overflow-tooltip />
        <el-table-column prop="operator" label="操作人" width="82" />
      </el-table>
      <div class="mute" style="margin-top:8px">共 {{ logTotal }} 条（{{ date }}{{ deptName ? ' · ' + deptName : '' }}）</div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { Refresh, Plus, Promotion, Tickets, FullScreen, View, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import ScreenBoard from '@/components/queue/ScreenBoard.vue'
import { queueApi } from '@/api'

function today() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
}

const route = useRoute()
// 支持从别的页面带日期直达（如预约排期「今日到检」入口）：/queue?date=2026-12-19
const date = ref(/^\d{4}-\d{2}-\d{2}$/.test(String(route.query.date || '')) ? String(route.query.date) : today())
const deptCode = ref('')
const deptName = computed(() => (depts.value.find((d) => d.deptCode === deptCode.value) || {}).deptName || '')
const tab = ref('issue')
const voice = ref(false)
const keyword = ref('')
const statusFilter = ref(0)

const kpi = ref({})
const board = ref({ rows: [] })
const depts = ref([])
const persons = ref([])
const tickets = ref([])
const selectedPersons = ref([])
const rooms = ref([])
const roomDept = ref('')
const stats = ref({ rows: [], daily: [], total: {} })
const statRange = ref([shiftDay(-6, date.value), date.value])
const logDrawer = ref(false)
const logRows = ref([])
const logTotal = ref(0)
const tableRef = ref(null)
/* 顶部「导出」：候诊队列只导当前页 */
function exportTab () {
  if (tableRef.value && tableRef.value.doExport) tableRef.value.doExport()
  else ElMessage.warning('表格还没准备好')
}
const screenHost = ref(null)

const issueForm = reactive({ peNo: '', personName: '', priority: false, priorityReason: '' })
const issueDialog = ref(false)
const roomDialog = ref(false)
const roomForm = reactive({ id: null, roomNo: '', roomName: '', sortNo: 10, enabled: true, remark: '' })

const longestMin = computed(() => Math.max(0, Math.round((kpi.value.longestWaitSec || 0) / 60)))

const deptsSorted = computed(() => {
  const arr = [...(depts.value || [])]
  arr.sort((a, b) => {
    const d = (b.waiting || 0) - (a.waiting || 0)
    return d !== 0 ? d : String(a.deptCode).localeCompare(String(b.deptCode))
  })
  return arr
})

function shiftDay(n, base) {
  const d = base && /^\d{4}-\d{2}-\d{2}$/.test(base) ? new Date(base + 'T00:00:00') : new Date()
  d.setDate(d.getDate() + n)
  const p = (s) => String(s).padStart(2, '0')
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
}

const columns = [
  { prop: 'ticketNo', label: '票号', width: 118 },
  { prop: 'personName', label: '姓名', width: 130 },
  { prop: 'deptName', label: '科室', width: 116 },
  { prop: 'status', label: '状态', width: 96 },
  { prop: 'roomNo', label: '窗口', width: 62 },
  { prop: 'wait', label: '候检', width: 84 },
  { prop: 'issuedAt', label: '取号时间', width: 96 },
  { prop: 'firstCallAt', label: '首呼', width: 92, defaultHidden: true },
  { prop: 'finishAt', label: '完成', width: 92, defaultHidden: true },
  { prop: 'callCount', label: '呼叫次数', width: 92, defaultHidden: true },
  { prop: 'peNo', label: '体检号', width: 140, defaultHidden: true },
  { prop: 'phone', label: '手机号', width: 120, defaultHidden: true },
  { prop: 'priorityReason', label: '优先原因', width: 120, defaultHidden: true },
  { prop: 'operator', label: '操作人', width: 84, defaultHidden: true }
]

// ---------------------------------------------------------------- 数据加载

async function loadKpi() {
  try {
    kpi.value = await queueApi.summary({ date: date.value })
  } catch (e) { /* 概览失败不阻断页面 */ }
}

async function loadBoard() {
  try {
    const b = await queueApi.board({ date: date.value })
    board.value = b || { rows: [] }
    depts.value = b?.rows || []
    if (!roomDept.value && deptCode.value) roomDept.value = deptCode.value
  } catch (e) {
    ElMessage.error('科室队列加载失败：' + (e?.message || e))
  }
}

async function loadPersons() {
  if (!deptCode.value) { persons.value = []; return }
  try {
    const d = await queueApi.persons({ date: date.value, deptCode: deptCode.value })
    persons.value = d?.list || []
  } catch (e) {
    persons.value = []
  }
}

async function loadTickets() {
  if (!deptCode.value) { tickets.value = []; return }
  try {
    const d = await queueApi.list({ date: date.value, deptCode: deptCode.value, page: 1, size: 100 })
    tickets.value = d?.list || []
  } catch (e) {
    tickets.value = []
  }
}

async function refreshAll() {
  await Promise.all([loadKpi(), loadBoard()])
  await Promise.all([loadPersons(), loadTickets()])
  tableRef.value?.load && tableRef.value.load()
}

function onDeptChange() {
  roomDept.value = deptCode.value
  loadPersons()
  loadTickets()
  loadKpi()
  loadBoard()
  tableRef.value?.load && tableRef.value.load()
}

function pickDept(code) {
  deptCode.value = code
  onDeptChange()
}

// ---------------------------------------------------------------- 队列看板

function fetchList(params) {
  return queueApi.list({
    date: date.value,
    deptCode: deptCode.value || undefined,
    status: statusFilter.value || undefined,
    keyword: keyword.value || undefined,
    page: params.page || 1,
    size: params.size || 10
  }).then((d) => ({ list: d?.list || [], total: d?.total || 0 }))
    .catch((e) => {
      ElMessage.error('队列加载失败：' + (e?.message || e))
      return { list: [], total: 0 }
    })
}

function reload() {
  tableRef.value?.load && tableRef.value.load()
}

function onLoadError(e) {
  ElMessage.error('队列加载失败：' + (e?.message || e))
}

// ---------------------------------------------------------------- 取号

function onSelPersons(rows) {
  selectedPersons.value = rows || []
}

async function issueOne(row) {
  await doIssue([row.peNo], row)
}

async function issueSelected() {
  if (!selectedPersons.value.length) return
  await doIssue(selectedPersons.value.map((p) => p.peNo))
}

async function doIssue(peNos, one) {
  if (!deptCode.value) return ElMessage.warning('请先选择科室')
  try {
    const body = {
      date: date.value,
      deptCode: deptCode.value,
      source: 'ONSITE',
      operator: 'admin',
      priority: issueForm.priority ? 1 : undefined,
      priorityReason: issueForm.priorityReason || undefined
    }
    let res
    if (peNos.length === 1) {
      res = await queueApi.issue({ ...body, peNo: peNos[0] })
      const d = res?.data || res
      ElMessage.success(`取号成功：${d.ticketNo}${d.priority ? '（优先）' : ''}，前面还有 ${d.aheadCount} 人`)
    } else {
      res = await queueApi.issueBatch({ ...body, peNos })
      const d = res?.data || res
      const failed = d?.failed || []
      if (failed.length) {
        ElMessage.warning(`取号 ${d.issued} 人成功，${failed.length} 人失败：${failed[0].reason}`)
      } else {
        ElMessage.success(`批量取号成功：${d.issued} 人`)
      }
    }
    selectedPersons.value = []
    await refreshAll()
  } catch (e) {
    ElMessage.error('取号失败：' + (e?.message || e))
  }
}

function openIssueDialog() {
  if (!deptCode.value) return ElMessage.warning('请先选择科室')
  issueForm.peNo = ''
  issueForm.personName = ''
  issueDialog.value = true
}

async function issueByForm() {
  if (!deptCode.value) return ElMessage.warning('请先选择科室')
  if (!issueForm.peNo && !issueForm.personName) return ElMessage.warning('请填写体检号或姓名')
  try {
    await queueApi.issue({
      date: date.value,
      deptCode: deptCode.value,
      peNo: issueForm.peNo || undefined,
      personName: issueForm.personName || undefined,
      priority: issueForm.priority ? 1 : undefined,
      priorityReason: issueForm.priorityReason || undefined,
      source: 'ONSITE',
      operator: 'admin'
    })
    ElMessage.success('取号成功')
    issueDialog.value = false
    await refreshAll()
  } catch (e) {
    ElMessage.error('取号失败：' + (e?.message || e))
  }
}

// ---------------------------------------------------------------- 叫号动作

function canCall(row) {
  const st = Number(row.status)
  return st === 1 || st === 5
}
function canSkip(row) {
  const st = Number(row.status)
  return st === 1 || st === 2
}
function canCancel(row) {
  const st = Number(row.status)
  return st === 1 || st === 2 || st === 5
}

function statusTagType(st) {
  const s = Number(st)
  if (s === 1) return 'warning'
  if (s === 2) return 'primary'
  if (s === 3) return ''
  if (s === 4) return 'success'
  if (s === 5) return 'danger'
  return 'info'
}

async function doCall(row) {
  try {
    const res = await queueApi.call({ id: row.id, roomNo: row.roomNo || undefined, operator: 'admin' })
    const d = res?.data || res
    ElMessage.success(`已呼号 ${d.ticketNo} ${d.personName} → ${d.roomName}`)
    await refreshAll()
  } catch (e) {
    ElMessage.error('呼号失败：' + (e?.message || e))
  }
}

async function doStart(row) {
  try {
    await queueApi.start({ id: row.id, operator: 'admin' })
    ElMessage.success('已开始检查')
    await refreshAll()
  } catch (e) {
    ElMessage.error('操作失败：' + (e?.message || e))
  }
}

async function doFinish(row) {
  try {
    await queueApi.finish({ id: row.id, operator: 'admin' })
    ElMessage.success('已完成')
    await refreshAll()
  } catch (e) {
    ElMessage.error('操作失败：' + (e?.message || e))
  }
}

async function doSkip(row) {
  try {
    await ElMessageBox.confirm(`确认把 ${row.ticketNo} ${row.personName} 记为过号？过号后可回叫。`, '过号确认',
      { confirmButtonText: '记为过号', cancelButtonText: '取消', type: 'warning' })
  } catch (e) { return }
  try {
    await queueApi.skip({ id: row.id, reason: '分诊台过号', operator: 'admin' })
    ElMessage.success('已记过号，可在看板里回叫')
    await refreshAll()
  } catch (e) {
    ElMessage.error('过号失败：' + (e?.message || e))
  }
}

async function doCancel(row) {
  try {
    await ElMessageBox.confirm(`确认取消 ${row.ticketNo} ${row.personName} 的排队？`, '取消排队',
      { confirmButtonText: '取消排队', cancelButtonText: '关闭', type: 'warning' })
  } catch (e) { return }
  try {
    await queueApi.cancel({ id: row.id, operator: 'admin' })
    ElMessage.success('已取消')
    await refreshAll()
  } catch (e) {
    ElMessage.error('取消失败：' + (e?.message || e))
  }
}

async function callNext() {
  if (!deptCode.value) return ElMessage.warning('请先选择科室再叫号')
  try {
    const res = await queueApi.next({ date: date.value, deptCode: deptCode.value, operator: 'admin' })
    const d = res?.data || res
    ElMessage.success(`请 ${d.personName}（${d.ticketNo}）到 ${d.roomName}`)
    if (voice.value) speak(d.voice)
    await refreshAll()
  } catch (e) {
    ElMessage.warning(e?.message || '当前没有等待中的人员')
  }
}

function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    u.rate = 0.95
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
  } catch (e) { /* 无语音能力时忽略 */ }
}

// ---------------------------------------------------------------- 大屏

function openScreenWindow() {
  const q = new URLSearchParams({ date: date.value })
  if (deptCode.value) q.set('dept', deptCode.value)
  if (voice.value) q.set('voice', '1')
  window.open('/queue-screen?' + q.toString(), '_blank')
}

function toggleFullscreen() {
  const el = screenHost.value
  if (!el) return
  if (!document.fullscreenElement) {
    el.requestFullscreen && el.requestFullscreen().catch(() => ElMessage.warning('当前浏览器不允许全屏'))
  } else {
    document.exitFullscreen && document.exitFullscreen()
  }
}

// ---------------------------------------------------------------- 统计

async function loadStats() {
  try {
    const r = statRange.value || []
    const d = await queueApi.stats({ dateFrom: r[0], dateTo: r[1], deptCode: deptCode.value || undefined })
    const rows = (d?.rows || []).map((x) => ({
      ...x,
      issued: Number(x.issued || 0),
      finished: Number(x.finished || 0),
      skipped: Number(x.skipped || 0),
      avgWaitMin: Number(x.avgWaitMin || 0),
      maxWaitMin: Number(x.maxWaitMin || 0),
      avgServeMin: Number(x.avgServeMin || 0),
      skipRate: Number(x.skipRate || 0)
    }))
    // 后端单日时 daily 返回对象，多日返回数组，这里统一成数组
    const dailyRaw = d?.daily
    const daily = (Array.isArray(dailyRaw) ? dailyRaw : dailyRaw ? [dailyRaw] : []).map((x) => ({
      date: x.date,
      issued: Number(x.issued || 0),
      finished: Number(x.finished || 0),
      avgWaitMin: Number(x.avgWaitMin || 0)
    }))
    stats.value = { rows, daily, total: d?.total || {} }
  } catch (e) {
    stats.value = { rows: [], daily: [], total: {} }
    ElMessage.error('统计加载失败：' + (e?.message || e))
  }
}

function barPct(row) {
  const issued = Number(row.issued || 0)
  const fin = Number(row.finished || 0)
  if (!issued) return '0%'
  return Math.min(100, Math.round((fin * 100) / issued)) + '%'
}

function statsSummary({ columns, data }) {
  const out = []
  columns.forEach((c, i) => {
    if (i === 0) { out[i] = '合计'; return }
    if (['issued', 'finished', 'skipped'].includes(c.property)) {
      out[i] = data.reduce((s, r) => s + Number(r[c.property] || 0), 0)
    } else if (c.property === 'avgWaitMin' || c.property === 'maxWaitMin' || c.property === 'avgServeMin') {
      const arr = data.map((r) => Number(r[c.property] || 0)).filter((n) => n > 0)
      out[i] = arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : 0
    } else {
      out[i] = ''
    }
  })
  return out
}

// ---------------------------------------------------------------- 检查室窗口

async function loadRooms() {
  try {
    const d = await queueApi.rooms({ deptCode: roomDept.value || undefined })
    rooms.value = d?.list || []
  } catch (e) {
    ElMessage.error('窗口加载失败：' + (e?.message || e))
  }
}

function openRoomDialog(row) {
  if (!roomDept.value && !row) return ElMessage.warning('请先选择科室')
  roomForm.id = row?.id || null
  roomForm.roomNo = row?.roomNo || ''
  roomForm.roomName = row?.roomName || ''
  roomForm.sortNo = row?.sortNo ?? 10
  roomForm.enabled = Number(row?.statusFlag ?? 1) === 1
  roomForm.remark = row?.remark || ''
  roomDialog.value = true
}

async function saveRoom() {
  if (!roomForm.roomNo) return ElMessage.warning('请填写窗口号')
  try {
    await queueApi.saveRoom({
      id: roomForm.id || undefined,
      deptCode: roomDept.value,
      roomNo: roomForm.roomNo,
      roomName: roomForm.roomName || undefined,
      sortNo: roomForm.sortNo,
      statusFlag: roomForm.enabled ? 1 : 0,
      remark: roomForm.remark || undefined
    })
    ElMessage.success('已保存')
    roomDialog.value = false
    await loadRooms()
    await loadBoard()
    await loadKpi()
  } catch (e) {
    ElMessage.error('保存失败：' + (e?.message || e))
  }
}

// ---------------------------------------------------------------- 流水

const ACTION_TEXT = {
  ISSUE: '取号', CALL: '呼号', START: '开始检查', FINISH: '完成', SKIP: '过号', RECALL: '过号回叫', CANCEL: '取消'
}

function actionText(a) {
  return ACTION_TEXT[a] || a
}

function actionTag(a) {
  if (a === 'ISSUE') return 'info'
  if (a === 'CALL' || a === 'RECALL') return 'primary'
  if (a === 'START') return ''
  if (a === 'FINISH') return 'success'
  if (a === 'SKIP') return 'warning'
  return 'danger'
}

async function openLogs() {
  logDrawer.value = true
  try {
    const d = await queueApi.logs({ date: date.value, deptCode: deptCode.value || undefined, page: 1, size: 200 })
    logRows.value = d?.list || []
    logTotal.value = d?.total || 0
  } catch (e) {
    logRows.value = []
    logTotal.value = 0
  }
}

// ---------------------------------------------------------------- 初始化

onMounted(async () => {
  await loadBoard()
  if (depts.value.length && !deptCode.value) {
    // 默认选第一个有候检的科室，没有就选第一个
    const busy = depts.value.find((d) => Number(d.waiting) > 0)
    pickDept((busy || depts.value[0]).deptCode)
  }
  loadStats()
  nextTick(() => loadRooms())
})
</script>

<style scoped>
.qz { display: flex; flex-direction: column; gap: 10px; height: 100%; }
.qz-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 8px; }
.qz-kpis .kpi {
  background: #fff; border: 1px solid #eef1f3; border-radius: 10px; padding: 8px 12px;
  display: flex; flex-direction: column; gap: 1px;
}
.qz-kpis .kpi.hi { background: #f0fdfa; border-color: #ccfbf1; }
.qz-kpis .kpi.hot { background: #fff7ed; border-color: #fed7aa; }
.qz-kpis .kv { font-size: 21px; font-weight: 700; color: #0f172a; line-height: 1.2; }
.qz-kpis .kpi.hi .kv { color: #0f766e; }
.qz-kpis .kpi.hot .kv { color: #b45309; }
.qz-kpis .kl { font-size: 11.5px; color: #6b7280; white-space: nowrap; }

.qz-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.qz-bar > * { flex: 0 0 auto; }
.bar-hint { font-size: 12px; color: #9ca3af; }

.qz-tabs { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.qz-tabs :deep(.el-tabs__content) { flex: 1; min-height: 0; }
.qz-tabs :deep(.el-tab-pane) { height: 100%; }

/* 分诊取号 */
.issue-wrap { display: flex; gap: 10px; height: 100%; min-height: 0; }
.dept-side {
  width: 190px; flex: 0 0 190px; background: #fff; border: 1px solid #eef1f3; border-radius: 10px;
  display: flex; flex-direction: column; overflow: hidden;
}
.ds-hd {
  padding: 8px 12px; font-size: 12.5px; color: #374151; border-bottom: 1px solid #f1f5f9;
  display: flex; justify-content: space-between;
}
.ds-hd span { color: #9ca3af; }
.ds-list { flex: 1; overflow: auto; padding: 4px; }
.ds-item {
  display: flex; align-items: center; gap: 6px; padding: 6px 9px; border-radius: 8px;
  font-size: 13px; color: #374151; cursor: pointer;
}
.ds-item:hover { background: #f8fafb; }
.ds-item.on { background: #ecfdf5; color: #0f766e; font-weight: 600; }
.ds-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ds-badge {
  min-width: 20px; text-align: center; font-size: 11px; padding: 1px 5px; border-radius: 9px;
  background: #0f766e; color: #fff;
}
.ds-badge.zero { background: #f1f5f9; color: #9ca3af; }

.issue-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.empty-tip {
  flex: 1; display: flex; align-items: center; justify-content: center;
  color: #9ca3af; font-size: 13px; background: #fff; border: 1px dashed #e5e7eb; border-radius: 10px;
}
.im-hd { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.im-hd strong { font-size: 14px; color: #111827; }
.im-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 10px; }
.im-panel {
  background: #fff; border: 1px solid #eef1f3; border-radius: 10px;
  display: flex; flex-direction: column; overflow: hidden; min-height: 0;
}
.ip-hd {
  padding: 7px 12px; font-size: 12.5px; color: #374151; border-bottom: 1px solid #f1f5f9;
  display: flex; justify-content: space-between; align-items: center;
}
.im-panel :deep(.el-table) { flex: 1; }

/* 大屏 */
.screen-wrap { display: flex; flex-direction: column; gap: 8px; height: 100%; min-height: 0; }
.sw-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.sw-bar :deep(.el-switch__label) { white-space: nowrap; }
.sw-body { flex: 1; min-height: 420px; }

/* 统计 */
.stats-wrap { display: flex; flex-direction: column; gap: 8px; height: 100%; min-height: 0; }
.st-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.st-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 10px; }
.st-panel {
  background: #fff; border: 1px solid #eef1f3; border-radius: 10px;
  display: flex; flex-direction: column; overflow: hidden; min-height: 0;
}
.st-panel :deep(.el-table) { flex: 1; }
.bar { height: 8px; background: #f1f5f9; border-radius: 4px; overflow: hidden; }
.bar i { display: block; height: 100%; background: #0f766e; }

/* 检查室 */
.rooms-wrap { display: flex; flex-direction: column; gap: 8px; height: 100%; min-height: 0; }
.rm-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.rooms-wrap :deep(.el-table) { flex: 1; }

.dlg-row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.dlg-row .dl { width: 62px; flex: 0 0 62px; font-size: 12.5px; color: #6b7280; }
.dlg-line { display: flex; align-items: center; width: 100%; }

.mono { font-family: ui-monospace, Consolas, monospace; }
.cell-two { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; }
.cell-two .c1 { font-size: 12.5px; color: #111827; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cell-two .c2 { font-size: 11px; color: #9ca3af; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mute { color: #9ca3af; font-size: 12px; }

@media (max-width: 1200px) {
  .dept-side { width: 158px; flex-basis: 158px; }
}
</style>
