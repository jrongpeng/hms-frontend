<template>
  <!--
    人员档案（抽屉式，右侧滑出）
    - 顶部：受检人照片 + 姓名性别年龄 + 体检号/档案号/证件号/手机 + 状态 chips
    - 中部：左侧分组导航（基础档案 / 体检档案 / 扩展信息 / 操作信息 / 健康档案），点锚点滚动定位
    - 右侧分区内容，四列取值网格；健康档案四张子表可维护（疾病史 / 手术史 / 家族史 / 家属关系）
    - 底部：登记人·登记日期·最近更新 + 【打印档案】【关闭】
    - 取数：inspectApi.detail(体检号) 补手机/单位/套餐/体检日期，inspectApi.health(体检号) 取健康档案，
            chiefDeskApi.results(体检号) 取身高/体重/血压/脉搏；没有来源的字段一律显示「—」，不造假数据
  -->
  <el-drawer
    v-model="open"
    :with-header="false"
    size="min(940px, 96%)"
    class="arc-drawer"
    append-to-body
  >
    <div class="adrw">
      <header class="adrw-h">
        <div class="adrw-ph">受检人<br />照片</div>
        <div class="adrw-id">
          <div class="adrw-nm">
            {{ arcRow.name || '—' }}
            <span class="sex">{{ sexText }}</span>
            <span class="sex g">{{ ageText }}</span>
          </div>
          <div class="adrw-meta">
            <span><i>体检号</i> {{ arcRow.no || '—' }}</span>
            <span><i>档案号</i> {{ archiveNo }}</span>
            <span><i>证件号</i> {{ idCardNo }}</span>
            <span><i>手机</i> {{ phone }}</span>
          </div>
          <div class="adrw-chips">
            <span v-for="(c, i) in chips" :key="i" class="chip" :class="c.cls">{{ c.text }}</span>
          </div>
        </div>
        <button class="adrw-x" title="关闭" @click="close">×</button>
      </header>

      <div class="adrw-b">
        <nav class="adrw-nav">
          <div class="adrw-ng">基础档案</div>
          <a :class="{ on: arcNav === 's-base' }" @click="scrollArc('s-base')">基本信息</a>
          <a :class="{ on: arcNav === 's-vital' }" @click="scrollArc('s-vital')">体征数据</a>
          <div class="adrw-ng">体检档案</div>
          <a :class="{ on: arcNav === 's-exam' }" @click="scrollArc('s-exam')">体检信息</a>
          <a :class="{ on: arcNav === 's-photo' }" @click="scrollArc('s-photo')">照片材料</a>
          <a :class="{ on: arcNav === 's-status' }" @click="scrollArc('s-status')">体检状态</a>
          <div class="adrw-ng">扩展信息</div>
          <a :class="{ on: arcNav === 's-unit' }" @click="scrollArc('s-unit')">单位信息</a>
          <a :class="{ on: arcNav === 's-occ' }" @click="scrollArc('s-occ')">职业病信息</a>
          <a :class="{ on: arcNav === 's-stu' }" @click="scrollArc('s-stu')">学生信息</a>
          <a :class="{ on: arcNav === 's-abroad' }" @click="scrollArc('s-abroad')">出入境信息</a>
          <div class="adrw-ng">操作信息</div>
          <a :class="{ on: arcNav === 's-ops' }" @click="scrollArc('s-ops')">操作信息</a>
          <div class="adrw-ng">健康档案</div>
          <a :class="{ on: arcNav === 's-disease' }" @click="scrollArc('s-disease')">疾病史</a>
          <a :class="{ on: arcNav === 's-surgery' }" @click="scrollArc('s-surgery')">手术史</a>
          <a :class="{ on: arcNav === 's-family' }" @click="scrollArc('s-family')">家族史</a>
          <a :class="{ on: arcNav === 's-relation' }" @click="scrollArc('s-relation')">家属关系</a>
          <a :class="{ on: arcNav === 's-history' }" @click="scrollArc('s-history')">历次体检记录</a>
          <a :class="{ on: arcNav === 's-follow' }" @click="scrollArc('s-follow')">随访记录</a>
        </nav>

        <div ref="arcBody" class="adrw-c" @scroll="onArcScroll">
          <section id="s-base" class="sec">
            <div class="sec-h"><b>基本信息</b></div>
            <div class="kv">
              <div v-for="p in arcBase" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
            </div>
          </section>

          <section id="s-vital" class="sec">
            <div class="sec-h"><b>体征数据</b></div>
            <div class="kv">
              <div v-for="p in arcVital" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
              <div class="kv-i full"><i>说明</i><b class="e">体征数据来自本次体检检中采集，未采集时显示为空</b></div>
            </div>
          </section>

          <section id="s-exam" class="sec">
            <div class="sec-h"><b>体检信息</b></div>
            <div class="kv">
              <div v-for="p in arcExam" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
            </div>
          </section>

          <section id="s-photo" class="sec">
            <div class="sec-h"><b>照片材料</b><em>点击可查看大图</em></div>
            <div class="ph-row">
              <div v-for="n in PHOTOS" :key="n" class="ph-c">
                <div class="ph-b">暂无</div><span>{{ n }}</span>
              </div>
            </div>
          </section>

          <section id="s-status" class="sec">
            <div class="sec-h"><b>体检状态</b></div>
            <div class="kv">
              <div v-for="p in arcStatus" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
            </div>
          </section>

          <section id="s-unit" class="sec">
            <div class="sec-h"><b>单位信息</b></div>
            <div class="kv">
              <div v-for="p in arcUnit" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
            </div>
          </section>

          <section id="s-occ" class="sec">
            <div class="sec-h"><b>职业病信息</b></div>
            <div class="kv">
              <div v-for="p in arcOcc" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
            </div>
          </section>

          <section id="s-stu" class="sec">
            <div class="sec-h"><b>学生信息</b></div>
            <div class="kv">
              <div v-for="p in arcStu" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
            </div>
          </section>

          <section id="s-abroad" class="sec">
            <div class="sec-h"><b>出入境信息</b></div>
            <div class="kv">
              <div v-for="p in arcAbroad" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
            </div>
          </section>

          <section id="s-ops" class="sec">
            <div class="sec-h"><b>操作信息</b></div>
            <div class="kv">
              <div v-for="p in arcOps" :key="p[0]" class="kv-i">
                <i>{{ p[0] }}</i><b :class="{ e: isEmpty(p[1]) }">{{ val(p[1]) }}</b>
              </div>
            </div>
          </section>

          <section v-for="k in HT_KEYS" :id="'s-' + k" :key="k" class="sec">
            <div class="sec-h">
              <b>{{ HT[k].title }}</b><em>共 {{ HT[k].rows.length }} 条</em>
              <button class="addb" @click="openHt(k)">＋ 新增</button>
            </div>
            <table class="mtab hasop">
              <thead>
                <tr><th v-for="f in HT[k].fields" :key="f">{{ f }}</th><th class="op">操作</th></tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in HT[k].rows" :key="i">
                  <td v-for="(f, ci) in HT[k].fields" :key="ci"><span :class="{ e: isEmpty(r[ci]) }">{{ val(r[ci]) }}</span></td>
                  <td class="op">
                    <button class="lbtn" @click="openHt(k, i)">编辑</button>
                    <button class="lbtn del" @click="delHt(k, i)">删除</button>
                  </td>
                </tr>
                <tr v-if="!HT[k].rows.length" class="empty">
                  <td :colspan="HT[k].fields.length + 1">暂无记录，点右上角「新增」添加</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section id="s-history" class="sec">
            <div class="sec-h"><b>历次体检记录</b><em>共 {{ arcHistory.length }} 条</em></div>
            <table class="mtab hasop">
              <thead><tr><th>体检日期</th><th>套餐名称</th><th>总检结论</th><th>总检医生</th><th>报告状态</th><th class="op">操作</th></tr></thead>
              <tbody>
                <tr v-for="(r, i) in arcHistory" :key="i">
                  <td>{{ r[0] }}</td><td>{{ r[1] }}</td><td>{{ r[2] }}</td><td>{{ r[3] }}</td><td>{{ r[4] }}</td>
                  <td class="op"><button class="lbtn" @click="tip('查看体检报告：' + r[0] + ' ' + r[1])">查看</button></td>
                </tr>
                <tr v-if="!arcHistory.length" class="empty"><td colspan="6">暂无历次体检记录</td></tr>
              </tbody>
            </table>
          </section>

          <section id="s-follow" class="sec">
            <div class="sec-h"><b>随访记录</b><em>共 {{ arcFollow.length }} 条</em></div>
            <table class="mtab hasop">
              <thead><tr><th>随访日期</th><th>随访方式</th><th>随访结果</th><th>随访人</th><th class="op">操作</th></tr></thead>
              <tbody>
                <tr v-for="(r, i) in arcFollow" :key="i">
                  <td>{{ r[0] }}</td><td>{{ r[1] }}</td><td>{{ r[2] }}</td><td>{{ r[3] }}</td>
                  <td class="op"><button class="lbtn" @click="tip('查看随访记录：' + r[0] + ' ' + r[2])">查看</button></td>
                </tr>
                <tr v-if="!arcFollow.length" class="empty"><td colspan="5">暂无随访记录</td></tr>
              </tbody>
            </table>
          </section>
        </div>
      </div>

      <footer class="adrw-f">
        <div class="who">登记人员 <b>{{ arcOpsMap['登记人员'] }}</b> · 登记日期 <b>{{ arcOpsMap['登记日期'] }}</b> · 最近更新 <b>{{ arcOpsMap['最近更新'] }}</b></div>
        <div class="right">
          <button class="btn sm" @click="onPrint">打印档案</button>
          <button class="btn sm primary" @click="close">关闭</button>
        </div>
      </footer>
    </div>
  </el-drawer>

  <!-- 健康档案：新增 / 编辑 -->
  <div v-if="htEdit.open" class="ht-mask" @click.self="htEdit.open = false">
    <div class="ht-box">
      <div class="ht-box-h">
        <b>{{ htEdit.title }}</b>
        <button class="ht-x" @click="htEdit.open = false">✕</button>
      </div>
      <div class="ht-form">
        <label v-for="(f, i) in htEdit.fields" :key="f" class="ht-fld">
          <span>{{ f }}</span>
          <input v-model="htEdit.vals[i]" :placeholder="'请输入' + f" />
        </label>
      </div>
      <div class="ht-box-f">
        <button class="btn sm" @click="htEdit.open = false">取消</button>
        <button class="btn sm primary" @click="saveHt">确定</button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 人员档案抽屉（可复用）
 * - v-model 控制显隐；row 传列表行：{ no/visitNo, name, sex/gender, age, pkgName/packageName, unit/companyName, ... }
 * - 打开时按体检号拉 detail + health + results，字段有值就显示、没值显示「—」
 */
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { inspectApi, tryApi } from '@/utils/page1'
import { chiefDeskApi } from '@/api'
import { printHtml } from '@/utils/print'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  row: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue'])

