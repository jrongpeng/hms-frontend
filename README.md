# 多院区体检健康管理平台 · 前端工程交付说明

依据《健康管理系统 AI 代码生成提示词手册（分批版）》**批次三 ~ 批次六**产出，共 4 个相互独立的前端工程，与 `D:/DownLoad/hms-parent/` 后端工程配套。

## 一、交付范围

| 工程 | 批次 | 技术栈 | 开发端口 | 定位 |
| --- | --- | --- | --- | --- |
| `hms-admin-web` | 批次三 | Vue3 + Element Plus + Vite + Pinia + ECharts | 5173 | 院内 Web 管理后台（22 个页面 / 9 个通用组件，含 V3 新增 3 页 1 组件） |
| `hms-enterprise-web` | 批次四 | Vue3 + Element Plus + Vite（复用后台组件库） | 5174 | 企业对接网页端（5 页面，严格数据隔离） |
| `hms-miniapp` | 批次五 | uni-app + Vue3 | 5175 (H5) | 客户微信小程序（4 个固定 Tab） |
| `hms-kiosk` | 批次六 | Vue3 + Vite 独立大屏 | 5176 | 自助机刷证登记与单据打印 |

四个工程的 npm 依赖均已安装完成（registry 指向 npmmirror），无需再次 install。

## 二、启动与构建

```bash
# 分别启动（各自工程目录下）
cd D:/DownLoad/hms-frontend/hms-admin-web      && npm run dev        # http://127.0.0.1:5173/
cd D:/DownLoad/hms-frontend/hms-enterprise-web && npm run dev        # http://127.0.0.1:5174/
cd D:/DownLoad/hms-frontend/hms-miniapp        && npm run dev:h5     # http://127.0.0.1:5175/
cd D:/DownLoad/hms-frontend/hms-kiosk          && npm run dev        # http://127.0.0.1:5176/

# 生产构建
npm run build                                  # 三个 Vue 工程
cd hms-miniapp && npm run build:h5             # H5 产物 dist/build/h5
cd hms-miniapp && npm run build:mp-weixin      # 小程序产物 dist/build/mp-weixin（可导入微信开发者工具）
```

## 三、访问地址与演示账号

| 端 | 地址 | 账号 |
| --- | --- | --- |
| Web 后台 | http://127.0.0.1:5173/ | `admin` / `Admin@123456`，机构ID `1000000000000000001` |
| 企业端 | http://127.0.0.1:5174/ | `ent_admin` / `Ent@123456`，企业ID `1000000000000000003` |
| 客户小程序（H5 预览） | http://127.0.0.1:5175/ | 手机号 `13800001234` → 获取验证码 → 演示验证码 `123456` |
| 自助机大屏 | http://127.0.0.1:5176/ | 免登录，刷证登记 |

- Web 后台走**真实 JWT 登录**（需后端 8080、MySQL、Redis 运行，管理员账号由 `sql/admin-init.sql` 初始化），登录返回 `accessToken` 与 20 个权限码，菜单按角色动态渲染。
- 企业端与小程序在后端企业/客户账号未初始化或服务未启动时，自动回落**本地演示登录态**，保证界面与全链路可独立验证。
- 自助机页面右下「演示场景」可切换：已有档案 / 新客户建档 / 模拟读证失败 / 模拟打印失败。

## 四、与后端接口的对齐

**真实联调接口**（`vite.config.js` 已配置 proxy 到 8080 / 8082）：

- 后台：`/admin/auth/{login,me,logout}`、`/admin/register/{list,checkin}`、`/admin/result/{save,batch}`、`/admin/chief/{pre,status}`、`/admin/message/retry*`、`/open/*`
- 企业端：`/enterprise/{employees,report/view,employee/export}`
- 小程序：`/miniapp/{captcha/send,login,bind-phone,token/refresh,logout}`

**演示数据兜底**：文档要求的统计、知识库、阳性、随访、消息中心、导出任务、系统配置等接口后端尚未全部落地，前端统一经 `fetchList` / `safeCall` 回落到 `src/api/mock.js`，分页、筛选、列显隐、排序、批量操作、导出与人脸核验交互均可独立验证。后端返回空列表时也会自动补齐演示数据。因此本地预览时浏览器控制台会出现少量 404/500（来自这些未实现的可选接口），**不影响页面功能**，联调对应接口后即消失。

联调时启动后端三端（8080/8081/8082）后刷新页面即可，无需改前端代码。

## 五、关键约定

1. **雪花 ID 一律字符串**：机构 ID、企业 ID、体检号、档案号等在请求体中均使用字符串，避免 JS 大整数精度丢失（此前登录失败即由此引起）。
2. **统一返回体**：`R{code,message,data,traceId}`，请求层统一注入 JWT 与 `X-Trace-Id`，业务错误码 30000/30001 触发重新登录，字段级校验错误绑定对应输入框。
3. **三端报告预览一致**：Web 后台、企业端、小程序共用 `rs-*` 报告模板（相同类名、配色、异常标红规则）；小程序因不支持 `table` 标签，用 flex 行模拟表格，视觉保持一致。
4. **权限展示**：`v-perm` 指令对无权限按钮**直接隐藏**（不置灰），无权限字段显示「无权限」；菜单与路由均按权限过滤。
5. **人脸核验**：导出、企业查看员工报告、批量导出前强制弹窗抓拍核验；核验成功自动继续业务，失败阻断并支持预览抓拍图；失败日志记录 IP、工号、姓名、时间。
6. **导出与打印（无弹窗）**：Excel（.xls）、Word（.doc）本地生成下载；导检单、报告、PDF 导出统一走 `utils/print.js` 的隐藏 iframe 打印（可在打印对话框另存为 PDF），**全站不再使用 `window.open`**，不受浏览器弹窗拦截影响；导出前核验、进度可见、失败可重试。
7. **数据隔离**：企业端所有请求强制注入 `companyId`，越权 `companyId` 直接返回空集；员工在小程序关闭「允许企业查看本人报告」后，企业端对应报告立即不可见。
8. **自助机打印双模式**：默认前端本地打印（隐藏 iframe + `print()`，不受弹窗拦截，把并发压力分散到各台自助机），可切换后端生成 PDF 下发；配置由后台下发，本地以 `localStorage` 兜底。

## 六、批次验收对照

| 批次 / 自检项 | 前端实现位置 | 验证方式 |
| --- | --- | --- |
| 三 · 布局与菜单动态渲染 | `layout/MainLayout.vue`、`router/index.js`、`utils/permission.js` | 真实登录后 17 个菜单随权限渲染，越权路由重定向 |
| 三 · 表格能力一致 | `components/ProTable.vue`（分页/筛选/列显隐/排序/批量） | 所有列表页共用同一组件 |
| 三 · 表单校验与后端错误绑定 | `views/register/OnsiteRegister.vue`、`components/StepForm.vue`、`QueryForm.vue` | 现场登记表单（到检登记已合并）；勾选「模拟后端字段校验失败」可见错误落在对应输入框下方；`StepForm` 作为通用分步表单组件保留 |
| 三 · 知识库交互 | `views/kb/KnowledgeBase.vue`、`KbAudit.vue` | 分享多选、来源医生标注、通过/驳回/删除三操作与留痕 |
| 三 · 核验与导出 | `FaceVerifyDialog.vue` + `ExportButton.vue` + `ExportProgress.vue` | 导出前弹窗核验，失败阻断，进度可见，失败日志含操作人 |
| 三 · 报告预览 | `ReportSheet.vue`、`views/report/ReportPreview.vue` | 异常标红，实时生成 / 预生成可切换 |
| 四 · 数据隔离与菜单边界 | 企业端 `api/index.js`、`layout/MainLayout.vue` | 仅 5 个团检菜单；越权 companyId 返回空；员工关闭授权后报告不可见 |
| 四 · 汇总导出与核验 | `views/Summary.vue` | 按部门/时间筛选，Excel/PDF/Word 三种格式，导出前核验 |
| 五 · 四个固定 Tab | `pages.json` tabBar | 首页 / 体检预约 / 体检报告 / 我的，无多余入口 |
| 五 · 登录绑定 | `pages/login/login.vue` | 验证码 → openid 绑定 → token/phone/openid 落库，二次进入免重复绑定 |
| 五 · 预约链路 | `pages/appointment/appointment.vue` | 院区时段 → 套餐 → 问卷 → 告知确认四步，生成体检号 |
| 五 · 授权开关 | `pages/mine/mine.vue` | 关闭后企业端立即不可见 |
| 六 · 大屏与状态流转 | `views/Kiosk.vue` | 待刷证 → 识别中 → 确认信息 → 打印中 → 完成 / 失败 |
| 六 · 打印双模式 | `utils/printer.js`、`utils/config.js` | 顶部一键切换本地打印 / 后端 PDF，内容均含导检单与条码单 |
| 六 · 失败处理 | `views/Kiosk.vue` 居中弹窗 | 读证失败、档案不存在（自动建档）、打印失败三类提示与原地重试 |

## 七、已完成的验证

- **构建**：4 个工程全部构建通过（Vite 6.4 / uni-app 4.29 Vue3）；小程序 H5 与 mp-weixin 双端产物均生成。构建时的 chunk 体积提示来自 Element Plus 与 ECharts 全量引入，不影响运行。
- **真实浏览器端到端（Chrome CDP）**：
  - Web 后台真实账号登录成功，取得 JWT、20 个权限、17 个菜单；17 个业务页面逐一导航渲染无运行时异常，列表页表格正常。
  - 企业端演示登录成功，5 个菜单且**无院内管理菜单**；5 个页面正常；关闭授权员工（E3）报告被阻断。
  - 小程序四个 Tab 全部渲染；验证码登录链路走通，`token / phone / openid` 正确落库并跳回首页。
  - 自助机六状态闭环：刷证 → 确认 → 本地 iframe 打印完成 → 下一位；模拟打印失败后居中弹窗显示原因与重试按钮，重试后打印成功。
- 验证截图与结果记录位于 `_verify/`（`*-login.png`、`admin-dashboard.png`、`admin-register.png`、`kiosk-success.png`、`kiosk-fail-dialog.png`、`verify-results.json` 等）。

