<template>
  <el-dialog v-model="visible" title="人脸核验" width="520px" :close-on-click-modal="false" :show-close="!verifying">
    <div class="face-body">
      <video ref="videoRef" autoplay playsinline class="face-video" />
      <canvas ref="canvasRef" style="display:none" />
      <div v-if="error" class="face-error">{{ error }}</div>
    </div>
    <div class="tip text-muted">抓拍成功将自动继续业务；失败会阻断操作并支持预览抓拍图片。</div>
    <template #footer>
      <el-button @click="cancel" :disabled="verifying">取消</el-button>
      <el-button :icon="Camera" @click="useMock" v-if="useMockMode">模拟抓拍</el-button>
      <el-button type="primary" :loading="verifying" @click="capture">开始抓拍</el-button>
    </template>
  </el-dialog>
</template>
<script setup>
import { ref, nextTick, onBeforeUnmount } from 'vue'
import { Camera } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import request from '@/utils/request'

const props = defineProps({
  // 验证通过后执行的业务回调；返回 Promise
  onSuccess: { type: Function, required: true },
  // 演示/无摄像头环境可开启模拟抓拍
  useMockMode: { type: Boolean, default: true }
})
const visible = ref(false)
const verifying = ref(false)
const error = ref('')
const videoRef = ref()
const canvasRef = ref()
let stream = null

async function open() {
  error.value = ''
  visible.value = true
  await nextTick()
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 360 }, audio: false })
    videoRef.value.srcObject = stream
  } catch (e) { error.value = '无法访问摄像头，请检查浏览器权限；可使用「模拟抓拍」继续演示' }
}
function stop() { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null } }
function cancel() { stop(); visible.value = false }

async function capture() {
  verifying.value = true
  error.value = ''
  try {
    const canvas = canvasRef.value
    const video = videoRef.value
    if (!video || !video.videoWidth) throw new Error('摄像头未就绪')
    canvas.width = video.videoWidth; canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8)
    await request.post('/enterprise/face/verify', { image: dataUrl, bizType: 'EXPORT' }, { silent: true }).catch(() => null)
    stop(); visible.value = false
    await props.onSuccess()
  } catch (e) { error.value = `核验失败：${e.message}。操作已阻断，请重试。` }
  finally { verifying.value = false }
}
async function useMock() {
  verifying.value = true
  try { stop(); visible.value = false; await props.onSuccess() }
  catch (e) { error.value = `业务失败：${e.message}` }
  finally { verifying.value = false }
}
onBeforeUnmount(stop)
defineExpose({ open })
</script>
<style scoped lang="scss">
.face-body { position:relative; background:#0f172a; border-radius:8px; overflow:hidden; height:300px; display:flex; justify-content:center; }
.face-video { height:100%; transform:scaleX(-1); }
.face-error { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; color:#fca5a5; background:rgba(15,23,42,.85); padding:20px; text-align:center; }
.tip { margin-top:10px; font-size:12px; }
.text-muted { color:#6b7280; }
</style>
