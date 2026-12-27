<template>
  <div class="page">
<!-- 登记标签页 -->
    <el-tabs v-model="regTab" class="reg-tabs" @tab-change="onRegTabChange">
      <el-tab-pane label="个人登记" name="PERSON">
        <div class="tab-note">个人自费体检：以个人身份建档，工作单位与部门为选填，报告默认自取。</div>
      </el-tab-pane>
      <el-tab-pane label="单位人员登记" name="GROUP">
        <div class="tab-note">团体/单位人员：按合同套餐登记，工作单位、部门与合同套餐为关键关联信息，支持名单人员带入。</div>
      </el-tab-pane>
    </el-tabs>
<el-row :gutter="14">
      <!-- 左侧：一 / 二 / 三 三个信息框 -->
      <el-col :span="16">
        <el-form ref="formRef" :model="form" :rules="rules" label-width="120px" class="reg-form">
          <div v-for="g in groups" :key="g.key" class="page-card group-card">
            <div class="group-head">
              <div class="group-title">{{ g.title }}
                <span class="text-muted">{{ g.reqFields.length }} 项必填 · 带 <b class="req">*</b> 为参数配置的必填项</span>
              </div>
              <div class="group-tools">
                <!-- V4：身份读取并入基本信息；读卡 / 清空按钮在证件号码框后 -->
                <template v-if="g.key === 'basic'">
                  <el-select v-model="readMode" size="small" style="width:126px">
                    <el-option label="身份证读取" value="IDCARD" />
                    <el-option label="市民卡" value="CITIZEN" />
                  </el-select>
                  <el-tag size="small" :type="cardState.includes('已读取') ? 'success' : 'info'" effect="plain">{{ cardState }}</el-tag>
                  <el-button size="small" @click="photoInput?.click()">照片采集</el-button>
                </template>
                <el-button link type="primary" size="small" @click="toggleGroup(g.key)">
                  {{ expanded[g.key] ? '收起非必填项' : `展开非必填项（${g.optFields.length}）` }}
                </el-button>
              </div>
            </div>
<!-- V4：照片采集并入个人信息一栏 -->
            <div v-if="g.key === 'basic'" class="photo-inline">
              <div class="photo-box">
                <img v-if="photoUrl" :src="photoUrl" alt="证件照" />
                <span v-else class="photo-empty">证件照</span>
              </div>
              <div class="photo-btns">
                <input ref="photoInput" type="file" accept="image/*" style="display:none" @change="onPhotoChange" />
                <el-button size="small" @click="photoInput?.click()">拍照 / 上传</el-button>
                <el-button size="small" @click="clearPhoto">清除</el-button>
                <div class="text-muted mt8">预测时间 {{ predictDate }}</div>
              </div>
            </div>
<!-- 一列显示；年龄、性别等短数值字段并排 -->
            <el-row :gutter="10">
              <el-col v-for="f in visibleFields(g)" :key="f.prop" :span="isShort(f.prop) ? 12 : 24">
                <el-form-item :label="f.label" :prop="f.prop" :required="isRequired(f.prop)" :error="fieldErrors[f.prop]">
                  <!-- 证件号码：读卡 / 清空 紧跟输入框 -->
                  <el-input v-if="f.prop === 'idCard'" v-model="form.idCard" placeholder="请输入证件号码">
                    <template #append>
                      <el-button @click="readCard">读卡</el-button>
                      <el-button @click="clearCard">清空</el-button>
                    </template>
                  </el-input>
                  <!-- 姓名：带历史档案查询 -->
                  <el-input v-else-if="f.type === 'name'" v-model="form.name" placeholder="请输入姓名（支持读卡自动填充）">
                    <template #append><el-button @click="queryByName">查询</el-button></template>
                  </el-input>
                  <!-- 体检类型：后端字典，切换联动扩展字段与报告模板 -->
                  <el-select v-else-if="f.type === 'examType'" v-model="form.examType" style="width:100%" @change="onExamTypeChange">
                    <el-option v-for="t in examTypes" :key="t.itemCode" :label="t.itemName" :value="t.itemCode" />
                  </el-select>
                  <!-- 年龄：数字 + 岁/月 -->
                  <div v-else-if="f.type === 'age'" class="inline-controls">
                    <el-input-number v-model="form.age" :min="0" :max="150" :controls="false" style="width:58%" placeholder="年龄" />
                    <el-select v-model="form.ageUnit" style="width:40%">
                      <el-option v-for="u in opts.ageUnit" :key="u" :label="u" :value="u" />
                    </el-select>
                  </div>
                  <!-- 工作单位：选择器 + 「保留」勾选 -->
                  <div v-else-if="f.type === 'company'" class="inline-controls">
                    <el-select v-model="form.companyId" style="width:72%" placeholder="请选择单位">
                      <el-option v-for="c in companyOptions" :key="c" :label="c" :value="c" />
                    </el-select>
                    <el-checkbox v-model="form.companyKeep">保留</el-checkbox>
                  </div>
                  <el-date-picker v-else-if="f.type === 'date'" v-model="form[f.prop]" type="date" value-format="YYYY-MM-DD" style="width:100%" placeholder="选择日期" />
                  <el-select v-else-if="f.type === 'select'" v-model="form[f.prop]" style="width:100%" :placeholder="`请选择${f.label}`" clearable>
                    <el-option v-for="o in opts[f.prop] || []" :key="o" :label="o" :value="o" />
                  </el-select>
                  <el-input v-else v-model="form[f.prop]" :placeholder="`请输入${f.label}`" />
                </el-form-item>
              </el-col>
            </el-row>
          </div>
