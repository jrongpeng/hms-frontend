<template>
  <view class="hms-page">
    <view class="hms-card">
      <view class="hms-title">通知 <text class="hms-tag hms-tag-red" v-if="unread">{{ unread }} 未读</text></view>
      <view class="hms-sub">接收高危告警推送与报告出具通知，区分已读未读，点击跳转对应详情</view>
      <view class="hms-divider"></view>
      <view class="filters">
        <view class="f" :class="{ selected: filter === 'all' }" @tap="filter = 'all'">全部</view>
        <view class="f" :class="{ selected: filter === 'unread' }" @tap="filter = 'unread'">未读</view>
        <view class="f" @tap="markAllRead">全部已读</view>
      </view>
    </view>

    <view class="hms-card msg" v-for="m in shown" :key="m.id" @tap="open(m)">
      <view class="hms-row" style="border-bottom:none;padding:0">
        <view style="flex:1">
          <view class="hms-value" :style="m.read ? '' : 'font-weight:700'">
            <text v-if="!m.read" class="dot"></text>{{ m.title }}
          </view>
          <view class="hms-sub">{{ m.time }}</view>
        </view>
        <view class="hms-tag" :class="{ 'hms-tag-red': m.level === 'A' || m.level === 'B' }">{{ m.level }}</view>
      </view>
    </view>
    <view v-if="!shown.length" class="hms-empty">暂无消息</view>
  </view>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue'
import { messages as mockMessages } from '@/utils/mock'
import { bizApi, configApi } from '@/utils/api'

const filter = ref('all')
const list = ref(mockMessages.map((m) => ({ ...m })))
const shown = computed(() => filter.value === 'unread' ? list.value.filter((m) => !m.read) : list.value)
const unread = computed(() => list.value.filter((m) => !m.read).length)

onMounted(async () => {
  const r = await bizApi.messages()
  list.value = (Array.isArray(r) && r.length ? r : mockMessages).map((m) => ({ ...m }))
  const read = uni.getStorageSync('hms_mini_msg_read') || []
  list.value.forEach((m) => { if (read.includes(m.id)) m.read = true })
})
function persist() { uni.setStorageSync('hms_mini_msg_read', list.value.filter((m) => m.read).map((m) => m.id)) }
function markAllRead() {
  list.value.forEach((m) => { m.read = true }); persist()
  configApi.save({ key: 'message.read', ids: list.value.map((m) => m.id), all: true })
  uni.showToast({ title: '已全部标记为已读', icon: 'success' })
}
function open(m) {
  m.read = true; persist()
  configApi.save({ key: 'message.read', ids: [m.id] })
  if (m.reportId) uni.navigateTo({ url: `/pages/report-detail/report-detail?id=${m.reportId}` })
}
</script>
<style scoped>
.filters { display:flex; gap:16rpx; }
.f { padding:12rpx 28rpx; border:2rpx solid #e5e9f0; border-radius:10rpx; font-size:25rpx; }
.f.selected { border-color:#1668dc; background:#eef6ff; color:#1668dc; }
.dot { display:inline-block; width:12rpx; height:12rpx; border-radius:50%; background:#d93026; margin-right:10rpx; vertical-align:middle; }
.msg { padding:24rpx 28rpx; }
</style>
