<template>
  <div class="page">
    <el-tabs v-model="tab" type="border-card">
      <el-tab-pane label="基础参数" name="base">
        <el-form :model="cfg" label-position="top" class="form">
          <el-form-item label="机构名称"><el-input v-model="cfg.orgName" /></el-form-item>
          <el-form-item label="报告 PDF 下载模式">
            <el-radio-group v-model="cfg.reportPdfMode"><el-radio-button value="实时生成">实时生成</el-radio-button><el-radio-button value="预生成">预生成</el-radio-button></el-radio-group>
            <div class="hint">与小程序、团体端共用同一配置</div>
          </el-form-item>
          <el-form-item label="自助机打印模式">
            <el-radio-group v-model="cfg.kioskPrintMode"><el-radio-button value="local">前端本地打印（默认）</el-radio-button><el-radio-button value="backend">后端生成 PDF 下发</el-radio-button></el-radio-group>
            <div class="hint">默认把早高峰并发压力分散到各台自助机；也可在「自助机配置」页单独调整</div>
          </el-form-item>
          <el-form-item label="阳性告警总开关"><el-switch v-model="cfg.alertEnabled" active-text="开启" inactive-text="关闭" /></el-form-item>
          <el-form-item label="人脸核验总开关"><el-switch v-model="cfg.faceEnabled" active-text="开启" inactive-text="关闭" /><div class="hint">团体查看员工、批量导出、报告批量下载均强制核验并抓拍留存</div></el-form-item>
          <el-form-item label="小程序报告前核验"><el-switch v-model="cfg.miniappFace" active-text="开启" inactive-text="关闭" /></el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="消息模板" name="template">
        <el-form :model="cfg" label-width="180px" class="form">
          <el-form-item label="A/B 级阳性通知模板"><el-input v-model="cfg.tplAb" type="textarea" :rows="3" /></el-form-item>
          <el-form-item label="随访任务提醒模板"><el-input v-model="cfg.tplFollowup" type="textarea" :rows="3" /></el-form-item>
          <el-form-item label="复查提醒模板"><el-input v-model="cfg.tplRecheck" type="textarea" :rows="3" /></el-form-item>
          <el-form-item label="短信签名"><el-input v-model="cfg.smsSign" style="width:260px" /></el-form-item>
          <div class="hint">支持变量：{name} 姓名、{item} 项目、{level} 分级、{date} 日期、{org} 机构名</div>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="文件与存储" name="storage">
        <el-form :model="cfg" label-width="180px" class="form">
          <el-form-item label="本地存储目录"><el-input v-model="cfg.storagePath" /></el-form-item>
          <el-form-item label="文件保留天数"><el-input-number v-model="cfg.retentionDays" :min="1" :max="3650" /></el-form-item>
          <el-form-item label="删除策略">
            <el-select v-model="cfg.deleteStrategy" style="width:260px"><el-option label="到期自动清理" value="auto" /><el-option label="仅标记不物理删除" value="mark" /><el-option label="手动清理" value="manual" /></el-select>
          </el-form-item>
          <el-form-item label="对象存储预留"><el-switch v-model="cfg.ossReady" active-text="预留实现" inactive-text="仅本地" /><div class="hint">已抽象 FileStorageService 接口，可切换对象存储实现而不改业务代码</div></el-form-item>
          <el-form-item label="抓拍图片留存"><el-switch v-model="cfg.faceKeep" active-text="留存" inactive-text="不留存" /><div class="hint">合规要求：核验抓拍须留存并记录操作人、工号、姓名、IP、时间</div></el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="定时任务与消息" name="job">
        <el-form :model="cfg" label-width="180px" class="form">
          <el-form-item label="最大重试次数"><el-input-number v-model="cfg.maxRetry" :min="1" :max="5" /><span class="hint">最多 5 次，失败落库并支持后台手动重发</span></el-form-item>
          <el-form-item label="重试间隔（秒）"><el-input v-model="cfg.retryInterval" style="width:260px" placeholder="如 10,30,60,120,300" /></el-form-item>
          <el-divider content-position="left">定时任务开关（可手动触发、保存执行日志）</el-divider>
          <el-form-item v-for="j in jobs" :key="j.key" :label="j.label"><el-switch v-model="cfg.jobs[j.key]" active-text="启用" inactive-text="停用" /></el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="数据权限与合规" name="scope">
        <el-descriptions :column="1" border class="scope-desc">
          <el-descriptions-item label="院内三级数据权限">完整查看 / 仅项目结果 / 不可查看，按院区隔离</el-descriptions-item>
          <el-descriptions-item label="团体数据隔离">按 company_id 隔离，团体对接人仅可见本单位员工</el-descriptions-item>
          <el-descriptions-item label="客户授权">员工可在小程序自主关闭团体查看本人报告权限</el-descriptions-item>
          <el-descriptions-item label="审计日志">团体查看员工、批量导出、报告批量下载记录操作人、工号、姓名、IP、时间</el-descriptions-item>
          <el-descriptions-item label="对外接口">API / 视图 / WebService 三类方式；IP 白名单与 AppKey + 时间戳签名二选一</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>

      <!-- V2.0 新增：系统参数中心（按机构维度，修改后缓存刷新） -->
      <el-tab-pane label="V2.0 参数中心" name="v2param">
        <el-alert type="info" :closable="false" show-icon class="hint-alert"
          title="系统参数中心（sys_param）"
          description="登记必填项、筛选条件记忆、菜单折叠策略、报告下载模式、自助机打印模式、结算与收费模式（settle.charge.mode：结算+收费 / 结算收费分开）、导检单打印方式（print.guide.engine：积木报表 / iText / HTML）、导检单版式（print.guide.layout）、出纸打印机（print.printer.name，留空=虚拟打印存 PDF 到 print.pdf.dir）、体检中心抬头与页脚（print.center.name / nameEn / addr / tel，咨询电话亦在此修改）、导检单重要提示（print.guide.tip）、扫码查报告二维码图片（print.guide.qrcode，可上传图片，留空按体检号自动生成）、关闭标签页是否提示（tab.close.confirm，默认不提示）、智能客服悬浮球显示隐藏（ui.ai.float.show，隐藏后可用该参数再打开；悬浮球本身可拖动、双击复位）、个人最大折扣率均由参数中心统一配置；修改后本地缓存立即刷新并即时生效。" />
                <div style="margin:8px 0">
          <el-button size="small" :icon="Download" @click="exportMain">导出参数表</el-button>
        </div>