<div class="page-card tail-card">
            <!-- 体检类型扩展信息（职业病 / 健康证按字典显隐） -->
            <template v-if="showExt">
              <div class="group-title ext-title">体检类型扩展信息 <span class="text-muted">由体检类型字典 extJson 自动带入</span></div>
              <el-form-item label="职业危害因素">
                <el-select v-model="form.hazardFactors" multiple style="width:100%" placeholder="可多选">
                  <el-option v-for="h in hazardOptions" :key="h" :label="h" :value="h" />
                </el-select>
              </el-form-item>
              <el-form-item label="发证标记">
                <el-switch v-model="form.certificateMark" active-text="需发证" inactive-text="不发证" />
              </el-form-item>
              <el-form-item v-if="form.certificateMark" label="证件有效期(月)">
                <el-input-number v-model="form.validMonths" :min="1" :max="60" />
              </el-form-item>
            </template>
<!-- 检前确认 + 模拟错误绑定 -->
            <div class="confirm-bar">
              <el-checkbox v-model="noticeRead">已阅读检前告知</el-checkbox>
              <el-checkbox v-model="consent">知情同意</el-checkbox>
              <el-checkbox v-model="simulateError">模拟后端字段校验失败（验证错误绑定输入框）</el-checkbox>
              <span class="text-muted">需阅读检前告知并确认知情同意后方可登记</span>
            </div>
<div class="form-foot">
              <el-button @click="resetForm">重置</el-button>
              <el-button :disabled="!guide.visitNo" :icon="Printer" @click="printGuide">打印导检单</el-button>
              <el-button :disabled="!guide.visitNo" :icon="Printer" @click="printBarcode">打印条码单</el-button>
              <el-button type="primary" @click="submit">保存登记</el-button>
            </div>
          </div>
        </el-form>
      </el-col>
<!-- 右侧：登记结果 + 套餐与项目入口 -->
      <el-col :span="8">
        <div class="page-card">
          <div class="card-title">登记结果</div>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="登记类型">{{ regTab === 'GROUP' ? '单位人员登记' : '个人登记' }}</el-descriptions-item>
            <el-descriptions-item label="预生成体检号">{{ nextVisitNo || '-' }}</el-descriptions-item>
            <el-descriptions-item label="体检号">{{ savedVisitNo || '保存后生成' }}</el-descriptions-item>
            <el-descriptions-item label="当前院区">{{ campusLabel }}</el-descriptions-item>
            <el-descriptions-item label="档案号">{{ guide.archiveNo || '-' }}{{ guide.archiveReused ? '（复用）' : '' }}</el-descriptions-item>
            <el-descriptions-item label="档案归属">总院统一存档（档案号全院唯一）</el-descriptions-item>
            <el-descriptions-item label="已选套餐">{{ selectedPackage?.name || '-' }}</el-descriptions-item>
            <el-descriptions-item label="套餐价格">¥ {{ selectedPackage?.price ?? '-' }}</el-descriptions-item>
          </el-descriptions>
<el-button type="primary" plain style="width:100%;margin-top:14px" @click="openPackageDrawer">
            套餐与项目（双表格）
          </el-button>
          <div class="text-muted mt8">已选组合项目 {{ orderSelected.length }} 项；表格双击增删，来源可追溯</div>
<div v-if="regTab === 'GROUP'" class="group-hint">
            单位登记补充：团体合同 / 合同套餐 / 名单人员请在「套餐与项目」面板中选择。
          </div>
<template v-if="guide.visitNo">
            <el-divider>导检单 / 条码单</el-divider>
            <div class="guide-mini">
              <div>体检号 <b>{{ guide.visitNo }}</b></div>
              <div>{{ guide.name }} · {{ guide.campusName }} · {{ guide.packageName }}</div>
              <div>体检日期 {{ guide.examDate }}</div>
              <div class="text-muted">导检单与条码单已拆分为两张独立单据，可分别设计模板后单独打印</div>
              <el-button size="small" type="primary" plain :icon="Printer" style="width:100%" @click="printGuide">打印导检单（无弹窗）</el-button>
              <el-button size="small" type="warning" plain :icon="Printer" style="width:100%;margin-top:8px;margin-left:0" @click="printBarcode">打印条码单（无弹窗）</el-button>
            </div>
          </template>
<el-divider>项目清单</el-divider>
          <ul class="item-list">
            <li v-for="it in baseItems" :key="it.id">{{ it.itemName }} <span>¥{{ it.price }}</span></li>
            <li v-for="it in addedItems" :key="it.id" class="added">{{ it.itemName }} <span>¥{{ it.price }} · 仅本次订单生效</span></li>
          </ul>
          <el-button v-if="savedVisitNo" type="success" plain style="width:100%;margin-top:12px" @click="openAdd">
            + 追加组合项目（仅本次订单生效）
          </el-button>
          <div v-else class="text-muted mt8">保存登记后可追加组合项目</div>
        </div>
      </el-col>
    </el-row>