### 打印弹窗拦截修复（2026-12-05）

用户反馈点击「打印导检单」出现 **「请允许弹窗」**：旧实现用 `window.open('', '_blank')` 打开打印页，浏览器拦截后返回 `null`，只能提示用户放行弹窗。

修复：新增 `utils/print.js`（隐藏 iframe + `iframe.contentWindow.print()`，打印后自动移除，超时兜底，写入 `window.__hmsPrintLog` 便于排障）与 `utils/guideSlip.js`（导检单 / 条码单模板，字段 HTML 转义）；改造以下入口：

| 工程 | 改造文件 |
| --- | --- |
| `hms-admin-web` | `register/RegisterList.vue`（导检单）、`register/Checkin.vue`（打印）、`report/ReportPreview.vue`、`report/ReportList.vue`、`components/ExportButton.vue`、`components/ExportProgress.vue` |
| `hms-enterprise-web` | `views/RecordPreview.vue`、`components/ExportButton.vue`、`components/ExportProgress.vue` |
| `hms-miniapp` | `pages/report-detail/report-detail.vue`（仅 H5 分支；mp-weixin 仍走后端 PDF 下发） |

后端返回文件地址的下载改为隐藏 `<a download>`，同样不依赖弹窗。导检单另加空数据防御（`el-table` 的 `.hidden-columns` 会渲染一份无数据的插槽模板），避免打印空白单据。

**复验结果**（真实 Chrome CDP，脚本 `_verify/cdp-print-verify.mjs`、`cdp-print-mini.mjs`）：导检单、报告预览打印、报告列表下载 PDF、企业端报告打印、小程序 H5 下载 PDF 共 5 个入口，均 `请允许弹窗 = false`、打印日志 `ok:true`、iframe 内容完整（体检号 `0TJ202612050001` / 姓名 / 套餐 / 条码），无运行时异常；5 个构建目标复验通过。截图 `_verify/admin-guide-print-fixed.png`。

## 八、V2.0 优化与基础数据清单维护（2026-12-06）

### 九项优化与更名

控制台常用功能（按点击排序 / 拖动保存）、现场登记参数化必填、追加组合项目、登记结算与折扣审批、团体合同（名单导入自动匹配 / 手工配对留痕）、知识库二级菜单、体检类型维护、表格列头双击筛选、菜单折叠仅显示图标；全站「企业客户」更名为「团体客户」（后端 `/group/*` 别名，保留 `/enterprise/*` 兼容）。后端增量见 `hms-parent/sql/v2-upgrade.sql`（自包含幂等，21 张新表 + 6 个系统参数 + 4 类体检类型），接口集中在 `V2Controller`（`/admin/v2/*`）。

### 四份清单导入

`sql/xlsx_util.py` 用标准库解析 xlsx，`gen_catalog_sql.py --apply` 生成并执行自包含幂等 DDL（`catalog-upgrade.sql`）与导入（`catalog-import.sql`），列名中文含义在 `catalog-meta.json`。

| 清单 | 行数 | 目标表 | 处理 |
| --- | --- | --- | --- |
| 科室管理清单 | 58 | `exam_department` | 新建表（12 列） |
| 诊断管理清单 | 2418 | `kb_diagnosis` | 新建表（18 列，`dept_name` 512 宽、`dept_ids` JSON） |
| 体检项目清单 | 3887 | `kb_exam_item` | 补 20 字段 → 31 列 |
| 组合项目清单 | 683 | `kb_combo_item` | 补 15 字段 → 25 列 |

后台「知识库维护」下四个页面（体检项目 / 组合项目 / 科室管理 / 诊断管理）共用 `components/CatalogTable.vue`，直读真实数据库；团体端无此类基础数据页面，未同步新增。

### 新增 / 删除 / 回收站

`CatalogController` 新增 4 个写接口，表名与列名全部走硬编码白名单，值用占位符绑定：

| 接口 | 说明 |
| --- | --- |
| `POST /admin/v2/catalog/create` | 新增：编码 + 名称必填、编码全表唯一（含回收站记录）、自动生成 **19 位** ID（雪花序列 + 固定基数，与导入 ID 同量级且不撞号）、其余列交数据库 DEFAULT |
| `POST /admin/v2/catalog/delete` | 软删除（`is_deleted=1`），支持 `ids` 批量；删除科室时返回 `referenced` 引用计数供提示 |
| `POST /admin/v2/catalog/restore` | 从回收站恢复；编码已被在用记录占用时拒绝并提示 |
| `POST /admin/v2/catalog/purge` | 彻底删除（物理 DELETE，仅允许回收站记录，不可恢复） |

`GET /admin/v2/catalog/{type}` 增加 `deleted=1` 回收站视图，默认 `is_deleted=0`。前端支持：新增 / 编辑共用动态表单（字段来自后端列定义）、多选 + 批量删除 / 批量恢复、二次确认、回收站开关、单条恢复与彻底删除；所有写操作上报操作日志。19 位 ID 全程字符串化，避免 JS 精度丢失。

**复验**：`_verify/verify_catalog_crud.py` 接口全链路 **54/54 通过**（四张表逐一走 新增→检索→编辑→批量删除→回收站→恢复→再删除→彻底删除，行数全部还原为 58/2418/3887/683）；`_verify/cdp-catalog-verify.mjs` 真实浏览器 **19/19 通过**、运行时异常 0；V2.0 原有 33 项回归全通过；后端 8 模块 BUILD SUCCESS（61 单测全绿），前端 5 个构建目标全 OK。

## 九、现场登记合并（到检登记 + 现场登记，2026-12-06）

依据《人员登记表单字段整理.md》，把原来的「到检登记」（`/checkin`，分步表单 + 导检单）与「现场登记」（`/onsite-register`，参数化必填 + 追加项目）**合并为唯一的「现场登记」**：

- 唯一入口 `/onsite-register`；`/checkin` 改为永久重定向，兼容历史书签与外部链接
- 菜单「登记管理」下只保留「现场登记」，`RegisterList.vue` 与控制台快捷入口同步指向新页面
- 删除 `views/register/Checkin.vue`；两页的既有能力全部并入新页面，未做功能删减

### 字段对照（31 项，与文档一致）

| 分组 | 字段（编码 / 名称） | 控件 |
| --- | --- | --- |
| 一、基本信息（14） | `name` 姓名（前置，带历史档案查询）、`idCard` 证件号码（前置）、`examType` 体检类型、`idType` 证件类型、`gender` 性别、`idValidUntil` 证件有效期限、`birthday` 出生日期、`phone` 联系电话、`age` 年龄（数字 + 岁/月）、`marriage` 婚姻、`nationality` 国籍、`education` 文化程度、`occupation` 职业、`dept` 部门 | 下拉 / 输入框 / 日期 / 数字 |
| 二、工作 / 单位信息（11） | `companyId` 工作单位（选择器 + 「保留」勾选）、`householdType` 户口类型、`householdAddress` 户籍地址、`homeAddress` 家庭住址、`introducer` 介绍人、`familyContactRoom` 家庭联系室、`deptUnit` 部门（单位）、`userLevel` 用户等级、`identityDesc` 身份说明、`reportReceiveWay` 报告领取方式、`pregnant` 是否怀孕 | 下拉 / 输入框 |
| 三、其他登记信息（6） | `freeCompanyRemark` 免费单位备注、`archiveType` 档案类型、`dataSource` 数据来源、`usePlace` 使用地点（院内/院外）、`remark` 备注、`examNameRemark` 检查名称备注 | 下拉 / 输入框 |

> 姓名与证件号码前置，便于读卡后自动填充；其余字段顺序与文档一致。字段编码与 `/admin/v2/visit/required-fields` 返回的字典完全对齐，参数中心可把**任意一项**配置为必填。

### 标签页与辅助功能

- **个人登记 / 单位人员登记**：单位 tab 右侧额外提供团体合同、合同套餐、名单人员选择，名单人员可带入姓名 / 部门 / 套餐；档案类型、报告领取方式自动切换
- **身份读取**：身份证读取 / 市民卡切换，读卡 / 删卡 / 断开；读卡自动填充姓名、证件号、性别、出生日期、证件有效期、年龄、国籍、联系电话，并清除残留校验态
- **照片采集**：右侧证件照预览与拍照 / 上传 / 清除，展示预测时间；英文名、英文姓名等随读卡信息对应
- **检前确认**：保留旧到检登记的「已阅读检前告知 / 知情同意」，默认已确认，取消后保存被拦截

### 保留的既有能力

参数中心 `register.required.fields` 动态星号与校验、体检类型字典（职业病 / 健康证扩展字段 + 报告模板联动）、档案按证件号复用、分院带院区标识的体检号、追加组合项目（含「是否参与结算打折」、仅本次订单生效）、导检单**隐藏 iframe 无弹窗打印**、模拟后端字段校验失败的错误绑定、全量操作日志上报。

### 后端配套

`sql/v2-register-upgrade.sql` 新增 `visit_register`（19 列，`ext_json` 存完整 31 字段，幂等可重复导入）。表名/列名白名单、值占位符绑定，19 位主键以字符串返回。

| 接口 | 说明 |
| --- | --- |
| `GET /admin/v2/visit/required-fields` | 返回 31 个字段（含分组 `basic/work/other` 与必填标记），覆盖文档全部字段 |
| `POST /admin/v2/visit/save` | 现场登记保存：生成体检号、按证件号复用档案号、完整字段落库、返回导检单数据、写操作日志 |
| `GET /admin/v2/visit/list` | 最近登记记录（DB 优先，表未就绪时回落内存，保证联调） |
| `POST /admin/v2/visit/add-item` | 登记后追加组合项目（沿用 V2.0 能力） |
| `POST /admin/register/checkin` | **V1 遗留兼容入口**，仍注册且权限注解生效；合并后前端不再调用 |

> 边界说明：V1 `/checkin` 走 `CheckInDTO` 与正式套餐项目表，演示库未导入该部分业务数据，直接调用会返回系统异常；新登记统一走 `/visit/save`。`api/index.js` 的 `registerApi.checkin` 仅作兼容保留。

### 验收记录

