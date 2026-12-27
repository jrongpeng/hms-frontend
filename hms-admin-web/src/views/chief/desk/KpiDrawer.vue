<!--
  KPI 人员抽屉：点击任意 KPI 卡片后，从右侧列出该口径下的人员。
  - 抽屉内表格列头即检索：体检号内嵌输入、姓名/单位关键字、状态胶囊、数值列 ⇅ 排序
  - 独立分页，与页面主列表互不影响
-->
<template>
  <el-drawer
    :model-value="modelValue" :size="drawerSize" :with-header="false" class="kpi-drawer"
    @close="$emit('update:modelValue', false)"
  >
    <div class="kd">
      <header class="kd-head">
        <div class="t">
          <b>{{ title }}</b>
          <span class="cnt">共 {{ total }} 人</span>
        </div>
        <button class="x" type="button" @click="$emit('update:modelValue', false)">✕</button>
      </header>

      <div class="kd-filters">
        <label class="fld">
          <span>体检号</span>
          <input v-model.trim="filters.visitNo" placeholder="输入体检号片段" @keyup.enter="reload" />
        </label>
        <label class="fld">
          <span>姓名 / 单位</span>
          <input v-model.trim="filters.keyword" placeholder="关键字检索" @keyup.enter="reload" />
        </label>
        <label class="fld sel">
          <span>状态</span>
          <select v-model="filters.status" @change="reload">
            <option v-for="o in statusOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
        </label>
        <button class="btn primary" type="button" @click="reload">查询</button>
        <button class="btn" type="button" @click="clearAll">清除</button>
      </div>

      <div class="kd-hint">
        点击列头「⇅」排序；体检号、姓名 / 单位列头可直接输入检索。
      </div>

      <div class="kd-body">
        <el-table :data="rows" size="small" height="100%" v-loading="loading" @row-dblclick="open">
          <el-table-column label="体检号" min-width="150">
            <template #header>
              <div class="ch">
                <span>体检号</span>
                <input v-model.trim="filters.visitNo" class="ch-in" placeholder="检索" @keyup.enter="reload" @click.stop />
              </div>
            </template>
            <template #default="{ row }">
              <button class="link" type="button" @click="open(row)">{{ row.visitNo }}</button>
            </template>
          </el-table-column>
          <el-table-column label="姓名" width="98">
            <template #header>
              <div class="ch">
                <span>姓名</span>
                <input v-model.trim="filters.keyword" class="ch-in" placeholder="检索" @keyup.enter="reload" @click.stop />
              </div>
            </template>
            <template #default="{ row }">
              <b class="nm">{{ row.name }}</b>
            </template>
          </el-table-column>
          <el-table-column label="性别/年龄" width="86">
            <template #default="{ row }">{{ row.gender }} · {{ row.age }}</template>
          </el-table-column>
          <el-table-column prop="company" label="单位" min-width="160" show-overflow-tooltip />
          <el-table-column prop="packageName" label="套餐" min-width="140" show-overflow-tooltip />
          <el-table-column label="科室完成" width="92" align="center">
            <template #default="{ row }">
              <span :class="{ warn: Number(row.deptDone) < Number(row.deptTotal) }">{{ row.deptDone }}/{{ row.deptTotal }}</span>
            </template>
          </el-table-column>
          <el-table-column v-if="role === 'pre'" label="缺项" width="82" align="center">
            <template #header>
              <div class="ch sortable" @click="toggleSort('missCount')">
                <span>缺项</span><i :class="{ on: filters.sortProp === 'missCount' }">{{ sortArrow('missCount') }}</i>
              </div>
            </template>
            <template #default="{ row }">
              <span :class="{ bad: Number(row.missCount) > 0 }">{{ row.missCount }}</span>
            </template>
          </el-table-column>
          <el-table-column v-if="role === 'pre'" label="缺图" width="70" align="center">
            <template #default="{ row }">
              <span :class="{ bad: Number(row.photoMissing) === 1 }">{{ Number(row.photoMissing) ? '缺' : '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column v-if="role === 'pre'" label="矛盾" width="70" align="center">
            <template #default="{ row }">
              <span :class="{ bad: Number(row.conflictCount) > 0 }">{{ Number(row.conflictCount) || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column v-if="role !== 'pre'" label="阳性" width="82" align="center">
            <template #header>
              <div class="ch sortable" @click="toggleSort('positiveCount')">
                <span>阳性</span><i :class="{ on: filters.sortProp === 'positiveCount' }">{{ sortArrow('positiveCount') }}</i>
              </div>
            </template>
            <template #default="{ row }">
              <span :class="{ bad: Number(row.positiveCount) > 0 }">{{ row.positiveCount }}</span>
            </template>
          </el-table-column>
          <el-table-column v-if="role !== 'pre'" label="异常项" width="88" align="center">
            <template #header>
              <div class="ch sortable" @click="toggleSort('abnormalCount')">
                <span>异常项</span><i :class="{ on: filters.sortProp === 'abnormalCount' }">{{ sortArrow('abnormalCount') }}</i>
              </div>
            </template>
            <template #default="{ row }">{{ row.abnormalCount }}</template>
          </el-table-column>
          <el-table-column label="诊断" width="70" align="center">
            <template #default="{ row }">{{ row.diagCount }}</template>
          </el-table-column>
          <el-table-column label="状态" width="104" align="center">
            <template #default="{ row }">
              <span class="tag" :class="statusTone(row)">{{ statusLabel(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="78" align="center" fixed="right">
            <template #default="{ row }">
              <button class="mini" type="button" @click="open(row)">进入</button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <footer class="kd-foot">
        <el-pagination
          v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total"
          :page-sizes="[10, 20, 50, 100]" layout="total, sizes, prev, pager, next" size="small"
          @current-change="load" @size-change="reload"
        />
      </footer>
    </div>
  </el-drawer>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { chiefDeskApi } from '@/api'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  role: { type: String, default: 'pre' },
  card: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue', 'open'])

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const pageNum = ref(1)
const pageSize = ref(20)
const filters = reactive({ visitNo: '', keyword: '', status: 'pending', sortProp: '', sortOrder: '' })

const drawerSize = computed(() => (props.role === 'pre' ? 'min(1180px, 94%)' : 'min(1240px, 94%)'))

const title = computed(() => `${props.card?.label || '人员'} · 人员明细`)

const statusOptions = computed(() => {
  if (props.role === 'pre') {
    return [
      { value: 'pending', label: '待核对' },
      { value: 'passed', label: '已放行' },
      { value: 'returned', label: '已退回' },
      { value: 'all', label: '全部' }
    ]
  }
  if (props.role === 'doc') {
    return [
      { value: 'pending', label: '待写报告' },
      { value: 'done', label: '今日已完成' },
      { value: 'rejected', label: '审核退回' },
      { value: 'follow', label: '需随访' },
      { value: 'ai', label: 'AI 待处理' },
      { value: 'all', label: '全部' }
    ]
  }
  return [
    { value: 'pending', label: '待审核' },
    { value: 'passed', label: '已通过' },
    { value: 'rejected', label: '退回待改' },
    { value: 'resubmit', label: '二次提交' },
    { value: 'all', label: '全部' }
  ]
})

/** 卡片 → 接口条件：一张卡片固定一种口径，抽屉内仍可再按状态/关键字收窄。 */
const cardQuery = computed(() => {
  const key = props.card?.key || 'pending'
  const role = props.role
  if (role === 'pre') {
    if (key === 'passedToday') return { status: 'passed', flag: 'passedToday' }
    if (key === 'incomplete') return { status: 'pending', flag: 'miss' }
    if (key === 'conflict') return { status: 'pending', flag: 'conflict' }
    if (key === 'ai') return { status: 'pending', flag: 'ai' }
    return { status: 'pending', flag: '' }
  }
  if (role === 'doc') {
    if (key === 'doneToday') return { status: 'done', flag: '' }
    if (key === 'follow') return { status: 'follow', flag: '' }
    if (key === 'ai') return { status: 'ai', flag: '' }
    if (key === 'rejected') return { status: 'rejected', flag: '' }
    return { status: 'pending', flag: '' }
  }
  if (key === 'passedToday') return { status: 'passed', flag: 'passedToday' }
  if (key === 'rejected') return { status: 'rejected', flag: '' }
  if (key === 'resubmit') return { status: 'resubmit', flag: '' }
  return { status: 'pending', flag: '' }
})

watch(() => props.modelValue, (v) => {
  if (v) {
    filters.status = cardQuery.value.status
    filters.sortProp = ''
    filters.sortOrder = ''
    filters.visitNo = ''
    filters.keyword = ''
    pageNum.value = 1
    load()
  }
})

async function load() {
  loading.value = true
  try {
    const data = await chiefDeskApi.queue({
      role: props.role,
      status: filters.status,
      flag: cardQuery.value.flag,
      keyword: filters.visitNo || filters.keyword,
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      sortProp: filters.sortProp,
      sortOrder: filters.sortOrder
    })
    rows.value = data?.list || []
    total.value = Number(data?.total || 0)
  } catch (e) {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function reload() {
  pageNum.value = 1
  load()
}

function clearAll() {
  filters.visitNo = ''
  filters.keyword = ''
  filters.status = cardQuery.value.status
  filters.sortProp = ''
  filters.sortOrder = ''
  reload()
}

function toggleSort(prop) {
  if (filters.sortProp !== prop) {
    filters.sortProp = prop
    filters.sortOrder = 'descending'
  } else if (filters.sortOrder === 'descending') {
    filters.sortOrder = 'ascending'
  } else if (filters.sortOrder === 'ascending') {
    filters.sortProp = ''
    filters.sortOrder = ''
  } else {
    filters.sortOrder = 'descending'
  }
  reload()
}

const sortArrow = (prop) => (filters.sortProp === prop ? (filters.sortOrder === 'ascending' ? '↑' : '↓') : '⇅')

function open(row) {
  emit('open', row)
  emit('update:modelValue', false)
}

function statusLabel(row) {
  if (props.role === 'pre') return row.preStatusText
  return row.generalStatusText
}

function statusTone(row) {
  if (props.role === 'pre') {
    if (Number(row.preStatus) === 2) return 'bad'
    if (Number(row.preStatus) === 1) return 'ok'
    return 'warn'
  }
  const s = Number(row.generalStatus)
  if (s === 30) return 'ok'
  if (s === 20) return 'ai'
  if (row.auditReason) return 'bad'
  return 'warn'
}
</script>

<style scoped>
.kd { display: flex; flex-direction: column; height: 100%; background: #f7fafb; }
.kd-head { display: flex; align-items: center; height: 52px; padding: 0 16px; background: #fff; border-bottom: 1px solid #e4eaee; }
.kd-head .t { display: flex; align-items: baseline; gap: 10px; }
.kd-head b { font-size: 14.5px; color: #0f2733; }
.kd-head .cnt { font-size: 12px; color: #7a909b; }
.kd-head .x { margin-left: auto; width: 30px; height: 30px; border: 0; border-radius: 6px; background: none; color: #7a909b; cursor: pointer; font-size: 13px; }
.kd-head .x:hover { background: #eef3f5; color: #0f2733; }
.kd-filters { display: flex; align-items: center; gap: 8px; padding: 10px 16px; background: #fff; border-bottom: 1px solid #e4eaee; }
.fld { display: flex; align-items: center; height: 30px; padding: 0 8px; border: 1px solid #d6e0e6; border-radius: 6px; background: #fff; }
.fld span { font-size: 11.5px; color: #7a909b; margin-right: 6px; white-space: nowrap; }
.fld input, .fld select { border: 0; outline: none; font-family: inherit; font-size: 12.5px; color: #0f2733; background: transparent; width: 150px; }
.fld.sel select { width: 116px; }
.btn { height: 30px; padding: 0 12px; border: 1px solid #d6e0e6; background: #fff; border-radius: 6px; font-size: 12.5px; color: #45606c; cursor: pointer; font-family: inherit; }
.btn.primary { background: #173d53; border-color: #173d53; color: #fff; }
.btn:hover { border-color: #b9cbd5; }
.kd-hint { padding: 6px 16px; font-size: 11.5px; color: #7a909b; background: #fff; border-bottom: 1px solid #eef3f5; }
.kd-body { flex: 1; min-height: 0; padding: 10px 16px 0; }
.kd-foot { display: flex; justify-content: flex-end; padding: 8px 16px; background: #fff; border-top: 1px solid #e4eaee; }
.ch { display: flex; align-items: center; gap: 6px; }
.ch .ch-in { width: 74px; height: 20px; border: 1px solid #d6e0e6; border-radius: 4px; font-size: 11px; padding: 0 5px; outline: none; }
.ch .ch-in:focus { border-color: #173d53; }
.ch.sortable { cursor: pointer; user-select: none; }
.ch.sortable i { font-style: normal; color: #b3c2ca; }
.ch.sortable i.on { color: #173d53; font-weight: 700; }
.link { border: 0; background: none; padding: 0; color: #1a5d80; cursor: pointer; font-family: inherit; font-size: 12px; }
.link:hover { text-decoration: underline; }
.nm { font-weight: 600; color: #0f2733; }
.warn { color: #a05f00; font-weight: 600; }
.bad { color: #a9332a; font-weight: 600; }
.tag { display: inline-block; padding: 1px 8px; border-radius: 20px; font-size: 11px; border: 1px solid transparent; }
.tag.ok { background: #e7f3ee; color: #0f7a5a; border-color: #cfe6dc; }
.tag.warn { background: #fdf4e4; color: #a05f00; border-color: #efdbb8; }
.tag.bad { background: #fbebea; color: #a9332a; border-color: #f3d2cf; }
.tag.ai { background: #efedfa; color: #5546ad; border-color: #ddd7f7; }
.mini { height: 24px; padding: 0 10px; border: 1px solid #d6e0e6; background: #fff; border-radius: 5px; font-size: 12px; color: #173d53; cursor: pointer; font-family: inherit; }
.mini:hover { background: #e8f1f5; }
</style>
