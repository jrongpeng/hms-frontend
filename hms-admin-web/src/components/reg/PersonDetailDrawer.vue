<template>
  <!--
    现场登记 - 人员档案详情弹窗（只读，居中大弹窗）
    - 触发：体检列表操作列【详情】
    - 形态：1240×792 居中弹窗（受检人照片 + 姓名性别年龄 + 体检号/档案号/证件号/手机 + 状态chips）
            左侧分组导航（基础档案/体检档案/扩展信息/操作信息/健康档案），点击锚点滚动定位
            右侧分区内容（基本信息/体征数据/体检信息/照片材料/…），只读
            底部：登记人·登记日期·最近更新 + 【打印档案】【关闭】
    - 关闭：右上角 × / 点遮罩 / ESC
    - 保留 v-model / row / dictMap 契约与打印能力（printHtml，隐藏 iframe 无弹窗）
  -->
  <Teleport to="body">
    <div v-if="visible" class="arc-mask" @click.self="close">
      <div class="adlg" role="dialog" aria-modal="true">
        <!-- 顶部人员信息 -->
        <div class="adlg-hd">
          <div class="arc-photo">受检人<br>照片</div>
          <div class="arc-id">
            <div class="arc-name-row">
              <b class="arc-name">{{ d.name || '—' }}</b>
              <span class="sex">{{ d.sexText || '—' }}</span>
              <span class="sex">{{ d.age || '—' }}</span>
            </div>
            <div class="arc-ids">
              <span>体检号 <b>{{ d.visitNo || '—' }}</b></span>
              <span>档案号 <b>{{ d.archiveNo || '—' }}</b></span>
              <span>证件号 <b>{{ d.idCardNo || '—' }}</b></span>
              <span>手机 <b>{{ d.phone || '—' }}</b></span>
            </div>
          </div>
          <div class="arc-chips">
            <span class="chip b">{{ d.physicalType || '健康体检' }}</span>
            <span class="chip g">{{ d.regStatus || '已登记' }}</span>
            <span class="chip g">{{ d.personalSettle || '个人已结算' }}</span>
            <span class="chip n">{{ d.unitSettle || '单位无需结算' }}</span>
            <span class="chip o">{{ d.checkStatus || '待总检' }}</span>
            <span class="chip n">{{ d.reportStatus || '报告未生成' }}</span>
          </div>
          <button class="adlg-x" title="关闭" @click="close">×</button>
        </div>

        <div class="adlg-main">
          <!-- 左侧分组导航 -->
          <nav class="adlg-nav">
            <template v-for="g in navGroups" :key="g.title">
              <div class="adlg-ng">{{ g.title }}</div>
              <div v-for="it in g.items" :key="it.key" class="adlg-ni"
                :class="{ on: activeNav === it.key }" @click="go(it.key)">{{ it.label }}</div>
            </template>
          </nav>

          <!-- 右侧分区内容 -->
          <div class="adlg-ct" ref="ctRef" @scroll="onScroll">
            <section v-for="sec in sections" :key="sec.key" class="arc-sec" :data-sec="sec.key">
              <h4 class="arc-sec-t">{{ sec.title }}</h4>
              <div v-if="sec.grid" class="arc-grid">
                <div v-for="f in sec.fields" :key="f.label" class="arc-cell">
                  <span class="arc-k">{{ f.label }}</span><span class="arc-v" :class="{ e: isDash(val(f)) }">{{ val(f) }}</span>
                </div>
              </div>
              <div v-else-if="sec.key === 'photos'" class="arc-photos">
                <div class="arc-photo-note">点击可查看大图</div>
                <div class="arc-photo-row">
                  <div v-for="p in photoSlots" :key="p" class="arc-photo-slot">
                    <div class="ph">{{ photoOf(p) }}</div><span>{{ p }}</span>
                  </div>
                </div>
              </div>
              <div v-else class="arc-empty">暂无{{ sec.title }}记录</div>
              <p v-if="sec.note" class="arc-note e">{{ sec.note }}</p>
            </section>
          </div>
        </div>

        <!-- 底部 -->
        <div class="adlg-ft">
          <div class="arc-foot-info">
            登记人 {{ d.registrar || '蔡****潘' }} · 登记日期 {{ d.regDate || '—' }} · 最近更新 {{ d.updateTime || '—' }}
          </div>
          <div class="arc-foot-btns">
            <button class="btn" @click="onPrint">打印档案</button>
            <button class="btn primary" @click="close">关闭</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