| 项目 | 结果 |
| --- | --- |
| `_verify/verify_onsite_register.py` 接口全链路 | **18/18 通过**（31 字段字典、落库、19 位 ID、档案复用、分院前缀、参数化必填、旧接口路径与权限、测试数据清理） |
| `_verify/cdp-onsite-verify.mjs` 真实浏览器 | **21/21 通过**，运行时异常 **0**（字段渲染、标签页、读卡、必填联动、保存、导检单无弹窗打印、追加项目、错误绑定、`/checkin` 重定向、菜单唯一性） |
| 回归 | V2.0 九项 **33/33**、清单 CRUD **19/19**、打印无弹窗全部通过，异常 0 |
| 构建 | 后端 8 模块 BUILD SUCCESS（61 单测全绿）；前端 5 个构建目标全 OK |
| 截图 | `_verify/onsite-person-register.png`、`onsite-group-register.png`、`onsite-saved-guide.png` |

## 十、V3 六项优化：单据设计器 / 双排序 / 体检科室 / 科室录结果（2026-12-06）

依据用户提出的 6 项现场反馈逐条实现，全部落在 Web 管理后台，后端配套 `sql/v2-slip-upgrade.sql` 与 `V3Controller`。

### 六项需求对照

| # | 需求 | 实现 | 主要位置 |
| --- | --- | --- | --- |
| 1 | 导检单独立设计界面，个人信息 / 项目信息字段可拖动设计 | 新增「单据设计」页，导检单 Tab：字段库拖拽 → 画布定位 → 右侧属性编辑 → 保存 / 预览 / 恢复默认；**导检单不再内嵌条码** | `views/system/SlipDesign.vue`、`components/SlipDesigner.vue`、`utils/slipTemplate.js` |
| 2 | 条码单单独打印，可设计尺寸与条码显示样式 | 独立「条码单设计」Tab 与独立打印入口；默认 80×50 mm 横向小票，可调纸张宽高、方向、字号、标题、条码类型（CODE128）、条码高度、是否显示文字 | 同上 + `utils/slipPrint.js` |
| 3 | 组合项目在导检单显示，可分别设置导检单排序 / 报告单排序 | 「组合项目」基础数据清单增加「排序设置」弹窗，两列序号互相独立，保存后写回；导检单按导检单排序渲染组合项目 | `components/CatalogTable.vue`、`V3Controller#combo-sort/*` |
| 4 | 知识库维护增加体检科室（图一），组合项目 / 体检项目增加「科室名称」 | 新增「体检科室」页，编辑科室弹窗按图一还原；两张清单统一「科室名称」标签与列 | `views/kb/ExamDepartment.vue`、`components/KbMaintain.vue` |
| 5 | 科室录结果：刷体检号显示人员 / 项目信息，科室信息在下拉框 | 新增「科室录结果」页：刷号带出人员信息卡与待录项目表格，科室下拉过滤项目，逐项录入结果并保存，底部展示已保存结果 | `views/register/DeptResult.vue` |
| 6 | 常用功能与快捷入口合并为快捷入口 | 控制台只保留唯一「快捷入口」卡片，取两块并集并补齐新增页面共 **13 项**，支持拖动排序并持久化；旧缓存自动与默认清单合并 | `views/Dashboard.vue` |

### 单据设计器与打印链路

字段字典共 **24 项**，分三组：个人信息 14（体检号、姓名、性别、年龄、证件号码、联系电话、档案号、团体客户、体检套餐、体检类型、院区、体检日期、联系地址、紧急联系人）、项目信息 6（科室、检查项目、检查位置、项目编码、组合项目、导检序号）、条码与其他 4（条码图形、体检号条码文字、单据标题、页脚说明）。导检单默认布局 16 个字段且**不含**条码图形，条码单默认 7 个字段。

- 左侧字段库支持「拖入画布」或点击 `+` 追加；画布内字段可再次拖动调整坐标；右侧属性面板可精确设置坐标、尺寸、字号、对齐与是否加粗（坐标单位 mm，导出按 mm 原样打印）。
- 模板属性：模板名称、纸张宽 / 高（mm）、方向（纵向 / 横向）、单据标题、默认字号；条码单额外提供「条码显示样式」（条码类型 / 条码高度 / 显示文字）。
- 默认模板：导检单 A4 210×297 mm 纵向、标题「体检导检单」、字号 13；条码单 80×50 mm 横向、标题「体检条码单」、字号 12、CODE128、条码高 36 mm。设计结果以 `fields_json` 落库，支持「恢复默认」。
- 打印入口统一封装在 `utils/slipPrint.js`：加载模板 → 合并组合项目数据 → `utils/print.js` 隐藏 iframe 打印（无 `window.open`、无弹窗拦截），并把 `pageCode / buttonCode` 写入操作日志。体检列表每行提供「导检单」「条码单」两个独立按钮；`utils/guideSlip.js` 保留为旧入口转发，自动切到新模板引擎。
- `SlipDesign.vue` 的两个 Tab 用 `lazy + v-if`，保证任意时刻只有一个设计器实例，避免拖拽与验证取到重复 DOM。

### 后端配套

`sql/v2-slip-upgrade.sql` **幂等可重复导入**（新表 `CREATE TABLE IF NOT EXISTS`，已存在表加列用 `information_schema` 判断 + `PREPARE` 动态执行）：

| 对象 | 内容 |
| --- | --- |
| `sys_slip_template`（新表） | 导检单 / 条码单模板：`template_type` 唯一键、纸张宽高 / 方向、标题、字号、`fields_json` 字段布局、条码样式 / 高度 / 显示文字、是否默认；内置两条默认模板占位 |
| `exam_department`（加列） | `disease_history` 疾病史、`family_history` 家族史、`surgery_history` 手术史（图一三项病史，默认「无」） |
| `kb_combo_item` / `kb_exam_item`（各加 2 列） | `guide_sort_no` 导检单排序、`report_sort_no` 报告单排序 |
| `dept_result_record`（新表） | 科室结果录入记录：体检号、科室、项目编码 / 名称、结果文本、单位、参考区间、异常判定、操作人、时间 |
| `sys_exam_dept`（新表） | 体检科室维护：科室名称唯一键、排序号、备注、全科体检标记、三项病史、状态与软删标记 |
| `sys_combo_sort`（新表） | 组合项目双排序：组合项目编码唯一键 + 导检单排序 / 报告单排序 |

`V3Controller`（挂在 `/admin/v2` 下，与 `V2Controller` 路径不重叠）提供 **13 个接口**，全部「DB 优先、表未就绪回落 `V2DataStore` 内存态」，19 位 ID 字符串化，写操作记录操作人 / IP / 时间 / 页面按钮标识：

| 接口 | 说明 |
| --- | --- |
| `GET /admin/v2/slip/fields` | 24 项可拖拽字段字典（分组 personal / item / barcode） |
| `GET /admin/v2/slip/templates` | 导检单 + 条码单模板列表 |
| `GET /admin/v2/slip/template?type=GUIDE\|BARCODE` | 按类型读取单个模板 |
| `POST /admin/v2/slip/template/save` | 保存字段布局 / 纸张尺寸 / 条码样式（`ON DUPLICATE KEY UPDATE`） |
| `POST /admin/v2/slip/template/reset` | 恢复指定类型默认模板 |
| `GET /admin/v2/combo-sort/list` | 组合项目双排序列表 |
| `POST /admin/v2/combo-sort/save` | 保存导检单 / 报告单两列排序 |
| `GET /admin/v2/exam-dept/list` | 体检科室列表（DB 与内存态合并补齐） |
| `POST /admin/v2/exam-dept/save` | 新增 / 编辑科室（同名复用、显式 ID 落库） |
| `POST /admin/v2/exam-dept/delete` | 物理删除（避免软删占用唯一键） |
| `GET /admin/v2/dept-result/scan?visitNo=` | 刷体检号：返回人员信息 + 待录项目 + 科室下拉 |
| `POST /admin/v2/dept-result/save` | 保存科室结果录入 |
| `GET /admin/v2/dept-result/list` | 已保存结果列表 |

> 排错要点：`sys_exam_dept` 一旦有记录，内存态默认科室不再补齐，故列表需合并；新增 / 删除必须显式 ID 物理落库，避免 DB 自增 ID 与内存态分叉导致删除残留或同名无法再次新增。

### 验收记录

| 项目 | 结果 |
| --- | --- |
| `_verify/verify_v3_api.py` 接口全链路 | **29/29 通过**（模板读写 / 双排序 / 体检科室 / 科室结果，含幂等 DDL 两次导入） |
| `_verify/cdp-v3-verify.mjs` 真实 Chrome CDP | **26/26 通过**，运行时异常 **0**（六项需求逐项断言、拖拽、双单据独立打印且标题与内容一致） |
| 本次全量回归复跑 | V2.0 `cdp-v2-verify` **33/33**、清单 CRUD `cdp-catalog-verify` **19/19**、现场登记 `cdp-onsite-verify` **21/21**、`cdp-print-verify` 打印无弹窗 **全通过**，运行时异常均 0 |
| 构建 | 后端 8 模块 `BUILD SUCCESS`（61 单测全绿）；前端 5 个构建目标全 OK（admin / enterprise / kiosk / miniapp H5 / miniapp MP） |
| 截图 | `_verify/v3-slip-design-guide.png`、`v3-slip-design-barcode.png`、`v3-combo-sort.png`、`v3-exam-department-dialog.png`、`v3-dept-result.png`、`v3-dashboard-quick-entry.png`（已逐张核对布局无错位） |

> 六项改动均为「新增能力」，未删减既有功能；结果明细见 `_verify/v3-verify-results.json`。
>
> **交付前已清理验证残留**：`dept_result_record`（8 条演示结果）、`sys_combo_sort`（3 条）、`visit_register`（2 条验证登记）均已清空，`sys_exam_dept` 保持空表（默认科室由内存态补齐），`sys_slip_template` 保留 2 条默认模板，清单表 `guide_sort_no / report_sort_no` 未被写脏（全 0）。清理前数据备份于 `_verify/v3-cleanup-backup.sql`（13 条 INSERT，可回灌）。清理后 4 个 V3 读接口复验正常：模板返回默认、双排序回落内存态 1/2/3、体检科室回落默认 6 项、已保存结果为空。

