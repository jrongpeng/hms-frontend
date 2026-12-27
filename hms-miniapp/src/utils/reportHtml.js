/**
 * 报告打印 / 下载 HTML。
 * 使用与 ReportSheet.vue 完全一致的 rs-* 样式，保证 Web 后台、团体端、小程序三端预览统一。
 */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export const reportCss = `
.rs-sheet{background:#fff;color:#1f2937;padding:32px 36px;max-width:820px;margin:0 auto;font-size:14px;line-height:1.7;font-family:'PingFang SC','Microsoft YaHei',sans-serif}
.rs-header{text-align:center;border-bottom:2px solid #1668dc;padding-bottom:14px;margin-bottom:18px}
.rs-org{font-size:16px;font-weight:600;letter-spacing:2px}.rs-title{font-size:26px;font-weight:700;letter-spacing:6px;margin-top:6px}
.rs-sub{font-size:11px;color:#6b7280;letter-spacing:2px;margin-top:4px}
.rs-info{display:grid;grid-template-columns:repeat(4,1fr);gap:8px 16px;margin-bottom:20px}
.rs-info div{font-size:13px}.rs-info span{display:inline-block;color:#6b7280;margin-right:8px;min-width:56px}
.rs-section{margin-bottom:20px}.rs-section-title{font-size:15px;font-weight:700;border-left:4px solid #1668dc;padding-left:10px;margin-bottom:10px}
.rs-table{width:100%;border-collapse:collapse;font-size:13px}
.rs-table th,.rs-table td{border:1px solid #e5e9f0;padding:7px 10px;text-align:left}
.rs-table th{background:#f4f7fb;font-weight:600}.rs-value{font-weight:600}
.rs-abnormal .rs-value,.rs-abnormal td:last-child{color:#d93026;font-weight:700}.rs-abnormal{background:#fff7f6}
.rs-text{padding:10px 12px;background:#f9fafb;border:1px solid #e5e9f0;border-radius:4px;white-space:pre-wrap}
.rs-footer{display:flex;justify-content:space-between;border-top:1px dashed #d1d5db;padding-top:14px;color:#6b7280;font-size:12px;margin-top:24px}
@media print{.rs-sheet{max-width:none;padding:0}.rs-section{break-inside:avoid}}
`

export function reportHtml(report, format = 'PDF') {
  const info = [
    ['体检号', report.visitNo], ['档案号', report.archiveNo], ['姓名', report.name], ['性别', report.gender],
    ['年龄', report.age], ['体检日期', report.examDate], ['套餐', report.packageName], ['报告日期', report.reportDate]
  ]
  const sections = (report.sections || []).map((sec) => `
    <div class="rs-section"><div class="rs-section-title">${esc(sec.name)}</div>
      <table class="rs-table"><thead><tr><th>项目名称</th><th>检查结果</th><th>单位</th><th>参考范围</th><th>提示</th></tr></thead><tbody>
      ${(sec.items || []).map((it) => `<tr class="${it.abnormal ? 'rs-abnormal' : ''}"><td>${esc(it.itemName)}</td><td class="rs-value">${esc(it.rawText)}</td><td>${esc(it.unit || '-')}</td><td>${esc(it.refRange || '-')}</td><td>${esc(it.abnormal || '正常')}</td></tr>`).join('')}
      </tbody></table></div>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(report.name || '体检报告')} - 健康体检报告</title><style>${reportCss}</style></head>
<body><div class="rs-sheet"><div class="rs-header"><div class="rs-org">${esc(report.orgName || '多院区体检中心')}</div><div class="rs-title">健 康 体 检 报 告</div><div class="rs-sub">HEALTH EXAMINATION REPORT</div></div>
<div class="rs-info">${info.map(([k, v]) => `<div><span>${k}</span>${esc(v || '-')}</div>`).join('')}</div>
${sections}
<div class="rs-section"><div class="rs-section-title">总检结论</div><div class="rs-text">${esc(report.conclusion || '暂无总检结论')}</div></div>
<div class="rs-section"><div class="rs-section-title">健康建议</div><div class="rs-text">${esc(report.advice || '暂无健康建议')}</div></div>
<div class="rs-footer"><span>总检医师：${esc(report.doctor || '-')}</span><span>本报告仅供健康参考，不作为临床诊断依据 · ${esc(format)}</span></div>
</div></body></html>`
}