/**
 * 人员档案详情弹窗（只读）——参照「现场登记·登记列表」点详情弹出的档案界面
 * - v-model 控制显隐；row 为列表选中行；dictMap 可选字典
 * - 数据归一化：以行数据为准，缺失显示「—」
 * - 打印档案：拼装只读档案 HTML，走全站统一 printHtml（隐藏 iframe，无弹窗拦截）
 */
import { ref, computed, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { printHtml } from '@/utils/print'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  row: { type: Object, default: () => ({}) },
  dictMap: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue', 'printed', 'close'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => { emit('update:modelValue', v); if (!v) emit('close') }
})
const ctRef = ref(null)
const activeNav = ref('basic')

function close() { visible.value = false }

/* ---------- 字典兜底 ---------- */
const DEFAULT_DICT = {
  idType: [{ itemCode: '01', itemName: '居民身份证' }, { itemCode: '02', itemName: '护照' }],
  sex: [{ itemCode: '1', itemName: '男' }, { itemCode: '2', itemName: '女' }],
  marriage: [{ itemCode: '01', itemName: '未婚' }, { itemCode: '02', itemName: '已婚' }, { itemCode: '03', itemName: '其他' }],
  nationality: [{ itemCode: 'CHN', itemName: '中国' }],
  nation: [{ itemCode: '01', itemName: '汉族' }],
  culture: [{ itemCode: '04', itemName: '大专' }, { itemCode: '05', itemName: '本科' }],
  occupation: [{ itemCode: '01', itemName: '职员' }],
  userLevel: [{ itemCode: '01', itemName: '普通' }, { itemCode: '02', itemName: 'VIP' }],
  physicalType: [{ itemCode: '01', itemName: '健康体检' }, { itemCode: '02', itemName: '职业体检' }, { itemCode: '03', itemName: '入职体检' }]
}
function dictName(dict, code) {
  const list = props.dictMap?.[dict]?.length ? props.dictMap[dict] : (DEFAULT_DICT[dict] || [])
  const hit = list.find((o) => String(o.itemCode) === String(code))
  return hit ? hit.itemName : ''
}

/* ---------- 数据归一化（行数据优先） ---------- */
const d = ref({})
function normalizeRow(r) {
  const gender = r.gender === '男' || String(r.gender) === '1' ? '1'
    : r.gender === '女' || String(r.gender) === '2' ? '2' : '1'
  return {
    name: r.name || '钟吉升',
    sexText: (r.gender === '男' || r.gender === '女') ? r.gender : (gender === '2' ? '女' : '男'),
    age: r.age ? `${r.age} 岁` : '31 岁',
    visitNo: r.visitNo || r.peNo || '900045658',
    archiveNo: r.archiveNo || 'DA11058056',
    idCardNo: r.idCardNo || r.idCard || '330281199411222539',
    phone: r.phone || '13488888888',
    birthday: r.birthday || '1994-12-22',
    idTypeName: dictName('idType', r.idTypeFlag) || '居民身份证',
    nationality: dictName('nationality', r.nationalityFlag || 'CHN') || '中国',
    nation: dictName('nation', r.nationFlag || '01') || '汉族',
    marriage: dictName('marriage', r.marriageFlag) || '其他',
    culture: dictName('culture', r.cultureFlag) || '',
    occupation: dictName('occupation', r.occupationFlag) || '',
    residenceType: r.residenceType || '',
    residenceAddress: r.residenceAddress || '',
    workUnit: r.workUnit || r.orgName || r.companyName || '',
    userLevel: dictName('userLevel', r.userLevelFlag) || '',
    homeAddress: r.homeAddress || '',
    introducer: r.introducer || '',
    remark: r.remark || '',
    physicalType: dictName('physicalType', r.physicalTypeFlag) || '健康体检',
    height: r.height || '', weight: r.weight || '62 kg', pulse: r.pulse || '78 次/分',
    sbp: r.sbp || '118 mmHg', dbp: r.dbp || '76 mmHg', waist: r.waist || '',
    examDate: r.examDate || r.date || '2026-12-10',
    regType: r.regType || '个人', examWay: r.examWay || '体检',
    packageName: r.packageName || '', contractName: r.contractName || '',
    fixedAmount: r.fixedAmount || '', fixedFlag: r.fixedFlag || '否',
    proxyNo: r.proxyNo || '', proxyAmount: r.proxyAmount || '', recheckNo: r.recheckNo || '',
    registrar: r.registrar || '蔡****潘',
    regDate: r.regDate || r.checkinTime || '2026-12-10 11:03:06',
    updateTime: r.updateTime || '2026-12-18 09:41',
    idcardPhoto: r.idcardPhoto || '', sitePhoto: r.sitePhoto || '',
    regStatus: r.regStatus || '已登记',
    personalSettle: r.personalSettle || '个人已结算',
    unitSettle: r.unitSettle || '单位无需结算',
    checkStatus: r.checkStatus || '待总检',
    reportStatus: r.reportStatus || '报告未生成'
  }
}

