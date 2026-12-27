<template>
  <div class="page">
<div class="config-grid">
      <div class="page-card">
        <div class="card-title">打印模式配置</div>
        <el-form :model="cfg" label-position="top">
          <el-form-item label="当前打印模式">
            <el-radio-group v-model="cfg.mode">
              <el-radio value="local">前端本地打印（默认）</el-radio>
              <el-radio value="backend">后端生成 PDF 下发</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="打印内容"><el-checkbox-group v-model="cfg.contents"><el-checkbox value="guide">导检单</el-checkbox><el-checkbox value="barcode">条码单</el-checkbox></el-checkbox-group></el-form-item>
          <el-form-item label="打印超时（秒）"><el-input-number v-model="cfg.timeout" :min="3" :max="60" /></el-form-item>
          <el-form-item label="失败重试次数"><el-input-number v-model="cfg.maxRetry" :min="0" :max="5" /></el-form-item>
          <el-form-item label="失败提示"><el-switch v-model="cfg.failDialog" active-text="屏幕中心弹窗" inactive-text="顶部提示" /></el-form-item>
        </el-form>
        <div class="save-bar">
          <el-button @click="reset">恢复默认</el-button>
          <el-button v-perm="'sys:config'" type="primary" :loading="saving" @click="save">保存配置</el-button>
          <el-button @click="preview">预览单据</el-button>
        </div>
      </div>
      <div class="page-card">
        <div class="card-title">打印方案对比</div>
        <el-table :data="compare" border size="small">
          <el-table-column prop="plan" label="方案" width="130" />
          <el-table-column prop="pro" label="优势" min-width="160" />
          <el-table-column prop="con" label="劣势" min-width="160" />
          <el-table-column prop="fit" label="适用判断" min-width="160" />
        </el-table>
        <div class="hint-box">
          <strong>建议</strong>：默认采用前端本地打印，把并发压力分散到各台自助机；后台保留配置项可切换为后端 PDF 下发，用于样式统一要求高的院区。打印失败一律在屏幕中心弹窗提示，并支持原地重试。
        </div>
      </div>
    </div>
<div class="page-card preview-card" v-if="previewVisible">
      <div class="card-title">单据预览（导检单 + 条码单）</div>
      <div class="slips">
        <div class="slip">
          <h3>体检导检单</h3>
          <p>体检号：0TJ202612050001　姓名：张三　院区：总院区</p>
          <p>套餐：入职体检套餐　日期：2026-12-05</p>
          <table><tr><th>科室</th><th>检查项目</th><th>位置</th></tr><tr><td>检验科</td><td>血常规、生化</td><td>2F 东侧</td></tr><tr><td>影像科</td><td>胸部 DR</td><td>1F 西侧</td></tr></table>
        </div>
        <div class="slip barcode-slip">
          <h3>条码单</h3>
          <p>0TJ202612050001 · 血常规</p>
          <div class="bar">|||| |||| |||| ||||</div>
          <p>0TJ202612050001 · 生化</p>
          <div class="bar">|||| |||| |||| ||||</div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { configApi, safeCall } from '@/api'

const compare = [
  { plan: '前端本地浏览器打印', pro: '不占后端资源与带宽；后端卡顿时打印不受影响；单机故障不影响其他自助机', con: '每台需预配打印机与纸张；驱动与浏览器设置不统一时可能出现排版偏移', fit: '自助机数量较多、早高峰并发高的场景，作为默认方案' },
  { plan: '后端生成 PDF 下发', pro: '模板由后端统一管控，多机打印样式完全一致，改版只改一处', con: '400 人短时并发会集中消耗 CPU 与内存，存在排队与超时风险，文件传输占带宽', fit: '样式强统一要求、自助机数量少、并发压力小的场景，作为备选' }
]
const KEY = 'hms_kiosk_config'
const defaults = () => ({ mode: 'local', contents: ['guide', 'barcode'], timeout: 10, maxRetry: 2, failDialog: true })
const cfg = reactive(defaults())
const saving = ref(false)
const previewVisible = ref(false)
onMounted(() => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) Object.assign(cfg, s) } catch (e) { /* 忽略 */ } })
async function save() {
  saving.value = true
  try {
    localStorage.setItem(KEY, JSON.stringify(cfg))
    await safeCall(configApi.save({ key: 'kiosk.print', value: cfg }))
    ElMessage.success('自助机打印配置已保存，自助机端读取后即时生效')
  } finally { saving.value = false }
}
function reset() { Object.assign(cfg, defaults()); ElMessage.info('已恢复默认：前端本地打印') }
function preview() { previewVisible.value = true }
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
.config-grid { display:grid; grid-template-columns:1fr 1.25fr; gap:14px; }
.card-title { font-weight:600; margin-bottom:16px; }
.save-bar { display:flex; justify-content:flex-end; gap:10px; margin-top:18px; }
.hint-box { margin-top:16px; padding:12px; background:#f4f7fb; border-radius:6px; line-height:1.8; font-size:13px; }
.preview-card { margin-top:14px; }
.slips { display:flex; gap:20px; }
.slip { flex:1; border:1px dashed #94a3b8; padding:18px; font-size:13px; }
.slip h3 { text-align:center; margin:0 0 12px; }
.slip table { width:100%; border-collapse:collapse; margin-top:10px; }
.slip th, .slip td { border:1px solid #cbd5e1; padding:5px 8px; text-align:left; }
.bar { font-family:monospace; font-size:18px; letter-spacing:3px; margin:6px 0 14px; }
@media (max-width:1200px) { .config-grid { grid-template-columns:1fr; } }
</style>
