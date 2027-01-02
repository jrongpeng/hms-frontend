<template>
  <div class="sa-page">
    <div class="sa-head">
      <div>
        <h2 class="sa-title">签名与 C 端接入</h2>
        <p class="sa-sub">电子签名/签章三模式与受检者自助三形态，配置来自「系统参数中心」，改这里即时落库并刷新缓存。</p>
      </div>
      <div class="sa-head-actions">
        <el-button size="small" @click="goParam">去参数中心</el-button>
        <el-button size="small" type="primary" @click="refreshAll">刷新状态</el-button>
      </div>
    </div>

    <div class="sa-grid">
      <!-- 签名 / 签章 -->
      <section class="sa-card">
        <header class="sa-card-hd">
          <span class="sa-card-title">电子签名 / 签章</span>
          <span class="sa-chip" :class="sign.ready ? 'ok' : 'warn'">
            {{ sign.ready ? '已就绪' : '待配置' }}
          </span>
        </header>
        <div class="sa-modes">
          <button
            v-for="m in signModeOptions"
            :key="m.value"
            class="sa-mode"
            :class="{ active: sign.mode === m.value }"
            @click="saveParam('sign.mode', m.value)"
          >{{ m.label }}</button>
        </div>
        <dl class="sa-kv">
          <div><dt>当前模式</dt><dd>{{ sign.modeText || '—' }}</dd></div>
          <div><dt>第三方服务商</dt><dd>{{ sign.provider || '未配置' }}</dd></div>
          <div><dt>证书别名</dt><dd>{{ signCert.alias || sign.certAlias || '未配置' }}</dd></div>
        </dl>
        <div v-if="sign.missing && sign.missing.length" class="sa-alert">
          <span class="sa-alert-t">还缺：</span>
          <span v-for="m in sign.missing" :key="m" class="sa-alert-i">{{ m }}</span>
        </div>
        <p class="sa-note">{{ sign.note }}</p>
      </section>

      <!-- C 端 -->
      <section class="sa-card">
        <header class="sa-card-hd">
          <span class="sa-card-title">C 端（受检者自助）</span>
          <span class="sa-chip" :class="cend.ready ? 'ok' : 'warn'">
            {{ cend.ready ? '已就绪' : '待配置' }}
          </span>
        </header>
        <div class="sa-modes">
          <button
            v-for="m in cendModeOptions"
            :key="m.value"
            class="sa-mode"
            :class="{ active: cend.mode === m.value }"
            @click="saveParam('c.end.mode', m.value)"
          >{{ m.label }}</button>
        </div>
        <dl class="sa-kv">
          <div><dt>当前形态</dt><dd>{{ cend.modeText || '—' }}</dd></div>
          <div><dt>AppID</dt><dd>{{ cend.appid || '未配置' }}</dd></div>
          <div><dt>对外地址</dt><dd class="sa-ellip" :title="cend.baseUrl">{{ cend.baseUrl || '未配置' }}</dd></div>
        </dl>
        <div v-if="cend.missing && cend.missing.length" class="sa-alert">
          <span class="sa-alert-t">还缺：</span>
          <span v-for="m in cend.missing" :key="m" class="sa-alert-i">{{ m }}</span>
        </div>
        <p class="sa-note">{{ cend.note }}</p>
      </section>
    </div>

    <!-- 微信授权通道 -->
    <section class="sa-card sa-wx">
      <header class="sa-card-hd">
        <span class="sa-card-title">微信授权通道</span>
        <span class="sa-chip" :class="wx.ready ? 'ok' : 'warn'">{{ wx.ready ? '可授权' : '未配置' }}</span>
        <span class="sa-chip" :class="wx.devEnabled ? 'bad' : 'plain'">{{ wx.devEnabled ? '联调通道已开启' : '联调通道关闭' }}</span>
      </header>
      <dl class="sa-kv sa-kv-4">
        <div><dt>当前形态</dt><dd>{{ wx.modeText || cend.modeText || '—' }}</dd></div>
        <div><dt>AppID</dt><dd class="sa-ellip" :title="wx.appid">{{ wx.appidSet ? wx.appid : '未配置' }}</dd></div>
        <div><dt>AppSecret</dt><dd>{{ wx.secretSet ? '已配置' : '未配置' }}</dd></div>
        <div><dt>授权接口</dt><dd class="sa-ellip">/c/wx/mp/authorize</dd></div>
      </dl>
      <div v-if="wx.missing && wx.missing.length" class="sa-alert">
        <span class="sa-alert-t">还缺：</span>
        <span v-for="m in wx.missing" :key="m" class="sa-alert-i">{{ m }}</span>
      </div>
      <div class="sa-wx-ops">
        <el-button size="small" class="sa-btn" @click="genAuthUrl">生成公众号授权链接</el-button>
        <el-button size="small" @click="toggleDev">{{ wx.devEnabled ? '关闭联调通道' : '开启联调通道' }}</el-button>
        <span class="sa-hint">小程序走 /c/wx/miniapp/login，工程在 public/wx-miniapp</span>
      </div>
      <div v-if="authUrl" class="sa-authurl">
        <span class="sa-authurl-lb">授权链接</span>
        <code>{{ authUrl }}</code>
      </div>
      <p class="sa-note">
        公众号网页授权为 <b>snsapi_base</b> 静默授权，仅取 openid 绑定体检号，不弹授权框；需已认证服务号并在公众平台配置「网页授权域名」。
        联调通道用于没有 AppID 时用模拟 openid 跑通绑定与免验登录，<b>生产环境必须关闭</b>。
      </p>
    </section>

    <!-- 签名证书与验签 -->
    <section class="sa-card sa-cert">
      <header class="sa-card-hd">
        <span class="sa-card-title">签名证书与验签</span>
        <span class="sa-chip" :class="signCert.ready ? 'ok' : 'warn'">{{ signCert.ready ? '证书可用' : '无证书' }}</span>
      </header>
      <dl class="sa-kv sa-kv-4">
        <div><dt>证书主体</dt><dd class="sa-ellip" :title="signCert.subject">{{ signCert.subject || '—' }}</dd></div>
        <div><dt>有效期至</dt><dd>{{ fmtDate(signCert.notAfter) }}</dd></div>
        <div><dt>证书类型</dt><dd>{{ signCert.selfSigned ? '自签（测试用）' : 'CA 签发' }}</dd></div>
        <div><dt>密钥库</dt><dd class="sa-ellip" :title="signCert.keystore">{{ signCert.alias || '—' }}</dd></div>
      </dl>
      <div class="sa-verify">
        <el-input v-model="verifyNo" size="small" placeholder="体检号" clearable style="width: 200px" />
        <el-button size="small" class="sa-btn" @click="doVerify">验签测试</el-button>
        <span v-if="verifyResult" class="sa-verify-r" :class="verifyResult.ok ? 'ok' : 'bad'">
          {{ verifyResult.text }}
        </span>
      </div>
      <p class="sa-note">验签流程：按体检号生成报告 PDF → 用当前证书做数字签名 → 再反向校验签名完整性（SHA-256 / CADES）。自签证书仅用于内部测试，正式对外需换成 CA 签发证书。</p>
    </section>

    <!-- 入口二维码 -->
    <section class="sa-card sa-qr">
      <header class="sa-card-hd">
        <span class="sa-card-title">C 端入口二维码</span>
        <span class="sa-hint">按「对外地址」拼链接，导检单与短信可直接用</span>
      </header>
      <div class="sa-qr-wrap">
        <div class="sa-qr-box">
          <div class="sa-qr-img">
            <img v-if="entryQr" :src="entryQr" alt="C 端入口二维码" />
            <span v-else class="sa-qr-empty">{{ cend.baseUrl ? '点击生成' : '未配置对外地址' }}</span>
          </div>
          <div class="sa-qr-meta">
            <div class="sa-qr-label">入口页</div>
            <div class="sa-qr-url">{{ cend.entryUrl || '—' }}</div>
          </div>
        </div>
        <div class="sa-qr-box">
          <div class="sa-qr-img">
            <img v-if="reportQr" :src="reportQr" alt="报告查询二维码" />
            <span v-else class="sa-qr-empty">输入体检号后生成</span>
          </div>
          <div class="sa-qr-meta">
            <div class="sa-qr-line">
              <el-input
                v-model="visitNo"
                size="small"
                placeholder="输入体检号"
                clearable
                style="width: 200px"
                @keyup.enter="genReportQr"
              />
              <el-button size="small" type="primary" @click="genReportQr">生成</el-button>
            </div>
            <div class="sa-qr-url">{{ reportUrl || '—' }}</div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { integrationApi } from '@/api'
