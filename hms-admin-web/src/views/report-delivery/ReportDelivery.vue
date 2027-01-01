<template>
  <div class="page rd-page">
    <!-- 看板 -->
    <div class="rd-kpis">
      <div class="kpi ok">
        <span class="kv">{{ kpi.valid || 0 }}</span>
        <span class="kl">有效链接</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.todayIssue || 0 }}</span>
        <span class="kl">今日签发</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.downloadTotal || 0 }}</span>
        <span class="kl">累计下载</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.verifyTotal || 0 }}</span>
        <span class="kl">验真次数</span>
      </div>
      <div class="kpi" :class="{ warn: Number(kpi.expireSoon) > 0 }">
        <span class="kv">{{ kpi.expireSoon || 0 }}</span>
        <span class="kl">7 日内到期</span>
      </div>
      <div class="kpi" :class="{ hot: Number(kpi.expired) > 0 }">
        <span class="kv">{{ kpi.expired || 0 }}</span>
        <span class="kl">已过期</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.unitBatch || 0 }}</span>
        <span class="kl">团体批次</span>
      </div>
      <div class="kpi" :class="{ hot: Number(kpi.pushFail) > 0 }">
        <span class="kv">{{ kpi.pushed || 0 }} / {{ kpi.pushFail || 0 }}</span>
        <span class="kl">推送 成功/失败</span>
      </div>
    </div>

    <div class="rd-main">
      <div class="rd-head">
        <el-tabs v-model="tab" class="rd-tabs">
          <el-tab-pane label="交付台账" name="list" />
          <el-tab-pane label="团体批量" name="unit" />
          <el-tab-pane label="交付日志" name="log" />
        </el-tabs>
        <div class="rd-ops">
          <el-input v-model="query.keyword" placeholder="体检号 / 姓名 / 手机 / 单位 / 批次" clearable
            :prefix-icon="Search" style="width:250px" @keyup.enter="reload" @clear="reload" />
          <el-select v-model="query.status" placeholder="全部状态" clearable style="width:120px" @change="reload">
            <el-option label="有效" value="1" />
            <el-option label="已过期" value="2" />
            <el-option label="已作废" value="3" />
          </el-select>
          <el-date-picker v-model="query.range" type="daterange" value-format="YYYY-MM-DD"
            start-placeholder="签发起" end-placeholder="签发止" style="width:230px" @change="reload" />
          <el-button :icon="Download" @click="exportCsv">导出</el-button>
          <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
          <el-button type="primary" :icon="Promotion" @click="openIssue">签发链接</el-button>
        </div>
      </div>

      <!-- 交付台账 -->
      <div v-show="tab === 'list'" class="rd-pane">
        <ProTable ref="tableRef" :columns="columns" :fetch="fetchList" actions :action-width="196"
          storage-key="hms-cols-report-delivery" page-code="/report-delivery" hide-export @load-error="onLoadError">
          <template #col-peNo="{ row }">
            <el-tooltip v-if="row.targetType === 'UNIT'" :content="`团体批次号 ${row.batchNo}`" placement="top">
              <span class="mute">…{{ String(row.batchNo || '').slice(-6) }}</span>
            </el-tooltip>
            <span v-else>{{ row.peNo }}</span>
          </template>
          <template #col-personName="{ row }">
            <el-tooltip v-if="row.targetType === 'UNIT'" :content="`单位批量 · ${row.unitName || '—'}`" placement="top">
              <span>单位批量</span>
            </el-tooltip>
            <span v-else>{{ row.personName }}</span>
          </template>
          <template #col-deliveryType="{ row }">
            <el-tag size="small" :type="row.targetType === 'UNIT' ? 'warning' : 'info'">
              {{ row.targetType === 'UNIT' ? '团体批量' : '个人链接' }}
            </el-tag>
          </template>
          <template #col-status="{ row }">
            <el-tag size="small" :type="statusTag(row.status)">{{ row.statusText }}</el-tag>
          </template>
          <template #col-downloadCount="{ row }">
            <span>{{ row.downloadCount || 0 }} / {{ row.maxDownload || 0 }}</span>
          </template>
          <template #col-pushStatus="{ row }">
            <el-tag v-if="row.pushStatus === 'SENT'" size="small" type="success">已推送</el-tag>
            <el-tag v-else-if="row.pushStatus === 'FAIL'" size="small" type="danger">推送失败</el-tag>
            <span v-else class="mute">未推送</span>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" @click="openQr(row)">二维码</el-button>
            <el-button link type="primary" @click="openPush(row)">推送</el-button>
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button link type="danger" :disabled="row.status === 3" @click="revoke(row)">作废</el-button>
          </template>
        </ProTable>
      </div>

      <!-- 团体批量 -->
      <div v-show="tab === 'unit'" class="rd-pane unit-pane">
        <div class="unit-form">
          <div class="unit-fields">
            <label>单位名称</label>
            <el-input v-model="unit.unitName" placeholder="输入单位名称（与登记一致）" clearable style="width:260px"
              @keyup.enter="loadUnitPersons" />
            <label>经办人手机</label>
            <el-input v-model="unit.phone" placeholder="验证码下发目标" clearable style="width:170px" maxlength="11" />
            <label>有效期</label>
            <el-input-number v-model="unit.expireDays" :min="1" :max="90" controls-position="right" style="width:110px" />
            <el-checkbox v-model="unit.sendSms">短信下发验证码</el-checkbox>
            <el-button :icon="Search" @click="loadUnitPersons">预览人员</el-button>
            <el-button type="primary" :icon="Files" @click="createUnitBatch">生成批次</el-button>
          </div>
          <div class="unit-tip">
            团体交付＝「授权码（页面生成后线下告知经办人）＋ 短信验证码（发到经办人手机）」，两码齐了才能在对外页
            <code>/open/report/u/批次号</code> 提取；打包下载的每份 PDF 都带「姓名 + 手机尾号」水印。
          </div>
        </div>

        <div v-if="unit.result" class="unit-result">
          <div class="ur-head">
            <span class="ur-title">批次已生成</span>
            <el-tag size="small" :type="unit.result.smsSent ? 'success' : 'danger'">
              短信{{ unit.result.smsSent ? '已下发' : '未下发' }}
            </el-tag>
            <span class="mute">{{ unit.result.smsMessage }}</span>
          </div>
          <div class="ur-grid">
            <div class="ur-item">
              <span class="ul">授权码</span>
              <span class="uv code">{{ unit.result.unitCode }}</span>
            </div>
            <div class="ur-item">
              <span class="ul">批次号</span>
              <span class="uv">{{ unit.result.batchNo }}</span>
            </div>
            <div class="ur-item">
              <span class="ul">覆盖人数</span>
              <span class="uv">{{ unit.result.personCount }} 人</span>
            </div>
            <div class="ur-item">
              <span class="ul">有效期至</span>
              <span class="uv">{{ unit.result.expireAt }}</span>
            </div>
            <div class="ur-item wide">
              <span class="ul">提取入口</span>
              <span class="uv link">{{ unit.result.entryUrl }}</span>
              <el-button link type="primary" @click="copy(unit.result.entryUrl)">复制</el-button>
              <el-button link type="primary" @click="openUnitQr()">二维码</el-button>
              <el-button link type="primary" @click="resendSms()">重发验证码</el-button>
            </div>
          </div>
          <div class="unit-tip">
            入口地址按当前访问域名生成；手机扫码需要外网可访问时，在「系统参数」里把
            <code>report.delivery.base_url</code> 配成体检中心对外域名（如 <code>https://tj.example.com</code>）。
          </div>
        </div>

        <div v-if="unit.persons.length" class="unit-table">
          <div class="pane-bar">
            <strong>可交付人员</strong>
            <span class="mute">共 {{ unit.persons.length }} 人，其中带手机号 {{ unit.withPhone }} 人（缺手机号不能对外交付）</span>
          </div>
          <el-table :data="unit.persons" size="small" border max-height="420">
            <el-table-column prop="peNo" label="体检号" width="150" />
            <el-table-column prop="name" label="姓名" width="100" />
            <el-table-column prop="sex" label="性别" width="64" />
            <el-table-column prop="age" label="年龄" width="64" />
            <el-table-column prop="phone" label="手机号" width="130">
              <template #default="{ row }">
                <span :class="{ bad: !row.phone }">{{ row.phone || '缺手机号' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="examDate" label="体检日期" width="120" />
          </el-table>
        </div>
        <div v-else class="unit-empty">输入单位名称后点「预览人员」，确认人数与手机号齐备再生成批次。</div>
      </div>

      <!-- 交付日志 -->
      <div v-show="tab === 'log'" class="rd-pane">
        <ProTable ref="logTable" :columns="logColumns" :fetch="fetchLogs" storage-key="hms-cols-report-delivery-log"
          page-code="/report-delivery-log" hide-export>
          <template #toolbar>
            <el-button :icon="Download" @click="exportLog">导出</el-button>
          </template>
          <template #col-action="{ row }">
            <el-tag size="small" :type="actionTag(row.action)">{{ actionText(row.action) }}</el-tag>
          </template>
          <template #col-result="{ row }">
            <el-tag size="small" :type="row.result === 'OK' ? 'success' : 'danger'">
              {{ row.result === 'OK' ? '通过' : '拒绝' }}
            </el-tag>
          </template>
        </ProTable>
      </div>
    </div>

    <!-- 签发弹窗 -->
    <el-dialog v-model="issue.visible" title="签发报告验真链接" width="720px" :close-on-click-modal="false">
      <div class="dlg-grid">
        <label class="req">体检号</label>
        <el-input v-model="issue.nos" type="textarea" :rows="4"
          placeholder="支持多个：每行一个，或用逗号 / 空格分隔（如 TJ202612290010, TJ202612290009）" />
        <label>有效期（天）</label>
        <el-input-number v-model="issue.expireDays" :min="1" :max="365" controls-position="right" />
        <label>下载次数上限</label>
        <el-input-number v-model="issue.maxDownload" :min="1" :max="100" controls-position="right" />
        <label>手机号覆盖</label>
        <el-input v-model="issue.phone" placeholder="留空则用人员档案里的手机号" clearable />
        <label>备注</label>
        <el-input v-model="issue.remark" placeholder="如：窗口现场交付" clearable />
        <label>已存在时</label>
        <el-checkbox v-model="issue.force">强制重新签发（默认复用未过期的链接）</el-checkbox>
      </div>
      <div v-if="issue.result.length" class="issue-result">
        <div class="pane-bar">
          <strong>签发结果</strong>
          <span class="mute">批次 {{ issue.batchNo }}，共 {{ issue.result.length }} 份</span>
        </div>
        <el-table :data="issue.result" size="small" border max-height="260">
          <el-table-column prop="personName" label="姓名" width="90" />
          <el-table-column prop="peNo" label="体检号" width="145" />
          <el-table-column prop="expireAt" label="有效期至" width="135" />
          <el-table-column label="链接" min-width="180">
            <template #default="{ row }">
              <span class="link-ellipsis">{{ row.url }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150">
            <template #default="{ row }">
              <el-button link type="primary" @click="copy(row.url)">复制链接</el-button>
              <el-button link type="primary" @click="openQr(row)">二维码</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div v-if="issue.skipped.length" class="skip-tip">
          跳过 {{ issue.skipped.length }} 个：{{ issue.skipped.join('；') }}
        </div>
      </div>
      <template #footer>
        <el-button @click="issue.visible = false">关闭</el-button>
        <el-button type="primary" :loading="issue.loading" @click="submitIssue">签发</el-button>
      </template>
    </el-dialog>

    <!-- 二维码弹窗 -->
    <el-dialog v-model="qr.visible" title="验真二维码" width="380px">
      <div class="qr-box">
        <img v-if="qr.url" :src="qr.url" alt="验真二维码" />
        <div class="qr-url">{{ qr.link }}</div>
        <div class="mute">扫码打开验真页，可查看报告摘要并下载带水印 PDF</div>
        <el-button :icon="Download" @click="downloadQr">保存图片</el-button>
      </div>
    </el-dialog>

    <!-- 推送弹窗 -->
    <el-dialog v-model="push.visible" title="推送报告通知" width="470px">
      <div class="dlg-grid">
        <label>通道</label>
        <el-select v-model="push.channel" style="width:200px">
          <el-option label="短信" :value="1" />
          <el-option label="微信" :value="2" />
        </el-select>
        <label>接收手机号</label>
        <el-input v-model="push.phone" placeholder="留空用交付记录里的手机号" clearable />
        <label>重复发送</label>
        <el-checkbox v-model="push.force">忽略 60 分钟频次限制</el-checkbox>
      </div>
      <div v-if="push.message" class="push-result" :class="{ bad: !push.ok }">{{ push.message }}</div>
      <template #footer>
        <el-button @click="push.visible = false">关闭</el-button>
        <el-button type="primary" :loading="push.loading" @click="submitPush">推送</el-button>
      </template>
    </el-dialog>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detail.visible" title="交付详情" size="520px">
      <div v-if="detail.row" class="detail-wrap">
        <div class="d-grid">
          <div v-for="f in detailFields" :key="f.k" class="d-item">
            <span class="dl">{{ f.label }}</span>
            <span class="dv">{{ f.value || '—' }}</span>
          </div>
        </div>
        <div class="pane-bar">
          <strong>交付时间线</strong>
        </div>
        <el-timeline>
          <el-timeline-item v-for="(l, i) in detail.logs" :key="i" :timestamp="l.createdAt"
            :type="l.result === 'OK' ? 'success' : 'danger'">
            <div class="tl-title">{{ actionText(l.action) }} · {{ l.result === 'OK' ? '通过' : '拒绝' }}</div>
            <div class="tl-detail">{{ l.detail }}</div>
            <div class="mute" v-if="l.ip">{{ l.ip }}</div>
          </el-timeline-item>
        </el-timeline>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import {
  Refresh, Search, Promotion, Download, Files
} from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { reportDeliveryApi } from '@/api'

const tab = ref('list')
const kpi = ref({})
const query = reactive({ keyword: '', status: '', range: null })
const tableRef = ref(null)
const logTable = ref(null)
/* 交付日志页签的导出：只导当前页 */
function exportLog () {
  if (logTable.value && logTable.value.doExport) logTable.value.doExport()
  else ElMessage.warning('表格还没准备好')
}
const lastRows = ref([])

const columns = [
  { prop: 'peNo', label: '体检号', width: 148 },
  { prop: 'personName', label: '姓名', width: 96 },
  { prop: 'phone', label: '手机号', width: 124 },
  { prop: 'unitName', label: '单位', minWidth: 160 },
  { prop: 'deliveryType', label: '交付方式', width: 110 },
  { prop: 'status', label: '状态', width: 92 },
  { prop: 'expireAt', label: '有效期至', width: 140 },
  { prop: 'downloadCount', label: '下载/上限', width: 100 },
  { prop: 'verifyCount', label: '验真', width: 72 },
  { prop: 'pushStatus', label: '推送', width: 96 },
  { prop: 'unitCode', label: '团体授权码', width: 110, defaultHidden: true },
  { prop: 'createdBy', label: '签发人', width: 90, defaultHidden: true },
  { prop: 'createdAt', label: '签发时间', width: 140 },
  { prop: 'batchNo', label: '批次号', width: 170, defaultHidden: true },
  { prop: 'watermark', label: '水印', minWidth: 200, defaultHidden: true }
]

const logColumns = [
  { prop: 'createdAt', label: '时间', width: 155 },
  { prop: 'action', label: '动作', width: 110 },
  { prop: 'result', label: '结果', width: 84 },
  { prop: 'peNo', label: '体检号', width: 145 },
  { prop: 'batchNo', label: '批次号', width: 170 },
  { prop: 'detail', label: '说明', minWidth: 260 },
  { prop: 'ip', label: 'IP', width: 130, defaultHidden: true }
]

function statusTag(s) {
  return s === 1 ? 'success' : (s === 2 ? 'warning' : 'info')
}

function actionText(a) {
  return ({
    ISSUE: '签发', VERIFY: '验真', VIEW: '访问', DOWNLOAD: '下载',
    PUSH: '推送', REVOKE: '作废', UNIT_ISSUE: '团体签发', UNIT_VERIFY: '团体校验'
  })[a] || a
}

function actionTag(a) {
  if (a === 'DOWNLOAD') return 'success'
  if (a === 'REVOKE') return 'danger'
  if (a === 'UNIT_ISSUE' || a === 'UNIT_VERIFY') return 'warning'
  return 'info'
}

function baseParams() {
  const p = {}
  if (query.keyword) p.keyword = query.keyword
  if (query.status) p.status = query.status
  if (query.range && query.range.length === 2) {
    p.start = query.range[0]
    p.end = query.range[1]
  }
  return p
}

function fetchList(params) {
  const p = { ...baseParams(), page: params.page || 1, size: params.size || 10 }
  return reportDeliveryApi.list(p)
    .then((d) => {
      const list = d?.list || []
      lastRows.value = list
      return { list, total: d?.total || 0 }
    })
    .catch((e) => {
      console.error('[report-delivery] 台账加载失败', p, e)
      ElMessage.error('台账加载失败：' + (e?.message || e))
      return { list: [], total: 0 }
    })
}

function fetchLogs(params) {
  const p = { page: params.page || 1, size: params.size || 10 }
  if (query.keyword) p.keyword = query.keyword
  if (params.action) p.action = params.action
  return reportDeliveryApi.logList(p)
    .then((d) => ({ list: d?.list || [], total: d?.total || 0 }))
    .catch((e) => {
      console.warn('[report-delivery] 日志加载失败', p, e?.message || e)
      return { list: [], total: 0 }
    })
}

function onLoadError(e) {
  ElMessage.error('台账加载失败：' + (e?.message || e))
}

async function loadKpi() {
  try {
    const d = await reportDeliveryApi.summary()
    kpi.value = d || {}
  } catch (e) {
    console.warn('[report-delivery] 概览加载失败', e?.message || e)
  }
}

function reload() {
  tableRef.value?.load && tableRef.value.load()
}

function refreshAll() {
  loadKpi()
  if (tab.value === 'log') logTable.value?.load && logTable.value.load()
  else reload()
}

function exportCsv() {
  const rows = lastRows.value || []
  if (!rows.length) return logout('当前没有可导出的数据')
  const head = ['体检号', '姓名', '手机号', '单位', '交付方式', '状态', '有效期至', '下载次数', '上限',
    '验真次数', '推送', '水印', '签发人', '签发时间', '批次号']
  const lines = [head.join(',')]
  for (const r of rows) {
    lines.push([
      r.peNo, r.personName, r.phone, r.unitName,
      r.targetType === 'UNIT' ? '团体批量' : '个人链接', r.statusText, r.expireAt,
      r.downloadCount, r.maxDownload, r.verifyCount, r.pushStatus || '', r.watermark || '',
      r.createdBy || '', r.createdAt, r.batchNo
    ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
  }
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `报告交付台账_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

function logout(msg) {
  ElMessage.warning(msg)
}

function copy(text) {
  if (!text) return
  navigator.clipboard?.writeText(text)
    .then(() => ElMessage.success('已复制'))
    .catch(() => ElMessage.warning('复制失败，请手动选择文本'))
}

/* ---------------- 签发 ---------------- */
const issue = reactive({
  visible: false, nos: '', expireDays: 7, maxDownload: 10, phone: '', remark: '', force: false,
  loading: false, result: [], skipped: [], batchNo: ''
})

function openIssue() {
  issue.visible = true
  issue.result = []
  issue.skipped = []
}

async function submitIssue() {
  const nos = (issue.nos || '').split(/[\s,，;；]+/).map((s) => s.trim()).filter(Boolean)
  if (!nos.length) return ElMessage.warning('请填写体检号')
  issue.loading = true
  try {
    const d = await reportDeliveryApi.issue({
      nos, expireDays: issue.expireDays, maxDownload: issue.maxDownload,
      phone: issue.phone, remark: issue.remark, force: issue.force, sendBy: 'admin'
    })
    issue.result = d?.issued || []
    issue.skipped = d?.skipped || []
    issue.batchNo = d?.batchNo || ''
    ElMessage.success(`已签发 ${issue.result.length} 份`)
    loadKpi()
    reload()
  } catch (e) {
    ElMessage.error('签发失败：' + (e?.message || e))
  } finally {
    issue.loading = false
  }
}

/* ---------------- 二维码 / 推送 / 详情 / 作废 ---------------- */
const qr = reactive({ visible: false, url: '', link: '' })

function openQr(row) {
  qr.visible = true
  qr.url = `${reportDeliveryApi.qrUrl(row.id)}?t=${Date.now()}`
  qr.link = row.url || ''
  if (!qr.link && row.token) qr.link = `${location.origin}/open/report/v/${row.token}`
}

async function downloadQr() {
  try {
    const resp = await fetch(qr.url)
    const blob = await resp.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '报告验真二维码.png'
    a.click()
    URL.revokeObjectURL(a.href)
  } catch (e) {
    ElMessage.error('保存失败：' + (e?.message || e))
  }
}

const push = reactive({ visible: false, row: null, channel: 1, phone: '', force: false, loading: false, ok: true, message: '' })

function openPush(row) {
  push.visible = true
  push.row = row
  push.channel = 1
  push.phone = row.phone || ''
  push.force = false
  push.message = ''
}

async function submitPush() {
  if (!push.row) return
  push.loading = true
  try {
    const d = await reportDeliveryApi.push(push.row.id, {
      channel: push.channel, phone: push.phone, force: push.force, sendBy: 'admin'
    })
    push.ok = !!d?.ok
    push.message = d?.message || (push.ok ? '推送成功' : '推送失败')
    if (push.ok) ElMessage.success('推送成功')
    else ElMessage.warning('推送失败：' + push.message)
    loadKpi()
    reload()
  } catch (e) {
    push.ok = false
    push.message = e?.message || String(e)
    ElMessage.error('推送失败：' + push.message)
  } finally {
    push.loading = false
  }
}

const detail = reactive({ visible: false, row: null, logs: [] })

const detailFields = computed(() => {
  const r = detail.row || {}
  return [
    { k: 'peNo', label: '体检号', value: r.pe_no },
    { k: 'name', label: '受检人', value: r.person_name },
    { k: 'phone', label: '手机号', value: r.phone },
    { k: 'unit', label: '单位', value: r.unit_name },
    { k: 'reportNo', label: '报告编号', value: r.report_no },
    { k: 'target', label: '交付对象', value: r.target_type === 'UNIT' ? '团体批量' : '个人' },
    { k: 'expire', label: '有效期至', value: r.expire_at },
    { k: 'dl', label: '下载次数', value: `${r.download_count || 0} / ${r.max_download || 0}` },
    { k: 'vc', label: '验真次数', value: r.verify_count },
    { k: 'watermark', label: '水印文案', value: r.watermark },
    { k: 'unitCode', label: '团体授权码', value: r.unit_code },
    { k: 'push', label: '推送结果', value: r.push_status ? `${r.push_status} ${r.push_reason || ''}` : '' },
    { k: 'by', label: '签发人', value: r.created_by },
    { k: 'at', label: '签发时间', value: r.created_at },
    { k: 'remark', label: '备注', value: r.remark }
  ]
})

async function openDetail(row) {
  detail.visible = true
  detail.row = null
  detail.logs = []
  try {
    const d = await reportDeliveryApi.detail(row.id)
    detail.row = d || {}
    detail.logs = d?.logs || []
  } catch (e) {
    ElMessage.error('详情加载失败：' + (e?.message || e))
  }
}

async function revoke(row) {
  try {
    await ElMessageBox.confirm(
      `作废后「${row.personName || row.peNo || row.batchNo}」的链接与二维码立即失效，扫码提示已作废。`,
      '作废交付链接', { type: 'warning', confirmButtonText: '作废', cancelButtonText: '取消' }
    )
  } catch { return }
  try {
    await reportDeliveryApi.revoke(row.id, '后台作废')
    ElMessage.success('已作废')
    loadKpi()
    reload()
  } catch (e) {
    ElMessage.error('作废失败：' + (e?.message || e))
  }
}

/* ---------------- 团体批量 ---------------- */
const unit = reactive({
  unitName: '', phone: '', expireDays: 3, sendSms: true,
  persons: [], withPhone: 0, result: null
})

async function loadUnitPersons() {
  if (!unit.unitName) return ElMessage.warning('请先填写单位名称')
  try {
    const d = await reportDeliveryApi.unitPersons({ unit: unit.unitName })
    unit.persons = d?.list || []
    unit.withPhone = d?.withPhone || 0
    if (!unit.persons.length) ElMessage.warning('该单位下没有受检人')
  } catch (e) {
    ElMessage.error('人员加载失败：' + (e?.message || e))
  }
}

async function createUnitBatch() {
  if (!unit.unitName) return ElMessage.warning('请填写单位名称')
  if (!unit.phone) return ElMessage.warning('请填写经办人手机号')
  try {
    await ElMessageBox.confirm(
      `将为「${unit.unitName}」生成团体提取批次，有效期 ${unit.expireDays} 天，验证码发送至 ${unit.phone}。`,
      '生成团体批次', { confirmButtonText: '生成', cancelButtonText: '取消' }
    )
  } catch { return }
  try {
    const d = await reportDeliveryApi.unitBatch({
      unitName: unit.unitName, phone: unit.phone, expireDays: unit.expireDays,
      sendSms: unit.sendSms, sendBy: 'admin'
    })
    unit.result = d || null
    ElMessage.success(`批次已生成，授权码 ${d?.unitCode || ''}`)
    loadKpi()
    reload()
  } catch (e) {
    ElMessage.error('生成失败：' + (e?.message || e))
  }
}

function openUnitQr() {
  if (!unit.result) return
  const row = { id: unit.result.id, url: unit.result.entryUrl }
  openQr(row)
}

async function resendSms() {
  if (!unit.result) return
  try {
    const d = await reportDeliveryApi.unitResend(unit.result.id, { phone: unit.phone, sendBy: 'admin' })
    unit.result = { ...unit.result, smsSent: !!d?.ok, smsMessage: d?.message || '' }
    if (d?.ok) ElMessage.success('验证码已重发')
    else ElMessage.warning('重发失败：' + (d?.message || ''))
  } catch (e) {
    ElMessage.error('重发失败：' + (e?.message || e))
  }
}

onMounted(() => {
  loadKpi()
})
</script>

<style scoped>
.rd-page { display: flex; flex-direction: column; height: 100%; min-height: 0; gap: 10px; }
.rd-kpis { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 8px; }
.rd-kpis .kpi {
  background: #fff; border: 1px solid #e9ebee; border-radius: 10px;
  padding: 10px 12px; display: flex; flex-direction: column; gap: 2px;
}
.rd-kpis .kv { font-size: 19px; font-weight: 700; color: #0f172a; line-height: 1.2; }
.rd-kpis .kl { font-size: 12px; color: #6b7280; }
.rd-kpis .kpi.ok { border-color: #cfe9e3; background: #f4fbf9; }
.rd-kpis .kpi.ok .kv { color: #0f766e; }
.rd-kpis .kpi.hot { border-color: #f7d9d6; background: #fdf6f5; }
.rd-kpis .kpi.hot .kv { color: #dd4a3a; }
.rd-kpis .kpi.warn { border-color: #f7e6c9; background: #fffbeb; }
.rd-kpis .kpi.warn .kv { color: #b45309; }
.rd-main {
  flex: 1; min-height: 0; background: #fff; border: 1px solid #e9ebee; border-radius: 10px;
  display: flex; flex-direction: column; padding: 4px 12px 12px;
}
.rd-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.rd-tabs { flex: none; }
.rd-tabs :deep(.el-tabs__header) { margin: 0; }
.rd-ops { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rd-pane { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.unit-pane { overflow: auto; }
.unit-form { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; }
.unit-fields { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.unit-fields label { font-size: 12.5px; color: #6b7280; }
.unit-tip { font-size: 12.5px; color: #6b7280; line-height: 1.7; }
.unit-tip code { background: #f3f5f7; padding: 1px 5px; border-radius: 4px; }
.unit-result { border: 1px solid #cfe9e3; background: #f6fbf9; border-radius: 10px; padding: 12px 14px; }
.ur-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.ur-title { font-weight: 600; font-size: 14px; color: #0f766e; }
.ur-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.ur-item { background: #fff; border: 1px solid #e6f0ed; border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; }
.ur-item.wide { grid-column: 1 / -1; flex-direction: row; align-items: center; gap: 10px; }
.ur-item .ul { font-size: 12px; color: #6b7280; }
.ur-item .uv { font-size: 14px; font-weight: 600; color: #0f172a; }
.ur-item .uv.code { font-size: 20px; letter-spacing: 3px; color: #0f766e; }
.ur-item .uv.link { font-weight: 400; font-size: 12.5px; word-break: break-all; }
.pane-bar { display: flex; align-items: center; gap: 10px; }
.pane-bar strong { font-size: 13.5px; }
.unit-table { display: flex; flex-direction: column; gap: 8px; }
.unit-empty { color: #6b7280; font-size: 13px; padding: 20px 0; }
.dlg-grid { display: grid; grid-template-columns: 96px 1fr; align-items: center; gap: 10px 12px; }
.dlg-grid label { font-size: 13px; color: #4b5563; text-align: right; }
.dlg-grid label.req::before { content: '*'; color: #dd4a3a; margin-right: 3px; }
.issue-result { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
.link-ellipsis { display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: #0f766e; }
.skip-tip { font-size: 12.5px; color: #b45309; }
.qr-box { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.qr-box img { width: 240px; height: 240px; border: 1px solid #e9ebee; border-radius: 8px; }
.qr-url { font-size: 11.5px; color: #6b7280; word-break: break-all; text-align: center; }
.push-result { margin-top: 12px; font-size: 13px; color: #0f766e; }
.push-result.bad { color: #dd4a3a; }
.detail-wrap { display: flex; flex-direction: column; gap: 12px; }
.d-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.d-item { background: #f8fafb; border: 1px solid #eef1f3; border-radius: 8px; padding: 7px 10px; display: flex; flex-direction: column; gap: 2px; }
.d-item .dl { font-size: 11.5px; color: #6b7280; }
.d-item .dv { font-size: 13px; color: #111827; word-break: keep-all; overflow-wrap: break-word; }
.tl-title { font-size: 13px; font-weight: 600; }
.tl-detail { font-size: 12.5px; color: #4b5563; }
.mute { color: #9ca3af; font-size: 12px; }
.bad { color: #dd4a3a; }
@media (max-width: 1400px) {
  .rd-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .ur-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
