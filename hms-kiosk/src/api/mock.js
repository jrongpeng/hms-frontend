/** 自助机演示数据：已有档案复用、新客户建档、导检单与条码单内容 */

export const archives = [
  { idCard: '310101199401011234', name: '张三', gender: '男', age: 32, archiveNo: 'DA12050001', phone: '138****0001', companyName: '星辰科技', packageName: '入职体检套餐', campusId: '0', campusName: '总院区', visitNo: '0TJ202612050001' },
  { idCard: '310101198503156782', name: '李四', gender: '女', age: 41, archiveNo: 'DA12050002', phone: '138****0002', companyName: '', packageName: '中青年精选', campusId: '1', campusName: '东院区', visitNo: '1TJ202612050002' },
  { idCard: '310101196808203419', name: '王五', gender: '男', age: 58, archiveNo: 'DA12050003', phone: '138****0003', companyName: '', packageName: '中老年深度', campusId: '0', campusName: '总院区', visitNo: '0TJ202612050003' }
]

export const NEW_ID_CARD = '310101200006124328'

export function findArchive(idCard) {
  return archives.find((a) => a.idCard === idCard) || null
}

/** 依据身份证解析出生日期与性别，并为新客户建档、生成带院区标识的体检号 */
export function buildNewArchive(idCard) {
  const birth = idCard.slice(6, 14)
  const year = Number(birth.slice(0, 4)), month = Number(birth.slice(4, 6)), day = Number(birth.slice(6, 8))
  const now = new Date()
  let age = now.getFullYear() - year
  if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) age--
  const gender = Number(idCard.charAt(16)) % 2 === 1 ? '男' : '女'
  return {
    idCard, name: '新客户', gender, age, archiveNo: `DA${idCard.slice(-8)}`,
    phone: '', companyName: '', packageName: '入职体检套餐',
    campusId: '0', campusName: '总院区',
    visitNo: `0TJ${Date.now().toString().slice(-10)}`,
    birthday: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    isNew: true
  }
}

export function buildSlip(archive) {
  return {
    visitNo: archive.visitNo,
    idCard: archive.idCard || '',
    archiveNo: archive.archiveNo,
    name: archive.name,
    gender: archive.gender,
    campusName: archive.campusName,
    packageName: archive.packageName,
    examDate: new Date().toISOString().slice(0, 10),
    items: [
      { dept: '检验科', itemName: '血常规、肝肾功能、血脂血糖', place: '2F 东侧采血区' },
      { dept: '影像科', itemName: '胸部 DR 正位', place: '1F 西侧影像区' },
      { dept: '心电室', itemName: '十二导联心电图', place: '2F 203 室' },
      { dept: '内科', itemName: '内科常规查体', place: '3F 305 室' }
    ]
  }
}