<!-- V4：套餐与项目右侧大抽屉 -->
    <el-drawer v-model="packageDrawer" title="套餐与项目" direction="rtl" size="62%" class="pkg-drawer">
      <el-alert type="info" :closable="false" class="mb12"
        title="套餐与项目"
        description="套餐支持输入检索；点击「选择组合项目」弹出检索窗口，可检索组合项目名称 / 编码 / 科室后加入项目清单。" />
      <el-form label-width="110px">
        <el-form-item label="体检套餐">
          <el-select v-model="form.packageId" filterable clearable style="width:100%" placeholder="输入名称检索套餐">
            <el-option v-for="p in packages" :key="p.id" :label="`${p.name}（¥${p.price}）`" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="报告模板">
          <el-select v-model="form.templateId" filterable clearable style="width:100%" placeholder="按体检类型联动过滤">
            <el-option v-for="t in templates" :key="t.templateId" :label="`${t.templateName}（${t.templateVersion}）`" :value="t.templateId" />
          </el-select>
        </el-form-item>
      </el-form>
<template v-if="regTab === 'GROUP'">
        <el-divider>单位登记补充</el-divider>
        <div class="drawer-row">
          <el-select v-model="contractId" filterable clearable style="width:100%" placeholder="检索团体合同" @change="onContractChange">
            <el-option v-for="c in contracts" :key="c.id" :label="c.contractName" :value="c.id" />
          </el-select>
          <el-select v-model="contractPackage" filterable clearable style="width:100%" placeholder="检索合同套餐">
            <el-option v-for="p in contractPackages" :key="p.packageName" :label="p.packageName" :value="p.packageName" />
          </el-select>
          <el-select v-model="rosterPerson" filterable clearable style="width:100%" placeholder="检索名单人员（带入姓名/证件号/部门）" @change="onRosterChange">
            <el-option v-for="r in rosterList" :key="r.id" :label="`${r.name} · ${r.deptName} · ${r.packageName}`" :value="r.id" />
          </el-select>
        </div>
      </template>
<el-divider>套餐与项目（双表格）</el-divider>
      <el-alert type="info" :closable="false" class="mb12"
        title="仅作用本次订单"
        description="左表为本次订单已选组合项目（含套餐带入与手动追加，标注来源）；右表为全部可用组合项目（按当前院区过滤、仅启用）。双击行或勾选增删，追加项目参与结算、结算界面可勾选折扣；移除仅作用本次订单，不修改套餐模板。" />
      <div class="drawer-actions">
        <span class="text-muted">已选 {{ orderSelected.length }} 项 · 全部可用 {{ orderAll.length }} 项 · 套餐带入项按业务规则控制移除</span>
        <el-button size="small" @click="openComboDialog">组合项目检索（兜底）</el-button>
      </div>
      <div class="order-dual-wrap">
        <DualTable :columns="orderDualColumns" :candidates="orderAll" :selecteds="orderSelected"
          candidate-title="表格二 · 全部组合项目" selected-title="表格一 · 已选中组合项目"
          :selected-on-left="true" :page-size="6" height="100%" :loading="orderDualLoading"
          remove-tip="双击行移除；套餐带入项需确认后移除" @add="onOrderAdd" @remove="onOrderRemove" />
      </div>
    </el-drawer>
<!-- 组合项目检索弹窗（按钮兜底入口，主交互为上方双表格） -->
    <el-dialog v-model="comboDlg" title="选择组合项目" width="720px" top="8vh">
      <el-input v-model="comboKeyword" clearable placeholder="检索组合项目名称 / 编码 / 科室" style="margin-bottom:12px" />
      <el-table ref="comboTableRef" :data="filteredCombos" border size="small" max-height="380"
        @selection-change="v => comboSelection = v">
        <el-table-column type="selection" width="46" />
        <el-table-column prop="id" label="编码" width="150" />
        <el-table-column prop="name" label="组合项目名称" min-width="180" />
        <el-table-column prop="deptName" label="科室名称" width="130" />
        <el-table-column prop="price" label="价格(¥)" width="110" />
      </el-table>
      <template #footer>
        <el-button @click="comboDlg = false">取消</el-button>
        <el-button type="primary" @click="addSelectedCombos">加入项目清单</el-button>
      </template>
    </el-dialog>
<!-- 追加组合项目弹窗：仅本次订单生效，含是否参与结算打折 -->
    <el-dialog v-model="addDlg" title="追加组合项目" width="520px">
      <el-alert type="info" :closable="false" class="mb12" title="仅对本次体检订单生效，不修改套餐模板" />
      <el-form label-width="110px">
        <el-form-item label="项目/组合">
          <el-select v-model="addForm.itemName" filterable style="width:100%" placeholder="检索要追加的项目" @change="onAddItemChange">
            <el-option v-for="p in addCandidates" :key="p.name" :label="`${p.name}（¥${p.price}）`" :value="p.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型">
          <el-radio-group v-model="addForm.itemType">
            <el-radio :value="1">单项</el-radio>
            <el-radio :value="2">组合项目</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="价格">
          <el-input-number v-model="addForm.price" :min="0" :precision="2" />
        </el-form-item>
        <el-form-item label="结算打折">
          <el-checkbox v-model="addForm.joinDiscount">是否参与结算打折</el-checkbox>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addDlg = false">取消</el-button>
        <el-button type="primary" @click="submitAdd">确认追加</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, reactive, computed, onMounted, nextTick, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Printer } from '@element-plus/icons-vue'
import DualTable from '@/components/DualTable.vue'
import { v2Api, v2Try, logAction } from '@/utils/v2'
import { campusOptions } from '@/api/mock'
import { regApi } from '@/utils/reg'
import { printGuideSlip, printBarcodeSlip } from '@/utils/slipPrint'

