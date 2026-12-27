/**
 * 客户小程序演示数据。
 * 报告 report 与 Web 后台 / 团体端字段完全一致，配合 rs-* 样式实现三端预览统一。
 * 雪花 ID 一律字符串，避免 JS 大整数精度丢失。
 */

export const campuses = [
  { id: '0', name: '总院区', address: '健康路 1 号', slots: ['08:00-09:00', '09:00-10:00', '10:00-11:00'] },
  { id: '1', name: '东院区', address: '东城大道 88 号', slots: ['08:30-09:30', '09:30-10:30'] },
  { id: '2', name: '西院区', address: '西林路 26 号', slots: ['08:00-09:00', '10:00-11:00'] }
]

export const packages = [
  { id: 'PKG001', name: '入职体检套餐', price: 320, scope: '全院共享', items: 18, campusId: '', desc: '血常规、肝肾功能、胸片、心电图、内外科' },
  { id: 'PKG002', name: '中青年精选', price: 680, scope: '全院共享', items: 26, campusId: '', desc: '增加甲状腺超声、肿瘤标志物筛查' },
  { id: 'PKG003', name: '中老年深度', price: 1280, scope: '分院独享', items: 38, campusId: '0', desc: '总院区专享：心脑血管与肿瘤深度筛查' },
  { id: 'PKG004', name: '女性专项', price: 980, scope: '分院独享', items: 30, campusId: '1', desc: '东院区专享：妇科 TCT、乳腺超声' },
  { id: 'PKG005', name: '高管尊享', price: 2680, scope: '全院共享', items: 46, campusId: '', desc: '含无痛胃肠镜预约与专家总检' }
]

export const questionnaire = [
  { id: 'Q1', title: '既往是否被诊断高血压？', options: ['否', '是'] },
  { id: 'Q2', title: '既往是否被诊断糖尿病？', options: ['否', '是'] },
  { id: 'Q3', title: '是否有药物或食物过敏史？', options: ['否', '是'] },
  { id: 'Q4', title: '近半年是否长期服药？', options: ['否', '是'] },
  { id: 'Q5', title: '是否有手术史？', options: ['否', '是'] }
]

export const notices = [
  '体检前一天 22:00 后请禁食，可少量饮水。',
  '抽血、腹部超声需空腹完成，建议先做空腹项目。',
  '请携带本人身份证原件，到自助机或登记台刷证领取导检单。',
  '孕妇及备孕期请提前告知医护人员，避免放射性检查。',
  '检前 3 天避免剧烈运动与饮酒，保持正常作息。'
]

export const reports = [
  { id: 'RP1', visitNo: '0TJ202612050003', examDate: '2026-12-05', packageName: '中老年深度', status: '已出报告', abnormalCount: 3, campusName: '总院区' },
  { id: 'RP2', visitNo: '1TJ202610180012', examDate: '2026-10-18', packageName: '女性专项', status: '已出报告', abnormalCount: 1, campusName: '东院区' },
  { id: 'RP3', visitNo: '0TJ202603220008', examDate: '2026-03-22', packageName: '入职体检套餐', status: '已出报告', abnormalCount: 0, campusName: '总院区' }
]

export const report = {
  orgName: '多院区体检中心', visitNo: '0TJ202612050003', archiveNo: 'DA12050003',
  name: '王五', gender: '男', age: 58, examDate: '2026-12-05', packageName: '中老年深度',
  sections: [
    { name: '一般检查', items: [
      { itemName: '身高', rawText: '172', unit: 'cm', refRange: '', abnormal: '' },
      { itemName: '体重', rawText: '78', unit: 'kg', refRange: '', abnormal: '' },
      { itemName: '血压', rawText: '148/92', unit: 'mmHg', refRange: '90-139/60-89', abnormal: '偏高' }
    ] },
    { name: '检验科', items: [
      { itemName: '白细胞计数', rawText: '12.5', unit: '10^9/L', refRange: '3.5-9.5', abnormal: '偏高' },
      { itemName: '血红蛋白', rawText: '135', unit: 'g/L', refRange: '120-160', abnormal: '' },
      { itemName: '空腹血糖', rawText: '8.6', unit: 'mmol/L', refRange: '3.9-6.1', abnormal: '偏高' },
      { itemName: '总胆固醇', rawText: '5.9', unit: 'mmol/L', refRange: '<5.2', abnormal: '偏高' }
    ] },
    { name: '影像与功能检查', items: [
      { itemName: '心电图', rawText: '窦性心律', unit: '', refRange: '窦性心律', abnormal: '' },
      { itemName: '胸部 DR', rawText: '双肺纹理清晰', unit: '', refRange: '未见异常', abnormal: '' }
    ] }
  ],
  conclusion: '1. 血压升高，建议非同日三次复测并完善动态血压监测；2. 空腹血糖升高，建议复查糖化血红蛋白；3. 白细胞计数升高，结合近期感染史随访。',
  advice: '低盐低脂饮食，每周中等强度运动 150 分钟以上，1 个月内复查血压、血糖、血脂，必要时内科门诊就诊。',
  doctor: '王主任', reportDate: '2026-12-05'
}

export const messages = [
  { id: 'N1', title: 'B级高危：空腹血糖 8.6 mmol/L，建议尽快复查', level: 'B', time: '今日 09:10', read: false, reportId: 'RP1' },
  { id: 'N2', title: 'A级危急：心肌肌钙蛋白异常，请立即联系体检中心', level: 'A', time: '今日 09:32', read: false, reportId: 'RP1' },
  { id: 'N3', title: '您的体检报告已出具，点击查看详情', level: '报告', time: '2026-12-05 14:20', read: true, reportId: 'RP1' },
  { id: 'N4', title: '复查提醒：血压需在 1 个月内复测', level: '提醒', time: '2026-11-28 10:00', read: true, reportId: 'RP2' }
]

export const history = [
  { id: 'H1', visitNo: '0TJ202612050003', examDate: '2026-12-05', packageName: '中老年深度', campusName: '总院区', status: '已出报告' },
  { id: 'H2', visitNo: '1TJ202610180012', examDate: '2026-10-18', packageName: '女性专项', campusName: '东院区', status: '已出报告' },
  { id: 'H3', visitNo: '0TJ202603220008', examDate: '2026-03-22', packageName: '入职体检套餐', campusName: '总院区', status: '已归档' }
]

export const defaultUser = {
  name: '体检客户', phone: '138****1234', openid: 'oXdemo_openid_20261205',
  archiveNo: 'DA12050003', allowCompanyView: true, faceVerified: false
}
