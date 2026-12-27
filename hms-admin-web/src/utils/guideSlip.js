/**
 * 导检单 / 条码单打印模板（V3 起由 slipTemplate.js 统一提供）。
 *
 * 变更要点：
 *   1. 导检单与条码单分离——导检单不再内嵌体检号条码区块；
 *   2. 模板由「单据设计」页拖拽生成并持久化，打印按 mm 绝对定位输出；
 *   3. 组合项目按「导检单排序」显示；条码单独立单据、可设计尺寸与样式；
 *   4. 仍通过 printHtml（隐藏 iframe）输出，不依赖 window.open 弹窗。
 *
 * 保留本文件是为了兼容既有 import 路径与历史书签，勿在此重复实现版式。
 */
export {
  guideSlipHtml,
  barcodeSlipHtml,
  renderSlipHtml,
  SLIP_FIELD_DEFS,
  FIELD_GROUP_NAME,
  FIELD_GROUP_ORDER,
  defaultTemplate,
  normalizeTemplate
} from './slipTemplate'
