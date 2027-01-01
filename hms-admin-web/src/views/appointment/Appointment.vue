<template>
  <div class="page apm">
    <!-- KPI：当日预约状态分布 + 号源使用率 -->
    <div class="apm-kpis">
      <div class="kpi hi">
        <span class="kv">{{ kpi.booked }}</span>
        <span class="kl">待检（{{ kpi.date }}）</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.checked }}</span>
        <span class="kl">已到检</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.noshow }}</span>
        <span class="kl">爽约</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.cancel }}</span>
        <span class="kl">已取消</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.rate }}%</span>
        <span class="kl">号源使用率（{{ kpi.used }}/{{ kpi.capacity }}）</span>
      </div>
      <div class="kpi" :class="{ hot: kpi.overdue > 0 }">
        <span class="kv">{{ kpi.overdue }}</span>
        <span class="kl">逾期未到检</span>
      </div>
    </div>

    <!-- 日期条 + 未来 7 天负载 -->
    <div class="apm-bar">
      <el-button-group>
        <el-button :icon="ArrowLeft" @click="shiftDay(-1)" />
        <el-button @click="gotoToday">今天</el-button>
        <el-button :icon="ArrowRight" @click="shiftDay(1)" />
      </el-button-group>
      <el-date-picker v-model="boardDate" type="date" value-format="YYYY-MM-DD" placeholder="排期日期"
        style="width:150px" @change="onDateChange" />
      <div class="apm-week">
        <button v-for="d in kpi.next7" :key="d.date" class="wd" :class="{ on: d.date === boardDate }"
          @click="boardDate = d.date; onDateChange()">
          <i>{{ d.weekday }}</i>
          <b>{{ d.date.slice(5) }}</b>
          <em>{{ d.used }}/{{ d.capacity }}</em>
        </button>
      </div>
      <div class="apm-acts">
        <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
        <el-button :icon="Download" @click="exportTab">导出</el-button>
        <el-button :icon="Calendar" @click="openCalendar">可约日历</el-button>
        <el-button type="primary" :icon="Grid" @click="openBatch">批量排期</el-button>
      </div>
    </div>

    <!-- 时段号源：点一下即筛选右侧预约单 -->
    <div class="apm-slots">
      <div class="apm-slots-hd">
        <span class="t">{{ boardDate }} 号源</span>
        <span class="s">
          合计 {{ dayTotal.used }}/{{ dayTotal.capacity }} 人
          <template v-if="selectedSlot"> · 正在看「{{ selectedSlot }}」</template>
        </span>
        <el-button v-if="selectedSlot" link type="primary" @click="pickSlot(null)">取消时段筛选</el-button>
        <span class="hint">点时段可只看该时段的预约</span>
      </div>
      <div class="apm-slot-grid">
        <div v-for="s in board.rows" :key="s.slot" class="slot"
          :class="{ full: s.status === 1 && s.remain <= 0, off: s.status === 0, on: selectedSlot === s.slot }"
          @click="pickSlot(s)">
          <div class="s-top">
            <span class="s-time">{{ s.slot }}</span>
            <span class="s-rem">{{ s.status === 0 ? '已停用' : (s.remain > 0 ? '余 ' + s.remain : '已满') }}</span>
          </div>
          <div class="s-bar"><i :style="{ width: barPct(s) }"></i></div>
          <div class="s-foot">已约 {{ s.used }} / {{ s.capacity }} · 已到 {{ s.checked }}</div>
        </div>
        <div v-if="!board.rows.length" class="apm-empty">
          当天还没排期 —— 点右上「批量排期」一次铺开日期 × 时段 × 容量
        </div>
      </div>
    </div>

    <!-- 预约单列表 -->
    <ProTable ref="tableRef" :columns="columns" :fetch="fetch" actions :action-width="210"
      storage-key="hms-cols-appointment" page-code="/appointment" hide-export @load-error="onLoadError">
      <template #toolbar-extra>
        <el-input v-model="keyword" placeholder="姓名 / 手机 / 身份证 / 预约号 / 套餐 / 单位"
          style="width:280px" clearable @keyup.enter="reload" @clear="reload" />
        <el-radio-group v-model="status" @change="reload">
          <el-radio-button value="">全部</el-radio-button>
          <el-radio-button :value="1">待检</el-radio-button>
          <el-radio-button :value="2">已到检</el-radio-button>
          <el-radio-button :value="5">爽约</el-radio-button>
          <el-radio-button :value="4">已取消</el-radio-button>
        </el-radio-group>
        <el-date-picker v-model="range" type="daterange" value-format="YYYY-MM-DD" start-placeholder="预约起始"
          end-placeholder="预约截止" style="width:250px" @change="reload" />
        <el-button type="primary" :icon="Plus" @click="openBook">新建预约</el-button>
        <el-button :icon="CircleCheck" @click="openCheckin">到检核销</el-button>
      </template>
      <template #col-statusText="{ row }">
        <el-tag size="small" :type="statusTag(row.status)">{{ row.statusText }}</el-tag>
      </template>
      <template #col-sexText="{ row }">
        <span :class="row.sexText === '女' ? 'apm-f' : ''">{{ row.sexText || '—' }}</span>
      </template>
      <template #col-timeSlot="{ row }">
        <span class="apm-slot-tag">{{ row.timeSlot }}</span>
      </template>
      <template #col-moveCount="{ row }">
        <span v-if="!row.moveCount" class="apm-mute">—</span>
        <el-tag v-else size="small" type="warning" effect="plain">改约 {{ row.moveCount }} 次</el-tag>
      </template>
      <template #col-visitNo="{ row }">
        <span v-if="row.visitNo" class="apm-link">{{ row.visitNo }}</span>
        <span v-else class="apm-mute">未到检</span>
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row)">详情</el-button>
        <el-button v-if="row.status === 1" link type="warning" @click="openMove(row)">改约</el-button>
        <el-button v-if="row.status === 1" link type="success" @click="doCheckin(row)">到检</el-button>
        <el-button v-if="row.status === 1" link type="danger" @click="doNoshow(row)">爽约</el-button>
        <el-button v-if="row.status === 1" link @click="doCancel(row)">取消</el-button>
      </template>
    </ProTable>

    <!-- 新建预约 -->
    <el-dialog v-model="bookOpen" title="新建预约" width="560px" :close-on-click-modal="false">
      <el-form label-position="top" class="apm-form">
        <div class="fg">
          <el-form-item label="姓名" required>
            <el-input v-model="bookForm.name" placeholder="预约人姓名" />
          </el-form-item>
          <el-form-item label="性别">
            <el-select v-model="bookForm.gender" placeholder="性别" style="width:100%">
              <el-option :value="1" label="男" />
              <el-option :value="2" label="女" />
            </el-select>
          </el-form-item>
          <el-form-item label="出生日期">
            <el-date-picker v-model="bookForm.birthday" type="date" value-format="YYYY-MM-DD"
              placeholder="出生日期" style="width:100%" />
          </el-form-item>
          <el-form-item label="手机号">
            <el-input v-model="bookForm.phone" placeholder="联系手机" />
          </el-form-item>
          <el-form-item label="身份证号">
            <el-input v-model="bookForm.idCardNo" placeholder="身份证号（查重）" />
          </el-form-item>
          <el-form-item label="预约来源">
            <el-select v-model="bookForm.source" style="width:100%">
              <el-option value="PERSON" label="个人预约" />
              <el-option value="UNIT" label="单位批次" />
              <el-option value="ONSITE" label="现场预约" />
              <el-option value="MINIAPP" label="小程序" />
              <el-option value="WEB" label="系统录入" />
            </el-select>
          </el-form-item>
          <el-form-item label="预约日期" required>
            <el-date-picker v-model="bookForm.appointDate" type="date" value-format="YYYY-MM-DD"
              placeholder="预约日期" style="width:100%" :disabled-date="disabledPast" @change="loadPickSlots" />
          </el-form-item>
          <el-form-item label="预约时段" required>
            <el-select v-model="bookForm.timeSlot" placeholder="选择时段" style="width:100%">
              <el-option v-for="s in pickSlots" :key="s.slot" :value="s.slot"
                :label="`${s.slot}（余 ${s.remain}/${s.capacity}）`" :disabled="s.remain <= 0" />
            </el-select>
          </el-form-item>
          <el-form-item label="体检套餐">
            <el-input v-model="bookForm.pkgName" placeholder="套餐名称（如入职体检套餐A）" />
          </el-form-item>
          <el-form-item label="所属单位">
            <el-input v-model="bookForm.companyName" placeholder="单位名称（个人预约可不填）" />
          </el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="bookForm.remark" type="textarea" :rows="2" placeholder="特殊要求 / 空腹提醒等" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="apm-foot">
          <el-button @click="bookOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitBook">确认预约</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 改约 -->
    <el-dialog v-model="moveOpen" title="改约" width="470px" :close-on-click-modal="false">
      <div class="apm-who">
        <b>{{ moveRow.name }}</b>
        <span>{{ moveRow.sexText }} · {{ moveRow.phone || moveRow.idCardNo || '—' }}</span>
        <em>原约 {{ moveRow.appointDate }} {{ moveRow.timeSlot }}</em>
      </div>
      <el-form label-position="top" class="apm-form">
        <el-form-item label="新预约日期" required>
          <el-date-picker v-model="moveForm.appointDate" type="date" value-format="YYYY-MM-DD"
            style="width:100%" :disabled-date="disabledPast" @change="loadMoveSlots" />
        </el-form-item>
        <el-form-item label="新预约时段" required>
          <el-select v-model="moveForm.timeSlot" placeholder="选择时段" style="width:100%">
            <el-option v-for="s in moveSlots" :key="s.slot" :value="s.slot"
              :label="`${s.slot}（余 ${s.remain}/${s.capacity}）`" :disabled="s.remain <= 0" />
          </el-select>
        </el-form-item>
        <el-form-item label="改约原因">
          <el-input v-model="moveForm.reason" placeholder="客户改期 / 单位调整等" />
        </el-form-item>
      </el-form>
      <div class="apm-tip">改约会释放原时段号源、占用新时段号源，并留痕（累计 {{ moveRow.moveCount || 0 }} 次）。</div>
      <template #footer>
        <div class="apm-foot">
          <el-button @click="moveOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitMove">确认改约</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 到检核销 -->
    <el-dialog v-model="checkOpen" title="到检核销" width="520px" :close-on-click-modal="false">
      <div class="apm-check-bar">
        <el-input v-model="checkKey" placeholder="扫预约码 / 输入预约号 / 身份证号"
          style="flex:1" @keyup.enter="queryCheck" />
        <el-button type="primary" :loading="loading" @click="queryCheck">查询</el-button>
      </div>
      <div v-if="checkRow.id" class="apm-check-card">
        <div class="cc-hd">
          <b>{{ checkRow.name }}</b>
          <span>{{ checkRow.sexText }} · {{ checkRow.age != null ? checkRow.age + ' 岁' : '—' }}</span>
          <el-tag size="small" :type="statusTag(checkRow.status)">{{ checkRow.statusText }}</el-tag>
        </div>
        <div class="cc-grid">
          <div><i>预约号</i><b>{{ checkRow.appointmentNo }}</b></div>
          <div><i>预约时间</i><b>{{ checkRow.appointDate }} {{ checkRow.timeSlot }}</b></div>
          <div><i>套餐</i><b>{{ checkRow.pkgName || '—' }}</b></div>
          <div><i>单位</i><b>{{ checkRow.companyName || '—' }}</b></div>
          <div><i>手机</i><b>{{ checkRow.phone || '—' }}</b></div>
          <div><i>身份证</i><b>{{ checkRow.idCardNo || '—' }}</b></div>
        </div>
        <div v-if="checkRow.status === 1" class="cc-form">
          <el-form label-position="top">
            <el-form-item label="体检号（已登记可回填）">
              <el-input v-model="checkVisitNo" placeholder="登记后生成的体检号，可不填" />
            </el-form-item>
          </el-form>
        </div>
        <div v-else class="apm-tip">
          {{ checkRow.checkinAt ? '已于 ' + checkRow.checkinAt + ' 由 ' + (checkRow.checkinBy || '—') + ' 核销' + (checkRow.visitNo ? '，体检号 ' + checkRow.visitNo : '') : '当前状态不可核销' }}
        </div>
      </div>
      <div v-else-if="checked" class="apm-empty">没查到待核销的预约（可能已核销、已取消或不在近 7 天内）</div>
      <template #footer>
        <div class="apm-foot">
          <el-button @click="checkOpen = false">关闭</el-button>
          <el-button type="primary" :loading="saving" :disabled="!checkRow.id || checkRow.status !== 1"
            @click="submitCheckin">确认到检</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 批量排期 -->
    <el-dialog v-model="batchOpen" title="批量排期" width="560px" :close-on-click-modal="false">
      <el-form label-position="top" class="apm-form">
        <div class="fg">
          <el-form-item label="开始日期" required>
            <el-date-picker v-model="batchForm.dateFrom" type="date" value-format="YYYY-MM-DD"
              style="width:100%" :disabled-date="disabledPast" />
          </el-form-item>
          <el-form-item label="结束日期" required>
            <el-date-picker v-model="batchForm.dateTo" type="date" value-format="YYYY-MM-DD"
              style="width:100%" :disabled-date="disabledPast" />
          </el-form-item>
          <el-form-item label="生效星期" required>
            <el-select v-model="batchForm.weekdays" multiple collapse-tags placeholder="默认每天"
              style="width:100%">
              <el-option :value="1" label="周一" />
              <el-option :value="2" label="周二" />
              <el-option :value="3" label="周三" />
              <el-option :value="4" label="周四" />
              <el-option :value="5" label="周五" />
              <el-option :value="6" label="周六" />
              <el-option :value="7" label="周日" />
            </el-select>
          </el-form-item>
          <el-form-item label="每时段容量" required>
            <el-input-number v-model="batchForm.capacity" :min="0" :step="5" controls-position="right"
              style="width:100%" />
          </el-form-item>
        </div>
        <el-form-item label="时段（默认 12 个，上午 5 + 下午 4 + 早 3）">
          <el-select v-model="batchForm.timeSlots" multiple filterable allow-create collapse-tags
            placeholder="不选则用默认时段" style="width:100%">
            <el-option v-for="s in board.defaultSlots || []" :key="s" :value="s" :label="s" />
          </el-select>
        </el-form-item>
        <el-checkbox v-model="batchForm.skipExists">已存在的时段跳过（不覆盖已改的容量）</el-checkbox>
      </el-form>
      <div class="apm-tip">
        排期是「院区 × 日期 × 时段 × 容量」一行；已有预约的时段，容量不能改到小于已约人数。
      </div>
      <template #footer>
        <div class="apm-foot">
          <el-button @click="batchOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitBatch">生成排期</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 可约日历（前台/个人端口径） -->
    <el-drawer v-model="calOpen" title="可约日历（未来 14 天）" size="760px">
      <div class="apm-cal">
        <div v-for="d in calendar" :key="d.date" class="cal-col">
          <div class="cc-day">
            <b>{{ d.date.slice(5) }}</b>
            <i>{{ d.weekday }}</i>
          </div>
          <div v-for="s in d.slots" :key="s.slot" class="cal-slot" :class="{ out: s.remain <= 0 }"
            @click="quickBook(d.date, s)">
            <span>{{ s.slot }}</span>
            <em>{{ s.remain > 0 ? '余 ' + s.remain : '满' }}</em>
          </div>
        </div>
        <div v-if="!calendar.length" class="apm-empty">未来 14 天还没有排期</div>
      </div>
    </el-drawer>

    <!-- 预约详情 -->
    <el-drawer v-model="detailOpen" title="预约详情" size="480px">
      <div class="apm-detail">
        <div class="dd-hd">
          <b>{{ detail.name }}</b>
          <el-tag size="small" :type="statusTag(detail.status)">{{ detail.statusText }}</el-tag>
        </div>
        <div class="dd-grid">
          <div><i>预约号</i><b>{{ detail.appointmentNo }}</b></div>
          <div><i>来源</i><b>{{ detail.sourceText }}</b></div>
          <div><i>性别/年龄</i><b>{{ detail.sexText || '—' }} / {{ detail.age != null ? detail.age + ' 岁' : '—' }}</b></div>
          <div><i>手机</i><b>{{ detail.phone || '—' }}</b></div>
          <div><i>身份证</i><b>{{ detail.idCardNo || '—' }}</b></div>
          <div><i>生日</i><b>{{ detail.birthday || '—' }}</b></div>
          <div><i>预约时间</i><b>{{ detail.appointDate }} {{ detail.timeSlot }}</b></div>
          <div><i>体检号</i><b>{{ detail.visitNo || '—' }}</b></div>
          <div><i>套餐</i><b>{{ detail.pkgName || '—' }}</b></div>
          <div><i>单位</i><b>{{ detail.companyName || '—' }}</b></div>
          <div><i>创建时间</i><b>{{ detail.createdAt || '—' }}</b></div>
          <div><i>核销时间</i><b>{{ detail.checkinAt || '—' }}</b></div>
        </div>
        <div class="dd-sec">
          <div class="dd-t">状态时间轴</div>
          <el-timeline>
            <el-timeline-item :timestamp="detail.createdAt" type="primary">创建预约（{{ detail.sourceText }}）</el-timeline-item>
            <el-timeline-item v-for="(line, i) in moveLines" :key="'mv' + i" :timestamp="line.t" type="warning">
              改约 {{ line.from }} → {{ line.to }}（{{ line.by }}）
            </el-timeline-item>
            <el-timeline-item v-if="detail.checkinAt" :timestamp="detail.checkinAt" type="success">
              到检核销（{{ detail.checkinBy || '—' }}{{ detail.visitNo ? ' · 体检号 ' + detail.visitNo : '' }}）
            </el-timeline-item>
            <el-timeline-item v-if="detail.status === 4" :timestamp="detail.cancelReason" type="info">
              已取消：{{ detail.cancelReason || '—' }}
            </el-timeline-item>
            <el-timeline-item v-if="detail.status === 5" :timestamp="detail.cancelReason" type="danger">
              爽约：{{ detail.cancelReason || '—' }}
            </el-timeline-item>
          </el-timeline>
        </div>
        <div v-if="detail.remark" class="dd-sec">
          <div class="dd-t">备注</div>
          <div class="dd-rmk">{{ detail.remark }}</div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ArrowLeft, ArrowRight, Refresh, Calendar, Grid, Plus, CircleCheck, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'