import { v2Api, v2Try } from '@/utils/v2'

const router = useRouter()
const sign = ref({ mode: '', modeText: '', provider: '', certAlias: '', ready: false, missing: [], note: '' })
const cend = ref({ mode: '', modeText: '', appid: '', baseUrl: '', ready: false, missing: [], note: '', entryUrl: '', reportUrl: '' })
const entryQr = ref('')
const reportQr = ref('')
const reportUrl = ref('')
const visitNo = ref('')
const signCert = ref({ ready: false, subject: '', notAfter: null, selfSigned: false, keystore: '', alias: '' })
const verifyNo = ref('')
const verifyResult = ref(null)
const wx = ref({ ready: false, appidSet: false, secretSet: false, devEnabled: false, modeText: '', appid: '', missing: [] })
const authUrl = ref('')

const signModeOptions = [
  { value: 'GM', label: '国密 SM2/SM3' },
  { value: 'RSA', label: 'RSA SHA-256' },
  { value: 'THIRD', label: '第三方签章' }
]
const cendModeOptions = [
  { value: 'MINIAPP', label: '微信小程序' },
  { value: 'MP_H5', label: '公众号 H5' },
  { value: 'H5', label: '独立 H5' }
]

async function loadSign() {
  try {
    const d = await integrationApi.signStatus()
    if (d) sign.value = { ...sign.value, ...d }
  } catch (e) { /* 接口不可用时保持空态 */ }
}
async function loadCend() {
  try {
    const d = await integrationApi.cStatus()
    if (d) cend.value = { ...cend.value, ...d }
    if (cend.value.baseUrl) await genEntryQr()
    else entryQr.value = ''
  } catch (e) { /* 同上 */ }
}
async function genEntryQr() {
  try {
    const d = await integrationApi.cQrcode('entry')
    entryQr.value = d?.dataUrl || ''
  } catch (e) { entryQr.value = '' }
}
async function genReportQr() {
  if (!cend.value.baseUrl) { ElMessage.warning('请先在参数中心配置 C 端对外地址'); return }
  if (!visitNo.value.trim()) { ElMessage.warning('请先输入体检号'); return }
  const d = await integrationApi.cQrcode('report', visitNo.value.trim())
  reportQr.value = d?.dataUrl || ''
  reportUrl.value = d?.url || ''
}
async function saveParam(key, value) {
  if (!value) return
  const res = await v2Try(v2Api.paramSave(key, value), null)
  if (res) {
    ElMessage.success('已保存')
    await refreshAll()
  } else {
    ElMessage.error('保存失败，参数可能被锁定或值非法')
  }
}
async function refreshAll() {
  await loadSign()
  await loadCend()
  await loadWx()
  await loadCert()
}

