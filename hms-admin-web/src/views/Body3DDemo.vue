<template>
  <div class="demo-page">
    <div class="demo-head">
      <h2>人体 3D 结构图 · 诊断建议关联</h2>
      <p>点击模型上的部位，查看该部位名称与关联的诊断建议；下方表格列出当前选中部位的建议条目。</p>
    </div>
    <Body3DViewer height="640px" source="local" @select="onSelect" @suggestion-click="onSuggestion" />
    <el-table :data="currentSuggestions" size="small" border stripe style="margin-top:12px">
      <el-table-column prop="title" label="诊断建议" min-width="220" />
      <el-table-column prop="department" label="科室推荐" width="120" />
      <el-table-column prop="severityText" label="严重程度" width="100" />
      <el-table-column prop="evidence" label="依据" min-width="200" />
      <el-table-column prop="advice" label="建议" min-width="240" />
    </el-table>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Body3DViewer } from '@/components/body3d'

const currentSuggestions = ref([])
const severityText = { critical: '严重', warning: '异常', notice: '需关注', info: '提示' }

function onSelect({ part, suggestions }) {
  currentSuggestions.value = (suggestions || []).map((s) => ({ ...s, severityText: severityText[s.severity] || s.severity }))
  if (part) console.log('选中部位：', part.name, part.code)
}
function onSuggestion(s) {
  console.log('点击建议：', s.title)
}
</script>

<style scoped>
.demo-page { padding: 16px; }
.demo-head h2 { margin: 0 0 6px; font-size: 18px; }
.demo-head p { margin: 0 0 12px; font-size: 13px; color: #5b6b80; }
</style>