const store = useUserStore()
const operator = computed(() => store.userInfo?.realName || store.userInfo?.username || '前台')

const tableRef = ref()
/* 顶部「导出」：导出预约单列表当前页 */
function exportTab () {
  if (tableRef.value && tableRef.value.doExport) tableRef.value.doExport()
  else ElMessage.warning('表格还没准备好')
}
const boardDate = ref(today())
const kpi = reactive({
  date: today(), booked: 0, checked: 0, noshow: 0, cancel: 0,
  capacity: 0, used: 0, rate: 0, overdue: 0, next7: []
})
const board = reactive({ rows: [], days: [], defaultSlots: [] })
const selectedSlot = ref('')
const keyword = ref('')
const status = ref('')
const range = ref([])
const saving = ref(false)
const loading = ref(false)

const bookOpen = ref(false)
const bookForm = reactive({})
const pickSlots = ref([])
const moveOpen = ref(false)
const moveRow = ref({})
const moveForm = reactive({})
const moveSlots = ref([])
const checkOpen = ref(false)
const checkKey = ref('')
const checkRow = ref({})
const checkVisitNo = ref('')
const checked = ref(false)
const batchOpen = ref(false)
const batchForm = reactive({})
const calOpen = ref(false)
const calendar = ref([])
const detailOpen = ref(false)
const detail = ref({})

