<template>
  <div class="page li">
    <!-- KPI -->
    <div class="li-kpis">
      <div class="kpi hi">
        <span class="kv">{{ kpi.maps || 0 }}</span>
        <span class="kl">已配映射</span>
      </div>
      <div class="kpi" :class="{ warn: (kpi.unmapped || 0) > 0 }">
        <span class="kv">{{ kpi.unmapped || 0 }}</span>
        <span class="kl">未配映射项目</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.todayLogs || 0 }}</span>
        <span class="kl">今日报文</span>
      </div>
      <div class="kpi" :class="{ hot: (kpi.todayFail || 0) > 0 }">
        <span class="kv">{{ kpi.todayFail || 0 }}</span>
        <span class="kl">今日失败</span>
      </div>
      <div class="kpi" :class="{ hot: (kpi.pendingRetry || 0) > 0 }">
        <span class="kv">{{ kpi.pendingRetry || 0 }}</span>
        <span class="kl">待重试</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.appKeys || 0 }}</span>
        <span class="kl">启用密钥</span>
      </div>
    </div>

    <div class="li-bar">
      <span class="li-title">接口对接</span>
      <el-button type="primary" :icon="Connection" :loading="selftestBusy" @click="doSelftest">链路自检</el-button>
      <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
        <el-button :icon="Download" @click="exportTab">导出</el-button>
      <span class="muted">回传入口 /open/** 需带 X-App-Key / X-Timestamp / X-Nonce / X-Sign 四个签名头</span>
    </div>

    <el-tabs v-model="tab" class="li-tabs">
      <!-- ============ 项目映射 ============ -->
      <el-tab-pane label="项目映射" name="map">
        <div class="li-filters">
          <el-select v-model="mSystem" placeholder="全部系统" style="width:120px" clearable @change="reloadMap">
            <el-option label="LIS" value="LIS" />
            <el-option label="PACS" value="PACS" />
          </el-select>
          <el-input v-model="mKeyword" placeholder="外部编码 / 名称 / 体检项目" style="width:230px" clearable
            @keyup.enter="reloadMap" @clear="reloadMap" />
          <el-button type="primary" :icon="Plus" @click="openMap()">新增映射</el-button>
          <el-button :icon="MagicStick" :loading="matching" @click="doAutoMatch">自动匹配同编码</el-button>
        </div>
        <ProTable ref="mapTable" :columns="mapColumns" :fetch="fetchMap" actions :action-width="118"
          storage-key="hms-cols-lis-map-v1" page-code="/integration/lis-map" hide-export>
          <template #col-systemCode="{ row }">
            <el-tag size="small" :type="row.system_code === 'PACS' ? 'warning' : 'success'" effect="plain">
              {{ row.system_code }}
            </el-tag>
          </template>
          <template #col-itemCode="{ row }">
            <div class="two-line">
              <span class="mono">{{ row.item_code }}</span>
              <span class="sub">{{ row.item_name || '—' }}</span>
            </div>
          </template>
          <template #col-outCode="{ row }">
            <div class="two-line">
              <span class="mono">{{ row.out_code }}</span>
              <span class="sub">{{ row.out_name || '—' }}</span>
            </div>
          </template>
          <template #col-enabled="{ row }">
            <el-tag size="small" :type="row.enabled === 1 ? 'success' : 'info'" :effect="row.enabled === 1 ? 'dark' : 'plain'">
              {{ row.enabled === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" size="small" @click="openMap(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="delMap(row)">删除</el-button>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 报文日志 ============ -->
      <el-tab-pane label="报文日志" name="log">
        <div class="li-filters">
          <el-select v-model="lApiCode" placeholder="全部接口" style="width:170px" clearable @change="reloadLog">
            <el-option label="LIS 结果回传" value="LIS_RESULT" />
            <el-option label="LIS 危急值" value="LIS_CRITICAL" />
            <el-option label="PACS 报告" value="PACS_REPORT" />
            <el-option label="预约回调" value="APPOINT_CALLBACK" />
          </el-select>
          <el-input v-model="lKeyword" placeholder="报文内容 / traceId" style="width:230px" clearable
            @keyup.enter="reloadLog" @clear="reloadLog" />
          <span class="muted">只列预览前 300 字，点「详情」看完整请求/响应</span>
        </div>
        <ProTable ref="logTable" :columns="logColumns" :fetch="fetchLog" actions :action-width="86"
          storage-key="hms-cols-lis-log-v1" page-code="/integration/lis-log" hide-export>
          <template #col-result="{ row }">
            <el-tag size="small" :type="row.result === 1 ? 'success' : 'danger'" effect="plain">
              {{ row.result === 1 ? '成功' : '失败' }}
            </el-tag>
          </template>
          <template #col-request_preview="{ row }">
            <span class="preview">{{ row.request_preview || '—' }}</span>
          </template>
          <template #col-cost_ms="{ row }">
            <span class="mono">{{ row.cost_ms }} ms</span>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" size="small" @click="openLog(row)">详情</el-button>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 失败重试 ============ -->
      <el-tab-pane label="失败重试" name="retry">
        <div class="li-filters">
          <el-select v-model="rStatus" placeholder="全部状态" style="width:130px" clearable @change="reloadRetry">
            <el-option label="待重试" :value="0" />
            <el-option label="已完成" :value="1" />
            <el-option label="已放弃" :value="2" />
          </el-select>
          <el-input v-model="rKeyword" placeholder="体检号 / 失败原因" style="width:220px" clearable
            @keyup.enter="reloadRetry" @clear="reloadRetry" />
          <span class="muted">解析失败的报文不会丢：进队列可重试，超过 5 次自动放弃</span>
        </div>
        <ProTable ref="retryTable" :columns="retryColumns" :fetch="fetchRetry" actions :action-width="128"
          storage-key="hms-cols-lis-retry-v1" page-code="/integration/lis-retry" hide-export>
          <template #col-status="{ row }">
            <el-tag size="small" :type="statusTag(row.status).type" effect="plain">{{ statusTag(row.status).text }}</el-tag>
          </template>
          <template #col-fail_reason="{ row }">
            <span class="fail-reason">{{ row.fail_reason || '—' }}</span>
          </template>
          <template #col-retry_count="{ row }">
            <span class="mono">{{ row.retry_count || 0 }}/{{ row.max_retry || 5 }}</span>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" size="small" :disabled="row.status !== 0" @click="doRetry(row)">重试</el-button>
            <el-button link type="info" size="small" :disabled="row.status !== 0" @click="doIgnore(row)">忽略</el-button>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 接入密钥 ============ -->
      <el-tab-pane label="接入密钥" name="key">
        <div class="li-filters">
          <el-button type="primary" :icon="Plus" @click="openKey()">新增密钥</el-button>
          <span class="muted">密钥只在校验时使用；轮换后旧密钥保留 24 小时，够对方切配置</span>
        </div>
        <el-table :data="keys" size="small" border class="key-table" v-loading="keyLoading">
          <el-table-column prop="app_key" label="AppKey" width="150">
            <template #default="{ row }"><span class="mono">{{ row.app_key }}</span></template>
          </el-table-column>
          <el-table-column prop="app_name" label="接入名称" min-width="150">
            <template #default="{ row }">{{ row.app_name || '—' }}</template>
          </el-table-column>
          <el-table-column label="系统" width="86" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" :type="row.system_code === 'PACS' ? 'warning' : 'success'">
                {{ row.system_code || '—' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="ip_whitelist" label="IP 白名单" min-width="150">
            <template #default="{ row }">
              <span class="mono" v-if="row.ip_whitelist">{{ row.ip_whitelist }}</span>
              <span class="muted" v-else>不限制</span>
            </template>
          </el-table-column>
          <el-table-column label="调用次数" width="92" align="right">
            <template #default="{ row }">{{ row.call_count || 0 }}</template>
          </el-table-column>
          <el-table-column prop="last_used_at" label="最近调用" width="152">
            <template #default="{ row }"><span class="mono">{{ row.last_used_at || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="状态" width="72" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 1 ? 'success' : 'info'" :effect="row.status === 1 ? 'dark' : 'plain'">
                {{ row.status === 1 ? '启用' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="rotateKey(row)">轮换密钥</el-button>
              <el-button link :type="row.status === 1 ? 'danger' : 'success'" size="small" @click="toggleKey(row)">
                {{ row.status === 1 ? '停用' : '启用' }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>

    <!-- ============ 映射抽屉 ============ -->
    <el-drawer v-model="mapDrawer" :title="mapForm.id ? '编辑编码映射' : '新增编码映射'" size="520px" destroy-on-close>
      <el-form label-width="0" class="li-form">
        <div class="fr">
          <label>外部系统 <i>*</i></label>
          <el-select v-model="mapForm.systemCode" placeholder="选择系统" style="width:100%">
            <el-option label="LIS（检验）" value="LIS" />
            <el-option label="PACS（影像）" value="PACS" />
          </el-select>
        </div>
        <div class="fr">
          <label>外部项目编码 <i>*</i></label>
          <el-input v-model="mapForm.outCode" placeholder="LIS/PACS 侧的项目编码" maxlength="64" />
        </div>
        <div class="fr">
          <label>外部项目名称</label>
          <el-input v-model="mapForm.outName" placeholder="厂家项目名称，可留空" maxlength="120" />
        </div>
        <div class="fr">
          <label>对应体检项目 <i>*</i></label>
          <el-select v-model="mapForm.itemCode" filterable remote clearable reserve-keyword
            :remote-method="searchItem" :loading="itemLoading" placeholder="输入编码或名称检索" style="width:100%">
            <el-option v-for="it in itemOptions" :key="it.item_code" :label="`${it.item_code} ${it.item_name}`"
              :value="it.item_code" />
          </el-select>
        </div>
        <div class="fr">
          <label>结果类型</label>
          <el-select v-model="mapForm.resultType" placeholder="默认随体检项目" clearable style="width:100%">
            <el-option label="数值型" :value="1" />
            <el-option label="文本型" :value="2" />
          </el-select>
        </div>
        <div class="fr">
          <label>单位</label>
          <el-input v-model="mapForm.unit" placeholder="如 mmol/L，留空随项目" maxlength="32" />
        </div>
        <div class="fr">
          <label>参考范围</label>
          <el-input v-model="mapForm.refRange" placeholder="如 3.5-9.5，留空随项目" maxlength="64" />
        </div>
        <div class="fr">
          <label>启用</label>
          <el-switch v-model="mapForm.enabled" :active-value="1" :inactive-value="0" />
        </div>
        <div class="fr">
          <label>备注</label>
          <el-input v-model="mapForm.remark" type="textarea" :rows="2" maxlength="200" show-word-limit />
        </div>
      </el-form>
      <template #footer>
        <el-button @click="mapDrawer = false">取消</el-button>
        <el-button type="primary" :loading="mapBusy" @click="saveMap">保存</el-button>
      </template>
    </el-drawer>

    <!-- ============ 报文详情抽屉 ============ -->
    <el-drawer v-model="logDrawer" title="报文详情" size="680px" destroy-on-close>
      <div class="log-meta">
        <span>接口 <b>{{ logRow.api_code }}</b></span>
        <span>结果 <b :class="logRow.result === 1 ? 'ok' : 'bad'">{{ logRow.result === 1 ? '成功' : '失败' }}</b></span>
        <span>耗时 <b>{{ logRow.cost_ms }} ms</b></span>
        <span>traceId <b class="mono">{{ logRow.trace_id || '—' }}</b></span>
      </div>
      <div class="log-block">
        <div class="log-hd">请求报文</div>
        <pre class="log-body">{{ pretty(logRow.request_body) }}</pre>
      </div>
      <div class="log-block">
        <div class="log-hd">响应报文</div>
        <pre class="log-body">{{ pretty(logRow.response_body) }}</pre>
      </div>
    </el-drawer>

    <!-- ============ 自检结果 ============ -->
    <el-dialog v-model="selftestDlg" title="链路自检结果" width="560px">
      <div class="st-row"><span>结论</span><b :class="selftestResult.ok ? 'ok' : 'bad'">{{ selftestResult.message }}</b></div>
      <div class="st-row" v-if="selftestResult.visitNo"><span>体检号</span><b class="mono">{{ selftestResult.visitNo }}</b></div>
      <div class="st-row" v-if="selftestResult.itemCode"><span>项目编码</span><b class="mono">{{ selftestResult.itemCode }}</b></div>
      <div class="st-row" v-if="selftestResult.sign"><span>签名片段</span><b class="mono">{{ selftestResult.sign }}</b></div>
      <pre class="log-body st-json">{{ pretty(JSON.stringify(selftestResult.result || {})) }}</pre>
      <template #footer>
        <el-button type="primary" @click="selftestDlg = false">知道了</el-button>
      </template>
    </el-dialog>

    <!-- ============ 密钥明示 ============ -->
    <el-dialog v-model="secretDlg" title="请立即保存密钥" width="520px">
      <div class="secret-tip">密钥只在生成时显示一次，关闭后无法再查看，只能重新轮换。</div>
      <div class="st-row"><span>AppKey</span><b class="mono">{{ secretInfo.appKey || secretInfo.key || '—' }}</b></div>
      <div class="st-row"><span>AppSecret</span><b class="mono secret-val">{{ secretInfo.appSecret }}</b></div>
      <template #footer>
        <el-button type="primary" @click="secretDlg = false">我已保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Connection, MagicStick, Download } from '@element-plus/icons-vue'
import ProTable from '@/components/ProTable.vue'
import { lisApi } from '@/api'

const tab = ref('map')
const kpi = ref({})

// ---------- 映射 ----------
const mapTable = ref()
/* 顶部「导出」：按当前页签（映射/日志/重试）导出对应表格当前页 */
function exportTab () {
  const t = tab.value === 'log' ? logTable.value : tab.value === 'retry' ? retryTable.value : mapTable.value
  if (t && t.doExport) t.doExport()
  else ElMessage.warning('当前页签没有可导出的表格')
}
const mSystem = ref('')
const mKeyword = ref('')
const matching = ref(false)
const mapColumns = [
  { prop: 'systemCode', label: '系统', width: 84, align: 'center' },
  { prop: 'outCode', label: '外部编码 / 名称', minWidth: 158 },
  { prop: 'itemCode', label: '体检项目', minWidth: 168 },
  { prop: 'result_type', label: '类型', width: 70, align: 'center' },
  { prop: 'unit', label: '单位', width: 84 },
  { prop: 'ref_range', label: '参考范围', width: 110, defaultHidden: true },
  { prop: 'enabled', label: '状态', width: 76, align: 'center' },
  { prop: 'updated_at', label: '更新时间', width: 150, defaultHidden: true }
]
async function fetchMap(params) {
  const r = await lisApi.mapPage({
    systemCode: mSystem.value || undefined,
    keyword: mKeyword.value || undefined,
    page: params.page,
    size: params.size
  })
  return { list: r?.list || [], total: r?.total || 0 }
}
function reloadMap() { mapTable.value?.load() }