<el-table class="exp-main" :data="paramRows" border size="small">
          <el-table-column prop="paramName" label="参数名称" min-width="200" />
          <el-table-column prop="paramKey" label="参数键" min-width="230" />
          <el-table-column prop="groupCode" label="分组" width="100" />
          <el-table-column label="当前值" min-width="230">
            <template #default="s">
              <el-select v-if="paramOptions(s.row.paramKey)" v-model="s.row.paramValue" size="small" style="width:100%"
                :placeholder="s.row.paramKey === PRINTER_PARAM ? '不使用打印机（虚拟打印，PDF 存目录）' : '请选择'">
                <el-option v-for="o in paramOptions(s.row.paramKey)" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
              <!-- 报告二维码：上传图片后以 base64 存参数，PDF 与 HTML 两条通道同时生效 -->
              <div v-else-if="s.row.paramKey === QRCODE_PARAM" class="qr-param">
                <img v-if="s.row.paramValue" :src="s.row.paramValue" class="qr-thumb" alt="二维码预览" />
                <div v-else class="qr-empty">未上传</div>
                <div class="qr-ops">
                  <el-upload :auto-upload="false" :show-file-list="false" accept="image/*"
                    :on-change="(f) => onQrPicked(f, s.row)">
                    <el-button size="small">上传图片</el-button>
                  </el-upload>
                  <el-button v-if="s.row.paramValue" link type="danger" size="small"
                    @click="s.row.paramValue = ''">清除</el-button>
                </div>
                <div class="qr-tip">留空则按体检号自动生成二维码</div>
              </div>
              <el-input v-else v-model="s.row.paramValue" size="small" type="textarea" :rows="s.row.paramKey === GUIDE_TIP_PARAM ? 3 : 1"
                :placeholder="s.row.paramKey === CENTER_NAME_EN ? '留空则抬头不打印英文副标题' : ''" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100">
            <template #default="s"><el-button link type="primary" size="small" @click="saveParam(s.row)">保存</el-button></template>
          </el-table-column>
        </el-table>
        <div class="hint mt8">{{ paramRows.length }} 个内置参数 · 修改后自动刷新缓存 · 默认值见 sql/v2-upgrade.sql</div>
        <el-button class="mt8" @click="loadV2Params">刷新参数</el-button>
      </el-tab-pane>
    </el-tabs>
    <div class="save-bar">
      <el-button @click="reset">恢复默认</el-button>
      <el-button v-perm="'sys:config'" type="primary" :loading="saving" @click="save">保存配置</el-button>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { exportElTableCsv } from '@/utils/exportTable'
