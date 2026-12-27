<template>
  <span class="export-button">
    <el-dropdown trigger="click" @command="chooseFormat">
      <el-button :icon="Download" :disabled="!enabled">{{ label }}</el-button>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item v-for="f in formats" :key="f" :command="f">{{ f }} 格式</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
    <!-- 导出前强制人脸核验：成功自动继续，失败阻断 -->
    <FaceVerifyDialog ref="faceRef" :on-success="doExport" />
    <ExportProgress ref="progressRef" :task="runTask" :operator="operator" :job-no="jobNo" :real-name="realName" />
  </span>
</template>
<script setup>
import { ref } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import FaceVerifyDialog from '@/components/FaceVerifyDialog.vue'
import ExportProgress from '@/components/ExportProgress.vue'
import { exportApi, safeCall } from '@/api'
import { printHtml } from '@/utils/print'

const props = defineProps({
  label: { type: String, default: '批量导出' },
  formats: { type: Array, default: () => ['Excel', 'PDF', 'Word'] },
  fileName: { type: String, default: '体检数据' },
  columns: { type: Array, default: () => [] },
  rows: { type: Array, default: () => [] },
  operator: { type: String, default: '' },
  jobNo: { type: String, default: '' },
  realName: { type: String, default: '' },
  enabled: { type: Boolean, default: true },
  // 外层业务已完成人脸核验时置 true，避免重复弹窗
  skipVerify: { type: Boolean, default: false },
  // 自定义导出业务（如调用后端导出任务）；不传则使用前端本地文件生成
  task: { type: Function, default: null }
})
const faceRef = ref()
const progressRef = ref()
const currentFormat = ref('Excel')

function chooseFormat(f) {
  currentFormat.value = f
  if (props.skipVerify) return doExport()
  faceRef.value?.open()
}

async function doExport() { progressRef.value?.start() }

/** ExportProgress 的进度回调任务：优先自定义业务，否则本地生成文件 */
async function runTask(onProgress) {
  let p = 0
  const timer = setInterval(() => { p = Math.min(90, p + 12); onProgress(p) }, 120)
  try {
    if (props.task) {
      const r = await props.task(currentFormat.value, onProgress)
      clearInterval(timer)
      return r || {}
    }
    await safeCall(exportApi.create({
      format: currentFormat.value, fileName: props.fileName,
      rowCount: props.rows.length, operator: props.operator
    }))
    await new Promise((r) => setTimeout(r, 380))
    clearInterval(timer)
    download(currentFormat.value)
    return {}
  } catch (e) {
    clearInterval(timer)
    throw e
  }
}

function download(format) {
  const cols = props.columns.length ? props.columns : Object.keys(props.rows[0] || {}).map((k) => ({ label: k, prop: k }))
  const head = cols.map((c) => `<th>${escapeHtml(c.label)}</th>`).join('')
  const body = props.rows.map((r) => `<tr>${cols.map((c) => `<td>${escapeHtml(r[c.prop] ?? '')}</td>`).join('')}</tr>`).join('')
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(props.fileName)}</title>
    <style>table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #999;padding:6px 8px;text-align:left}th{background:#eef2f7}</style>
    </head><body><h3>${escapeHtml(props.fileName)}</h3><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')
  if (format === 'Excel' || format === 'Word') {
    const ext = format === 'Excel' ? 'xls' : 'doc'
    const blob = new Blob(['\ufeff', html], { type: format === 'Excel' ? 'application/vnd.ms-excel' : 'application/msword' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${props.fileName}_${stamp}.${ext}`
    a.click()
    URL.revokeObjectURL(a.href)
  } else {
    // PDF：隐藏 iframe 调起打印，可「另存为 PDF」；不依赖 window.open，不会被弹窗拦截
    printHtml(html, { title: props.fileName }).catch((e) => ElMessage.error(e.message || 'PDF 导出失败'))
  }
  ElMessage.success(`${format} 导出完成`)
}
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}
/** 外层已完成人脸核验后，由业务回调直接触发导出，不再重复弹窗。 */
function startExport(f = 'Excel') { currentFormat.value = f; return doExport() }
defineExpose({ chooseFormat, startExport })
</script>
<style scoped lang="scss">
.export-button { display:inline-flex; }
</style>
