/**
 * 智能体检 · 受检者报告查询（微信小程序）
 *
 * 上线前要改两处：
 *   1. config.baseUrl：后端地址，必须加入小程序「服务器域名 → request 合法域名」；
 *   2. project.config.json 的 appid：填已备案的小程序 AppID（测试号也能跑通联调）。
 * 登录链路：wx.login → code → 后端 /c/wx/miniapp/login（jscode2session 换 openid）
 *          → 未绑定走体检号 + 手机号后四位绑定 → 绑定后免验，令牌 30 分钟。
 */
const config = {
  baseUrl: 'https://h5.hms-demo.cn'
};

App({
  globalData: { token: '', no: '', ticket: '', person: null, config },
  onLaunch() {
    // 令牌只放内存，不落本地缓存，避免换手机/换微信号残留旧身份
    this.globalData.token = '';
  }
});