## 十一、V4 七项优化：体检号 / 自动编码 / 列头筛选 / 现场登记重写（2026-12-06）

依据用户提出的 7 项现场反馈逐条实现，落在 Web 管理后台，后端配套 `sql/v4-upgrade.sql`、`CodeGenerator` 与 `V2Controller` / `V3Controller` / `CatalogController` 改造。

### 七项需求对照

| # | 需求 | 实现 | 主要位置 |
| --- | --- | --- | --- |
| 1 | 体检号自动生成：体检类型序号 + 当天年月日 + 四位数字，按登记顺序 0000→9999 | `generateVisitNo()` 取当天已有最大流水 +1，DB 与内存态双向取最大值；类型序号取体检类型字典 `itemValue`（数字）兜底 `sortNo`；溢出 9999 报错；新增只读预览接口 | `V2Controller.java`、`utils/v2.js` |
| 2 | 知识库编码新增时自动生成：体检项目 `TJ`、组合项目 `ZH`、体检科室 `KS` + 6 位不重复数字 | 新增 `CodeGenerator`，由 `sys_code_seq` 自增主键产生 6 位数字，三类前缀共用同一条全局序列；`synchronized` + 唯一性复核 + 连续冲突跳号；DB 不可用时回落 `AtomicLong` | `v2/CodeGenerator.java`、`CatalogController.java`、`V3Controller.java` |
| 3 | 所有表格筛选改为列头双击下拉，右侧带清空 ×，取消所有单独搜索框 | `ProTable` 删除顶部查询表单与 `searchColumns`，只保留双击列头弹出的 `.column-filter`（含 `.cf-clear` 清空按钮）与已生效筛选标签 /「全部清空」；清单、体检科室、操作日志、知识库维护、团体合同页的独立搜索框与筛选控件全部移除 | `components/ProTable.vue`（团体端同步）、`CatalogTable.vue`、`OperLog.vue`、`KbMaintain.vue`、`GroupContract.vue`、`ExamDepartment.vue` |
| 4 | 结算与折扣放到登记管理子菜单 | 「登记结算」一级菜单删除，`/settlement` 移入「登记管理」children；控制台快捷入口文案同步为「结算与折扣」 | `layout/MainLayout.vue`、`views/Dashboard.vue` |
| 5 | 现场登记三组信息各自成框，只显示必填项、非必填下拉展开、列表单列、短数值字段并排 | 30 个字段分 `basic 13 / work 11 / other 6` 三张独立卡片；默认只渲染按参数配置的必填项，每组「展开 / 收起非必填项」；`gender` / `age` 走 `el-col-12` 并排，其余 `el-col-24` 单列 | `views/register/OnsiteRegister.vue` |
| 6 | 身份读取合并到身份主，读卡按钮移到证件号码框后，去掉另外两个按钮，加清空 | 「身份证读取」下拉与状态标签并入基本信息卡片；证件号码输入框 `append` 内保留「读卡」「清空」；删除「删卡」「断开」 | 同上 |
| 7 | 照片采集并入个人信息、去掉证件有效期限、套餐与项目右侧弹出大抽屉、点项目弹出组合项目可检索 | 证件照 / 拍照上传移入基本信息卡片；删除 `idValidUntil` 字段；套餐与项目改为 62% 宽右侧 `el-drawer`（套餐 / 报告模板 / 合同 / 名单均 `filterable` 可检索）；「选择组合项目」弹出带检索框的组合项目表格 | 同上 |

### 后端改造

`sql/v4-upgrade.sql` **幂等可重复导入**（已验证两次导入均 exit 0）：

| 对象 | 内容 |
| --- | --- |
| `sys_code_seq`（新表） | 全局编码序列表，自增 `id` + `created_at`，只用于产生 6 位数字，不存业务数据 |
| `sys_exam_dept.dept_code`（加列） | `VARCHAR(32)`，科室编码 |
| `uk_sys_exam_dept_code`（唯一索引） | 保证科室编码不重复，与编码生成器的唯一性复核形成双保险 |

接口变化：

| 接口 | 说明 |
| --- | --- |
| `GET /admin/v2/visit/next-no?examType=` | **新增**，预览下一个体检号，不落库、不占用流水；现场登记打开时调用，前端另有本地兜底 |
| `POST /admin/v2/visit/save` | 体检号由旧 `0TJ...` 改为「类型序号 + `yyyyMMdd` + 4 位流水」；类型序号来自体检类型字典 |
| `POST /admin/v2/catalog/create` | `exam-item` / `combo-item` 未传编码时自动生成 `TJ` / `ZH` + 6 位数字；`department` / `diagnosis` 仍要求人工编码 |
| `POST /admin/v2/exam-dept/save` | 新增体检科室未传 `deptCode` 时自动生成 `KS` + 6 位数字并写入唯一列 |

前端新增弹窗中的编码字段在「新增」模式下禁用并显示 `保存后自动生成（TJ / ZH / KS + 6 位数字）`，保存后回显后端返回的真实编码；`v4-upgrade.sql` 导入后 `sys_exam_dept` 列表返回 `deptCode` 列。

> **V4 折叠 UI 的副作用修复**：非必填项默认折叠后，若后端返回非必填字段的校验错误，用户看不到提示。故 `submit()` 在写入 `fieldErrors` 后自动展开错误字段所属分组，保证错误始终可见。

### 边界与约定

- **统计 / 汇总页的 `QueryForm` 保留**：`views/stats/Stats.vue`、`views/enterprise/Enterprise.vue`、`hms-enterprise-web/src/views/Summary.vue` 中的表单是统计维度参数（院区、体检时间范围、科室、部门），驱动图表 / 汇总数据而非表格行筛选，且报表必须有参数；所有**针对表格**的独立搜索框已取消。
- **历史演示数据保留旧编号**：体检列表、报告、阳性、自助机配置等 `api/mock.js` 中的 `0TJ...` 记录代表历史登记，不是 V4 规则生成的新号；V4 规则只作用于新建登记。科室录结果页示例与单据设计器预览已切换为 V4 格式 `1202612060000`。
- **`sys_code_seq` 不清零**：序列流水保留（当前 29 行），避免后续自动编码与历史已用号段冲突；编码生成器另有唯一性复核兜底。

### 验收记录

| 项目 | 结果 |
| --- | --- |
| `_verify/verify_v4_api.py` V4 接口全链路 | **15/15 通过**（体检号预览 / 保存递增 / 落库 / 19 位字符串 ID / `TJ` `ZH` `KS` 编码与 6 位数字全局唯一 / 人工编码仍必填 / 数据清理） |
| `_verify/cdp-v4-verify.mjs` 真实 Chrome CDP | **39/39 通过**，运行时异常 **0**（七项需求逐项断言、组合项目检索过滤、编码 UI 提示与实际生成、列头筛选与清空 ×、菜单层级、零异常） |
| 本次最终全量回归 | 接口：`verify_onsite_register` **18/18**、`verify_catalog_crud` **54/54**、`verify_v3_api` **29/29**；浏览器：`cdp-v2-verify` **33/33**、`cdp-catalog-verify` **20/20**、`cdp-onsite-verify` **23/23**、`cdp-v3-verify` **26/26**、`cdp-print-verify` 打印无弹窗 **全通过**，运行时异常均 0 |
| 构建 | 后端 8 模块 `BUILD SUCCESS`（61 单测全绿）；前端 5 个构建目标全 OK，本轮 `hms-admin-web` 重新构建 2 次通过 |
| 截图 | `_verify/v4-onsite-register.png`、`v4-combo-search.png`、`v4-code-hints.png`、`v4-column-filter.png`、`v4-column-filter-active.png`、`v4-menu-settlement.png`（已逐张核对布局无错位） |

> 结果明细见 `_verify/v4-verify-results.json`。回归脚本同步更新：`verify_onsite_register.py`（V4 体检号断言 + 清理条件）、`cdp-onsite-verify.mjs`（30 字段 / 分组卡片 / 读卡清空 / V4 体检号）、`cdp-catalog-verify.mjs`（列头双击筛选替代关键字检索）、`cdp-v2-verify.mjs`（读卡填充 + 结算文案）、`cdp-v3-verify.mjs` / `cdp-print-verify.mjs` / `verify_v3_api.py`（去除 `0TJ` 硬编码断言）。
>
> **交付前已清理验证残留**：`visit_register`（3 条 V4 浏览器登记）、`dept_result_record`（8 条）、`sys_combo_sort`（4 条）均已清空；`sys_exam_dept` 保持空表（默认科室由内存态补齐）、`sys_slip_template` 保留 2 条默认模板、清单表 `guide_sort_no / report_sort_no` 全 0。清理前数据备份于 `_verify/v4-cleanup-backup.sql`（**15 条 INSERT**，可回灌）。因科室结果同时缓存在后端内存态，已重启 V4 jar 彻底清空；重启后复验 4 个读接口：模板返回默认、双排序回落内存态 1/2/3、体检科室回落默认、已保存结果为空，`/visit/next-no` 仍返回 V4 规则体检号。

## 十二、个人登记：登记管理新增二级子菜单（2026-12-08）

依据 `D:/DownLoad/现场登记提示词.md`，在「登记管理」下新增独立二级子菜单**个人登记**（路由 `#/personal-register`，与「现场登记」并列，面向个人散客），按提示词完整重建交互布局：

