<template>
  <div class="or-page">
    <div class="kpi-row">
      <div class="kpi">
        <div class="kpi-t">台账总数</div>
        <div class="kpi-v">{{ ov.total || 0 }}</div>
        <div class="kpi-s">涉及 {{ ov.personCount || 0 }} 人 · {{ ov.unitCount || 0 }} 家单位</div>
      </div>
      <div class="kpi warn" @click="pickState(0)">
        <div class="kpi-t">待上报</div>
        <div class="kpi-v">{{ ov.pending || 0 }}</div>
        <div class="kpi-s">退回 {{ ov.returned || 0 }} · 作废 {{ ov.voided || 0 }}</div>
      </div>
      <div class="kpi" @click="pickState(1)">
        <div class="kpi-t">已上报</div>
        <div class="kpi-v">{{ ov.reported || 0 }}</div>
        <div class="kpi-s">本月上报 {{ ov.monthReported || 0 }} 条</div>
      </div>
      <div class="kpi danger">
        <div class="kpi-t">疑似职业病</div>
        <div class="kpi-v">{{ ov.suspected || 0 }}</div>
        <div class="kpi-s">目录 {{ cat.occ || 0 }} 条 · 因素映射 {{ cat.mapping || 0 }} 条</div>
      </div>
      <div class="kpi warn">
        <div class="kpi-t">职业禁忌证</div>
        <div class="kpi-v">{{ ov.contra || 0 }}</div>
        <div class="kpi-s">目录 {{ cat.ban || 0 }} 条</div>
      </div>
      <div class="kpi" @click="switchTab('batch')">
        <div class="kpi-t">上报批次</div>
        <div class="kpi-v">{{ ov.batchCount || 0 }}</div>
        <div class="kpi-s">{{ ov.lastBatch ? '最近 ' + ov.lastBatch.batchNo : '尚未生成上报包' }}</div>
      </div>
    </div>

    <section class="or-card">
      <div class="list-toolbar">
        <el-radio-group v-model="tab" size="small" @change="onTab">
          <el-radio-button label="ledger">台账</el-radio-button>
          <el-radio-button label="batch">上报批次</el-radio-button>
        </el-radio-group>

        <template v-if="tab === 'ledger'">
          <el-input v-model="filters.keyword" class="kw" clearable placeholder="姓名 / 体检号 / 单位"
            @keyup.enter="resetAndLoad" @clear="resetAndLoad" />
          <el-select v-model="filters.conclusionType" class="sel" clearable placeholder="结论类型"
            @change="resetAndLoad">
            <el-option label="疑似职业病" :value="1" />
            <el-option label="职业禁忌证" :value="2" />
          </el-select>
          <el-select v-model="filters.reportState" class="sel" clearable placeholder="上报状态"
            @change="resetAndLoad">
            <el-option label="待上报" :value="0" />
            <el-option label="已上报" :value="1" />
            <el-option label="退回" :value="2" />
            <el-option label="作废" :value="9" />
          </el-select>
          <el-select v-model="filters.examStage" class="sel" clearable placeholder="体检类别"
            @change="resetAndLoad">
            <el-option v-for="s in STAGE_OPTIONS" :key="s" :label="s" :value="s" />
          </el-select>
        </template>

        <div class="bar-right">
          <el-dropdown v-if="tab === 'ledger'" trigger="click" @command="onExportCmd">
            <el-button :icon="Download">
              导出<el-icon class="el-icon--right"><ArrowDown /></el-icon>
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="zip">导出上报包（ZIP · 生成上报批次）</el-dropdown-item>
                <el-dropdown-item command="csv">导出清单（CSV · 当前筛选）</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
          <el-button v-if="tab === 'ledger'" type="primary" plain :icon="Search" :loading="scanning"
            title="按危害因素 × 总检诊断扫描生成台账" @click="doScan">扫描</el-button>
          <el-button v-if="tab === 'ledger'" :icon="Plus" title="手工登记疑似职业病 / 职业禁忌证"
            @click="openCreate">登记</el-button>
          <el-button :icon="Refresh" @click="reloadAll">刷新</el-button>
        </div>
      </div>

      <!-- 台账 -->
      <div v-show="tab === 'ledger'" class="list-table">
        <div class="tbl">
          <el-table :data="latList" v-loading="latLoading" height="100%" size="small" border
            @selection-change="onSelect" @row-dblclick="openDetail">
            <el-table-column type="selection" width="38" />
            <el-table-column label="报告卡编号" width="116">
              <template #default="{ row }"><span class="code">{{ row.reportNo }}</span></template>
            </el-table-column>
            <el-table-column prop="name" label="姓名" width="62" show-overflow-tooltip />
            <el-table-column prop="peNo" label="体检号" width="120" show-overflow-tooltip />
            <el-table-column prop="unitName" label="单位" min-width="92" show-overflow-tooltip />
            <el-table-column prop="examStage" label="体检类别" width="68" align="center">
              <template #default="{ row }">{{ row.examStage || '—' }}</template>
            </el-table-column>
            <el-table-column label="结论" width="84" align="center">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" disable-transitions :type="CONC_TYPE_TAG[row.conclusionType]">
                  {{ CONC_TYPE_NAME[row.conclusionType] }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="疑似/禁忌病名" min-width="130" show-overflow-tooltip>
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openDetail(row)">{{ row.diseaseName }}</el-button>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="76" align="center">
              <template #default="{ row }">
                <el-tag size="small" disable-transitions :type="REPORT_STATE_TAG[row.reportState]">
                  {{ REPORT_STATE_NAME[row.reportState] }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="报告时间" width="124" align="center">
              <template #default="{ row }">
                <span class="muted nowrap">{{ shortTime(row.reportTime || row.createdAt) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="96" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
                <el-button link type="primary" size="small" @click="openState(row)">状态</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <div class="empty">
                暂无台账。可点「扫描生成」按危害因素 × 总检诊断自动匹配
                （职业健康在册 {{ cat.occPerson || 0 }} 人、危害因素 {{ cat.factor || 0 }} 项；尚未录总检诊断的人不会命中），
                或用「手工登记」按人补录。
              </div>
            </template>
          </el-table>
        </div>
        <div class="pager" v-if="latTotal > 0">
          <el-pagination v-model:current-page="latPage" v-model:page-size="latSize" :total="latTotal"
            :page-sizes="[20, 50, 100]" layout="total, sizes, prev, pager, next" size="small"
            @current-change="loadLedger" @size-change="onLatSize" />
        </div>
      </div>

      <!-- 上报批次 -->
      <div v-show="tab === 'batch'" class="list-table">
        <div class="tbl">
          <el-table :data="batchList" v-loading="batchLoading" height="100%" size="small" border>
            <el-table-column label="批次号" width="124">
              <template #default="{ row }"><span class="code">{{ row.batchNo }}</span></template>
            </el-table-column>
            <el-table-column prop="batchDate" label="批次日期" width="94" align="center" />
            <el-table-column prop="scopeDesc" label="上报范围" min-width="148" show-overflow-tooltip />
            <el-table-column label="人数" width="56" align="center">
              <template #default="{ row }">{{ row.personCount }}</template>
            </el-table-column>
            <el-table-column label="条数" width="56" align="center">
              <template #default="{ row }">{{ row.reportCount }}</template>
            </el-table-column>
            <el-table-column label="疑似" width="56" align="center">
              <template #default="{ row }"><span class="num-danger">{{ row.suspected }}</span></template>
            </el-table-column>
            <el-table-column label="禁忌" width="56" align="center">
              <template #default="{ row }"><span class="num-warn">{{ row.contra }}</span></template>
            </el-table-column>
            <el-table-column prop="fileName" label="上报包文件" min-width="190" show-overflow-tooltip />
            <el-table-column label="状态" width="70" align="center">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" disable-transitions :type="row.status === 2 ? 'success' : 'info'">
                  {{ row.statusName || '已生成' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="86" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="downloadRow(row)">下载</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <div class="empty">
                还没有生成过上报包。在台账页点「导出上报包」，选范围后即生成 ZIP（台账 CSV + manifest.json），
                并在此留痕可重复下载。
              </div>
            </template>
          </el-table>
        </div>
        <div class="pager" v-if="batchTotal > 0">
          <el-pagination v-model:current-page="batchPageNum" v-model:page-size="batchSize" :total="batchTotal"
            :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next" size="small"
            @current-change="loadBatch" @size-change="onBatchSize" />
        </div>
      </div>
    </section>

    <!-- 手工登记 / 编辑 -->
    <el-dialog v-model="formOpen" :title="form.reportId ? '编辑台账' : '手工登记疑似职业病 / 职业禁忌证'"
      width="660" :close-on-click-modal="false" append-to-body>
      <el-form :model="form" label-position="top" class="dlg-form">
        <el-form-item label="体检号">
          <el-select v-model="form.peNo" filterable remote clearable :remote-method="searchPersons"
            :loading="personLoading" placeholder="输入姓名 / 体检号 / 单位检索职业健康体检人员"
            style="width: 100%" @change="onPickPerson">
            <el-option v-for="p in personOptions" :key="p.peNo" :label="p.peNo + ' · ' + p.name"
              :value="p.peNo">
              <span>{{ p.name }}</span>
              <span class="opt-sub">{{ p.peNo }} · {{ p.unitName }} · {{ p.examStage }}</span>
            </el-option>
          </el-select>
        </el-form-item>
        <div class="grid2">
          <el-form-item label="结论类型">
            <el-radio-group v-model="form.conclusionType" @change="onTypeChange">
              <el-radio :label="1">疑似职业病</el-radio>
              <el-radio :label="2">职业禁忌证</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="体检类别">
            <el-select v-model="form.examStage" clearable placeholder="按登记带出" style="width: 100%">
              <el-option v-for="s in STAGE_OPTIONS" :key="s" :label="s" :value="s" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="疑似职业病 / 职业禁忌证名称">
          <el-select v-model="form.diseaseName" filterable remote clearable :remote-method="searchCatalog"
            :loading="catalogLoading" placeholder="从目录检索（也可直接输入）" style="width: 100%"
            @change="onPickDisease">
            <el-option v-for="d in catalogOptions" :key="d.id" :label="d.diseaseName" :value="d.diseaseName">
              <span>{{ d.diseaseName }}</span>
              <span class="opt-sub">{{ d.diseaseCode }}</span>
            </el-option>
          </el-select>
        </el-form-item>
        <div class="grid2">
          <el-form-item label="命中诊断（总检 / 体检结论）">
            <el-input v-model="form.hitDiag" clearable placeholder="如：血铅偏高" />
          </el-form-item>
          <el-form-item label="命中危害因素">
            <el-input v-model="form.hitFactor" clearable placeholder="如：铅及其无机化合物" />
          </el-form-item>
        </div>
        <el-form-item label="接触危害因素（随体检登记带出，可改）">
          <el-input v-model="form.factorNames" clearable placeholder="多项用「、」分隔" />
        </el-form-item>
        <el-form-item label="判定依据（标准条款）">
          <el-input v-model="form.evidence" type="textarea" :rows="2"
            placeholder="如：依据 GBZ 37《职业性慢性铅中毒的诊断》…" />
        </el-form-item>
        <el-form-item label="检查结论">
          <el-input v-model="form.conclusionText" type="textarea" :rows="2"
            placeholder="如：本次体检发现血铅升高，结合铅接触史，疑为职业性慢性铅中毒" />
        </el-form-item>
        <el-form-item label="处理建议">
          <el-input v-model="form.suggestion" type="textarea" :rows="2"
            placeholder="如：建议到职业病诊断机构进一步诊断，并按规定向卫生健康行政部门报告" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" clearable placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveForm">保存</el-button>
      </template>
    </el-dialog>

    <!-- 状态流转 -->
    <el-dialog v-model="stateOpen" title="上报状态" width="440" :close-on-click-modal="false" append-to-body>
      <el-form label-position="top">
        <el-form-item :label="'报告卡 ' + (stateRow.reportNo || '') + ' · ' + (stateRow.name || '')">
          <el-radio-group v-model="stateForm.state">
            <el-radio :label="1">标记已上报</el-radio>
            <el-radio :label="2">退回</el-radio>
            <el-radio :label="9">作废</el-radio>
            <el-radio :label="0">恢复待上报</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注（退回原因 / 上报说明）">
          <el-input v-model="stateForm.remark" type="textarea" :rows="2" placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="stateOpen = false">取消</el-button>
        <el-button type="primary" :loading="stateSaving" @click="saveState">确定</el-button>
      </template>
    </el-dialog>

    <!-- 导出上报包 -->
    <el-dialog v-model="expOpen" title="导出职业健康直报上报包" width="480" :close-on-click-modal="false"
      append-to-body>
      <el-form label-position="top">
        <el-form-item label="上报范围">
          <el-radio-group v-model="expForm.scopeType">
            <el-radio label="ALL">全部待上报（{{ ov.pending || 0 }} 条）</el-radio>
            <el-radio label="UNIT">按单位</el-radio>
            <el-radio label="SELECTED" :disabled="!selRows.length">勾选（{{ selRows.length }} 条）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="expForm.scopeType === 'UNIT'" label="单位">
          <el-select v-model="expForm.unitId" filterable clearable placeholder="选择单位" style="width: 100%">
            <el-option v-for="u in unitOptions" :key="u.unitId" :label="u.unitName" :value="u.unitId" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="expForm.remark" clearable placeholder="如：2027 年 1 月月报" />
        </el-form-item>
      </el-form>
      <div class="tip">上报包为 ZIP：<b>疑似职业病与职业禁忌证台账.csv</b>（UTF-8 BOM，可直接用 Excel 打开）
        + <b>manifest.json</b>（批次号、条数、列名）。</div>
      <template #footer>
        <el-button @click="expOpen = false">取消</el-button>
        <el-button type="primary" :loading="exporting" @click="doExport">生成并下载</el-button>
      </template>
    </el-dialog>

    <!-- 详情抽屉 -->
    <el-drawer v-model="detailOpen" :size="760" :with-header="false" append-to-body>
      <div v-if="cur" class="dw">
        <div class="dw-head">
          <div class="dw-name">
            {{ cur.name }}
            <span class="dw-sex">{{ cur.sexName }} {{ cur.age }} 岁</span>
            <el-tag size="small" disable-transitions :type="CONC_TYPE_TAG[cur.conclusionType]">
              {{ CONC_TYPE_NAME[cur.conclusionType] }}
            </el-tag>
            <el-tag size="small" disable-transitions :type="REPORT_STATE_TAG[cur.reportState]">
              {{ REPORT_STATE_NAME[cur.reportState] }}
            </el-tag>
          </div>
          <div class="dw-meta">
            报告卡 <span class="code">{{ cur.reportNo }}</span>
            · 体检号 <span class="code">{{ cur.peNo }}</span>
            · {{ cur.batchNo ? '批次 ' + cur.batchNo : '未编入上报包' }}
          </div>
        </div>

        <div class="sec">
          <div class="sec-t">结论与依据</div>
          <div class="kv">
            <div class="kv-i"><label>病名</label><b>{{ cur.diseaseName }}</b></div>
            <div class="kv-i"><label>目录编码</label><span class="code">{{ cur.diseaseCode || '—' }}</span></div>
            <div class="kv-i"><label>命中诊断</label><span>{{ cur.hitDiag || '—' }}</span></div>
            <div class="kv-i"><label>命中因素</label><span>{{ cur.hitFactor || '—' }}</span></div>
            <div class="kv-i wide"><label>检查结论</label><span>{{ cur.conclusionText || '—' }}</span></div>
            <div class="kv-i wide"><label>判定依据</label><span>{{ cur.evidence || '—' }}</span></div>
            <div class="kv-i wide"><label>处理建议</label><span>{{ cur.suggestion || '—' }}</span></div>
            <div class="kv-i wide"><label>备注</label><span>{{ cur.remark || '—' }}</span></div>
          </div>
        </div>

        <div class="sec">
          <div class="sec-t">人员与作业</div>
          <div class="kv">
            <div class="kv-i"><label>单位</label><span>{{ cur.unitName || '—' }}</span></div>
            <div class="kv-i"><label>车间/部门</label><span>{{ cur.deptName || '—' }}</span></div>
            <div class="kv-i"><label>工种</label><span>{{ cur.jobName || '—' }}</span></div>
            <div class="kv-i"><label>接触工龄</label><span>{{ cur.exposureYears != null ? cur.exposureYears + ' 年' : '—' }}</span></div>
            <div class="kv-i"><label>体检类别</label><span>{{ cur.examStage || '—' }}</span></div>
            <div class="kv-i"><label>体检日期</label><span>{{ cur.examDate || '—' }}</span></div>
            <div class="kv-i"><label>身份证</label><span class="code">{{ cur.idCardNo || '—' }}</span></div>
            <div class="kv-i"><label>电话</label><span>{{ cur.phone || '—' }}</span></div>
            <div class="kv-i wide"><label>接触危害因素</label><span>{{ cur.factorNames || '—' }}</span></div>
          </div>
        </div>

        <div class="sec">
          <div class="sec-t">危害因素（按登记解析）</div>
          <div v-if="(cur.factors || []).length" class="fac-list">
            <div v-for="f in cur.factors" :key="f.id" class="fac">
              <b>{{ f.factorName }}</b>
              <span class="fac-t">{{ f.occType }} · {{ f.factorCode }}</span>
              <span class="fac-c">禁忌 {{ f.banCount || 0 }} · 疑似 {{ f.susCount || 0 }}</span>
            </div>
          </div>
          <div v-else class="empty-inline">未解析出危害因素</div>
        </div>

        <div class="sec">
          <div class="sec-t">总检诊断（匹配来源）</div>
          <el-table v-if="(cur.diags || []).length" :data="cur.diags" size="small" border>
            <el-table-column prop="diagName" label="诊断" min-width="240" show-overflow-tooltip />
            <el-table-column prop="deptName" label="科室" width="110" />
            <el-table-column label="星标" width="66" align="center">
              <template #default="{ row }">{{ row.star }}</template>
            </el-table-column>
            <el-table-column prop="suggestion" label="建议" min-width="180" show-overflow-tooltip />
          </el-table>
          <div v-else class="empty-inline">尚无总检诊断 —— 这类人员无法自动命中，需人工判定后手工登记</div>
        </div>

        <div class="sec">
          <div class="sec-t">阳性明细</div>
          <el-table v-if="(cur.positive || []).length" :data="cur.positive" size="small" border>
            <el-table-column prop="deptName" label="科室" width="100" />
            <el-table-column prop="itemName" label="项目" min-width="130" show-overflow-tooltip />
            <el-table-column prop="rawText" label="结果" min-width="150" show-overflow-tooltip />
            <el-table-column prop="refRange" label="参考范围" width="120" show-overflow-tooltip />
            <el-table-column prop="positiveFlag" label="标记" width="70" align="center" />
          </el-table>
          <div v-else class="empty-inline">无阳性记录</div>
        </div>

        <div class="sec">
          <div class="sec-t">上报留痕</div>
          <el-table v-if="(cur.batches || []).length" :data="cur.batches" size="small" border>
            <el-table-column label="批次号" width="140">
              <template #default="{ row }"><span class="code">{{ row.batchNo }}</span></template>
            </el-table-column>
            <el-table-column prop="batchDate" label="批次日期" width="104" />
            <el-table-column prop="fileName" label="文件" min-width="200" show-overflow-tooltip />
            <el-table-column label="操作" width="76" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="downloadRow(row)">下载</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div v-else class="empty-inline">尚未随批次上报（生成上报包后自动记入）</div>
        </div>

        <div class="dw-foot">
          <el-button type="danger" plain @click="removeCur">删除台账</el-button>
          <div class="grow" />
          <el-button @click="openState(cur)">状态</el-button>
          <el-button type="primary" plain @click="openEdit(cur)">编辑</el-button>
          <el-button type="primary" @click="detailOpen = false">关闭</el-button>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
/**
 * 职业健康直报 · 疑似职业病与职业禁忌证台账（P2-4）
 *
 * 口径（不猜词）：
 *  危害因素(pe_occ_factor) ──pe_occ_factor_disease──▶ 病名目录(pe_occ_disease)
 *  病名目录 ──核心词互含──▶ 该人总检诊断(general_check_diagnosis.diag_name)
 * 命中即入台账；没有任何总检诊断的人不会命中（可在本页手工登记）。
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowDown, Download, Plus, Refresh, Search } from '@element-plus/icons-vue'
import {
  occReportApi, downloadBatchZip, REPORT_STATE_NAME, REPORT_STATE_TAG,
  CONC_TYPE_NAME, CONC_TYPE_TAG, STAGE_OPTIONS
} from '@/utils/occReport'

/* --- 概览 --- */
const ov = reactive({})
const cat = ref({})

/* --- 页签与筛选 --- */
const tab = ref('ledger')
const filters = reactive({ keyword: '', conclusionType: '', reportState: '', examStage: '' })

/* --- 台账 --- */
const latList = ref([])
const latTotal = ref(0)
const latPage = ref(1)
const latSize = ref(20)
const latLoading = ref(false)
const selRows = ref([])
const scanning = ref(false)

/* --- 批次 --- */
const batchList = ref([])
const batchTotal = ref(0)
const batchPageNum = ref(1)
const batchSize = ref(10)
const batchLoading = ref(false)

/* --- 单位下拉（从台账数据汇总，避免额外接口） --- */
const unitOptions = ref([])

/* --- 详情 --- */
const detailOpen = ref(false)
const cur = ref(null)

/* --- 登记表单 --- */
const formOpen = ref(false)
const saving = ref(false)
const personLoading = ref(false)
const personOptions = ref([])
const catalogLoading = ref(false)
const catalogOptions = ref([])
const form = reactive({
  reportId: '', peNo: '', conclusionType: 1, diseaseName: '', diseaseCode: '',
  hitDiag: '', hitFactor: '', factorNames: '', examStage: '',
  evidence: '', conclusionText: '', suggestion: '', remark: ''
})

/* --- 状态 --- */
const stateOpen = ref(false)
const stateSaving = ref(false)
const stateRow = ref({})
const stateForm = reactive({ state: 1, remark: '' })

/* --- 导出 --- */
const expOpen = ref(false)
const exporting = ref(false)
const expForm = reactive({ scopeType: 'ALL', unitId: '', remark: '' })

const shortTime = (v) => (v ? String(v).slice(0, 16) : '—')

async function loadOverview() {
  try {
    const r = await occReportApi.overview()
    Object.assign(ov, r || {})
    cat.value = (r && r.catalog) || {}
  } catch (e) { /* 静默 */ }
}

async function loadLedger() {
  latLoading.value = true
  try {
    const params = { ...filters, page: latPage.value, size: latSize.value }
    if (params.conclusionType === '' || params.conclusionType == null) delete params.conclusionType
    if (params.reportState === '' || params.reportState == null) delete params.reportState
    const r = await occReportApi.page(params)
    latList.value = (r && r.list) || []
    latTotal.value = Number((r && r.total) || 0)
    collectUnits(latList.value)
  } catch (e) {
    latList.value = []
    latTotal.value = 0
  } finally {
    latLoading.value = false
  }
}

function collectUnits(rows) {
  const map = new Map(unitOptions.value.map((u) => [String(u.unitId), u]))
  ;(rows || []).forEach((r) => {
    if (r.unitId && !map.has(String(r.unitId))) map.set(String(r.unitId), { unitId: String(r.unitId), unitName: r.unitName || r.unitId })
  })
  unitOptions.value = [...map.values()]
}

async function loadBatch() {
  batchLoading.value = true
  try {
    const r = await occReportApi.batchPage({ page: batchPageNum.value, size: batchSize.value })
    batchList.value = (r && r.list) || []
    batchTotal.value = Number((r && r.total) || 0)
  } catch (e) {
    batchList.value = []
    batchTotal.value = 0
  } finally {
    batchLoading.value = false
  }
}

function reloadAll() {
  loadOverview()
  if (tab.value === 'ledger') loadLedger()
  else loadBatch()
}

function resetAndLoad() {
  latPage.value = 1
  loadLedger()
}

function onLatSize() { latPage.value = 1; loadLedger() }
function onBatchSize() { batchPageNum.value = 1; loadBatch() }
function onTab(v) { v === 'ledger' ? loadLedger() : loadBatch() }
function switchTab(v) { tab.value = v; onTab(v) }
function onSelect(rows) { selRows.value = rows || [] }

/** 导出下拉：ZIP 上报包 / CSV 清单 */
function onExportCmd(cmd) {
  if (cmd === 'csv') exportCsv()
  else openExport()
}

function pickState(s) {
  tab.value = 'ledger'
  filters.reportState = s
  resetAndLoad()
}

/* ---------------- 扫描生成 ---------------- */
async function doScan() {
  try {
    await ElMessageBox.confirm(
      '将按每人的接触危害因素取出对应的《疑似职业病与职业禁忌证目录》病名，与其总检诊断做核心词匹配；'
      + '命中且未登记过的自动进入台账（不会覆盖已有台账）。是否继续？',
      '扫描生成台账', { confirmButtonText: '开始扫描', cancelButtonText: '取消' }
    )
  } catch (e) { return }
  scanning.value = true
  try {
    const r = await occReportApi.scan()
    ElMessage({ type: (r && r.created > 0) ? 'success' : 'info', message: (r && r.message) || '扫描完成', duration: 6000 })
    reloadAll()
  } catch (e) { /* 拦截器已提示 */ } finally {
    scanning.value = false
  }
}

/* ---------------- 登记表单 ---------------- */
function resetForm() {
  Object.assign(form, {
    reportId: '', peNo: '', conclusionType: 1, diseaseName: '', diseaseCode: '',
    hitDiag: '', hitFactor: '', factorNames: '', examStage: '',
    evidence: '', conclusionText: '', suggestion: '', remark: ''
  })
  personOptions.value = []
  catalogOptions.value = []
}

function openCreate() {
  resetForm()
  formOpen.value = true
  searchPersons('')
  searchCatalog('')
}

async function openEdit(row) {
  const d = await occReportApi.detail(row.reportId)
  if (!d) return
  Object.assign(form, {
    reportId: d.reportId, peNo: d.peNo, conclusionType: Number(d.conclusionType) || 1,
    diseaseName: d.diseaseName || '', diseaseCode: d.diseaseCode || '',
    hitDiag: d.hitDiag || '', hitFactor: d.hitFactor || '', factorNames: d.factorNames || '',
    examStage: d.examStage || '', evidence: d.evidence || '', conclusionText: d.conclusionText || '',
    suggestion: d.suggestion || '', remark: d.remark || ''
  })
  detailOpen.value = false
  formOpen.value = true
  searchCatalog(d.diseaseName || '')
}

async function searchPersons(kw) {
  personLoading.value = true
  try {
    const r = await occReportApi.persons(kw || '')
    personOptions.value = r || []
  } catch (e) { personOptions.value = [] } finally { personLoading.value = false }
}

async function onPickPerson(peNo) {
  if (!peNo) return
  try {
    const p = await occReportApi.person(peNo)
    if (!p) return
    form.factorNames = p.factorRaw || ''
    form.examStage = p.examStage || ''
  } catch (e) { /* 静默 */ }
}

async function searchCatalog(kw) {
  catalogLoading.value = true
  try {
    // 目录口径与台账口径相反：catalog type=1 是职业禁忌证、2 是疑似职业病；
    // 台账 conclusionType 1=疑似、2=禁忌，所以这里要换位。
    const type = String(form.conclusionType) === '2' ? '1' : '2'
    const r = await occReportApi.catalog(type, kw || '')
    catalogOptions.value = r || []
  } catch (e) { catalogOptions.value = [] } finally { catalogLoading.value = false }
}

function onTypeChange() {
  form.diseaseName = ''
  form.diseaseCode = ''
  searchCatalog('')
}

function onPickDisease(name) {
  const d = catalogOptions.value.find((x) => x.diseaseName === name)
  form.diseaseCode = d ? (d.diseaseCode || '') : form.diseaseCode
}

async function saveForm() {
  if (!form.peNo) { ElMessage.warning('请先选择体检号'); return }
  if (!form.diseaseName) { ElMessage.warning('请填写疑似职业病 / 职业禁忌证名称'); return }
  saving.value = true
  try {
    const body = { ...form, conclusionType: Number(form.conclusionType) || 1 }
    if (body.reportId === '') delete body.reportId
    const r = await occReportApi.save(body)
    ElMessage.success((r && r.message) || '已保存')
    formOpen.value = false
    reloadAll()
  } catch (e) { /* 拦截器已提示 */ } finally { saving.value = false }
}

/* ---------------- 详情 ---------------- */
async function openDetail(row) {
  try {
    const d = await occReportApi.detail(row.reportId)
    if (!d) { ElMessage.warning('台账不存在或已删除'); return }
    cur.value = d
    detailOpen.value = true
  } catch (e) { /* 拦截器已提示 */ }
}

/* ---------------- 状态流转 ---------------- */
function openState(row) {
  stateRow.value = row || {}
  stateForm.state = 1
  stateForm.remark = ''
  stateOpen.value = true
}

async function saveState() {
  stateSaving.value = true
  try {
    const r = await occReportApi.setState(stateRow.value.reportId, Number(stateForm.state), stateForm.remark)
    ElMessage.success((r && r.message) || '已更新')
    stateOpen.value = false
    reloadAll()
    if (detailOpen.value && cur.value && String(cur.value.reportId) === String(stateRow.value.reportId)) {
      openDetail({ reportId: cur.value.reportId })
    }
  } catch (e) { /* 拦截器已提示 */ } finally { stateSaving.value = false }
}

async function removeCur() {
  if (!cur.value) return
  try {
    await ElMessageBox.confirm(
      '删除报告卡 ' + cur.value.reportNo + '（' + cur.value.name + ' · ' + cur.value.diseaseName + '）？删除后不再进入上报包，不可恢复。',
      '删除台账', { confirmButtonText: '删除', cancelButtonText: '取消', confirmButtonClass: 'danger-btn' }
    )
  } catch (e) { return }
  try {
    await occReportApi.remove(cur.value.reportId)
    ElMessage.success('已删除')
    detailOpen.value = false
    reloadAll()
  } catch (e) { /* 拦截器已提示 */ }
}

/* ---------------- 导出上报包 ---------------- */
function openExport() {
  if (!Number(ov.pending || 0) && !selRows.value.length) {
    ElMessage.warning('当前没有待上报的台账，先登记或把退回/作废的恢复为待上报')
    return
  }
  expForm.scopeType = selRows.value.length ? 'SELECTED' : 'ALL'
  expForm.unitId = ''
  expForm.remark = ''
  expOpen.value = true
}

async function doExport() {
  if (expForm.scopeType === 'UNIT' && !expForm.unitId) { ElMessage.warning('请选择单位'); return }
  exporting.value = true
  try {
    const body = {
      scopeType: expForm.scopeType,
      unitId: expForm.scopeType === 'UNIT' ? String(expForm.unitId) : '',
      ids: expForm.scopeType === 'SELECTED' ? selRows.value.map((r) => r.reportId) : [],
      remark: expForm.remark
    }
    const r = await occReportApi.exportBatch(body)
    ElMessage.success((r && r.message) || '上报包已生成')
    expOpen.value = false
    reloadAll()
    if (r && r.batchNo) {
      try { await downloadBatchZip(r.batchNo, r.fileName) } catch (e) { ElMessage.warning('自动下载失败，可到「上报批次」页手动下载') }
    }
  } catch (e) { /* 拦截器已提示 */ } finally { exporting.value = false }
}

async function downloadRow(row) {
  try {
    await downloadBatchZip(row.batchNo, row.fileName)
    ElMessage.success('已开始下载 ' + (row.fileName || row.batchNo))
    loadOverview()
  } catch (e) {
    ElMessage.error(e.message || '下载失败')
  }
}

/* ---------------- 导出清单 CSV ---------------- */
const CSV_HEADER = ['报告卡编号', '体检号', '姓名', '性别', '年龄', '身份证号', '联系电话', '单位', '车间/部门',
  '工种', '接触工龄(年)', '接触危害因素', '体检类别', '体检日期', '结论类型', '疑似/禁忌病名',
  '命中诊断', '命中因素', '上报状态', '批次号', '报告时间', '报告人']

function csvCell(v) {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

async function exportCsv() {
  try {
    const r = await occReportApi.page({ ...filters, page: 1, size: 200 })
    const rows = (r && r.list) || []
    if (!rows.length) { ElMessage.warning('当前筛选没有数据可导出'); return }
    const lines = [CSV_HEADER.join(',')]
    rows.forEach((x) => {
      lines.push([
        x.reportNo, x.peNo, x.name, x.sexName, x.age, x.idCardNo, x.phone, x.unitName, x.deptName,
        x.jobName, x.exposureYears, x.factorNames, x.examStage, x.examDate,
        CONC_TYPE_NAME[x.conclusionType] || '', x.diseaseName, x.hitDiag, x.hitFactor,
        REPORT_STATE_NAME[x.reportState] || '', x.batchNo, x.reportTime, x.reportBy
      ].map(csvCell).join(','))
    })
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = '职业健康直报台账-' + new Date().toISOString().slice(0, 10) + '.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
    ElMessage.success('已导出 ' + rows.length + ' 条')
  } catch (e) {
    ElMessage.error('导出失败')
  }
}

onMounted(() => {
  loadOverview()
  loadLedger()
})
</script>

<style scoped>
.or-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 560px; gap: 10px; }

.kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px;
  padding: 8px 12px; cursor: pointer; transition: box-shadow .16s; }
.kpi:hover { box-shadow: 0 2px 10px rgba(15, 118, 110, .12); }
.kpi.warn { border-left-color: #d97706; }
.kpi.danger { border-left-color: #dd4a3a; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 22px; font-weight: 700; color: #111827; line-height: 1.22; font-variant-numeric: tabular-nums; }
.kpi-s { font-size: 10.5px; color: #9ca3af; }

.or-card { background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 10px 12px 8px;
  flex: 1; min-height: 0; display: flex; flex-direction: column; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 140px; }
.list-toolbar .sel { width: 96px; }
.bar-right { margin-left: auto; display: flex; gap: 8px; }
.list-table { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.tbl { flex: 1; min-height: 0; }
.pager { padding-top: 6px; display: flex; justify-content: flex-end; }

.code { font-family: Consolas, monospace; font-size: 12px; color: #0f766e; }
.muted { font-size: 11.5px; color: #94a3b8; }
.nowrap { white-space: nowrap; }
.empty { padding: 22px 12px; font-size: 12px; color: #9ca3af; line-height: 1.7; }
.empty-inline { padding: 8px 2px; font-size: 12px; color: #9ca3af; }
.num-danger { color: #dd4a3a; font-weight: 600; }
.num-warn { color: #d97706; font-weight: 600; }

.dlg-form .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
.opt-sub { float: right; margin-left: 12px; font-size: 11px; color: #94a3b8; }
.tip { margin-top: 2px; padding: 8px 10px; background: #f4f8fc; border-radius: 8px;
  font-size: 12px; color: #4b5563; line-height: 1.7; }
.tip b { color: #0f766e; }

.dw { display: flex; flex-direction: column; gap: 14px; padding: 2px 4px 8px; }
.dw-head { border-bottom: 1px solid #eef0f4; padding-bottom: 10px; }
.dw-name { display: flex; align-items: center; gap: 8px; font-size: 17px; font-weight: 700; color: #111827; }
.dw-sex { font-size: 12px; font-weight: 400; color: #6b7280; }
.dw-meta { margin-top: 6px; font-size: 12px; color: #6b7280; }

.sec-t { font-size: 12.5px; font-weight: 700; color: #0f766e; padding-left: 8px;
  border-left: 3px solid #0f766e; margin-bottom: 8px; line-height: 1.1; }
.kv { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px 12px; }
.kv-i { display: flex; flex-direction: column; gap: 2px; font-size: 12.5px; color: #111827;
  background: #fbfcfe; border: 1px solid #f0f2f6; border-radius: 8px; padding: 6px 9px; min-width: 0; }
.kv-i label { font-size: 11px; color: #9ca3af; }
.kv-i span, .kv-i b { word-break: break-all; line-height: 1.6; }
.kv-i.wide { grid-column: 1 / -1; }

.fac-list { display: flex; flex-wrap: wrap; gap: 8px; }
.fac { display: flex; align-items: center; gap: 8px; font-size: 12px; background: #f4f8fc;
  border: 1px solid #e6eef7; border-radius: 8px; padding: 5px 10px; }
.fac b { color: #0b2340; }
.fac-t { color: #64748b; }
.fac-c { color: #0f766e; }

.dw-foot { display: flex; align-items: center; gap: 8px; border-top: 1px solid #eef0f4; padding-top: 10px; }
.dw-foot .grow { flex: 1; }
</style>


