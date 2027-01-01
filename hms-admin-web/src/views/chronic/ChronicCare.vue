<template>
  <div class="cc-page">
    <div class="kpi-row">
      <div class="kpi" @click="tab = 'archive'">
        <div class="kpi-t">健康档案</div><div class="kpi-v">{{ ov.archiveTotal || 0 }}</div>
        <div class="kpi-s">已建慢病管理档案</div>
      </div>
      <div class="kpi" @click="tab = 'risk'">
        <div class="kpi-t">慢病风险</div><div class="kpi-v">{{ ov.riskTotal || 0 }}</div>
        <div class="kpi-s">有效风险条目</div>
      </div>
      <div class="kpi danger" @click="riskLevel = 3; tab = 'risk'">
        <div class="kpi-t">高危（3 级）</div><div class="kpi-v">{{ ov.riskHigh || 0 }}</div>
        <div class="kpi-s">中危 {{ ov.riskMid || 0 }} 条</div>
      </div>
      <div class="kpi" @click="tab = 'plan'">
        <div class="kpi-t">随访中计划</div><div class="kpi-v">{{ ov.planActive || 0 }}</div>
        <div class="kpi-s">干预计划执行中</div>
      </div>
      <div class="kpi warn" @click="planDue = 'soon'; tab = 'plan'">
        <div class="kpi-t">{{ ov.warnDays || 7 }} 天内到期</div><div class="kpi-v">{{ ov.planDue || 0 }}</div>
        <div class="kpi-s">逾期 {{ ov.planOverdue || 0 }} 条</div>
      </div>
      <div class="kpi" @click="tab = 'follow'">
        <div class="kpi-t">本月随访</div><div class="kpi-v">{{ ov.followMonth || 0 }}</div>
        <div class="kpi-s">累计 {{ ov.followTotal || 0 }} 次</div>
      </div>
    </div>

    <section class="cc-card">
      <div class="list-toolbar">
        <el-radio-group v-model="tab" size="small" @change="onTabChange">
          <el-radio-button label="archive">健康档案</el-radio-button>
          <el-radio-button label="risk">慢病风险</el-radio-button>
          <el-radio-button label="plan">干预计划</el-radio-button>
          <el-radio-button label="follow">随访记录</el-radio-button>
        </el-radio-group>

        <template v-if="tab === 'archive'">
          <el-input v-model="kw" class="kw" clearable placeholder="姓名 / 档案号 / 手机" @keyup.enter="load" />
          <el-select v-model="dueFilter" class="sel" clearable placeholder="随访状态" @change="load">
            <el-option label="有逾期随访" value="due" />
          </el-select>
          <el-select v-model="archiveLevel" class="sel" clearable placeholder="风险等级" @change="load">
            <el-option label="高危" :value="3" />
            <el-option label="中危" :value="2" />
            <el-option label="低危" :value="1" />
          </el-select>
        </template>

        <template v-else-if="tab === 'risk'">
          <el-input v-model="kw" class="kw" clearable placeholder="姓名 / 档案号" @keyup.enter="load" />
          <el-select v-model="riskLevel" class="sel" clearable placeholder="风险等级" @change="load">
            <el-option label="高危" :value="3" />
            <el-option label="中危" :value="2" />
            <el-option label="低危" :value="1" />
          </el-select>
          <el-select v-model="riskDisease" class="sel" clearable filterable placeholder="慢病类别" @change="load">
            <el-option v-for="d in diseases" :key="d.code" :label="d.name" :value="d.code" />
          </el-select>
        </template>

        <template v-else-if="tab === 'plan'">
          <el-input v-model="kw" class="kw" clearable placeholder="姓名 / 计划号 / 慢病" @keyup.enter="load" />
          <el-select v-model="planStatus" class="sel" clearable placeholder="计划状态" @change="load">
            <el-option label="随访中" :value="1" />
            <el-option label="已暂停" :value="2" />
            <el-option label="已结束" :value="3" />
          </el-select>
          <el-select v-model="planDue" class="sel" clearable placeholder="到期" @change="load">
            <el-option label="已到期（含逾期）" value="due" />
            <el-option label="7 天内到期" value="soon" />
          </el-select>
        </template>

        <template v-else>
          <el-input v-model="kw" class="kw" clearable placeholder="姓名 / 随访内容" @keyup.enter="load" />
          <el-date-picker v-model="dateRange" class="dt" type="daterange" value-format="YYYY-MM-DD"
            start-placeholder="随访起始" end-placeholder="随访截止" @change="load" />
        </template>

        <div class="bar-right">
          <el-button :icon="Bell" :loading="reminding" title="扫描 7 天内到期的随访计划并推站内消息"
            @click="scanRemind">到期提醒</el-button>
          <el-button type="primary" :icon="DataAnalysis" :loading="assessing"
            title="按总检诊断回溯识别慢病风险并建档" @click="doAssess">体检评估</el-button>
          <el-button :icon="Refresh" @click="reloadAll">刷新</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
        </div>
      </div>

      <!-- 健康档案 -->
      <div v-show="tab === 'archive'" class="list-table">
        <el-table class="exp-main" :data="archives" v-loading="loading" height="100%" size="small" border>
          <el-table-column label="档案号" width="128">
            <template #default="{ row }"><span class="code">{{ row.archiveNo }}</span></template>
          </el-table-column>
          <el-table-column label="姓名" width="82">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openArchive(row)">{{ row.name }}</el-button>
            </template>
          </el-table-column>
          <el-table-column prop="genderName" label="性别" width="46" align="center" />
          <el-table-column prop="age" label="年龄" width="46" align="center" />
          <el-table-column label="最高风险" width="82" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.maxLevel" size="small" effect="plain" :type="levelTag(row.maxLevel)">
                {{ row.levelName }}
              </el-tag>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <el-table-column prop="riskCount" label="风险数" width="62" align="center" />
          <el-table-column prop="planCount" label="随访中计划" width="82" align="center" />
          <el-table-column label="下次随访" width="92" align="center">
            <template #default="{ row }"><span class="muted">{{ row.nextFollowDate || '—' }}</span></template>
          </el-table-column>
          <el-table-column prop="followCount" label="随访次数" width="72" align="center" />
          <el-table-column prop="phone" label="手机" min-width="110" show-overflow-tooltip />
          <el-table-column label="操作" width="86" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openArchive(row)">档案</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty">暂无健康档案，点「按体检诊断评估」从总检诊断识别慢病并建档</div>
          </template>
        </el-table>
      </div>

      <!-- 慢病风险 -->
      <div v-show="tab === 'risk'" class="list-table">
        <el-table class="exp-main" :data="risks" v-loading="loading" height="100%" size="small" border>
          <el-table-column label="姓名" width="82">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openArchiveById(row.archiveId, row.personName)">
                {{ row.personName || '—' }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="档案号" width="128">
            <template #default="{ row }"><span class="code">{{ row.archiveNo || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="慢病类别" width="112">
            <template #default="{ row }">{{ row.diseaseName || row.diseaseCode }}</template>
          </el-table-column>
          <el-table-column label="风险等级" width="82" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" :type="levelTag(row.riskLevel)">{{ row.levelName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="评分" width="64" align="center">
            <template #default="{ row }">{{ fmtScore(row.riskScore) }}</template>
          </el-table-column>
          <el-table-column prop="sourceName" label="来源" width="82" align="center" />
          <el-table-column label="评估时间" width="128">
            <template #default="{ row }"><span class="muted">{{ fmtTime(row.assessTime) }}</span></template>
          </el-table-column>
          <el-table-column prop="planCount" label="计划" width="54" align="center" />
          <el-table-column label="操作" width="88" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openPlan(null, row)">建计划</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty">暂无慢病风险，点「按体检诊断评估」按总检诊断自动识别，或在档案里人工登记</div>
          </template>
        </el-table>
      </div>

      <!-- 干预计划 -->
      <div v-show="tab === 'plan'" class="list-table">
        <el-table class="exp-main" :data="plans" v-loading="loading" height="100%" size="small" border
          @selection-change="(v) => (planSel = v)">
          <el-table-column type="selection" width="38" />
          <el-table-column label="计划号" width="84">
            <template #default="{ row }"><span class="code">{{ row.planNo }}</span></template>
          </el-table-column>
          <el-table-column label="姓名" width="74">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openArchiveById(row.archiveId, row.personName)">
                {{ row.personName || '—' }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="慢病类别" width="96">
            <template #default="{ row }">{{ row.diseaseName || row.diseaseCode }}</template>
          </el-table-column>
          <el-table-column label="等级" width="58" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.riskLevel" size="small" effect="plain" :type="levelTag(row.riskLevel)">
                {{ row.levelName }}
              </el-tag>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <el-table-column prop="followType" label="方式" width="56" align="center" />
          <el-table-column prop="managerName" label="责任管理师" width="82" show-overflow-tooltip />
          <el-table-column label="上次随访" width="88" align="center">
            <template #default="{ row }"><span class="muted">{{ row.lastFollowDate || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="下次随访" width="88" align="center">
            <template #default="{ row }">{{ row.nextFollowDate || '—' }}</template>
          </el-table-column>
          <el-table-column label="剩余" width="72" align="center">
            <template #default="{ row }">
              <span class="due-tag" :class="dueClass(row)">{{ dueText(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="64" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="light" :type="planTag(row.planStatus)">{{ row.planStatusName }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="followCount" label="已随访" width="60" align="center" />
          <el-table-column label="操作" width="126" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openFollow(row)">随访</el-button>
              <el-button link type="primary" size="small" @click="openPlan(row)">编辑</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty">暂无干预计划，点风险行的「建计划」为慢病风险建立随访计划</div>
          </template>
        </el-table>
      </div>

      <!-- 随访记录 -->
      <div v-show="tab === 'follow'" class="list-table">
        <el-table class="exp-main" :data="follows" v-loading="loading" height="100%" size="small" border>
          <el-table-column label="随访日期" width="92" align="center">
            <template #default="{ row }">{{ row.followDate }}</template>
          </el-table-column>
          <el-table-column label="姓名" width="78">
            <template #default="{ row }">{{ row.personName || '—' }}</template>
          </el-table-column>
          <el-table-column label="计划号" width="86">
            <template #default="{ row }"><span class="code">{{ row.planNo || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="慢病类别" width="100">
            <template #default="{ row }">{{ row.diseaseName || '—' }}</template>
          </el-table-column>
          <el-table-column prop="followType" label="方式" width="62" align="center" />
          <el-table-column prop="content" label="随访内容" min-width="220" show-overflow-tooltip />
          <el-table-column label="依从" width="74" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" :type="resultTag(row.result)">{{ row.result }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="下次随访" width="92" align="center">
            <template #default="{ row }">{{ row.nextDate || '—' }}</template>
          </el-table-column>
          <el-table-column prop="operator" label="操作人" width="72" align="center" />
          <template #empty>
            <div class="empty">暂无随访记录，到「干预计划」点「随访」登记</div>
          </template>
        </el-table>
      </div>

      <div class="pager">
        <span class="pager-tip">共 {{ total }} 条</span>
        <el-pagination background size="small" layout="total, sizes, prev, pager, next"
          :total="total" v-model:current-page="pageNum" v-model:page-size="pageSize"
          :page-sizes="[20, 30, 50, 100]" @change="load" />
      </div>
    </section>

    <!-- 计划弹窗 -->
    <el-dialog v-model="planDlg" :title="planForm.planId ? '编辑干预计划' : '新建干预计划'" width="520"
      class="cc-dialog" :close-on-click-modal="false">
      <el-form :model="planForm" label-position="top">
        <div class="grid2">
          <el-form-item label="档案"><el-input v-model="planForm.personLabel" readonly /></el-form-item>
          <el-form-item label="慢病类别">
            <el-select v-model="planForm.diseaseCode" filterable style="width:100%" @change="onDiseaseChange">
              <el-option v-for="d in diseases" :key="d.code" :label="d.name" :value="d.code" />
            </el-select>
          </el-form-item>
          <el-form-item label="随访间隔（天）">
            <el-input-number v-model="planForm.followIntervalDays" :min="1" :max="365"
              controls-position="right" style="width:100%" />
          </el-form-item>
          <el-form-item label="随访方式">
            <el-select v-model="planForm.followType" style="width:100%">
              <el-option v-for="t in FOLLOW_TYPES" :key="t" :label="t" :value="t" />
            </el-select>
          </el-form-item>
          <el-form-item label="责任健康管理师">
            <el-input v-model="planForm.managerName" placeholder="默认当前登录人" />
          </el-form-item>
          <el-form-item label="下次随访日">
            <el-date-picker v-model="planForm.nextFollowDate" type="date" value-format="YYYY-MM-DD"
              placeholder="选择日期" style="width:100%" />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="planForm.planStatus" style="width:100%">
              <el-option label="随访中" :value="1" />
              <el-option label="已暂停" :value="2" />
              <el-option label="已结束" :value="3" />
            </el-select>
          </el-form-item>
          <el-form-item label="干预建议" class="full">
            <el-input v-model="planForm.advice" type="textarea" :rows="2"
              placeholder="饮食、运动、监测、复查建议" />
          </el-form-item>
          <el-form-item label="备注" class="full">
            <el-input v-model="planForm.remark" placeholder="可留空" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <div class="dlg-foot">
          <el-button text @click="planDlg = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="savePlan">保存</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 随访弹窗 -->
    <el-dialog v-model="followDlg" title="登记随访" width="500" class="cc-dialog" :close-on-click-modal="false">
      <el-form :model="followForm" label-position="top">
        <div class="grid2">
          <el-form-item label="计划 / 档案"><el-input v-model="followForm.planLabel" readonly /></el-form-item>
          <el-form-item label="随访日期">
            <el-date-picker v-model="followForm.followDate" type="date" value-format="YYYY-MM-DD"
              placeholder="选择日期" style="width:100%" />
          </el-form-item>
          <el-form-item label="随访方式">
            <el-select v-model="followForm.followType" style="width:100%">
              <el-option v-for="t in FOLLOW_TYPES" :key="t" :label="t" :value="t" />
            </el-select>
          </el-form-item>
          <el-form-item label="依从性">
            <el-select v-model="followForm.result" style="width:100%">
              <el-option v-for="r in FOLLOW_RESULTS" :key="r" :label="r" :value="r" />
            </el-select>
          </el-form-item>
          <el-form-item label="随访内容（必填）" class="full">
            <el-input v-model="followForm.content" type="textarea" :rows="3"
              placeholder="症状、用药、指标复查、依从情况…" />
          </el-form-item>
          <el-form-item label="下次随访日" class="full">
            <el-date-picker v-model="followForm.nextDate" type="date" value-format="YYYY-MM-DD"
              placeholder="留空按计划间隔自动计算" style="width:100%" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <div class="dlg-foot">
          <el-button text @click="followDlg = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="saveFollow">保存随访</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 健康档案抽屉 -->
    <el-drawer v-model="arcOpen" size="58%" :title="'健康档案 · ' + (arc.name || '')" class="cc-drawer">
      <div v-if="arc.archiveId" class="arc-body">
        <div class="arc-head">
          <div class="arc-name">{{ arc.name }}<span class="arc-sex">{{ arc.genderName }} · {{ arc.age }} 岁</span></div>
          <div class="arc-meta">
            <span>档案号 <b>{{ arc.archiveNo }}</b></span>
            <span>手机 <b>{{ arc.phone || '—' }}</b></span>
            <span>建档 <b>{{ fmtTime(arc.createTime) || '—' }}</b></span>
          </div>
          <div class="arc-actions">
            <el-button size="small" :icon="Plus" @click="openRiskDlg">登记风险</el-button>
            <el-button size="small" type="primary" :icon="Calendar" @click="openPlan(null, { archiveId: arc.archiveId, personName: arc.name })">
              建计划
            </el-button>
          </div>
        </div>

        <div class="arc-sec">
          <div class="sec-t">慢病风险（{{ (arc.risks || []).length }}）</div>
          <el-table :data="arc.risks || []" size="small" border>
            <el-table-column label="慢病" min-width="120">
              <template #default="{ row }">{{ row.diseaseName || row.diseaseCode }}</template>
            </el-table-column>
            <el-table-column label="等级" width="72" align="center">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="levelTag(row.riskLevel)">{{ row.levelName }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="评分" width="64" align="center">
              <template #default="{ row }">{{ fmtScore(row.riskScore) }}</template>
            </el-table-column>
            <el-table-column prop="sourceName" label="来源" width="86" align="center" />
            <el-table-column label="评估时间" width="130">
              <template #default="{ row }"><span class="muted">{{ fmtTime(row.assessTime) }}</span></template>
            </el-table-column>
            <el-table-column label="操作" width="112" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openPlan(null, row, arc)">建计划</el-button>
                <el-button link type="danger" size="small" @click="removeRisk(row)">作废</el-button>
              </template>
            </el-table-column>
            <template #empty><div class="empty">该档案暂无慢病风险</div></template>
          </el-table>
        </div>

        <div class="arc-sec">
          <div class="sec-t">干预计划（{{ (arc.plans || []).length }}）</div>
          <el-table :data="arc.plans || []" size="small" border>
            <el-table-column label="计划号" width="92">
              <template #default="{ row }"><span class="code">{{ row.planNo }}</span></template>
            </el-table-column>
            <el-table-column label="慢病" min-width="110">
              <template #default="{ row }">{{ row.diseaseName || row.diseaseCode }}</template>
            </el-table-column>
            <el-table-column prop="followType" label="方式" width="60" align="center" />
            <el-table-column prop="managerName" label="责任" width="86" show-overflow-tooltip />
            <el-table-column label="下次随访" width="100" align="center">
              <template #default="{ row }">{{ row.nextFollowDate || '—' }}</template>
            </el-table-column>
            <el-table-column prop="planStatusName" label="状态" width="76" align="center" />
            <el-table-column label="操作" width="112" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openFollow(row)">随访</el-button>
                <el-button link type="primary" size="small" @click="openPlan(row)">编辑</el-button>
              </template>
            </el-table-column>
            <template #empty><div class="empty">该档案暂无干预计划</div></template>
          </el-table>
        </div>

        <div class="arc-sec">
          <div class="sec-t">随访记录（最近 {{ (arc.follows || []).length }} 条）</div>
          <el-table :data="arc.follows || []" size="small" border>
            <el-table-column prop="followDate" label="日期" width="96" align="center" />
            <el-table-column label="慢病" width="110">
              <template #default="{ row }">{{ row.diseaseName || '—' }}</template>
            </el-table-column>
            <el-table-column prop="followType" label="方式" width="60" align="center" />
            <el-table-column prop="content" label="内容" min-width="220" show-overflow-tooltip />
            <el-table-column prop="result" label="依从" width="80" align="center" />
            <el-table-column label="下次" width="96" align="center">
              <template #default="{ row }">{{ row.nextDate || '—' }}</template>
            </el-table-column>
            <template #empty><div class="empty">该档案暂无随访记录</div></template>
          </el-table>
        </div>

        <div class="arc-sec">
          <div class="sec-t">个人疾病史（{{ (arc.diseaseHistory || []).length }}）</div>
          <el-table :data="arc.diseaseHistory || []" size="small" border>
            <el-table-column prop="diseaseName" label="疾病" min-width="140" />
            <el-table-column prop="onsetDate" label="起始" width="110" align="center" />
            <el-table-column prop="state" label="状态" width="90" align="center" />
            <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
            <template #empty><div class="empty">无登记疾病史</div></template>
          </el-table>
        </div>
      </div>
    </el-drawer>

    <!-- 人工登记风险 -->
    <el-dialog v-model="riskDlg" title="登记慢病风险" width="440" class="cc-dialog" :close-on-click-modal="false">
      <el-form :model="riskForm" label-position="top">
        <div class="grid2">
          <el-form-item label="档案" class="full"><el-input v-model="riskForm.personLabel" readonly /></el-form-item>
          <el-form-item label="慢病类别">
            <el-select v-model="riskForm.diseaseCode" filterable style="width:100%">
              <el-option v-for="d in diseases" :key="d.code" :label="d.name" :value="d.code" />
            </el-select>
          </el-form-item>
          <el-form-item label="风险等级">
            <el-select v-model="riskForm.riskLevel" style="width:100%">
              <el-option label="低危" :value="1" />
              <el-option label="中危" :value="2" />
              <el-option label="高危" :value="3" />
            </el-select>
          </el-form-item>
          <el-form-item label="备注" class="full">
            <el-input v-model="riskForm.remark" placeholder="可留空" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <div class="dlg-foot">
          <el-button text @click="riskDlg = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="saveRisk">保存</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页签表格（导出什么 = 看到什么） */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '慢病管理_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Bell, Calendar, DataAnalysis, Plus, Refresh, Download } from '@element-plus/icons-vue'
import { chronicApi, FOLLOW_RESULTS, FOLLOW_TYPES } from '@/utils/chronic'

const ov = ref({})
const tab = ref('archive')
const loading = ref(false)
const saving = ref(false)
const assessing = ref(false)
const reminding = ref(false)
const kw = ref('')
const warnDays = ref(7)
const pageNum = ref(1)
const pageSize = ref(20)
const total = ref(0)
const diseases = ref([])

const archives = ref([])
const risks = ref([])
const plans = ref([])
const follows = ref([])
const planSel = ref([])

const dueFilter = ref('')
const archiveLevel = ref(null)
const riskLevel = ref(null)
const riskDisease = ref('')
const planStatus = ref(null)
const planDue = ref('')
const dateRange = ref(null)

const planDlg = ref(false)
const followDlg = ref(false)
const riskDlg = ref(false)
const arcOpen = ref(false)
const arc = ref({})
const planForm = reactive({})
const followForm = reactive({})
const riskForm = reactive({})

function levelTag(l) {
  const n = Number(l)
  return n === 3 ? 'danger' : n === 2 ? 'warning' : n === 1 ? 'success' : 'info'
}

function planTag(s) {
  const n = Number(s)
  return n === 1 ? 'success' : n === 2 ? 'warning' : 'info'
}

function resultTag(r) {
  return r === '依从' ? 'success' : r === '部分依从' ? 'warning' : r === '不依从' ? 'danger' : 'info'
}

function fmtScore(v) {
  if (v === null || v === undefined || v === '') return '—'
  const n = Number(v)
  return Number.isFinite(n) ? Math.round(n) : '—'
}

function fmtTime(t) {
  if (!t) return ''
  return String(t).replace('T', ' ').slice(0, 16)
}

function dueClass(row) {
  const n = row.daysLeft
  if (n === null || n === undefined) return ''
  const v = Number(n)
  if (v < 0) return 'overtime'
  if (v === 0) return 'today'
  return v <= 7 ? 'soon' : 'ok'
}

function dueText(row) {
  if (row.planStatus !== 1) return '—'
  const n = row.daysLeft
  if (n === null || n === undefined) return '—'
  const v = Number(n)
  if (v < 0) return '逾期 ' + Math.abs(v) + ' 天'
  if (v === 0) return '今天'
  return '剩 ' + v + ' 天'
}

async function loadOverview() {
  try {
    ov.value = (await chronicApi.overview({ warnDays: warnDays.value })) || {}
  } catch (e) {
    ov.value = {}
  }
}

async function loadDiseases() {
  try {
    diseases.value = (await chronicApi.diseaseOptions()) || []
  } catch (e) {
    diseases.value = []
  }
}

async function load() {
  loading.value = true
  try {
    if (tab.value === 'archive') {
      const d = (await chronicApi.archivePage({
        keyword: kw.value, minLevel: archiveLevel.value, due: dueFilter.value,
        pageNum: pageNum.value, pageSize: pageSize.value
      })) || {}
      archives.value = d.records || []
      total.value = d.total || 0
    } else if (tab.value === 'risk') {
      const d = (await chronicApi.riskPage({
        keyword: kw.value, level: riskLevel.value, disease: riskDisease.value,
        pageNum: pageNum.value, pageSize: pageSize.value
      })) || {}
      risks.value = d.records || []
      total.value = d.total || 0
    } else if (tab.value === 'plan') {
      const d = (await chronicApi.planPage({
        keyword: kw.value, status: planStatus.value, due: planDue.value,
        pageNum: pageNum.value, pageSize: pageSize.value
      })) || {}
      plans.value = d.records || []
      total.value = d.total || 0
    } else {
      const [from, to] = dateRange.value || []
      const d = (await chronicApi.followPage({
        keyword: kw.value, dateFrom: from, dateTo: to,
        pageNum: pageNum.value, pageSize: pageSize.value
      })) || {}
      follows.value = d.records || []
      total.value = d.total || 0
    }
  } finally {
    loading.value = false
  }
  loadOverview()
}

function onTabChange() {
  kw.value = ''
  pageNum.value = 1
  load()
}

async function reloadAll() {
  await Promise.all([load(), loadDiseases()])
}

async function doAssess() {
  let months = 24
  try {
    const r = await ElMessageBox.prompt('回溯最近多少个月的总检诊断（默认 24 个月）', '按体检诊断评估慢病风险', {
      inputValue: '24',
      confirmButtonText: '开始评估',
      cancelButtonText: '取消',
      inputPattern: /^[1-9]\d{0,2}$/,
      inputErrorMessage: '请输入 1-999 的月份数'
    })
    months = Number(r.value) || 24
  } catch (e) {
    return
  }
  assessing.value = true
  try {
    const d = (await chronicApi.assess(months)) || {}
    ElMessage.success(d.message || '评估完成')
    pageNum.value = 1
    await reloadAll()
    loadOverview()
  } finally {
    assessing.value = false
  }
}

async function scanRemind() {
  reminding.value = true
  try {
    const d = (await chronicApi.remindScan(warnDays.value)) || {}
    ElMessage.success(d.message || '提醒扫描完成')
    await load()
  } finally {
    reminding.value = false
  }
}

/* ---------- 档案抽屉 ---------- */
async function openArchive(row) {
  await openArchiveById(row.archiveId, row.name)
}

async function openArchiveById(archiveId, name) {
  if (!archiveId) return
  try {
    arc.value = (await chronicApi.archiveDetail(archiveId)) || {}
    if (!arc.value.archiveId) arc.value.archiveId = archiveId
    if (!arc.value.name && name) arc.value.name = name
    arcOpen.value = true
  } catch (e) {
    ElMessage.warning('档案加载失败，请刷新后重试')
  }
}

function removeRisk(row) {
  ElMessageBox.confirm(`作废「${row.diseaseName || row.diseaseCode}」这条风险？`, '作废慢病风险', {
    confirmButtonText: '作废', cancelButtonText: '取消'
  }).then(async () => {
    await chronicApi.riskRemove(row.riskId)
    ElMessage.success('已作废')
    await openArchiveById(arc.value.archiveId)
    load()
  }).catch(() => {})
}

/* ---------- 计划 ---------- */
function openPlan(plan, riskRow, archive) {
  const base = plan || {}
  const r = riskRow || {}
  const a = archive || arc.value || {}
  Object.assign(planForm, {
    planId: base.planId || '',
    archiveId: base.archiveId || r.archiveId || a.archiveId || '',
    personLabel: base.personName || r.personName || a.name || '',
    diseaseCode: base.diseaseCode || r.diseaseCode || '',
    diseaseName: base.diseaseName || r.diseaseName || '',
    riskId: base.riskId || r.riskId || '',
    followIntervalDays: base.followIntervalDays || 90,
    followType: base.followType || '电话',
    managerName: base.managerName || '',
    nextFollowDate: base.nextFollowDate || '',
    planStatus: base.planStatus || 1,
    advice: adviceOf(base.intervention) || adviceOfDisease(base.diseaseCode || r.diseaseCode),
    remark: base.remark || ''
  })
  planDlg.value = true
}

function adviceOf(json) {
  if (!json) return ''
  try {
    const o = typeof json === 'string' ? JSON.parse(json) : json
    return o.advice || o.note || ''
  } catch (e) {
    return String(json)
  }
}

function adviceOfDisease(code) {
  const d = diseases.value.find((x) => x.code === code)
  return d ? d.advice : ''
}

function onDiseaseChange(code) {
  const d = diseases.value.find((x) => x.code === code)
  planForm.diseaseName = d ? d.name : ''
  if (!planForm.advice) planForm.advice = d ? d.advice : ''
}

async function savePlan() {
  if (!planForm.archiveId) return ElMessage.warning('缺少档案')
  if (!planForm.diseaseCode) return ElMessage.warning('请选择慢病类别')
  saving.value = true
  try {
    await chronicApi.planSave({
      planId: planForm.planId || undefined,
      archiveId: planForm.archiveId,
      diseaseCode: planForm.diseaseCode,
      diseaseName: planForm.diseaseName,
      riskId: planForm.riskId || undefined,
      followIntervalDays: planForm.followIntervalDays,
      followType: planForm.followType,
      managerName: planForm.managerName,
      planStatus: planForm.planStatus,
      nextFollowDate: planForm.nextFollowDate || undefined,
      interventionJson: planForm.advice ? { advice: planForm.advice } : undefined,
      remark: planForm.remark
    })
    ElMessage.success(planForm.planId ? '计划已更新' : '计划已创建')
    planDlg.value = false
    if (arcOpen.value) await openArchiveById(arc.value.archiveId)
    await load()
  } finally {
    saving.value = false
  }
}

/* ---------- 随访 ---------- */
function openFollow(row) {
  const today = new Date().toISOString().slice(0, 10)
  Object.assign(followForm, {
    planId: row.planId || '',
    archiveId: row.archiveId || '',
    riskId: row.riskId || '',
    planLabel: (row.planNo ? row.planNo + ' · ' : '') + (row.personName || '') + ' / ' + (row.diseaseName || ''),
    followDate: today,
    followType: row.followType || '电话',
    result: '依从',
    content: '',
    nextDate: ''
  })
  followDlg.value = true
}

async function saveFollow() {
  if (!followForm.content.trim()) return ElMessage.warning('随访内容必填')
  saving.value = true
  try {
    await chronicApi.followSave({
      planId: followForm.planId || undefined,
      archiveId: followForm.archiveId || undefined,
      riskId: followForm.riskId || undefined,
      followDate: followForm.followDate,
      followType: followForm.followType,
      content: followForm.content,
      result: followForm.result,
      nextDate: followForm.nextDate || undefined
    })
    ElMessage.success('随访已登记')
    followDlg.value = false
    if (arcOpen.value) await openArchiveById(arc.value.archiveId)
    await load()
  } finally {
    saving.value = false
  }
}

/* ---------- 人工登记风险 ---------- */
function openRiskDlg() {
  Object.assign(riskForm, {
    archiveId: arc.value.archiveId,
    personLabel: arc.value.name || '',
    diseaseCode: '',
    riskLevel: 2,
    remark: ''
  })
  riskDlg.value = true
}

async function saveRisk() {
  if (!riskForm.diseaseCode) return ElMessage.warning('请选择慢病类别')
  saving.value = true
  try {
    await chronicApi.riskSave({
      archiveId: riskForm.archiveId,
      diseaseCode: riskForm.diseaseCode,
      riskLevel: riskForm.riskLevel,
      remark: riskForm.remark,
      riskFactors: { manual: true }
    })
    ElMessage.success('风险已登记')
    riskDlg.value = false
    await openArchiveById(arc.value.archiveId)
    await load()
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await loadDiseases()
  await load()
})
</script>

<style scoped>
.cc-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 520px; gap: 10px; }

.kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px;
  padding: 9px 12px; cursor: pointer; transition: box-shadow .15s; }
.kpi:hover { box-shadow: 0 2px 10px rgba(15, 118, 110, .12); }
.kpi.warn { border-left-color: #d97706; }
.kpi.danger { border-left-color: #dd4a3a; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 22px; font-weight: 700; color: #111827; line-height: 1.22; font-variant-numeric: tabular-nums; }
.kpi-s { font-size: 10.5px; color: #9ca3af; }

.cc-card { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #fff;
  border: 1px solid #eceef3; border-radius: 10px; padding: 12px 14px; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 160px; }
.list-toolbar .sel { width: 112px; }
.list-toolbar .dt { width: 220px; }
.bar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; margin-bottom: 0; }

.list-table { flex: 1; min-height: 0; }
.pager { display: flex; align-items: center; justify-content: flex-end; gap: 12px; padding-top: 8px; }
.pager-tip { font-size: 11.5px; color: #9ca3af; }
.code { font-family: Consolas, monospace; font-size: 12px; color: #0f766e; }
.muted { font-size: 11.5px; color: #94a3b8; }
.empty { padding: 24px 0; font-size: 12px; color: #9ca3af; }

.due-tag { font-size: 10.5px; padding: 0 5px; border-radius: 4px; background: #f3f4f6; color: #6b7280; line-height: 16px; }
.due-tag.ok { background: #ecfdf5; color: #0f766e; }
.due-tag.soon { background: #fffbeb; color: #b45309; }
.due-tag.today { background: #fef2f2; color: #b91c1c; }
.due-tag.overtime { background: #fee2e2; color: #b91c1c; font-weight: 600; }

.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; }
.grid2 :deep(.el-form-item) { margin-bottom: 14px; }
.grid2 :deep(.el-form-item.full) { grid-column: 1 / -1; }
.dlg-foot { display: flex; justify-content: flex-end; gap: 10px; }
.dlg-foot :deep(.el-button--primary) { background: #0f766e; border-color: #0f766e; }

.arc-body { display: flex; flex-direction: column; gap: 14px; padding-bottom: 18px; }
.arc-head { background: #f4f8fc; border: 1px solid #e2ecf6; border-radius: 10px; padding: 12px 14px;
  display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.arc-name { font-size: 16px; font-weight: 700; color: #0b2340; }
.arc-sex { font-size: 12px; font-weight: 400; color: #5b3f8f; margin-left: 8px; }
.arc-meta { display: flex; gap: 16px; font-size: 11.5px; color: #6b7280; flex-wrap: wrap; }
.arc-meta b { color: #1f2937; font-weight: 600; }
.arc-actions { margin-left: auto; display: flex; gap: 8px; }
.arc-sec { display: flex; flex-direction: column; gap: 6px; }
.sec-t { font-size: 12.5px; font-weight: 600; color: #0b2340; border-left: 3px solid #14bfa9; padding-left: 7px; }
</style>