const mapDrawer = ref(false)
const mapBusy = ref(false)
const mapForm = ref({})
const itemOptions = ref([])
const itemLoading = ref(false)

async function searchItem(keyword) {
  if (!keyword) { itemOptions.value = []; return }
  itemLoading.value = true
  try {
    const r = await lisApi.itemCandidates(keyword, 20)
    itemOptions.value = r || []
  } finally { itemLoading.value = false }
}

function openMap(row) {
  mapForm.value = row
    ? { id: row.id, systemCode: row.system_code, outCode: row.out_code, outName: row.out_name,
        itemCode: row.item_code, resultType: row.result_type, unit: row.unit,
        refRange: row.ref_range, enabled: row.enabled, remark: row.remark }
    : { systemCode: 'LIS', outCode: '', outName: '', itemCode: '', resultType: null,
        unit: '', refRange: '', enabled: 1, remark: '' }
  itemOptions.value = row ? [{ item_code: row.item_code, item_name: row.item_name }] : []
  mapDrawer.value = true
}

async function saveMap() {
  if (!mapForm.value.outCode || !mapForm.value.itemCode) {
    ElMessage.warning('外部编码与体检项目都必填')
    return
  }
  mapBusy.value = true
  try {
    await lisApi.mapSave(mapForm.value)
    ElMessage.success('映射已保存')
    mapDrawer.value = false
    reloadMap()
    loadKpi()
  } catch (e) {
    ElMessage.error(e?.response?.data?.message || '保存失败')
  } finally { mapBusy.value = false }
}