const arcBody = ref(null)
const arcNav = ref('s-base')
const detail = ref({})
const vital = ref({})
let arcPinUntil = 0

const arcRow = computed(() => props.row || {})
const order = computed(() => detail.value.order || {})
const open = computed({
  get: () => props.modelValue,
  set: (v) => { if (!v) close() }
})

function close() { emit('update:modelValue', false) }
function tip(msg) { ElMessage.info(msg) }
function isEmpty(v) { return v === '' || v === null || v === undefined || v === '—' }
function val(v) { return isEmpty(v) ? '—' : String(v) }

/* ---------- 抬头信息 ---------- */
const sexText = computed(() => {
  const s = arcRow.value.sex || detail.value.sex || arcRow.value.gender
  if (s === '1' || s === '男') return '男'
  if (s === '2' || s === '女') return '女'
  return s || '—'
})
const ageText = computed(() => {
  const a = arcRow.value.age ?? detail.value.age
  if (a === '' || a === null || a === undefined) return '—'
  return /岁/.test(String(a)) ? String(a) : `${a} 岁`
})
const phone = computed(() => detail.value.phone || arcRow.value.phone || '—')
const archiveNo = computed(() => detail.value.archiveNo || arcRow.value.archiveNo || '—')
const idCardNo = computed(() => detail.value.idCardNo || arcRow.value.idCardNo || '—')