const columns = [
  { prop: 'appointmentNo', label: '预约号', width: 138 },
  { prop: 'name', label: '姓名', width: 92 },
  { prop: 'sexText', label: '性别', width: 66 },
  { prop: 'age', label: '年龄', width: 66, align: 'right' },
  { prop: 'phone', label: '手机', width: 118 },
  { prop: 'idCardNo', label: '身份证', width: 178 },
  { prop: 'appointDate', label: '预约日期', width: 112 },
  { prop: 'timeSlot', label: '时段', width: 116 },
  { prop: 'pkgName', label: '体检套餐', minWidth: 170 },
  { prop: 'companyName', label: '所属单位', minWidth: 170 },
  { prop: 'sourceText', label: '来源', width: 92 },
  { prop: 'statusText', label: '状态', width: 92 },
  { prop: 'visitNo', label: '体检号', width: 150 },
  { prop: 'moveCount', label: '改约', width: 96 },
  { prop: 'checkinAt', label: '核销时间', width: 152 },
  { prop: 'remark', label: '备注', minWidth: 140 }
]

const dayTotal = computed(() => board.days?.[0] || { capacity: 0, used: 0 })
const moveLines = computed(() => {
  const out = []
  const raw = detail.value.moveLog || ''
  raw.split('\n').forEach((line) => {
    const t = line.trim()
    if (!t) return
    const p = t.split('|')
    if (p.length >= 3) out.push({ t: p[0], from: p[1].split('→')[0].trim(), to: (p[1].split('→')[1] || '').trim(), by: p[2] })
  })
  return out
})