const PAGE = 'onsite-register'

/** 下拉选项（与文档「选项 / 说明」一致，业务字典可后续接后端 sys_dict）。 */
const opts = {
  idType: ['居民身份证', '护照', '港澳居民居住证', '台湾居民居住证', '军官证'],
  gender: ['男', '女'],
  ageUnit: ['岁', '月'],
  marriage: ['未婚', '已婚', '离异', '丧偶', '其他'],
  nationality: ['中国', '外籍'],
  education: ['小学', '初中', '高中/中专', '大专', '本科', '硕士', '博士', '其他'],
  occupation: ['企事业单位人员', '公务员', '工人', '农民', '学生', '自由职业', '无业', '其他'],
  dept: ['行政部', '研发部', '生产部', '财务部', '市场部', '人事部', '其他'],
  deptUnit: ['行政部', '研发部', '生产部', '财务部', '市场部', '人事部', '其他'],
  householdType: ['农业户口', '非农业户口', '居民户口', '其他'],
  introducer: ['无', '朋友介绍', '单位组织', '社区推荐', '网络平台', '其他'],
  userLevel: ['普通', 'VIP', '银卡', '金卡', '钻石'],
  identityDesc: ['普通员工', '管理人员', '退休人员', '学生', '家属', '其他'],
  reportReceiveWay: ['自取', '邮寄', '电子报告', '单位统一领取'],
  pregnant: ['否', '是', '不适用'],
  archiveType: ['个人档案', '团体档案', '临时档案'],
  dataSource: ['现场登记', '身份证读卡', '市民卡', '名单导入', '预约导入'],
  usePlace: ['院内', '院外']
}

/** V4：30 个登记字段（去掉「证件有效期限」）：基本信息 13 + 工作/单位信息 11 + 其他登记信息 6。 */
const fieldList = [
  { prop: 'name', label: '姓名', type: 'name', group: 'basic' },
  { prop: 'idCard', label: '证件号码', type: 'input', group: 'basic' },
  { prop: 'examType', label: '体检类型', type: 'examType', group: 'basic' },
  { prop: 'idType', label: '证件类型', type: 'select', group: 'basic' },
  { prop: 'gender', label: '性别', type: 'select', group: 'basic' },
  { prop: 'birthday', label: '出生日期', type: 'date', group: 'basic' },
  { prop: 'phone', label: '联系电话', type: 'input', group: 'basic' },
  { prop: 'age', label: '年龄', type: 'age', group: 'basic' },
  { prop: 'marriage', label: '婚姻', type: 'select', group: 'basic' },
  { prop: 'nationality', label: '国籍', type: 'select', group: 'basic' },
  { prop: 'education', label: '文化程度', type: 'select', group: 'basic' },
  { prop: 'occupation', label: '职业', type: 'select', group: 'basic' },
  { prop: 'dept', label: '部门', type: 'select', group: 'basic' },
  { prop: 'companyId', label: '工作单位', type: 'company', group: 'work' },
  { prop: 'householdType', label: '户口类型', type: 'select', group: 'work' },
  { prop: 'householdAddress', label: '户籍地址', type: 'input', group: 'work' },
  { prop: 'homeAddress', label: '家庭住址', type: 'input', group: 'work' },
  { prop: 'introducer', label: '介绍人', type: 'select', group: 'work' },
  { prop: 'familyContactRoom', label: '家庭联系室', type: 'input', group: 'work' },
  { prop: 'deptUnit', label: '部门（单位）', type: 'select', group: 'work' },
  { prop: 'userLevel', label: '用户等级', type: 'select', group: 'work' },
  { prop: 'identityDesc', label: '身份说明', type: 'select', group: 'work' },
  { prop: 'reportReceiveWay', label: '报告领取方式', type: 'select', group: 'work' },
  { prop: 'pregnant', label: '是否怀孕', type: 'select', group: 'work' },
  { prop: 'freeCompanyRemark', label: '免费单位备注', type: 'input', group: 'other' },
  { prop: 'archiveType', label: '档案类型', type: 'select', group: 'other' },
  { prop: 'dataSource', label: '数据来源', type: 'select', group: 'other' },
  { prop: 'usePlace', label: '使用地点', type: 'select', group: 'other' },
  { prop: 'remark', label: '备注', type: 'input', group: 'other' },
  { prop: 'examNameRemark', label: '检查名称备注', type: 'input', group: 'other' }
]

const defaultRequired = ['name', 'idCard', 'phone', 'gender', 'birthday']
const required = ref([...defaultRequired])
const fieldErrors = reactive({})
const regTab = ref('PERSON')
const simulateError = ref(false)
const noticeRead = ref(true)
const consent = ref(true)
const readMode = ref('IDCARD')
const cardState = ref('读卡器已连接')
const photoUrl = ref('')
const photoInput = ref()
const today = new Date()
const predictDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