const chips = computed(() => {
  const list = []
  const cls = arcRow.value.cls || arcRow.value.examTypeName || detail.value.examType || '健康体检'
  list.push({ text: cls, cls: 'b' })
  const st = arcRow.value.statusText || arcRow.value.generalStatusText || detail.value.personStatus
  if (st) list.push({ text: String(st), cls: String(st).indexOf('待') === 0 ? 'o' : 'g' })
  const rep = arcRow.value.reportStatus
  if (rep) list.push({ text: String(rep), cls: String(rep).indexOf('未') >= 0 ? 'n' : 'g' })
  return list
})

/* ---------- 各分区取值 ---------- */
const PHOTOS = ['前台照片', '样本确认照片', '收导检单照片', '婚孕检照片', '领取报告签字']
const unitName = computed(() => detail.value.unit || arcRow.value.unit || arcRow.value.companyName ||
  String(arcRow.value.contract || '').replace(/【.*$/, '') || '')

const arcBase = computed(() => [
  ['姓名', arcRow.value.name || detail.value.name], ['性别', sexText.value], ['年龄', ageText.value],
  ['出生日期', detail.value.birthday], ['证件类型', detail.value.idTypeName || (idCardNo.value !== '—' ? '居民身份证' : '')],
  ['证件号码', idCardNo.value], ['手机号', phone.value], ['国籍', detail.value.nationality || '中国'],
  ['民族', detail.value.nation], ['婚姻状况', detail.value.marriage], ['文化程度', detail.value.culture],
  ['职业', detail.value.occupation], ['户籍类别', detail.value.residenceType], ['户籍地址', detail.value.residenceAddress],
  ['工作单位', unitName.value], ['用户等级', detail.value.userLevel], ['家庭住址', detail.value.homeAddress],
  ['介绍人', detail.value.introducer], ['备注', detail.value.remark], ['体检类别', arcRow.value.cls || arcRow.value.examTypeName || '健康体检']
])