- **顶部导航**：面包屑（首页 / 接待管理 / 个人登记）+ 工具栏（历史记录、个人档案、个人日志、体检人画像、当前院区、消息、登录人）。
- **中部表单**：按提示词个人登记字段建 34 项，分「体检与证件 / 基本信息 / 工作与联系 / 其他信息」四组；「禁用带出」字段（体检方式、证件类型、性别、年龄、婚姻、国籍、文化程度、职业、介绍人科室、用户等级、报告领取方式、是否怀孕、免费早餐、院区类型、数据来源、使用地点）只读，由读卡 / 档案 / 联动回填；出生日期自动推算年龄（岁/月）、介绍人联动科室、户籍地址「同户籍」带入家庭地址。
- **右侧证件读卡面板**：8 种渠道（身份证 / 市民卡 / 拍照 / 医保卡 / 护照 / 医保电子凭证 / 人证对比 / 社保卡）+ 读卡 / 删除 / 断开 + 配置排序 + 人像采集；读卡后证件与只读字段自动回填。
- **下方三栏项目区**：左栏可选套餐（名称/简码搜索、默认/通用分组、按性别/婚姻/体检类别约束、点击自动带入组合项目）；中栏已选项目（组合项目/费用项页签、行折扣与全局折扣回车生效、原价合计/套餐加差价/折后价汇总）；右栏可选组合项目（科室树筛选、名称/简码搜索、双击或按钮加入、互斥排除组与怀孕放射类拦截、不匹配行置灰）。
- **底部操作区**：更新档案勾选、重置页面、保存信息（体检号按 V4 规则生成）、保存后打印导检单 / 条码单。

实现文件：`hms-admin-web/src/views/register/PersonalRegister.vue`；路由 `router/index.js` 增加 `personal-register`；菜单 `layout/MainLayout.vue` 登记管理分组新增入口。提示词的 `/api/medicare/*` 接口在本系统以 `/admin/v2/*` 同等语义接口实现，均带本地兜底，后端未启动仍可演示。

验证：`_verify/cdp-personal-register-verify.mjs` 真实浏览器 **18/18 通过、运行时异常 0**，结果 `_verify/personal-register-results.json`，截图 `_verify/personal-register-main.png`、`_verify/personal-register-projects.png`。

## 十三、总检诊台：开始总检替换界面（2026-12-08）

依据 `D:/DownLoad/总检界面提示词.md`，改造「总检管理 → 总检」（`#/chief`）：点击行内「总检」后打开**总检诊台覆盖层**，替换原右侧简易编辑器；提示词的 `/api/medicare/*` 接口以本系统 `/admin/v2/general/*` 同等语义实现，均带本地兜底。

- **列表页**：新增勾选、历史数据/范围检索开关、撤销总检总审、审核不通过、总检/撤销行操作；下方「体检结果明细」按科室页签展示组合项目结果（D 异常/C 图片标识、字号切换），并展示总审不通过原因。
- **诊台顶部**：受检人信息（体检号/姓名/等级/年龄/婚姻/日期/类别/单位/电话/住址/备注/参保/怀孕）+ AI 状态提示；右侧快捷操作（导检单、指派会诊、科室体检、复检管理、预览报告、问卷查看、关闭）。
- **诊台中部**：结果页签（综述排序/结果明细/上次/上上次）、体检结论（自动更新诊断）、诊断检索（字号切换、添加诊断、互斥校验）；左栏阳性发现（按组合项目分组、启用/停用、置顶、结节上报、高低箭头、参考范围、AI 补充）；右栏已选诊断（全选/合并/置顶置底/上下移/隐藏/上报/删除/短信/星级排序/随访/同步/清空 + 星级/上报/同步行内编辑）。
- **诊台底部**：撤销原因展示、AI 入库提示、退出/撤销/重新总检/总检保存/总检提交/总检提交并审核。
- **后端**：新建 `GeneralCheckController`（`/admin/v2/general/*`：锁、列表、受检人、提示、结果、阳性、诊断库/互斥/增删排序、保存/提交/审核/撤销、快捷操作留痕）；幂等 DDL `hms-parent/sql/general-check-upgrade.sql`（5 张表 + 6 条诊断库初始化）；扩 `V2DataStore` 内存态，写操作全记审计日志。

⚠️ 修复说明：阳性发现开关原用 `v-model` 绑定后端数字 `enabled=1`，被 Element Plus `el-switch` 反向改写为 `false` 导致全部指标"停用"；改为 `:model-value` + 显式布尔规范化后修复。

验证：接口 `hms-frontend/_verify/verify_v6_general.py` **22/22 通过**；浏览器 `hms-frontend/_verify/cdp-v6-general-verify.mjs` **20/20 通过、运行时异常 0**，结果 `_verify/v6-general-results.json`、`_verify/v6-general-results.json`（接口），截图 `_verify/v6-general-workbench.png`。

## 十四、知识库清单页加载修复（2026-12-08）

**现象**：知识库维护下的「体检项目 / 组合项目 / 科室管理 / 诊断管理」打开后弹出红色提示「清单数据未加载，请确认后端 8080 已启动、四份清单已导入数据库」，清单显示「共 0 条」；而其他界面能正常打开。

**根因**（与数据、端口都无关，数据库四张表实际有 3887 / 683 / 58 / 2418 条）：后端多次重启后，浏览器 `localStorage` 里残留的旧 JWT 已过期或进入 Redis 黑名单；`JwtAuthFilter` 对任意 `Bearer` token 都会调用 `JwtTokenService.parse()`，解析抛 `BizException(NO_LOGIN)` 却**未捕获**，异常冒泡成 **HTTP 500**。本系统 `SecurityConfig` 是 `anyRequest().permitAll()`，接口本可匿名访问，却被旧 token 拖垮：所有 `/admin/v2/*` 请求失败。`CatalogTable.vue` 的 `v2Try(..., null)` 没有本地兜底，于是直接落空态；其他页面带 demo 兜底，所以「看起来能打开」。

**修复**：

- 后端 `hms-parent/hms-security/.../filter/JwtAuthFilter.java`：在 token 解析外层捕获异常，清理登录上下文后**按匿名请求继续放行**（记 warn 日志），不再抛 500。失效 token 从此不影响任何业务接口。
- 前端 `hms-admin-web/src/components/CatalogTable.vue`：`fetchRows` 改为三级保障 —— ①统一封装（带 JWT）→ ②失败时用**不带凭证的原生 `fetch` 直连**同一 `/admin/v2/catalog/{type}` 接口读数据库真实数据 → ③短暂等待后重试；主请求加 4s 超时保护与异常兜底，避免请求挂起卡在空态。错误提示改为动态失败原因并提供「重新加载」按钮；`reload()` 在列定义为空、`ProTable` 未挂载时也能独立恢复数据。

**验证**：`_verify/cdp-catalog-fix-verify.mjs` **13/13 通过、运行时异常 0**，覆盖：浏览器替换为失效 token 后四个清单页仍显示真实条数、主接口打桩失败后无凭证直连兜底生效、原 token 回归、套餐维护等其他界面正常。结果 `_verify/catalog-fix-results.json`，截图 `_verify/catalog-fix-exam-items.png`（共 3887 条、10 行真实数据、无红色错误）。

## 十五、V5 双表格与两层关系（补记，2026-12-07）

按「知识库组合项目编辑 / 套餐编辑 / 现场登记套餐与项目」三处需求，引入**双表格选择**与**模板绑定 / 订单临时选择两层关系**：套餐绑定的是组合项目模板，订单里的是本次临时选择，两者互不污染。

- **DDL 与数据层**：`hms-parent/sql/v5-upgrade.sql` 幂等新建三张关系表；`V2DataStore` 新增 `comboChildren`、`packageCombos`、`visitCombos` 关系映射。
- **后端 `V5Controller`**：`/combo/children|exam-items|children/save`、`/package/combos|combo-candidates|combos/save`、`/order/combo/all|list|add|remove|apply-package`；含项目存在/启用/院区匹配、重复拦截、订单有效性、套餐项强制移除校验及操作日志；`apply-package` 用套餐项覆盖同名手动项并重新编号。
- **前端**：新增 `DualTable.vue` / `DualTableSide.vue`（列头筛选、分页、排序、双击增删、按钮兜底、已添加标记、加载与空态）；`CatalogTable.vue` 组合项目编辑改右侧抽屉（基础信息 + 子项目双表格）、`KbMaintain.vue` 套餐编辑改抽屉双表格、`OnsiteRegister.vue` 现场登记改套餐与项目双表格且选套餐自动带入。
- **验证**：接口 `hms-frontend/_verify/verify_v5_api.py` **22/22 通过**；浏览器 `hms-frontend/_verify/cdp-v5-verify.mjs` **21/21 通过、运行时异常 0**，结果 `_verify/v5-verify-results.json`，截图 `_verify/v5-combo-edit-drawer.png`、`_verify/v5-package-edit-dualtable.png`、`_verify/v5-onsite-dualtable.png`。

## 十六、个人登记：后端功能对齐与证件读取/证件类型 CHECKBOX（2026-12-08）

**目标**：让 `PersonalRegister.vue` 的每个控件都有对应后端数据来源与落库字段；「证件读取」「证件类型」由单选改为 CHECKBOX 多选。

### 数据库（`hms-parent/sql/personal-register-upgrade.sql`，幂等，已执行到 hms）
- `visit_register` **19 → 57 列**：补齐前端全部登记字段（体检方式、预检时间/时段、英文姓名、年龄/单位、婚姻/国籍/学历/职业、工作单位与保留标记、户籍/家庭地址、介绍人及科室、用户等级、身份说明、报告领取方式、怀孕/早餐标记、院区类型、数据来源、使用地点、备注、套餐名称备注）；新增 `id_types` / `read_channels` 两个多选 JSON 列、`items_json` / `fees_json` 项目明细列，以及 `original_total` / `discount` / `payable` / `update_archive` / `photo_flag`。原 `ext_json` 保留作兼容兜底。
- 新增 3 张配置表并初始化：`sys_cert_channel`（8 种证件读取渠道，含 `sort_no` 支持排序持久化）、`sys_cert_type`（6 种证件类型）、`sys_register_meta`（88 条：16 组下拉字典、4 单位、4 介绍人、6 套餐、8 组合项目、3 费用项、3 支付方式、1 互斥排除组）。

### 后端
- `V2Controller.visitSave` / `persistVisit`：从「12 列 + ext_json」改为**全字段结构化落库**；多选值、已选项目/费用项以 JSON 写入，写操作仍记审计日志。
- 新增 `PersonalRegisterController`（`/admin/v2/personal/*`）：
  - `GET /personal/meta` — 渠道 / 证件类型 / 字典 / 单位 / 介绍人 / 套餐 / 组合项目 / 费用项 / 支付方式 / 互斥组（DB 优先，内置兜底）；
  - `GET /personal/detail` — 按体检号读回完整结构化登记；
  - `GET /personal/archive` — 按证件号 / 姓名查档案并回填（含多选值）；
  - `GET /personal/history` — 结构化历史记录；
  - `POST /personal/channel-sort` — 渠道顺序持久化到 `sys_cert_channel.sort_no`。