function today() {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
function disabledPast(d) {
  const t = new Date(); t.setHours(0, 0, 0, 0)
  return d.getTime() < t.getTime()
}
function statusTag(s) {
  if (s === 1) return 'primary'
  if (s === 2) return 'success'
  if (s === 5) return 'danger'
  if (s === 3) return 'warning'
  return 'info'
}
function barPct(s) {
  const cap = Number(s.capacity || 0)
  if (!cap) return '0%'
  return Math.min(100, Math.round((Number(s.used || 0) / cap) * 100)) + '%'
}
function onLoadError(e) { ElMessage.error('加载失败：' + (e?.message || e)) }

function fetch(params) {
  return fetchList('/admin/v2/appointment/list', {
    page: params.pageNum, size: params.pageSize,
    dateFrom: range.value?.[0],
    dateTo: range.value?.[1],
    status: status.value || undefined,
    keyword: keyword.value || undefined,
    timeSlot: selectedSlot.value || undefined
  }, [])
}
function reload() { tableRef.value?.load() }

async function loadSummary() {
  const d = await safeCall(request.get('/admin/v2/appointment/summary', { params: { date: boardDate.value }, silent: true }), null)
  if (!d) return
  Object.assign(kpi, {
    date: d.date, booked: d.booked, checked: d.checked, noshow: d.noshow, cancel: d.cancel,
    capacity: d.capacity, used: d.used, rate: d.rate, overdue: d.overdue, next7: d.next7 || []
  })
}
async function loadBoard() {
  const d = await safeCall(request.get('/admin/v2/appointment/board', { params: { date: boardDate.value }, silent: true }), null)
  if (!d) return
  board.rows = d.rows || []
  board.days = d.days || []
  board.defaultSlots = d.defaultSlots || []
}
async function refreshAll() {
  await Promise.all([loadSummary(), loadBoard()])
  reload()
}
function onDateChange() {
  selectedSlot.value = ''
  refreshAll()
}
function shiftDay(n) {
  const d = new Date(boardDate.value + 'T00:00:00')
  d.setDate(d.getDate() + n)
  boardDate.value = d.toISOString().slice(0, 10)
  onDateChange()
}
function gotoToday() { boardDate.value = today(); onDateChange() }
function pickSlot(s) {
  selectedSlot.value = s ? s.slot : ''
  reload()
}

function openBook() {
  Object.assign(bookForm, {
    name: '', gender: 1, birthday: '', phone: '', idCardNo: '', source: 'PERSON',
    appointDate: boardDate.value, timeSlot: selectedSlot.value || '', pkgName: '', companyName: '', remark: ''
  })
  loadPickSlots()
  bookOpen.value = true
}
async function loadPickSlots() {
  pickSlots.value = await slotsOf(bookForm.appointDate)
  if (!pickSlots.value.some((s) => s.slot === bookForm.timeSlot && s.remain > 0)) bookForm.timeSlot = ''
}
async function slotsOf(date) {
  if (!date) return []
  const d = await safeCall(request.get('/admin/v2/appointment/available', { params: { days: 60 }, silent: true }), null)
  if (!d) return []
  const day = (d.days || []).find((x) => x.date === date)
  return day ? day.slots : []
}
function quickBook(date, s) {
  calOpen.value = false
  openBook()
  bookForm.appointDate = date
  loadPickSlots().then(() => { if (s.remain > 0) bookForm.timeSlot = s.slot })
}
async function submitBook() {
  if (!bookForm.name?.trim()) return ElMessage.warning('请填写预约人姓名')
  if (!bookForm.appointDate || !bookForm.timeSlot) return ElMessage.warning('请选择预约日期与时段')
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/appointment/book', { ...bookForm, operator: operator.value }))
    if (!r) return
    ElMessage.success(`已预约 ${r.appointmentNo}（${r.appointDate} ${r.timeSlot}）`)
    bookOpen.value = false
    refreshAll()
  } finally {
    saving.value = false
  }
}

