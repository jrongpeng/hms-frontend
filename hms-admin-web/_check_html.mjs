import { renderGuideLayoutHtml, DEFAULT_CENTER } from './src/utils/guideSlipLayouts.js'
const slip = { visitNo:'TJ202612202010', name:'李清明', gender:'男', age:46, packageName:'优选套餐A', examDate:'2026-12-22',
  items:[
    {dept:'检验科', itemName:'血常规'},{dept:'检验科', itemName:'肝功能常规'},{dept:'检验科', itemName:'空腹血糖'},
    {dept:'B超', itemName:'腹部彩超(肝胆胰脾双肾）'},{dept:'B超', itemName:'甲状腺彩超'},{dept:'内科', itemName:'内科(男腰围)'}
  ]}
const html = renderGuideLayoutHtml(slip, 'STD', { ...DEFAULT_CENTER, tel:'0557-1234567', tip:'【参数提示】请先到前台报到。', qrcode:'data:image/png;base64,iVBORw0KGgo=' })
const body = html.split('<body>')[1]
console.log('有 barcode-t（条形码下体检号）:', body.includes('barcode-t'))
console.log('同科室合并行:', /血常规, 肝功能常规, 空腹血糖/.test(body))
console.log('科室列:', /<td>检验科<\/td>/.test(body))
console.log('参数提示:', body.includes('【参数提示】'))
console.log('参数电话:', body.includes('0557-1234567'))
console.log('二维码图片:', body.includes('qr-img'))
console.log('编号行数:', (body.match(/编号 TJ202612202010/g)||[]).length)