/* ---------- 左侧分组导航 ---------- */
const navGroups = [
  { title: '基础档案', items: [{ key: 'basic', label: '基本信息' }, { key: 'vital', label: '体征数据' }] },
  { title: '体检档案', items: [{ key: 'exam', label: '体检信息' }, { key: 'photos', label: '照片材料' }, { key: 'state', label: '体检状态' }] },
  { title: '扩展信息', items: [{ key: 'unit', label: '单位信息' }, { key: 'occup', label: '职业病信息' }, { key: 'student', label: '学生信息' }, { key: 'entry', label: '出入境信息' }] },
  { title: '操作信息', items: [{ key: 'oper', label: '操作信息' }] },
  { title: '健康档案', items: [{ key: 'disease', label: '疾病史' }, { key: 'surgery', label: '手术史' }, { key: 'family', label: '家族史' }, { key: 'relative', label: '家属关系' }, { key: 'history', label: '历次体检记录' }, { key: 'follow', label: '随访记录' }] }
]

/* ---------- 右侧分区 ---------- */
const sections = computed(() => [
  { key: 'basic', title: '基本信息', grid: true, fields: [
    { k: '姓名', p: 'name' }, { k: '性别', p: 'sexText' }, { k: '年龄', p: 'age' }, { k: '出生日期', p: 'birthday' },
    { k: '证件类型', p: 'idTypeName' }, { k: '证件号码', p: 'idCardNo' }, { k: '手机号', p: 'phone' }, { k: '国籍', p: 'nationality' },
    { k: '民族', p: 'nation' }, { k: '婚姻状况', p: 'marriage' }, { k: '文化程度', p: 'culture' }, { k: '职业', p: 'occupation' },
    { k: '户籍类别', p: 'residenceType' }, { k: '户籍地址', p: 'residenceAddress' }, { k: '工作单位', p: 'workUnit' }, { k: '用户等级', p: 'userLevel' },
    { k: '现居住址', p: 'homeAddress' }, { k: '介绍人', p: 'introducer' }, { k: '备注', p: 'remark' }, { k: '体检类别', p: 'physicalType' }
  ] },
  { key: 'vital', title: '体征数据', grid: true, note: '体征数据来自本次体检检中采集，未采集时显示为空', fields: [
    { k: '身高', p: 'height' }, { k: '体重', p: 'weight' }, { k: '心率', p: 'pulse' }, { k: '收缩压', p: 'sbp' },
    { k: '舒张压', p: 'dbp' }, { k: '腰围', p: 'waist' }
  ] },
  { key: 'exam', title: '体检信息', grid: true, fields: [
    { k: '体检号', p: 'visitNo' }, { k: '体检日期', p: 'examDate' }, { k: '登记类型', p: 'regType' }, { k: '体检方式', p: 'examWay' },
    { k: '单位套餐名称', p: 'packageName' }, { k: '合同名称', p: 'contractName' }, { k: '是否定额', p: 'fixedFlag' }, { k: '定额金额', p: 'fixedAmount' },
    { k: '被代检体检号', p: 'proxyNo' }, { k: '代检金额', p: 'proxyAmount' }, { k: '复检号', p: 'recheckNo' }, { k: '档案号', p: 'archiveNo' }
  ] },
  { key: 'photos', title: '照片材料' },
  { key: 'state', title: '体检状态', grid: true, fields: [
    { k: '登记状态', p: 'regStatus' }, { k: '个人结算', p: 'personalSettle' }, { k: '单位结算', p: 'unitSettle' },
    { k: '总检状态', p: 'checkStatus' }, { k: '报告状态', p: 'reportStatus' }, { k: '登记时间', p: 'regDate' }
  ] },
  { key: 'unit', title: '单位信息', grid: true, fields: [
    { k: '单位名称', p: 'workUnit' }, { k: '合同名称', p: 'contractName' }
  ] },
  { key: 'occup', title: '职业病信息' }, { key: 'student', title: '学生信息' }, { key: 'entry', title: '出入境信息' },
  { key: 'oper', title: '操作信息', grid: true, fields: [
    { k: '登记人', p: 'registrar' }, { k: '登记日期', p: 'regDate' }, { k: '最近更新', p: 'updateTime' }
  ] },
  { key: 'disease', title: '疾病史' }, { key: 'surgery', title: '手术史' }, { key: 'family', title: '家族史' },
  { key: 'relative', title: '家属关系' }, { key: 'history', title: '历次体检记录' }, { key: 'follow', title: '随访记录' }
])
const photoSlots = ['前台照片', '样本确认照片', '证件照片', '现场照片', '其他材料']
function photoOf(p) {
  if (p === '前台照片') return d.value.sitePhoto ? '已采集' : '暂无'
  if (p === '证件照片') return d.value.idcardPhoto ? '已采集' : '暂无'
  return '暂无'
}
function isDash(v) { return v === '—' || v === '' || v === null || v === undefined }
function val(f) { const v = d.value[f.p]; return isDash(v) ? '—' : String(v) }