const arcVital = computed(() => [
  ['身高', detail.value.height || vital.value.height], ['体重', detail.value.weight || vital.value.weight],
  ['心率', detail.value.pulse || vital.value.pulse],
  ['收缩压', detail.value.sbp || vital.value.sbp], ['舒张压', detail.value.dbp || vital.value.dbp]
])

const arcExam = computed(() => [
  ['体检号', arcRow.value.no || detail.value.no],
  ['体检日期', detail.value.exam_date || detail.value.examDate || order.value.registerDate],
  ['登记类型', detail.value.regType], ['体检方式', detail.value.examWay],
  ['单位套餐名称', order.value.pkgName || arcRow.value.pkgName || arcRow.value.packageName],
  ['合同名称', detail.value.contractName || arcRow.value.contract],
  ['是否定额', detail.value.fixedFlag], ['定额金额', detail.value.fixedAmount],
  ['被代检体检号', detail.value.proxyNo], ['代检金额', detail.value.proxyAmount],
  ['复检号', detail.value.recheckNo], ['档案号', archiveNo.value]
])

const arcStatus = computed(() => [
  ['体检状态', detail.value.personStatus || arcRow.value.statusText || arcRow.value.generalStatusText],
  ['总检状态', arcRow.value.generalStatusText || arcRow.value.statusText],
  ['上传状态', detail.value.uploadStatus], ['报告状态', arcRow.value.reportStatus],
  ['证件状态', detail.value.idStatus], ['被代检', detail.value.proxyFlag],
  ['延检状态', detail.value.delayFlag], ['挂账状态', detail.value.creditFlag],
  ['冻结状态', detail.value.freezeFlag],
  ['个人结算状态', order.value.total_paid != null ? (Number(order.value.total_paid) > 0 ? '已结算' : '未结算') : ''],
  ['单位结算状态', detail.value.unitSettleStatus], ['接种状态', detail.value.vaccineStatus],
  ['转卡状态', detail.value.cardStatus], ['分配状态', detail.value.assignStatus],
  ['有无体检结果', (detail.value.combos || []).length ? '有' : ''], ['排队号', detail.value.queueNo],
  ['HIS建档就诊卡号', detail.value.hisCardNo], ['互认标记', detail.value.mutualFlag]
])

const arcUnit = computed(() => [
  ['单位名称', unitName.value], ['单位合同名称', detail.value.contractName || arcRow.value.contract],
  ['社会信用代码', detail.value.creditCode], ['部门', detail.value.dept], ['工号', detail.value.jobNo]
])

const arcOcc = computed(() => [
  ['工种', detail.value.workType], ['总工龄', detail.value.totalSeniority],
  ['接害工龄', detail.value.hazardSeniority], ['开始接害日期', detail.value.hazardStartDate]
])

const arcStu = computed(() => [
  ['学年', detail.value.schoolYear], ['学校名称', detail.value.schoolName], ['年级', detail.value.grade],
  ['班级', detail.value.className], ['生源', detail.value.studentSource], ['学籍证号', detail.value.studentNo],
  ['专业', detail.value.major], ['是否住校', detail.value.inSchool]
])

const arcAbroad = computed(() => [
  ['出入境类型', detail.value.abroadType], ['起始国家', detail.value.fromCountry],
  ['前往国家', detail.value.toCountry], ['人员类别', detail.value.abroadPersonType]
])

const opsList = computed(() => [
  ['登记人员', detail.value.registrar], ['登记日期', detail.value.regTime],
  ['预检日期', detail.value.preExamDate], ['体检日期', detail.value.exam_date || detail.value.examDate],
  ['预备总检人员', detail.value.preChiefBy], ['预备总检日期', detail.value.preChiefTime],
  ['撤销预备总检人员', detail.value.cancelPreChiefBy], ['撤销预备总检日期', detail.value.cancelPreChiefTime],
  ['强制科室结束人员', detail.value.forceFinishBy], ['强制科室结束日期', detail.value.forceFinishTime]
])
const arcOps = computed(() => {
  const rows = opsList.value.map((x) => [x[0], x[1]])
  rows.push(['最近更新', detail.value.updateTime])
  return rows
})
const arcOpsMap = computed(() => {
  const m = {}
  arcOps.value.forEach((x) => { m[x[0]] = val(x[1]) })
  return m
})