/** V4：三组各自成框、默认只显必填、非必填展开后显示；短字段并排。 */
const expanded = reactive({ basic: false, work: false, other: false })
const SHORT_PROPS = new Set(['gender', 'age'])
const isShort = (p) => SHORT_PROPS.has(p)
const isRequired = (p) => required.value.includes(p)
const groups = computed(() => ['basic', 'work', 'other'].map((key, i) => {
  const fields = fieldList.filter((f) => f.group === key)
  return {
    key,
    title: ['一、基本信息', '二、工作 / 单位信息', '三、其他登记信息'][i],
    fields,
    reqFields: fields.filter((f) => isRequired(f.prop)),
    optFields: fields.filter((f) => !isRequired(f.prop))
  }
}))
const visibleFields = (g) => expanded[g.key] ? g.fields : g.reqFields
function toggleGroup(key) {
  expanded[key] = !expanded[key]
  logAction(PAGE, 'register.group', `${expanded[key] ? '展开' : '收起'} ${key} 非必填项`)
  nextTick(() => formRef.value?.clearValidate())
}

const examTypes = ref([])
const packages = ref([])
const templates = ref([])
const hazardOptions = ['粉尘', '噪声', '化学毒物', '放射线', '高温', '振动']
const campus = ref('0')
const campusLabel = computed(() => campusOptions.find((c) => c.value === campus.value)?.label || '总院区')
const contracts = ref([])
const contractId = ref('')
const contractPackage = ref('')
const rosterPerson = ref('')
const contractPackages = ref([])
const rosterList = ref([])
const companyOptions = computed(() => {
  const names = contracts.value.map((c) => c.companyName).filter(Boolean)
  return [...new Set([...names, '个人（无单位）'])]
})

const formRef = ref()
const form = reactive({
  name: '', idCard: '', examType: 'HEALTH', idType: '居民身份证', gender: '',
  birthday: '', phone: '', age: undefined, ageUnit: '岁',
  marriage: '', nationality: '中国', education: '', occupation: '', dept: '',
  companyId: '', companyKeep: false, householdType: '', householdAddress: '',
  homeAddress: '', introducer: '', familyContactRoom: '', deptUnit: '',
  userLevel: '普通', identityDesc: '', reportReceiveWay: '', pregnant: '否',
  freeCompanyRemark: '', archiveType: '个人档案', dataSource: '现场登记',
  usePlace: '院内', remark: '', examNameRemark: '',
  packageId: '', templateId: '',
  hazardFactors: [], certificateMark: false, validMonths: 12
})
const rules = computed(() => {
  const r = {}
  required.value.forEach((k) => {
    if (fieldList.some((f) => f.prop === k)) {
      r[k] = [{ required: true, message: '该项由系统参数设为必填', trigger: ['blur', 'change'] }]
    }
  })
  if (required.value.includes('phone')) {
    r.phone = [...(r.phone || []), { pattern: /^1\d{10}$/, message: '手机号格式不正确', trigger: 'blur' }]
  }
  if (required.value.includes('idCard')) {
    r.idCard = [...(r.idCard || []), { pattern: /^[\dXx]{15,18}$/, message: '证件号码格式不正确', trigger: 'blur' }]
  }
  return r
})
const showExt = computed(() => form.examType === 'OCCUP' || form.examType === 'CERT')
const selectedPackage = computed(() => packages.value.find((p) => p.id === form.packageId))
// V5：选择套餐后自动带入组合项目（覆盖套餐带入、保留手动追加）；仅已保存订单落关系
watch(() => form.packageId, async (code) => {
  if (!code) return
  try {
    const r = await v2Api.orderComboApplyPackage({
      visitNo: savedVisitNo.value, packageCode: code, userId: 'admin'
    })
    orderSelected.value = (Array.isArray(r?.selected) ? r.selected : []).map(normalizeOrderRow)
    if (r?.brought != null) {
      logAction(PAGE, 'order.apply-package', `套餐 ${code} 自动带入组合项目 ${r.brought} 项`)
    }
  } catch (e) {
    // 静默：未保存订单不影响前端联动展示
  }
})
const baseItems = ref([])
const addedItems = ref([])
const savedVisitNo = ref('')
const nextVisitNo = ref('')
const guide = ref({})

// ===== V5：现场登记订单组合项目双表格 =====
const orderAll = ref([])
const orderSelected = ref([])
const orderDualLoading = ref(false)
const orderDualColumns = [
  { prop: 'comboCode', label: '组合编码', minWidth: 120 },
  { prop: 'comboName', label: '组合项目名称', minWidth: 150 },
  { prop: 'deptName', label: '科室名称', width: 110 },
  { prop: 'price', label: '单价(¥)', width: 90 }
]
// 双表格统一用 id/code 作为行键；候选/已选数据标准化为带 id 字段
const normalizeOrderRow = (r) => ({
  ...r,
  id: String(r.comboCode ?? r.id ?? r.code ?? ''),
  comboCode: String(r.comboCode ?? r.id ?? r.code ?? ''),
  comboName: r.comboName ?? r.name ?? ''
})
async function loadOrderCombos() {
  orderDualLoading.value = true
  const campusName = campusLabel.value === '总院区' ? '' : campusLabel.value.replace('院区', '')
  const [all, selected] = await Promise.all([
    v2Try(v2Api.orderComboAll(campusName, savedVisitNo.value), []),
    v2Try(v2Api.orderComboSelected(savedVisitNo.value), [])
  ])
  orderAll.value = (Array.isArray(all) ? all : []).map(normalizeOrderRow)
  orderSelected.value = (Array.isArray(selected) ? selected : []).map(normalizeOrderRow)
  orderDualLoading.value = false
}
async function onOrderAdd(row) {
  try {
    const saved = await v2Api.orderComboAdd({
      visitNo: savedVisitNo.value, comboCode: row.id, price: row.price,
      joinDiscount: true, campusName: campusLabel.value.replace('院区', ''), userId: 'admin'
    })
    orderSelected.value.push(normalizeOrderRow(saved))
    ElMessage.success(`已追加「${row.comboName || row.name}」，仅本次订单生效`)
  } catch (e) {
    ElMessage.error(e?.message || '追加失败')
  }
}
async function onOrderRemove(row) {
  const sourceName = row.sourceName || (row.source === 'PACKAGE' ? '套餐带入' : '手动追加')
  let force = false
  if (row.source === 'PACKAGE') {
    try {
      await ElMessageBox.confirm(
        `「${row.comboName || row.name}」由套餐带入，确认移除吗？（仅本次订单，不修改套餐模板）`,
        '移除套餐带入项目', { type: 'warning', confirmButtonText: '确认移除', cancelButtonText: '取消' })
      force = true
    } catch (e) { return }
  }
  try {
    await v2Api.orderComboRemove({ visitNo: savedVisitNo.value, comboCode: row.id, force, userId: 'admin' })
    orderSelected.value = orderSelected.value.filter((x) => x.id !== row.id)
    ElMessage.success(`已移除「${row.comboName || row.name}」（原来源：${sourceName}）`)
  } catch (e) {
    ElMessage.error(e?.message || '移除失败')
  }
}

