<template>
  <MdShell class="tpl-page" title="套打模板">
    <template #tags>
      <el-tag type="info" size="small" effect="plain">主数据·套打模板</el-tag>
      <el-tag type="info" size="small" effect="plain">共 {{ rows.length }} 套</el-tag>
    </template>
    <template #sub>统一维护导检单、条码单、检查单、结算单、个人图文报告、单位团体报告、职业体检个人／团体报告的套打模板：可新增、修改、复制、删除，并指定每类单据的默认模板</template>
    <template #actions>
      <el-button type="primary" :icon="Plus" @click="openCreate()">新增模板</el-button>
      <el-button :icon="Refresh" @click="reload()">刷新</el-button>
    </template>

    <div class="tpl-wrap">
      <aside class="tpl-nav">
        <div class="nav-item" :class="{ on: !filterType }" @click="pickType('')">
          <span class="n">全部模板</span>
          <span class="c">{{ rows.length }}</span>
        </div>
        <div v-for="t in types" :key="t.key" class="nav-item" :class="{ on: filterType === t.key }" @click="pickType(t.key)">
          <span class="n">{{ t.name }}</span>
          <span class="c">{{ t.count }}</span>
        </div>
      </aside>

      <section class="tpl-main">
        <div class="md-card">
          <ProTable ref="tableRef" :columns="columns" :fetch="fetchRows" :actions="true"
            :action-width="230" row-key="id" page-code="md-slip-template" storage-key="md-cols-slip-template"
            :page-size="20" @export="exportCsv">
            <template #toolbar>
              <div class="tb-line">
                <el-input v-model="keyword" placeholder="模板名称 / 标题 / 备注" clearable style="width:240px"
                  @keyup.enter="reload()" @clear="reload()" />
                <el-button :icon="Search" @click="reload()">查询</el-button>
              </div>
            </template>
            <template #col-typeName="{ row }">
              <span class="type-chip">{{ typeName(row.templateType) }}</span>
            </template>
            <template #col-sizeText="{ row }">
              {{ Number(row.pageWidth) }} × {{ Number(row.pageHeight) }} mm
              <span class="text-muted">· {{ row.pageOrientation === 'landscape' ? '横向' : '纵向' }}</span>
            </template>
            <template #col-defaultText="{ row }">
              <span v-if="Number(row.isDefault) === 1" class="def-chip">默认</span>
              <span v-else class="text-muted">-</span>
            </template>
            <template #actions="{ row }">
              <el-button link type="primary" size="small" @click="openPreview(row)">预览</el-button>
              <el-button link type="primary" size="small" @click="openEdit(row)">修改</el-button>
              <el-button v-if="designerOf(row.templateType)" link type="primary" size="small" @click="openDesign(row)">设计</el-button>
              <el-button link type="primary" size="small" @click="copyOne(row)">复制</el-button>
              <el-button v-if="Number(row.isDefault) !== 1" link type="primary" size="small" @click="setDefault(row)">设为默认</el-button>
              <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
            </template>
          </ProTable>
        </div>
      </section>
    </div>

    <el-drawer v-model="dlg" :title="editing ? '修改套打模板' : '新增套打模板'" size="min(880px, 96vw)" :close-on-click-modal="false">
      <div class="tpl-drawer">
        <el-form :model="form" label-position="top" size="default" class="md-drawer-form">
          <!-- 基本信息 -->
          <section class="sec">
            <div class="sec-h">
              <span class="sec-t">基本信息</span>
              <span class="sec-d">这套模板挂在哪一类单据下、叫什么名字</span>
            </div>
            <div class="grid g-2">
              <el-form-item label="单据类型" required>
                <el-select v-model="form.templateType" style="width:100%" @change="onTypeChange">
                  <el-option v-for="t in types" :key="t.key" :label="t.name" :value="t.key" />
                </el-select>
              </el-form-item>
              <el-form-item label="模板名称" required>
                <el-input v-model="form.templateName" maxlength="128" placeholder="如：标准导检单（A4）" />
              </el-form-item>
            </div>
          </section>

          <!-- 纸张 -->
          <section class="sec">
            <div class="sec-h">
              <span class="sec-t">纸张</span>
              <span class="sec-d">与打印机纸盒一致，单位 mm</span>
            </div>
            <div class="paper-picks">
              <span v-for="p in paperPresets" :key="p.label" class="pick"
                :class="{ on: Number(form.pageWidth) === p.w && Number(form.pageHeight) === p.h }"
                @click="applyPaper(p)">{{ p.label }}</span>
            </div>
            <div class="grid g-3">
              <el-form-item label="纸张宽度（mm）">
                <el-input v-model="form.pageWidth" placeholder="如 210" inputmode="decimal" />
              </el-form-item>
              <el-form-item label="纸张高度（mm）">
                <el-input v-model="form.pageHeight" placeholder="如 297" inputmode="decimal" />
              </el-form-item>
              <el-form-item label="纸张方向">
                <el-select v-model="form.pageOrientation" style="width:100%">
                  <el-option label="纵向" value="portrait" />
                  <el-option label="横向" value="landscape" />
                </el-select>
              </el-form-item>
            </div>
          </section>

          <!-- 版式 -->
          <section class="sec">
            <div class="sec-h">
              <span class="sec-t">版式</span>
              <span class="sec-d">打印出来的标题与条码样式</span>
            </div>
            <div class="grid g-2">
              <el-form-item label="单据标题">
                <el-input v-model="form.title" maxlength="64" placeholder="打印在单据顶部的标题" />
              </el-form-item>
              <el-form-item label="正文字号（px）">
                <el-input v-model="form.fontSize" placeholder="如 12" inputmode="numeric" />
              </el-form-item>
            </div>
            <div class="grid g-3">
              <el-form-item label="条码类型">
                <el-select v-model="form.barcodeStyle" style="width:100%">
                  <el-option v-for="b in barcodeStyles" :key="b" :label="b" :value="b" />
                </el-select>
              </el-form-item>
              <el-form-item label="条码高度（mm）">
                <el-input v-model="form.barcodeHeight" placeholder="如 40" inputmode="numeric" />
              </el-form-item>
              <el-form-item label="条码下方文字">
                <div class="sw-line">
                  <el-switch v-model="form.barcodeShowText" :active-value="1" :inactive-value="0" />
                  <span class="sw-tip">{{ form.barcodeShowText === 1 ? '打印条码号' : '不打印' }}</span>
                </div>
              </el-form-item>
            </div>
          </section>

          <!-- 其他 -->
          <section class="sec">
            <div class="sec-h">
              <span class="sec-t">其他</span>
              <span class="sec-d">排序决定列表顺序，默认模板同一类型只留一套</span>
            </div>
            <div class="grid g-3">
              <el-form-item label="排序">
                <el-input v-model="form.sortNo" placeholder="如 10" inputmode="numeric" />
              </el-form-item>
              <el-form-item label="设为默认模板">
                <div class="sw-line">
                  <el-switch v-model="form.isDefault" :active-value="1" :inactive-value="0" />
                  <span class="sw-tip">{{ form.isDefault === 1 ? '是，打印默认用它' : '否' }}</span>
                </div>
              </el-form-item>
            </div>
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="255" show-word-limit
                placeholder="如：A4 竖版，2026 版抬头" />
            </el-form-item>
          </section>
        </el-form>

      <!-- iText 模板：字段布局（打印时按此版式出 PDF） -->
      <div class="tpl-layout">
        <div class="lp-head">
          <div class="lp-title">
            iText 模板 · 字段布局
            <span class="lp-sub">{{ fields.length }} 个字段 · 坐标单位 mm · 左上角为原点</span>
          </div>
          <div class="lp-ops">
            <el-button size="small" :icon="Download" :disabled="fieldLayoutTypes.includes(form.templateType)"
              :title="fieldLayoutTypes.includes(form.templateType) ? '该类单据版式走「设计」单据设计器' : ''"
              @click="loadBuiltin">从内置版式载入</el-button>
            <el-button size="small" :icon="Plus" @click="addField">加字段</el-button>
            <el-button size="small" @click="toggleJson">{{ showJson ? '收起 JSON' : '编辑 JSON' }}</el-button>
          </div>
        </div>
        <div v-if="form.templateType === 'GUIDE'" class="lp-note">
          导检单实际出单版式取系统参数 print.guide.layout（当前 STD 为内置版式，CUSTOM 才用这里的字段布局）；
          「预览」按实际出单链路出图，与在检管理1 的导检单一致。
        </div>

        <el-table :data="fields" size="small" border class="lp-table" max-height="320">
          <el-table-column label="字段 key" width="118">
            <template #default="{ row }"><el-input v-model="row.key" size="small" /></template>
          </el-table-column>
          <el-table-column label="显示名" width="104">
            <template #default="{ row }"><el-input v-model="row.label" size="small" /></template>
          </el-table-column>
          <el-table-column label="类型" width="92">
            <template #default="{ row }">
              <el-select v-model="row.type" size="small" style="width:100%">
                <el-option v-for="t in fieldTypes" :key="t.value" :label="t.label" :value="t.value" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="x" width="72">
            <template #default="{ row }"><el-input-number v-model="row.x" size="small" :controls="false" :min="0" style="width:100%" /></template>
          </el-table-column>
          <el-table-column label="y" width="72">
            <template #default="{ row }"><el-input-number v-model="row.y" size="small" :controls="false" :min="0" style="width:100%" /></template>
          </el-table-column>
          <el-table-column label="宽" width="72">
            <template #default="{ row }"><el-input-number v-model="row.w" size="small" :controls="false" :min="1" style="width:100%" /></template>
          </el-table-column>
          <el-table-column label="高" width="60">
            <template #default="{ row }"><el-input-number v-model="row.h" size="small" :controls="false" :min="1" style="width:100%" /></template>
          </el-table-column>
          <el-table-column label="字号" width="60">
            <template #default="{ row }"><el-input-number v-model="row.fontSize" size="small" :controls="false" :min="6" style="width:100%" /></template>
          </el-table-column>
          <el-table-column label="对齐" width="72">
            <template #default="{ row }">
              <el-select v-model="row.align" size="small" style="width:100%">
                <el-option label="左" value="left" />
                <el-option label="中" value="center" />
                <el-option label="右" value="right" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="加粗" width="48" align="center">
            <template #default="{ row }"><el-checkbox v-model="row.bold" /></template>
          </el-table-column>
          <el-table-column label="" width="42" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" size="small" @click="removeField($index)">删</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="lp-empty">还没有字段布局：点「从内置版式载入」按当前 iText 版式生成，或「加字段」自己排</div>
          </template>
        </el-table>
        <div class="lp-tip">
          表格类字段（类型 table）的明细列在下方 JSON 的 <code>columns</code> / <code>rowsKey</code> 里配置；字段值为空时打印该字段的「显示名」。
        </div>
        <el-input v-if="showJson" v-model="fieldsJsonText" type="textarea" :rows="9" class="lp-json"
          placeholder="字段布局 JSON" @change="applyJson" />
      </div>
      </div>

      <template #footer>
        <span class="ft-sum">{{ typeName(form.templateType) }} · {{ Number(form.pageWidth) }}×{{ Number(form.pageHeight) }} mm · {{ form.pageOrientation === 'landscape' ? '横向' : '纵向' }} · {{ fields.length }} 个字段</span>
        <el-button @click="dlg = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-drawer>

    <el-dialog v-model="pvDlg" :title="`模板预览 · ${pvName}`" width="min(960px, 94vw)" append-to-body
      :close-on-click-modal="false" destroy-on-close class="pv-dialog" @closed="closePreview">
      <div class="pv-head">按该模板的字段布局 + 一组示例数据（张三 · 示范健康管理有限公司）实时生成</div>
      <div class="pv-body" v-loading="pvLoading" element-loading-text="正在生成 PDF…">
        <iframe v-if="pvUrl" :src="pvUrl" class="pv-frame" title="模板预览" />
        <div v-else-if="!pvLoading" class="pv-empty">没有拿到预览内容</div>
      </div>
      <template #footer>
        <el-button @click="pvDlg = false">关闭</el-button>
      </template>
    </el-dialog>
  </MdShell>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search, Download } from '@element-plus/icons-vue'
