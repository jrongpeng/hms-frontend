<template>
  <el-dialog v-model="visible" title="导出进度" width="480px" :close-on-click-modal="false">
    <el-progress :percentage="percent" :status="status" :stroke-width="14" />
    <div class="tip">{{ message }}</div>
    <div v-if="failed" class="fail-log">
      <strong>失败日志</strong>
      <p>操作人：{{ operator }}　工号：{{ jobNo }}　姓名：{{ realName }}</p>
      <p>IP：{{ ip }}　时间：{{ time }}</p>
      <p>原因：{{ failReason }}</p>
    </div>
    <template #footer>
      <el-button @click="visible=false">关闭</el-button>
      <el-button v-if="failed" type="primary" @click="retry">重试</el-button>
    </template>
  </el-dialog>
</template>
<script setup>
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import request from '@/utils/request'
import { downloadFile } from '@/utils/print'

const props = defineProps({ task: { type: Function, required: true }, operator: String, jobNo: String, realName: String })
const visible = ref(false)
const percent = ref(0)
const status = ref('')
const message = ref('准备导出...')
const failed = ref(false)
const failReason = ref('')
const ip = ref('')
const time = ref('')

async function start() {
  visible.value = true; percent.value = 0; status.value = ''; failed.value = false
  message.value = '正在生成文件...'
  try {
    const r = await props.task((p) => { percent.value = p })
    percent.value = 100; status.value = 'success'; message.value = '导出完成'
    // 后端返回文件地址时用隐藏 <a download> 下载，不使用 window.open，避免弹窗拦截
    if (r?.url) downloadFile(r.url)
  } catch (e) {
    status.value = 'exception'; failed.value = true
    failReason.value = e.message || '未知错误'
    ip.value = '本机'; time.value = new Date().toLocaleString('zh-CN')
    request.post('/enterprise/export/fail-log', { reason: failReason.value, ip: ip.value, operator: props.operator, jobNo: props.jobNo, realName: props.realName, time: time.value }, { silent: true }).catch(() => {})
  }
}
function retry() { start() }
defineExpose({ start })
</script>
<style scoped lang="scss">
.tip { margin-top:12px; color:#6b7280; }
.fail-log { margin-top:16px; padding:12px; background:#fef2f2; border-radius:6px; font-size:13px; }
.fail-log p { margin:6px 0; }
</style>
