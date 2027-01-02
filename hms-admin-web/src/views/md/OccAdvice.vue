<template>
  <div class="adv-page">
    <section class="adv-card">
      <div class="list-toolbar">
        <el-button type="primary" :icon="Plus" @click="openCreate">新增职业病建议</el-button>
        <el-input v-model="keyword" placeholder="请输入建议内容、拼音简码或建议编码" clearable :prefix-icon="Search"
          class="kw" @keyup.enter="search" @clear="search" />
        <el-button :icon="Search" @click="search">搜索</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
        <span class="bar-tip">共 {{ total }} 条建议</span>
      </div>

      <div class="list-table">
        <el-table :data="rows" class="exp-main" v-loading="loading" height="100%" size="small" border
          :index="rowIndex" @row-dblclick="(r) => openEdit(r)">
          <el-table-column type="index" label="#" width="58" align="center" />
          <el-table-column prop="adviceCode" label="建议编码" width="126">
            <template #default="{ row }"><span class="code">{{ row.adviceCode }}</span></template>
          </el-table-column>
          <el-table-column prop="content" label="建议内容" min-width="460" show-overflow-tooltip />
          <el-table-column label="操作" width="120" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click.stop="openEdit(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click.stop="remove(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty">暂无建议，点左上角「新增职业病建议」开始维护</div>
          </template>
        </el-table>
      </div>

      <div class="pager">
        <el-pagination background size="small" layout="total, sizes, prev, pager, next" :total="total"
          v-model:current-page="pageNum" v-model:page-size="pageSize" :page-sizes="[20, 30, 50, 100]"
          @current-change="loadList" @size-change="search" />
      </div>
    </section>

    <el-dialog v-model="dlg" :title="form.id ? '编辑职业病建议' : '新增职业病建议'" width="640px" top="12vh"
      class="adv-dialog" :close-on-click-modal="false" destroy-on-close>
      <el-form :model="form" label-position="top" class="adv-form" @submit.prevent>
        <el-form-item label="建议编码">
          <el-input v-model="form.adviceCode" placeholder="留空保存时自动生成" />
        </el-form-item>
        <el-form-item label="建议内容">
          <el-input v-model="form.content" type="textarea" :rows="6" maxlength="1000" show-word-limit
            placeholder="请输入建议内容，如：复查空腹10小时肝功能" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Download } from '@element-plus/icons-vue'
import { occAdviceApi } from '@/utils/occ'
import { exportElTableCsv } from '@/utils/exportTable'

const rows = ref([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = ref(20)
const keyword = ref('')
const loading = ref(false)

const dlg = ref(false)
const saving = ref(false)
const form = reactive({ id: null, adviceCode: '', content: '' })

const rowIndex = (i) => (pageNum.value - 1) * pageSize.value + i + 1

async function loadList() {
  loading.value = true
  try {
    const d = await occAdviceApi.page({
      keyword: keyword.value.trim(),
      pageNum: pageNum.value,
      pageSize: pageSize.value
    })
    rows.value = (d && d.records) || []
    total.value = (d && Number(d.total)) || 0
  } finally {
    loading.value = false
  }
}

function exportMain() {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '职业病处理建议_当前页' })
  r.ok ? ElMessage.success(`已导出当前页 ${r.rows} 行`) : ElMessage.warning(r.msg)
}
function search() {
  pageNum.value = 1
  loadList()
}

async function openCreate() {
  Object.assign(form, { id: null, adviceCode: '', content: '' })
  dlg.value = true
  try {
    const d = await occAdviceApi.nextCode()
    if (!form.id && d && d.adviceCode) form.adviceCode = d.adviceCode
  } catch (e) {
    /* 编码取不到时后端保存时兜底生成 */
  }
}

function openEdit(row) {
  Object.assign(form, { id: row.id, adviceCode: row.adviceCode, content: row.content })
  dlg.value = true
}

async function save() {
  const content = (form.content || '').trim()
  if (!content) {
    ElMessage.warning('请填写建议内容')
    return
  }
  saving.value = true
  try {
    await occAdviceApi.save({
      id: form.id,
      adviceCode: (form.adviceCode || '').trim(),
      content
    })
    ElMessage.success(form.id ? '已保存' : '已新增')
    dlg.value = false
    loadList()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除建议「${row.adviceCode}」吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除'
    })
  } catch (e) {
    return
  }
  await occAdviceApi.remove(row.id)
  ElMessage.success('已删除')
  if (rows.value.length === 1 && pageNum.value > 1) pageNum.value -= 1
  loadList()
}

onMounted(loadList)
</script>

<style scoped>
.adv-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 480px; }

.adv-card {
  flex: 1; min-height: 0; display: flex; flex-direction: column;
  background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 14px 16px;
}

.list-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 320px; }
.list-toolbar .bar-tip { margin-left: auto; font-size: 11px; color: #9ca3af; }

.list-table { flex: 1; min-height: 0; }
.pager { display: flex; justify-content: flex-end; padding-top: 10px; }

.code { font-family: Consolas, monospace; font-size: 12px; color: #0f766e; }
.empty { padding: 28px 0; font-size: 12px; color: #9ca3af; }

.adv-form :deep(.el-textarea__inner) { line-height: 1.7; }
</style>
