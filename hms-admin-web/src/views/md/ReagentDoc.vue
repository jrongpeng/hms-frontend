<template>
  <div class="page rd-page">
    <div class="rd-kpis">
      <div class="kpi"><span class="kv">{{ kpi.inMonth || 0 }}</span><span class="kl">本月入库单</span></div>
      <div class="kpi" :class="{ warn: kpi.inDraft > 0 }"><span class="kv">{{ kpi.inDraft || 0 }}</span><span class="kl">入库草稿</span></div>
      <div class="kpi"><span class="kv">{{ kpi.outMonth || 0 }}</span><span class="kl">本月出库单</span></div>
      <div class="kpi" :class="{ warn: kpi.outDraft > 0 }"><span class="kv">{{ kpi.outDraft || 0 }}</span><span class="kl">出库草稿</span></div>
      <div class="kpi" :class="{ warn: kpi.takeDraft > 0 }"><span class="kv">{{ kpi.takeDraft || 0 }}</span><span class="kl">盘点草稿</span></div>
      <div class="kpi" :class="{ hot: kpi.nearExpire > 0 }"><span class="kv">{{ kpi.nearExpire || 0 }}</span><span class="kl">临期批号</span></div>
      <div class="kpi"><span class="kv">{{ kpi.usageMonth || 0 }}</span><span class="kl">本月试剂使用</span></div>
      <div class="kpi-note">草稿不动库存，确认后才写批号库存与出入库流水；入库确认时批号不存在即自动建档、存在即累加。</div>
    </div>

    <el-tabs v-model="tab" class="rd-tabs">
      <!-- ============ 入库单 ============ -->
      <el-tab-pane label="入库单" name="in">
        <div class="rd-bar">
          <el-input v-model="inKeyword" placeholder="单号 / 供应商 / 随货单号" clearable style="width: 220px"
            @keyup.enter="reloadIn" @clear="reloadIn" />
          <el-select v-model="inStatus" placeholder="全部状态" style="width: 118px" @change="reloadIn">
            <el-option label="全部状态" value="" />
            <el-option label="草稿" value="DRAFT" />
            <el-option label="已确认" value="CONFIRMED" />
            <el-option label="已作废" value="CANCELLED" />
          </el-select>
          <el-button @click="reloadIn">查询</el-button>
          <span class="rd-hint">共 {{ inTotal }} 张</span>
          <span v-if="loadErr" class="rd-err">接口异常：{{ loadErr }}</span>
        </div>
        <ProTable ref="inTableRef" :columns="inColumns" :fetch="fetchIn" actions :action-width="116"
          storage-key="hms-cols-reagent-in" page-code="/md/reagent-doc" hide-export @load-error="onLoadError">
          <template #toolbar>
            <el-button type="primary" class="rd-primary" @click="openIn()">新建入库单</el-button>
          </template>
          <template #col-inType="{ row }">
            <span class="rd-badge info">{{ inTypeText(row.inType) }}</span>
          </template>
          <template #col-totalAmount="{ row }">¥{{ money(row.totalAmount) }}</template>
          <template #col-status="{ row }">
            <span class="rd-badge" :class="statusClass(row.status)">{{ statusText(row.status) }}</span>
          </template>
          <template #col-createTime="{ row }">{{ (row.createTime || '').slice(0, 10) || '—' }}</template>
          <template #actions="{ row }">
            <!-- el-table 会在 hidden-columns 里用空行渲染一次列模板，空行不渲染按钮，避免幽灵「详情」 -->
            <template v-if="row && (row.orderId ?? row.id)">
              <template v-if="row.status === 'DRAFT'">
                <el-button link @click="openIn(row)">改</el-button>
                <el-button link type="primary" @click="confirmIn(row)">确认</el-button>
                <el-button link type="danger" @click="cancelDoc('in', row)">作废</el-button>
              </template>
              <el-button v-else link type="primary" @click="openInDetail(row)">详情</el-button>
            </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 出库单 ============ -->
      <el-tab-pane label="出库单" name="out">
        <div class="rd-bar">
          <el-input v-model="outKeyword" placeholder="单号 / 科室 / 用途" clearable style="width: 220px"
            @keyup.enter="reloadOut" @clear="reloadOut" />
          <el-select v-model="outStatus" placeholder="全部状态" style="width: 118px" @change="reloadOut">
            <el-option label="全部状态" value="" />
            <el-option label="草稿" value="DRAFT" />
            <el-option label="已确认" value="CONFIRMED" />
            <el-option label="已作废" value="CANCELLED" />
          </el-select>
          <el-button @click="reloadOut">查询</el-button>
          <span class="rd-hint">共 {{ outTotal }} 张</span>
        </div>
        <ProTable ref="outTableRef" :columns="outColumns" :fetch="fetchOut" actions :action-width="116"
          storage-key="hms-cols-reagent-out" page-code="/md/reagent-doc" hide-export>
          <template #toolbar>
            <el-button type="primary" class="rd-primary" @click="openOut()">新建出库单</el-button>
          </template>
          <template #col-outType="{ row }">
            <span class="rd-badge info">{{ outTypeText(row.outType) }}</span>
          </template>
          <template #col-status="{ row }">
            <span class="rd-badge" :class="statusClass(row.status)">{{ statusText(row.status) }}</span>
          </template>
          <template #col-createTime="{ row }">{{ (row.createTime || '').slice(0, 10) || '—' }}</template>
          <template #actions="{ row }">
            <template v-if="row && (row.orderId ?? row.id)">
              <template v-if="row.status === 'DRAFT'">
                <el-button link @click="openOut(row)">改</el-button>
                <el-button link type="primary" @click="confirmOut(row)">确认</el-button>
                <el-button link type="danger" @click="cancelDoc('out', row)">作废</el-button>
              </template>
              <el-button v-else link type="primary" @click="openOutDetail(row)">详情</el-button>
            </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 盘点单 ============ -->
      <el-tab-pane label="盘点单" name="take">
        <div class="rd-bar">
          <el-input v-model="takeKeyword" placeholder="单号 / 科室" clearable style="width: 200px"
            @keyup.enter="reloadTake" @clear="reloadTake" />
          <el-select v-model="takeStatus" placeholder="全部状态" style="width: 118px" @change="reloadTake">
            <el-option label="全部状态" value="" />
            <el-option label="草稿" value="DRAFT" />
            <el-option label="已确认" value="CONFIRMED" />
            <el-option label="已作废" value="CANCELLED" />
          </el-select>
          <el-button @click="reloadTake">查询</el-button>
          <span class="rd-hint">共 {{ takeTotal }} 张</span>
        </div>
        <ProTable ref="takeTableRef" :columns="takeColumns" :fetch="fetchTake" actions :action-width="116"
          storage-key="hms-cols-reagent-take" page-code="/md/reagent-doc" hide-export>
          <template #toolbar>
            <el-button type="primary" class="rd-primary" @click="openTake()">新建盘点单</el-button>
          </template>
          <template #col-diffCount="{ row }">
            <span class="rd-badge" :class="Number(row.diffCount) > 0 ? 'bad' : 'ok'">{{ row.diffCount }} 条差异</span>
          </template>
          <template #col-status="{ row }">
            <span class="rd-badge" :class="statusClass(row.status)">{{ statusText(row.status) }}</span>
          </template>
          <template #col-createTime="{ row }">{{ (row.createTime || '').slice(0, 10) || '—' }}</template>
          <template #actions="{ row }">
            <template v-if="row && (row.orderId ?? row.id)">
              <template v-if="row.status === 'DRAFT'">
                <el-button link @click="openTake(row)">改</el-button>
                <el-button link type="primary" @click="confirmTake(row)">确认</el-button>
                <el-button link type="danger" @click="cancelDoc('take', row)">作废</el-button>
              </template>
              <el-button v-else link type="primary" @click="openTakeDetail(row)">详情</el-button>
            </template>
          </template>
        </ProTable>
      </el-tab-pane>

      <!-- ============ 批号追溯 ============ -->
      <el-tab-pane label="批号追溯" name="trace">
        <div class="rd-bar">
          <el-input v-model="traceNo" placeholder="输入批号，如 B270100" clearable style="width: 220px"
            @keyup.enter="doTrace" @clear="clearTrace" />
          <el-button type="primary" class="rd-primary" @click="doTrace">追溯</el-button>
          <span class="rd-hint">按批号串起：入库单 → 批号库存 → 出库/盘点 → 使用登记（体检号）</span>
        </div>

        <div v-loading="traceLoading" class="rd-trace">
          <template v-if="traceData">
            <div class="tr-head">
              <div class="tr-title">
                <b>{{ traceData.reagentName || '—' }}</b>
                <span class="rd-badge info">{{ traceData.batchNo }}</span>
                <span v-if="traceData.expireDate" class="tr-exp">效期 {{ traceData.expireDate }}</span>
              </div>
              <div class="tr-metrics">
                <div class="tm"><span class="tmv">{{ num(traceData.qty) }}</span><span class="tml">在库</span></div>
                <div class="tm"><span class="tmv">{{ num(traceData.inQty) }}</span><span class="tml">累计入库</span></div>
                <div class="tm"><span class="tmv">{{ num(traceData.outQty) }}</span><span class="tml">累计出库</span></div>
                <div class="tm"><span class="tmv">{{ traceData.usageCount || 0 }}</span><span class="tml">使用记录</span></div>
                <div class="tm"><span class="tmv" :class="{ hot: traceData.affectedPeCount > 0 }">{{ traceData.affectedPeCount || 0 }}</span><span class="tml">受影响体检号</span></div>
              </div>
              <div class="tr-sub">
                {{ traceData.reagentCode || '—' }} · 厂家 {{ traceData.manufacturer || '—' }} · 供应商 {{ traceData.supplier || '—' }}
                <template v-if="traceData.productionDate"> · 生产日期 {{ traceData.productionDate }}</template>
              </div>
              <div v-if="(traceData.peNos || []).length" class="tr-chips">
                <span class="tr-chips-label">受影响体检号（{{ traceData.peNos.length }}）</span>
                <span v-for="p in traceData.peNos" :key="p" class="tr-chip">{{ p }}</span>
              </div>
            </div>

            <el-table :data="traceData.usages || []" size="small" border max-height="380">
              <el-table-column prop="peNo" label="体检号" width="150">
                <template #default="{ row }"><span class="rd-code">{{ row.peNo }}</span></template>
              </el-table-column>
              <el-table-column prop="itemName" label="检查项目" min-width="150" show-overflow-tooltip />
              <el-table-column prop="qty" label="用量" width="80" align="right" />
              <el-table-column prop="deviceCode" label="设备" width="110" />
              <el-table-column prop="useTime" label="使用时间" width="130" />
              <el-table-column prop="operator" label="登记人" width="90" />
              <template #empty><div class="rd-empty">该批号还没有使用登记</div></template>
            </el-table>
          </template>
          <div v-else class="rd-empty">输入批号点「追溯」，或到「批号效期」页复制批号核对</div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- ============ 入库单弹窗 ============ -->
    <el-dialog v-model="inDlg" :title="inForm.orderId ? '修改入库单' : '新建入库单'" width="1100px" append-to-body>
      <el-form label-width="86px">
        <div class="rd-grid3">
          <el-form-item label="供应商" required>
            <el-input v-model="inForm.supplier" placeholder="如 国药控股浙江" />
          </el-form-item>
          <el-form-item label="入库类型">
            <el-select v-model="inForm.inType" style="width: 100%">
              <el-option label="采购入库" value="PURCHASE" />
              <el-option label="退库入库" value="RETURN" />
              <el-option label="赠品入库" value="DONATE" />
              <el-option label="其他入库" value="OTHER" />
            </el-select>
          </el-form-item>
          <el-form-item label="随货单号">
            <el-input v-model="inForm.invoiceNo" placeholder="供应商随货同行单号" />
          </el-form-item>
        </div>
        <div class="rd-grid2">
          <el-form-item label="经办人">
            <el-input v-model="inForm.operator" placeholder="留空取当前登录人" />
          </el-form-item>
          <el-form-item label="备注">
            <el-input v-model="inForm.remark" placeholder="验收结论 / 发票号等" />
          </el-form-item>
        </div>
      </el-form>

      <div class="rd-sec">
        <div class="rd-sec-head">
          <b>入库明细</b>
          <span class="rd-sec-tip">批号留空不行；同一试剂同一批号已在库会自动累加</span>
          <el-button size="small" type="primary" plain @click="addInRow">添加一行</el-button>
        </div>
        <el-table :data="inForm.items" size="small" border max-height="300">
          <el-table-column label="试剂" width="240">
            <template #default="{ row }">
              <el-select v-model="row.reagentId" filterable placeholder="选试剂" style="width: 100%">
                <el-option v-for="r in reagentOpts" :key="r.reagentId" :label="r.reagentName" :value="Number(r.reagentId)">
                  <span class="rd-code">{{ r.reagentCode }}</span> {{ r.reagentName }}
                </el-option>
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="批号" width="128">
            <template #default="{ row }"><el-input v-model="row.batchNo" placeholder="如 B270100" /></template>
          </el-table-column>
          <el-table-column label="生产日期" width="146">
            <template #default="{ row }">
              <el-date-picker v-model="row.productionDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </template>
          </el-table-column>
          <el-table-column label="失效日期" width="146">
            <template #default="{ row }">
              <el-date-picker v-model="row.expireDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </template>
          </el-table-column>
          <el-table-column label="数量" width="78">
            <template #default="{ row }"><el-input v-model.number="row.qty" type="number" /></template>
          </el-table-column>
          <el-table-column label="单价" width="78">
            <template #default="{ row }"><el-input v-model.number="row.unitPrice" type="number" /></template>
          </el-table-column>
          <el-table-column label="金额" width="96" align="right">
            <template #default="{ row }">{{ money(rowAmount(row)) }}</template>
          </el-table-column>
          <el-table-column label="备注" min-width="76">
            <template #default="{ row }"><el-input v-model="row.remark" /></template>
          </el-table-column>
          <el-table-column label="" width="58" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" @click="inForm.items.splice($index, 1)">删</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="rd-empty">还没有明细，点右上「添加一行」</div></template>
        </el-table>
        <div class="rd-sum">
          合计数量 <b>{{ num(inTotalQty) }}</b> · 合计金额 <b>¥{{ money(inTotalAmount) }}</b>
        </div>
      </div>

      <template #footer>
        <el-button @click="inDlg = false">取消</el-button>
        <el-button class="rd-primary" :loading="saving" @click="saveIn(false)">保存草稿</el-button>
        <el-button type="primary" class="rd-primary" :loading="saving" @click="saveIn(true)">保存并确认入库</el-button>
      </template>
    </el-dialog>

    <!-- ============ 出库单弹窗 ============ -->
    <el-dialog v-model="outDlg" :title="outForm.orderId ? '修改出库单' : '新建出库单'" width="900px" append-to-body>
      <el-form label-width="86px">
        <div class="rd-grid3">
          <el-form-item label="出库科室">
            <el-input v-model="outForm.deptName" placeholder="如 检验科" />
          </el-form-item>
          <el-form-item label="出库类型">
            <el-select v-model="outForm.outType" style="width: 100%">
              <el-option label="领用出库" value="USE" />
              <el-option label="报废出库" value="SCRAP" />
              <el-option label="退库出库" value="RETURN" />
            </el-select>
          </el-form-item>
          <el-form-item label="经办人">
            <el-input v-model="outForm.operator" placeholder="留空取当前登录人" />
          </el-form-item>
        </div>
        <div class="rd-grid2">
          <el-form-item label="用途">
            <el-input v-model="outForm.purpose" placeholder="如 生化仪日检 / 破损报废" />
          </el-form-item>
          <el-form-item label="备注">
            <el-input v-model="outForm.remark" />
          </el-form-item>
        </div>
      </el-form>

      <div class="rd-sec">
        <div class="rd-sec-head">
          <b>出库明细</b>
          <span class="rd-sec-tip">只能对已有库存批号出库，确认时校验库存是否够</span>
          <el-button size="small" type="primary" plain @click="addOutRow">添加一行</el-button>
        </div>
        <el-table :data="outForm.items" size="small" border max-height="300">
          <el-table-column label="试剂" width="220">
            <template #default="{ row }">
              <el-select v-model="row.reagentId" filterable placeholder="选试剂" style="width: 100%"
                @change="(v) => onOutReagent(row, v)">
                <el-option v-for="r in reagentOpts" :key="r.reagentId" :label="r.reagentName" :value="Number(r.reagentId)">
                  <span class="rd-code">{{ r.reagentCode }}</span> {{ r.reagentName }}
                </el-option>
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="批号（库存 / 效期）" min-width="230">
            <template #default="{ row }">
              <el-select v-model="row.batchId" filterable placeholder="先选试剂" style="width: 100%">
                <el-option v-for="b in batchOf(row.reagentId)" :key="b.batchId" :label="batchLabel(b)" :value="Number(b.batchId)" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="数量" width="100">
            <template #default="{ row }"><el-input v-model.number="row.qty" type="number" /></template>
          </el-table-column>
          <el-table-column label="库存" width="84" align="right">
            <template #default="{ row }">{{ batchQty(row.batchId) }}</template>
          </el-table-column>
          <el-table-column label="备注" min-width="90">
            <template #default="{ row }"><el-input v-model="row.remark" /></template>
          </el-table-column>
          <el-table-column label="" width="44" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" @click="outForm.items.splice($index, 1)">删</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="rd-empty">还没有明细，点右上「添加一行」</div></template>
        </el-table>
        <div class="rd-sum">合计数量 <b>{{ num(outTotalQty) }}</b></div>
      </div>

      <template #footer>
        <el-button @click="outDlg = false">取消</el-button>
        <el-button class="rd-primary" :loading="saving" @click="saveOut(false)">保存草稿</el-button>
        <el-button type="primary" class="rd-primary" :loading="saving" @click="saveOut(true)">保存并确认出库</el-button>
      </template>
    </el-dialog>

    <!-- ============ 盘点单弹窗 ============ -->
    <el-dialog v-model="takeDlg" :title="takeForm.orderId ? '修改盘点单' : '新建盘点单'" width="940px" append-to-body>
      <el-form label-width="86px">
        <div class="rd-grid3">
          <el-form-item label="盘点日期">
            <el-date-picker v-model="takeForm.takeDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
          </el-form-item>
          <el-form-item label="盘点科室">
            <el-input v-model="takeForm.deptName" placeholder="如 检验科" />
          </el-form-item>
          <el-form-item label="经办人">
            <el-input v-model="takeForm.operator" placeholder="留空取当前登录人" />
          </el-form-item>
        </div>
        <el-form-item label="备注">
          <el-input v-model="takeForm.remark" placeholder="盘点范围 / 差异原因" />
        </el-form-item>
      </el-form>

      <div class="rd-sec">
        <div class="rd-sec-head">
          <b>盘点明细</b>
          <span class="rd-sec-tip">账面取当前批号库存，改「实盘」后差异自动算；差异在确认时按 ADJUST 流水调账</span>
          <el-button size="small" plain @click="loadBookBatches">按在库批次重新载入</el-button>
        </div>
        <el-table :data="takeForm.items" size="small" border max-height="320">
          <el-table-column prop="batchNo" label="批号" width="120">
            <template #default="{ row }"><span class="rd-code">{{ row.batchNo }}</span></template>
          </el-table-column>
          <el-table-column prop="reagentName" label="试剂" min-width="170" show-overflow-tooltip />
          <el-table-column prop="expireDate" label="效期" width="100" />
          <el-table-column label="账面" width="80" align="right">
            <template #default="{ row }">{{ num(row.bookQty) }}</template>
          </el-table-column>
          <el-table-column label="实盘" width="100">
            <template #default="{ row }"><el-input v-model.number="row.realQty" type="number" /></template>
          </el-table-column>
          <el-table-column label="差异" width="84" align="right">
            <template #default="{ row }">
              <span :class="diffClass(row)">{{ diffText(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="140">
            <template #default="{ row }"><el-input v-model="row.remark" /></template>
          </el-table-column>
          <template #empty><div class="rd-empty">点右上「按在库批次重新载入」自动铺出账面数</div></template>
        </el-table>
        <div class="rd-sum">共 <b>{{ takeForm.items.length }}</b> 个批号 · 差异 <b :class="{ hot: takeDiffCount > 0 }">{{ takeDiffCount }}</b> 条</div>
      </div>

      <template #footer>
        <el-button @click="takeDlg = false">取消</el-button>
        <el-button class="rd-primary" :loading="saving" @click="saveTake(false)">保存草稿</el-button>
        <el-button type="primary" class="rd-primary" :loading="saving" @click="saveTake(true)">保存并确认盘点</el-button>
      </template>
    </el-dialog>

    <!-- ============ 单据详情抽屉 ============ -->
    <el-drawer v-model="detailDrawer" :title="detailTitle" size="720px" append-to-body>
      <div v-loading="detailLoading" class="rd-detail">
        <template v-if="detail">
          <div class="dt-head">
            <div class="dt-no">
              <span class="rd-code">{{ detail.orderNo }}</span>
              <span class="rd-badge" :class="statusClass(detail.status)">{{ statusText(detail.status) }}</span>
            </div>
            <div class="dt-grid">
              <div v-for="g in detailGrid" :key="g.label" class="gi">
                <label>{{ g.label }}</label>
                <div>{{ g.value === '' || g.value === null || g.value === undefined ? '—' : g.value }}</div>
              </div>
            </div>
          </div>

          <div class="rd-sec">
            <div class="rd-sec-head"><b>明细</b></div>
            <el-table :data="detail.items || []" size="small" border max-height="440">
              <el-table-column prop="reagentName" label="试剂" min-width="150" show-overflow-tooltip />
              <el-table-column prop="batchNo" label="批号" width="112">
                <template #default="{ row }"><span class="rd-code">{{ row.batchNo || '—' }}</span></template>
              </el-table-column>
              <template v-if="detailKind === 'take'">
                <el-table-column prop="bookQty" label="账面" width="76" align="right" />
                <el-table-column prop="realQty" label="实盘" width="76" align="right" />
                <el-table-column label="差异" width="76" align="right">
                  <template #default="{ row }">
                    <span :class="Number(row.diffQty) === 0 ? '' : 'hot'">{{ num(row.diffQty) }}</span>
                  </template>
                </el-table-column>
              </template>
              <template v-else>
                <el-table-column prop="expireDate" label="效期" width="96" />
                <el-table-column prop="qty" label="数量" width="76" align="right" />
              </template>
              <el-table-column v-if="detailKind === 'in'" prop="unitPrice" label="单价" width="80" align="right" />
              <el-table-column v-if="detailKind === 'in'" prop="amount" label="金额" width="88" align="right">
                <template #default="{ row }">{{ money(row.amount) }}</template>
              </el-table-column>
              <el-table-column prop="remark" label="备注" min-width="110" show-overflow-tooltip />
              <template #empty><div class="rd-empty">无明细</div></template>
            </el-table>
          </div>
        </template>
      </div>
      <template #footer>
        <el-button @click="detailDrawer = false">关闭</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable.vue'
import { fetchList, safeCall } from '@/api'
import request from '@/utils/request'
import { useUserStore } from '@/store/user'

const D = '/admin/v2/reagent-doc'
const store = useUserStore()
const me = computed(() => store.userInfo?.realName || store.userInfo?.username || 'admin')

const tab = ref('in')
const saving = ref(false)
const kpi = reactive({ inMonth: 0, inDraft: 0, outMonth: 0, outDraft: 0, takeDraft: 0, nearExpire: 0, usageMonth: 0 })

function num(v) {
  if (v === null || v === undefined || v === '') return '0'
  const n = Number(v)
  if (Number.isNaN(n)) return String(v)
  return n === Math.round(n) ? String(n) : n.toFixed(2)
}
function money(v) {
  const n = Number(v || 0)
  return n.toFixed(2)
}
function statusText(s) {
  return s === 'DRAFT' ? '草稿' : s === 'CONFIRMED' ? '已确认' : s === 'CANCELLED' ? '已作废' : (s || '—')
}
function statusClass(s) {
  return s === 'DRAFT' ? 'warn' : s === 'CONFIRMED' ? 'ok' : 'info'
}
function inTypeText(t) {
  return { PURCHASE: '采购', RETURN: '退库', DONATE: '赠品', OTHER: '其他' }[t] || (t || '采购')
}
function outTypeText(t) {
  return { USE: '领用', SCRAP: '报废', RETURN: '退库' }[t] || (t || '领用')
}
function today() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

async function loadKpi() {
  const d = await safeCall(request.get(D + '/summary', { silent: true }), null)
  if (d) Object.assign(kpi, d)
}

/* ---------------- 试剂 / 批号下拉缓存 ---------------- */
const reagentOpts = ref([])
const batchCache = reactive({})
async function loadReagents() {
  const d = await safeCall(request.get('/admin/v2/asset/reagent/options', { silent: true }), null)
  reagentOpts.value = d || []
}
function batchOf(reagentId) {
  return batchCache[reagentId] || []
}
async function ensureBatches(reagentId) {
  if (!reagentId) return
  if (batchCache[reagentId]) return
  const d = await safeCall(request.get('/admin/v2/asset/reagent/batches', { params: { reagentId }, silent: true }), null)
  batchCache[reagentId] = (d || []).filter((b) => Number(b.qty) > 0)
}
function batchLabel(b) {
  return `${b.batchNo} · 库存 ${num(b.qty)} · 效期 ${b.expireDate || '—'}`
}
function batchQty(batchId) {
  if (!batchId) return '—'
  for (const k of Object.keys(batchCache)) {
    const hit = (batchCache[k] || []).find((b) => Number(b.batchId) === Number(batchId))
    if (hit) return num(hit.qty)
  }
  return '—'
}

/* ---------------- 入库 ---------------- */
const inTableRef = ref()
const inTotal = ref(0)
const inKeyword = ref('')
const inStatus = ref('')
const loadErr = ref('')
function onLoadError(e) {
  loadErr.value = (e && (e.message || e.code)) || '未知错误'
  // eslint-disable-next-line no-console
  console.warn('[reagent-doc] load error', e)
}
const inColumns = [
  { prop: 'orderNo', label: '入库单号', width: 158 },
  { prop: 'inType', label: '类型', width: 76 },
  { prop: 'supplier', label: '供应商', minWidth: 150 },
  { prop: 'invoiceNo', label: '随货单号', width: 126 },
  { prop: 'totalQty', label: '数量', width: 72, align: 'right' },
  { prop: 'totalAmount', label: '金额', width: 90, align: 'right' },
  { prop: 'status', label: '状态', width: 72 },
  { prop: 'operator', label: '经办人', width: 84 }
]
function fetchIn(params) {
  return fetchList(D + '/in/list', {
    status: inStatus.value || undefined,
    keyword: inKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { inTotal.value = r.total; return r })
}
function reloadIn() { inTableRef.value?.load?.(); loadKpi() }

const inDlg = ref(false)
const inForm = reactive({ orderId: null, orderNo: '', inType: 'PURCHASE', supplier: '', invoiceNo: '', operator: '', remark: '', items: [] })
const inTotalQty = computed(() => inForm.items.reduce((s, it) => s + (Number(it.qty) || 0), 0))
const inTotalAmount = computed(() => inForm.items.reduce((s, it) => s + rowAmount(it), 0))
function rowAmount(it) {
  return (Number(it.qty) || 0) * (Number(it.unitPrice) || 0)
}
function blankInRow() {
  return { reagentId: null, batchNo: '', productionDate: '', expireDate: '', qty: 1, unitPrice: '', remark: '' }
}
function addInRow() { inForm.items.push(blankInRow()) }

async function openIn(row) {
  Object.assign(inForm, {
    orderId: null, orderNo: '', inType: 'PURCHASE', supplier: '', invoiceNo: '', operator: me.value, remark: '', items: [blankInRow()]
  })
  await loadReagents()
  if (row && row.orderId) {
    const d = await safeCall(request.get(D + '/in/detail', { params: { id: row.orderId }, silent: true }), null)
    if (!d) return
    Object.assign(inForm, {
      orderId: d.orderId, orderNo: d.orderNo, inType: d.inType || 'PURCHASE', supplier: d.supplier || '',
      invoiceNo: d.invoiceNo || '', operator: d.operator || me.value, remark: d.remark || '',
      items: (d.items || []).map((it) => ({
        reagentId: Number(it.reagentId), batchNo: it.batchNo || '', productionDate: it.productionDate || '',
        expireDate: it.expireDate || '', qty: Number(it.qty) || 0, unitPrice: Number(it.unitPrice) || 0, remark: it.remark || ''
      }))
    })
    if (!inForm.items.length) inForm.items = [blankInRow()]
  }
  inDlg.value = true
}

async function saveIn(andConfirm) {
  if (!(inForm.supplier || '').trim()) { ElMessage.warning('请填写供应商'); return }
  if (!inForm.items.length) { ElMessage.warning('请至少添加一行入库明细'); return }
  saving.value = true
  const d = await safeCall(request.post(D + '/in/save', {
    orderId: inForm.orderId || undefined,
    inType: inForm.inType,
    supplier: inForm.supplier,
    invoiceNo: inForm.invoiceNo,
    operator: inForm.operator || me.value,
    remark: inForm.remark,
    items: inForm.items.map((it) => ({
      reagentId: it.reagentId, batchNo: it.batchNo, productionDate: it.productionDate || '',
      expireDate: it.expireDate, qty: it.qty, unitPrice: it.unitPrice || 0, remark: it.remark || ''
    }))
  }, { silent: true }), null)
  if (!d) { saving.value = false; return }
  if (andConfirm) {
    const r = await safeCall(request.post(D + '/in/confirm', { orderId: d.orderId, operator: inForm.operator || me.value }, { silent: true }), null)
    if (r) ElMessage.success(`已入库：${d.orderNo}，明细 ${r.items} 行，新建批号 ${r.newBatches} 个`)
  } else {
    ElMessage.success(`已保存草稿：${d.orderNo}（确认后才动库存）`)
  }
  saving.value = false
  inDlg.value = false
  await loadReagents()
  Object.keys(batchCache).forEach((k) => delete batchCache[k])
  reloadIn()
}

async function confirmIn(row) {
  try {
    await ElMessageBox.confirm(`确认入库单 ${row.orderNo}？确认后写入批号库存与入库流水，不能再改。`, '确认入库', {
      confirmButtonText: '确认入库', cancelButtonText: '取消'
    })
  } catch (e) { return }
  const d = await safeCall(request.post(D + '/in/confirm', { orderId: row.orderId, operator: me.value }, { silent: true }), null)
  if (!d) return
  ElMessage.success(`已入库：明细 ${d.items} 行，新建批号 ${d.newBatches} 个`)
  reloadIn()
}

async function cancelDoc(kind, row) {
  let remark = ''
  try {
    const r = await ElMessageBox.prompt('填写作废原因（如：供应商发错货 / 单据重录）', `作废${kind === 'in' ? '入库' : kind === 'out' ? '出库' : '盘点'}单`, {
      confirmButtonText: '作废', cancelButtonText: '返回', inputPlaceholder: '作废原因'
    })
    remark = r.value || ''
  } catch (e) { return }
  const d = await safeCall(request.post(`${D}/${kind}/cancel`, { orderId: row.orderId, remark }, { silent: true }), null)
  if (d) {
    ElMessage.success('已作废')
    if (kind === 'in') reloadIn()
    else if (kind === 'out') reloadOut()
    else reloadTake()
  }
}

/* ---------------- 出库 ---------------- */
const outTableRef = ref()
const outTotal = ref(0)
const outKeyword = ref('')
const outStatus = ref('')
const outColumns = [
  { prop: 'orderNo', label: '出库单号', width: 158 },
  { prop: 'outType', label: '类型', width: 76 },
  { prop: 'deptName', label: '科室', width: 100 },
  { prop: 'purpose', label: '用途', minWidth: 120 },
  { prop: 'totalQty', label: '数量', width: 72, align: 'right' },
  { prop: 'status', label: '状态', width: 72 },
  { prop: 'operator', label: '经办人', width: 84 }
]
function fetchOut(params) {
  return fetchList(D + '/out/list', {
    status: outStatus.value || undefined,
    keyword: outKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { outTotal.value = r.total; return r })
}
function reloadOut() { outTableRef.value?.load?.(); loadKpi() }

const outDlg = ref(false)
const outForm = reactive({ orderId: null, orderNo: '', outType: 'USE', deptName: '检验科', purpose: '', operator: '', remark: '', items: [] })
const outTotalQty = computed(() => outForm.items.reduce((s, it) => s + (Number(it.qty) || 0), 0))
function blankOutRow() { return { reagentId: null, batchId: null, qty: 1, remark: '' } }
function addOutRow() { outForm.items.push(blankOutRow()) }
async function onOutReagent(row, reagentId) {
  row.batchId = null
  await ensureBatches(reagentId)
}

async function openOut(row) {
  Object.assign(outForm, {
    orderId: null, orderNo: '', outType: 'USE', deptName: '检验科', purpose: '', operator: me.value, remark: '', items: [blankOutRow()]
  })
  await loadReagents()
  if (row && row.orderId) {
    const d = await safeCall(request.get(D + '/out/detail', { params: { id: row.orderId }, silent: true }), null)
    if (!d) return
    Object.assign(outForm, {
      orderId: d.orderId, orderNo: d.orderNo, outType: d.outType || 'USE', deptName: d.deptName || '',
      purpose: d.purpose || '', operator: d.operator || me.value, remark: d.remark || '',
      items: []
    })
    const items = d.items || []
    for (const it of items) {
      await ensureBatches(Number(it.reagentId))
      outForm.items.push({
        reagentId: Number(it.reagentId), batchId: Number(it.batchId) || null,
        qty: Number(it.qty) || 0, remark: it.remark || ''
      })
    }
    if (!outForm.items.length) outForm.items = [blankOutRow()]
  }
  outDlg.value = true
}

async function saveOut(andConfirm) {
  if (!outForm.items.length) { ElMessage.warning('请至少添加一行出库明细'); return }
  if (!outForm.deptName) { ElMessage.warning('请填写出库科室'); return }
  saving.value = true
  const d = await safeCall(request.post(D + '/out/save', {
    orderId: outForm.orderId || undefined,
    outType: outForm.outType,
    deptName: outForm.deptName,
    purpose: outForm.purpose,
    operator: outForm.operator || me.value,
    remark: outForm.remark,
    items: outForm.items.map((it) => ({ batchId: it.batchId, qty: it.qty, remark: it.remark || '' }))
  }, { silent: true }), null)
  if (!d) { saving.value = false; return }
  if (andConfirm) {
    const r = await safeCall(request.post(D + '/out/confirm', { orderId: d.orderId, operator: outForm.operator || me.value }, { silent: true }), null)
    if (r) ElMessage.success(`已出库：${d.orderNo}，明细 ${r.items} 行`)
  } else {
    ElMessage.success(`已保存草稿：${d.orderNo}（确认后才扣库存）`)
  }
  saving.value = false
  outDlg.value = false
  Object.keys(batchCache).forEach((k) => delete batchCache[k])
  reloadOut()
}

async function confirmOut(row) {
  try {
    await ElMessageBox.confirm(`确认出库单 ${row.orderNo}？确认后扣减批号库存并写出库流水。`, '确认出库', {
      confirmButtonText: '确认出库', cancelButtonText: '取消'
    })
  } catch (e) { return }
  const d = await safeCall(request.post(D + '/out/confirm', { orderId: row.orderId, operator: me.value }, { silent: true }), null)
  if (!d) return
  ElMessage.success(`已出库：明细 ${d.items} 行`)
  Object.keys(batchCache).forEach((k) => delete batchCache[k])
  reloadOut()
}

/* ---------------- 盘点 ---------------- */
const takeTableRef = ref()
const takeTotal = ref(0)
const takeKeyword = ref('')
const takeStatus = ref('')
const takeColumns = [
  { prop: 'orderNo', label: '盘点单号', width: 158 },
  { prop: 'takeDate', label: '盘点日期', width: 104 },
  { prop: 'deptName', label: '科室', width: 100 },
  { prop: 'diffCount', label: '差异', width: 92 },
  { prop: 'status', label: '状态', width: 72 },
  { prop: 'operator', label: '经办人', width: 84 },
  { prop: 'remark', label: '备注', minWidth: 130 }
]
function fetchTake(params) {
  return fetchList(D + '/take/list', {
    status: takeStatus.value || undefined,
    keyword: takeKeyword.value || undefined,
    page: params.pageNum,
    size: params.pageSize
  }).then((r) => { takeTotal.value = r.total; return r })
}
function reloadTake() { takeTableRef.value?.load?.(); loadKpi() }

const takeDlg = ref(false)
const takeForm = reactive({ orderId: null, orderNo: '', takeDate: today(), deptName: '检验科', operator: '', remark: '', items: [] })
const takeDiffCount = computed(() => takeForm.items.filter((it) => Number(it.realQty) !== Number(it.bookQty)).length)
function diffOf(it) { return (Number(it.realQty) || 0) - (Number(it.bookQty) || 0) }
function diffText(it) {
  const d = diffOf(it)
  return d === 0 ? '0' : (d > 0 ? '+' + num(d) : num(d))
}
function diffClass(it) {
  const d = diffOf(it)
  return d === 0 ? '' : 'hot'
}

async function loadBookBatches() {
  const d = await safeCall(request.get('/admin/v2/asset/batch/page', {
    params: { pageNum: 1, pageSize: 500, status: 1 }, silent: true
  }), null)
  const list = (d && (d.records || d.list)) || []
  const rows = list.filter((b) => Number(b.qty) > 0)
  takeForm.items = rows.map((b) => ({
    batchId: Number(b.batchId), batchNo: b.batchNo, reagentName: b.reagentName || '',
    expireDate: b.expireDate || '', bookQty: Number(b.qty) || 0, realQty: Number(b.qty) || 0, remark: ''
  }))
  if (!rows.length) ElMessage.warning('没有在库批次可盘')
}

async function openTake(row) {
  Object.assign(takeForm, {
    orderId: null, orderNo: '', takeDate: today(), deptName: '检验科', operator: me.value, remark: '', items: []
  })
  if (row && row.orderId) {
    const d = await safeCall(request.get(D + '/take/detail', { params: { id: row.orderId }, silent: true }), null)
    if (!d) return
    Object.assign(takeForm, {
      orderId: d.orderId, orderNo: d.orderNo, takeDate: d.takeDate || today(), deptName: d.deptName || '',
      operator: d.operator || me.value, remark: d.remark || '',
      items: (d.items || []).map((it) => ({
        batchId: Number(it.batchId), batchNo: it.batchNo || '', reagentName: it.reagentName || '',
        expireDate: it.expireDate || '', bookQty: Number(it.bookQty) || 0,
        realQty: Number(it.realQty) || 0, remark: it.remark || ''
      }))
    })
  } else {
    await loadBookBatches()
  }
  takeDlg.value = true
}

async function saveTake(andConfirm) {
  if (!takeForm.items.length) { ElMessage.warning('请先载入在库批次'); return }
  saving.value = true
  const d = await safeCall(request.post(D + '/take/save', {
    orderId: takeForm.orderId || undefined,
    takeDate: takeForm.takeDate,
    deptName: takeForm.deptName,
    operator: takeForm.operator || me.value,
    remark: takeForm.remark,
    items: takeForm.items.map((it) => ({ batchId: it.batchId, realQty: it.realQty, remark: it.remark || '' }))
  }, { silent: true }), null)
  if (!d) { saving.value = false; return }
  if (andConfirm) {
    const r = await safeCall(request.post(D + '/take/confirm', { orderId: d.orderId, operator: takeForm.operator || me.value }, { silent: true }), null)
    if (r) ElMessage.success(`盘点完成：${d.orderNo}，明细 ${r.items} 行，调账 ${r.adjusted} 行`)
  } else {
    ElMessage.success(`已保存草稿：${d.orderNo}（差异 ${d.diffCount} 条，确认后调账）`)
  }
  saving.value = false
  takeDlg.value = false
  Object.keys(batchCache).forEach((k) => delete batchCache[k])
  reloadTake()
}

async function confirmTake(row) {
  try {
    await ElMessageBox.confirm(`确认盘点单 ${row.orderNo}？差异将按调整流水调账。`, '确认盘点', {
      confirmButtonText: '确认盘点', cancelButtonText: '取消'
    })
  } catch (e) { return }
  const d = await safeCall(request.post(D + '/take/confirm', { orderId: row.orderId, operator: me.value }, { silent: true }), null)
  if (!d) return
  ElMessage.success(`盘点完成：明细 ${d.items} 行，调账 ${d.adjusted} 行`)
  Object.keys(batchCache).forEach((k) => delete batchCache[k])
  reloadTake()
}

/* ---------------- 详情 ---------------- */
const detailDrawer = ref(false)
const detailLoading = ref(false)
const detail = ref(null)
const detailKind = ref('in')
const detailTitle = computed(() => `${detailKind.value === 'in' ? '入库单' : detailKind.value === 'out' ? '出库单' : '盘点单'}详情`)
const detailGrid = computed(() => {
  const d = detail.value || {}
  if (detailKind.value === 'in') {
    return [
      { label: '入库类型', value: inTypeText(d.inType) },
      { label: '供应商', value: d.supplier },
      { label: '随货单号', value: d.invoiceNo },
      { label: '合计数量', value: num(d.totalQty) },
      { label: '合计金额', value: '¥' + money(d.totalAmount) },
      { label: '经办人', value: d.operator },
      { label: '确认人', value: d.confirmBy },
      { label: '确认时间', value: d.confirmTime },
      { label: '创建时间', value: d.createTime },
      { label: '备注', value: d.remark }
    ]
  }
  if (detailKind.value === 'out') {
    return [
      { label: '出库类型', value: outTypeText(d.outType) },
      { label: '出库科室', value: d.deptName },
      { label: '用途', value: d.purpose },
      { label: '合计数量', value: num(d.totalQty) },
      { label: '经办人', value: d.operator },
      { label: '确认人', value: d.confirmBy },
      { label: '确认时间', value: d.confirmTime },
      { label: '创建时间', value: d.createTime },
      { label: '备注', value: d.remark }
    ]
  }
  return [
    { label: '盘点日期', value: d.takeDate },
    { label: '盘点科室', value: d.deptName },
    { label: '差异条数', value: d.diffCount },
    { label: '经办人', value: d.operator },
    { label: '确认人', value: d.confirmBy },
    { label: '确认时间', value: d.confirmTime },
    { label: '创建时间', value: d.createTime },
    { label: '备注', value: d.remark }
  ]
})

async function openDetail(kind, row) {
  // 行数据可能来自不同数据源：单据主键统一按 orderId / id 兜底取，取不到直接提示不发请求
  const oid = row && (row.orderId ?? row.id)
  detailKind.value = kind
  detailDrawer.value = true
  detail.value = null
  if (oid === null || oid === undefined || oid === '') {
    detailLoading.value = false
    ElMessage.error('缺少单据ID，无法打开详情')
    return
  }
  detailLoading.value = true
  try {
    detail.value = await safeCall(request.get(`${D}/${kind}/detail`, { params: { id: oid }, silent: true }), null)
  } finally {
    detailLoading.value = false
  }
}
function openInDetail(row) { openDetail('in', row) }
function openOutDetail(row) { openDetail('out', row) }
function openTakeDetail(row) { openDetail('take', row) }

/* ---------------- 批号追溯 ---------------- */
const traceNo = ref('')
const traceLoading = ref(false)
const traceData = ref(null)
async function doTrace() {
  const no = (traceNo.value || '').trim()
  if (!no) { ElMessage.warning('请输入批号'); return }
  traceLoading.value = true
  try {
    traceData.value = await safeCall(request.get(D + '/trace', { params: { batchNo: no }, silent: true }), null)
  } finally {
    traceLoading.value = false
  }
}
function clearTrace() { traceData.value = null }

onMounted(() => {
  loadKpi()
  loadReagents()
})
</script>

<style scoped>
.rd-page { display: flex; flex-direction: column; }

.rd-kpis { display: flex; align-items: stretch; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
.kpi { flex: 1 1 96px; min-width: 96px; background: #fff; border: 1px solid #eceef3; border-radius: 8px;
  padding: 6px 10px; display: flex; flex-direction: column; }
.kpi .kv { font-size: 19px; font-weight: 700; color: #111827; line-height: 1.15; font-variant-numeric: tabular-nums; }
.kpi .kl { font-size: 11px; color: #6b7280; }
.kpi.warn { border-color: #f6d9a8; background: #fffdf7; }
.kpi.warn .kv { color: #b45309; }
.kpi.hot { border-color: #f3c9c3; background: #fffafa; }
.kpi.hot .kv { color: #b91c1c; }
.kpi-note { flex: 1 1 260px; font-size: 11.5px; color: #94a3b8; line-height: 1.5; padding: 6px 8px;
  background: #f8fafc; border: 1px dashed #e2e8f0; border-radius: 8px; }

.rd-tabs { flex: 1; min-height: 0; }
.rd-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.rd-hint { font-size: 12px; color: #94a3b8; }
.rd-err { font-size: 12px; color: #b91c1c; }

.rd-primary { background: #0f766e; border-color: #0f766e; color: #fff; }
.rd-primary:hover { background: #0d655e; border-color: #0d655e; }

.rd-badge { display: inline-block; padding: 0 6px; border-radius: 4px; font-size: 11px; line-height: 18px;
  background: #f3f4f6; color: #6b7280; }
.rd-badge.ok { background: #ecfdf5; color: #0f766e; }
.rd-badge.warn { background: #fffbeb; color: #b45309; }
.rd-badge.bad { background: #fef2f2; color: #b91c1c; }
.rd-badge.info { background: #f1f5f9; color: #475569; }

.rd-code { font-family: Consolas, monospace; font-size: 12px; color: #0f766e; }
.rd-empty { padding: 20px 0; font-size: 12px; color: #9ca3af; text-align: center; }
.rd-nowrap { white-space: nowrap; }
.hot { color: #b91c1c; font-weight: 600; }

.rd-sec { margin-top: 4px; }
.rd-sec-head { display: flex; align-items: center; gap: 8px; margin: 4px 0 8px; }
.rd-sec-head b { font-size: 13px; color: #111827; }
.rd-sec-tip { font-size: 11.5px; color: #94a3b8; }
.rd-sec-head .el-button { margin-left: auto; }
.rd-sum { margin-top: 6px; font-size: 12px; color: #475569; text-align: right; }
.rd-sum b { color: #111827; }

.rd-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
.rd-grid3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0 12px; }

.rd-trace { min-height: 220px; }
.tr-head { background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; }
.tr-title { display: flex; align-items: center; gap: 8px; font-size: 14px; color: #111827; }
.tr-title b { font-size: 15px; }
.tr-exp { font-size: 12px; color: #6b7280; }
.tr-metrics { display: flex; gap: 22px; margin-top: 10px; }
.tm { display: flex; flex-direction: column; }
.tmv { font-size: 19px; font-weight: 700; color: #0f766e; font-variant-numeric: tabular-nums; line-height: 1.2; }
.tmv.hot { color: #b91c1c; }
.tml { font-size: 11px; color: #94a3b8; }
.tr-sub { margin-top: 8px; font-size: 12px; color: #6b7280; }
.tr-chips { margin-top: 10px; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.tr-chips-label { font-size: 11.5px; color: #94a3b8; margin-right: 2px; }
.tr-chip { font-family: Consolas, monospace; font-size: 11.5px; background: #f1f5f9; color: #334155;
  border-radius: 4px; padding: 1px 6px; }

.rd-detail { display: flex; flex-direction: column; gap: 10px; }
.dt-head { border-bottom: 1px solid #eef0f4; padding-bottom: 10px; }
.dt-no { display: flex; align-items: center; gap: 8px; font-size: 14px; }
.dt-grid { margin-top: 10px; display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px 12px; }
.gi { background: #f8fafc; border: 1px solid #eef2f7; border-radius: 8px; padding: 7px 10px; min-width: 0; }
.gi label { display: block; font-size: 10.5px; color: #94a3b8; font-weight: 600; }
.gi div { font-size: 12.5px; color: #1f2937; margin-top: 2px; word-break: break-word; }
</style>