/** V4：体检号规则 = 体检类型序号 + yyyyMMdd + 4 位流水。前端兜底与后端一致。 */
function localVisitNo() {
  const t = examTypes.value.find((x) => x.itemCode === form.examType)
  const seq = String(t?.itemValue || t?.sortNo || 0)
  const d = new Date()
  const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `${seq}${day}0000`
}
async function loadNextVisitNo() {
  const r = await v2Try(v2Api.visitNextNo(form.examType), null)
  nextVisitNo.value = r?.visitNo || localVisitNo()
}

onMounted(async () => {
  const meta = await v2Try(v2Api.requiredFields(), { fields: [], required: defaultRequired })
  if (Array.isArray(meta?.required) && meta.required.length) required.value = meta.required
  examTypes.value = await v2Try(v2Api.examTypes(), [])
  const kb = await v2Try(v2Api.kbPackages(), [])
  packages.value = Array.isArray(kb) ? kb : []
  const cs = await v2Try(v2Api.contractList(), [])
  contracts.value = Array.isArray(cs) ? cs : []
  await loadTemplates()
  await loadNextVisitNo()
  await nextTick()
  formRef.value?.clearValidate()
  logAction(PAGE, 'page.open', '打开现场登记页（三组卡片 / 必填折叠 / 套餐抽屉）')
})

async function loadTemplates() {
  templates.value = await v2Try(v2Api.reportTemplates(form.examType), [])
  const first = templates.value[0]
  if (first) form.templateId = first.templateId
}
async function onExamTypeChange() {
  const ext = examTypes.value.find((t) => t.itemCode === form.examType)?.extJson
  form.hazardFactors = ext?.hazardFactors ? [...ext.hazardFactors] : []
  form.certificateMark = !!ext?.certificateMark
  form.validMonths = ext?.validMonths || 12
  await loadTemplates()
  await loadNextVisitNo()
  logAction(PAGE, 'register.examtype', `切换体检类型：${form.examType}`)
}
function onRegTabChange(name) {
  if (name === 'GROUP') {
    form.archiveType = '团体档案'
    form.reportReceiveWay = '单位统一领取'
    logAction(PAGE, 'register.tab', '切换为单位人员登记')
  } else {
    form.archiveType = '个人档案'
    logAction(PAGE, 'register.tab', '切换为个人登记')
  }
}
async function onContractChange(id) {
  contractPackages.value = []
  rosterList.value = []
  contractPackage.value = ''
  rosterPerson.value = ''
  const c = contracts.value.find((x) => x.id === id)
  if (c) { form.companyId = c.companyName; form.companyKeep = true }
  if (id) {
    const d = await v2Try(v2Api.contractDetail(id), null)
    contractPackages.value = Array.isArray(d?.packages) ? d.packages : []
    rosterList.value = Array.isArray(d?.rosters) ? d.rosters : []
    contractPackage.value = contractPackages.value[0]?.packageName || ''
  }
  logAction(PAGE, 'register.contract', `选择团体合同：${c?.contractName || id}`)
}
function onRosterChange(id) {
  const r = rosterList.value.find((x) => x.id === id)
  if (!r) return
  form.name = r.name
  form.dept = r.deptName
  form.deptUnit = r.deptName
  form.dataSource = '名单导入'
  contractPackage.value = r.packageName
  nextTick(() => formRef.value?.clearValidate())
  ElMessage.success(`已带入名单人员：${r.name}（${r.deptName}）`)
  logAction(PAGE, 'register.roster', `名单人员带入：${r.name}`)
}

