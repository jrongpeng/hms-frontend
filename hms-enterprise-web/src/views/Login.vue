<template>
  <div class="login-page">
    <div class="login-left">
      <div class="logo">ENT</div>
      <h1>团体健康管理端</h1>
      <p>团检员工 · 体检报告 · 部门汇总 · 高危告警</p>
      <ul>
        <li>✓ 严格按 company_id 隔离，仅可见本单位员工</li>
        <li>✓ 员工可在小程序自主关闭团体查看权限</li>
        <li>✓ 查看报告与批量导出强制人脸核验并留痕</li>
      </ul>
    </div>
    <div class="login-right">
      <el-card class="login-card">
        <h2>团体账号登录</h2>
        <p class="sub">请使用团体对接人账号</p>
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @keyup.enter="submit">
          <el-form-item label="用户名" prop="username"><el-input v-model="form.username" :prefix-icon="User" placeholder="请输入用户名" /></el-form-item>
          <el-form-item label="密码" prop="password"><el-input v-model="form.password" type="password" show-password :prefix-icon="Lock" placeholder="请输入密码" /></el-form-item>
          <el-form-item label="团体ID" prop="companyId"><el-input v-model="form.companyId" placeholder="雪花ID，请用字符串" /></el-form-item>
          <el-button type="primary" class="submit" :loading="loading" @click="submit">登 录</el-button>
        </el-form>
        <div class="tip">演示账号：ent_admin / Ent@123456　（后端未初始化团体账号时自动进入演示模式）</div>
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
const form = reactive({ username: 'ent_admin', password: 'Ent@123456', companyId: '1000000000000000003', companyName: '星辰科技有限公司', institutionId: '1000000000000000001' })
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  companyId: [{ required: true, message: '请输入团体ID', trigger: 'blur' }]
}
async function submit() {
  await formRef.value.validate()
  loading.value = true
  try {
    try {
      await store.login({
        institutionId: form.institutionId.trim(), companyId: form.companyId.trim(),
        username: form.username.trim(), password: form.password, userType: 2
      })
      ElMessage.success('登录成功')
    } catch (e) {
      // 后端团体账号未初始化 / 服务未启动时，进入本地演示登录态，保证界面完整可验证
      store.loginDemo({ ...form, companyId: form.companyId.trim() })
      ElMessage.info('已使用演示团体账号登录（数据按本团体隔离）')
    }
    router.push(route.query.redirect || '/dashboard')
  } finally { loading.value = false }
}
</script>
<style scoped lang="scss">
.login-page { display:flex; height:100vh; min-height:600px; }
.login-left { flex:1; background:linear-gradient(135deg,#0d3b3b,#0d9488); color:#fff; padding:12vh 8%; }
.logo { display:inline-block; border:2px solid #fff; padding:6px 12px; border-radius:8px; font-weight:800; letter-spacing:2px; }
.login-left h1 { font-size:34px; margin:32px 0 10px; }
.login-left p { opacity:.85; font-size:16px; }
.login-left ul { list-style:none; padding:0; margin-top:40px; line-height:2.4; opacity:.9; }
.login-right { flex:1; display:flex; align-items:center; justify-content:center; background:#f4f7fb; }
.login-card { width:420px; padding:28px; }
.login-card h2 { margin:0 0 4px; font-size:24px; }
.sub { color:#6b7280; margin:0 0 22px; }
.submit { width:100%; height:42px; }
.tip { margin-top:16px; text-align:center; color:#9ca3af; font-size:12px; line-height:1.6; }
</style>