function openMove(row) {
  moveRow.value = row
  Object.assign(moveForm, { appointDate: row.appointDate, timeSlot: row.timeSlot, reason: '' })
  loadMoveSlots()
  moveOpen.value = true
}
async function loadMoveSlots() {
  moveSlots.value = await slotsOf(moveForm.appointDate)
  if (!moveSlots.value.some((s) => s.slot === moveForm.timeSlot && s.remain > 0)) moveForm.timeSlot = ''
}
async function submitMove() {
  if (!moveForm.appointDate || !moveForm.timeSlot) return ElMessage.warning('请选择新的日期与时段')
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/appointment/move', {
      id: moveRow.value.id, appointDate: moveForm.appointDate, timeSlot: moveForm.timeSlot, operator: operator.value
    }))
    if (!r) return
    ElMessage.success(`已改约到 ${r.appointDate} ${r.timeSlot}（第 ${r.moveCount} 次）`)
    moveOpen.value = false
    refreshAll()
  } finally {
    saving.value = false
  }
}

async function doCheckin(row) {
  checkRow.value = row
  checkVisitNo.value = row.visitNo || ''
  checked.value = true
  checkOpen.value = true
}
async function openCheckin() {
  checkRow.value = {}
  checkKey.value = ''
  checked.value = false
  checkOpen.value = true
}
async function queryCheck() {
  const k = (checkKey.value || '').trim()
  if (!k) return ElMessage.warning('请输入预约号或身份证号')
  loading.value = true
  try {
    let d = await safeCall(request.get('/admin/v2/appointment/detail', { params: { appointmentNo: k }, silent: true }), null)
    if (!d) d = await safeCall(request.get('/admin/v2/appointment/checkin/by-card', { params: { idCardNo: k }, silent: true }), null)
    checked.value = true
    checkRow.value = d || {}
    checkVisitNo.value = d?.visitNo || ''
  } finally {
    loading.value = false
  }
}
async function submitCheckin() {
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/appointment/checkin', {
      id: checkRow.value.id, visitNo: checkVisitNo.value || null, operator: operator.value
    }))
    if (!r) return
    ElMessage.success(r.alreadyChecked ? r.message : `已核销 ${r.appointmentNo}，可带出 ${r.name} 继续登记`)
    checkRow.value = r
    refreshAll()
  } finally {
    saving.value = false
  }
}