import MdShell from '@/components/md/MdShell.vue'
import ProTable from '@/components/ProTable.vue'
import { slipTemplateCenterApi } from '@/utils/slipTemplateCenter'

const router = useRouter()
const tableRef = ref()
const rows = ref([])
const types = ref([])
const keyword = ref('')
const filterType = ref('')

const barcodeStyles = ['CODE128', 'CODE39', 'EAN13', 'ITF', 'QR']

// 常用纸张，一键填尺寸
const paperPresets = [
  { label: 'A4 210×297', w: 210, h: 297, o: 'portrait' },
  { label: 'A4 横 297×210', w: 297, h: 210, o: 'landscape' },
  { label: 'A5 148×210', w: 148, h: 210, o: 'portrait' },
  { label: '条码 80×50', w: 80, h: 50, o: 'landscape' },
  { label: '小票 76×130', w: 76, h: 130, o: 'portrait' }
]

function applyPaper(p) {
  form.pageWidth = p.w
  form.pageHeight = p.h
  form.pageOrientation = p.o
}

const columns = [
  { prop: 'templateName', label: '模板名称', minWidth: 180 },
  { prop: 'typeName', label: '单据类型', width: 140 },
  { prop: 'sizeText', label: '纸张', width: 175 },
  { prop: 'defaultText', label: '默认', width: 70, align: 'center' }
]

