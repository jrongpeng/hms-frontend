<template>
  <!--
    个人结算抽屉（右侧滑出，风格与人员/项目抽屉统一）
    - 紧凑表单：结算方式、应收、实收、折扣、找零、支付方式、备注
    - 打印选择区：沿用「打印内容」弹窗规则（全选/清空 + 复选列表 + 已选N项 + 预览/打印）
    - 底部固定操作栏：取消 / 结算并打印
  -->
  <el-drawer v-model="visible" class="ped-drawer ped-form" direction="rtl" size="min(42vw, 600px)"
    :close-on-click-modal="true" destroy-on-close append-to-body>
    <template #header>
      <div class="ped-head">
        <span class="ped-head-bar" />
        <span class="ped-head-title">个人结算</span>
        <span class="ped-head-sub">{{ row.name || '' }} · {{ row.visitNo || '' }}</span>
      </div>
    </template>

    <div class="ped-body">
      <div class="cf-grid">
        <div class="cf-field">
          <div class="cf-ctl no-arrow"><span class="cf-inner-tag">结算方式</span>
            <el-select v-model="form.payWay" placeholder="请选择结算方式" clearable>
              <el-option v-for="w in payWays" :key="w" :label="w" :value="w" />
            </el-select>
          </div>
        </div>
        <div class="cf-field">
          <div class="cf-ctl no-arrow"><span class="cf-inner-tag">支付方式</span>
            <el-select v-model="form.payMethod" placeholder="请选择支付方式" clearable>
              <el-option v-for="m in payMethods" :key="m" :label="m" :value="m" />
            </el-select>
          </div>
        </div>
        <div class="cf-field">
          <div class="cf-ctl no-arrow"><span class="cf-inner-tag"><i class="cf-star">*</i>应收金额</span>
            <el-input v-model.number="form.receivable" placeholder="请输入应收金额" />
          </div>
        </div>
        <div class="cf-field">
          <div class="cf-ctl no-arrow"><span class="cf-inner-tag"><i class="cf-star">*</i>实收金额</span>
            <el-input v-model.number="form.received" placeholder="请输入实收金额" @input="calcChange" />
          </div>
        </div>
        <div class="cf-field">
          <div class="cf-ctl no-arrow"><span class="cf-inner-tag">折扣率(%)</span>
            <el-input v-model.number="form.discount" placeholder="如 100" />
          </div>
        </div>
        <div class="cf-field">
          <div class="cf-ctl no-arrow"><span class="cf-inner-tag">找零</span>
            <el-input :model-value="change" placeholder="自动计算" readonly />
          </div>
        </div>
        <div class="cf-field cf-span-2" style="grid-column:1/-1">
          <div class="cf-ctl no-arrow"><span class="cf-inner-tag">备注</span>
            <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="请输入结算备注" resize="none" />
          </div>
        </div>
      </div>

      <!-- 打印选择区：沿用打印弹窗规则 -->
      <div class="cf-section-title">打印内容</div>
      <div class="ps-print-head">
        <el-button link type="primary" size="small" @click="selectAll">全选</el-button>
        <el-button link size="small" @click="clearAll">清空</el-button>
        <span class="ps-count">已选 <b>{{ picked.length }}</b> 项</span>
      </div>
      <el-checkbox-group v-model="picked" class="ps-list">
        <el-checkbox v-for="it in PRINT_ITEMS" :key="it.key" :value="it.key">{{ it.label }}</el-checkbox>
      </el-checkbox-group>
    </div>

    <template #footer>
      <div class="ped-foot-btns" style="justify-content:flex-end; gap:8px">
        <el-button size="small" @click="visible = false">取消</el-button>
        <el-button size="small" type="primary" @click="onSettle">结算并打印</el-button>
      </div>
    </template>
  </el-drawer>
</template>

<script setup>
/** PersonalSettlementDrawer —— 个人结算：紧凑表单 + 打印内容选择（沿用打印弹窗规则） */
import { ref, reactive, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import '@/components/reg/compact-form.css'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  row: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue', 'save'])
const visible = computed({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) })

const payWays = ['个人自费', '单位结算', '医保支付']
const payMethods = ['现金', '微信', '支付宝', '银行卡', '医保卡']
const PRINT_ITEMS = [
  { key: 'checkin', label: '来检确认' }, { key: 'guide', label: '导检单打印' },
  { key: 'barcode', label: '条码单打印' }, { key: 'checkSheet', label: '检查单打印' },
  { key: 'pathology', label: '病理单打印' }, { key: 'basicInfo', label: '基本信息打印' },
  { key: 'order', label: '开单' }, { key: 'clinicalOther', label: '临床及其他项目' },
  { key: 'c13c14', label: '碳13碳14条码打印' }, { key: 'occGuide', label: '职业病导检单打印' }
]
const form = reactive({ payWay: '个人自费', payMethod: '微信', receivable: 0, received: 0, discount: 100, remark: '' })
const picked = ref(['guide', 'barcode'])
const change = computed(() => (Number(form.received || 0) - Number(form.receivable || 0)).toFixed(2))

watch(() => props.modelValue, (open) => {
  if (!open) return
  form.receivable = Number(props.row.amount || 0)
  form.received = Number(props.row.amount || 0)
  form.remark = ''
  picked.value = ['guide', 'barcode']
})
function calcChange() { /* change 由 computed 实时计算 */ }
function selectAll() { picked.value = PRINT_ITEMS.map((i) => i.key) }
function clearAll() { picked.value = [] }
function onSettle() {
  if (!(Number(form.received) >= 0)) { ElMessage.warning('实收金额无效'); return }
  emit('save', { row: { ...props.row }, form: { ...form }, change: change.value, printKeys: picked.value.slice() })
  ElMessage.success('结算成功')
  visible.value = false
}
</script>

<style scoped>
.ped-head { display: flex; align-items: center; gap: 8px; }
.ped-head-bar { width: 3px; height: 15px; border-radius: 2px; background: #0f8f83; }
.ped-head-title { font-size: 15px; font-weight: 600; color: #1f2329; }
.ped-head-sub { font-size: 12px; color: #8a97a6; margin-left: 6px; }
.ped-body { padding: 4px 4px 12px; }
.ps-print-head { display: flex; align-items: center; gap: 10px; padding: 4px 0 8px; border-bottom: 1px solid #eef1f5; }
.ps-count { margin-left: auto; font-size: 12px; color: #5b6b7c; }
.ps-count b { color: #1a73e8; }
.ps-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 10px 2px; }
.ps-list :deep(.el-checkbox) { margin: 0; font-size: 12px; }
.ped-foot-btns { display: flex; }
</style>