### 前端
- 右侧「证件读取」由 `el-tabs` 单选改为 **`el-checkbox-group` 多选**（8 项，含全选、配置排序）；「读卡」按勾选的多渠道合并回填，并把各渠道对应证件类型合并进证件类型多选。
- 表单「证件类型」由 `el-select` 改为 **`el-checkbox-group` 多选**（6 项），主证件类型取首项写 `id_type`，全部选项写 `id_types`。
- 字典、单位、介绍人、套餐、组合项目、费用项、支付方式改为 `onMounted` 拉 `/personal/meta`（失败保留本地兜底）；查档案、历史记录、渠道排序、个人档案详情均改用后端接口。

### 验证
- 接口 `_verify/verify_personal_api.py`：**33/33 通过**（meta、全字段落库与读回、多选值、档案复用、排序持久化、失效 token 回归、必填校验）。
- 浏览器 `_verify/cdp-personal-register-v2-verify.mjs`：**20/20 通过，运行时异常 0**（两处 CHECKBOX 多选、三渠道读卡联动、折扣、保存、个人档案读回、重置）。
- 截图 `_verify/personal-register-v2-main.png`；数据库直查确认 57 列全部有值、`id_types` / `read_channels` 为 JSON 数组。

## 十七、目录速览

```
hms-frontend/
├── README.md                    本文件
├── hms-admin-web/               Web 管理后台
│   └── src/{api,components,layout,router,store,styles,utils,views}
│       ├── components/ProTable.vue          V4 全站列头双击筛选（团体端同步）
│       ├── components/CatalogTable.vue     V4 编码自动生成提示 + 无独立搜索框 + 清单加载三级兜底
│       ├── components/DualTable.vue        V5 双表格选择（列头筛选/分页/排序/双击增删）
│       ├── components/SlipDesigner.vue     V3 单据拖拽设计器（示例号已切 V4 格式）
│       ├── utils/{slipTemplate,slipPrint}.js  V3 模板渲染与双单据打印
│       ├── utils/v2.js                     V4 visitNextNo 预览接口
│       ├── views/register/PersonalRegister.vue  个人登记（证件读取/证件类型 CHECKBOX 多选 + /personal/* 后端对齐）
│       ├── views/chief/ChiefWorkbench.vue   V6 总检诊台覆盖层（阳性发现+已选诊断+提交）
│       ├── views/chief/Chief.vue            V6 总检列表（开始总检打开诊台）
│       ├── views/system/SlipDesign.vue    V3 单据设计（导检单 / 条码单）
│       ├── views/kb/ExamDepartment.vue    V3 体检科室（V4 编码列与自动提示）
│       ├── views/register/DeptResult.vue  V3 科室录结果（V4 示例号）
│       └── views/register/OnsiteRegister.vue  V4 三组卡片化现场登记 + V5 套餐/项目双表格
├── hms-enterprise-web/          团体网页端（components 与后台共用同一套实现）
├── hms-miniapp/                 客户小程序（src/pages/*, pages.json, manifest.json）
├── hms-kiosk/                   自助机大屏（src/utils/printer.js 为打印适配层）
└── _verify/                     浏览器验证产物（截图、CDP 脚本、Chrome 临时 profile）
```

`_verify/` 仅为验证过程产物，与运行无关，可按需整体删除。

## 十八、体检知识库主数据管理 v1.0（2026-12-14）

按《体检知识库主数据管理前端提示词_v1.0.md》实现四模块主数据页，新增独立「主数据管理」菜单分组，
与原有 xlsx 基础数据清单（`kb/*`）并存、互不影响。

### 前端（hms-admin-web）
- `src/components/md/MdPage.vue`：四模块共用列表骨架（检索区 + 操作条 + ProTable 表格/分页/列显隐 +
  列头双击筛选 + 导出 + 批量启停 + 删除保护 + 新行高亮 3 秒 + 操作日志）。
- `src/components/md/MdEditor.vue`：居中弹窗（无明细 760px / 主从同屏 1080px），左主信息按 R1~R7 渲染控件，
  右明细可编辑表格（行拖拽 / ↑↓ 排序、数量、独立定价、默认勾选/可选、一键同步最新价），
  底部「取消 · 保存 · 保存并继续新增」；结果类型联动、可选项维护、汇总价实时重算、审计字段只读。
- `src/components/md/MdPicker.vue`：二级选择弹窗（左科室树 + 中候选表 + 右已选篮），多选、跨科室、去重拦截。
- `src/views/md/config.js` + 四个薄壳视图：列定义、检索条件、字段分组与明细配置全部配置驱动。
- `src/utils/md.js`：`/admin/v2/md/*` 接口层；金额 `¥` + 千分位 + 两位小数，编码等宽字体。
- `src/router/index.js` / `src/layout/MainLayout.vue`：新增 `/md/dept|item|combo|package` 与菜单分组。

### 后端（hms-parent）
- `sql/md-upgrade.sql`（同步复制为 `hms-admin-api/src/main/resources/md-upgrade.sql`）：
  新建 `pe_exam_dept / pe_exam_item / pe_item_option / pe_combo / pe_combo_item / pe_package / pe_package_combo`，
  幂等 DDL + 演示种子；`MasterDataController` 启动时自动执行并把四份 xlsx 清单真实数据导入
  （科室 58 / 项目 3887 / 组合 683 / 套餐 3，另按执行科室自动补齐 3995 条组合明细与 20 条套餐明细）。
- `MasterDataController.java`：`/{module}/page|detail|save|status|delete`、`/next-code`、`/check-reference`、
  `/dept-options`、`/doctor-options`、`/item-candidates`、`/combo-candidates`、`/package/preview`、
  `/combo/sync-price`。主表 + 明细 `@Transactional` 同事务；编码 `KS/TJ/ZH/TC + 6 位全局流水`；
  编码/名称唯一校验；三级引用检查与「输入名称确认」的物理删除保护；SQL 全白名单 + 占位符绑定。

### 验证
- 前端 `vite build` 通过；后端 `mvn package -DskipTests` 通过。
- 接口 `_verify/verify_md_api.py`：**34/34**（分页/检索/排序/编码/候选/详情/预览/引用检查/
  唯一校验/启停/重复明细拦截/汇总价回写/折扣联动/删除保护/事务）。
- 浏览器 `_verify/cdp-md-verify.mjs`：**23/23**，运行时异常 0；截图 `md-dept-list.png`、
  `md-dept-editor.png`、`md-combo-editor.png`、`md-combo-picker.png`、`md-package-preview.png`、
  `md-package-editor.png` 等。
- 结果文件：`_verify/md-api-verify-results.json`、`_verify/md-browser-verify-results.json`。

> 已知限制：源清单 `kb_exam_item.price` 多为 0，导入后部分真实组合的「单价合计/组合价格」显示 ¥0.00；
> 演示种子（ZH000001~ZH000004、TC000001~TC000003）带完整价格，可用于价格联动验证。
> 提示词第八章 `/api/medicare/*` 为占位路径，实现统一挂现有 `/admin/v2/md/*`。

## 十九、现场登记页面重建（前端生成提示词 v1.0，2026-12-14）

按《现场登记页面前端生成提示词.md》把 `/onsite-register` 重建为**「人员信息 + 项目信息」两大区块**，
顶部一条固定操作栏（选择单位 / 同户籍 / 读卡 / 断开 / 查询人员项目 / 重置页面 / 保存信息）。
旧版 V4/V5 卡片化页面保留在 `/onsite-register-legacy` 供历史回归。

### 前端（hms-admin-web）
- `src/views/register/OnsiteRegisterV2.vue`：页面壳与顶部操作栏，选择单位、同户籍覆盖确认、读卡/断开互斥、
  查询人员项目弹层多选、重置二次确认、保存必填校验 + 重复登记校验 + 一次事务报文。
- `src/views/register/regConfig.js`：31 个字段按 A→F 分组、9 列栅格、R1~R7 控件判定（值域个数决定普通/可检索下拉）、
  必填口径、组合项目 14 列与收费 6 列定义。
- `src/components/reg/PersonSection.vue`：人员信息区，标签上置 12px 灰字、控件 32px、整数短框 1/9、
  长文本整行且集中在区块底部；证件号失焦解析生日/性别/年龄、生日算年龄、姓名生成拼音码、
  院区/类别/性别联动、预检时段与介绍人远程检索。
- `src/components/reg/ItemSection.vue`：项目信息区，套餐 `filterable + remote + automatic-dropdown` 聚焦即展开、
  自定义 option（名称 + ¥价格 + 编码/适用性别）、套餐适用性校验与强制继续、孕妇剔除放射类、
  14 列明细（套餐行与组合行同表 `parentTempId` 层级）、整数分精度价格/折扣/折扣价联动、
  `95 → 0.95` 纠正、越界回弹、价格=0 锁折扣、已改价标记与留痕、批量设折扣/改价、
  收费明细表、吸底汇总条、套餐名称备注长文本。
- `src/components/reg/QuickAdd.vue`：形态一内联快速添加行（三列浮层、↑↓/Enter/Esc、双击添加、
  仅看本科室开关记忆、输入法 composition 防抖、粘贴多行批量、已添加灰标、焦点保留）。
- `src/components/reg/ComboPicker.vue`：形态三居中弹窗（左科室树含全部/已选 + 中项目表 + 右已选篮，多选跨科室，取消回滚）。
  形态二为明细表内联展开行，只读展示下挂小项与「待生成」条码。
- `src/utils/reg.js`：接口层；`vite build` 通过。