async function doCancel(row) {
  const { value } = await ElMessageBox.prompt('取消原因', `取消预约 ${row.appointmentNo}`, {
    confirmButtonText: '确认取消', cancelButtonText: '再想想', inputPlaceholder: '客户临时有事 / 单位调整…',
    inputValue: '客户取消'
  }).catch(() => ({ value: null }))
  if (value == null) return
  const r = await safeCall(request.post('/admin/v2/appointment/cancel', { id: row.id, reason: value, operator: operator.value }))
  if (!r) return
  ElMessage.success('已取消，号源已释放')
  refreshAll()
}
async function doNoshow(row) {
  const ok = await ElMessageBox.confirm(`确认把 ${row.name}（${row.appointmentNo}）记为爽约？号源会释放。`, '记爽约', {
    confirmButtonText: '确认爽约', cancelButtonText: '取消', type: 'warning'
  }).then(() => true).catch(() => false)
  if (!ok) return
  const r = await safeCall(request.post('/admin/v2/appointment/noshow', { id: row.id, operator: operator.value }))
  if (!r) return
  ElMessage.success('已记爽约')
  refreshAll()
}

function openBatch() {
  Object.assign(batchForm, {
    dateFrom: boardDate.value, dateTo: boardDate.value, weekdays: [1, 2, 3, 4, 5],
    capacity: 20, timeSlots: [], skipExists: true
  })
  batchOpen.value = true
}
async function submitBatch() {
  if (!batchForm.dateFrom) return ElMessage.warning('请选择开始日期')
  saving.value = true
  try {
    const r = await safeCall(request.post('/admin/v2/appointment/slots/batch', {
      dateFrom: batchForm.dateFrom,
      dateTo: batchForm.dateTo || batchForm.dateFrom,
      weekdays: batchForm.weekdays,
      capacity: Number(batchForm.capacity || 0),
      timeSlots: batchForm.timeSlots?.length ? batchForm.timeSlots : undefined,
      skipExists: batchForm.skipExists,
      operator: operator.value
    }))
    if (!r) return
    ElMessage.success(`排期完成：新增 ${r.created} 条，更新 ${r.updated} 条，跳过 ${r.skipped} 条`)
    batchOpen.value = false
    refreshAll()
  } finally {
    saving.value = false
  }
}