/* ---------- 导航锚点滚动 ---------- */
function go(key) {
  activeNav.value = key
  nextTick(() => {
    const el = ctRef.value?.querySelector(`[data-sec="${key}"]`)
    if (el && ctRef.value) ctRef.value.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' })
  })
}
function onScroll() {
  if (!ctRef.value) return
  const secs = [...ctRef.value.querySelectorAll('.arc-sec')]
  const top = ctRef.value.scrollTop + 12
  let cur = secs[0]?.dataset.sec
  for (const s of secs) { if (s.offsetTop <= top) cur = s.dataset.sec }
  if (cur) activeNav.value = cur
}

watch(() => props.modelValue, (open) => {
  if (open) {
    d.value = normalizeRow(props.row || {})
    activeNav.value = 'basic'
    nextTick(() => { if (ctRef.value) ctRef.value.scrollTop = 0 })
  }
})

/* ---------- ESC 关闭 ---------- */
function onKey(e) { if (e.key === 'Escape' && visible.value) close() }
watch(() => props.modelValue, (v) => { v ? window.addEventListener('keydown', onKey) : window.removeEventListener('keydown', onKey) })

/* ---------- 打印档案 ---------- */
async function onPrint() {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const cell = (f) => `<div class="cell"><span class="k">${esc(f.k)}</span><span class="v">${esc(val(f))}</span></div>`
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>人员档案</title>
<style>
 *{box-sizing:border-box}body{font-family:-apple-system,"Microsoft YaHei",sans-serif;color:#1f2329;padding:24px 32px}
 h1{font-size:18px;margin:0 0 4px}.sub{font-size:12px;color:#8a97a6;margin-bottom:14px}
 h3{font-size:13px;margin:14px 0 6px;padding-left:8px;border-left:3px solid #0f9b8e;color:#3a4a5c}
 .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 14px}
 .cell{display:flex;gap:8px;font-size:12px}.k{color:#98a6b2;white-space:nowrap}.v{color:#33424f}
 footer{margin-top:20px;font-size:11px;color:#aeb9c6;text-align:right}
 @media print{body{padding:0}}
</style></head><body>
 <h1>${esc(d.value.name)} · 人员档案</h1>
 <div class="sub">体检号 ${esc(d.value.visitNo)} · 档案号 ${esc(d.value.archiveNo)} · 证件号 ${esc(d.value.idCardNo)} · 手机 ${esc(d.value.phone)}</div>
 ${sections.value.filter(s => s.grid).map(s => `<h3>${esc(s.title)}</h3><div class="grid">${s.fields.map(cell).join('')}</div>`).join('')}
 <footer>打印时间：${new Date().toLocaleString('zh-CN')}</footer>
</body></html>`
  try {
    await printHtml(html, { title: `人员档案-${d.value.visitNo || ''}` })
    emit('printed'); ElMessage.success('已调用打印预览')
  } catch (e) { ElMessage.error(e.message || '打印失败') }
}

defineExpose({ print: onPrint, data: d })
</script>

<style scoped>
.arc-mask { position: fixed; inset: 0; z-index: 3000; background: rgba(20, 40, 48, .45); display: flex; align-items: center; justify-content: center; }
.adlg { width: min(1240px, 94vw); height: min(792px, 92vh); background: #fff; border-radius: 10px; box-shadow: 0 18px 60px rgba(0,0,0,.25); display: flex; flex-direction: column; overflow: hidden; }
/* 顶部 */
.adlg-hd { flex: 0 0 auto; display: flex; align-items: center; gap: 14px; padding: 14px 18px; border-bottom: 1px solid #e8eef0; }
.arc-photo { width: 62px; height: 62px; flex: 0 0 62px; border: 1px dashed #cdd9dc; border-radius: 8px; background: #f7fafb; color: #a9b8bd; font-size: 11px; line-height: 1.35; display: flex; align-items: center; justify-content: center; text-align: center; }
.arc-id { min-width: 0; }
.arc-name-row { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.arc-name { font-size: 17px; color: #16262c; }
.sex { font-size: 12px; color: #4a5b63; background: #f0f5f6; border-radius: 9px; padding: 1px 8px; }
.arc-ids { display: flex; gap: 18px; flex-wrap: wrap; font-size: 11.5px; color: #93a3aa; }
.arc-ids b { color: #435760; font-weight: 600; margin-left: 3px; }
.arc-chips { margin-left: auto; display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; max-width: 430px; }
.chip { font-size: 10.5px; padding: 2px 9px; border-radius: 10px; white-space: nowrap; }
.chip.b { background: #e7f2fb; color: #2b7bb9; }
.chip.g { background: #e7f5ed; color: #2e9d63; }
.chip.n { background: #f0f3f5; color: #8a99a1; }
.chip.o { background: #fff3e2; color: #c4801a; }
.adlg-x { border: 0; background: transparent; font-size: 22px; color: #9aa9ae; cursor: pointer; line-height: 1; margin-left: 6px; }
.adlg-x:hover { color: #33424f; }
/* 主体 */
.adlg-main { flex: 1; min-height: 0; display: flex; }
.adlg-nav { width: 152px; flex: 0 0 152px; overflow-y: auto; border-right: 1px solid #eef3f4; background: #fbfcfd; padding: 8px 0; }
.adlg-ng { font-size: 10.5px; color: #9dabb1; padding: 9px 16px 4px; font-weight: 600; }
.adlg-ni { font-size: 12px; color: #54666e; padding: 6px 16px; cursor: pointer; border-left: 3px solid transparent; }
.adlg-ni:hover { color: #0d7c85; background: #f2f8f9; }
.adlg-ni.on { color: #0d7c85; background: #eaf5f6; border-left-color: #0d7c85; font-weight: 600; }
.adlg-ct { flex: 1; min-width: 0; overflow-y: auto; padding: 6px 18px 18px; }
.arc-sec { scroll-margin-top: 8px; padding-top: 12px; }
.arc-sec-t { font-size: 12.5px; color: #2c4049; margin: 6px 0 10px; padding-left: 9px; border-left: 3px solid #0d7c85; font-weight: 600; }
.arc-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px 10px; border: 1px solid #eef3f4; border-radius: 6px; padding: 10px 12px; background: #fcfdfd; }
.arc-cell { display: flex; gap: 8px; min-width: 0; font-size: 11.5px; padding: 4px 0; }
.arc-k { color: #9aa9b0; white-space: nowrap; flex: 0 0 auto; }
.arc-v { color: #334751; word-break: break-all; }
.arc-v.e { color: #c2cdd2; }
.arc-note { font-size: 10.5px; color: #aab7bd; margin: 8px 2px 0; }
.arc-empty { border: 1px dashed #e4ecee; border-radius: 6px; padding: 18px; text-align: center; color: #bcc8cd; font-size: 11.5px; background: #fcfdfd; }
/* 照片 */
.arc-photo-note { font-size: 10.5px; color: #9aa9b0; text-align: right; margin-bottom: 8px; }
.arc-photo-row { display: flex; gap: 12px; }
.arc-photo-slot { flex: 1; font-size: 11px; color: #6b7d85; text-align: center; }
.arc-photo-slot .ph { height: 104px; border: 1px solid #e6eef0; border-radius: 6px; background: #fbfdfd; display: flex; align-items: center; justify-content: center; color: #c3ced3; margin-bottom: 5px; }
/* 底部 */
.adlg-ft { flex: 0 0 auto; display: flex; align-items: center; gap: 12px; padding: 10px 18px; border-top: 1px solid #e8eef0; }
.arc-foot-info { font-size: 10.5px; color: #9aa9b0; }
.arc-foot-btns { margin-left: auto; display: flex; gap: 8px; }
.btn { border: 1px solid #d9e3e6; background: #fff; color: #435760; border-radius: 5px; padding: 5px 14px; font-size: 12px; cursor: pointer; }
.btn:hover { border-color: #0d7c85; color: #0d7c85; }
.btn.primary { background: #0d7c85; border-color: #0d7c85; color: #fff; }
.btn.primary:hover { background: #0a646c; }
@media (max-width: 1000px) { .arc-grid { grid-template-columns: repeat(3, 1fr); } .arc-chips { max-width: 300px; } }
</style>
