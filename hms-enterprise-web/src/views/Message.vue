<template>
  <div class="page">
    <el-alert type="info" :closable="false" show-icon class="tip" title="团体端仅接收本团体员工的高危告警（A/B 级），C/D 级与医院内部管理消息不推送；点击消息跳转对应体检记录。" />
    <div class="page-card">
      <div class="card-title">
        消息通知
        <div class="head-actions">
          <el-radio-group v-model="filter" size="small"><el-radio-button value="all">全部</el-radio-button><el-radio-button value="unread">未读</el-radio-button></el-radio-group>
          <el-button size="small" @click="markAllRead">全部已读</el-button>
        </div>
      </div>
      <el-table :data="shown" border @row-click="open">
        <el-table-column prop="level" label="级别" width="90"><template #default="s"><el-tag size="small" :type="s.row.level === 'A' ? 'danger' : 'warning'">{{ s.row.level }} 级</el-tag></template></el-table-column>
        <el-table-column prop="title" label="消息内容" min-width="320">
          <template #default="s"><span :class="{ unread: !s.row.read }"><span v-if="!s.row.read" class="dot" />{{ s.row.title }}</span></template>
        </el-table-column>
        <el-table-column prop="name" label="员工" width="100" />
        <el-table-column prop="time" label="时间" width="150" />
        <el-table-column prop="read" label="状态" width="100"><template #default="s"><el-tag size="small" :type="s.row.read ? 'info' : 'primary'">{{ s.row.read ? '已读' : '未读' }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="120"><template #default="s"><el-button link type="primary" @click.stop="open(s.row)">查看详情</el-button></template></el-table-column>
      </el-table>
      <div v-if="!shown.length" class="empty-tip">暂无消息</div>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage as ElMsg } from 'element-plus'
import { messages, COMPANY_ID } from '@/api/mock'
import { messageApi, safeCall } from '@/api'
import { useUserStore } from '@/store/user'

const router = useRouter()
const store = useUserStore()
const filter = ref('all')
const rows = ref(messages.filter((m) => m.companyId === COMPANY_ID).map((m) => ({ ...m })))
const shown = computed(() => filter.value === 'unread' ? rows.value.filter((m) => !m.read) : rows.value)
onMounted(() => {
  const read = JSON.parse(localStorage.getItem('hms_ent_msg_read') || '[]')
  rows.value.forEach((m) => { if (read.includes(m.id)) m.read = true })
  store.setUnread(rows.value.filter((m) => !m.read).length)
})
function persist() { localStorage.setItem('hms_ent_msg_read', JSON.stringify(rows.value.filter((m) => m.read).map((m) => m.id))) }
function markAllRead() { rows.value.forEach((m) => { m.read = true }); persist(); store.setUnread(0); safeCall(messageApi.read({ all: true, ids: rows.value.map((m) => m.id) })); ElMsg.success('已全部标记为已读') }
function open(row) {
  row.read = true; persist()
  store.setUnread(rows.value.filter((m) => !m.read).length)
  safeCall(messageApi.read({ ids: [row.id] }))
  router.push(row.path || '/records')
}
</script>
<style scoped lang="scss">
.tip { margin-bottom:12px; }
.card-title { font-weight:600; margin-bottom:14px; display:flex; align-items:center; }
.head-actions { margin-left:auto; display:flex; gap:10px; }
.unread { font-weight:600; }
.dot { display:inline-block; width:7px; height:7px; border-radius:50%; background:#d93026; margin-right:8px; vertical-align:middle; }
</style>