async function delMap(row) {
  await ElMessageBox.confirm(`删除映射「${row.out_code} → ${row.item_code}」？`, '删除映射',
    { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  await lisApi.mapDelete(row.id)
  ElMessage.success('已删除')
  reloadMap()
  loadKpi()
}

async function doAutoMatch() {
  matching.value = true
  try {
    const sys = mSystem.value || 'LIS'
    const n = await lisApi.autoMatch(sys)
    ElMessage.success(`按同编码自动匹配 ${n} 条${n === 0 ? '（没有可匹配的新项目）' : ''}`)
    reloadMap()
    loadKpi()
  } finally { matching.value = false }
}

// ---------- 日志 ----------
const logTable = ref()
const lApiCode = ref('')
const lKeyword = ref('')
const logColumns = [
  { prop: 'api_code', label: '接口', width: 132 },
  { prop: 'request_preview', label: '报文体', minWidth: 260 },
  { prop: 'result', label: '结果', width: 70, align: 'center' },
  { prop: 'cost_ms', label: '耗时', width: 82, align: 'right' },
  { prop: 'trace_id', label: 'traceId', width: 150, defaultHidden: true },
  { prop: 'created_at', label: '接收时间', width: 150 }
]
async function fetchLog(params) {
  const r = await lisApi.logPage({
    apiCode: lApiCode.value || undefined,
    keyword: lKeyword.value || undefined,
    page: params.page,
    size: params.size
  })
  return { list: r?.list || [], total: r?.total || 0 }
}
function reloadLog() { logTable.value?.load() }

const logDrawer = ref(false)
const logRow = ref({})
async function openLog(row) {
  logRow.value = await lisApi.logDetail(row.id) || row
  logDrawer.value = true
}
function pretty(text) {
  if (!text) return '—'
  try {
    return JSON.stringify(typeof text === 'string' ? JSON.parse(text) : text, null, 2)
  } catch (e) {
    return String(text)
  }
}

// ---------- 补偿 ----------
const retryTable = ref()
const rStatus = ref('')
const rKeyword = ref('')
const retryColumns = [
  { prop: 'status', label: '状态', width: 78, align: 'center' },
  { prop: 'idempotent_key', label: '体检号 / 项目 / 时间', minWidth: 220 },
  { prop: 'fail_reason', label: '失败原因', minWidth: 240 },
  { prop: 'retry_count', label: '重试', width: 78, align: 'center' },
  { prop: 'system_code', label: '系统', width: 70, align: 'center' },
  { prop: 'next_retry_at', label: '下次重试', width: 150, defaultHidden: true },
  { prop: 'created_at', label: '入队时间', width: 150 }
]
async function fetchRetry(params) {
  const r = await lisApi.retryPage({
    status: rStatus.value === '' ? undefined : rStatus.value,
    keyword: rKeyword.value || undefined,
    page: params.page,
    size: params.size
  })
  return { list: r?.list || [], total: r?.total || 0 }
}
function reloadRetry() { retryTable.value?.load() }
function statusTag(s) {
  if (s === 1) return { type: 'success', text: '已完成' }
  if (s === 2) return { type: 'info', text: '已放弃' }
  return { type: 'warning', text: '待重试' }
}
async function doRetry(row) {
  const r = await lisApi.retry(row.id)
  if (r?.ok) ElMessage.success(r.message || '重试成功')
  else ElMessage.warning(r?.message || '重试仍失败')
  reloadRetry()
  loadKpi()
}
async function doIgnore(row) {
  await ElMessageBox.confirm(`忽略这条失败报文？忽略后不再自动重试。`, '忽略补偿任务',
    { type: 'warning', confirmButtonText: '忽略', cancelButtonText: '取消' })
  await lisApi.retryIgnore(row.id)
  ElMessage.success('已忽略')
  reloadRetry()
  loadKpi()
}

// ---------- 密钥 ----------
const keys = ref([])
const keyLoading = ref(false)
async function loadKeys() {
  keyLoading.value = true
  try {
    keys.value = await lisApi.appKeys() || []
  } finally { keyLoading.value = false }
}
const secretDlg = ref(false)
const secretInfo = ref({})

async function openKey() {
  const { value } = await ElMessageBox.prompt('接入名称（如 迪安检验 LIS）', '新增接入密钥', {
    inputPlaceholder: '接入名称',
    inputValidator: v => (v && v.trim() ? true : '请填写接入名称')
  })
  const sysPick = await ElMessageBox.confirm('这个密钥给哪个系统用？选「LIS」检验，取消则给 PACS 影像。',
    '选择系统', { confirmButtonText: 'LIS 检验', cancelButtonText: 'PACS 影像', type: 'info' })
  const r = await lisApi.appKeySave({
    appName: value.trim(),
    systemCode: sysPick === 'confirm' ? 'LIS' : 'PACS'
  })
  secretInfo.value = r || {}
  secretDlg.value = true
  loadKeys()
  loadKpi()
}

async function rotateKey(row) {
  await ElMessageBox.confirm(`轮换「${row.app_key}」的密钥？旧密钥保留 24 小时。`, '轮换密钥',
    { type: 'warning', confirmButtonText: '轮换', cancelButtonText: '取消' })
  const r = await lisApi.appKeySave({ id: row.id })
  secretInfo.value = { appKey: row.app_key, appSecret: r?.appSecret }
  secretDlg.value = true
  loadKeys()
}

async function toggleKey(row) {
  const next = row.status === 1 ? 0 : 1
  await lisApi.appKeyToggle(row.id, next)
  ElMessage.success(next === 1 ? '已启用' : '已停用')
  loadKeys()
  loadKpi()
}

// ---------- 自检 ----------
const selftestBusy = ref(false)
const selftestDlg = ref(false)
const selftestResult = ref({})
async function doSelftest() {
  selftestBusy.value = true
  try {
    selftestResult.value = await lisApi.selftest({}) || {}
    selftestDlg.value = true
    if (selftestResult.value.ok) {
      loadKpi()
      reloadLog()
    }
  } catch (e) {
    ElMessage.error(e?.response?.data?.message || '自检失败')
  } finally { selftestBusy.value = false }
}

// ---------- 通用 ----------
async function loadKpi() {
  try {
    kpi.value = await lisApi.overview() || {}
  } catch (e) { /* silent */ }
}
function refreshAll() {
  loadKpi()
  if (tab.value === 'map') reloadMap()
  if (tab.value === 'log') reloadLog()
  if (tab.value === 'retry') reloadRetry()
  if (tab.value === 'key') loadKeys()
}
onMounted(() => {
  loadKpi()
  loadKeys()
})
</script>

<style scoped>
.li { display: flex; flex-direction: column; gap: 10px; --el-color-primary: #0f766e; }
.li-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; }
.li-kpis .kpi { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; }
.li-kpis .kv { font-size: 20px; font-weight: 700; color: #111827; line-height: 1.2; }
.li-kpis .kl { font-size: 11.5px; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.li-kpis .kpi.hi { border-color: #0f766e55; background: #f2fbf9; }
.li-kpis .kpi.hi .kv { color: #0f766e; }
.li-kpis .kpi.hot { border-color: #dd4a3a44; background: #fef4f3; }
.li-kpis .kpi.hot .kv { color: #dd4a3a; }
.li-kpis .kpi.warn { border-color: #d9770644; background: #fefaf0; }
.li-kpis .kpi.warn .kv { color: #b45309; }
.li-bar { display: flex; align-items: center; gap: 8px; }
.li-title { font-size: 14px; font-weight: 600; color: #111827; margin-right: 4px; }
.li-filters { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.muted { color: #9ca3af; font-size: 12px; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.two-line { display: flex; flex-direction: column; line-height: 1.35; }
.two-line .sub { font-size: 11.5px; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.preview { display: inline-block; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: ui-monospace, monospace; font-size: 11.5px; color: #374151; }
.fail-reason { display: inline-block; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #b91c1c; }
.li-form .fr { position: relative; margin-bottom: 18px; }
.li-form .fr > label { position: absolute; top: -7px; left: 10px; z-index: 3; padding: 0 4px; background: #fff; font-size: 11.5px; color: #6b7280; }
.li-form .fr > label i { color: #dd4a3a; font-style: normal; margin-left: 2px; }
.key-table { width: 100%; }
.log-meta { display: flex; flex-wrap: wrap; gap: 16px; font-size: 12px; color: #6b7280; margin-bottom: 10px; }
.log-meta b { color: #111827; font-weight: 600; }
.log-block { margin-bottom: 12px; }
.log-hd { font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 4px; }
.log-body { margin: 0; padding: 10px; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; font-family: ui-monospace, monospace; font-size: 11.5px; line-height: 1.6; color: #1f2937; white-space: pre-wrap; word-break: break-all; max-height: 320px; overflow: auto; }
.st-row { display: flex; gap: 12px; font-size: 12.5px; padding: 4px 0; }
.st-row > span { width: 76px; color: #6b7280; flex: none; }
.st-row b { font-weight: 600; color: #111827; }
.st-row b.ok { color: #0f766e; }
.st-row b.bad { color: #dd4a3a; }
.st-json { margin-top: 8px; max-height: 220px; }
.secret-tip { font-size: 12px; color: #b45309; background: #fefaf0; border: 1px solid #fcd34d; border-radius: 8px; padding: 8px 10px; margin-bottom: 10px; }
.secret-val { word-break: break-all; color: #dd4a3a !important; }
.ok { color: #0f766e; }
.bad { color: #dd4a3a; }
</style>
