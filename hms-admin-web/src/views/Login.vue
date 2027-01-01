<template>
  <div class="login-page">
    <div class="login-left">
      <div class="logo-row">
        <img src="/logo-mark-white.png" alt="智能体检" />
        <span class="name">智能体检管理系统</span>
      </div>
      <h1>多院区体检健康管理平台</h1>
      <p>登记 · 在检 · 总检 · 报告 · 随访 全流程数字化</p>
      <ul>
        <li>✓ 多机构多院区数据隔离</li>
        <li>✓ 检验结果智能解析与阳性分级</li>
        <li>✓ 总检知识库与随访工单闭环</li>
      </ul>
    </div>
    <div class="login-right">
      <el-card class="login-card">
        <h2>账号登录</h2>
        <p class="sub">请使用院内工作账号</p>
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @keyup.enter="submit">
          <el-form-item label="用户名" prop="username">
            <el-input v-model="form.username" placeholder="请输入用户名" :prefix-icon="User" />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input v-model="form.password" type="password" show-password placeholder="请输入密码" :prefix-icon="Lock" />
          </el-form-item>
          <el-form-item label="机构ID" prop="institutionId">
            <el-input v-model="form.institutionId" placeholder="机构ID（雪花ID，请用字符串）" />
          </el-form-item>
          <el-button type="primary" class="submit" :loading="loading" @click="submit">登 录</el-button>
        </el-form>
        <div class="tip">初始账号 admin，初始密码请联系管理员获取；登录后请在右上角姓名菜单修改</div>
      </el-card>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { User, Lock } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/store/user'

const router = useRouter()
const route = useRoute()
const store = useUserStore()
const formRef = ref()
const loading = ref(false)
const form = reactive({ username: 'admin', password: '123456', institutionId: '1000000000000000001' })
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  institutionId: [{ required: true, message: '请输入机构ID', trigger: 'blur' }]
}
async function submit() {
  await formRef.value.validate()
  loading.value = true
  try {
    await store.login({
      institutionId: form.institutionId.trim(), // 雪花ID必须字符串，避免 JS 精度丢失
      username: form.username.trim(),
      password: form.password,
      userType: 1
    })
    ElMessage.success('登录成功')
    router.push(route.query.redirect || '/dashboard')
  } finally { loading.value = false }
}
</script>
<style scoped lang="scss">
.login-page { display: flex; height: 100vh; min-height: 600px; background: url('/login-bg.png') center / cover no-repeat fixed; }
.login-left { flex: 1; background: linear-gradient(90deg, rgba(6,32,76,.5), rgba(6,32,76,0) 62%); color:#fff; padding: 12vh 8%; }
.login-left .logo-row { display:flex; align-items:center; gap:12px; }
.login-left .logo-row img { width:48px; height:48px; display:block; }
.login-left .logo-row .name { font-size:20px; font-weight:800; letter-spacing:1.2px; }
.login-left h1 { font-size:36px; margin:32px 0 10px; }
.login-left p { opacity:.85; font-size:16px; }
.login-left ul { list-style:none; padding:0; margin-top:40px; line-height:2.4; opacity:.9; }
.login-right { flex: 1; display:flex; align-items:center; justify-content:center; background:transparent; }
.login-card { width:420px; padding:28px; }
.login-card h2 { margin:0 0 4px; font-size:24px; }
.sub { color:#6b7280; margin:0 0 22px; }
.submit { width:100%; height:42px; }
.tip { margin-top:16px; text-align:center; color:#9ca3af; font-size:13px; }
</style>
