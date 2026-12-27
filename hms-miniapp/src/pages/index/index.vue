<template>
  <view class="hms-page">
    <!-- 欢迎与最新报告入口 -->
    <view class="hero hms-card">
      <view class="hero-top">
        <view><view class="hero-hi">您好，{{ user.name }}</view><view class="hms-sub">档案号 {{ user.archiveNo }}</view></view>
        <view class="hms-tag">已登录</view>
      </view>
      <view class="hero-report" @tap="goReport">
        <view><view class="hms-sub">最新体检报告</view><view class="hero-title">{{ latest.visitNo }}</view><view class="hms-sub">{{ latest.examDate }} · {{ latest.packageName }}</view></view>
        <view class="hero-arrow">查看 ›</view>
      </view>
    </view>

    <!-- 九宫格功能入口 -->
    <view class="hms-card">
      <view class="hms-title">常用功能</view>
      <view class="hms-grid">
        <view class="hms-grid-item" v-for="g in grids" :key="g.label" @tap="go(g)">
          <view class="hms-grid-icon">{{ g.icon }}</view>
          <view class="hms-grid-text">{{ g.label }}</view>
        </view>
      </view>
    </view>

    <!-- 待办提醒 -->
    <view class="hms-card">
      <view class="hms-title">待办提醒 <text class="hms-tag hms-tag-red" v-if="unread">{{ unread }} 条未读</text></view>
      <view class="hms-row" v-for="t in todos" :key="t.id" @tap="goMessage">
        <view style="flex:1"><view class="hms-value">{{ t.title }}</view><view class="hms-sub">{{ t.time }}</view></view>
        <view class="hms-primary">›</view>
      </view>
      <view v-if="!todos.length" class="hms-empty">暂无待办提醒</view>
    </view>

    <view class="hms-card">
      <view class="hms-sub">多院区体检健康管理平台 · 客户小程序　|　四个 Tab：首页 / 体检预约 / 体检报告 / 我的</view>
    </view>
  </view>
</template>
<script setup>
import { ref, computed } from 'vue'
import { defaultUser, reports, messages } from '@/utils/mock'
import { bizApi } from '@/utils/api'

const user = ref({ ...defaultUser })
const latest = reports[0]
const unread = ref(messages.filter((m) => !m.read).length)
const todos = ref([
  { id: 'T1', title: 'B级高危：空腹血糖偏高，建议复查', time: '今日 09:10' },
  { id: 'T2', title: '检前告知待阅读确认', time: '待完成' }
])
const grids = [
  { label: '体检预约', icon: '预约', path: '/pages/appointment/appointment', tab: true },
  { label: '体检报告', icon: '报告', path: '/pages/report/report', tab: true },
  { label: '历史记录', icon: '历史', path: '/pages/mine/mine', tab: true },
  { label: '消息通知', icon: '通知', path: '/pages/message/message' },
  { label: '检前告知', icon: '告知', path: '/pages/appointment/appointment', tab: true },
  { label: '套餐介绍', icon: '套餐', path: '/pages/appointment/appointment', tab: true },
  { label: '院区导航', icon: '院区', path: '/pages/appointment/appointment', tab: true },
  { label: '健康问卷', icon: '问卷', path: '/pages/appointment/appointment', tab: true },
  { label: '授权管理', icon: '授权', path: '/pages/mine/mine', tab: true }
]
function go(g) {
  if (g.tab) uni.switchTab({ url: g.path })
  else uni.navigateTo({ url: g.path })
}
function goReport() { uni.switchTab({ url: '/pages/report/report' }) }
function goMessage() { uni.navigateTo({ url: '/pages/message/message' }) }
</script>
<style scoped>
.hero { background:linear-gradient(135deg,#0b3d91,#1668dc); color:#fff; }
.hero-top { display:flex; justify-content:space-between; align-items:flex-start; }
.hero-hi { font-size:36rpx; font-weight:700; margin-bottom:8rpx; }
.hero .hms-sub { color:rgba(255,255,255,.8); }
.hero .hms-tag { background:rgba(255,255,255,.2); color:#fff; }
.hero-report { display:flex; align-items:center; justify-content:space-between; background:rgba(255,255,255,.15); border-radius:12rpx; padding:22rpx; margin-top:28rpx; }
.hero-title { font-size:30rpx; font-weight:700; margin:8rpx 0; }
.hero-arrow { font-size:26rpx; }
</style>
