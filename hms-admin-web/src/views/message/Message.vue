<template>
  <div class="page msg-page">
    <!-- 看板 -->
    <div class="msg-kpis">
      <div class="kpi">
        <span class="kv">{{ kpi.todayTotal || 0 }}</span>
        <span class="kl">今日发送</span>
      </div>
      <div class="kpi ok">
        <span class="kv">{{ kpi.todaySuccess || 0 }}</span>
        <span class="kl">发送成功</span>
      </div>
      <div class="kpi" :class="{ hot: Number(kpi.todayFail) > 0 }">
        <span class="kv">{{ kpi.todayFail || 0 }}</span>
        <span class="kl">失败（今日）</span>
      </div>
      <div class="kpi" :class="{ hot: Number(kpi.pendingRetry) > 0 }">
        <span class="kv">{{ kpi.pendingRetry || 0 }}</span>
        <span class="kl">待重试</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.blocked || 0 }}</span>
        <span class="kl">已拦截（黑名单/频次）</span>
      </div>
      <div class="kpi">
        <span class="kv">{{ kpi.blacklist || 0 }}</span>
        <span class="kl">黑名单号码</span>
      </div>
      <div class="kpi" :class="{ warn: Number(kpi.channelsReady) === 0 }">
        <span class="kv">{{ kpi.channelsReady || 0 }} / 4</span>
        <span class="kl">已接入通道</span>
      </div>
    </div>

    <div class="msg-main">
      <div class="msg-head">
        <el-tabs v-model="tab" class="msg-tabs">
          <el-tab-pane label="发送记录" name="log" />
          <el-tab-pane label="模板管理" name="tpl" />
          <el-tab-pane label="通道与黑名单" name="ch" />
        </el-tabs>
        <div class="msg-ops">
          <el-radio-group v-model="dayRange" size="small" @change="reloadLogs">
            <el-radio-button value="today">今日</el-radio-button>
            <el-radio-button value="week">近 7 天</el-radio-button>
            <el-radio-button value="all">全部</el-radio-button>
          </el-radio-group>
          <el-button :icon="Refresh" @click="refreshAll">刷新</el-button>
        <el-button :icon="Download" @click="exportTab">导出</el-button>
          <el-button type="primary" :icon="Promotion" @click="openSend()">发送消息</el-button>
        </div>
      </div>

      <!-- 发送记录 -->
      <div v-show="tab === 'log'">
        <ProTable ref="logTable" :columns="logColumns" :fetch="fetchLogs" selectable actions
          :action-width="112" storage-key="hms-cols-message-log" page-code="/message" hide-export
          @selection-change="onSelect">
          <template #toolbar>
            <el-button :icon="RefreshRight" :disabled="!selected.length" @click="retryBatch">批量重发</el-button>
          </template>
          <template #col-channel="{ row }">
            <el-tag size="small" :type="channelTag(row.channel)">{{ row.channelName }}</el-tag>
          </template>
          <template #col-send_status="{ row }">
            <el-tag size="small" :type="statusTag(row.send_status)">{{ row.statusText }}</el-tag>
          </template>
          <template #col-content_snapshot="{ row }">
            <span class="clip">{{ row.content_snapshot }}</span>
          </template>
          <template #col-retry_count="{ row }">
            <span :class="{ bad: Number(row.retry_count) > 0 }">{{ row.retry_count }}</span>
          </template>
          <template #actions="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button link type="primary" :disabled="row.send_status === 1" @click="retryOne(row)">重发</el-button>
          </template>
        </ProTable>
      </div>

      <!-- 模板管理 -->
      <div v-show="tab === 'tpl'" class="msg-pane">
        <div class="pane-bar">
          <el-input v-model="tplKeyword" placeholder="搜索模板编码 / 标题 / 内容" clearable style="width:260px"
            :prefix-icon="Search" @keyup.enter="loadTemplates" @clear="loadTemplates" />
          <el-select v-model="tplChannel" placeholder="全部通道" clearable style="width:130px" @change="loadTemplates">
            <el-option v-for="c in channelsOpt" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
          <el-button :icon="Plus" type="primary" @click="openTpl()">新增模板</el-button>
          <span class="pane-tip">变量用 <code>{name}</code> 形式占位，保存时自动识别并校验，缺变量不发（不补空串）</span>
        </div>
        <el-table :data="templates" size="small" border class="msg-table" v-loading="tplLoading">
          <el-table-column label="通道" width="90">
            <template #default="{ row }">
              <el-tag size="small" :type="channelTag(row.channel)">{{ row.channelName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="template_code" label="模板编码" width="170" />
          <el-table-column prop="title" label="标题" width="140" />
          <el-table-column prop="content" label="模板内容" min-width="320" show-overflow-tooltip />
          <el-table-column label="必填变量" min-width="180">
            <template #default="{ row }">
              <el-tag v-for="v in row.varList" :key="v" size="small" type="info" class="var-tag">{{ v }}</el-tag>
              <span v-if="!row.varList || !row.varList.length" class="mute">无变量</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="200" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openTpl(row)">编辑</el-button>
              <el-button link type="primary" @click="openSend(row)">发送</el-button>
              <el-button link type="primary" @click="toggleTpl(row)">{{ row.status === 1 ? '停用' : '启用' }}</el-button>
              <el-button link type="danger" @click="deleteTpl(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 通道与黑名单 -->
      <div v-show="tab === 'ch'" class="msg-pane">
        <div class="pane-bar">
          <strong>发送通道</strong>
          <span class="pane-tip">未接入服务商的通道发送会如实失败（不伪造成功）；「本地联调」只走链路不真实外发，
            「通用 HTTP 网关」可真实外发</span>
        </div>
        <div class="ch-grid">
          <div v-for="c in channels" :key="c.channelCode" class="ch-card" :class="{ on: c.ready === 1 && c.status === 1 }">
            <div class="ch-top">
              <span class="ch-name">{{ c.channelName }}</span>
              <el-tag size="small" :type="c.ready === 1 && c.status === 1 ? 'success' : 'info'">
                {{ c.status === 0 ? '已停用' : (c.ready === 1 ? '已接入' : '未接入') }}
              </el-tag>
            </div>
            <div class="ch-row"><i>服务商</i><b>{{ c.provider_name || '未接入' }}</b></div>
            <div class="ch-row"><i>签名</i><b>{{ c.sign_name || '—' }}</b></div>
            <div class="ch-row"><i>日上限</i><b>{{ Number(c.daily_limit) > 0 ? c.daily_limit + ' 条' : '不限' }}</b></div>
            <div class="ch-row"><i>地址</i><b class="clip">{{ c.endpoint || '—' }}</b></div>
            <div class="ch-foot">
              <el-button size="small" @click="openChannel(c)">配置</el-button>
              <el-button size="small" type="primary" plain @click="openTest(c)">试发</el-button>
            </div>
          </div>
        </div>

        <div class="pane-bar mt">
          <strong>黑名单</strong>
          <el-input v-model="blackKeyword" placeholder="搜索号码 / 原因" clearable style="width:220px"
            :prefix-icon="Search" @keyup.enter="loadBlacklist" @clear="loadBlacklist" />
          <el-button :icon="Plus" @click="openBlack()">加入黑名单</el-button>
        </div>
        <el-table :data="blacklist" size="small" border class="msg-table" v-loading="blackLoading">
          <el-table-column prop="receiver" label="收件地址" width="180" />
          <el-table-column label="通道" width="100">
            <template #default="{ row }">{{ row.channelName }}</template>
          </el-table-column>
          <el-table-column prop="reason" label="原因" min-width="200" show-overflow-tooltip />
          <el-table-column prop="expire_at" label="失效时间" width="170">
            <template #default="{ row }">{{ row.expire_at || '永久' }}</template>
          </el-table-column>
          <el-table-column prop="created_at" label="加入时间" width="170" />
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 1 ? 'danger' : 'info'">{{ row.status === 1 ? '生效' : '已解除' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100" fixed="right">
            <template #default="{ row }">
              <el-button v-if="row.status === 1" link type="primary" @click="removeBlack(row)">解除</el-button>
              <span v-else class="mute">—</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <!-- 发送消息 -->
    <el-dialog v-model="sendDlg" title="发送消息" width="560px" :close-on-click-modal="false">
      <el-form label-position="top" class="msg-form">
        <div class="form-2">
          <el-form-item label="通道" required>
            <el-select v-model="sendForm.channel" style="width:100%" @change="onSendChannel">
              <el-option v-for="c in channelsOpt" :key="c.value" :label="c.label" :value="c.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="模板" required>
            <el-select v-model="sendForm.templateCode" style="width:100%" filterable placeholder="选择模板"
              @change="onSendTemplate">
              <el-option v-for="t in sendTemplates" :key="t.id" :label="`${t.template_code} · ${t.title || ''}`" :value="t.template_code" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="收件人（手机号 / openId / 体检号）" required>
          <el-input v-model="sendForm.receiver" placeholder="例如 13800000000" :prefix-icon="Iphone" />
        </el-form-item>
        <div v-if="sendVars.length" class="var-box">
          <div class="var-title">模板变量（{{ sendVars.join('、') }}）</div>
          <div class="var-grid">
            <el-input v-for="v in sendVars" :key="v" v-model="sendForm.variables[v]" :placeholder="'{' + v + '}'">
              <template #prepend>{{ v }}</template>
            </el-input>
          </div>
        </div>
        <div class="preview">
          <div class="pv-title">预览 <span class="mute">（{{ previewText.length }} 字<span v-if="previewBill > 1"> · 短信约 {{ previewBill }} 条</span>）</span></div>
          <div class="pv-body">{{ previewText || '选择模板后自动渲染' }}</div>
        </div>
        <div class="var-foot">
          <span class="mute">同一收件人 60 分钟内已收到过该模板会被拦截；黑名单与通道日上限同样生效</span>
          <el-checkbox v-model="sendForm.force">忽略频次限制</el-checkbox>
        </div>
      </el-form>
      <template #footer>
        <div class="msg-foot">
          <el-button @click="sendDlg = false">取消</el-button>
          <el-button type="primary" :loading="sending" @click="submitSend">发送</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 模板编辑 -->
    <el-dialog v-model="tplDlg" :title="tplForm.id ? '编辑模板' : '新增模板'" width="600px" :close-on-click-modal="false">
      <el-form label-position="top" class="msg-form">
        <div class="form-2">
          <el-form-item label="通道" required>
            <el-select v-model="tplForm.channel" style="width:100%">
              <el-option v-for="c in channelsOpt" :key="c.value" :label="c.label" :value="c.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="模板编码" required>
            <el-input v-model="tplForm.templateCode" placeholder="大写字母/数字/下划线，如 PRE_EXAM_NOTICE" />
          </el-form-item>
        </div>
        <el-form-item label="标题">
          <el-input v-model="tplForm.title" placeholder="如 检前告知" />
        </el-form-item>
        <el-form-item label="模板内容" required>
          <el-input v-model="tplForm.content" type="textarea" :rows="4"
            placeholder="体检者{name}的{item}结果异常，请于{date}复查" />
        </el-form-item>
        <div class="var-hint">
          识别到变量：<el-tag v-for="v in tplVars" :key="v" size="small" type="info" class="var-tag">{{ v }}</el-tag>
          <span v-if="!tplVars.length" class="mute">无</span>
        </div>
        <div class="form-2">
          <el-form-item label="短信签名 / 公众号名称">
            <el-input v-model="tplForm.signName" placeholder="如【XX体检中心】" />
          </el-form-item>
          <el-form-item label="三方模板ID">
            <el-input v-model="tplForm.providerTemplateId" placeholder="微信模板消息 / 短信模板 CODE" />
          </el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="tplForm.remark" placeholder="用途说明" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="tplForm.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="msg-foot">
          <el-button @click="tplDlg = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitTpl">保存</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 通道配置 -->
    <el-dialog v-model="chDlg" :title="`通道配置 · ${chForm.channelName || ''}`" width="560px" :close-on-click-modal="false">
      <el-form label-position="top" class="msg-form">
        <el-form-item label="服务商" required>
          <el-select v-model="chForm.provider" style="width:100%">
            <el-option v-for="p in providers" :key="p.value" :label="`${p.label}${p.ready ? '' : '（需开通）'}`" :value="p.value" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="needEndpoint" label="网关地址（HTTP POST JSON）" required>
          <el-input v-model="chForm.endpoint" placeholder="https://your-gateway.example.com/sms/send" />
        </el-form-item>
        <div class="form-2">
          <el-form-item label="AccessKey / AppKey">
            <el-input v-model="chForm.accessKey" placeholder="选填，HTTP 网关会作为 Bearer" />
          </el-form-item>
          <el-form-item label="AccessSecret / AppSecret">
            <el-input v-model="chForm.accessSecret" type="password" show-password placeholder="选填" />
          </el-form-item>
        </div>
        <div class="form-2">
          <el-form-item label="短信签名 / 公众号">
            <el-input v-model="chForm.signName" />
          </el-form-item>
          <el-form-item label="三方模板ID">
            <el-input v-model="chForm.templateId" />
          </el-form-item>
        </div>
        <div class="form-2">
          <el-form-item label="日发送上限（0=不限）">
            <el-input-number v-model="chForm.dailyLimit" :min="0" :controls="false" style="width:100%" />
          </el-form-item>
          <el-form-item label="启用状态">
            <el-switch v-model="chForm.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
          </el-form-item>
        </div>
        <el-form-item label="标记为已接入（ready）">
          <el-switch v-model="chForm.ready" :active-value="1" :inactive-value="0" />
          <span class="mute" style="margin-left:8px">仅在真的配好服务商后打开；未接入时发送会如实失败</span>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="chForm.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="msg-foot">
          <el-button @click="chDlg = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitChannel">保存</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 通道试发 -->
    <el-dialog v-model="testDlg" :title="`试发 · ${testForm.channelName || ''}`" width="470px" :close-on-click-modal="false">
      <el-form label-position="top" class="msg-form">
        <el-form-item label="测试收件地址" required>
          <el-input v-model="testForm.receiver" placeholder="手机号 / openId" />
        </el-form-item>
        <div class="mute">试发会真实走一遍网关并落一条 <code>CHANNEL_TEST</code> 记录，失败原因会如实显示。</div>
      </el-form>
      <template #footer>
        <div class="msg-foot">
          <el-button @click="testDlg = false">取消</el-button>
          <el-button type="primary" :loading="sending" @click="submitTest">试发</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 黑名单新增 -->
    <el-dialog v-model="blackDlg" title="加入黑名单" width="470px" :close-on-click-modal="false">
      <el-form label-position="top" class="msg-form">
        <el-form-item label="收件地址" required>
          <el-input v-model="blackForm.receiver" placeholder="手机号 / openId" />
        </el-form-item>
        <el-form-item label="生效通道">
          <el-select v-model="blackForm.channelCode" clearable placeholder="全部通道" style="width:100%">
            <el-option v-for="c in channelCodes" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="原因">
          <el-input v-model="blackForm.reason" placeholder="投诉 / 退订 / 号码无效" />
        </el-form-item>
        <el-form-item label="失效时间（空=永久）">
          <el-date-picker v-model="blackForm.expireAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss"
            placeholder="永久有效" style="width:100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="msg-foot">
          <el-button @click="blackDlg = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitBlack">加入</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 记录详情 -->
    <el-drawer v-model="detailDlg" :title="`发送详情 · #${detail.id || ''}`" size="560px">
      <div class="dt-head">
        <el-tag :type="statusTag(detail.send_status)">{{ detail.statusText }}</el-tag>
        <el-tag :type="channelTag(detail.channel)">{{ detail.channelName }}</el-tag>
        <span class="mute">{{ detail.created_at }}</span>
      </div>
      <div class="dt-grid">
        <div class="dg"><i>模板</i><b>{{ detail.template_code }}</b></div>
        <div class="dg"><i>收件人</i><b>{{ detail.receiver_addr }}</b></div>
        <div class="dg"><i>服务商</i><b>{{ detail.provider || '—' }}</b></div>
        <div class="dg"><i>三方流水号</i><b>{{ detail.third_msg_id || '—' }}</b></div>
        <div class="dg"><i>计费条数</i><b>{{ detail.bill_count || 1 }}</b></div>
        <div class="dg"><i>重试次数</i><b>{{ detail.retry_count || 0 }} / 3</b></div>
        <div class="dg"><i>发送人</i><b>{{ detail.send_by || '系统' }}</b></div>
        <div class="dg"><i>业务单据</i><b>{{ detail.biz_type || '—' }} {{ detail.biz_id || '' }}</b></div>
      </div>
      <div class="dt-block">
        <div class="dt-title">消息内容</div>
        <div class="dt-content">{{ detail.content_snapshot }}</div>
      </div>
      <div v-if="detail.fail_reason" class="dt-block">
        <div class="dt-title">失败/拦截原因</div>
        <div class="dt-content bad">{{ detail.fail_reason }}</div>
      </div>
      <div class="dt-block">
        <div class="dt-title">处理时间线</div>
        <el-timeline>
          <el-timeline-item v-for="(t, i) in detail.timeline || []" :key="i" :timestamp="t.time" placement="top">
            <div class="tl-title">{{ t.title }}</div>
            <div class="mute">{{ t.desc }}</div>
          </el-timeline-item>
        </el-timeline>
      </div>
      <template #footer>
        <div class="msg-foot">
          <el-button @click="detailDlg = false">关闭</el-button>
          <el-button type="primary" :disabled="detail.send_status === 1" :loading="sending" @click="retryOne(detail, true)">重发</el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { Refresh, RefreshRight, Promotion, Plus, Search, Iphone, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { messageCenterApi } from '@/api'

const tab = ref('log')
const dayRange = ref('today')
const kpi = reactive({})
const saving = ref(false)
const sending = ref(false)

const channelsOpt = [
  { value: 1, label: '短信' },
  { value: 2, label: '微信' },
  { value: 3, label: '语音' },
  { value: 4, label: '站内' }
]
const channelCodes = [
  { value: 'SMS', label: '短信' },
  { value: 'WECHAT', label: '微信' },
  { value: 'VOICE', label: '语音' },
  { value: 'SITE', label: '站内' }
]
const providerReadyMap = { LOCAL: 1, HTTP_GATEWAY: 1 }

function channelTag(c) {
  return { 1: 'primary', 2: 'success', 3: 'warning', 4: 'info' }[Number(c)] || 'info'
}
function statusTag(s) {
  return { 1: 'success', 2: 'danger', 3: 'info', 4: 'warning' }[Number(s)] || 'info'
}
function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function weekAgoStr() {
  const d = new Date()
  d.setDate(d.getDate() - 6)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ---------- 看板 ----------
async function loadSummary() {
  try {
    const d = await messageCenterApi.summary()
    Object.keys(kpi).forEach((k) => delete kpi[k])
    Object.assign(kpi, d || {})
  } catch (e) {
    console.warn('[message] summary 不可用', e?.message || e)
  }
}

// ---------- 发送记录 ----------
const logTable = ref()
/* 顶部「导出」：发送记录只导当前页（ProTable 兜底 CSV） */
function exportTab () {
  if (logTable.value && logTable.value.doExport) logTable.value.doExport()
  else ElMessage.warning('表格还没准备好')
}
const selected = ref([])
const logColumns = [
  { prop: 'id', label: '记录号', width: 84, defaultHidden: true },
  { prop: 'channel', label: '通道', width: 82, search: true, searchType: 'select', options: channelsOpt.map((c) => ({ value: c.value, label: c.label })) },
  { prop: 'send_status', label: '状态', width: 100, search: true, searchType: 'select', options: [
    { value: 0, label: '待发送' }, { value: 1, label: '成功' }, { value: 2, label: '失败待重试' },
    { value: 3, label: '已放弃' }, { value: 4, label: '已拦截' }
  ] },
  { prop: 'template_code', label: '模板', width: 150 },
  { prop: 'receiver_addr', label: '收件人', width: 132, search: true },
  { prop: 'content_snapshot', label: '内容', minWidth: 200 },
  { prop: 'created_at', label: '创建时间', width: 160, sortable: true },
  { prop: 'retry_count', label: '重试', width: 76, defaultHidden: true },
  { prop: 'fail_reason', label: '失败原因', minWidth: 180, defaultHidden: true }
]
function fetchLogs(params) {
  const p = { ...params }
  if (dayRange.value === 'today') p.start = todayStr()
  if (dayRange.value === 'week') p.start = weekAgoStr()
  if (p.send_status !== undefined && p.send_status !== '') p.status = p.send_status
  if (p.receiver_addr) { p.receiver = p.receiver_addr; delete p.receiver_addr }
  delete p.send_status
  delete p.template_code
  return messageCenterApi.logList(p)
    .then((d) => ({ list: d?.list || [], total: d?.total || 0 }))
    .catch((e) => {
      console.warn('[message] 发送记录加载失败', p, e?.message || e)
      return { list: [], total: 0 }
    })
}
function reloadLogs() {
  logTable.value?.load?.()
  loadSummary()
}
function onSelect(v) { selected.value = v }

async function retryOne(row, fromDrawer = false) {
  try {
    const r = await messageCenterApi.retryOne(row.id, '')
    if (r?.ok) ElMessage.success('重发成功')
    else ElMessage.warning(r?.message || '重发失败，原因已记录')
    if (fromDrawer) await openDetail(row)
    reloadLogs()
  } catch (e) {
    ElMessage.error(e?.message || '重发失败')
  }
}
async function retryBatch() {
  if (!selected.value.length) return
  try {
    await ElMessageBox.confirm(`确认重发选中的 ${selected.value.length} 条记录？`, '批量重发', { type: 'warning' })
  } catch { return }
  try {
    const r = await messageCenterApi.retryBatch(selected.value.map((x) => x.id), '')
    ElMessage.success(`成功 ${r?.ok || 0} 条，失败 ${r?.fail || 0} 条`)
    reloadLogs()
  } catch (e) {
    ElMessage.error(e?.message || '批量重发失败')
  }
}

const detailDlg = ref(false)
const detail = reactive({})
async function openDetail(row) {
  try {
    const d = await messageCenterApi.logDetail(row.id)
    Object.keys(detail).forEach((k) => delete detail[k])
    Object.assign(detail, d || {})
    detailDlg.value = true
  } catch (e) {
    ElMessage.error(e?.message || '详情加载失败')
  }
}

// ---------- 模板 ----------
const templates = ref([])
const tplLoading = ref(false)
const tplKeyword = ref('')
const tplChannel = ref(null)
const tplDlg = ref(false)
const tplForm = reactive({ id: null, channel: 1, templateCode: '', title: '', content: '', signName: '', providerTemplateId: '', remark: '', status: 1 })
const tplVars = computed(() => parseVars(tplForm.content))

function parseVars(text) {
  const out = []
  if (!text) return out
  const re = /\{([A-Za-z0-9_]+)\}/g
  let m
  while ((m = re.exec(text))) if (!out.includes(m[1])) out.push(m[1])
  return out
}
async function loadTemplates() {
  tplLoading.value = true
  try {
    const list = await messageCenterApi.templateList({ keyword: tplKeyword.value || undefined, channel: tplChannel.value || undefined })
    templates.value = Array.isArray(list) ? list : []
  } catch (e) {
    templates.value = []
  } finally {
    tplLoading.value = false
  }
}
function openTpl(row) {
  if (row) Object.assign(tplForm, {
    id: row.id, channel: row.channel, templateCode: row.template_code, title: row.title || '',
    content: row.content, signName: row.sign_name || '', providerTemplateId: row.provider_template_id || '',
    remark: row.remark || '', status: row.status
  })
  else Object.assign(tplForm, { id: null, channel: 1, templateCode: '', title: '', content: '', signName: '', providerTemplateId: '', remark: '', status: 1 })
  tplDlg.value = true
}
async function submitTpl() {
  if (!tplForm.templateCode.trim()) return ElMessage.warning('请填写模板编码')
  if (!tplForm.content.trim()) return ElMessage.warning('请填写模板内容')
  saving.value = true
  try {
    await messageCenterApi.templateSave({ ...tplForm })
    ElMessage.success('已保存')
    tplDlg.value = false
    loadTemplates()
    loadSummary()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
async function toggleTpl(row) {
  try {
    await messageCenterApi.templateToggle(row.id)
    loadTemplates()
  } catch (e) {
    ElMessage.error(e?.message || '操作失败')
  }
}
async function deleteTpl(row) {
  try {
    await ElMessageBox.confirm(`确认删除模板 ${row.template_code}？`, '删除模板', { type: 'warning' })
  } catch { return }
  try {
    await messageCenterApi.templateDelete(row.id)
    ElMessage.success('已删除')
    loadTemplates()
  } catch (e) {
    ElMessage.error(e?.message || '删除失败')
  }
}

// ---------- 通道 ----------
const channels = ref([])
const providers = ref([])
const chDlg = ref(false)
const chForm = reactive({ channelCode: '', channelName: '', provider: 'NONE', endpoint: '', accessKey: '', accessSecret: '', signName: '', templateId: '', dailyLimit: 0, ready: 0, status: 1, remark: '' })
const needEndpoint = computed(() => ['HTTP_GATEWAY'].includes(chForm.provider))

async function loadChannels() {
  try {
    const [list, opts] = await Promise.all([messageCenterApi.channelList(), messageCenterApi.providerOptions()])
    channels.value = Array.isArray(list) ? list : []
    providers.value = Array.isArray(opts) ? opts : []
  } catch (e) {
    channels.value = []
  }
}
function openChannel(c) {
  Object.assign(chForm, {
    channelCode: c.channelCode, channelName: c.channelName, provider: c.provider || 'NONE',
    endpoint: c.endpoint || '', accessKey: c.access_key || '', accessSecret: c.access_secret || '',
    signName: c.sign_name || '', templateId: c.template_id || '', dailyLimit: Number(c.daily_limit) || 0,
    ready: Number(c.ready) || 0, status: Number(c.status ?? 1), remark: c.remark || ''
  })
  chDlg.value = true
}
async function submitChannel() {
  saving.value = true
  try {
    await messageCenterApi.channelSave({ ...chForm })
    ElMessage.success('通道已保存')
    chDlg.value = false
    loadChannels()
    loadSummary()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
const testDlg = ref(false)
const testForm = reactive({ channelCode: '', channelName: '', receiver: '' })
function openTest(c) {
  testForm.channelCode = c.channelCode
  testForm.channelName = c.channelName
  testForm.receiver = ''
  testDlg.value = true
}
async function submitTest() {
  if (!testForm.receiver.trim()) return ElMessage.warning('请填写测试收件地址')
  sending.value = true
  try {
    const r = await messageCenterApi.channelTest({ channelCode: testForm.channelCode, receiver: testForm.receiver })
    if (r?.ok) ElMessage.success(r.message || '试发成功')
    else ElMessage.warning(r?.message || '试发失败，原因已记录')
    testDlg.value = false
    loadSummary()
  } catch (e) {
    ElMessage.error(e?.message || '试发失败')
  } finally {
    sending.value = false
  }
}

// ---------- 黑名单 ----------
const blacklist = ref([])
const blackLoading = ref(false)
const blackKeyword = ref('')
const blackDlg = ref(false)
const blackForm = reactive({ receiver: '', channelCode: '', reason: '', expireAt: '' })
async function loadBlacklist() {
  blackLoading.value = true
  try {
    const d = await messageCenterApi.blacklist({ pageNum: 1, pageSize: 200, keyword: blackKeyword.value || undefined })
    blacklist.value = d?.list || []
  } catch (e) {
    blacklist.value = []
  } finally {
    blackLoading.value = false
  }
}
function openBlack() {
  Object.assign(blackForm, { receiver: '', channelCode: '', reason: '', expireAt: '' })
  blackDlg.value = true
}
async function submitBlack() {
  if (!blackForm.receiver.trim()) return ElMessage.warning('请填写收件地址')
  saving.value = true
  try {
    await messageCenterApi.blacklistSave({ ...blackForm, createdBy: '' })
    ElMessage.success('已加入黑名单')
    blackDlg.value = false
    loadBlacklist()
    loadSummary()
  } catch (e) {
    ElMessage.error(e?.message || '加入失败')
  } finally {
    saving.value = false
  }
}
async function removeBlack(row) {
  try {
    await messageCenterApi.blacklistRemove(row.id)
    ElMessage.success('已解除')
    loadBlacklist()
    loadSummary()
  } catch (e) {
    ElMessage.error(e?.message || '解除失败')
  }
}

// ---------- 发送弹窗 ----------
const sendDlg = ref(false)
const sendTemplates = ref([])
const sendForm = reactive({ channel: 1, templateCode: '', receiver: '', variables: {}, force: false })
const sendVars = computed(() => {
  const t = sendTemplates.value.find((x) => x.template_code === sendForm.templateCode)
  return t?.varList || []
})
const previewText = computed(() => {
  const t = sendTemplates.value.find((x) => x.template_code === sendForm.templateCode)
  if (!t) return ''
  return (t.content || '').replace(/\{([A-Za-z0-9_]+)\}/g, (_, k) => sendForm.variables[k] || `{${k}}`)
})
const previewBill = computed(() => (Number(sendForm.channel) === 1 ? Math.max(1, Math.ceil(previewText.value.length / 70)) : 1))

async function loadSendTemplates() {
  try {
    const list = await messageCenterApi.templateList({ channel: sendForm.channel, status: 1 })
    sendTemplates.value = Array.isArray(list) ? list : []
  } catch (e) {
    sendTemplates.value = []
  }
}
function openSend(row) {
  sendForm.receiver = ''
  sendForm.variables = {}
  sendForm.force = false
  sendDlg.value = true
  if (row && row.template_code) {
    sendForm.channel = row.channel
    loadSendTemplates().then(() => { sendForm.templateCode = row.template_code })
  } else {
    sendForm.templateCode = ''
    loadSendTemplates()
  }
}
function onSendChannel() {
  sendForm.templateCode = ''
  sendForm.variables = {}
  loadSendTemplates()
}
function onSendTemplate() {
  sendForm.variables = {}
}
async function submitSend() {
  if (!sendForm.templateCode) return ElMessage.warning('请选择模板')
  if (!sendForm.receiver.trim()) return ElMessage.warning('请填写收件人')
  const missing = sendVars.value.filter((v) => !(sendForm.variables[v] || '').trim())
  if (missing.length) return ElMessage.warning(`模板变量未填：${missing.join('、')}`)
  sending.value = true
  try {
    const r = await messageCenterApi.send({
      templateCode: sendForm.templateCode,
      channel: sendForm.channel,
      receiver: sendForm.receiver.trim(),
      variables: sendForm.variables,
      force: sendForm.force
    })
    if (r?.ok) {
      ElMessage.success(r.message || '已发送')
      sendDlg.value = false
    } else {
      ElMessage.warning(r?.message || '发送失败，原因已记录')
    }
    reloadLogs()
  } catch (e) {
    ElMessage.error(e?.message || '发送失败')
  } finally {
    sending.value = false
  }
}

function refreshAll() {
  loadSummary()
  if (tab.value === 'log') reloadLogs()
  if (tab.value === 'tpl') loadTemplates()
  if (tab.value === 'ch') { loadChannels(); loadBlacklist() }
}

onMounted(() => {
  loadSummary()
  loadChannels()
  loadTemplates()
  loadBlacklist()
})
</script>

<style scoped lang="scss">
.msg-page { display: flex; flex-direction: column; gap: 12px; }
.msg-kpis { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceff3; border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 4px; }
.kpi .kv { font-size: 20px; font-weight: 700; color: #1f2937; line-height: 1.2; }
.kpi .kl { font-size: 12px; color: #8a94a6; }
.kpi.ok .kv { color: #0f766e; }
.kpi.hot { border-color: #f3c9c2; background: #fff8f7; }
.kpi.hot .kv { color: #dd4a3a; }
.kpi.warn .kv { color: #b45309; }

.msg-main { background: #fff; border-radius: 10px; padding: 0 14px 14px; border: 1px solid #eceff3; }
.msg-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.msg-tabs :deep(.el-tabs__header) { margin: 0; }
.msg-tabs :deep(.el-tabs__nav-wrap::after) { display: none; }
.msg-ops { display: flex; align-items: center; gap: 8px; }

.msg-pane { padding-top: 12px; display: flex; flex-direction: column; gap: 10px; }
.pane-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.pane-bar.mt { margin-top: 18px; }
.pane-tip { font-size: 12px; color: #8a94a6; }
.msg-table { width: 100%; }
/* 表格里标签与文本一律单行，窄列不换行破坏行高 */
.msg-page :deep(.el-table .cell) { white-space: nowrap; }
.msg-page :deep(.el-table .el-tag) { white-space: nowrap; }
.var-tag { margin: 0 4px 2px 0; }
.mute { color: #98a2b3; font-size: 12px; }
.clip { display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bad { color: #dd4a3a; }

.ch-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 10px; }
.ch-card { border: 1px solid #eceff3; border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 6px; background: #fcfcfd; }
.ch-card.on { border-color: #b7ddd6; background: #f4fbf9; }
.ch-top { display: flex; align-items: center; justify-content: space-between; }
.ch-name { font-weight: 700; color: #1f2937; }
.ch-row { display: flex; align-items: center; gap: 8px; font-size: 12px; }
.ch-row i { color: #98a2b3; font-style: normal; min-width: 42px; }
.ch-row b { color: #374151; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ch-foot { display: flex; gap: 8px; margin-top: 4px; }

.msg-form :deep(.el-form-item) { margin-bottom: 12px; }
.msg-form :deep(.el-form-item__label) { font-size: 12px; color: #6b7280; padding-bottom: 2px; }
.form-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.var-box { border: 1px dashed #d7dee8; border-radius: 8px; padding: 10px; margin-bottom: 12px; }
.var-title { font-size: 12px; color: #6b7280; margin-bottom: 8px; }
.var-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.preview { border: 1px solid #eceff3; border-radius: 8px; padding: 10px; background: #fbfbfc; }
.pv-title { font-size: 12px; color: #6b7280; margin-bottom: 6px; }
.pv-body { font-size: 13px; color: #1f2937; line-height: 1.6; white-space: pre-wrap; }
.var-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; flex-wrap: wrap; }
.msg-foot { display: flex; justify-content: flex-end; gap: 8px; }
.var-hint { font-size: 12px; color: #6b7280; margin: -4px 0 12px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

.dt-head { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
.dt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dg { background: #fafbfc; border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; }
.dg i { font-style: normal; font-size: 12px; color: #98a2b3; }
.dg b { font-size: 13px; color: #1f2937; font-weight: 600; word-break: break-all; }
.dt-block { margin-top: 16px; }
.dt-title { font-size: 12px; color: #6b7280; margin-bottom: 6px; }
.dt-content { background: #fafbfc; border-radius: 8px; padding: 10px; font-size: 13px; line-height: 1.6; white-space: pre-wrap; }
.tl-title { font-size: 13px; font-weight: 600; color: #1f2937; }

@media (max-width: 1200px) {
  .msg-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .msg-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .form-2, .var-grid, .dt-grid { grid-template-columns: 1fr; }
}
</style>
