<template>
  <el-popover placement="bottom-end" :width="400" trigger="click" @show="load">
    <template #reference>
      <el-badge :value="unread" :hidden="!unread" :max="99">
        <el-button :icon="Bell" circle />
      </el-badge>
    </template>
    <div class="msg-head">
      <span>消息中心</span>
      <el-button link type="primary" @click="markAllRead">全部已读</el-button>
    </div>
    <el-tabs v-model="tab">
      <el-tab-pane label="AB阳性" name="ab" />
      <el-tab-pane label="随访任务" name="fu" />
      <el-tab-pane label="积案提醒" name="overdue" />
    </el-tabs>
    <div v-if="list.length" class="msg-list">
      <div v-for="m in list" :key="m.id" class="msg-item" @click="open(m)">
        <span class="dot" :class="{ read: m.read }" />
        <div class="msg-content">
          <div class="msg-title">{{ m.title }}</div>
          <div class="msg-time text-muted">{{ m.time }}</div>
        </div>
      </div>
    </div>
    <div v-else class="empty-tip">暂无消息</div>
  </el-popover>
</template>
<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { Bell } from '@element-plus/icons-vue'
import { useRouter } from 'vue-router'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'

const router = useRouter()
const store = useUserStore()
const tab = ref('ab')
const list = ref([])
const unread = computed(() => list.value.filter((m) => !m.read).length)
const readIds = ref(JSON.parse(localStorage.getItem('hms_msg_read') || '[]'))

// 登录时加载当日 AB 阳性、随访任务、积案提醒，常驻红点由 store 汇总
async function load() {
  let rows
  try {
    const data = await request.get('/admin/message/list', { params: { type: tab.value }, silent: true })
    rows = Array.isArray(data) ? data : data?.list || data?.records || []
  } catch (e) { rows = [] }
  list.value = rows.map((m) => ({ ...m, read: readIds.value.includes(m.id) }))
  store.setUnread(list.value.filter((m) => !m.read).length)
}
watch(tab, load)
onMounted(load)

function persist() {
  readIds.value = Array.from(new Set([...readIds.value, ...list.value.filter((m) => m.read).map((m) => m.id)]))
  localStorage.setItem('hms_msg_read', JSON.stringify(readIds.value))
}
function markAllRead() {
  list.value.forEach((m) => { m.read = true })
  persist()
  store.setUnread(0)
  request.post('/admin/message/read', { ids: list.value.map((m) => m.id), all: true }, { silent: true }).catch(() => {})
}
function open(m) {
  m.read = true
  persist()
  store.setUnread(Math.max(0, store.unreadCount - 1))
  // 已读状态回写后端
  request.post('/admin/message/read', { ids: [m.id] }, { silent: true }).catch(() => {})
  if (m.path) router.push(m.path)
}
</script>
<style scoped lang="scss">
.msg-head { display:flex; justify-content:space-between; font-weight:600; padding-bottom:8px; }
.msg-list { max-height:320px; overflow:auto; }
.msg-item { display:flex; gap:10px; padding:10px 4px; border-bottom:1px solid #eee; cursor:pointer; align-items:flex-start; }
.msg-item:hover { background:#f8fafc; }
.msg-content { flex:1; }
.dot { width:8px; height:8px; border-radius:50%; background:#d93026; margin-top:6px; flex-shrink:0; }
.dot.read { background:#d1d5db; }
.msg-title { line-height:1.5; }
.msg-time { font-size:12px; }
.text-muted { color:#6b7280; }
</style>
