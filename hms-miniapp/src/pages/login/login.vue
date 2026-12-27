<template>
  <view class="hms-page">
    <view class="hms-card">
      <view class="login-logo">HMS</view>
      <view class="login-title">手机号验证码登录</view>
      <view class="hms-sub">登录同时绑定微信 openid；验证码通过后自动回填客户档案，二次进入免重复绑定</view>
    </view>

    <view class="hms-card">
      <view class="hms-title">手机号</view>
      <input class="hms-input" type="number" maxlength="11" v-model="phone" placeholder="请输入 11 位手机号" />
      <view class="hms-title" style="margin-top:28rpx">验证码</view>
      <view class="code-row">
        <input class="hms-input" style="flex:1" type="number" maxlength="6" v-model="code" placeholder="请输入验证码" />
        <view class="code-btn" @tap="sendCode">{{ counting ? `${seconds}s 后重发` : '获取验证码' }}</view>
      </view>
      <view class="hms-divider"></view>
      <view class="hms-row"><text class="hms-label">微信 openid</text><text class="hms-value">{{ openid ? '已获取，登录时绑定' : '获取中' }}</text></view>
    </view>

    <view class="hms-card">
      <view class="hms-btn" @tap="submit">{{ loading ? '登录中...' : '登录并绑定' }}</view>
      <view class="hms-sub" style="margin-top:20rpx;text-align:center">演示环境验证码：123456（后端短信平台未接入时自动使用）</view>
    </view>

    <view class="hms-card">
      <view class="hms-sub">登录流程：手机号验证码 → 绑定微信 openid → 签发 JWT 双令牌 → 回填客户档案 phone_hash。人脸核验为后台可配置开关，开启后查看报告前需完成核验。</view>
    </view>
  </view>
</template>
<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { captchaApi, authApi } from '@/utils/api'
import { defaultUser } from '@/utils/mock'

const DEFAULT_OPENID = defaultUser.openid
const phone = ref('13800001234')
const code = ref('')
const openid = ref('')
const counting = ref(false)
const seconds = ref(60)
const loading = ref(false)
let timer = null

onMounted(async () => { openid.value = await getOpenid() })
onUnmounted(() => { if (timer) clearInterval(timer) })

function getOpenid() {
  return new Promise((resolve) => {
    // #ifdef MP-WEIXIN
    uni.login({ provider: 'weixin', success: (r) => resolve('openid_' + (r.code || 'demo')), fail: () => resolve(DEFAULT_OPENID) })
    // #endif
    // #ifndef MP-WEIXIN
    resolve(DEFAULT_OPENID)
    // #endif
  })
}
async function sendCode() {
  if (!/^1[3-9]\d{9}$/.test(phone.value)) return uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
  const r = await captchaApi.send(phone.value)
  if (r?.code) { code.value = r.code; uni.showToast({ title: `演示验证码 ${r.code}`, icon: 'none' }) }
  else uni.showToast({ title: '验证码已发送', icon: 'success' })
  counting.value = true; seconds.value = 60
  timer = setInterval(() => {
    seconds.value--
    if (seconds.value <= 0) { clearInterval(timer); counting.value = false }
  }, 1000)
}
async function submit() {
  if (!/^1[3-9]\d{9}$/.test(phone.value)) return uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
  if (!code.value) return uni.showToast({ title: '请输入验证码', icon: 'none' })
  loading.value = true
  try {
    const r = await authApi.login({ phone: phone.value, code: code.value, openid: openid.value || DEFAULT_OPENID })
    uni.setStorageSync('hms_mini_user', JSON.stringify({ name: defaultUser.name, archiveNo: r.archiveId || defaultUser.archiveNo }))
    uni.showToast({ title: '登录成功，已绑定 openid', icon: 'success' })
    setTimeout(() => uni.switchTab({ url: '/pages/index/index' }), 700)
  } finally { loading.value = false }
}
</script>
<style scoped>
.login-logo { display:inline-block; border:3rpx solid #1668dc; color:#1668dc; font-weight:800; font-size:40rpx; letter-spacing:4rpx; padding:10rpx 22rpx; border-radius:12rpx; margin-bottom:28rpx; }
.login-title { font-size:38rpx; font-weight:700; margin-bottom:12rpx; }
.code-row { display:flex; gap:16rpx; align-items:center; }
.code-btn { flex:0 0 220rpx; text-align:center; background:#eef6ff; color:#1668dc; border-radius:10rpx; font-size:26rpx; padding:22rpx 0; }
</style>
