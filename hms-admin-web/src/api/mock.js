/**
 * 仅保留前端通用的枚举与文案映射（非业务数据）。
 * 业务列表/详情数据一律来自后端接口，接口无数据时页面显示空态，不再回落本地演示数据。
 */

export const statusOptions = [
  { value: 10, label: '已登记' },
  { value: 20, label: '在检' },
  { value: 30, label: '预总检' },
  { value: 40, label: '总检' },
  { value: 50, label: '总审' },
  { value: 60, label: '报告' },
  { value: 70, label: '归档' }
]

export const campusOptions = [
  { value: '0', label: '总院区' },
  { value: '1', label: '东院区' },
  { value: '2', label: '西院区' }
]

export const levelOptions = [
  { value: 'A', label: 'A 危急' },
  { value: 'B', label: 'B 高危' },
  { value: 'C', label: 'C 中危' },
  { value: 'D', label: 'D 低危' }
]

export const genderText = (v) => (v === 1 || v === '1' ? '男' : v === 2 || v === '2' ? '女' : '未知')
export const statusText = (v) => statusOptions.find((o) => o.value === Number(v))?.label || '已登记'

export const strategyOptions = [
  { value: '负载均分', label: '负载均分' },
  { value: '固定分组', label: '固定分组' },
  { value: '院区归属', label: '院区归属' }
]