/* ---------- 历次体检 / 随访（暂无数据源，留空给后续接） ---------- */
const arcHistory = computed(() => detail.value.history || [])
const arcFollow = computed(() => detail.value.followUps || [])

/* ---------- 健康档案（疾病史/手术史/家族史/家属关系） ---------- */
const HT = reactive({
  disease: { title: '疾病史', fields: ['疾病名称', '确诊日期', '当前状态', '备注'], rows: [], ids: [] },
  surgery: { title: '手术史', fields: ['手术名称', '手术日期', '医院', '备注'], rows: [], ids: [] },
  family: { title: '家族史', fields: ['亲属关系', '疾病名称', '是否健在', '备注'], rows: [], ids: [] },
  relation: { title: '家属关系', fields: ['关系', '姓名', '联系电话', '备注'], rows: [], ids: [] }
})
const HT_KEYS = ['disease', 'surgery', 'family', 'relation']
const htEdit = reactive({ open: false, key: '', idx: -1, title: '', fields: [], vals: [] })

function resetHT() {
  HT_KEYS.forEach((k) => { HT[k].rows = []; HT[k].ids = [] })
}
async function loadHealth(no) {
  if (!no) return
  const d = await tryApi(inspectApi.health(no), null)
  if (!d) return
  HT_KEYS.forEach((k) => {
    const list = d[k] || []
    HT[k].rows = list.map((x) => [x.n1 || '', x.n2 || '', x.n3 || '', x.n4 || ''])
    HT[k].ids = list.map((x) => String(x.id || ''))
  })
}
function openHt(key, idx) {
  const t = HT[key]
  htEdit.key = key
  htEdit.idx = typeof idx === 'number' ? idx : -1
  htEdit.fields = t.fields.slice()
  htEdit.vals = t.fields.map((f, i) => (htEdit.idx >= 0 ? t.rows[htEdit.idx][i] || '' : ''))
  htEdit.title = (htEdit.idx >= 0 ? '编辑' : '新增') + t.title
  htEdit.open = true
}
async function saveHt() {
  const t = HT[htEdit.key]
  if (!String(htEdit.vals[0] || '').trim() && htEdit.key !== 'family' && htEdit.key !== 'relation') {
    ElMessage.warning('请填写' + t.fields[0]); return
  }
  const vals = htEdit.vals.map((v) => String(v || '').trim())
  const no = arcRow.value.no || detail.value.no
  if (no) {
    try {
      await inspectApi.healthSave({
        no,
        key: htEdit.key,
        id: htEdit.idx >= 0 ? (t.ids[htEdit.idx] || '') : '',
        vals
      })
      await loadHealth(no)
      htEdit.open = false
      ElMessage.success(htEdit.idx >= 0 ? '已保存修改' : `已新增 1 条${t.title}记录`)
      return
    } catch (e) {
      ElMessage.error(e.message || '保存失败')
      return
    }
  }
  if (htEdit.idx >= 0) t.rows[htEdit.idx] = vals
  else { t.rows.push(vals); t.ids.push('') }
  htEdit.open = false
  ElMessage.success('已保存')
}
async function delHt(key, idx) {
  const t = HT[key]
  const nm = t.rows[idx][0] || '该记录'
  const no = arcRow.value.no || detail.value.no
  if (no) {
    try {
      await inspectApi.healthDelete({ key, id: t.ids[idx] })
      await loadHealth(no)
      ElMessage.success(`已删除「${nm}」`)
      return
    } catch (e) {
      ElMessage.error(e.message || '删除失败')
      return
    }
  }
  t.rows.splice(idx, 1)
  t.ids.splice(idx, 1)
  ElMessage.success(`已删除「${nm}」`)
}

/* ---------- 导航锚点 ---------- */
function onArcScroll() {
  const box = arcBody.value
  if (!box || Date.now() < arcPinUntil) return
  const secs = [...box.querySelectorAll('.sec')]
  const atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 6
  let cur = secs[0] ? secs[0].id : 's-base'
  const base = box.getBoundingClientRect().top
  secs.forEach((s) => { if (s.getBoundingClientRect().top - base <= 24) cur = s.id })
  if (atBottom && secs.length) cur = secs[secs.length - 1].id
  arcNav.value = cur
}
function scrollArc(id) {
  arcNav.value = id
  arcPinUntil = Date.now() + 700
  const box = arcBody.value
  const el = box && box.querySelector('#' + id)
  if (box && el) {
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 6
    box.scrollTop = top
  }
}

