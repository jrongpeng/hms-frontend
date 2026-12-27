/**
 * 团体端演示数据。
 * 数据边界严格：所有记录都带 companyId，页面与请求层均按 companyId 过滤，
 * 员工在小程序关闭授权（authorized=false）后，对应报告在团体端立即不可见。
 */
export const COMPANY_ID = '1000000000000000003'

export const deptOptions = [
  { value: '研发部', label: '研发部' }, { value: '市场部', label: '市场部' },
  { value: '管理层', label: '管理层' }, { value: '财务部', label: '财务部' },
  { value: '行政部', label: '行政部' }
]
export const campusOptions = [
  { value: '总院区', label: '总院区' }, { value: '东院区', label: '东院区' }, { value: '西院区', label: '西院区' }
]
export const statusOptions = [
  { value: '已登记', label: '已登记' }, { value: '在检', label: '在检' },
  { value: '已出报告', label: '已出报告' }, { value: '待出报告', label: '待出报告' }
]

export const employees = [
  { id: 'E1', companyId: COMPANY_ID, name: '张三', gender: 1, age: 35, dept: '研发部', phone: '138****0001', visitNo: '0TJ202612050001', examDate: '2026-12-05', campusName: '总院区', packageName: '入职体检套餐', status: '在检', authorized: true, abnormalCount: 2 },
  { id: 'E2', companyId: COMPANY_ID, name: '赵六', gender: 2, age: 29, dept: '市场部', phone: '138****0004', visitNo: '2TJ202612050004', examDate: '2026-12-05', campusName: '西院区', packageName: '入职体检套餐', status: '已登记', authorized: true, abnormalCount: 0 },
  { id: 'E3', companyId: COMPANY_ID, name: '孙七', gender: 1, age: 46, dept: '管理层', phone: '138****0005', visitNo: '0TJ202612050005', examDate: '2026-12-05', campusName: '总院区', packageName: '高管尊享', status: '待出报告', authorized: false, abnormalCount: 3 },
  { id: 'E4', companyId: COMPANY_ID, name: '郑十', gender: 2, age: 38, dept: '研发部', phone: '138****0008', visitNo: '2TJ202612050008', examDate: '2026-12-05', campusName: '西院区', packageName: '入职体检套餐', status: '在检', authorized: true, abnormalCount: 1 },
  { id: 'E5', companyId: COMPANY_ID, name: '钱一', gender: 1, age: 41, dept: '财务部', phone: '138****0009', visitNo: '0TJ202612040009', examDate: '2026-12-04', campusName: '总院区', packageName: '中青年精选', status: '已出报告', authorized: true, abnormalCount: 2 },
  { id: 'E6', companyId: COMPANY_ID, name: '周涵', gender: 2, age: 33, dept: '行政部', phone: '138****0010', visitNo: '1TJ202612040010', examDate: '2026-12-04', campusName: '东院区', packageName: '女性专项', status: '已出报告', authorized: true, abnormalCount: 1 }
]

export const records = employees.map((e) => ({
  id: 'R' + e.id.slice(1), companyId: COMPANY_ID, employeeId: e.id, name: e.name, dept: e.dept,
  visitNo: e.visitNo, examDate: e.examDate, campusName: e.campusName, packageName: e.packageName,
  status: e.status, abnormalCount: e.abnormalCount, authorized: e.authorized, reportId: 'RP' + e.id.slice(1)
}))

export const summary = [
  { dept: '研发部', count: 42, abnormal: 13, rate: '31.0%', aCount: 1, bCount: 3 },
  { dept: '市场部', count: 28, abnormal: 7, rate: '25.0%', aCount: 0, bCount: 1 },
  { dept: '管理层', count: 12, abnormal: 5, rate: '41.7%', aCount: 1, bCount: 2 },
  { dept: '财务部', count: 18, abnormal: 4, rate: '22.2%', aCount: 0, bCount: 1 },
  { dept: '行政部', count: 14, abnormal: 3, rate: '21.4%', aCount: 0, bCount: 0 }
]

export const messages = [
  { id: 'EM1', companyId: COMPANY_ID, title: 'A级危急：孙七 心肌肌钙蛋白异常，请及时联系员工', level: 'A', name: '孙七', time: '今日 09:32', read: false, path: '/records' },
  { id: 'EM2', companyId: COMPANY_ID, title: 'B级高危：张三 空腹血糖 8.6 mmol/L，建议复查', level: 'B', name: '张三', time: '今日 09:10', read: false, path: '/records' },
  { id: 'EM3', companyId: COMPANY_ID, title: 'B级高危：钱一 血压 158/96 mmHg', level: 'B', name: '钱一', time: '昨日 16:20', read: true, path: '/records' }
]

// 与 Web 后台 / 小程序完全一致的报告结构与 rs-* 样式数据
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

/** 导出演示：其他团体数据，用于验证隔离（页面永不展示） */
export const otherCompanyEmployees = [
  { id: 'X1', companyId: '1000000000000000009', name: '其他团体员工', dept: '保密部门', phone: '139****9999' }
]
