# 智能体检 · 受检者报告查询（微信小程序）

后端同源接口，与公众号 H5 / 独立 H5 共用一套数据口径。

## 上线前要改的两处

| 位置 | 改什么 |
| --- | --- |
| `project.config.json` → `appid` | 换成已备案的小程序 AppID（联调阶段可用测试号，`touristappid` 仅游客模式） |
| `app.js` → `config.baseUrl` | 换成后端对外地址（如 `https://h5.xxx.com`），并在小程序后台「开发管理 → 服务器域名」把它加进 **request 合法域名** 与 **downloadFile 合法域名** |

系统参数侧同步填：`c.end.mode=MINIAPP`、`c.end.appid`、`c.end.appsecret`、`c.end.base_url`（参数中心可改，即时生效）。

## 登录链路

1. `wx.login()` 拿 `code`；
2. `POST /c/wx/miniapp/login` → 后端 `jscode2session` 换 `openid`；
3. 已绑定：直接返回查询令牌，拉 `/c/report/data?token=`；
4. 未绑定：返回 10 分钟绑定凭证 `ticket`，页面填体检号 + 手机号后四位 → `POST /c/wx/bind` → 建立 `pe_c_identity` 绑定并返回令牌；
5. 绑定后同一微信再次进入免填，令牌 30 分钟有效；
6. 下载报告：`/c/report/pdf?token=&inline=false`，`wx.downloadFile` + `wx.openDocument`。

## 类目与资质提醒

- 体检报告查询属医疗类服务，小程序类目需选「医疗服务-就医服务」，需机构主体 + 《医疗机构执业许可证》；
- 个人主体小程序不支持医疗类目，仅能用于本地联调（体验版），不能正式发布。