/** 微信授权通道状态 */
async function loadWx() {
  try {
    const d = await integrationApi.wxStatus()
    if (d) wx.value = { ...wx.value, ...d }
  } catch (e) { /* 保持空态 */ }
}

/** 生成公众号授权链接（回调页固定为对外地址下的报告查询页） */
async function genAuthUrl() {
  if (!cend.value.baseUrl) { ElMessage.warning('请先在参数中心配置 C 端对外地址'); return }
  const redirect = cend.value.baseUrl.replace(/\/+$/, '') + '/c-report.html'
  try {
    const d = await integrationApi.wxAuthorize(redirect)
    authUrl.value = d?.authUrl || ''
    if (!authUrl.value) ElMessage.warning('未返回授权链接，请检查 AppID / AppSecret')
  } catch (e) {
    // 未配置 AppID/AppSecret 时后端返回 40000，这里给出可读提示
    const msg = e?.response?.data?.message || e?.message || '生成失败'
    ElMessage.warning(msg)
    authUrl.value = ''
  }
}

/** 联调通道开关：开启前二次确认（生产环境必须关闭） */
async function toggleDev() {
  const next = wx.value.devEnabled ? '0' : '1'
  if (next === '1') {
    try {
      await ElMessageBox.confirm(
        '开启后可用模拟 openid 跑通「微信身份 → 绑定体检号 → 免验登录」整条链路，仅用于本地联调。生产环境必须关闭，确认开启？',
        '开启微信授权联调通道',
        { type: 'warning', confirmButtonText: '开启', cancelButtonText: '取消' }
      )
    } catch (e) { return }
  }
  await saveParam('c.end.dev', next)
}

/** 证书信息 */
async function loadCert() {
  try {
    const d = await integrationApi.signCert()
    if (d) signCert.value = { ...signCert.value, ...d }
  } catch (e) { /* 保持空态 */ }
}

/** 验签测试：对该体检号生成签名并校验 */
async function doVerify() {
  const no = verifyNo.value.trim()
  if (!no) { ElMessage.warning('请输入体检号'); return }
  verifyResult.value = { ok: false, text: '验签中…' }
  try {
    const d = await integrationApi.signVerify(no)
    if (!d) { verifyResult.value = { ok: false, text: '验签接口无返回' }; return }
    if (d.ok) {
      const first = (d.signatures || [])[0] || {}
      verifyResult.value = {
        ok: true,
        text: `验签通过：${d.count} 个签名域，${first.algorithm || 'SHA-256'}，签署时间 ${first.signDate || '—'}`
      }
    } else {
      verifyResult.value = { ok: false, text: d.message || `验签未通过：共 ${d.count || 0} 个签名域` }
    }
  } catch (e) {
    verifyResult.value = { ok: false, text: '验签失败，请检查后端日志' }
  }
}

