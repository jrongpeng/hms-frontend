<template>
  <div class="ss-page">
    <div class="kpi-row">
      <div class="kpi">
        <div class="kpi-t">今日访问</div>
        <div class="kpi-v">{{ stats.todayTotal || 0 }}</div>
        <div class="kpi-s">核验 {{ byAction.AUTH || 0 }} · 报到 {{ byAction.ARRIVE || 0 }}</div>
      </div>
      <div class="kpi">
        <div class="kpi-t">今日成功</div>
        <div class="kpi-v">{{ stats.todayOk || 0 }}</div>
        <div class="kpi-s">导检单 {{ byAction.GUIDE || 0 }} · 报告 {{ byAction.REPORT || 0 }}</div>
      </div>
      <div class="kpi warn">
        <div class="kpi-t">今日被拒</div>
        <div class="kpi-v">{{ stats.todayDeny || 0 }}</div>
        <div class="kpi-s">信息不符 / 凭证过期，需现场引导</div>
      </div>
      <div class="kpi">
        <div class="kpi-t">近 7 日</div>
        <div class="kpi-v">{{ week.persons || 0 }}<i>人</i></div>
        <div class="kpi-s">访问 {{ week.total || 0 }} 次 · 异常 {{ week.bad || 0 }} 次</div>
      </div>
    </div>

    <div class="two-col">
      <section class="ss-card">
        <div class="card-h">
          <span>自助服务入口</span>
          <div class="h-btns">
            <el-button size="small" :icon="EditPen" @click="editBase">修改地址</el-button>
            <el-button size="small" :icon="Printer" @click="printQr">打印二维码</el-button>
          </div>
        </div>
        <div class="qr-wrap">
          <div class="qr-img">
            <img v-if="qrSrc" :src="qrSrc" alt="自助服务入口二维码" />
            <div v-else class="qr-ph">二维码加载中…</div>
            <div class="qr-cap">{{ entry.centerName || '健康体检中心' }} · 自助服务</div>
          </div>
          <div class="qr-side">
            <div class="lbl">入口地址（自助机全屏打开 / 患者扫码进入）</div>
            <div class="url" @click="copyUrl">{{ entry.entryUrl || '—' }}</div>
            <div class="tip">{{ entry.kioskTip }}</div>
            <div class="tip">{{ entry.phoneTip }}</div>
            <div class="tip warn">线上支付未开通：缴费页只展示应收/已收/待收与流水，需到前台或自助机扫码付款。</div>
            <el-button type="primary" plain size="small" :icon="CopyDocument" @click="copyUrl">复制地址</el-button>
          </div>
        </div>
      </section>

      <section class="ss-card">
        <div class="card-h"><span>最近访问</span></div>
        <ul class="recent">
          <li v-for="(r, i) in stats.recent || []" :key="i">
            <span class="at">{{ r.at }}</span>
            <span class="act">{{ r.actionName }}</span>
            <el-tag size="small" :type="RESULT_TAG[r.result] || 'info'">{{ RESULT_NAME[r.result] || r.result }}</el-tag>
            <span class="det">{{ r.detail }}</span>
          </li>
          <li v-if="!(stats.recent || []).length" class="empty">暂无访问记录</li>
        </ul>
      </section>
    </div>

    <section class="ss-card">
      <div class="tb-toolbar">
        <el-select v-model="q.action" class="sel" clearable placeholder="动作" @change="reload">
          <el-option v-for="a in entry.actions || []" :key="a.value" :label="a.label" :value="a.value" />
        </el-select>
        <el-select v-model="q.result" class="sel" clearable placeholder="结果" @change="reload">
          <el-option label="成功" value="OK" />
          <el-option label="拒绝" value="DENY" />
          <el-option label="失败" value="FAIL" />
        </el-select>
        <el-input v-model="q.keyword" class="kw" clearable placeholder="体检号 / 说明 / IP" @keyup.enter="reload" />
        <div class="bar-right">
          <el-button :icon="Search" @click="reload">查询</el-button>
          <el-button :icon="Refresh" @click="loadAll">刷新</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
        </div>
      </div>
      <div class="tbl">
        <el-table class="exp-main" :data="logs" size="small" border height="100%" :empty-text="loading ? '加载中…' : '暂无访问记录'">
          <el-table-column prop="createdAt" label="时间" width="150" />
          <el-table-column prop="peNo" label="体检号" width="140" />
          <el-table-column prop="actionName" label="动作" width="96" />
          <el-table-column label="结果" width="72">
            <template #default="{ row }">
              <el-tag size="small" :type="RESULT_TAG[row.result] || 'info'">{{ row.resultName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="detail" label="说明" min-width="220" show-overflow-tooltip />
          <el-table-column prop="ip" label="IP" width="120" />
        </el-table>
      </div>
      <div class="pager" v-if="total > 0">
        <el-pagination
          background
          layout="total, sizes, prev, pager, next"
          :total="Number(total) || 0"
          :page-size="q.size"
          :current-page="q.page"
          :page-sizes="[20, 50, 100]"
          @current-change="onPage"
          @size-change="onSize"
        />
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '自助访问记录_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Printer, CopyDocument, Search, Refresh, EditPen, Download } from '@element-plus/icons-vue'
import { selfApi, RESULT_TAG, RESULT_NAME } from '@/utils/self'

const entry = ref({})
const stats = ref({})
const logs = ref([])
const total = ref(0)
const loading = ref(false)
const q = reactive({ page: 1, size: 20, action: '', result: '', keyword: '' })

const week = computed(() => stats.value.week || {})
const byAction = computed(() => stats.value.todayByAction || {})
/** 二维码走 <img>，带不了 Authorization 头，用 ?tk= 传令牌（后端 qr.png 校验同一份 JWT） */
const qrSrc = computed(() => selfApi.qrUrl())

async function loadEntry() {
  try {
    const r = await selfApi.entry()
    entry.value = r || {}
    stats.value = (r && r.stats) || {}
  } catch (e) {
    ElMessage.warning('入口信息加载失败：' + (e.message || e))
  }
}

async function loadLog() {
  loading.value = true
  try {
    const r = await selfApi.logPage({ ...q })
    logs.value = r.list || []
    total.value = r.total || 0
  } catch (e) {
    logs.value = []
    total.value = 0
    ElMessage.warning('留痕查询失败：' + (e.message || e))
  } finally {
    loading.value = false
  }
}

function reload() {
  q.page = 1
  loadLog()
}

function onPage(v) {
  q.page = v
  loadLog()
}

function onSize(v) {
  q.size = v
  q.page = 1
  loadLog()
}

function loadAll() {
  loadEntry()
  loadLog()
}

/** 入口地址可配置：患者手机必须能访问到，localhost / 127.0.0.1 扫了没用 */
async function editBase() {
  let value = ''
  try {
    const r = await ElMessageBox.prompt(
      '二维码按这个地址生成。请填患者手机能访问到的院内地址，例如 http://192.168.1.20:8079；留空则按当前访问地址自动推断。',
      '自助服务对外地址',
      {
        confirmButtonText: '保存',
        cancelButtonText: '取消',
        inputValue: entry.value.baseUrl || entry.value.autoBaseUrl || '',
        inputPlaceholder: 'http://192.168.1.20:8079'
      }
    )
    value = r.value == null ? '' : String(r.value).trim()
  } catch (e) {
    return
  }
  try {
    await selfApi.saveBaseUrl(value)
    ElMessage.success('地址已保存，二维码已按新地址重新生成')
    await loadEntry()
  } catch (e) {
    ElMessage.warning('保存失败：' + (e.message || e))
  }
}

async function copyUrl() {
  const url = entry.value.entryUrl || ''
  if (!url) return
  try {
    await navigator.clipboard.writeText(url)
    ElMessage.success('入口地址已复制')
  } catch (e) {
    ElMessage.warning('浏览器不允许自动复制，请手动选中地址复制')
  }
}

/** 打印二维码：新窗口只放二维码与说明，避免把整页后台打进去 */
function printQr() {
  const url = entry.value.entryUrl || ''
  const qr = qrSrc.value || ''
  if (!url) return
  const w = window.open('', '_blank', 'width=680,height=880')
  if (!w) {
    ElMessage.warning('打印窗口被浏览器拦截，请允许弹窗后重试')
    return
  }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>自助服务入口二维码</title>
  <style>body{font-family:"Microsoft YaHei",sans-serif;text-align:center;padding:36px 24px;color:#111827}
  h1{font-size:20px;margin:0 0 6px}h2{font-size:14px;font-weight:400;color:#6b7280;margin:0 0 22px}
  img{width:300px;height:300px;border:1px solid #e6e9ee;border-radius:12px}
  .u{font-size:13px;color:#0b7a70;margin-top:16px;word-break:break-all}
  .t{font-size:12px;color:#6b7280;line-height:1.9;margin-top:14px}</style></head><body>
  <h1>${entry.value.centerName || '健康体检中心'} · 自助服务</h1>
  <h2>扫码进入：自助报到 / 导检单打印 / 缴费查询 / 报告下载</h2>
  <img src="${qr}" alt="QR">
  <div class="u">${url}</div>
  <div class="t">凭体检号 + 手机后 4 位（或身份证后 6 位）核验，凭证 120 分钟内有效<br>
  自助机可直接全屏打开上述地址使用</div>
  </body></html>`)
  w.document.close()
  setTimeout(() => w.print(), 500)
}

onMounted(loadAll)
</script>

<style scoped>
.ss-page { display: flex; flex-direction: column; gap: 12px; height: 100%; min-height: 0; }

.kpi-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; flex: none; }
.kpi { background: #fff; border: 1px solid #e9edf2; border-radius: 12px; padding: 12px 14px; }
.kpi.warn { border-color: #fde3d3; background: #fffdfa; }
.kpi-t { font-size: 12.5px; color: #6b7280; }
.kpi-v { font-size: 24px; font-weight: 700; color: #0b2340; line-height: 1.25; margin-top: 2px; font-variant-numeric: tabular-nums; }
.kpi-v i { font-size: 12px; font-style: normal; font-weight: 500; color: #6b7280; margin-left: 3px; }
.kpi-s { font-size: 11.5px; color: #8b95a1; margin-top: 4px; }

.two-col { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 12px; flex: none; }

.ss-card { background: #fff; border: 1px solid #e9edf2; border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; min-height: 0; }
.card-h { display: flex; align-items: center; justify-content: space-between; font-size: 13.5px; font-weight: 600; color: #0b2340; margin-bottom: 10px; }
.card-h .h-btns { display: flex; gap: 6px; }

.qr-wrap { display: flex; gap: 16px; align-items: flex-start; }
.qr-img { flex: none; text-align: center; }
.qr-img img { width: 168px; height: 168px; border: 1px solid #e9edf2; border-radius: 10px; display: block; }
.qr-ph { width: 168px; height: 168px; border: 1px dashed #d8dee7; border-radius: 10px; display: flex; align-items: center; justify-content: center; color: #9aa3ad; font-size: 12px; }
.qr-cap { font-size: 11.5px; color: #6b7280; margin-top: 6px; }
.qr-side { flex: 1; min-width: 0; }
.qr-side .lbl { font-size: 12px; color: #6b7280; }
.qr-side .url { font-size: 13px; font-weight: 600; color: #0f766e; background: #f4fdfa; border: 1px dashed #bfe7df; border-radius: 8px; padding: 8px 10px; margin: 4px 0 8px; word-break: break-all; cursor: pointer; }
.qr-side .tip { font-size: 12px; color: #6b7280; line-height: 1.75; }
.qr-side .tip.warn { color: #b45309; }
.qr-side :deep(.el-button) { margin-top: 8px; }

.recent { list-style: none; margin: 0; padding: 0; overflow: auto; flex: 1; min-height: 0; }
.recent li { display: flex; align-items: center; gap: 8px; padding: 7px 0; border-bottom: 1px dashed #f0f2f5; font-size: 12.5px; }
.recent li:last-child { border-bottom: none; }
.recent .at { color: #9aa3ad; flex: none; width: 78px; }
.recent .act { color: #0b2340; font-weight: 600; flex: none; width: 84px; }
.recent .det { color: #6b7280; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.recent .empty { color: #9aa3ad; justify-content: center; padding: 20px 0; }

.tb-toolbar { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; margin-bottom: 10px; }
.tb-toolbar .sel { width: 118px; }
.tb-toolbar .kw { width: 220px; }
.bar-right { margin-left: auto; display: flex; gap: 8px; flex: none; }
.tbl { flex: 1; min-height: 0; }
.pager { margin-top: 10px; justify-content: flex-end; flex: none; }
</style>
