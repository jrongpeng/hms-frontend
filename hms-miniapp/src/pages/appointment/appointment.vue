<template>
  <view class="hms-page">
    <!-- 四步：选院区时段 → 选套餐 → 健康问卷 → 检前告知确认 -->
    <view class="hms-card">
      <view class="hms-step">
        <view class="hms-step-item" :class="{ active: step >= 1 }">1 院区时段</view>
        <view class="hms-step-line"></view>
        <view class="hms-step-item" :class="{ active: step >= 2 }">2 套餐</view>
        <view class="hms-step-line"></view>
        <view class="hms-step-item" :class="{ active: step >= 3 }">3 问卷</view>
        <view class="hms-step-line"></view>
        <view class="hms-step-item" :class="{ active: step >= 4 }">4 告知确认</view>
      </view>
    </view>

    <!-- 步骤 1：院区与时段 -->
    <view class="hms-card" v-if="step === 1">
      <view class="hms-title">选择体检院区</view>
      <view class="hms-sub">套餐、价格、排班分院区独立配置；体检号将附加院区标识（总院 0 / 东院 1 / 西院 2）</view>
      <view class="opt" v-for="c in campusList" :key="c.id" :class="{ selected: form.campusId === c.id }" @tap="pickCampus(c)">
        <view><view class="hms-value">{{ c.name }}</view><view class="hms-sub">{{ c.address }}</view></view>
        <view class="hms-primary" v-if="form.campusId === c.id">已选</view>
      </view>
      <view class="hms-title" style="margin-top:24rpx">选择到检时段</view>
      <view class="slots">
        <view class="slot" v-for="s in currentSlots" :key="s" :class="{ selected: form.slot === s }" @tap="form.slot = s">{{ s }}</view>
      </view>
      <view class="hms-title" style="margin-top:24rpx">体检日期</view>
      <picker mode="date" :value="form.examDate" @change="onDate">
        <view class="hms-input">{{ form.examDate }}　›</view>
      </picker>
    </view>

    <!-- 步骤 2：套餐 -->
    <view class="hms-card" v-if="step === 2">
      <view class="hms-title">选择体检套餐</view>
      <view class="hms-sub">全院共享套餐各院区可选；分院独享套餐仅指定院区可见</view>
      <view class="opt" v-for="p in packageList" :key="p.id" :class="{ selected: form.packageId === p.id }" @tap="form.packageId = p.id">
        <view style="flex:1">
          <view class="hms-value">{{ p.name }} <text class="hms-tag">{{ p.scope }}</text></view>
          <view class="hms-sub">{{ p.desc }}（{{ p.items }} 项）</view>
        </view>
        <view class="price">¥{{ p.price }}</view>
      </view>
      <view v-if="!packageList.length" class="hms-empty">当前院区暂无可预约套餐</view>
    </view>

    <!-- 步骤 3：健康风险问卷 -->
    <view class="hms-card" v-if="step === 3">
      <view class="hms-title">健康风险问卷</view>
      <view class="hms-sub">用于总检评估，请如实填写</view>
      <view class="q" v-for="q in questionnaire" :key="q.id">
        <view class="hms-value" style="margin-bottom:12rpx">{{ q.title }}</view>
        <view class="q-opts">
          <view class="q-opt" v-for="o in q.options" :key="o" :class="{ selected: answers[q.id] === o }" @tap="answers[q.id] = o">{{ o }}</view>
        </view>
      </view>
    </view>

    <!-- 步骤 4：检前告知阅读确认 -->
    <view class="hms-card" v-if="step === 4">
      <view class="hms-title">检前告知</view>
      <view class="notice" v-for="(n, i) in notices" :key="i">{{ i + 1 }}. {{ n }}</view>
      <view class="hms-divider"></view>
      <view class="hms-row" @tap="form.consent = !form.consent">
        <view class="hms-value">我已阅读并确认以上检前告知</view>
        <view class="check" :class="{ checked: form.consent }">{{ form.consent ? '✓' : '' }}</view>
      </view>
      <view class="hms-sub" style="margin-top:16rpx">确认后将生成预约登记与体检号，可到自助机刷证打印导检单。</view>
    </view>

    <!-- 成功结果 -->
    <view class="hms-card" v-if="step === 5">
      <view class="success-icon">✓</view>
      <view class="success-title">预约登记成功</view>
      <view class="hms-row"><text class="hms-label">体检号</text><text class="hms-value">{{ result.visitNo }}</text></view>
      <view class="hms-row"><text class="hms-label">院区</text><text class="hms-value">{{ campusName }}</text></view>
      <view class="hms-row"><text class="hms-label">时段</text><text class="hms-value">{{ form.examDate }} {{ form.slot }}</text></view>
      <view class="hms-row"><text class="hms-label">套餐</text><text class="hms-value">{{ packageName }}</text></view>
      <view class="hms-btn" style="margin-top:28rpx" @tap="goReport">查看我的体检报告</view>
      <view class="hms-btn-ghost" style="margin-top:16rpx" @tap="reset">再预约一次</view>
    </view>

    <!-- 底部操作 -->
    <view class="footer" v-if="step < 5">
      <view class="hms-btn-ghost" v-if="step > 1" @tap="step--" style="flex:1">上一步</view>
      <view class="hms-btn" @tap="next" style="flex:2">{{ step === 4 ? '确认登记' : '下一步' }}</view>
    </view>
  </view>
