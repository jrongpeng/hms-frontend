<template>
  <el-popover placement="bottom-end" :width="380" trigger="click" @show="load">
    <template #reference>
      <el-badge :value="unread" :hidden="!unread" :max="99"><el-button :icon="Bell" circle /></el-badge>
    </template>
    <div class="msg-head">
      <span>消息通知</span>
      <el-button link type="primary" @click="markAllRead">全部已读</el-button>
    </div>
    <el-alert type="info" :closable="false" class="tip" title="仅接收本团体员工的高危告警（A/B 级），不含医院内部管理数据" />
    <div v-if="list.length" class="msg-list">
      <div v-for="m in list" :key="m.id" class="msg-item" @click="open(m)">
        <span class="dot" :class="{ read: m.read }" />
        <div class="msg-content">
          <div class="msg-title"><el-tag size="small" :type="m.level === 'A' ? 'danger' : 'warning'">{{ m.level }}</el-tag> {{ m.title }}</div>
          <div class="msg-time text-muted">{{ m.time }}</div>
        </div>
      </div>
    </div>
    <div v-else class="empty-tip">暂无消息</div>
  </el-popover>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue'
import { Bell } from '@element-plus/icons-vue'
import { useRouter } from 'vue-router'
import { messages, COMPANY_ID } from '@/api/mock'
import { messageApi, safeCall } from '@/api'
import { useUserStore } from '@/store/user'

const router = useRouter()
const store = useUserStore()
const rows = ref(messages.map((m) => ({ ...m })))
const list = computed(() => rows.value.filter((m) => m.companyId === COMPANY_ID))
const unread = computed(() => list.value.filter((m) => !m.read).length)
function load() {
  const read = JSON.parse(localStorage.getItem('hms_ent_msg_read') || '[]')
  rows.value.forEach((m) => { if (read.includes(m.id)) m.read = true })
  store.setUnread(unread.value)
}
onMounted(load)
function persist() { localStorage.setItem('hms_ent_msg_read', JSON.stringify(rows.value.filter((m) => m.read).map((m) => m.id))) }
function markAllRead() { rows.value.forEach((m) => { m.read = true }); persist(); store.setUnread(0); safeCall(messageApi.read({ ids: rows.value.map((m) => m.id), all: true })) }
function open(m) { m.read = true; persist(); store.setUnread(Math.max(0, store.unreadCount - 1)); safeCall(messageApi.read({ ids: [m.id] })); router.push(m.path || '/records') }
</script>
<style scoped lang="scss">
.msg-head { display:flex; justify-content:space-between; font-weight:600; padding-bottom:8px; }
.tip { margin-bottom:10px; font-size:12px; }
.msg-list { max-height:300px; overflow:auto; }
.msg-item { display:flex; gap:10px; padding:10px 4px; border-bottom:1px solid #eee; cursor:pointer; align-items:flex-start; }
.msg-item:hover { background:#f8fafc; }
.msg-content { flex:1; }
.dot { width:8px; height:8px; border-radius:50%; background:#d93026; margin-top:6px; flex-shrink:0; }
.dot.read { background:#d1d5db; }
.msg-title { line-height:1.6; }
.msg-time { font-size:12px; }
.text-muted { color:#6b7280; }
</style>
