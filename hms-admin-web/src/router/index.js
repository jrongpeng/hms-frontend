/** 路由：菜单按权限动态过滤，无权限路由不注册（不是置灰）。V2.0 新增九项优化页面。 */
import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/store/user'
import { demoVisibleCached } from '@/utils/demo'

const routes = [
  { path: '/login', name: 'Login', component: () => import('@/views/Login.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('@/layout/MainLayout.vue'),
    redirect: '/dashboard',
    // 菜单页面统一驻留：切到其他界面后再点击可回到原页面及其状态
    meta: { keepAlive: true },
    children: [
      // 首页·控制台：院区管理视角（全链路 KPI / 流程 / 趋势 / 科室负载 / 异常风险）
      { path: 'dashboard', name: 'Dashboard', component: () => import('@/views/Dashboard.vue'), meta: { title: '控制台', perms: ['exam:register:list'] } },
      // 我的工作台：操作员视角（常用功能 + 提醒 + 待完成/已完成任务 + 效率与最近访问）
      { path: 'workbench', name: 'Workbench', component: () => import('@/views/Workbench.vue'), meta: { title: '我的工作台', perms: ['exam:register:list'] } },
      // 登记与在检（「到检登记」与「现场登记」已合并为唯一的「现场登记」）
      { path: 'register', name: 'Register', component: () => import('@/views/register/RegisterList.vue'), meta: { title: '体检登记', perms: ['exam:register:list'] } },
      // 旧入口永久重定向，兼容历史书签与外部链接；不再注册独立的到检登记页面
      { path: 'checkin', redirect: '/onsite-register' },
      // 现场登记 v1.0：按《现场登记页面前端生成提示词》重建为「人员信息 + 项目信息」两大区块
      { path: 'onsite-register', name: 'OnsiteRegister', component: () => import('@/views/register/OnsiteRegisterV2.vue'), meta: { title: '现场登记', perms: ['exam:register:list'] } },
      // 现场登记2：重设计版（身份与联系 / 体检设置 / 套餐与项目 三段式 + 右侧影像与完成度）
      { path: 'onsite-register-2', name: 'OnsiteRegisterV3', component: () => import('@/views/register/OnsiteRegisterV3.vue'), meta: { title: '现场登记2', perms: ['exam:register:list'] } },
      // 现场登记3：抽屉版（登记列表 + 右侧抽屉三步登记，语音助手为抽屉内浮层）
      { path: 'onsite-register-3', name: 'OnsiteRegisterDrawer', component: () => import('@/views/register/OnsiteRegisterDrawer.vue'), meta: { title: '现场登记3', perms: ['exam:register:list'] } },
      // 旧版卡片化现场登记（V4/V5 双表格）保留为兼容入口，供历史回归验证
      { path: 'onsite-register-legacy', name: 'OnsiteRegisterLegacy', component: () => import('@/views/register/OnsiteRegister.vue'), meta: { title: '现场登记(旧版)', perms: ['exam:register:list'] } },
      // 个人登记（接待管理 → 个人登记）：按《现场登记提示词》重建的个人散客登记页
      { path: 'personal-register', name: 'PersonalRegister', component: () => import('@/views/register/PersonalRegister.vue'), meta: { title: '个人登记', perms: ['exam:register:list'] } },
      { path: 'inspect', name: 'Inspect', component: () => import('@/views/register/Inspect.vue'), meta: { title: '在检管理', perms: ['exam:register:list'] } },
      // 在检管理1：由「现场登记列表」原型移植（列头筛选 + 行展开组合项目/HIS结算 + 快捷操作 rail）
      { path: 'inspect-1', name: 'InspectList', component: () => import('@/views/register/InspectList.vue'), meta: { title: '在检管理1', perms: ['exam:register:list'] } },
      // 在检管理2：保留 1 的原型复刻版，另做一版重设计（KPI 概览 + 工具条 + 图标操作坞 + 卡片化抽屉）
      { path: 'inspect-2', name: 'InspectListV2', component: () => import('@/views/register/InspectListV2.vue'), meta: { title: '在检管理2', perms: ['exam:register:list'] } },
      // V3 新增：科室结果录入（刷体检号 + 科室下拉过滤）
      { path: 'dept-result', name: 'DeptResult', component: () => import('@/views/register/DeptResult.vue'), meta: { title: '科室录结果', perms: ['exam:register:list'] } },
      // 科室体检医生工作站（按《科室体检界面提示词》实现，接入 dept-result 真实接口）
      { path: 'dept-exam', name: 'DeptExam', component: () => import('@/views/register/DeptExam.vue'), meta: { title: '科室体检', perms: ['exam:register:list'] } },
      // 科室体检1：按定稿原型 1:1 还原（单页工作台 + 结果模板联想 + 右侧票据抽屉 + 快捷操作可拖动）
      { path: 'dept-exam-1', name: 'DeptExam1', component: () => import('@/views/register/DeptExam1.vue'), meta: { title: '科室体检1', perms: ['exam:register:list'] } },
      // 科室体检1 二十版排版原型对比（第一批 v1–v5 / 第二批 v6–v15 / 第三批 v16–v20）
      { path: 'dept-exam-versions', name: 'DeptExamVersions', component: () => import('@/views/register/DeptExamVersions.vue'), meta: { title: '科室体检1原型', perms: ['exam:register:list'], demo: true } },
      // 科室体检1（表格式）：选定版二排版单独成页，功能与科室体检1一致
      { path: 'dept-exam-tabular', name: 'DeptExamTabular', component: () => import('@/views/register/DeptExamTabular.vue'), meta: { title: '科室体检1（表格式）', perms: ['exam:register:list'], demo: true } },
      // 电测听：纯音听阈（气导/骨导）详情原型（iframe 内嵌 /prototypes/audiometry.html）
      { path: 'audiometry', name: 'Audiometry', component: () => import('@/views/register/Audiometry.vue'), meta: { title: '电测听', perms: ['exam:register:list'] } },
      // V2.0 新增：登记结算与折扣审批
      { path: 'settlement', name: 'Settlement', component: () => import('@/views/register/Settlement.vue'), meta: { title: '登记结算', perms: ['exam:register:list'] } },
      // V2.0 收费与财务：收费台（收费/退费）、发票管理（开票/红冲/台账）、班结对账
      { path: 'cashier', name: 'Cashier', component: () => import('@/views/cashier/Cashier.vue'), meta: { title: '收费台', perms: ['exam:register:list'] } },
      { path: 'invoice', name: 'Invoice', component: () => import('@/views/cashier/Invoice.vue'), meta: { title: '发票管理', perms: ['exam:register:list'] } },
      { path: 'shift', name: 'CashierShift', component: () => import('@/views/cashier/Shift.vue'), meta: { title: '班结对账', perms: ['exam:register:list'] } },
      // V2.0 N5 医保结算：医保目录映射 + 医保结算单（医保区段）+ 拒付台账
      { path: 'settle/medicare', name: 'MedicareSettle', component: () => import('@/views/settle/Medicare.vue'), meta: { title: '医保结算', perms: ['exam:register:list'] } },
      // V2.0 预约与排期：号源排期看板 + 预约单（预约/改约/取消/爽约/到检核销）+ 可约日历
      { path: 'appointment', name: 'Appointment', component: () => import('@/views/appointment/Appointment.vue'), meta: { title: '预约与排期', perms: ['exam:register:list'] } },
      // V2.0 排队叫号：分诊取号 / 科室队列 / 检查室呼号 / 大屏 / 候检统计
      { path: 'queue', name: 'Queue', component: () => import('@/views/queue/Queue.vue'), meta: { title: '排队叫号', perms: ['exam:register:list'] } },
      // V2.0 TAT 时效与质控：五段耗时 / 科室工作量 / 超时预警 / 报告抽检 / 阈值配置
      { path: 'tat', name: 'Tat', component: () => import('@/views/tat/Tat.vue'), meta: { title: 'TAT 时效', perms: ['exam:register:list'] } },
      // V2.0 室内质控（IQC）：质控品维护 / 质控点录入 / Westgard 判读 / L-J 控制图 / 失控处理
      { path: 'qc', name: 'Qc', component: () => import('@/views/qc/Qc.vue'), meta: { title: '室内质控', perms: ['exam:register:list'] } },
      // V2.0 消息中心：通道配置 / 模板（变量校验）/ 发送与出站记录 / 失败重试 / 黑名单与频次
      { path: 'report-delivery', name: 'ReportDelivery', component: () => import('@/views/report-delivery/ReportDelivery.vue'), meta: { title: '报告交付', perms: ['report:export'] } },
      { path: 'message', name: 'MessageCenter', component: () => import('@/views/message/Message.vue'), meta: { title: '消息中心', perms: ['sys:config:message'] } },
      // 总检链路
      { path: 'pre-chief', name: 'PreChief', component: () => import('@/views/chief/PreChief.vue'), meta: { title: '预总检', perms: ['exam:chief:pre'] } },
      { path: 'chief', name: 'Chief', component: () => import('@/views/chief/Chief.vue'), meta: { title: '总检', perms: ['exam:chief'] } },
      { path: 'audit', name: 'Audit', component: () => import('@/views/chief/Audit.vue'), meta: { title: '总审', perms: ['exam:chief:audit'] } },
      // 总检三角色工作台（按《总检三角色工作台》原型重建，接 /admin/v7/chief）
      { path: 'pre-chief-1', name: 'PreChief1', component: () => import('@/views/chief/PreChief1.vue'), meta: { title: '预备总检1', perms: ['exam:chief:pre'] } },
      { path: 'chief-1', name: 'ChiefDesk1', component: () => import('@/views/chief/ChiefDesk1.vue'), meta: { title: '总检工作台1', perms: ['exam:chief'] } },
      { path: 'audit-1', name: 'AuditDesk1', component: () => import('@/views/chief/AuditDesk1.vue'), meta: { title: '审核工作台1', perms: ['exam:chief:audit', 'exam:chief'] } },
      // 报告
      { path: 'report', name: 'Report', component: () => import('@/views/report/ReportList.vue'), meta: { title: '报告管理', perms: ['report:export'] } },
      { path: 'report/preview/:id', name: 'ReportPreview', component: () => import('@/views/report/ReportPreview.vue'), meta: { title: '报告预览', perms: ['report:export'] } },
      // 发放报告1：v11 检索折叠原型（iframe 内嵌 /prototypes/report1.html，接 /admin/v2/report1）
      { path: 'report-dispatch-1', name: 'ReportDispatch1', component: () => import('@/views/report/ReportDispatch1.vue'), meta: { title: '发放报告1', perms: ['report:export'] } },
      // 健康团体报告1：单位团体报告「方案十二·向导书版」（iframe 内嵌 /prototypes/group-report-1.html）
      { path: 'group-report-1', name: 'GroupReport1', component: () => import('@/views/report/GroupReport1.vue'), meta: { title: '健康团体报告1', perms: ['report:export'] } },
      // 阳性告警与随访
      { path: 'positive', name: 'Positive', component: () => import('@/views/positive/PositiveAlert.vue'), meta: { title: '阳性告警', perms: ['exam:result'] } },
      { path: 'critical', name: 'CriticalValue', component: () => import('@/views/positive/CriticalValue.vue'), meta: { title: '危急值处置', perms: ['exam:result'] } },
      { path: 'followup', name: 'Followup', component: () => import('@/views/followup/FollowupTask.vue'), meta: { title: '随访工单', perms: ['fu:task:assign'] } },
      // N6 满意度与投诉：评价记录 / 投诉工单闭环 / 分科室评分
      { path: 'feedback', name: 'Feedback', component: () => import('@/views/feedback/Feedback.vue'), meta: { title: '满意度与投诉', perms: ['exam:result'] } },
      // N4 报告电子签名与验真：三模式（国密/RSA/第三方）、签名台账、重新取值验真
      { path: 'report-sign', name: 'ReportSign', component: () => import('@/views/report/ReportSign.vue'), meta: { title: '报告电子签名', perms: ['report:export'] } },
      // N8 C 端闭环：报告解读工单（待答复 / 已答复 / 已关闭），答复即刻回显到 C 端
      { path: 'report-interpret', name: 'ReportInterpret', component: () => import('@/views/report/ReportInterpret.vue'), meta: { title: '报告解读', perms: ['exam:result'] } },
      // 健康管理与慢病随访（P2-1）：风险分层 / 干预计划 / 随访记录
      { path: 'chronic', name: 'ChronicCare', component: () => import('@/views/chronic/ChronicCare.vue'), meta: { title: '健康管理·慢病随访', perms: ['fu:task:assign', 'exam:result'] } },
      // 知识库结论
      { path: 'kb', name: 'KnowledgeBase', component: () => import('@/views/kb/KnowledgeBase.vue'), meta: { title: '我的结论', perms: ['kb:conclusion'] } },
      { path: 'kb/audit', name: 'KbAudit', component: () => import('@/views/kb/KbAudit.vue'), meta: { title: '结论审核', perms: ['kb:conclusion:audit'] } },
      // V2.0 新增：知识库维护二级三页
      { path: 'kb/exam-items', name: 'KbExamItems', component: () => import('@/views/kb/ExamItems.vue'), meta: { title: '体检项目', perms: ['kb:conclusion'] } },
      { path: 'kb/combo-items', name: 'KbComboItems', component: () => import('@/views/kb/ComboItems.vue'), meta: { title: '组合项目', perms: ['kb:conclusion'] } },
      { path: 'kb/packages', name: 'KbPackages', component: () => import('@/views/kb/PackageMaintain.vue'), meta: { title: '套餐维护', perms: ['kb:conclusion'] } },
      // V3 新增：体检科室（图一「编辑科室」弹窗）
      { path: 'kb/exam-department', name: 'ExamDepartment', component: () => import('@/views/kb/ExamDepartment.vue'), meta: { title: '体检科室', perms: ['kb:conclusion'] } },
      // v1.0 主数据管理：科室 / 项目 / 组合 / 套餐（共用一套列表骨架与主从编辑弹窗）
      { path: 'md/dept', name: 'MdDept', component: () => import('@/views/md/DeptMaster.vue'), meta: { title: '主数据·体检科室', perms: ['kb:conclusion'] } },
      { path: 'md/item', name: 'MdItem', component: () => import('@/views/md/ItemMaster.vue'), meta: { title: '主数据·体检项目', perms: ['kb:conclusion'] } },
      { path: 'md/combo', name: 'MdCombo', component: () => import('@/views/md/ComboMaster.vue'), meta: { title: '主数据·组合项目', perms: ['kb:conclusion'] } },
      { path: 'md/package', name: 'MdPackage', component: () => import('@/views/md/PackageMaster.vue'), meta: { title: '主数据·体检套餐', perms: ['kb:conclusion'] } },
      // N7 套餐版本与改价审批：版本快照 / 改价单据 / 按日期还原价格
      { path: 'md/pkg-version', name: 'MdPkgVersion', component: () => import('@/views/md/PkgVersion.vue'), meta: { title: '套餐版本与改价', perms: ['kb:conclusion'] } },
      // 主数据管理：操作人员（工号/姓名/角色/权限/体检科室/可检科室/签名/折扣权限）
      { path: 'md/operator', name: 'MdOperator', component: () => import('@/views/md/OperatorMaster.vue'), meta: { title: '主数据·操作人员', perms: ['kb:conclusion'] } },
      // 主数据·检查单（检查单主子表：名称/编号/试管颜色/试管价格 + 组合项目明细）
      { path: 'md/check-sheet', name: 'MdCheckSheet', component: () => import('@/views/md/CheckSheet.vue'), meta: { title: '主数据·检查单', perms: ['kb:conclusion'] } },
      // 主数据·套打模板：8 类打印单据模板统一维护（增删改、默认模板、进设计器）
      { path: 'md/slip-template', name: 'MdSlipTemplate', component: () => import('@/views/md/SlipTemplate.vue'), meta: { title: '主数据·套打模板', perms: ['kb:conclusion'] } },
      { path: 'md/occ-factor', name: 'MdOccFactor', component: () => import('@/views/md/OccFactor.vue'), meta: { title: '职业病危害因素配置', perms: ['kb:conclusion'] } },
    { path: 'md/occ-advice', name: 'MdOccAdvice', component: () => import('@/views/md/OccAdvice.vue'), meta: { title: '主数据·职业病处理意见', perms: ['kb:conclusion'] } },
    { path: 'md/device', name: 'MdDevice', component: () => import('@/views/md/DeviceMaster.vue'), meta: { title: '主数据·设备台账', perms: ['kb:conclusion'] } },
    { path: 'md/device-ops', name: 'MdDeviceOps', component: () => import('@/views/md/DeviceOps.vue'), meta: { title: '设备维保工单', perms: ['kb:conclusion'] } },
    { path: 'md/reagent-doc', name: 'MdReagentDoc', component: () => import('@/views/md/ReagentDoc.vue'), meta: { title: '试剂出入库', perms: ['kb:conclusion'] } },
    { path: 'md/reagent', name: 'MdReagent', component: () => import('@/views/md/ReagentMaster.vue'), meta: { title: '主数据·试剂台账', perms: ['kb:conclusion'] } },
    { path: 'md/asset-alert', name: 'MdAssetAlert', component: () => import('@/views/md/AssetAlert.vue'), meta: { title: '主数据·临期提醒台账', perms: ['kb:conclusion'] } },
      // 单位登记（受检单位主数据 v1.0）：24 字段两段式页面，供现场登记「选择单位」调用；归属登记管理二级菜单
          // 单位登记1：按「单位登记 v5」原型复刻（九列主表 + 展开子表 + 右侧操作坞 + 四口径结算 + 套餐增删改查）
      { path: 'unit-register-1', name: 'UnitRegister1', component: () => import('@/views/unit/UnitRegister1.vue'), meta: { title: '单位登记1', perms: ['exam:register:list', 'kb:conclusion'] } },
      { path: 'unit-register/roster', name: 'UnitRosterImport', component: () => import('@/views/unit/UnitRosterImport.vue'), meta: { title: '单位人员导入', perms: ['exam:register:list', 'kb:conclusion'] } },
      { path: 'unit-register/package', name: 'UnitPackageSetup', component: () => import('@/views/unit/UnitPackageSetup.vue'), meta: { title: '单位套餐', perms: ['exam:register:list', 'kb:conclusion'] } },
      // 单位四界面（登记/结算/人员导入/套餐）重设计网页原型：10 版可点原型，顶部标签切换
      { path: 'unit-center-versions', name: 'UnitCenterVersions', component: () => import('@/views/unit/UnitCenterVersions.vue'), meta: { title: '单位界面原型（10版）', perms: ['exam:register:list', 'kb:conclusion'], demo: true } },
      // 单位档案与合同重设计原型（v2 排版）：编辑单位（报告抬头预览/证照识别/字段校验）与单位合同（锚点分区）
      { path: 'unit-edit-proto', name: 'UnitEditProto', component: () => import('@/views/unit/UnitEditProto.vue'), meta: { title: '编辑单位原型', perms: ['exam:register:list', 'kb:conclusion'], demo: true } },
      { path: 'unit-contract-proto', name: 'UnitContractProto', component: () => import('@/views/unit/UnitContractProto.vue'), meta: { title: '单位合同原型', perms: ['exam:register:list', 'kb:conclusion'], demo: true } },
      // 基础数据清单（四份 xlsx 导入数据库）
      { path: 'kb/department', name: 'Department', component: () => import('@/views/kb/Department.vue'), meta: { title: '科室管理', perms: ['kb:conclusion'] } },
      { path: 'kb/diagnosis', name: 'Diagnosis', component: () => import('@/views/kb/Diagnosis.vue'), meta: { title: '诊断管理', perms: ['kb:conclusion'] } },
      // 团体客户与统计、系统设置
      { path: 'enterprise', name: 'Enterprise', component: () => import('@/views/enterprise/Enterprise.vue'), meta: { title: '团体客户', perms: ['ent:employee:export'] } },
      { path: 'enterprise-ops', name: 'EnterpriseOps', component: () => import('@/views/enterprise/OpsCenter.vue'), meta: { title: '健康运营', perms: ['ent:employee:export'] } },
      // P2-3 自助服务 C 端（免登录 /open/self）：管理台侧管入口二维码、使用统计与访问留痕
      { path: 'self-service', name: 'SelfService', component: () => import('@/views/self/ServiceEntry.vue'), meta: { title: '自助服务', perms: ['exam:register:list'] } },
      // P2-4 职业健康直报：疑似职业病 / 职业禁忌证台账 + 上报包（ZIP）
      { path: 'occ/report', name: 'OccReport', component: () => import('@/views/occ/OccReport.vue'), meta: { title: '职业健康直报', perms: ['exam:register:list'] } },
      { path: 'ai', name: 'AiCenter', component: () => import('@/views/ai/AiCenter.vue'), meta: { title: 'AI 能力中心', perms: ['exam:register:list'] } },
      { path: 'biz/analysis', name: 'BizAnalysis', component: () => import('@/views/biz/Analysis.vue'), meta: { title: '经营分析', perms: ['exam:register:list'] } },
      // N9 成本模型：项目单位成本 + 套餐实算毛利 + 续签意向
      { path: 'biz/cost-model', name: 'BizCostModel', component: () => import('@/views/biz/CostModel.vue'), meta: { title: '成本模型', perms: ['exam:register:list'] } },
      { path: 'cops', name: 'CendOps', component: () => import('@/views/cops/CendOps.vue'), meta: { title: 'C 端运营', perms: ['exam:register:list'] } },
      { path: 'group-contract', name: 'GroupContract', component: () => import('@/views/enterprise/GroupContract.vue'), meta: { title: '团体合同', perms: ['ent:employee:export'] } },
    { path: 'unit-contract-1', name: 'UnitContract1', component: () => import('@/views/enterprise/UnitContract1.vue'), meta: { title: '单位合同1', perms: ['ent:employee:export'] } },
      { path: 'stats', name: 'Stats', component: () => import('@/views/stats/Stats.vue'), meta: { title: '统计报表', perms: ['report:export'] } },
      { path: 'system', name: 'System', component: () => import('@/views/system/System.vue'), meta: { title: '系统参数', perms: ['sys:config'] } },
      { path: 'system/exam-type', name: 'ExamType', component: () => import('@/views/system/ExamType.vue'), meta: { title: '体检类型', perms: ['sys:config'] } },
      { path: 'system/oper-log', name: 'OperLog', component: () => import('@/views/system/OperLog.vue'), meta: { title: '操作日志', perms: ['sys:config'] } },
      { path: 'system/job-center', name: 'JobCenter', component: () => import('@/views/system/JobCenter.vue'), meta: { title: '定时任务', perms: ['sys:config'] } },
      // N10 数据归档与备份：mysqldump 备份 / 年度归档导出 / 超期清理
      { path: 'system/backup', name: 'Backup', component: () => import('@/views/system/Backup.vue'), meta: { title: '数据归档与备份', perms: ['sys:config'] } },
      // P1-5 用户 / 角色 / 数据权限：三个入口同一页面，页签内切换
      { path: 'system/user-center', name: 'UserCenter', component: () => import('@/views/system/UserCenter.vue'), meta: { title: '用户与权限', perms: ['sys:config'] } },
      { path: 'system/user', name: 'SysUser', component: () => import('@/views/system/UserCenter.vue'), meta: { title: '用户管理', perms: ['sys:config'] } },
      { path: 'system/role', name: 'SysRole', component: () => import('@/views/system/UserCenter.vue'), meta: { title: '角色管理', perms: ['sys:config'] } },
      { path: 'system/data-scope', name: 'SysDataScope', component: () => import('@/views/system/UserCenter.vue'), meta: { title: '数据权限', perms: ['sys:config'] } },
      // V3 新增：导检单 / 条码单拖拽设计
      { path: 'system/slip-design', name: 'SlipDesign', component: () => import('@/views/system/SlipDesign.vue'), meta: { title: '单据设计', perms: ['sys:config'] } },
      // JimuReport 积木报表工作台：后端 Spring Boot3 Starter 提供 /jmreport/list
      { path: 'system/jimu-report', name: 'JimuReport', component: () => import('@/views/system/JimuReport.vue'), meta: { title: '积木报表', perms: ['sys:config'] } },
      { path: 'system/jimu-guide-slip', name: 'JimuGuideSlip', component: () => import('@/views/system/JimuReport.vue'), props: { reportCode: 'hms-guide-slip-000000000000001' }, meta: { title: '导检单报表', perms: ['exam:register:list'] } },
      { path: 'system/jimu-drag', name: 'JimuDrag', component: () => import('@/views/system/JimuReport.vue'), props: { mode: 'drag' }, meta: { title: '积木大屏', perms: ['sys:config'] } },
      { path: 'system/message', name: 'Message', component: () => import('@/views/system/Message.vue'), meta: { title: '消息管理', perms: ['sys:config:message'] } },
      { path: 'system/kiosk', name: 'KioskConfig', component: () => import('@/views/system/KioskConfig.vue'), meta: { title: '自助机配置', perms: ['sys:config'], demo: true } },
      // P1-6 LIS / PACS 接口对接：项目映射、报文日志、失败补偿、接入密钥
      { path: 'integration/lis', name: 'LisIntegration', component: () => import('@/views/integration/LisIntegration.vue'), meta: { title: '接口对接', perms: ['sys:config'] } },
      { path: 'integration/sign-access', name: 'SignAccess', component: () => import('@/views/integration/SignAccess.vue'), meta: { title: '签名与C端接入', perms: ['sys:config'] } },
      // 体检扩展业务：打印 / 样本 / 单位名单套餐结算（/api/medicare）
      { path: 'medicare/print', name: 'MedicarePrint', component: () => import('@/views/medicare/PrintWorkbench.vue'), meta: { title: '打印工作台', perms: ['exam:register:list'] } },
      { path: 'medicare/sample-collect', name: 'MedicareSampleCollect', component: () => import('@/views/medicare/SampleCollect.vue'), meta: { title: '样本采集', perms: ['exam:register:list'] } },
      { path: 'medicare/sample-confirm', name: 'MedicareSampleConfirm', component: () => import('@/views/medicare/SampleConfirm.vue'), meta: { title: '样本确认', perms: ['exam:register:list'] } },
      { path: 'medicare/roster-import', name: 'MedicareRosterImport', component: () => import('@/views/medicare/OrgRosterImport.vue'), meta: { title: '单位名单导入', perms: ['exam:register:list'] } },
      { path: 'medicare/org-combo', name: 'MedicareOrgCombo', component: () => import('@/views/medicare/OrgComboSetup.vue'), meta: { title: '单位套餐建立', perms: ['exam:register:list'] } },
      { path: 'medicare/org-combo-assign', name: 'MedicareOrgComboAssign', component: () => import('@/views/medicare/OrgComboAssign.vue'), meta: { title: '单位套餐分配', perms: ['exam:register:list'] } },
      { path: 'medicare/org-settlement', name: 'MedicareOrgSettlement', component: () => import('@/views/medicare/OrgSettlement.vue'), meta: { title: '合同结算', perms: ['exam:register:list'] } },
      { path: 'medicare/occ-question', name: 'MedicareOccQuestion', component: () => import('@/views/medicare/OccQuestionnaire.vue'), meta: { title: '职业病问卷', perms: ['exam:register:list'] } },
      // 条码与样本流转（P1-7）：扫码台，采集→确认→送检→上机→回传
      { path: 'sample/scan', name: 'SampleScan', component: () => import('@/views/sample/SampleScan.vue'), meta: { title: '条码与样本流转', perms: ['exam:register:list'] } },
      // 体检智能关联：人体3D结构图（可复用组件 src/components/body3d）
      { path: 'body3d', name: 'Body3D', component: () => import('@/views/Body3DDemo.vue'), meta: { title: '人体3D结构图', demo: true } }
    ]
  },
  // 叫号大屏：不套主框架（检查室电视/平板直接打开就是全屏队列），权限与「排队叫号」一致
  { path: '/queue-screen', name: 'QueueScreen', component: () => import('@/views/queue/QueueScreen.vue'), meta: { title: '叫号大屏', perms: ['exam:register:list'] } },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach((to, from, next) => {
  const store = useUserStore()
  if (to.meta.public) return next()
  if (!store.logged) return next({ path: '/login', query: { redirect: to.fullPath } })
  // P2-4 演示页收敛：参数 demo.visible=false 时，原型/演示页连同直接输入的 URL 一律拦回工作台
  if (to.meta.demo && !demoVisibleCached()) {
    try { sessionStorage.setItem('hms_demo_blocked', to.fullPath) } catch (e) { /* 忽略 */ }
    return next({ path: '/dashboard' })
  }
  const need = to.meta.perms || []
  if (need.length && !need.some((p) => store.hasPerm(p))) return next({ path: '/dashboard' })
  next()
})

/**
 * 最近访问：供「我的工作台」展示，只记录业务页，最多 6 条。
 * 写入 localStorage，刷新后仍然保留。
 */
const RECENT_KEY = 'hms_recent_visits'
router.afterEach((to) => {
  if (!to.meta?.title || to.path === '/login') return
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    const d = new Date()
    const p = (n) => String(n).padStart(2, '0')
    const row = {
      path: to.path,
      title: String(to.meta.title),
      time: `${p(d.getHours())}:${p(d.getMinutes())}`
    }
    const next = [row, ...list.filter((x) => x.path !== row.path)].slice(0, 6)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch (e) { /* localStorage 不可用时忽略 */ }
})

export default router