const typeMap = () => Object.fromEntries(types.value.map((t) => [t.key, t.name]))
const typeName = (key) => typeMap()[key] || key || '-'
const designerOf = (key) => !!types.value.find((t) => t.key === key)?.designer

async function loadTypes() {
  try {
    const r = await slipTemplateCenterApi.types()
    types.value = r?.list || []
  } catch (e) {
    types.value = []
  }
}

async function fetchRows() {
  const r = await slipTemplateCenterApi.list({ type: filterType.value || '', keyword: keyword.value.trim() })
  const list = (r?.list || []).map((x) => ({
    ...x,
    typeName: typeName(x.templateType),
    sizeText: `${Number(x.pageWidth)} × ${Number(x.pageHeight)} mm · ${x.pageOrientation === 'landscape' ? '横向' : '纵向'}`,
    defaultText: Number(x.isDefault) === 1 ? '默认' : '-',
    updatedAt: x.updatedAt || '-'
  }))
  rows.value = list
  return { list, total: list.length }
}

async function reload() {
  await loadTypes()
  await tableRef.value?.load()
}

/** 导出当前列表（含左侧单据类型筛选结果）为 CSV，Excel 可直接打开 */
function exportCsv() {
  const list = rows.value
  if (!list.length) { ElMessage.warning('当前没有可导出的模板'); return }
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['模板名称', '单据类型', '纸张', '默认', '打印机', '备注', '更新时间']
  const lines = [head.map(esc).join(',')]
  list.forEach((r) => {
    lines.push([r.templateName, r.typeName, r.sizeText, r.defaultText === '默认' ? '是' : '否',
      r.printerName || '', r.remark || '', r.updatedAt || ''].map(esc).join(','))
  })
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `套打模板_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
  ElMessage.success(`已导出 ${list.length} 套模板`)
}

function pickType(key) {
  filterType.value = key
  reload()
}

const dlg = ref(false)
const editing = ref(false)
const saving = ref(false)
const form = reactive(blankForm())

// ---- iText 模板（字段布局） ----
const fields = ref([])
const showJson = ref(false)
const fieldsJsonText = ref('')
const fieldTypes = [
  { value: 'text', label: '文字' },
  { value: 'label', label: '固定文字' },
  { value: 'table', label: '明细表格' },
  { value: 'barcode', label: '条码' },
  { value: 'qrcode', label: '二维码' }
]
// 这三类的版式由「设计」单据设计器（可视化画布）维护，不走字段布局
const fieldLayoutTypes = ['GUIDE', 'BARCODE', 'SETTLEMENT']

function syncJson() {
  fieldsJsonText.value = JSON.stringify(fields.value, null, 2)
}

function parseFields(raw) {
  if (!raw) return []
  let data = raw
  if (typeof raw === 'string') {
    const t = raw.trim()
    if (!t) return []
    try { data = JSON.parse(t) } catch (e) { return [] }
  }
  if (data && !Array.isArray(data) && Array.isArray(data.fields)) data = data.fields
  if (!Array.isArray(data)) return []
  return data.filter((x) => x && typeof x === 'object').map((x) => ({
    key: x.key || '',
    label: x.label || '',
    type: x.type || 'text',
    x: Number(x.x) || 0,
    y: Number(x.y) || 0,
    w: Number(x.w) || 40,
    h: Number(x.h) || 8,
    fontSize: Number(x.fontSize) || Number(form.fontSize) || 11,
    align: x.align || 'left',
    bold: !!x.bold,
    ...(x.type === 'table' ? { rowsKey: x.rowsKey || 'items', columns: x.columns || [] } : {})
  }))
}

function addField() {
  const n = fields.value.length
  fields.value.push({
    key: '', label: '', type: 'text', x: 15, y: 20 + n * 8, w: 60, h: 8,
    fontSize: Number(form.fontSize) || 11, align: 'left', bold: false
  })
  syncJson()
}

function removeField(i) {
  fields.value.splice(i, 1)
  syncJson()
}

function toggleJson() {
  showJson.value = !showJson.value
  if (showJson.value) syncJson()
}

function applyJson() {
  try {
    const data = JSON.parse(fieldsJsonText.value || '[]')
    const arr = Array.isArray(data) ? data : data?.fields
    if (!Array.isArray(arr)) throw new Error('顶层需为字段数组或 { fields: [...] }')
    fields.value = parseFields(arr)
    ElMessage.success(`已应用 ${fields.value.length} 个字段`)
    syncJson()
  } catch (e) {
    ElMessage.error(`JSON 不合法：${e?.message || e}`)
  }
}

async function loadBuiltin() {
  const type = form.templateType
  if (!type) return ElMessage.warning('请先选择单据类型')
  try {
    const r = await slipTemplateCenterApi.layout(type)
    const list = parseFields(r?.fields || [])
    if (!list.length) return ElMessage.warning('该类型暂无内置版式')
    fields.value = list
    syncJson()
    ElMessage.success(`已按「${typeName(type)}」内置版式载入 ${list.length} 个字段`)
  } catch (e) {
    ElMessage.error(e?.message || '载入内置版式失败')
  }
}

function blankForm() {
  return {
    id: '', templateType: '', templateName: '', pageWidth: 210, pageHeight: 297,
    pageOrientation: 'portrait', title: '', fontSize: 12, barcodeStyle: 'CODE128',
    barcodeHeight: 0, barcodeShowText: 0, sortNo: 10, remark: '', isDefault: 0
  }
}

function onTypeChange(key) {
  const t = types.value.find((x) => x.key === key)
  if (!t || editing.value) return
  form.pageWidth = Number(t.pageWidth) || 210
  form.pageHeight = Number(t.pageHeight) || 297
  form.pageOrientation = t.pageOrientation || 'portrait'
}

function openCreate() {
  editing.value = false
  Object.assign(form, blankForm())
  form.templateType = filterType.value || types.value[0]?.key || 'GUIDE'
  onTypeChange(form.templateType)
  fields.value = []
  showJson.value = false
  fieldsJsonText.value = ''
  dlg.value = true
}

async function openEdit(row) {
  editing.value = true
  Object.assign(form, blankForm(), {
    id: String(row.id),
    templateType: row.templateType,
    templateName: row.templateName,
    pageWidth: Number(row.pageWidth) || 210,
    pageHeight: Number(row.pageHeight) || 297,
    pageOrientation: row.pageOrientation || 'portrait',
    title: row.title || '',
    fontSize: Number(row.fontSize) || 12,
    barcodeStyle: row.barcodeStyle || 'CODE128',
    barcodeHeight: Number(row.barcodeHeight) || 0,
    barcodeShowText: Number(row.barcodeShowText) || 0,
    sortNo: Number(row.sortNo) || 10,
    remark: row.remark || '',
    isDefault: Number(row.isDefault) || 0
  })
  fields.value = []
  showJson.value = false
  fieldsJsonText.value = ''
  dlg.value = true
  try {
    const r = await slipTemplateCenterApi.get(row.id)
    const t = r?.item || r
    fields.value = parseFields(t?.fieldsJson)
    syncJson()
  } catch (e) {
    ElMessage.error(e?.message || '模板字段布局加载失败')
  }
}

async function submit() {
  if (!form.templateType) return ElMessage.warning('请选择单据类型')
  if (!form.templateName.trim()) return ElMessage.warning('请填写模板名称')
  const num = (v, d) => { const n = Number(String(v ?? '').trim()); return Number.isFinite(n) ? n : d }
  let payloadFields = fields.value
  if (showJson.value && fieldsJsonText.value.trim()) {
    try {
      const data = JSON.parse(fieldsJsonText.value)
      const arr = Array.isArray(data) ? data : data?.fields
      if (!Array.isArray(arr)) throw new Error('顶层需为字段数组或 { fields: [...] }')
      payloadFields = arr
    } catch (e) {
      return ElMessage.error(`字段布局 JSON 不合法：${e?.message || e}`)
    }
  }
  saving.value = true
  try {
    await slipTemplateCenterApi.save({
      id: form.id,
      templateType: form.templateType,
      templateName: form.templateName.trim(),
      pageWidth: num(form.pageWidth, 210),
      pageHeight: num(form.pageHeight, 297),
      pageOrientation: form.pageOrientation,
      title: form.title,
      fontSize: num(form.fontSize, 12),
      barcodeStyle: form.barcodeStyle,
      barcodeHeight: num(form.barcodeHeight, 0),
      barcodeShowText: form.barcodeShowText,
      sortNo: num(form.sortNo, 10),
      remark: form.remark,
      isDefault: form.isDefault,
      fieldsJson: payloadFields
    })
    ElMessage.success(editing.value ? '模板已修改' : '模板已新增')
    dlg.value = false
    await reload()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

// ---- 预览 ----
const pvDlg = ref(false)
const pvUrl = ref('')
const pvName = ref('')
const pvLoading = ref(false)

async function openPreview(row) {
  pvName.value = row.templateName
  pvDlg.value = true
  pvLoading.value = true
  if (pvUrl.value) {
    URL.revokeObjectURL(pvUrl.value)
    pvUrl.value = ''
  }
  try {
    const blob = await slipTemplateCenterApi.preview(row.id)
    pvUrl.value = URL.createObjectURL(blob)
  } catch (e) {
    ElMessage.error(e?.message || '预览失败')
  } finally {
    pvLoading.value = false
  }
}

function closePreview() {
  if (pvUrl.value) {
    URL.revokeObjectURL(pvUrl.value)
    pvUrl.value = ''
  }
}

async function copyOne(row) {
  try {
    await slipTemplateCenterApi.copy(row.id)
    ElMessage.success('已复制为副本')
    await reload()
  } catch (e) {
    ElMessage.error(e?.message || '复制失败')
  }
}

async function setDefault(row) {
  try {
    await slipTemplateCenterApi.setDefault(row.id)
    ElMessage.success(`已设为「${typeName(row.templateType)}」的默认模板`)
    await reload()
  } catch (e) {
    ElMessage.error(e?.message || '设置失败')
  }
}

async function remove(row) {
  await ElMessageBox.confirm(`确认删除模板「${row.templateName}」？删除后该类单据将使用其余模板。`, '删除确认', {
    type: 'warning'
  }).catch(() => { throw new Error('cancel') })
  try {
    await slipTemplateCenterApi.remove(row.id)
    ElMessage.success('已删除')
    await reload()
  } catch (e) {
    if (e?.message !== 'cancel') ElMessage.error(e?.message || '删除失败')
  }
}

function openDesign(row) {
  router.push({ path: '/system/slip-design', query: { type: row.templateType, id: String(row.id) } })
}

onMounted(async () => {
  await loadTypes()
  await tableRef.value?.load()
})
</script>

<style scoped lang="scss">
.tpl-page { min-height: 100%; }
.tpl-wrap { display: flex; gap: 14px; align-items: flex-start; }
.tpl-nav {
  flex: 0 0 196px; background: #fff; border: 1px solid #e6ebf2; border-radius: 10px; padding: 8px;
  display: flex; flex-direction: column; gap: 2px;
}
.nav-item {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 9px 10px; border-radius: 8px; cursor: pointer; font-size: 13px; color: #354052;
  transition: background .15s, color .15s;
  &:hover { background: #f4f8f7; }
  &.on { background: #eaf5f2; color: #0f766e; font-weight: 600; }
  .c { font-size: 12px; color: #8a94a6; }
  &.on .c { color: #0f766e; }
}
.tpl-main { flex: 1; min-width: 0; }
.tb-line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.tb-tip { font-size: 12px; color: #8a94a6; }
.type-chip {
  display: inline-block; padding: 1px 8px; border-radius: 6px; font-size: 12px;
  background: #f1f5f9; color: #334155; border: 1px solid #e2e8f0;
}
.def-chip {
  display: inline-block; padding: 1px 8px; border-radius: 6px; font-size: 12px; font-weight: 600;
  background: #eaf5f2; color: #0f766e; border: 1px solid #cfe9e3;
}
.text-muted { color: #98a2b3; }
.hint { margin-left: 8px; font-size: 12px; color: #8a94a6; }

/* 抽屉：分组卡片式排版 */
.tpl-drawer { display: flex; flex-direction: column; gap: 12px; }
.sec {
  padding: 15px 14px 4px; border: 1px solid #e8edf3; border-radius: 10px; background: #fff;
  :deep(.el-form-item) { margin-bottom: 14px; padding-top: 12px; }
  :deep(.el-form-item__content) { position: relative; }
  /* 表单项静态标签（开关、单选这类没有输入框的）：统一成同款蓝色小标签 */
  :deep(.el-form-item__label) {
    font-size: 10.5px; font-weight: 600; color: var(--hms-primary, #1668dc);
    line-height: 1.4; padding: 0 0 3px;
  }
  /* 文本 / 文本域 / 下拉的标签：一律压在控件左上角的边框线上 */
  :deep(.ff-lb-top) {
    position: absolute; left: 9px; top: -1px; transform: translateY(-50%);
    z-index: 6; margin: 0; padding: 0 5px; max-width: calc(100% - 18px);
    font-size: 10.5px; line-height: 1.45; font-weight: 600;
    color: var(--hms-primary, #1668dc); background: #fff; border-radius: 3px;
    white-space: nowrap; pointer-events: none;
  }
}
.sec-h { display: flex; align-items: baseline; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.sec-t {
  position: relative; padding-left: 9px; font-size: 13.5px; font-weight: 600; color: #0f766e;
  &::before {
    content: ''; position: absolute; left: 0; top: 2px; bottom: 2px; width: 3px;
    border-radius: 2px; background: #0f766e;
  }
}
.sec-d { font-size: 12px; color: #98a2b3; }
.grid { display: grid; gap: 0 14px; }
.g-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.g-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.paper-picks { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
.pick {
  padding: 3px 10px; border: 1px solid #e2e8f0; border-radius: 14px; background: #f8fafc;
  font-size: 12px; color: #475569; cursor: pointer; transition: .15s;
  &:hover { border-color: #9fd6cd; color: #0f766e; background: #f2fbf9; }
  &.on { border-color: #0f766e; background: #eaf5f2; color: #0f766e; font-weight: 600; }
}
.sw-line { display: flex; align-items: center; gap: 8px; height: 32px; }
.sw-tip { font-size: 12px; color: #8a94a6; }
.ft-sum { margin-right: auto; font-size: 12px; color: #8a94a6; }
:deep(.el-drawer__footer) { display: flex; align-items: center; gap: 8px; border-top: 1px solid #eef2f6; }

/* 预览弹窗 */
.pv-head { margin: -4px 0 8px; font-size: 12px; color: #8a94a6; }
.pv-body {
  height: 68vh; min-height: 420px; border-radius: 8px; overflow: hidden; background: #f3f5f8;
}
.pv-frame { display: block; width: 100%; height: 100%; border: 0; background: #fff; }
.pv-empty { display: flex; align-items: center; justify-content: center; height: 100%; font-size: 13px; color: #98a2b3; }
@media (max-width: 520px) {
  .g-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 420px) {
  .g-2, .g-3 { grid-template-columns: 1fr; }
  .ft-sum { display: none; }
}
.tpl-layout {
  margin-top: 0; padding: 14px; border: 1px solid #e8edf3; border-radius: 10px; background: #fff;
}
.lp-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 8px;
}
.lp-title {
  position: relative; padding-left: 9px; font-size: 13.5px; font-weight: 600; color: #0f766e;
  &::before {
    content: ''; position: absolute; left: 0; top: 2px; bottom: 2px; width: 3px;
    border-radius: 2px; background: #0f766e;
  }
}
.lp-sub { margin-left: 8px; font-size: 12px; font-weight: 400; color: #98a2b3; }
.lp-note {
  margin: 0 0 8px; padding: 7px 10px; border-radius: 8px; font-size: 12px; line-height: 1.6;
  color: #5b6b7c; background: #f2f8f7; border: 1px solid #d9ece9;
}
.lp-ops { display: flex; gap: 6px; flex-wrap: wrap; }
.lp-table {
  background: #fff;
  :deep(.cell) { padding: 0 5px !important; }
  :deep(.el-input-number) { width: 100% !important; }
  :deep(.el-input__inner) { padding-left: 5px; padding-right: 3px; text-align: left !important; }
  :deep(.el-table__cell) { padding: 4px 0; }
}
.lp-empty {
  padding: 16px 10px; font-size: 12px; color: #98a2b3;
  width: 100%; min-width: 320px; max-width: 460px; margin: 0 auto;
  white-space: normal; line-height: 1.8; text-align: center;
}
.lp-tip {
  margin-top: 8px; font-size: 12px; color: #8a94a6; line-height: 1.6;
  code { padding: 0 4px; border-radius: 4px; background: #eef2f6; color: #475569; font-size: 11px; }
}
.lp-json { margin-top: 10px; }
@media (max-width: 900px) {
  .tpl-wrap { flex-direction: column; }
  .tpl-nav { flex: none; width: 100%; flex-direction: row; flex-wrap: wrap; }
  .nav-item { padding: 7px 10px; }
}
</style>