/* ---------- 体征：取本次体检结果里的身高/体重/血压/脉搏 ---------- */
async function loadVital(no) {
  if (!no) return
  const rows = await tryApi(chiefDeskApi.results(no), [])
  if (!Array.isArray(rows) || !rows.length) return
  const norm = rows.map((r) => ({ n: String(r.itemName || '').replace(/\s/g, ''), v: String(r.rawText ?? '').trim() }))
  // 只认纯数值：结果里可能出现「阴性 / 未见异常」这类文字结论，不能当体征值显示
  const num = (v) => (/^\d+(\.\d+)?$/.test(v) ? v : '')
  const find = (pred) => { const h = norm.find((x) => pred(x.n) && num(x.v)); return h ? num(h.v) : '' }
  vital.value = {
    height: find((n) => n.includes('身高')),
    weight: find((n) => n.includes('体重') && !/指数|BMI/i.test(n)),
    sbp: find((n) => n.includes('收缩压')),
    dbp: find((n) => n.includes('舒张压')),
    pulse: find((n) => n.includes('脉搏') || n.includes('心率'))
  }
}

/* ---------- 打开：拉取详情 + 健康档案 ---------- */
let lastLoad = { no: '', at: 0 }
async function loadAll(no) {
  const key = String(no || '')
  // v-model 打开与受检人变化可能在同一 tick 各触发一次，同一个人不重复请求
  if (key && lastLoad.no === key && Date.now() - lastLoad.at < 800) return
  lastLoad = { no: key, at: Date.now() }
  detail.value = {}
  vital.value = {}
  resetHT()
  arcNav.value = 's-base'
  nextTick(() => { if (arcBody.value) arcBody.value.scrollTop = 0 })
  if (!key) return
  const d = await tryApi(inspectApi.detail(key), null)
  if (d) detail.value = d
  loadHealth(key)
  loadVital(key)
}
watch(() => props.modelValue, (v) => {
  if (v) loadAll(arcRow.value.no || arcRow.value.visitNo)
})
// 抽屉已打开时切换了受检人（例如科室体检1 连点不同人），按新的体检号重新取数
watch(() => arcRow.value.no || arcRow.value.visitNo, (no) => {
  if (props.modelValue && no) loadAll(no)
})