async function openCalendar() {
  const d = await safeCall(request.get('/admin/v2/appointment/available', { params: { days: 14 }, silent: true }), null)
  calendar.value = d?.days || []
  calOpen.value = true
}
async function openDetail(row) {
  detail.value = row
  detailOpen.value = true
  // 列表只带精简字段，时间轴要的 moveLog 走详情接口取全
  const d = await safeCall(request.get('/admin/v2/appointment/detail', { params: { id: row.id }, silent: true }), null)
  if (d) detail.value = d
}

onMounted(refreshAll)
</script>

<style scoped>
.apm { display: flex; flex-direction: column; gap: 12px; }

/* KPI */
.apm-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.apm-kpis .kpi {
  display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; background: #fff;
  border: 1px solid var(--hms-border); border-radius: 10px; min-width: 0;
}
.apm-kpis .kv { font-size: 22px; font-weight: 700; color: #0f172a; line-height: 1.15; }
.apm-kpis .kl { font-size: 12px; color: var(--hms-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.apm-kpis .kpi.hi { background: linear-gradient(135deg, #f0fdfa, #ecfeff); border-color: #99f6e4; }
.apm-kpis .kpi.hi .kv { color: #0f766e; }
.apm-kpis .kpi.hot { border-color: #fecaca; background: #fef2f2; }
.apm-kpis .kpi.hot .kv { color: #dd4a3a; }

/* 日期条 */
.apm-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: #fff; border: 1px solid var(--hms-border); border-radius: 10px; padding: 8px 10px; }
.apm-week { display: flex; gap: 6px; flex: 1; min-width: 260px; overflow-x: auto; }
.apm-week .wd {
  display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 62px;
  padding: 5px 8px; border: 1px solid var(--hms-border); border-radius: 8px; background: #fbfdff;
  cursor: pointer; line-height: 1.2; font-family: inherit;
}
.apm-week .wd i { font-size: 11px; color: var(--hms-muted); font-style: normal; }
.apm-week .wd b { font-size: 13px; color: #0f172a; }
.apm-week .wd em { font-size: 10.5px; color: #94a3b8; font-style: normal; }
.apm-week .wd.on { border-color: #0f766e; background: #f0fdfa; box-shadow: 0 0 0 1px #0f766e; }
.apm-week .wd.on b { color: #0f766e; }
.apm-acts { display: flex; gap: 8px; margin-left: auto; }

/* 时段号源 */
.apm-slots { background: #fff; border: 1px solid var(--hms-border); border-radius: 10px; padding: 10px 12px; }
.apm-slots-hd { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.apm-slots-hd .t { font-size: 13.5px; font-weight: 700; color: #0f172a; }
.apm-slots-hd .s { font-size: 12px; color: var(--hms-muted); }
.apm-slots-hd .hint { font-size: 11.5px; color: #94a3b8; margin-left: auto; }
.apm-slot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; }
.apm-slot-grid .slot { border: 1px solid var(--hms-border); border-radius: 9px; padding: 8px 10px; cursor: pointer; background: #fbfdff; transition: .15s; }
.apm-slot-grid .slot:hover { border-color: #0f766e; background: #f8fffe; }
.apm-slot-grid .slot.on { border-color: #0f766e; background: #f0fdfa; box-shadow: 0 0 0 1px #0f766e; }
.apm-slot-grid .slot.full { border-color: #fcd34d; background: #fffbeb; cursor: pointer; }
.apm-slot-grid .slot.off { opacity: .55; background: #f4f5f7; }
.s-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.s-time { font-size: 12.5px; font-weight: 700; color: #0f172a; white-space: nowrap; }
.s-rem { font-size: 11px; color: #0f766e; white-space: nowrap; }
.slot.full .s-rem { color: #b45309; }
.slot.off .s-rem { color: #64748b; }
.s-bar { height: 5px; border-radius: 4px; background: #eef2f6; margin: 6px 0 5px; overflow: hidden; }
.s-bar i { display: block; height: 100%; background: linear-gradient(90deg, #14b8a6, #0f766e); border-radius: 4px; }
.slot.full .s-bar i { background: linear-gradient(90deg, #fbbf24, #f59e0b); }
.s-foot { font-size: 11px; color: var(--hms-muted); white-space: nowrap; }
.apm-empty { padding: 18px; text-align: center; color: var(--hms-muted); font-size: 13px; grid-column: 1 / -1; }

/* 表单 / 弹窗 */
.apm-form .fg { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }
.apm-form .fg .el-form-item { margin-bottom: 14px; }
.apm-foot { display: flex; justify-content: flex-end; gap: 8px; }
.apm-tip { font-size: 12px; color: var(--hms-muted); background: #f8fafc; border: 1px dashed #e2e8f0; border-radius: 8px; padding: 8px 10px; line-height: 1.55; }
.apm-mute { color: #b6bec9; }
.apm-f { color: #db2777; }
.apm-link { color: #0f766e; font-variant-numeric: tabular-nums; }
.apm-slot-tag { font-variant-numeric: tabular-nums; white-space: nowrap; color: #334155; }

.apm-who { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.apm-who b { font-size: 14.5px; color: #0f172a; }
.apm-who span { font-size: 12px; color: var(--hms-muted); }
.apm-who em { font-size: 12px; color: #b45309; font-style: normal; margin-left: auto; }

.apm-check-bar { display: flex; gap: 8px; margin-bottom: 10px; }
.apm-check-card { border: 1px solid var(--hms-border); border-radius: 10px; padding: 10px 12px; background: #fbfdff; }
.cc-hd { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.cc-hd b { font-size: 15px; color: #0f172a; }
.cc-hd span { font-size: 12px; color: var(--hms-muted); }
.cc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; }
.cc-grid > div { display: flex; gap: 6px; font-size: 12.5px; min-width: 0; }
.cc-grid i { color: var(--hms-muted); font-style: normal; white-space: nowrap; }
.cc-grid b { color: #1f2937; font-weight: 600; overflow-wrap: anywhere; }
.cc-form { margin-top: 8px; }

/* 可约日历 */
.apm-cal { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 8px; }
.cal-col { min-width: 92px; display: flex; flex-direction: column; gap: 5px; }
.cc-day { text-align: center; border-bottom: 1px solid var(--hms-border); padding-bottom: 4px; }
.cc-day b { display: block; font-size: 13px; color: #0f172a; }
.cc-day i { font-size: 11px; color: var(--hms-muted); font-style: normal; }
.cal-slot { display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 5px 4px; border: 1px solid var(--hms-border); border-radius: 7px; background: #fbfdff; cursor: pointer; }
.cal-slot span { font-size: 11px; color: #334155; white-space: nowrap; }
.cal-slot em { font-size: 10.5px; color: #0f766e; font-style: normal; }
.cal-slot.out { opacity: .5; cursor: not-allowed; background: #f4f5f7; }
.cal-slot.out em { color: #94a3b8; }

/* 详情 */
.apm-detail .dd-hd { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.apm-detail .dd-hd b { font-size: 16px; color: #0f172a; }
.dd-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; background: #fbfdff; border: 1px solid var(--hms-border); border-radius: 10px; padding: 10px 12px; }
.dd-grid > div { display: flex; gap: 6px; font-size: 12.5px; min-width: 0; }
.dd-grid i { color: var(--hms-muted); font-style: normal; white-space: nowrap; }
.dd-grid b { color: #1f2937; font-weight: 600; overflow-wrap: anywhere; }
.dd-sec { margin-top: 14px; }
.dd-t { font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 8px; }
.dd-rmk { font-size: 12.5px; color: #334155; line-height: 1.6; background: #f8fafc; border-radius: 8px; padding: 8px 10px; }
</style>