function fmtDate(ms) {
  if (!ms) return '—'
  const d = new Date(Number(ms))
  if (isNaN(d.getTime())) return '—'
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
function goParam() {
  router.push('/system')
}
onMounted(refreshAll)
</script>

<style scoped>
.sa-page { padding: 14px 16px 20px; }
.sa-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.sa-title { margin: 0; font-size: 17px; font-weight: 700; color: #0b2340; }
.sa-sub { margin: 6px 0 14px; font-size: 12.5px; color: #6b7c93; }
.sa-head-actions { display: flex; gap: 8px; }
.sa-head-actions .el-button--primary { background: #0f766e; border-color: #0f766e; }
.sa-head-actions .el-button--primary:hover { background: #0e6d66; border-color: #0e6d66; }
.sa-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.sa-card { background: #fff; border: 1px solid #e6eef7; border-radius: 12px; padding: 14px 16px 16px; }
.sa-card-hd { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.sa-card-title { font-size: 14px; font-weight: 700; color: #0b2340; }
.sa-chip { font-size: 11.5px; padding: 2px 8px; border-radius: 999px; font-weight: 600; }
.sa-chip.ok { color: #0f766e; background: #e6f7f4; }
.sa-chip.warn { color: #b45309; background: #fdf3e3; }
.sa-chip.bad { color: #b42318; background: #fdecec; }
.sa-chip.plain { color: #5b6b80; background: #eef3f9; }
.sa-wx { margin-top: 14px; }
.sa-wx-ops { display: flex; align-items: center; gap: 10px; margin-top: 14px; flex-wrap: wrap; }
.sa-wx-ops .sa-btn, .sa-wx-ops .sa-btn.el-button { background: #0f766e; border-color: #0f766e; color: #fff; }
.sa-authurl { margin-top: 12px; padding: 10px 12px; border: 1px dashed #dbe6f2; border-radius: 8px; background: #fafcff; }
.sa-authurl-lb { display: block; font-size: 11.5px; color: #8896a8; margin-bottom: 4px; }
.sa-authurl code { font-size: 12px; color: #243b53; word-break: break-all; line-height: 1.7; }
.sa-modes { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.sa-mode { padding: 5px 12px; font-size: 12.5px; border-radius: 8px; border: 1px solid #dbe6f2; background: #f7fafd; color: #44576e; cursor: pointer; }
.sa-mode.active { border-color: #0f766e; background: #0f766e; color: #fff; font-weight: 600; }
.sa-kv { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 0; }
.sa-kv dt { font-size: 11.5px; color: #8896a8; }
.sa-kv dd { margin: 3px 0 0; font-size: 12.5px; color: #243b53; font-weight: 600; }
.sa-ellip { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sa-alert { margin-top: 12px; padding: 8px 10px; border-radius: 8px; background: #fdf3e3; font-size: 12px; color: #92400e; line-height: 1.7; }
.sa-alert-t { font-weight: 700; }
.sa-alert-i { margin-right: 10px; }
.sa-note { margin: 12px 0 0; font-size: 12px; color: #6b7c93; line-height: 1.75; }
.sa-qr { margin-top: 14px; }
.sa-cert { margin-top: 14px; }
.sa-kv-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.sa-verify { display: flex; align-items: center; gap: 10px; margin-top: 14px; flex-wrap: wrap; }
.sa-verify-r { font-size: 12.5px; font-weight: 600; }
.sa-verify-r.ok { color: #0f766e; }
.sa-verify-r.bad { color: #b42318; }
.sa-btn, .sa-btn.el-button { background: #0f766e; border-color: #0f766e; color: #fff; }
.sa-btn:hover, .sa-btn.el-button:hover { background: #0e6d66; border-color: #0e6d66; }
.sa-hint { font-size: 12px; color: #8896a8; }
.sa-qr-wrap { display: flex; gap: 26px; flex-wrap: wrap; }
.sa-qr-box { display: flex; align-items: center; gap: 14px; }
.sa-qr-img { width: 112px; height: 112px; border: 1px dashed #dbe6f2; border-radius: 10px; display: flex; align-items: center; justify-content: center; background: #fafcff; }
.sa-qr-img img { width: 106px; height: 106px; display: block; }
.sa-qr-empty { font-size: 11.5px; color: #9aa8ba; text-align: center; padding: 0 8px; }
.sa-qr-meta { display: flex; flex-direction: column; gap: 8px; }
.sa-qr-label { font-size: 12.5px; font-weight: 600; color: #243b53; }
.sa-qr-line { display: flex; gap: 8px; align-items: center; }
.sa-qr-line .el-button { background: #0f766e; border-color: #0f766e; color: #fff; }
.sa-qr-line .el-button:hover { background: #0e6d66; border-color: #0e6d66; }
.sa-qr-url { font-size: 12px; color: #5b6b80; max-width: 320px; word-break: break-all; }
</style>