</template>
<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { campuses, packages, questionnaire, notices } from '@/utils/mock'
import { bizApi } from '@/utils/api'

const step = ref(1)
const campusList = ref(campuses)
const packageList = ref(packages)
const answers = reactive({})
const form = reactive({ campusId: '0', slot: '', examDate: '2026-12-06', packageId: '', consent: false })
const result = ref({ visitNo: '' })

const currentSlots = computed(() => campusList.value.find((c) => c.id === form.campusId)?.slots || [])
const campusName = computed(() => campusList.value.find((c) => c.id === form.campusId)?.name || '')
const packageName = computed(() => packageList.value.find((p) => p.id === form.packageId)?.name || '')

onMounted(async () => {
  const cs = await bizApi.campuses()
  campusList.value = Array.isArray(cs) && cs.length ? cs : campuses
  await loadPackages()
})
async function loadPackages() {
  const ps = await bizApi.packages(form.campusId)
  packageList.value = ps.length ? ps : packages.filter((p) => !p.campusId || p.campusId === form.campusId)
  if (!packageList.value.some((p) => p.id === form.packageId)) form.packageId = packageList.value[0]?.id || ''
}
function pickCampus(c) {
  form.campusId = c.id
  form.slot = ''
  loadPackages()
}
function onDate(e) { form.examDate = e.detail.value }
async function next() {
  if (step.value === 1) {
    if (!form.campusId || !form.slot) return uni.showToast({ title: '请选择院区与到检时段', icon: 'none' })
    step.value = 2; return
  }
  if (step.value === 2) {
    if (!form.packageId) return uni.showToast({ title: '请选择体检套餐', icon: 'none' })
    step.value = 3; return
  }
  if (step.value === 3) {
    const unanswered = questionnaire.filter((q) => !answers[q.id])
    if (unanswered.length) return uni.showToast({ title: `还有 ${unanswered.length} 项问卷未填写`, icon: 'none' })
    await bizApi.saveQuestionnaire({ ...answers })
    step.value = 4; return
  }
  if (step.value === 4) {
    if (!form.consent) return uni.showToast({ title: '请阅读并勾选确认检前告知', icon: 'none' })
    const r = await bizApi.appointment({
      campusId: form.campusId, examDate: form.examDate, slot: form.slot,
      packageId: form.packageId, questionnaire: { ...answers }, consent: true
    })
    result.value = { visitNo: r?.visitNo || `${form.campusId}TJ${Date.now().toString().slice(-6)}` }
    step.value = 5
  }
}
function goReport() { uni.switchTab({ url: '/pages/report/report' }) }
function reset() {
  step.value = 1; form.slot = ''; form.packageId = ''; form.consent = false
  Object.keys(answers).forEach((k) => delete answers[k])
}
</script>
<style scoped>
.opt { display:flex; align-items:center; gap:16rpx; padding:22rpx; border:2rpx solid #e5e9f0; border-radius:12rpx; margin-top:16rpx; }
.opt.selected { border-color:#1668dc; background:#f4f9ff; }
.slots { display:flex; flex-wrap:wrap; gap:16rpx; margin-top:12rpx; }
.slot { padding:14rpx 24rpx; border:2rpx solid #e5e9f0; border-radius:10rpx; font-size:26rpx; }
.slot.selected { border-color:#1668dc; background:#eef6ff; color:#1668dc; }
.price { color:#d93026; font-weight:700; font-size:30rpx; }
.q { padding:20rpx 0; border-bottom:1rpx solid #eef0f4; }
.q-opts { display:flex; gap:16rpx; }
.q-opt { padding:10rpx 36rpx; border:2rpx solid #e5e9f0; border-radius:10rpx; font-size:26rpx; }
.q-opt.selected { border-color:#1668dc; background:#eef6ff; color:#1668dc; }
.notice { font-size:26rpx; line-height:1.9; color:#374151; }
.check { width:40rpx; height:40rpx; border:2rpx solid #cbd5e1; border-radius:8rpx; text-align:center; line-height:36rpx; color:#fff; }
.check.checked { background:#1668dc; border-color:#1668dc; }
.footer { display:flex; gap:16rpx; margin-top:8rpx; }
.success-icon { width:100rpx; height:100rpx; line-height:100rpx; border-radius:50%; background:#e6f6ee; color:#16a34a; font-size:56rpx; text-align:center; margin:20rpx auto; }
.success-title { text-align:center; font-size:36rpx; font-weight:700; margin-bottom:28rpx; }
</style>
