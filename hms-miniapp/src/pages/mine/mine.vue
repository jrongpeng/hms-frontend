<template>
  <view class="hms-page">
    <view class="hms-card profile">
      <view class="avatar">{{ user.name.slice(0, 1) }}</view>
      <view style="flex:1">
        <view class="hms-value" style="font-weight:700;font-size:32rpx">{{ user.name }}</view>
        <view class="hms-sub">档案号 {{ user.archiveNo }}　|　{{ logged ? '已登录' : '未登录' }}</view>
      </view>
      <view class="hms-tag" @tap="logged ? doLogout() : goLogin()">{{ logged ? '退出' : '登录' }}</view>
    </view>

    <view class="hms-card">
      <view class="hms-title">账号与绑定</view>
      <view class="hms-row"><text class="hms-label">手机号</text><text class="hms-value">{{ phone || '未绑定' }}</text></view>
      <view class="hms-row"><text class="hms-label">微信 openid</text><text class="hms-value">{{ openid ? '已绑定' : '未绑定' }}</text></view>
      <view class="hms-row"><text class="hms-label">二次进入</text><text class="hms-value">免重复绑定</text></view>
      <view class="hms-btn-ghost" style="margin-top:16rpx" @tap="goLogin" v-if="!logged">手机号验证码登录</view>
    </view>

    <view class="hms-card">
      <view class="hms-title">消息通知 <text class="hms-tag hms-tag-red" v-if="unread">{{ unread }} 未读</text></view>
      <view class="hms-row" @tap="goMessage"><view class="hms-value">查看高危告警与报告通知</view><view class="hms-primary">›</view></view>
    </view>

    <view class="hms-card">
      <view class="hms-title">隐私授权</view>
      <view class="hms-row" style="border-bottom:none">
        <view style="flex:1">
          <view class="hms-value">允许团体查看本人报告</view>
          <view class="hms-sub">关闭后，团体端立即不可见对应报告（company_id 隔离之外再叠加本人授权）</view>
        </view>
        <switch :checked="allowCompanyView" color="#1668dc" @change="onToggle" />
      </view>
      <view class="hms-sub" :class="allowCompanyView ? 'hms-muted' : 'hms-danger'" style="margin-top:12rpx">
        当前状态：{{ allowCompanyView ? '团体可见' : '团体不可见（已关闭授权）' }}
      </view>
    </view>

    <view class="hms-card">
      <view class="hms-title">历史体检记录</view>
      <view class="hms-row" v-for="h in history" :key="h.id" @tap="goReport">
        <view><view class="hms-value">{{ h.packageName }}</view><view class="hms-sub">{{ h.examDate }} · {{ h.campusName }}</view></view>
        <view class="hms-tag">{{ h.status }}</view>
      </view>
      <view v-if="!history.length" class="hms-empty">暂无历史记录</view>
    </view>
  </view>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { defaultUser, history as mockHistory, messages } from '@/utils/mock'
import { authApi, bizApi } from '@/utils/api'

const user = ref({ ...defaultUser })
const logged = ref(false)
const phone = ref('')
const openid = ref('')
const allowCompanyView = ref(true)
const unread = ref(0)
const history = ref(mockHistory)

onMounted(async () => {
  logged.value = authApi.isLogged()
  phone.value = uni.getStorageSync('hms_mini_phone') || (logged.value ? defaultUser.phone : '')
  openid.value = uni.getStorageSync('hms_mini_openid') || (logged.value ? defaultUser.openid : '')
  allowCompanyView.value = bizApi.getCompanyView()
  const ms = await bizApi.messages()
  unread.value = (Array.isArray(ms) ? ms : messages).filter((m) => !m.read).length
  const h = await bizApi.history()
  history.value = Array.isArray(h) && h.length ? h : mockHistory
})
async function onToggle(e) {
  const v = e.detail.value
  allowCompanyView.value = v
  await bizApi.toggleCompanyView(v)
  uni.showToast({ title: v ? '已允许团体查看' : '已关闭团体查看权限', icon: 'none' })
}
function goLogin() { uni.navigateTo({ url: '/pages/login/login' }) }
function goMessage() { uni.navigateTo({ url: '/pages/message/message' }) }
function goReport() { uni.switchTab({ url: '/pages/report/report' }) }
async function doLogout() {
  await authApi.logout()
  logged.value = false; phone.value = ''; openid.value = ''
  uni.showToast({ title: '已退出登录', icon: 'success' })
}
</script>
<style scoped>
.profile { display:flex; align-items:center; gap:24rpx; }
.avatar { width:100rpx; height:100rpx; line-height:100rpx; text-align:center; border-radius:50%; background:#1668dc; color:#fff; font-size:44rpx; font-weight:700; }
</style>