/* ---------- 打印档案 ---------- */
async function onPrint() {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const grid = (title, list) => `<h3>${esc(title)}</h3><div class="grid">${list
    .map((p) => `<div class="cell"><span class="k">${esc(p[0])}</span><span class="v">${esc(val(p[1]))}</span></div>`).join('')}</div>`
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>人员档案</title>
<style>
 *{box-sizing:border-box}body{font-family:-apple-system,"Microsoft YaHei",sans-serif;color:#1f2329;padding:24px 32px}
 h1{font-size:18px;margin:0 0 4px}.sub{font-size:12px;color:#8a97a6;margin-bottom:14px}
 h3{font-size:13px;margin:14px 0 6px;padding-left:8px;border-left:3px solid #1a73e8;color:#3a4a5c}
 .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 14px}
 .cell{display:flex;gap:8px;font-size:12px}.k{color:#98a6b2;white-space:nowrap}.v{color:#33424f}
 footer{margin-top:20px;font-size:11px;color:#aeb9c6;text-align:right}
 @media print{body{padding:0}}
</style></head><body>
 <h1>${esc(arcRow.value.name || detail.value.name || '')} · 人员档案</h1>
 <div class="sub">体检号 ${esc(arcRow.value.no || '—')} · 档案号 ${esc(archiveNo.value)} · 证件号 ${esc(idCardNo.value)} · 手机 ${esc(phone.value)}</div>
 ${grid('基本信息', arcBase.value)}
 ${grid('体征数据', arcVital.value)}
 ${grid('体检信息', arcExam.value)}
 ${grid('体检状态', arcStatus.value)}
 ${grid('单位信息', arcUnit.value)}
 ${grid('操作信息', arcOps.value)}
 <footer>打印时间：${new Date().toLocaleString('zh-CN')}</footer>
</body></html>`
  try {
    await printHtml(html, { title: `人员档案-${arcRow.value.no || ''}` })
    ElMessage.success('已调用打印预览')
  } catch (e) {
    ElMessage.error(e.message || '打印失败')
  }
}

defineExpose({ print: onPrint })
</script>

<style scoped>
/*
  抽屉版式：右侧滑出，宽 min(940px,96%)，内部固定「抬头 / 导航+内容 / 页脚」三段。
  主题变量挂在 .adrw 上，避免依赖页面根节点的变量作用域。
*/
.adrw {
  --pri: #1a73e8; --pri-soft: #eef5ff; --pri-dark: #1765d0;
  --red: #e5484d; --green: #0f9d58;
  --txt: #1f2329; --txt2: #55606e; --txt3: #8f959e;
  --bd: #dde2e8; --bd-light: #eef1f5; --head: #fafbfd;
  display: flex; flex-direction: column; height: 100%; min-height: 0; background: #fff;
}
.adrw-h { flex: none; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-bottom: 1px solid var(--bd-light); background: linear-gradient(180deg, #fbfdff, #fff); }
.adrw-ph { width: 54px; height: 66px; flex: none; border-radius: 7px; border: 1px dashed #d5dbe4; background: #f7f9fc; display: flex; align-items: center; justify-content: center; color: #b3bac4; font-size: 10.5px; line-height: 1.4; text-align: center; }
.adrw-id { flex: 1; min-width: 0; }
.adrw-nm { display: flex; align-items: center; gap: 8px; font-size: 15.5px; font-weight: 600; color: var(--txt); line-height: 1.3; }
.adrw-nm .sex { font-size: 11px; font-weight: 500; color: var(--pri); background: var(--pri-soft); border-radius: 4px; padding: 1px 6px; }
.adrw-nm .sex.g { background: #f4f6f9; color: #6b7280; }
.adrw-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 14px; margin-top: 5px; font-size: 12px; color: var(--txt2); }
.adrw-meta i { font-style: normal; color: var(--txt3); margin-right: 4px; }
.adrw-chips { display: flex; align-items: center; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
.adrw-chips .chip { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border-radius: 11px; font-size: 11px; border: 1px solid transparent; white-space: nowrap; }
.adrw-chips .chip.b { background: #eef5ff; color: #1a73e8; border-color: #d8e6fd; }
.adrw-chips .chip.g { background: #eaf7ef; color: #0f8a4d; border-color: #cfead9; }
.adrw-chips .chip.o { background: #fff5e6; color: #b25e09; border-color: #ffe3bf; }
.adrw-chips .chip.n { background: #f4f6f9; color: #6b7280; border-color: #e6eaf0; }
.adrw-x { flex: none; width: 28px; height: 28px; border: 0; background: none; border-radius: 6px; cursor: pointer; color: #98a2b3; font-size: 19px; line-height: 1; }
.adrw-x:hover { background: #f2f4f7; color: #475467; }
.adrw-b { flex: 1; min-height: 0; display: flex; }
.adrw-nav { width: 132px; flex: none; border-right: 1px solid var(--bd-light); background: #fbfcfe; padding: 5px; overflow: auto; }
.adrw-ng { font-size: 10.5px; color: var(--txt3); letter-spacing: .4px; padding: 8px 8px 3px; }
.adrw-nav a { display: block; padding: 6px 8px; border-radius: 6px; font-size: 12px; color: var(--txt2); cursor: pointer; text-decoration: none; white-space: nowrap; }
.adrw-nav a:hover { background: #f1f5fb; color: var(--txt); }
.adrw-nav a.on { background: var(--pri-soft); color: var(--pri); font-weight: 500; }
.adrw-c { position: relative; flex: 1; min-width: 0; overflow: auto; padding: 10px 12px 18px; background: #f6f8fb; }
.adrw-c .sec { padding: 0; margin-bottom: 10px; overflow: hidden; }
.sec { background: #fff; border: 1px solid var(--bd-light); border-radius: 9px; }
.sec-h { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 11px; border-bottom: 1px solid var(--bd-light); background: #fcfdff; }
.sec-h::before { content: ''; width: 3px; height: 13px; border-radius: 2px; background: var(--pri); flex: none; }
.sec-h b { font-size: 12.5px; font-weight: 600; color: var(--txt); }
.sec-h em { margin-left: auto; font-style: normal; font-size: 11.5px; color: var(--txt3); }
.sec-h .addb { margin-left: 8px; }
/* 列宽自适应：抽屉宽（≥940）时四列，窄屏（手机 / 半屏）时自动降到三列、两列，值不再被裁成省略号 */
.kv { display: grid; grid-template-columns: repeat(auto-fit, minmax(186px, 1fr)); }
.kv-i { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 7px 11px; border-bottom: 1px solid #f2f5f9; border-right: 1px solid #f2f5f9; }
.kv-i i { font-style: normal; flex: none; width: 82px; white-space: nowrap; font-size: 11.5px; line-height: 19px; color: var(--txt3); }
.kv-i b { font-weight: 400; font-size: 12.5px; line-height: 19px; color: var(--txt); min-width: 0; overflow-wrap: anywhere; }
.kv-i b.e { color: #c2c8d2; }
.kv-i.full { grid-column: 1 / -1; border-right: 0; }
.ph-row { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; padding: 12px; }
.ph-c { text-align: center; }
.ph-b { height: 84px; border: 1px dashed #d9dee7; border-radius: 6px; background: #fafbfd; display: flex; align-items: center; justify-content: center; color: #bcc3cd; font-size: 11.5px; }
.ph-c span { display: block; margin-top: 5px; font-size: 11px; color: var(--txt3); }
.mtab { width: 100%; border-collapse: collapse; font-size: 12px; table-layout: fixed; }
.mtab th { background: #fafbfd; color: var(--txt3); font-weight: 500; font-size: 11.5px; text-align: left; padding: 7px 11px; border-bottom: 1px solid var(--bd-light); white-space: nowrap; }
.mtab td { padding: 8px 11px; border-bottom: 1px solid #f2f5f9; color: var(--txt); }
.mtab tr:last-child td { border-bottom: 0; }
.mtab tr.empty td { color: var(--txt3); text-align: center; padding: 16px; }
.mtab td .e { color: #c2c8d2; }
.mtab .op { width: 96px; text-align: right; }
.adrw-f { flex: none; display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 14px; border-top: 1px solid var(--bd-light); background: #fbfcfe; }
.adrw-f .who { font-size: 11.5px; color: var(--txt3); }
.adrw-f .who b { color: var(--txt2); font-weight: 500; }
.adrw-f .right { margin-left: auto; display: flex; gap: 8px; }
.addb { flex: none; height: 22px; padding: 0 8px; border: 1px solid #cfe0fb; border-radius: 5px; background: #f4f9ff; color: var(--pri); font-size: 11.5px; font-family: inherit; cursor: pointer; }
.addb:hover { background: #e8f2ff; }
.lbtn { border: 0; background: none; color: var(--pri); font-size: 11.5px; font-family: inherit; cursor: pointer; padding: 2px 4px; border-radius: 4px; }
.lbtn:hover { background: var(--pri-soft); }
.lbtn.del { color: var(--red); }
.lbtn.del:hover { background: #fef2f2; }
.btn { border: 1px solid var(--bd); background: #fff; color: var(--txt2); border-radius: 6px; padding: 5px 12px; font-size: 12px; font-family: inherit; cursor: pointer; }
.btn:hover { border-color: #c7d4e6; background: #f8fafd; color: var(--txt); }
.btn.primary { background: var(--pri); border-color: var(--pri); color: #fff; }
.btn.primary:hover { background: var(--pri-dark); border-color: var(--pri-dark); color: #fff; }
.btn.sm { height: 28px; padding: 0 12px; }

/* 健康档案编辑浮层：输入框沿用全站浮动标签（标签常驻压在输入框上边框线上，框内保留占位提示） */
.ht-mask {
  --pri: #1a73e8; --txt: #1f2329; --txt3: #8f959e; --bd: #dde2e8; --bd-light: #eef1f5; --head: #fafbfd;
  position: fixed; inset: 0; z-index: 4000; background: rgba(20, 28, 42, .3);
  display: flex; align-items: center; justify-content: center;
}
.ht-box { width: 420px; background: #fff; border-radius: 10px; box-shadow: 0 20px 60px rgba(15, 23, 42, .28); overflow: hidden; }
.ht-box-h { display: flex; align-items: center; height: 44px; padding: 0 8px 0 14px; border-bottom: 1px solid var(--bd-light); }
.ht-box-h b { font-size: 13.5px; font-weight: 600; }
.ht-x { margin-left: auto; width: 26px; height: 26px; border: 0; background: none; color: var(--txt3); font-size: 14px; border-radius: 5px; cursor: pointer; }
.ht-x:hover { background: #f1f3f7; color: var(--txt); }
.ht-form { display: grid; grid-template-columns: 1fr; gap: 14px; padding: 18px 14px 14px; }
.ht-fld { position: relative; display: block; }
.ht-fld span {
  position: absolute; top: -7px; left: 9px; z-index: 1;
  padding: 1px 5px; border-radius: 3px; background: #fff;
  font-size: 10.5px; font-weight: 600; line-height: 1.2; color: var(--pri);
  pointer-events: none;
}
.ht-fld input {
  width: 100%; height: 36px; border: 1px solid var(--bd); border-radius: 6px;
  padding: 0 9px; font-size: 12.5px; font-family: inherit; color: var(--txt); outline: none; background: #fff;
}
.ht-fld input::placeholder { color: #b3bac4; }
.ht-fld input:focus { border-color: var(--pri); box-shadow: 0 0 0 2px rgba(26, 115, 232, .12); }
.ht-box-f { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--bd-light); background: var(--head); }
</style>

<style>
/* el-drawer 的内壳由 Element Plus 生成，需用非 scoped 规则按类名兜住：去掉默认内边距，让内容区自己撑满 */
.arc-drawer .el-drawer__body { padding: 0; height: 100%; overflow: hidden; }
.arc-drawer .el-drawer__header { display: none; }
</style>
