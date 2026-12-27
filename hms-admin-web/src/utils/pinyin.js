/**
 * 拼音简码工具：全系统「拼音码」字段统一存拼音首字母简码，不存全拼。
 * 例：未见明显异常 → wjmyc；基础检验组合 → jcjyzh。
 */
import { pinyin } from 'pinyin-pro'

/** 生成小写拼音简码（仅保留首字母，非中文字符原样保留为大写字母或忽略） */
export function pinyinInitials(text) {
  if (!text) return ''
  try {
    return pinyin(String(text), { pattern: 'first', toneType: 'none', type: 'array' })
      .join('')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toLowerCase()
      .slice(0, 32)
  } catch (e) {
    return String(text).replace(/[^\x00-\x7F]/g, '').toLowerCase().slice(0, 32)
  }
}

/** 兼容旧命名：拼音码 = 拼音简码 */
export const pinyinCode = pinyinInitials
