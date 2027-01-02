<template>
  <div class="job-page">
    <div class="job-note">
      <span class="dot" />
      任务由服务端按 cron 自动执行（重启后仍在跑）。此页可查看上次结果、手动补跑、临时停用。
      处理条数就是本次真正被处理的记录数，不是估算。
    </div>

    <div class="job-grid">
      <div v-for="j in jobs" :key="j.code" class="job-card" :class="{ off: j.enabled !== 1 }">
        <div class="jc-head">
          <div class="jc-title">
            <b>{{ j.name }}</b>
            <span class="jc-cron">{{ j.cronText }}</span>
          </div>
          <el-switch :model-value="j.enabled === 1" size="small" @change="(v) => toggle(j, v)" />
        </div>
        <div class="jc-desc">{{ j.desc }}</div>
        <div class="jc-rule">规则：{{ j.rule }}</div>
        <div class="jc-foot">
          <div class="jc-last">
            <template v-if="j.lastRunAt">
              <span class="t">{{ j.lastRunAt }}</span>
              <span class="n">处理 {{ j.lastTotal }} 条<template v-if="j.lastFail"> · 失败 {{ j.lastFail }}</template></span>
            </template>
            <span v-else class="t muted">尚未运行</span>
          </div>
          <el-button size="small" :loading="running === j.code" @click="runNow(j)">立即运行</el-button>
        </div>
        <div v-if="j.lastError" class="jc-err" :title="j.lastError">{{ j.lastError }}</div>
      </div>
    </div>

    <div class="job-log-head">
      <b>运行日志</b>
      <el-select v-model="filterCode" placeholder="全部任务" clearable style="width: 160px" @change="reloadLog">
        <el-option label="全部任务" value="" />
        <el-option v-for="j in jobs" :key="j.code" :label="j.name" :value="j.code" />
      </el-select>
      <el-button @click="reloadLog">刷新</el-button>
      <span class="muted">共 {{ logTotal }} 条</span>
    </div>

    <ProTable ref="logTableRef" :columns="logColumns" :fetch="fetchLog" storage-key="hms-cols-job-log"
      page-code="/system/job-center" hide-export>
      <template #col-fail="{ row }">
        <span :class="row.fail > 0 ? 'txt-bad' : 'txt-ok'">{{ row.fail }}</span>
      </template>
      <template #col-durationMs="{ row }">{{ row.durationMs }} ms</template>
      <template #col-error="{ row }">
        <span class="err-cell" :title="row.error || ''">{{ row.error || '—' }}</span>
      </template>
    </ProTable>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'

const D = '/admin/v2/job'
const jobs = ref([])
const running = ref('')
const logTableRef = ref(null)
const logTotal = ref(0)
const filterCode = ref('')

const logColumns = [
  { prop: 'startTime', label: '开始时间', width: 138 },
  { prop: 'jobName', label: '任务', width: 136 },
  { prop: 'total', label: '处理', width: 74, align: 'right' },
  { prop: 'success', label: '成功', width: 74, align: 'right' },
  { prop: 'fail', label: '失败', width: 74, align: 'right' },
  { prop: 'durationMs', label: '耗时', width: 90, align: 'right' },
  { prop: 'error', label: '异常摘要', minWidth: 200 }
]

async function loadJobs() {
  const d = await safeCall(request.get(D + '/list', { silent: true }), [])
  jobs.value = Array.isArray(d) ? d : []
}
function fetchLog(params) {
  return fetchList(D + '/log', {
    code: filterCode.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { logTotal.value = r.total; return r })
}
function reloadLog() { logTableRef.value?.load?.() }

async function runNow(j) {
  running.value = j.code
  try {
    const r = await safeCall(request.post(D + '/run', { code: j.code, force: true }, { silent: true }), null)
    if (!r) return
    if (r.error) ElMessage.warning(`${j.name} 执行完成但有异常：${r.error}`)
    else ElMessage.success(`${j.name} 已执行：处理 ${r.total} 条，耗时 ${r.costMs} ms`)
    await loadJobs()
    reloadLog()
  } finally { running.value = '' }
}

async function toggle(j, v) {
  const r = await safeCall(request.post(D + '/toggle', { code: j.code, enabled: v }, { silent: true }), null)
  if (!r) return
  j.enabled = r.enabled
  ElMessage.success(`${j.name}已${r.enabled === 1 ? '启用' : '停用'}`)
}

onMounted(loadJobs)
</script>

<style scoped>
.job-page { padding: 4px 2px 12px; }
.job-note { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #4a5b6d;
  background: #f4f8fc; border: 1px solid #e3edf7; border-radius: 8px; padding: 8px 12px; margin-bottom: 10px; }
.job-note .dot { width: 7px; height: 7px; border-radius: 50%; background: #14bfa9; flex: none; }
.job-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 10px; margin-bottom: 14px; }
.job-card { border: 1px solid #e6eef6; border-radius: 10px; padding: 10px 12px; background: #fff; }
.job-card.off { background: #fafbfc; opacity: .82; }
.jc-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.jc-title { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.jc-title b { font-size: 14px; color: #0b2340; }
.jc-cron { font-size: 11.5px; color: #0f766e; background: #eef8f6; border-radius: 5px; padding: 1px 6px; }
.jc-desc { font-size: 12px; color: #46566a; margin-top: 6px; line-height: 1.5; }
.jc-rule { font-size: 11.5px; color: #8794a4; margin-top: 3px; line-height: 1.5; word-break: break-all; }
.jc-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 9px; }
.jc-last { display: flex; flex-direction: column; line-height: 1.4; }
.jc-last .t { font-size: 11.5px; color: #5b6b7d; }
.jc-last .t.muted, .muted { color: #9aa7b5; font-size: 11.5px; }
.jc-last .n { font-size: 11.5px; color: #0b2340; }
.jc-err { margin-top: 6px; font-size: 11.5px; color: #dd4a3a; background: #fdf2f0; border-radius: 6px;
  padding: 4px 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.job-log-head { display: flex; align-items: center; gap: 10px; margin: 2px 0 8px; }
.job-log-head b { font-size: 13.5px; color: #0b2340; }
.txt-ok { color: #0f766e; }
.txt-bad { color: #dd4a3a; font-weight: 600; }
.err-cell { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #7b8a9a; }
</style>