### 后端（hms-parent）
- `sql/onsite-register-upgrade.sql`（同步为 classpath 资源，`OnsiteRegisterController` 启动时幂等自举）：
  五层单据表 `pe_person / pe_exam_order / pe_order_item / pe_order_item_sub / pe_payment`
  + `pe_reg_price_log`（改价留痕）+ `pe_reg_dict`（103 项字典值域，R1<=5 / R2>5 由此判定）。
  关联键一律代理主键，`pe_no` 仅单头冗余展示，不作外键。
- `OnsiteRegisterController.java`：`/admin/v2/reg/{config,dict,periods,packages,package/detail,combos,combo/subs,dept-tree,parse-id-card,check-repeat,person-items,introducers,units,orders,save}`。
  套餐/组合数据取自知识库 `pe_*` 主表真实数据，全部为快照；`/save` 用 `@Transactional` 一次提交
  人员 + 单头 + 明细 + 执行小项 + 收费 + 留痕，明细唯一键去重（INSERT IGNORE）不破坏整单；
  体检号 `TJ + yyyyMMdd + 4 位流水`；重复登记需 `forceContinue` 才放行。

### 验证
- 接口 `_verify/verify_reg_api.py`：**33/33**（字典口径、套餐/组合检索、科室树、小项、身份证解析、
  查重、事务保存、五层落库、快照/留痕/汇总一致性、重复拦截、去重不破坏事务）。
- 浏览器 `_verify/cdp-reg-verify.mjs`：**32/32**，运行时异常 0；截图 `reg-package-dropdown.png`、
  `reg-package-selected.png`、`reg-quick-add.png`、`reg-sub-expand.png`、`reg-combo-picker.png`、`reg-saved.png`。
- 结果文件：`_verify/reg-api-verify-results.json`、`_verify/reg-browser-verify-results.json`。

> 口径说明：提示词第七章 `/api/medicare/*` 为占位路径，实现统一挂 `/admin/v2/reg/*`；
> 前端体检类别字典用 `01~04`、主数据套餐表用 `1~4`，后端检索与适用性校验已做去前导零兼容。

## 二十、单位登记页面 v1.0（前端生成提示词，2026-12-14）

按《单位登记页面前端生成提示词.md》实现受检单位主数据页，路由 `/unit-register`，
菜单挂「登记管理 → 单位登记」（原挂主数据管理，按需求调整至登记管理二级菜单）。24 字段严格对齐《体检系统表结构字典.xlsx》「单位档案」，
界面不出现联系人 / 联系电话 / 备注 / 启停用 / 排序号等字典外字段。

### 前端（hms-admin-web）
- `src/views/unit/UnitRegister.vue`：单页两段式（查询区 + 列表区），顶部 sticky 栏；查询 7 条件；
  列表 12 列（复选 / 编码 / 名称+字母索引 / 信用代码 / 类型 / 地区 / 行业 / 经济 / 规模 / 法人 / 隐藏 / 操作），
  表格内部滚动 + 表头 sticky；三种弹窗（新增编辑 1000px 双列 / 详情 820px 只读 / 确认 420px）。
- `src/views/unit/unitConfig.js`：24 字段按 A~D 四分组，R1~R8 控件判定；R1 编码+Name 成对只读回填，
  R2 名称+字典ID 成对，R3 可检索下拉，R4 普通下拉/开关，R5 单行输入，R6 长文本，R7 系统字段只读，R8 首字母自动生成。
- `src/components/unit/DictSelect.vue`：可检索下拉，聚焦即展开，名称 + 编码（含行政区划码）双字段匹配，
  输入法组字期间不检索。
- `src/utils/unit.js`：`/admin/v2/unit/*` 接口层；字典 sessionStorage 缓存 30 分钟；拼音首字母工具。
- `src/utils/request.js`：响应拦截器兼容非 2xx 的统一 R 体，删除保护的后端 409 文案可正确展示到前端。
- 路由 `/unit-register` + 菜单项；`vite build` 通过。

### 后端（hms-parent）
- `sql/unit-register-upgrade.sql`（同步为 classpath 资源，`UnitRegisterController` 启动时幂等自举 16/16）：
  `organization_archives`（24 业务字段 + 2 系统时间字段，名称/编码/信用代码唯一）、`sys_unit_dict`
  （5 类字典 37 项：单位类型 6 / 地区 12 / 行业 9 / 经济 6 / 规模 4）、8 家演示单位（1 家隐藏），
  并给 `pe_person` 补 `unit_id` / `unit_code` 两列。
- `UnitRegisterController.java`：`/admin/v2/unit/{page,detail,create,update,delete,hide,options,dict,dict-all}`。
  编码 `DW + 6 位`（复用 `sys_code_seq`）；名称与信用代码唯一；8 类格式校验均返回 `fieldErrors` 供前端定位；
  删除被 `pe_person` 引用时 HTTP 409 + 业务码 40900 + 「请改为隐藏」文案；批量隐藏同步 `hideFlagName`；
  `options` 默认仅 `hideFlag=0`，支持名称/编码/字母索引检索。
- `OnsiteRegisterController`：`/admin/v2/reg/units` 改读单位档案表（含 `includeHidden` 开关），
  现场登记事务保存把 `unitId` / `unitCode` 随人员落库；弹窗升级为 4 列 + 显示已隐藏 + 快捷新增回填。

### 验证
- 接口 `_verify/verify_unit_api.py`：**35/35**（24 字段、字典口径、编码、8 类格式拦截、唯一性、
  编辑、批量隐藏、options 过滤、现场登记衔接、409 删除保护、五层落库）。
- 浏览器 `_verify/cdp-unit-verify.mjs`：**24/24**，运行时异常 0；截图 `unit-list.png`、
  `unit-create-empty.png`、`unit-create-error.png`、`unit-saved.png`、`unit-detail.png`、`unit-hidden.png`、
  `unit-pick-default.png`、`unit-pick-hidden.png`。
- 结果文件：`_verify/unit-api-verify-results.json`、`_verify/unit-browser-verify-results.json`。
- 验证演示数据已清理，库中保留 8 家单位（其中 DW000007 隐藏）。

> 口径说明：提示词第六章 `/api/medicare/*` 为占位路径，实现统一挂 `/admin/v2/unit/*`；
> `organizationArchivesId` 按雪花长 ID 由 Jackson 全局序列化为字符串，避免前端精度丢失。
> 删除保护按业务层 409 实现（HTTP 409 + 业务码 40900），前端拦截器会解析响应体并展示后端文案。

## 二十一、科室录结果重构（三级联动 + 结果模板，2026-12-14）

按需求把「科室录结果」从硬编码假数据重构为真实业务链路，支持刷号→科室→组合项目→体检项目三级联动录入。

### 需求口径（已与用户确认）
- 是否科室小结：值域 是/否，**默认是**。
- 结果模板：**新建配置表** `dept_result_template`（项目专有 + 通用，10 通用 + 269 项目模板，共 279 条）。
- 数据源：以 **pe 订单主链路**为准（体检号 `TJ*` → `pe_exam_order`/`pe_person` → `pe_order_item` item_type=2 组合项目 → `pe_combo_item` → `pe_exam_item`）。

### 后端
- `sql/dept-result-upgrade.sql`（classpath 同名自举）：建 `dept_result_template`、给 `dept_result_record`
  补 `combo_name/positive_flag/dept_summary/template_code` 列，幂等。
- `V3Controller`：
  - `GET /dept-result/scan` 改为读真实订单带出人员信息 + 科室下拉（组合项目科室去重）+ 本次组合项目；
  - 新增 `GET /dept-result/combo-items`（组合项目下体检项目，含 `defaultResult` 正常结果）；
  - 新增 `GET /dept-result/templates`（按项目 + 名称/拼音检索模板，项目专有优先）；
  - `POST /dept-result/save` 增加阳性标志/科室小结/模板编码落库（旧表结构自动降级兼容）。

### 前端
- `src/views/register/DeptResult.vue`：刷号区 + 人员信息 + 组合项目表（按科室过滤）+ 体检项目结果表；
  结果列为多选下拉（默认带出正常结果，聚焦弹模板，可名称/拼音检索、回车选中、**回车收起下拉**），
  阳性标志 正常/A/B/C/D，科室小结 是/否默认「是」；`utils/v2.js` 增加两个接口。

### 验证
- 接口 `_verify/verify_dept_result.py`：**9/9**（真实人员、8 组合、5 科室、组合下项目、正常结果字段、
  模板检索/拼音、保存含阳性小结、回显新字段）。
- 浏览器 `_verify/cdp-dept-result-verify.mjs`：**10/10**（三级联动、四列表头、模板下拉与拼音检索），
  回车交互 `_verify/cdp-dept-result-enter.mjs`：**2/2**（多选保留 + 回车收起），运行时异常 0。
- 截图：`deptresult-combo-list.png`、`deptresult-item-table.png`、`deptresult-tpl-dropdown.png`。

> 说明：录入结果默认显示项目 `default_result`（源字段「正常结果 normalResult」）；库内 269 项有值，
> 其余项目默认空，需医生录入或从模板选择。示例体检号 `TJ202612140003` 对应库内真实订单（张家乐）。

## 二十二、在检管理显示真实登记人员 + 科室录结果键盘录入修复（2026-12-14）

### 问题一：在检管理找不到刚登记的人
- **根因**：前端 `Inspect.vue` 调用 `/admin/register/list`，该接口走 MyBatis 查老架构 `exam_visit` 表（当前 0 条），
  `fetchList` 见空即回落到写死的 `demo.visits` 假数据；而现场登记的真实人员落在 `pe_exam_order` / `pe_person`，两套数据未打通。
- **修复**：
  - 后端 `OnsiteRegisterController` 新增 `GET /admin/v2/reg/inspect-list`，读 `pe_exam_order JOIN pe_person` 真实数据，
    支持关键字（体检号/姓名/证件号）与 `todayOnly` 仅今天过滤，字段对齐在检表格（含性别/年龄/状态/套餐/到检时间）。
  - 前端 `utils/v2.js` 增加 `inspectList`；`Inspect.vue` 改为调用真实接口，去掉假数据兜底，
    默认勾选「仅看今天登记」并显示「今日登记 N 人」。
- **验证**：接口人工验证（今天 3 人：张家乐、张三×2；关键字检索命中正确）；
  浏览器 `_verify/cdp-inspect-today-verify.mjs` **8/8**（真实人员显示、无假数据、默认今天、今日计数、运行时异常 0）。