/* 「V2.0 参数中心」页签的导出：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '系统参数_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { configApi, safeCall } from '@/api'
import { v2Api, v2Try, logAction, defaultParams } from '@/utils/v2'
import { invalidateGuideEngine } from '@/utils/printEngine'

const tab = ref('base')
const saving = ref(false)
const paramRows = ref([])
const jobs = [
  { key: 'recheck', label: '复查提醒' }, { key: 'overdue', label: '随访逾期提醒' },
  { key: 'assign', label: '工单自动分配' }, { key: 'summary', label: '统计汇总' }
]
const defaults = () => ({
  orgName: '多院区体检中心', reportPdfMode: '实时生成', kioskPrintMode: 'local',
  alertEnabled: true, faceEnabled: true, miniappFace: false,
  tplAb: '【{org}】{name} 您好，{item} 结果为 {level} 级阳性，请及时联系健康管理师复查（{date}）。',
  tplFollowup: '【{org}】您有一条随访任务待处理，请联系健康管理师确认复查时间。',
  tplRecheck: '【{org}】{name} 您好，{item} 需在 {date} 前复查，请合理安排时间。',
  smsSign: '体检中心',
  storagePath: 'D:/hms-data/files', retentionDays: 365, deleteStrategy: 'auto', ossReady: true, faceKeep: true,
  maxRetry: 5, retryInterval: '10,30,60,120,300',
  jobs: { recheck: true, overdue: true, assign: true, summary: false }
})
const cfg = reactive(defaults())
const KEY = 'hms_system_config'
const paramSelects = {
  'table.filter.remember': [{ value: 'true', label: '开启记忆' }, { value: 'false', label: '关闭记忆' }],
  'menu.collapse.persist': [{ value: 'local', label: '浏览器本地' }, { value: 'account', label: '账号存储' }],
  'report.pdf.mode': [{ value: 'online', label: '实时生成' }, { value: 'pre', label: '预生成' }],
  'print.mode': [{ value: 'local', label: '前端本地打印' }, { value: 'server', label: '后端下发 PDF' }],
  'print.guide.engine': [
    { value: 'JIMU', label: '积木报表（JimuReport）' },
    { value: 'ITEXT', label: 'iText PDF 模板' },
    { value: 'HTML', label: 'HTML 本地模板' }
  ],
  'print.guide.layout': [
    { value: 'STD', label: '标准表格' },
    { value: 'ZONE', label: '分区勾选' },
    { value: 'TIMELINE', label: '时段行程（行程单）' },
    { value: 'COMPACT', label: '双栏紧凑' },
    { value: 'CARD', label: '卡片清单（核对单）' },
    { value: 'CUSTOM', label: '自定义设计稿' }
  ],
  'tab.close.confirm': [
    { value: 'false', label: '不提示（直接关闭）' },
    { value: 'true', label: '弹窗确认' }
  ],
  /** 智能客服悬浮球：显示 / 隐藏（隐藏后可用参数再打开） */
  'ui.ai.float.show': [
    { value: 'true', label: '显示悬浮球' },
    { value: 'false', label: '隐藏悬浮球' }
  ],
  'settle.charge.mode': [
    { value: 'BOTH', label: '结算+收费（同一界面收款）' },
    { value: 'SEPARATE', label: '结算收费分开（收费台单独收费）' }
  ],
  /** 电子签名/签章三模式：国密（SM2/SM3）、RSA、第三方签章服务商 */
  'sign.mode': [
    { value: 'GM', label: '国密（SM2/SM3）' },
    { value: 'RSA', label: 'RSA（SHA-256）' },
    { value: 'THIRD', label: '第三方签章服务商' }
  ],
  /** C 端（受检者自助）交付形态三选一 */
  'c.end.mode': [
    { value: 'MINIAPP', label: '微信小程序' },
    { value: 'MP_H5', label: '公众号 H5' },
    { value: 'H5', label: '独立 H5（扫码/短信链接）' }
  ]
}
const printers = ref([])
const PRINTER_PARAM = 'print.printer.name'
const CENTER_NAME_EN = 'print.center.nameEn'
/** 导检单页脚「扫码查报告」二维码图片（base64 data URL） */
const QRCODE_PARAM = 'print.guide.qrcode'
/** 导检单「重要提示」文案 */
const GUIDE_TIP_PARAM = 'print.guide.tip'
/** 导检单页脚咨询电话 */
const CENTER_TEL_PARAM = 'print.center.tel'
/** 上传二维码图片：转 base64 data URL 存参数（后端 iText 与前端 HTML 模板都能直接取用） */
function onQrPicked(file, row) {
  const raw = file?.raw
  if (!raw) return
  if (!/^image\//.test(raw.type || '')) { ElMessage.warning('请选择图片文件（png / jpg / gif）'); return }
  if (raw.size > 1024 * 1024) { ElMessage.warning('二维码图片请控制在 1MB 以内，避免参数过大'); return }
  const reader = new FileReader()
  reader.onload = () => {
    row.paramValue = String(reader.result || '')
    ElMessage.success('图片已读取，点「保存」后导检单立即使用该二维码')
  }
  reader.onerror = () => ElMessage.error('图片读取失败，请重试')
  reader.readAsDataURL(raw)
}
function paramOptions(key) {
  if (key === PRINTER_PARAM) {
    return [
      { value: '', label: '不使用打印机（虚拟打印，PDF 存目录）' },
      { value: 'DEFAULT', label: '系统默认打印机' },
      ...printers.value.map((p) => ({ value: p.name, label: p.name + (p.default ? '（默认）' : '') }))
    ]
  }
  return paramSelects[key] || null
}
async function loadPrinters() {
  const list = await v2Try(v2Api.printPrinters(), [])
  printers.value = Array.isArray(list) ? list : []
}
async function loadV2Params() {
  const list = await v2Try(v2Api.params(), [])
  paramRows.value = (Array.isArray(list) && list.length ? list : Object.keys(defaultParams).map((paramKey) => ({
    paramKey, paramName: paramKey, paramValue: defaultParams[paramKey], groupCode: 'common', defaultValue: defaultParams[paramKey]
  }))).map((p) => ({ ...p }))
}
async function saveParam(row) {
  const res = await v2Try(v2Api.paramSave(row.paramKey, row.paramValue), null)
  logAction('system-param', 'param.save', `修改系统参数 ${row.paramKey}=${row.paramValue}`)
  // 导检单打印方式变更后立即生效：清掉前端缓存，下一次打印/预览回源读取新值
  if (row.paramKey === 'print.guide.engine') {
    invalidateGuideEngine()
    ElMessage.success(`导检单打印方式已切换为「${paramLabel(row.paramKey, row.paramValue)}」，下次打印即时生效`)
    await loadV2Params()
    return
  }
  if (row.paramKey === PRINTER_PARAM) {
    const target = String(row.paramValue || '').trim()
    ElMessage.success(target
      ? `出纸打印机已设为「${paramLabel(row.paramKey, row.paramValue)}」，打印时真实送纸`
      : '已改为虚拟打印机：未配置打印机时 PDF 存到「虚拟打印目录」')
    await loadV2Params()
    return
  }
  ElMessage.success(`参数 ${row.paramKey} 已保存并刷新缓存'`)
  // 导检单抬头 / 重要提示 / 二维码 / 电话变更后，清掉打印端的抬头缓存，下次预览即时生效
  if ([QRCODE_PARAM, GUIDE_TIP_PARAM, CENTER_TEL_PARAM, 'print.center.name', 'print.center.nameEn', 'print.center.addr']
    .includes(row.paramKey)) {
    invalidateGuideEngine()
  }
  // 通知前端各组件（如顶部标签栏）参数已变更，立即回源读取新值
  window.dispatchEvent(new CustomEvent('hms:param-changed', { detail: { key: row.paramKey, value: row.paramValue } }))
  await loadV2Params()
}
function paramLabel(key, value) {
  return (paramSelects[key] || []).find((o) => o.value === value)?.label || value
}
onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (saved) Object.assign(cfg, saved, { jobs: { ...cfg.jobs, ...(saved.jobs || {}) } })
  } catch (e) { /* 忽略损坏配置 */ }
  loadV2Params()
  loadPrinters()
  logAction('system-param', 'page.open', '打开系统参数中心')
})
async function save() {
  saving.value = true
  try {
    localStorage.setItem(KEY, JSON.stringify(cfg))
    await safeCall(configApi.save({ key: 'system.config', value: cfg }))
    ElMessage.success('系统配置已保存并即时生效')
  } finally { saving.value = false }
}
function reset() { Object.assign(cfg, defaults()); ElMessage.info('已恢复默认配置，点击保存后生效') }
</script>
<style scoped lang="scss">
.form { max-width:820px; padding:10px 0; }
.hint { color:#6b7280; font-size:12px; margin-left:12px; line-height:1.6; }
/* 说明文字单独占一行，别贴着开关/单选按钮（「开启团体查看员工…」挤在一起就是这个问题） */
.form :deep(.el-form-item__content) { flex-wrap: wrap; }
.form :deep(.el-form-item .hint) { display: block; flex: 0 0 100%; margin: 4px 0 0; }
.scope-desc { margin-top:10px; }
.save-bar { display:flex; justify-content:flex-end; gap:10px; margin-top:16px; }
.hint-alert { margin-bottom:12px; }
.mt8 { margin-top:8px; }
.qr-param { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
.qr-thumb { width:56px; height:56px; object-fit:contain; border:1px solid #e5e7eb; border-radius:4px; background:#fff; }
.qr-empty { width:56px; height:56px; display:flex; align-items:center; justify-content:center; border:1px dashed #d0d5dd; border-radius:4px; color:#98a2b3; font-size:12px; }
.qr-ops { display:flex; align-items:center; gap:4px; }
.qr-tip { flex-basis:100%; color:#98a2b3; font-size:12px; }
</style>
