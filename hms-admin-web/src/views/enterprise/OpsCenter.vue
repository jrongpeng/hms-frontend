<template>
  <div class="eo-page">
    <div class="kpi-row">
      <div class="kpi" @click="tab = 'annual'">
        <div class="kpi-t">团体客户</div>
        <div class="kpi-v">{{ ov.unitTotal || 0 }}</div>
        <div class="kpi-s">{{ ov.year }} 年度有体检人员的单位</div>
      </div>
      <div class="kpi" @click="tab = 'annual'">
        <div class="kpi-t">应检 / 已检</div>
        <div class="kpi-v">{{ ov.examinedTotal || 0 }}<i>/{{ ov.personTotal || 0 }}</i></div>
        <div class="kpi-s">参检完成率 {{ ov.completeRate || 0 }}%</div>
      </div>
      <div class="kpi danger" @click="tab = 'annual'">
        <div class="kpi-t">异常检出率</div>
        <div class="kpi-v">{{ ov.abnormalRate || 0 }}<i>%</i></div>
        <div class="kpi-s">异常 {{ ov.diagPerson || 0 }} 人 · 诊断 {{ ov.diagTotal || 0 }} 条</div>
      </div>
      <div class="kpi warn" @click="tab = 'trend'">
        <div class="kpi-t">高危异常</div>
        <div class="kpi-v">{{ ov.highPerson || 0 }}</div>
        <div class="kpi-s">占已检 {{ ov.highRate || 0 }}%（星标≥2）</div>
      </div>
      <div class="kpi warn" @click="tab = 'occ'">
        <div class="kpi-t">职业健康缺检</div>
        <div class="kpi-v">{{ (ov.occTotal || 0) - (ov.occExamined || 0) }}</div>
        <div class="kpi-s">应检 {{ ov.occTotal || 0 }} · 已检 {{ ov.occExamined || 0 }}</div>
      </div>
      <div class="kpi danger" @click="tab = 'renewal'">
        <div class="kpi-t">合同已到期</div>
        <div class="kpi-v">{{ ov.contractExpired || 0 }}</div>
        <div class="kpi-s">30 天内到期 {{ ov.contractExpireSoon || 0 }} · 待跟进 {{ ov.renewalPending || 0 }}</div>
      </div>
    </div>

    <section class="eo-card">
      <div class="list-toolbar">
        <el-radio-group v-model="tab" size="small" @change="onTab">
          <el-radio-button label="annual">团体年报</el-radio-button>
          <el-radio-button label="trend">异常率趋势</el-radio-button>
          <el-radio-button label="occ">职业健康合规</el-radio-button>
          <el-radio-button label="renewal">续约预警</el-radio-button>
        </el-radio-group>

        <el-select v-model="year" class="sel" size="default" @change="reloadAll">
          <el-option v-for="y in yearOptions" :key="y" :label="y + ' 年度'" :value="y" />
        </el-select>

        <template v-if="tab === 'annual'">
          <el-input v-model="kw" class="kw" clearable placeholder="单位 / 合同号" @keyup.enter="loadUnits" />
          <el-select v-model="annualSort" class="sel" @change="unitPage = 1; loadUnits()">
            <el-option label="按已检人数" value="examined" />
            <el-option label="按应检人数" value="person" />
            <el-option label="按异常率" value="rate" />
            <el-option label="按合同到期" value="days" />
          </el-select>
        </template>

        <template v-else-if="tab === 'occ'">
          <el-input v-model="kw" class="kw" clearable placeholder="单位名称 / 编码" @keyup.enter="loadOcc" />
          <el-select v-model="occRisk" class="sel" clearable placeholder="风险等级" @change="loadOcc">
            <el-option label="高风险" :value="3" />
            <el-option label="中风险" :value="2" />
            <el-option label="低风险" :value="1" />
          </el-select>
        </template>

        <template v-else-if="tab === 'renewal'">
          <el-input v-model="kw" class="kw" clearable placeholder="单位 / 合同号" @keyup.enter="loadRenewal" />
          <el-select v-model="renewalLevel" class="sel" clearable placeholder="预警等级" @change="loadRenewal">
            <el-option label="已到期" :value="4" />
            <el-option label="紧急（≤30 天）" :value="3" />
            <el-option label="关注（≤90 天）" :value="2" />
            <el-option label="正常" :value="1" />
          </el-select>
          <el-select v-model="handleStatus" class="sel" clearable placeholder="跟进状态" @change="loadRenewal">
            <el-option label="待跟进" :value="1" />
            <el-option label="已联系" :value="2" />
            <el-option label="已续签" :value="3" />
            <el-option label="已流失" :value="4" />
            <el-option label="忽略" :value="5" />
          </el-select>
        </template>

        <div class="bar-right">
          <el-button v-if="tab === 'renewal'" :icon="Bell" :loading="scanning" title="按到期天数刷新预警并推站内提醒"
            @click="doScan">刷新预警</el-button>
          <el-button v-if="tab === 'occ'" :icon="Download" title="导出当前合规清单" @click="exportOcc">导出</el-button>
          <el-button v-if="tab !== 'occ'" :icon="Download" @click="exportMain">导出</el-button>
          <el-button :icon="Refresh" @click="reloadAll">刷新</el-button>
        </div>
      </div>

      <!-- 团体年报 -->
      <div v-show="tab === 'annual'" class="list-table">
        <div class="tbl">
        <el-table :data="units" class="exp-main" v-loading="loading" height="100%" size="small" border>
          <el-table-column label="单位" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openAnnual(row)">{{ row.unitName }}</el-button>
              <span v-if="row.archived" class="tag-archived">已建档</span>
            </template>
          </el-table-column>
          <el-table-column prop="unitCode" label="单位编码" width="110" />
          <el-table-column label="合同号" width="108">
            <template #default="{ row }"><span class="code">{{ row.contractNo || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="应检" width="56" align="center">
            <template #default="{ row }">{{ row.personTotal }}</template>
          </el-table-column>
          <el-table-column label="已检" width="56" align="center">
            <template #default="{ row }">{{ row.examinedTotal }}</template>
          </el-table-column>
          <el-table-column label="参检率" width="74" align="center">
            <template #default="{ row }">
              <span :class="rateClass(row.completeRate)">{{ row.completeRate }}%</span>
            </template>
          </el-table-column>
          <el-table-column label="异常率" width="76" align="center">
            <template #default="{ row }">
              <span :class="rateClass(row.abnormalRate, 50)">{{ row.abnormalRate }}%</span>
            </template>
          </el-table-column>
          <el-table-column label="高危" width="56" align="center">
            <template #default="{ row }">{{ row.highPerson }}</template>
          </el-table-column>
          <el-table-column label="合同到期" width="100" align="center">
            <template #default="{ row }">
              <span v-if="!row.endDate" class="muted">未签</span>
              <span v-else :class="daysClass(row.daysLeft)">{{ row.endDate }}</span>
            </template>
          </el-table-column>
          <el-table-column label="剩余" width="80" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.renewalLevel" size="small" effect="plain" :type="ALERT_LEVEL_TAG[row.renewalLevel]">
                {{ daysText(row.daysLeft) }}
              </el-tag>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="84" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openAnnual(row)">年报</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="empty">该年度没有体检人员，换个年度或先导入单位名单</div></template>
        </el-table>
        </div>
        <div class="pager">
          <el-pagination v-model:current-page="unitPage" v-model:page-size="unitSize" :total="unitTotal"
            :page-sizes="[20, 50, 100]" layout="total, sizes, prev, pager, next" size="small"
            @current-change="loadUnits" @size-change="loadUnits" />
        </div>
      </div>

      <!-- 异常率趋势 -->
      <div v-show="tab === 'trend'" class="trend-wrap">
        <div class="trend-head">
          <span class="trend-title">{{ trend.year }} 年月度异常检出率</span>
          <span class="trend-sub">
            合计参检 {{ trend.examinedTotal || 0 }} 人 · 异常 {{ trend.diagPerson || 0 }} 人 ·
            异常率 {{ trend.abnormalRate || 0 }}% · 高危 {{ trend.highPerson || 0 }} 人
          </span>
        </div>
        <div ref="trendRef" class="trend-chart"></div>
        <div class="list-table">
          <el-table :data="trendMonths" class="exp-main" size="small" border height="100%">
            <el-table-column prop="month" label="月份" width="96" />
            <el-table-column prop="examined" label="参检人数" width="92" align="center" />
            <el-table-column prop="finished" label="完成总检" width="92" align="center" />
            <el-table-column prop="diagPerson" label="异常人数" width="92" align="center" />
            <el-table-column prop="abnormalRate" label="异常率" width="92" align="center">
              <template #default="{ row }">
                <span :class="rateClass(row.abnormalRate, 50)">{{ row.abnormalRate }}%</span>
              </template>
            </el-table-column>
            <el-table-column prop="highPerson" label="高危人数" width="92" align="center" />
            <el-table-column prop="diagTotal" label="诊断条数" width="100" align="center" />
            <el-table-column prop="avgDiag" label="人均诊断" align="center" />
          </el-table>
        </div>
      </div>

      <!-- 职业健康合规 -->
      <div v-show="tab === 'occ'" class="list-table">
        <div class="occ-summary">
          <span>应检 <b>{{ occSummary.occTotal || 0 }}</b> 人</span>
          <span>已检 <b>{{ occSummary.occExamined || 0 }}</b> 人</span>
          <span class="warn">缺检 <b>{{ occSummary.occMissing || 0 }}</b> 人</span>
          <span>完成率 <b>{{ occSummary.completeRate || 0 }}%</b></span>
          <span class="stages">
            <i v-for="s in occSummary.stageDist" :key="s.name">{{ s.name }} {{ s.value }}</i>
          </span>
        </div>
        <div v-if="!Number(occSummary.occExamined)" class="occ-tip">
          本年度 {{ occSummary.occTotal || 0 }} 名职业健康监护人员尚未开始体检：疑似职业病 / 禁忌证相关需先完成在岗期间体检才能判定，
          复查到期也以最近一次体检日期起算。
        </div>
        <div class="tbl">
        <el-table :data="occRows" v-loading="loading" height="100%" size="small" border>
          <el-table-column label="单位" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openMissing(row)">{{ row.unitName }}</el-button>
            </template>
          </el-table-column>
          <el-table-column prop="unitCode" label="编码" width="118" />
          <el-table-column label="应检" width="56" align="center">
            <template #default="{ row }">{{ row.occTotal }}</template>
          </el-table-column>
          <el-table-column label="已检" width="56" align="center">
            <template #default="{ row }">{{ row.occExamined }}</template>
          </el-table-column>
          <el-table-column label="缺检" width="62" align="center">
            <template #default="{ row }">
              <span :class="row.occMissing > 0 ? 'num-warn' : ''">{{ row.occMissing }}</span>
            </template>
          </el-table-column>
          <el-table-column label="阶段覆盖" width="86" align="center">
            <template #default="{ row }">{{ row.stageCover }}/4</template>
          </el-table-column>
          <el-table-column label="危害因素" width="80" align="center">
            <template #default="{ row }">{{ row.factorCount }}</template>
          </el-table-column>
          <el-table-column label="疑似职业病" width="94" align="center">
            <template #default="{ row }">
              <span :class="row.suspected > 0 ? 'num-danger' : 'muted'">{{ row.suspected }}</span>
            </template>
          </el-table-column>
          <el-table-column label="禁忌证相关" width="94" align="center">
            <template #default="{ row }">
              <span :class="row.contraindication > 0 ? 'num-warn' : 'muted'">{{ row.contraindication }}</span>
            </template>
          </el-table-column>
          <el-table-column label="复查逾期" width="88" align="center">
            <template #default="{ row }">{{ row.reviewOverdue }}</template>
          </el-table-column>
          <el-table-column label="风险" width="74" align="center">
            <template #default="{ row }">
              <span class="risk-txt" :class="'r' + (row.riskLevel || 0)">{{ RISK_LEVEL_NAME[row.riskLevel] || '无' }}</span>
            </template>
          </el-table-column>
          <template #empty><div class="empty">该年度没有职业健康监护人员</div></template>
        </el-table>
        </div>
        <div class="pager">
          <el-pagination v-model:current-page="occPage" v-model:page-size="unitSize" :total="occTotal"
            layout="total, prev, pager, next" size="small" @current-change="loadOcc" />
        </div>
      </div>

      <!-- 续约预警 -->
      <div v-show="tab === 'renewal'" class="list-table">
        <div class="occ-summary">
          <span>已到期 <b class="num-danger">{{ renewalSummary.expired || 0 }}</b> 份</span>
          <span>紧急 <b class="num-warn">{{ renewalSummary.urgent || 0 }}</b> 份</span>
          <span>关注 <b>{{ renewalSummary.attention || 0 }}</b> 份</span>
          <span>正常 <b>{{ renewalSummary.normal || 0 }}</b> 份</span>
          <span class="warn">待跟进 <b>{{ renewalSummary.pending || 0 }}</b> 份</span>
        </div>
        <div class="tbl">
        <el-table :data="renewals" class="exp-main" v-loading="loading" height="100%" size="small" border>
          <el-table-column prop="contractNo" label="合同号" width="104">
            <template #default="{ row }"><span class="code">{{ row.contractNo }}</span></template>
          </el-table-column>
          <el-table-column prop="unitName" label="单位" min-width="160" show-overflow-tooltip />
          <el-table-column label="合同期" width="170" align="center">
            <template #default="{ row }">
              <span class="muted">{{ row.startDate }} ~ {{ row.endDate }}</span>
            </template>
          </el-table-column>
          <el-table-column label="剩余" width="80" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" :type="ALERT_LEVEL_TAG[row.alertLevel]">
                {{ daysText(row.daysLeft) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="人数" width="78" align="center">
            <template #default="{ row }">{{ row.examinedTotal }}/{{ row.personTotal }}</template>
          </el-table-column>
          <el-table-column label="金额" width="80" align="right">
            <template #default="{ row }">{{ money(row.amount) }}</template>
          </el-table-column>
          <el-table-column label="跟进" width="78" align="center">
            <template #default="{ row }">
              <span :class="row.handleStatus === 1 ? 'num-warn' : 'muted'">
                {{ HANDLE_STATUS_NAME[row.handleStatus] }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="最近推送" width="118" align="center">
            <template #default="{ row }"><span class="muted">{{ row.lastPushTime || '未推送' }}</span></template>
          </el-table-column>
          <el-table-column label="操作" width="110" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openHandle(row)">跟进</el-button>
              <el-button link size="small" @click="doPush(row)">推送</el-button>
            </template>
          </el-table-column>
          <template #empty><div class="empty">还没有预警记录，点右上「刷新预警」按到期天数生成</div></template>
        </el-table>
        </div>
        <div class="pager">
          <el-pagination v-model:current-page="renewalPage" :page-size="renewalSize" :total="renewalTotal"
            layout="total, prev, pager, next" size="small" @current-change="loadRenewal" />
        </div>
      </div>
    </section>

    <!-- 年报抽屉 -->
    <el-drawer v-model="annualOpen" size="62%" :title="'团体健康年报 · ' + (annual.unitName || '')" class="eo-drawer">
      <div v-if="annual.unitName" class="annual-body">
        <div class="annual-head">
          <div class="head-l">
            <div class="head-name">{{ annual.unitName }}</div>
            <div class="head-sub">
              {{ annual.unitCode || '—' }} · {{ annual.industry || '行业未维护' }} · 联系人
              {{ annual.contactName || '—' }} {{ annual.contactPhone || '' }}
            </div>
          </div>
          <div class="head-r">
            <el-tag size="small" effect="plain" type="info">{{ annual.year }} 年度</el-tag>
            <el-tag v-if="annual.contractNo" size="small" effect="plain">{{ annual.contractNo }}</el-tag>
            <el-button size="small" :icon="Printer" @click="printAnnual">打印</el-button>
            <el-button size="small" type="primary" :loading="saving" @click="saveAnnual">生成快照</el-button>
          </div>
        </div>

        <div class="annual-kpi">
          <div><b>{{ annual.personTotal }}</b><i>应检（含未检）</i></div>
          <div><b>{{ annual.examinedTotal }}</b><i>已检</i></div>
          <div><b>{{ annual.completeRate }}%</b><i>参检完成率</i></div>
          <div><b class="num-danger">{{ annual.abnormalRate }}%</b><i>异常检出率</i></div>
          <div><b>{{ annual.highPerson }}</b><i>高危（星标≥2）</i></div>
          <div><b>{{ annual.avgDiag }}</b><i>人均诊断条数</i></div>
        </div>

        <div class="annual-grid">
          <div class="blk">
            <div class="blk-t">性别 / 年龄结构</div>
            <div class="dist">
              <span v-for="g in annual.genderDist" :key="g.name">{{ g.name }} {{ g.value }}</span>
            </div>
            <div class="dist age">
              <span v-for="a in annual.ageDist" :key="a.name">{{ a.name }} {{ a.value }}</span>
            </div>
            <div class="blk-t mt">异常星标分布</div>
            <div class="dist">
              <span v-for="s in annual.starDist" :key="s.name">{{ s.name }} {{ s.value }}</span>
            </div>
          </div>
          <div class="blk">
            <div class="blk-t">与上年度对比（{{ annual.prevYear && annual.prevYear.year }}）</div>
            <div class="compare">
              <div><i>参检人数</i><b>{{ annual.examinedTotal }}</b><em :class="deltaClass(annual.prevYear && annual.prevYear.examinedDelta)">
                {{ signed(annual.prevYear && annual.prevYear.examinedDelta) }}</em></div>
              <div><i>异常检出率</i><b>{{ annual.abnormalRate }}%</b>
                <em :class="deltaClass(annual.prevYear && annual.prevYear.rateDelta, true)">
                  {{ signed(annual.prevYear && annual.prevYear.rateDelta) }} pct</em></div>
              <div><i>上年度参检</i><b>{{ annual.prevYear && annual.prevYear.examinedTotal }}</b><em>
                {{ annual.prevYear && annual.prevYear.abnormalRate }}% 异常</em></div>
            </div>
          </div>
        </div>

        <div class="blk">
          <div class="blk-t">主要异常诊断 Top（占已检人数比）</div>
          <el-table :data="annual.diagTop || []" size="small" border>
            <el-table-column type="index" label="#" width="46" align="center" />
            <el-table-column prop="name" label="诊断" min-width="180" />
            <el-table-column prop="personCount" label="人数" width="86" align="center" />
            <el-table-column label="占已检" width="100" align="center">
              <template #default="{ row }">{{ row.rate }}%</template>
            </el-table-column>
            <el-table-column label="占比条" min-width="160">
              <template #default="{ row }">
                <div class="bar"><span :style="{ width: Math.min(100, row.rate) + '%' }"></span></div>
              </template>
            </el-table-column>
            <template #empty><div class="empty">该年度没有总检诊断</div></template>
          </el-table>
        </div>

        <div class="annual-grid">
          <div class="blk">
            <div class="blk-t">科室异常分布</div>
            <el-table :data="annual.deptTop || []" size="small" border>
              <el-table-column prop="name" label="科室" min-width="110" />
              <el-table-column prop="count" label="诊断条数" width="90" align="center" />
              <template #empty><div class="empty">无</div></template>
            </el-table>
          </div>
          <div class="blk">
            <div class="blk-t">月度参检分布</div>
            <div class="months">
              <div v-for="m in annual.monthDist || []" :key="m.name" class="m-cell">
                <div class="m-bar" :style="{ height: monthHeight(m.value) }"></div>
                <div class="m-v">{{ Number(m.value) > 0 ? m.value : '' }}</div>
                <div class="m-n">{{ m.name }}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="blk">
          <div class="blk-t">职业健康监护（GBZ 188 口径）</div>
          <div class="occ-line">
            <span>应检 <b>{{ annual.occTotal || 0 }}</b></span>
            <span>已检 <b>{{ annual.occExamined || 0 }}</b></span>
            <span class="warn">缺检 <b>{{ annual.occMissing || 0 }}</b></span>
            <span>疑似职业病 <b class="num-danger">{{ annual.suspected || 0 }}</b></span>
            <span>禁忌证相关 <b class="num-warn">{{ annual.contraindication || 0 }}</b></span>
            <span>复查逾期 <b>{{ annual.reviewOverdue || 0 }}</b></span>
          </div>
          <div class="occ-line sub" v-if="(annual.stageDist || []).length && Number(annual.occTotal)">
            <span v-for="s in annual.stageDist" :key="s.name">{{ s.name }} {{ s.value }} 人</span>
          </div>
          <div class="occ-line sub" v-if="!Number(annual.occTotal)">本单位本年度无职业健康监护人员（无危害因素 / 体检阶段记录）</div>
          <div class="occ-line sub" v-if="(annual.factorTop || []).length">
            危害因素：<span v-for="f in annual.factorTop" :key="f.name">{{ f.name }} {{ f.personCount }}</span>
          </div>
          <el-table v-if="(annual.suspectedList || []).length" :data="annual.suspectedList" size="small" border>
            <el-table-column prop="name" label="姓名" width="86" />
            <el-table-column prop="peNo" label="体检号" width="132" />
            <el-table-column prop="stage" label="阶段" width="86" />
            <el-table-column prop="hazards" label="危害因素" min-width="160" show-overflow-tooltip />
            <el-table-column prop="hitDiagnosis" label="命中诊断" min-width="120" />
            <el-table-column prop="statusText" label="判定" width="96" />
          </el-table>
          <div v-else class="empty-inline">本年度职业健康人群暂未检出疑似职业病 / 禁忌证相关异常</div>
        </div>

        <div class="annual-foot muted">生成时间 {{ annual.generatedAt }}</div>
      </div>
      <div v-else class="empty">加载中…</div>
    </el-drawer>

    <!-- 缺检名单抽屉 -->
    <el-drawer v-model="missOpen" size="64%" :title="'职业健康名单 · ' + (missUnit.unitName || '')" class="eo-drawer">
      <div class="miss-toolbar">
        <el-radio-group v-model="missScope" size="small" @change="loadMissing">
          <el-radio-button label="all">全部</el-radio-button>
          <el-radio-button label="missing">未检</el-radio-button>
          <el-radio-button label="review">待复查</el-radio-button>
          <el-radio-button label="suspected">疑似/禁忌</el-radio-button>
        </el-radio-group>
        <span class="muted">共 {{ missTotal }} 人</span>
      </div>
      <el-table :data="missRows" v-loading="missLoading" height="calc(100% - 52px)" size="small" border>
        <el-table-column prop="name" label="姓名" width="62" />
        <el-table-column prop="peNo" label="体检号" width="112" />
        <el-table-column prop="sexName" label="性别" width="40" align="center" />
        <el-table-column prop="age" label="年龄" width="40" align="center" />
        <el-table-column prop="dept" label="部门" width="76" show-overflow-tooltip />
        <el-table-column prop="stage" label="阶段" width="62" />
        <el-table-column prop="hazards" label="危害因素" min-width="130" show-overflow-tooltip />
        <el-table-column label="上次体检" width="78" align="center">
          <template #default="{ row }"><span class="muted">{{ row.examDate || '未检' }}</span></template>
        </el-table-column>
        <el-table-column label="下次应检" width="78" align="center">
          <template #default="{ row }"><span class="muted">{{ row.nextDue || '—' }}</span></template>
        </el-table-column>
        <el-table-column label="状态" width="70" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.statusText === '未检' ? 'danger' : (row.statusText === '已检' ? 'success' : 'warning')">
              {{ row.statusText }}
            </el-tag>
          </template>
        </el-table-column>
        <template #empty><div class="empty">没有符合条件的记录</div></template>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="missPage" :page-size="50" :total="missTotal" layout="total, prev, pager, next"
          size="small" @current-change="loadMissing" />
      </div>
    </el-drawer>

    <!-- 续约跟进 -->
    <el-dialog v-model="handleOpen" title="续约跟进" width="470px" append-to-body>
      <el-form label-position="top">
        <div class="grid2">
          <el-form-item label="单位">
            <el-input :model-value="handleRow.unitName" readonly />
          </el-form-item>
          <el-form-item label="合同号">
            <el-input :model-value="handleRow.contractNo" readonly />
          </el-form-item>
          <el-form-item label="跟进状态">
            <el-select v-model="handleForm.handleStatus" placeholder="请选择">
              <el-option label="待跟进" :value="1" />
              <el-option label="已联系" :value="2" />
              <el-option label="已续签" :value="3" />
              <el-option label="已流失" :value="4" />
              <el-option label="忽略" :value="5" />
            </el-select>
          </el-form-item>
          <el-form-item label="到期情况">
            <el-input :model-value="daysText(handleRow.daysLeft) + '（' + (handleRow.endDate || '—') + '）'" readonly />
          </el-form-item>
          <el-form-item label="跟进备注" class="full">
            <el-input v-model="handleForm.remark" type="textarea" :rows="3" maxlength="200" show-word-limit
              placeholder="如：已联系办公室主任，续签方案与报价已发送" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="handleOpen = false">取消</el-button>
        <el-button type="primary" :loading="handleSaving" @click="saveHandle">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Bell, Download, Printer, Refresh } from '@element-plus/icons-vue'
import { exportElTableCsv } from '@/utils/exportTable'
import echarts from '@/utils/echarts'
import {
  opsApi, ALERT_LEVEL_TAG, HANDLE_STATUS_NAME, RISK_LEVEL_NAME
} from '@/utils/enterpriseOps'

const year = ref(new Date().getFullYear())
const tab = ref('annual')
const loading = ref(false)
const ov = reactive({})

const yearOptions = computed(() => {
  const now = new Date().getFullYear()
  const list = []
  for (let y = now; y >= now - 3; y--) list.push(y)
  if (!list.includes(2026)) list.push(2026)
  return list
})

/* ---------------- 团体年报 ---------------- */
const kw = ref('')
const annualSort = ref('examined')
const units = ref([])
const unitPage = ref(1)
const unitSize = ref(20)
const unitTotal = ref(0)

const annualOpen = ref(false)
const annual = reactive({})
const saving = ref(false)

/* ---------------- 趋势 ---------------- */
const trend = reactive({ months: [] })
const trendRef = ref(null)
let chart = null
const trendMonths = computed(() => trend.months || [])

/* ---------------- 职业健康 ---------------- */
const occRows = ref([])
const occPage = ref(1)
const occTotal = ref(0)
const occRisk = ref(null)
const occSummary = reactive({})
const missOpen = ref(false)
const missUnit = reactive({})
const missRows = ref([])
const missScope = ref('all')
const missPage = ref(1)
const missTotal = ref(0)
const missLoading = ref(false)

/* ---------------- 续约 ---------------- */
const renewals = ref([])
const renewalPage = ref(1)
const renewalSize = ref(20)
const renewalTotal = ref(0)
const renewalLevel = ref(null)
const handleStatus = ref(null)
const renewalSummary = reactive({})
const scanning = ref(false)
const handleOpen = ref(false)
const handleRow = reactive({})
const handleForm = reactive({ handleStatus: 1, remark: '' })
const handleSaving = ref(false)

/* ---------------- 通用 ---------------- */
const rateClass = (v, warn) => {
  const n = Number(v || 0)
  if (n >= (warn || 90)) return 'num-danger'
  if (n >= 60) return 'num-warn'
  return ''
}
const daysClass = (v) => {
  const n = Number(v)
  if (Number.isNaN(n)) return 'muted'
  if (n < 0) return 'num-danger'
  if (n <= 30) return 'num-warn'
  return ''
}
const daysText = (v) => {
  const n = Number(v)
  if (v === null || v === undefined || Number.isNaN(n)) return '—'
  if (n < 0) return '已过期 ' + Math.abs(n) + ' 天'
  if (n === 0) return '今天到期'
  return '剩 ' + n + ' 天'
}
const money = (v) => {
  const n = Number(v || 0)
  return n >= 10000 ? (n / 10000).toFixed(1) + ' 万' : n.toFixed(0)
}
const signed = (v) => {
  const n = Number(v || 0)
  return n > 0 ? '+' + n : String(n)
}
const deltaClass = (v, invert) => {
  const n = Number(v || 0)
  if (n === 0) return 'muted'
  const good = invert ? n < 0 : n > 0
  return good ? 'num-good' : 'num-warn'
}

/* ---------------- 加载 ---------------- */
async function loadOverview() {
  try {
    const r = await opsApi.overview({ year: year.value })
    Object.assign(ov, r || {})
  } catch (e) { /* 保持上次数据 */ }
}

/** 默认年度自动落到「已有体检数据」的最近一年（当年可能刚开年还没开检）。 */
async function initYear() {
  const start = year.value
  for (let attempt = 0; attempt < 4; attempt++) {
    const d = (await opsApi.overview({ year: year.value })) || {}
    if (Number(d.examinedTotal || 0) > 0) { Object.assign(ov, d); return }
    if (attempt === 0) Object.assign(ov, d)
    if (!yearOptions.value.includes(year.value - 1)) break
    year.value = year.value - 1
  }
  year.value = start
  await loadOverview()
}

async function loadUnits() {
  loading.value = true
  try {
    const r = await opsApi.units({
      keyword: kw.value, year: year.value, pageNum: unitPage.value, pageSize: unitSize.value, sort: annualSort.value
    })
    const d = r || {}
    unitTotal.value = Number(d.total || 0)
    units.value = d.records || []
  } finally { loading.value = false }
}

async function loadTrend() {
  const r = await opsApi.trend({ year: year.value })
  const d = r || {}
  trend.year = d.year
  trend.months = d.months || []
  trend.examinedTotal = Number(d.examinedTotal || 0)
  trend.diagPerson = Number(d.diagPerson || 0)
  trend.abnormalRate = d.abnormalRate
  trend.highPerson = Number(d.highPerson || 0)
  await nextTick()
  renderChart()
}

function renderChart() {
  if (!trendRef.value) return
  if (!chart) chart = echarts.init(trendRef.value)
  const months = trend.months || []
  chart.setOption({
    animation: false,
    grid: { left: 44, right: 46, top: 30, bottom: 30 },
    tooltip: { trigger: 'axis' },
    legend: { right: 64, top: 0, itemWidth: 12, itemHeight: 8, textStyle: { fontSize: 11 } },
    xAxis: {
      type: 'category',
      data: months.map(m => m.month.slice(5) + '月'),
      axisLabel: { fontSize: 11 },
      axisTick: { show: false }
    },
    yAxis: [
      { type: 'value', name: '人数', nameTextStyle: { fontSize: 11 }, axisLabel: { fontSize: 11 }, splitLine: { lineStyle: { color: '#eef1f5' } } },
      { type: 'value', name: '', axisLabel: { fontSize: 11, formatter: '{value}%' }, splitLine: { show: false }, max: 100 }
    ],
    series: [
      { name: '参检人数', type: 'bar', barWidth: 14, itemStyle: { color: '#0f766e', borderRadius: [3, 3, 0, 0] }, data: months.map(m => Number(m.examined || 0)) },
      { name: '异常人数', type: 'bar', barWidth: 14, itemStyle: { color: '#93c5fd', borderRadius: [3, 3, 0, 0] }, data: months.map(m => Number(m.diagPerson || 0)) },
      { name: '异常率', type: 'line', yAxisIndex: 1, smooth: true, symbolSize: 6, lineStyle: { width: 2, color: '#dd4a3a' }, itemStyle: { color: '#dd4a3a' }, data: months.map(m => Number(m.abnormalRate || 0)) }
    ]
  })
  chart.resize()
}

async function loadOcc() {
  loading.value = true
  try {
    const r = await opsApi.occCompliance({ year: year.value, keyword: kw.value, pageNum: occPage.value, pageSize: unitSize.value })
    const d = r || {}
    occTotal.value = Number(d.total || 0)
    let list = d.records || []
    if (occRisk.value) list = list.filter(x => Number(x.riskLevel) === Number(occRisk.value))
    occRows.value = list
    Object.assign(occSummary, d.summary || {})
  } finally { loading.value = false }
}

async function loadMissing() {
  missLoading.value = true
  try {
    const r = await opsApi.occMissing({
      unitId: missUnit.unitId, year: year.value, scope: missScope.value, pageNum: missPage.value, pageSize: 50
    })
    const d = r || {}
    missRows.value = d.records || []
    missTotal.value = Number(d.total || 0)
  } finally { missLoading.value = false }
}

async function loadRenewal() {
  loading.value = true
  try {
    const r = await opsApi.renewalPage({
      keyword: kw.value, level: renewalLevel.value, handleStatus: handleStatus.value,
      pageNum: renewalPage.value, pageSize: renewalSize.value
    })
    const d = r || {}
    renewals.value = d.records || []
    renewalTotal.value = Number(d.total || 0)
    Object.assign(renewalSummary, d.summary || {})
  } finally { loading.value = false }
}

function reloadAll() {
  loadOverview()
  if (tab.value === 'annual') loadUnits()
  else if (tab.value === 'trend') loadTrend()
  else if (tab.value === 'occ') loadOcc()
  else loadRenewal()
}

function onTab(t) {
  if (t === 'annual') loadUnits()
  else if (t === 'trend') loadTrend()
  else if (t === 'occ') loadOcc()
  else loadRenewal()
}

/* ---------------- 年报 ---------------- */
async function openAnnual(row) {
  annualOpen.value = true
  Object.keys(annual).forEach(k => delete annual[k])
  Object.assign(annual, { unitName: row.unitName, year: year.value })
  const r = await opsApi.annual({ unitId: row.unitId, year: year.value })
  Object.assign(annual, r || {})
}

const monthHeight = (v) => {
  const list = (annual.monthDist || []).map(m => Number(m.value || 0))
  const max = Math.max(1, ...list)
  return Math.round((Number(v || 0) / max) * 54) + 'px'
}

async function saveAnnual() {
  saving.value = true
  try {
    const r = await opsApi.annualSave({ unitId: annual.unitId, year: year.value })
    ElMessage.success(r && r.created ? '年报快照已生成' : '年报快照已更新')
    loadUnits()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally { saving.value = false }
}

function printAnnual() {
  const w = window.open('', '_blank')
  if (!w) return
  const rows = (annual.diagTop || []).map(d => `<tr><td>${d.name}</td><td>${d.personCount}</td><td>${d.rate}%</td></tr>`).join('')
  w.document.write(`<html><head><meta charset="utf-8"><title>团体健康年报</title>
  <style>body{font-family:"Microsoft YaHei";padding:24px;color:#111827}h1{font-size:20px;margin:0 0 6px}
  .sub{color:#6b7280;font-size:12px;margin-bottom:14px}table{border-collapse:collapse;width:100%;font-size:12px}
  td,th{border:1px solid #d1d5db;padding:5px 8px;text-align:left}th{background:#f3f4f6}
  .kpi{display:flex;gap:18px;margin:12px 0 16px;font-size:12px}.kpi b{font-size:16px;display:block}
  h3{font-size:13px;margin:16px 0 6px}</style></head><body>
  <h1>团体健康年报 · ${annual.unitName || ''}</h1>
  <div class="sub">${annual.year} 年度 · ${annual.unitCode || ''} · 合同 ${annual.contractNo || '—'}</div>
  <div class="kpi"><div><b>${annual.personTotal}</b>应检</div><div><b>${annual.examinedTotal}</b>已检</div>
  <div><b>${annual.completeRate}%</b>参检率</div><div><b>${annual.abnormalRate}%</b>异常检出率</div>
  <div><b>${annual.highPerson}</b>高危</div><div><b>${annual.occMissing || 0}</b>职业健康缺检</div></div>
  <h3>主要异常诊断</h3><table><tr><th>诊断</th><th>人数</th><th>占已检</th></tr>${rows}</table>
  <h3>说明</h3><div class="sub">统计口径：口径为本年度在检人员的总检诊断（report_flag=1），异常率 = 有诊断人数 / 已检人数；
  职业健康按 GBZ 188 阶段与危害因素比对。生成时间 ${annual.generatedAt || ''}</div>
  </body></html>`)
  w.document.close()
  w.focus()
  w.print()
}

/* ---------------- 职业健康 ---------------- */
function openMissing(row) {
  missOpen.value = true
  Object.assign(missUnit, row)
  missScope.value = 'all'
  missPage.value = 1
  loadMissing()
}

function exportMain() {
  const nameMap = { annual: '团体年报', units: '单位运营', trend: '月度趋势', renewal: '续约跟进' }
  const r = exportElTableCsv({ selector: '.exp-main', fileName: `企服运营_${nameMap[tab.value] || tab.value}_当前页` })
  r.ok ? ElMessage.success(`已导出当前页 ${r.rows} 行`) : ElMessage.warning(r.msg)
}
function exportOcc() {
  const head = ['单位', '编码', '应检', '已检', '缺检', '阶段覆盖', '危害因素', '疑似职业病', '禁忌证相关', '复查逾期', '风险等级']
  const lines = occRows.value.map(r => [
    r.unitName, r.unitCode, r.occTotal, r.occExamined, r.occMissing, r.stageCover + '/4',
    r.factorCount, r.suspected, r.contraindication, r.reviewOverdue, RISK_LEVEL_NAME[r.riskLevel] || ''
  ].join(','))
  const csv = '\ufeff' + [head.join(','), ...lines].join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `职业健康合规_${year.value}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

/* ---------------- 续约 ---------------- */
async function doScan() {
  scanning.value = true
  try {
    const r = await opsApi.renewalScan(90)
    const d = r || {}
    ElMessage.success(`已扫描 ${d.scanned || 0} 份合同：新增 ${d.inserted || 0}、更新 ${d.updated || 0}、推送 ${d.pushed || 0}`)
    loadRenewal()
    loadOverview()
  } catch (e) {
    ElMessage.error(e?.message || '刷新失败')
  } finally { scanning.value = false }
}

function openHandle(row) {
  handleOpen.value = true
  Object.assign(handleRow, row)
  handleForm.handleStatus = Number(row.handleStatus || 1)
  handleForm.remark = row.remark || ''
}

async function saveHandle() {
  handleSaving.value = true
  try {
    await opsApi.renewalHandle({ id: handleRow.id, handleStatus: handleForm.handleStatus, remark: handleForm.remark })
    ElMessage.success('跟进状态已保存')
    handleOpen.value = false
    loadRenewal()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally { handleSaving.value = false }
}

async function doPush(row) {
  try {
    const r = await opsApi.renewalPush(row.id)
    if (Number(r?.pushed || 0) > 0) ElMessage.success('站内提醒已推送')
    else ElMessage.warning('推送未成功，检查站内通道配置')
    loadRenewal()
  } catch (e) {
    ElMessage.error(e?.message || '推送失败')
  }
}

/* ---------------- 生命周期 ---------------- */
const onResize = () => { if (chart) chart.resize() }
onMounted(async () => {
  window.addEventListener('resize', onResize)
  await initYear()
  loadUnits()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  if (chart) { chart.dispose(); chart = null }
})
</script>

<style scoped>
.eo-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 560px; gap: 10px; }

.kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px;
  padding: 8px 12px; cursor: pointer; transition: box-shadow .16s; }
.kpi:hover { box-shadow: 0 2px 10px rgba(15, 118, 110, .12); }
.kpi.warn { border-left-color: #d97706; }
.kpi.danger { border-left-color: #dd4a3a; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 22px; font-weight: 700; color: #111827; line-height: 1.22; font-variant-numeric: tabular-nums; }
.kpi-v i { font-size: 12px; font-style: normal; font-weight: 500; color: #6b7280; }
.kpi-s { font-size: 10.5px; color: #9ca3af; }

.eo-card { background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 10px 12px 8px;
  flex: 1; min-height: 0; display: flex; flex-direction: column; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 160px; }
.list-toolbar .sel { width: 118px; }
.bar-right { margin-left: auto; display: flex; gap: 8px; }
.list-table { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.tbl { flex: 1; min-height: 0; }
.pager { padding-top: 6px; display: flex; justify-content: flex-end; }

.code { font-family: Consolas, monospace; font-size: 12px; color: #0f766e; }
.muted { font-size: 11.5px; color: #94a3b8; }
.empty { padding: 24px 0; font-size: 12px; color: #9ca3af; }
.empty-inline { padding: 10px 0; font-size: 12px; color: #9ca3af; }
.tag-archived { margin-left: 6px; font-size: 10px; color: #0f766e; background: #e6f7f4; padding: 0 5px; border-radius: 4px; }
.num-danger { color: #dd4a3a; font-weight: 600; }
.num-warn { color: #d97706; font-weight: 600; }
.num-good { color: #0f766e; font-weight: 600; }
.risk-txt { display: inline-block; padding: 1px 7px; border-radius: 4px; font-size: 11.5px; line-height: 18px; }
.risk-txt.r0, .risk-txt.r1 { color: #475569; background: #eef2f7; }
.risk-txt.r2 { color: #d97706; background: #fdf3e3; }
.risk-txt.r3 { color: #dd4a3a; background: #fdecea; }

.trend-wrap { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.trend-head { display: flex; align-items: baseline; gap: 12px; margin-bottom: 4px; }
.trend-title { font-size: 13px; font-weight: 600; color: #111827; }
.trend-sub { font-size: 11.5px; color: #6b7280; }
.trend-chart { height: 210px; width: 100%; }

.occ-summary { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; font-size: 12px;
  color: #4b5563; padding: 2px 2px 8px; }
.occ-summary b { font-size: 14px; color: #111827; }
.occ-summary .warn b { color: #d97706; }
.occ-summary .stages i { font-style: normal; margin-right: 10px; font-size: 11.5px; color: #6b7280; }
.occ-tip { margin: 0 0 8px; padding: 6px 10px; font-size: 11.5px; color: #8a6d3b; background: #fff8e6;
  border: 1px solid #f5e3b3; border-radius: 6px; line-height: 1.5; }

.annual-body { display: flex; flex-direction: column; gap: 12px; }
.annual-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.head-name { font-size: 16px; font-weight: 700; color: #111827; }
.head-sub { font-size: 11.5px; color: #6b7280; margin-top: 2px; }
.head-r { display: flex; align-items: center; gap: 6px; }
.annual-kpi { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; background: #f8fafc;
  border: 1px solid #eef1f5; border-radius: 8px; padding: 10px 12px; }
.annual-kpi b { display: block; font-size: 18px; color: #111827; font-variant-numeric: tabular-nums; }
.annual-kpi i { font-style: normal; font-size: 10.5px; color: #6b7280; }
.annual-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.blk { border: 1px solid #eef1f5; border-radius: 8px; padding: 10px 12px; }
.blk-t { font-size: 12px; font-weight: 600; color: #111827; margin-bottom: 8px; }
.blk-t.mt { margin-top: 10px; }
.dist { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 12px; color: #374151; }
.dist.age { margin-top: 6px; }
.compare div { display: flex; align-items: baseline; gap: 8px; font-size: 12px; color: #374151; padding: 3px 0; }
.compare i { font-style: normal; color: #6b7280; width: 84px; }
.compare b { font-size: 15px; }
.compare em { font-style: normal; font-size: 11px; }
.bar { height: 8px; background: #f1f5f9; border-radius: 4px; overflow: hidden; }
.bar span { display: block; height: 100%; background: linear-gradient(90deg, #0f766e, #14bfa9); }
.months { display: flex; align-items: flex-end; gap: 6px; height: 88px; padding-top: 6px; }
.m-cell { flex: 1; text-align: center; }
.m-bar { width: 100%; background: #cdeae4; border-radius: 3px 3px 0 0; min-height: 2px;
  transition: height .2s; margin-bottom: 2px; }
.m-v { font-size: 10.5px; color: #374151; }
.m-n { font-size: 10px; color: #9ca3af; }
.occ-line { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: #374151; padding: 2px 0; }
.occ-line b { color: #111827; }
.occ-line.sub { font-size: 11.5px; color: #6b7280; gap: 10px; margin-bottom: 6px; }
.annual-foot { text-align: right; font-size: 11px; }

.miss-toolbar { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }

.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; }
.grid2 :deep(.el-form-item) { margin-bottom: 14px; }
.grid2 :deep(.el-form-item.full) { grid-column: 1 / -1; }
</style>