### 问题二：科室录结果录入结果列键盘录入不采用
- **根因**：结果列原用 `el-select multiple`，未开启 `allow-create`，键盘自由输入的文本无法成为可选值，
  仅能从下拉模板点选；回车 `blur()` 还可能打断输入值写入。
- **修复**：`DeptResult.vue` 结果列加 `allow-create` + `default-first-option`，键盘可直接录入任意文本回车采纳，
  仍保留模板检索多选；回车改为延迟 blur 确保值先写入，新增 `@change` 留痕。
- **验证**：浏览器 `_verify/cdp-dept-result-keyboard.mjs` **6/6**（键盘录入回车采纳、保存落库、运行时异常 0），
  回车回归 `_verify/cdp-dept-result-enter.mjs` 模板选择+回车收起 PASS。
- 截图：`inspect-today-list.png`、`deptresult-keyboard-saved.png`。

## 二十三、科室录结果排序与默认选中（2026-12-14）

需求：科室下拉按科室排序升序、默认选中第一个科室；该科室下组合项目按排序升序、默认选中第一个项目。

### 后端
- `V3Controller` 的 `GET /dept-result/scan`：组合项目查询由「仅订单项 sort_no」改为
  `LEFT JOIN pe_combo c ON c.combo_code=it.source_id` + `LEFT JOIN pe_exam_dept d ON d.dept_name=it.dept_name_snapshot`，
  排序 `ORDER BY IFNULL(d.sort_no,9999), IFNULL(c.sort_no,9999), it.item_id`。
  因科室下拉由 combos 去重（LinkedHashSet 保序），科室下拉随之按科室 sort_no 升序。
- 实测顺序：科室=一般检查(5)→五官科(8)→内科(10)→检验科(30)→影像科(40)；
  组合项目按科室分组后组内按 combo.sort_no 升序（检验科：0→8→10→55）。

### 前端
- `DeptResult.vue`：`scan()` 默认选中第一个科室后调用 `autoSelectFirstCombo()` 联动选中该科室第一个组合项目；
  `onDeptChange()` 切换科室同样默认选中第一个项目，并加载其下体检项目表。

### 验证
- 浏览器 `_verify/cdp-dept-result-sort-verify.mjs` **9/9**（下拉升序、默认科室、组合升序、默认项目、联动项目表、切换科室默认、运行时异常 0）。
- 回归：键盘录入 `_verify/cdp-dept-result-keyboard.mjs` 6/6、回车收起 `_verify/cdp-dept-result-enter.mjs` PASS。
- 截图：`deptresult-sort-default.png`。

## 二十四、在检管理检项结果真实化 + 跳转科室录结果（2026-12-14）

### 需求
- 在检管理选中人员后，「检项结果」面板显示该客户真实全部体检项目：未录入结果的原始文本显示为空，
  已录入结果的体检项目名称显示为蓝色。
- 「结果录入 / 选择并录入 / 去科室录结果」直接跳转科室录结果界面，并传入体检号自动刷号。
- 加固在检列表：请求失败重试一次，避免后端重启间隙出现「今日登记 0 人 / 暂无数据」。

### 后端
- `V3Controller` 新增 `GET /dept-result/visit-items`：按体检号取最新订单 → 组合项 → `pe_exam_item`，
  LEFT JOIN `dept_result_record`（取最新一条）带出已录入结果，未录入 rawText 为空、`entered=false`，
  按项目编码去重，含科室/单位/参考区间/判定/阳性等级。

### 前端
- `utils/v2.js` 增加 `deptResultVisitItems`。
- `Inspect.vue`：去掉写死的 `demo.results` 与批量录入假弹窗；检项结果面板改为加载真实项目，
  未录入原始文本为空、已录入项目名蓝色（`.entered`），显示「已录入 N/M」；
  `选择/结果录入/去科室录结果` 统一 `router.push('/dept-result?visitNo=xxx')`；fetch 失败重试一次。
- `DeptResult.vue`：`onMounted` 读取 `route.query.visitNo`，有值则自动填入并调用 `scan()` 刷号。

### 验证
- 接口：`visit-items` 实测 21 个项目、2 个已录入，未录入 rawText 为空。
- 浏览器 `_verify/cdp-inspect-entry-verify.mjs` **8/8**（真实项目、空值、蓝色高亮、跳转带号、自动刷号、运行时异常 0）。
- 回归：在检列表 8/8、科室排序 9/9、键盘录入 6/6 全通过。
- 截图：`inspect-result-real-items.png`、`inspect-jump-dept-result.png`。

> 说明：用户截图「今日登记 0 人」出现在后端重启间隙（请求失败回落空）；本次已在前端加重试，
> 且后端当前实时返回今天 3 条真实登记（张家乐、张三×2），刷新即可正常显示。

## 二十五、科室录结果体检号检索区精简（2026-12-14）

需求：体检号框内显示占位文字「刷体检号」，聚焦后消失；输入框收窄（仅比体检号长度大 3 个字符左右）；
去掉「刷体检号」与「示例体检号」两个按钮；输入框回车即显示信息；人员信息紧凑地显示在体检号框后面。

### 前端（DeptResult.vue）
- 输入框改为窄框 `.visit-input`（width:200px，约 17 字符容量），placeholder 用 `:placeholder="scanFocused ? '' : '刷体检号'"`
  配合 `@focus/@blur`，聚焦即消失、失焦复现；`@keyup.enter="scan"` 回车刷号。
- 删除「刷体检号」「示例体检号」两个按钮及 `demoScan()`；移除 `Aim` 图标引用；去掉独立「人员信息」
  `el-descriptions` 卡片，改为在 `.scan-row` 内用姓名（加粗）+ 多个 `.pi-tag`（性别/年龄/体检号/档案号/证件/电话/套餐/团体/院区/日期/类型）紧跟输入框展示。
- `onMounted` 不再自动聚焦输入框，保证页面打开时「刷体检号」占位符可见。

### 验证
- 新增 `_verify/cdp-dept-result-scanbar-verify.mjs` **12/12**（占位符、未自动聚焦、宽度200px、无两按钮、聚焦消失、回车刷号、人员信息在后、联动、异常0）。
- 旧脚本改用 URL query 自动刷号（按钮已移除）：`cdp-dept-result-enter.mjs`、`cdp-dept-result-keyboard.mjs`、
  `cdp-dept-result-sort-verify.mjs`、`cdp-dept-result-verify.mjs`、`cdp-v3-verify.mjs`；其中人员信息断言改为读 `.pi-name/.pi-tag`。
- 回归全绿：回车收起 PASS、键盘录入 6/6、排序默认选中 9/9、完整三级联动 10/10。
- 截图：`deptresult-scanbar-compact.png`。

> 本次为纯前端改动（Vite 热更新），后端无需重新打包。

## 二十六、快速添加下拉失焦自动收起（2026-12-14）

需求：现场登记「快速添加」检索框失去焦点时，下拉面板自动收起。

### 前端（components/reg/QuickAdd.vue）
- 输入框加 `@blur="onBlur"`：延迟 120ms 收起面板（给面板内点击留时间）；`@focus` 时清除待收起定时器。
- 根元素加 `ref="rootRef"` + `@mousedown="onRootMousedown"`：标记鼠标是否按在组件内（点击面板项/开关时输入框会先失焦，避免误收起）。
- `document` 级 `mousedown` 监听 `onDocMousedown`：点击组件外部立即收起；卸载时移除监听并清理定时器。
- 保留原有连续添加设计（添加后 `focusInput()` 重新聚焦并展开）。

### 验证
- 新增 `_verify/cdp-quickadd-blur-verify.mjs` **8/8**（聚焦展开、失焦收起、再聚焦展开、点外部收起、点面板内开关不误收起、Enter 添加仍生效且面板保持、异常 0）。
- 回归：快速添加拉全/拼音/三列 `_verify/cdp-quickadd-full-verify.mjs` 8/8 全通过。
- 截图：`quickadd-blur-collapse.png`。

> 本次为纯前端改动（Vite 热更新），后端无需重新打包。

## 二十七、快速添加下拉排序 + 浏览弹窗关闭浮层（2026-12-14）

需求：① 下拉里的组合项目按科室排序升序、再按组合项目排序升序；② 点「浏览全部项目(F2)」按钮打开弹窗后，
快速添加下拉浮层收起、关闭弹窗后也不再自动出现。

### 后端（OnsiteRegisterController.combos）
- SQL 加 `LEFT JOIN (SELECT dept_code, MIN(sort_no) dept_sort_no FROM pe_exam_dept GROUP BY dept_code) d
  ON d.dept_code=c.exec_dept_id`，排序改为
  `ORDER BY IFNULL(d.dept_sort_no,9999), c.exec_dept_id, IFNULL(c.sort_no,9999), c.id`：
  先按科室排序号升序（同号按科室编码，保证同科室组合连续不回跳），再按组合排序号升序。

### 前端
- `QuickAdd.vue`：移除 `doSearch` 里按相关性 `rank` 重排（保持后端排序）；新增 `openPicker()` 收起浮层再弹窗，
  F2 键与按钮统一走它；暴露 `closePanel()`（收起 + 失焦）。
- `ItemSection.vue`：弹窗 `@closed` 调 `quickRef.closePanel()`；`onPickerConfirm` 不再自动 `focusInput()` 展开浮层。

### 验证
- 新增 `_verify/cdp-quickadd-sort-picker-verify.mjs` **8/8**（科室排序号升序、同科室连续分组、弹窗打开、
  弹窗打开后浮层收起、关闭后不自动出现、异常 0）。
- 回归：失焦收起 `cdp-quickadd-blur-verify.mjs` 8/8、拉全/拼音 `cdp-quickadd-full-verify.mjs` 8/8。
- 实测科室顺序：一般检查（入职）2 → 内科（入职）4 → 一般检查 5 → 外科（入职）6 → 五官科 7 → 五官科（入职）8 → …
- 截图：`quickadd-picker-open-panel-closed.png`。

> 后端已重新打包重启（combos 排序变更）；前端 Vite 热更新。