/** V4：身份读取并入基本信息，仅保留「读卡」与「清空」（原删卡 / 断开已移除）。 */
/** 读卡：以「证件号码」已录入的身份证解析回填；无输入时提示接入读卡设备后重试。 */
async function readCard() {
  const no = String(form.idCard || '').trim()
  if (!/^\d{17}[\dXx]$/.test(no)) {
    ElMessage.warning('未读取到证件号码：请先在「证件号码」录入 18 位身份证号，或连接读卡设备后重试')
    return
  }
  let info = null
  try { info = await regApi.parseIdCard(no) } catch (e) { info = null }
  if (!info) { ElMessage.error('证件信息解析失败，请检查号码或读卡设备'); return }
  Object.assign(form, {
    name: info.name || form.name,
    gender: info.sex || info.gender || form.gender,
    birthday: info.birthday || form.birthday,
    age: info.age || form.age,
    idType: '居民身份证',
    nationality: '中国'
  })
  cardState.value = '身份证已读取'
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k])
  nextTick(() => formRef.value?.clearValidate())
  ElMessage.success(`读卡成功：${form.name || ''} ${no}`)
  logAction(PAGE, 'register.readcard', `读卡（${readMode.value}）：${form.name || no}`)
}
function clearCard() {
  ;['name', 'idCard', 'gender', 'birthday', 'phone'].forEach((k) => { form[k] = '' })
  form.age = undefined
  cardState.value = '已清空读卡信息'
  logAction(PAGE, 'register.clearcard', '清空读卡信息')
}
function onPhotoChange(e) {
  const f = e.target.files?.[0]
  if (!f) return
  const reader = new FileReader()
  reader.onload = () => { photoUrl.value = String(reader.result || '') }
  reader.readAsDataURL(f)
  logAction(PAGE, 'register.photo', '采集证件照')
}
function clearPhoto() { photoUrl.value = ''; logAction(PAGE, 'register.photo', '清除证件照') }

/** 姓名查询：按历史登记记录复用档案。 */
async function queryByName() {
  if (!form.name) return ElMessage.warning('请先输入姓名')
  const list = await v2Try(v2Api.visitList(50), [])
  const hit = (list || []).find((r) => r.name === form.name || r.NAME === form.name)
  if (hit) {
    form.idCard = hit.id_card || hit.idCard || form.idCard
    form.phone = hit.phone || form.phone
    nextTick(() => formRef.value?.clearValidate())
    ElMessage.success(`找到历史档案：${form.name}（档案号 ${hit.archive_no || hit.archiveNo || '-'}）`)
  } else {
    ElMessage.info('未找到历史档案，请读卡或手工录入')
  }
  logAction(PAGE, 'register.query', `按姓名查询历史档案：${form.name}`)
}

function resetForm() {
  formRef.value?.resetFields()
  savedVisitNo.value = ''
  addedItems.value = []
  orderSelected.value = []
  guide.value = {}
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k])
  loadNextVisitNo()
  logAction(PAGE, 'register.reset', '重置现场登记表单')
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return ElMessage.warning('请完成必填项（由系统参数动态控制）')
  if (simulateError.value) {
    fieldErrors.phone = '该手机号已绑定其他档案'
    fieldErrors.idCard = '身份证号校验位不正确'
    // V4：非必填项默认折叠，后端返回字段级错误时自动展开所属分组，确保错误可见
    Object.keys(fieldErrors).forEach((k) => {
      const g = groups.value.find((x) => x.fields.some((f) => f.prop === k))
      if (g) expanded[g.key] = true
    })
    return ElMessage.error('参数校验失败：错误已绑定到对应输入框下方')
  }
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k])
  if (!noticeRead.value || !consent.value) {
    return ElMessage.warning('请阅读检前告知并确认知情同意')
  }
  const payload = {
    ...form,
    regType: regTab.value,
    campusId: campus.value,
    packageName: selectedPackage.value?.name || '入职体检套餐',
    contractId: contractId.value,
    contractPackage: contractPackage.value,
    rosterPerson: rosterPerson.value
  }
  const res = await v2Try(v2Api.visitSave(payload), null)
  const r = res && res.visitNo ? res : null
  if (!r) {
    ElMessage.error('登记保存失败：后端未返回体检号，请检查网络与后端服务后重试')
    return
  }
  guide.value = { ...r, name: form.name, items: Array.isArray(r.items) ? r.items : [] }
  savedVisitNo.value = r.visitNo
  await loadNextVisitNo()
  logAction(PAGE, 'register.save', `现场登记保存：${form.name}，体检号 ${r.visitNo}，登记类型 ${regTab.value}`)
  ElMessage.success(`登记成功：${r.visitNo}（体检类型序号 + 当天年月日 + 4 位流水）`)
  // V5：登记保存后按当前套餐初始化订单组合项目（套餐带入）
  loadOrderCombos()
}

/** V3：导检单与条码单独立打印，均走模板 + 隐藏 iframe，不依赖 window.open。 */
async function runPrint(fn, label) {
  if (!guide.value?.visitNo) return ElMessage.warning(`请先完成现场登记再打印${label}`)
  const r = await fn(guide.value, PAGE, label === '条码单' ? 'register.print.barcode' : 'register.print.guide')
  if (r.ok) ElMessage.success(r.message)
  else ElMessage.error(r.message)
}
function printGuide() { return runPrint(printGuideSlip, '导检单') }
function printBarcode() { return runPrint(printBarcodeSlip, '条码单') }

