/**
 * 组合项目「明细重复」判定：一律按体检项目编号（item_code）比对，不看名称。
 * 同名不同编号 = 不同项目，不拦；同编号不同名 = 同一项目，拦。
 *
 * 用法：
 *   const blocked = await dupByItemCode(combos, subsOf)   // combos: [{comboCode, comboName}]
 *   blocked = [{ comboCode, comboName, hits: [{ comboCode, comboName, items: [{code,name}] }] }]
 *   subsOf(code) => Promise<[{code, name}]>  各页面自己传（带缓存）
 */

const norm = (v) => String(v ?? '').trim()

/** 组合的体检项目编号集合：code -> 名称 */
export async function itemMapOf(comboCode, subsOf) {
  const map = new Map()
  let subs = []
  try { subs = (await subsOf(norm(comboCode))) || [] } catch (e) { subs = [] }
  for (const s of subs) {
    // 只认编号：subCode / code / itemCode；不使用名称兜底，避免“按名字”误判
    const code = norm(s.code ?? s.subCode ?? s.itemCode ?? s.item_code)
    if (!code) continue
    if (!map.has(code)) map.set(code, norm(s.name || s.subName || s.itemName) || code)
  }
  return map
}

/**
 * 找出 combos 之间「体检项目编号」重复的组合。
 * @param {{comboCode:string,comboName?:string}[]} combos 参与比对的全部组合（待加 + 已有）
 * @param {(code:string)=>Promise<any[]>} subsOf
 * @returns 每一个有冲突的组合 + 和谁重复了哪些编号
 */
export async function dupByItemCode(combos, subsOf) {
  const list = (combos || []).filter((c) => norm(c.comboCode))
  if (list.length < 2) return []
  const maps = new Map()
  for (const c of list) maps.set(norm(c.comboCode), await itemMapOf(c.comboCode, subsOf))
  const out = []
  for (const c of list) {
    const mine = maps.get(norm(c.comboCode))
    if (!mine || !mine.size) continue
    const hits = []
    for (const o of list) {
      const oc = norm(o.comboCode)
      if (oc === norm(c.comboCode)) continue
      const other = maps.get(oc)
      if (!other || !other.size) continue
      const same = []
      for (const [code, name] of mine) {
        if (other.has(code)) same.push({ code, name })
      }
      if (same.length) hits.push({ comboCode: oc, comboName: norm(o.comboName) || oc, items: same })
    }
    if (hits.length) out.push({ comboCode: norm(c.comboCode), comboName: norm(c.comboName) || norm(c.comboCode), hits })
  }
  return out
}

/** 冲突块 → 弹窗正文（带体检项目编号）；根元素带 dup-block 类，弹窗靠它限制高度、正文内部滚动 */
export function dupBlockHtml(blocked) {
  const lines = []
  for (const b of blocked || []) {
    for (const h of b.hits || []) {
      const codes = (h.items || []).map((i) => `${i.code}（${i.name}）`)
      const brief = codes.slice(0, 6).join('、') + (codes.length > 6 ? ` 等 ${codes.length} 项` : '')
      lines.push(`· 「${b.comboName}」与「${h.comboName}」体检项目编号重复：${brief}`)
    }
  }
  const n = lines.length
  return `<div class="dup-block" style="font-size:13px;line-height:1.8">按体检项目编号判定，共 <b style="color:#b4453a">${n}</b> 处重复，下列组合含相同的体检项目，已阻止加入：`
    + `<div style="margin-top:6px;color:#b4453a">${lines.join('<br/>')}</div>`
    + `<div style="margin-top:8px;color:#7a8798">同一个体检项目不能重复记费；如确需加入，请先移除重复的组合项目。</div></div>`
}

/** 冲突块 → 一句话摘要（用于 toast / 明细清单） */
export function dupSummary(blocked, max = 3) {
  const out = []
  for (const b of blocked || []) {
    for (const h of b.hits || []) {
      const codes = (h.items || []).map((i) => i.code)
      out.push(`${b.comboName}×${h.comboName}：${codes.slice(0, max).join('、')}${codes.length > max ? '…' : ''}`)
    }
  }
  return out
}
