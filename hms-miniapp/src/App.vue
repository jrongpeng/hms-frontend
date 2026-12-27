<script>
export default {
  onLaunch() {
    // 二次进入免重复绑定：本地已有 token 与 openid 时直接恢复登录态
    const token = uni.getStorageSync('hms_mini_token')
    if (token) this.globalData.logged = true
  },
  globalData: {
    logged: false,
    institutionId: '1000000000000000001',
    userInfo: {},
    // 人脸核验为后台可配置开关：开启后查看报告前需完成核验
    faceVerifyForReport: false
  }
}
</script>
<style>
@import './styles/report.css';
page { background:#f4f7fb; color:#1f2937; font-size:28rpx; font-family:'PingFang SC','Microsoft YaHei',sans-serif; }
.hms-page { min-height:100vh; padding:24rpx; box-sizing:border-box; }
.hms-card { background:#fff; border-radius:16rpx; padding:28rpx; margin-bottom:24rpx; box-shadow:0 2rpx 8rpx rgba(0,0,0,.04); }
.hms-title { font-size:32rpx; font-weight:700; margin-bottom:20rpx; }
.hms-sub { font-size:24rpx; color:#6b7280; line-height:1.7; }
.hms-primary { color:#1668dc; }
.hms-danger { color:#d93026; font-weight:600; }
.hms-muted { color:#6b7280; }
.hms-btn { background:#1668dc; color:#fff; border-radius:12rpx; font-size:30rpx; line-height:88rpx; text-align:center; }
.hms-btn-ghost { background:#eef6ff; color:#1668dc; border-radius:12rpx; font-size:28rpx; line-height:80rpx; text-align:center; }
.hms-row { display:flex; align-items:center; justify-content:space-between; padding:22rpx 0; border-bottom:1rpx solid #eef0f4; }
.hms-row:last-child { border-bottom:none; }
.hms-label { color:#6b7280; font-size:26rpx; }
.hms-value { font-size:28rpx; }
.hms-tag { display:inline-block; padding:4rpx 14rpx; border-radius:8rpx; font-size:22rpx; background:#eef6ff; color:#1668dc; }
.hms-tag-red { background:#fff1f0; color:#d93026; }
.hms-empty { padding:80rpx 0; text-align:center; color:#9ca3af; font-size:26rpx; }
.hms-divider { height:1rpx; background:#eef0f4; margin:20rpx 0; }
.hms-input { background:#f7f9fc; border:1rpx solid #e5e9f0; border-radius:10rpx; padding:18rpx 20rpx; font-size:28rpx; }
.hms-grid { display:flex; flex-wrap:wrap; }
.hms-grid-item { width:33.333%; box-sizing:border-box; padding:24rpx 8rpx; text-align:center; }
.hms-grid-icon { width:88rpx; height:88rpx; line-height:88rpx; margin:0 auto 12rpx; border-radius:24rpx; background:#eef6ff; color:#1668dc; font-size:30rpx; font-weight:700; }
.hms-grid-text { font-size:25rpx; }
.hms-step { display:flex; align-items:center; margin-bottom:28rpx; }
.hms-step-item { flex:1; text-align:center; font-size:24rpx; color:#9ca3af; }
.hms-step-item.active { color:#1668dc; font-weight:700; }
.hms-step-line { flex:0 0 40rpx; height:2rpx; background:#e5e9f0; }
</style>