// ---------- V5：套餐与项目双表格抽屉 + 组合项目检索兜底 ----------
const packageDrawer = ref(false)
function openPackageDrawer() {
  packageDrawer.value = true
  loadOrderCombos()
  logAction(PAGE, 'order.drawer.open', '打开套餐与项目双表格抽屉')
}
const comboDlg = ref(false)
const comboKeyword = ref('')
const comboTableRef = ref()
const comboSelection = ref([])
const comboSource = ref([])
const comboCandidates = computed(() => comboSource.value.map((c) => ({
  id: c.id || c.code || '', name: c.name || c.comboName || '', deptName: c.deptName || '', price: Number(c.price ?? 0)
})))
async function loadComboSource() {
  const list = await v2Try(v2Api.kbComboItems(), [])
  comboSource.value = Array.isArray(list) ? list : []
}
const filteredCombos = computed(() => {
  const kw = comboKeyword.value.trim().toLowerCase()
  if (!kw) return comboCandidates.value
  return comboCandidates.value.filter((c) => `${c.id}${c.name}${c.deptName}`.toLowerCase().includes(kw))
})
function openComboDialog() {
  comboKeyword.value = ''
  comboSelection.value = []
  loadComboSource()
  comboDlg.value = true
  logAction(PAGE, 'register.combo.open', '打开组合项目检索弹窗')
}
async function addSelectedCombos() {
  if (!comboSelection.value.length) return ElMessage.warning('请勾选要加入的组合项目')
  for (const c of comboSelection.value) {
    try {
      const saved = await v2Api.orderComboAdd({
        visitNo: savedVisitNo.value, comboCode: c.id, price: c.price,
        joinDiscount: true, campusName: campusLabel.value.replace('院区', ''), userId: 'admin'
      })
      orderSelected.value = orderSelected.value.filter((x) => x.id !== c.id)
      orderSelected.value.push(normalizeOrderRow(saved))
    } catch (e) {
      // 重复项后端会拦截，跳过即可
    }
  }
  ElMessage.success(`已处理 ${comboSelection.value.length} 个组合项目`)
  logAction(PAGE, 'register.combo.add', `从检索弹窗加入组合项目 ${comboSelection.value.length} 个`)
  comboDlg.value = false
}

// ---------- 追加组合项目（仅本次订单生效） ----------
const addDlg = ref(false)
const addCandidates = [
  { name: '肝功能五项', price: 60, type: 1 }, { name: '胸部DR', price: 90, type: 1 },
  { name: '基础检验组合', price: 85, type: 2 }, { name: '职业危害筛查组合', price: 135, type: 2 }
]
const addForm = reactive({ itemName: '', itemType: 2, price: 0, joinDiscount: true })
function openAdd() { addDlg.value = true }
function onAddItemChange(name) {
  const c = addCandidates.find((x) => x.name === name)
  if (c) { addForm.price = c.price; addForm.itemType = c.type }
}
async function submitAdd() {
  if (!addForm.itemName) return ElMessage.warning('请选择要追加的项目')
  const row = await v2Try(v2Api.addItem({
    visitNo: savedVisitNo.value, itemName: addForm.itemName, itemType: addForm.itemType,
    price: addForm.price, joinDiscount: addForm.joinDiscount
  }), {
    id: 'ADD-' + Date.now(), itemName: addForm.itemName, price: addForm.price,
    joinDiscount: addForm.joinDiscount, source: '追加（仅本次订单生效）'
  })
  addedItems.value.push(row)
  logAction(PAGE, 'visit.add-item', `追加组合项目 ${addForm.itemName}，参与打折=${addForm.joinDiscount}`)
  ElMessage.success('追加成功，仅对本次订单生效')
  addDlg.value = false
}
</script>
<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.mt8 { margin-top: 8px; }
.req { color: #f56c6c; }
.card-title { font-weight: 600; margin-bottom: 14px; }
.reg-tabs { background: #fff; border-radius: 6px; padding: 0 14px 4px; margin-bottom: 12px; }
.tab-note { font-size: 13px; color: #6b7280; padding: 2px 0 8px; }
.group-card { margin-bottom: 14px; }
.group-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.group-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.group-title { font-size: 14px; font-weight: 600; color: #1f2937; border-left: 3px solid #1668dc; padding-left: 8px; margin: 4px 0 14px; }
.ext-title { border-left-color: #e6a23c; }
.photo-inline { display: flex; gap: 14px; align-items: flex-start; border: 1px dashed #e2e8f0; border-radius: 6px; padding: 10px; margin-bottom: 14px; background: #fafcff; }
.photo-box { width: 92px; height: 116px; border: 1px dashed #c8cdd6; border-radius: 4px; display: flex; align-items: center; justify-content: center; background: #f8fafc; flex-shrink: 0; overflow: hidden; }
.photo-box img { width: 100%; height: 100%; object-fit: cover; }
.photo-empty { color: #9aa3b2; font-size: 13px; }
.photo-btns { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.inline-controls { display: flex; width: 100%; gap: 8px; align-items: center; }
.tail-card { margin-bottom: 14px; }
.confirm-bar { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; border-top: 1px dashed #e5e9f0; padding-top: 14px; margin-top: 6px; }
.form-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px; }
.group-hint { font-size: 12px; color: #6b7280; background: #f8fafc; border-radius: 4px; padding: 8px 10px; margin-top: 10px; line-height: 1.6; }
.item-list { list-style: none; padding: 0; margin: 0; font-size: 13px; }
.item-list li { display: flex; justify-content: space-between; padding: 7px 4px; border-bottom: 1px dashed #e5e9f0; gap: 8px; }
.item-list li span { color: #6b7280; text-align: right; }
.item-list li.added { color: #1668dc; }
.guide-mini { font-size: 13px; line-height: 1.9; color: #374151; }
.drawer-row { display: flex; flex-direction: column; gap: 10px; margin-bottom: 12px; }
.drawer-actions { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; justify-content: space-between; }
.order-dual-wrap { height: calc(100vh - 300px); min-height: 380px; }
</style>
