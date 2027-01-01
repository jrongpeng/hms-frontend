/**
 * Code39 条码生成（纯前端，无第三方依赖）。
 *
 * <p>Code39 只用大写字母、数字和少量符号，起始/终止符为 *，容错高、扫码枪识别稳定，
 * 适合样本条码这种「内部编号 + 需要补打」的场景。窄条 1 单位、宽条 3 单位。</p>
 */

/** 每个字符 9 个元素：奇数位是条（bar），偶数位是空（space），w=宽、n=窄。 */
const PATTERNS = {
  0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw',
  5: 'wnnwwnnnn', 6: 'nnwwwnnnn', 7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn',
  A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn',
  F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn',
  P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn',
  U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn',
  $: 'nwnwnwnnn', '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn'
}

/**
 * 生成 Code39 条码 SVG 字符串。
 * @param {string} text 条码内容
 * @param {{unit?: number, height?: number, showText?: boolean, textHeight?: number}} opts
 * @returns {{svg: string, width: number, height: number}} svg 可直接放 v-html
 */
export function code39Svg(text, opts = {}) {
  const unit = opts.unit || 2
  const barHeight = opts.height || 56
  const showText = opts.showText !== false
  const textHeight = showText ? (opts.textHeight || 16) : 0
  const narrow = unit
  const wide = unit * 3
  const content = '*' + String(text == null ? '' : text).toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, '') + '*'
  const chars = content.split('')
  let x = 0
  const bars = []
  chars.forEach((ch, ci) => {
    const pattern = PATTERNS[ch] || PATTERNS['-']
    for (let i = 0; i < 9; i += 1) {
      const w = pattern[i] === 'w' ? wide : narrow
      if (i % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${w}" height="${barHeight}" fill="#111"/>`)
      x += w
    }
    if (ci < chars.length - 1) x += narrow
  })
  const totalWidth = x + narrow * 2
  const height = barHeight + textHeight
  const textEl = showText
    ? `<text x="${(totalWidth / 2).toFixed(1)}" y="${barHeight + textHeight - 3}" text-anchor="middle" `
      + `font-family="Consolas, Menlo, monospace" font-size="${opts.textSize || 12}" fill="#111" letter-spacing="1">${content}</text>`
    : ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${height}" `
    + `viewBox="0 0 ${totalWidth} ${height}" role="img" aria-label="barcode ${content}">`
    + `<rect x="0" y="0" width="${totalWidth}" height="${height}" fill="#fff"/>`
    + bars.join('') + textEl + '</svg>'
  return { svg, width: totalWidth, height }
}
