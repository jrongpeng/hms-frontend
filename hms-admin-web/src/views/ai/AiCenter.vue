<template>
  <div class="ai-page">
    <!-- 6 格 KPI -->
    <div class="kpi-row">
      <div class="kpi" @click="goTab('log')">
        <div class="kpi-t">已生成解读</div>
        <div class="kpi-v">{{ kpi.taskTotal || 0 }}</div>
        <div class="kpi-s">覆盖 {{ kpi.personTotal || 0 }} 人 · 今日 {{ kpi.taskToday || 0 }}</div>
      </div>
      <div class="kpi danger" @click="goTab('log', 3)">
        <div class="kpi-t">重点关注</div>
        <div class="kpi-v">{{ kpi.highRisk || 0 }}</div>
        <div class="kpi-s">需关注 {{ kpi.midRisk || 0 }} 份</div>
      </div>
      <div class="kpi" @click="goTab('read')">
        <div class="kpi-t">可解读人员</div>
        <div class="kpi-v">{{ kpi.readablePerson || 0 }}</div>
        <div class="kpi-s">已有总检结论的人</div>
      </div>
      <div class="kpi" @click="goTab('rule')">
        <div class="kpi-t">解读知识条目</div>
        <div class="kpi-v">{{ kpi.ruleTotal || 0 }}</div>
        <div class="kpi-s">关键词命中式解释库</div>
      </div>
      <div class="kpi">
        <div class="kpi-t">平均生成耗时</div>
        <div class="kpi-v">{{ kpi.avgCostMs || 0 }}<i>ms</i></div>
        <div class="kpi-s">{{ ov.ruleVersion || 'rule' }} · {{ ov.llmConfigured ? '大模型已配' : '纯规则引擎' }}</div>
      </div>
      <div class="kpi" @click="goTab('bot')">
        <div class="kpi-t">客服助手知识</div>
        <div class="kpi-v">{{ (assistant.guideCount || 0) + (assistant.troubleCount || 0) }}</div>
        <div class="kpi-s">指南 {{ assistant.guideCount || 0 }} · 排障 {{ assistant.troubleCount || 0 }} · 判读 {{ assistant.doctorCount || 0 }}</div>
      </div>
    </div>

    <section class="ai-card">
      <div class="list-toolbar">
        <el-radio-group v-model="tab" size="small" @change="onTab">
          <el-radio-button label="read">报告辅助解读</el-radio-button>
          <el-radio-button label="log">解读记录</el-radio-button>
          <el-radio-button label="rule">解读规则</el-radio-button>
          <el-radio-button label="ocr">报告 OCR</el-radio-button>
          <el-radio-button label="plan">排班建议</el-radio-button>
          <el-radio-button label="bot">客服助手</el-radio-button>
        </el-radio-group>

        <template v-if="tab === 'read' || tab === 'log'">
          <el-input v-model="kw" class="kw" clearable placeholder="体检号 / 姓名 / 单位"
            @keyup.enter="tab === 'read' ? loadCandidates() : (logPage = 1, loadLog())" />
        </template>

        <template v-if="tab === 'log'">
          <el-select v-model="logRisk" class="sel" clearable placeholder="风险等级" @change="logPage = 1; loadLog()">
            <el-option label="重点关注" :value="3" />
            <el-option label="需关注" :value="2" />
            <el-option label="基本正常" :value="1" />
          </el-select>
        </template>

        <template v-if="tab === 'rule'">
          <el-input v-model="ruleKw" class="kw" clearable placeholder="关键词 / 标题 / 归类" @keyup.enter="loadRules" />
          <el-select v-model="ruleStatus" class="sel" clearable placeholder="状态" @change="loadRules">
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="9" />
          </el-select>
        </template>

        <template v-if="tab === 'ocr'">
          <el-input v-model="ocrKw" class="kw" clearable placeholder="识别编号 / 姓名 / 体检号" @keyup.enter="loadOcrPage(1)" />
        </template>

        <template v-if="tab === 'plan'">
          <el-select v-model="planStatus" class="sel" @change="loadPlan(true)">
            <el-option label="草稿" :value="0" />
            <el-option label="已采纳" :value="1" />
            <el-option label="全部" :value="-1" />
          </el-select>
        </template>

        <div class="bar-right">
          <el-button v-if="tab === 'rule'" type="primary" :icon="Plus" @click="openRule()">新增条目</el-button>
          <el-button v-if="tab === 'read'" :icon="MagicStick" :loading="generating" :disabled="!current"
            @click="doGenerate">生成解读</el-button>
          <el-button v-if="tab === 'ocr'" :icon="Tickets" @click="openOcrLedger">识别台账</el-button>
          <el-button v-if="tab === 'plan'" type="primary" :icon="MagicStick" :loading="planGenerating" @click="doPlan">生成建议</el-button>
          <el-button v-if="tab === 'plan'" :disabled="!draftCnt" @click="doApply">采纳建议</el-button>
          <el-button :icon="Refresh" @click="reloadAll">刷新</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
        </div>
      </div>

      <!-- 一、报告辅助解读 -->
      <div v-show="tab === 'read'" class="split">
        <div class="side">
          <div class="side-hd">
            可解读人员
            <span class="side-sub">仅列已有总检结论者</span>
          </div>
          <div class="side-tbl">
            <el-table class="exp-main" :data="candidates" v-loading="loadingCand" height="100%" size="small" border
              highlight-current-row @current-change="pick">
              <el-table-column prop="name" label="姓名" width="72" show-overflow-tooltip />
              <el-table-column prop="peNo" label="体检号" width="116" show-overflow-tooltip>
                <template #default="{ row }"><span class="code">{{ row.peNo }}</span></template>
              </el-table-column>
              <el-table-column label="结论" width="52" align="center">
                <template #default="{ row }">{{ row.diagCnt }}</template>
              </el-table-column>
              <el-table-column label="状态" width="66" align="center">
                <template #default="{ row }">
                  <el-tag v-if="Number(row.interpreted) > 0" size="small" type="success" disable-transitions>已解读</el-tag>
                  <span v-else class="muted">未解读</span>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>

        <div class="side-r">
          <div v-if="!current" class="empty">
            <div class="empty-t">左侧选择一位已出总检结论的受检者</div>
            <div class="empty-s">解读只使用本次报告的真实材料：总检结论、科室阳性结果、危急值；<br />通俗解释来自「解读规则」里的知识条目，未命中的条目只作如实复述。</div>
          </div>
          <div v-else-if="!result" v-loading="generating" class="raw">
            <div class="raw-hd">
              <b>{{ current.name }}</b>
              <span class="muted">{{ current.sexName || '' }} {{ current.age ? current.age + ' 岁' : '' }}</span>
              <span class="code">{{ current.peNo }}</span>
              <span class="muted">{{ current.unitName || '—' }}</span>
              <span class="muted">体检日期 {{ current.examDate || '—' }}</span>
            </div>
            <div class="raw-kpis">
              <div class="rk"><b>{{ material.diags ? material.diags.length : 0 }}</b><span>总检结论</span></div>
              <div class="rk"><b>{{ material.positives ? material.positives.length : 0 }}</b><span>阳性结果</span></div>
              <div class="rk"><b>{{ material.criticals ? material.criticals.length : 0 }}</b><span>危急值</span></div>
              <div class="rk"><b>{{ material.history ? material.history.length : 0 }}</b><span>历史解读</span></div>
            </div>
            <div class="raw-list" v-if="material.diags && material.diags.length">
              <div class="raw-li" v-for="d in material.diags" :key="d.id">
                <el-tag size="small" :type="Number(d.star) >= 2 ? 'danger' : 'info'" disable-transitions>{{ Number(d.star) >= 2 ? '重点' : '结论' }}</el-tag>
                <span class="li-name">{{ d.diagName }}</span>
                <span class="li-dept">{{ d.deptName }}</span>
                <span class="li-sug">{{ d.suggestion }}</span>
              </div>
            </div>
            <div class="raw-list" v-else>
              <div class="muted">该受检者暂无总检结论记录，仅可依据阳性结果解读。</div>
            </div>
            <div class="raw-foot">
              <el-button type="primary" :icon="MagicStick" :loading="generating" @click="doGenerate">生成解读</el-button>
              <span class="muted">知识条目命中 {{ material.ruleCount || 0 }} 条 · {{ material.llmConfigured ? '大模型润色已开' : '本地规则引擎' }}</span>
            </div>
          </div>

          <div v-else class="res">
            <div class="res-hd">
              <b>{{ result.name }}</b>
              <span class="muted">{{ result.sexName || '' }} {{ result.age ? result.age + ' 岁' : '' }}</span>
              <span class="code">{{ result.peNo }}</span>
              <span class="muted">{{ result.unitName || '—' }}</span>
              <el-tag size="small" :type="RISK_TAG[result.riskLevel]" effect="dark" disable-transitions>{{ result.riskLabel }}</el-tag>
              <span class="res-no">{{ result.taskNo }}</span>
              <div class="res-act">
                <el-button size="small" :icon="Printer" @click="printResult(result)">打印</el-button>
                <el-button size="small" :icon="Refresh" @click="result = null">重看原材料</el-button>
              </div>
            </div>

            <div class="res-body">
              <div class="sum">{{ result.summary }}</div>

              <div class="sec" v-for="(s, i) in result.sections" :key="i">
                <div class="sec-hd">
                  <span class="dot" :class="'lv' + s.riskLevel"></span>
                  <b>{{ s.category }}</b>
                  <span class="muted">{{ s.count }} 条</span>
                </div>
                <div class="item" v-for="(it, j) in s.items" :key="j" :class="{ hi: Number(it.riskLevel) >= 3 }">
                  <div class="it-hd">
                    <b>{{ it.title }}</b>
                    <el-tag size="small" type="info" disable-transitions>{{ KIND_NAME[it.kind] }}</el-tag>
                    <span v-if="it.diagName && it.diagName !== it.title" class="it-sub">结论：{{ it.diagName }}</span>
                    <span v-if="it.itemName && it.itemName !== it.title" class="it-sub">项目：{{ it.itemName }}</span>
                    <span v-if="it.value" class="it-val">{{ it.value }}<i v-if="it.unit">{{ it.unit }}</i><i v-if="it.refRange">（参考 {{ it.refRange }}）</i></span>
                  </div>
                  <div class="it-p">{{ it.explain }}</div>
                  <div class="it-p" v-if="it.cause"><span class="lb">常见原因</span>{{ it.cause }}</div>
                  <div class="it-p" v-if="it.advice"><span class="lb">建议</span>{{ it.advice }}</div>
                  <div class="it-p" v-if="it.lifestyle"><span class="lb">生活方式</span>{{ it.lifestyle }}</div>
                </div>
              </div>

              <div class="adv">
                <div class="adv-c">
                  <div class="adv-t">复查计划</div>
                  <div class="adv-l" v-for="(a, i) in advList('recheck')" :key="'r' + i">{{ i + 1 }}. {{ a }}</div>
                  <div v-if="!advList('recheck').length" class="muted">暂无</div>
                </div>
                <div class="adv-c">
                  <div class="adv-t">就医指引</div>
                  <div class="adv-l" v-for="(a, i) in advList('visit')" :key="'v' + i">{{ a }}</div>
                  <div v-if="!advList('visit').length" class="muted">暂无</div>
                </div>
                <div class="adv-c">
                  <div class="adv-t">生活方式</div>
                  <div class="adv-l" v-for="(a, i) in advList('lifestyle')" :key="'l' + i">{{ a }}</div>
                  <div v-if="!advList('lifestyle').length" class="muted">暂无</div>
                </div>
              </div>

              <div class="caveat">{{ result.caveat }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 二、解读记录 -->
      <div v-show="tab === 'log'" class="list-table">
        <div class="tbl">
          <el-table class="exp-main" :data="logs" v-loading="loadingLog" height="100%" size="small" border @row-dblclick="openLog">
            <el-table-column prop="taskNo" label="解读编号" width="116">
              <template #default="{ row }"><el-button link type="primary" size="small" @click="openLog(row)"><span class="code">{{ row.taskNo }}</span></el-button></template>
            </el-table-column>
            <el-table-column prop="name" label="姓名" width="70" show-overflow-tooltip />
            <el-table-column prop="peNo" label="体检号" width="118" show-overflow-tooltip>
              <template #default="{ row }"><span class="code">{{ row.peNo }}</span></template>
            </el-table-column>
            <el-table-column prop="unitName" label="单位" min-width="120" show-overflow-tooltip />
            <el-table-column label="结论/阳性" width="78" align="center">
              <template #default="{ row }">{{ row.diagCnt }}/{{ row.positiveCnt }}</template>
            </el-table-column>
            <el-table-column label="风险" width="80" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="RISK_TAG[row.riskLevel]" disable-transitions>{{ row.riskLabel }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="方式" width="66" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="row.source === 'LLM' ? 'success' : 'info'" disable-transitions>{{ row.source === 'LLM' ? '大模型' : '规则' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="createdAt" label="生成时间" width="126" class-name="nowrap" />
            <el-table-column label="操作" width="96" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openLog(row)">查看</el-button>
                <el-button link type="danger" size="small" @click="delLog(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="pager" v-if="logTotal > 0">
          <el-pagination background layout="total, sizes, prev, pager, next" :total="logTotal"
            :current-page="logPage" :page-size="logSize" :page-sizes="[10, 20, 50]"
            @current-change="p => { logPage = p; loadLog() }" @size-change="s => { logSize = s; logPage = 1; loadLog() }" />
        </div>
      </div>

      <!-- 三、解读规则 -->
      <div v-show="tab === 'rule'" class="list-table">
        <div class="tbl">
          <el-table class="exp-main" :data="rules" v-loading="loadingRule" height="100%" size="small" border>
            <el-table-column prop="keyword" label="关键词" width="128" show-overflow-tooltip />
            <el-table-column prop="category" label="归类" width="82" align="center" />
            <el-table-column prop="title" label="通俗标题" min-width="130" show-overflow-tooltip />
            <el-table-column prop="explainText" label="解释" min-width="200" show-overflow-tooltip />
            <el-table-column label="风险" width="76" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="RISK_TAG[row.riskLevel]" disable-transitions>{{ RISK_NAME[row.riskLevel] }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="70" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="Number(row.statusFlag) === 1 ? 'success' : 'info'" disable-transitions>{{ Number(row.statusFlag) === 1 ? '启用' : '停用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="sortNo" label="排序" width="60" align="center" />
            <el-table-column label="操作" width="120" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openRule(row)">编辑</el-button>
                <el-button link :type="Number(row.statusFlag) === 1 ? 'warning' : 'success'" size="small"
                  @click="toggleRule(row)">{{ Number(row.statusFlag) === 1 ? '停用' : '启用' }}</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- 四、客服助手 -->
      <div v-show="tab === 'bot'" class="bot">
        <div class="bot-c">
          <div class="bot-t">智能客服（既有能力）</div>
          <div class="bot-v">{{ assistant.guideCount || 0 }} 条操作指南 · {{ assistant.troubleCount || 0 }} 条报告排障 · {{ assistant.doctorCount || 0 }} 条主检判读规则</div>
          <div class="bot-s">入口：右下角悬浮球（可在「系统参数中心」用 <span class="code">ui.ai.float.show</span> 控制显示/隐藏，拖动可换位置）。Rasa 为可选依赖，未配置时全部走本地规则，不影响任何功能。</div>
          <div class="bot-a">
            <el-button size="small" type="primary" @click="openBot">打开客服面板</el-button>
            <el-button size="small" @click="showMock('chat')">试试「血压 152/96」</el-button>
            <el-button size="small" @click="showMock('pkg')">试试套餐推荐</el-button>
          </div>
        </div>
        <div class="bot-c">
          <div class="bot-t">报告辅助解读</div>
          <div class="bot-v">生成 {{ kpi.taskTotal || 0 }} 份 · 平均 {{ kpi.avgCostMs || 0 }} ms</div>
          <div class="bot-s">输入 = 总检结论 + 科室阳性结果 + 危急值；输出 = 分组通俗解释 + 复查计划 + 就医指引 + 生活方式。
            生成方式记 RULE（本地规则）或 LLM（配了 <span class="code">hms.ai.llm.url</span> 时大模型润色总述，失败自动回落规则）。</div>
          <div class="bot-a"><el-button size="small" @click="goTab('read')">去生成一份</el-button></div>
        </div>
        <div class="bot-c">
          <div class="bot-t">知识可维护，不写死在代码里</div>
          <div class="bot-v">{{ kpi.ruleTotal || 0 }} 条解读条目</div>
          <div class="bot-s">命中顺序按「排序」升序，关键词做包含匹配（可切正则）。未命中任何条目的结论只作如实复述 + 通用建议，不会虚构病因。
            修改条目后 60 秒内自动生效（服务端带缓存）。</div>
          <div class="bot-a"><el-button size="small" @click="goTab('rule')">维护条目</el-button></div>
        </div>
        <div class="bot-c wide">
          <div class="bot-t">接口清单（/admin/v2/ai）</div>
          <div class="api-li" v-for="a in apis" :key="a.p"><span class="m">{{ a.m }}</span><span class="code">{{ a.p }}</span><span class="d">{{ a.d }}</span></div>
        </div>
      </div>
      <!-- 五、报告 OCR 结构化 -->
      <div v-show="tab === 'ocr'" class="ocr-pane">
        <div class="ocr-left">
          <div class="ocr-hd">粘贴报告文字<span class="muted">扫描件文字层、外院 PDF 复制出来都行，每行一条指标</span></div>
          <el-input v-model="ocrText" type="textarea" :rows="8" resize="none" class="ocr-ta"
            placeholder="血红蛋白 HGB   152   g/L   130-175" />
          <el-form :model="ocrForm" label-position="top" label-width="0" class="ocr-form">
            <el-form-item label="体检号">
              <el-input v-model="ocrPeNo" clearable placeholder="可空，从文字里自动识别" />
            </el-form-item>
            <el-form-item label="来源文件">
              <el-input v-model="ocrSource" clearable placeholder="如 外院检验报告" />
            </el-form-item>
          </el-form>
          <div class="ocr-acts">
            <el-button type="primary" :icon="MagicStick" :loading="ocrParsing" @click="doParse">解析</el-button>
            <el-button @click="fillSample">填入样例</el-button>
            <el-button v-if="ocrTaskId" type="success" plain :loading="ocrSaving" @click="confirmOcr">确认入库</el-button>
          </div>
          <div class="ocr-tip" v-if="ocrHead">
            已解析 <b>{{ ocrItems.length }}</b> 项，异常 <b>{{ ocrHead.abnormalCnt || 0 }}</b> 项；下拉里的值可以就地改，改完再确认。
            <span class="code">{{ ocrHead.taskNo }}</span>
          </div>
        </div>
        <div class="ocr-right">
          <div class="tbl">
            <el-table class="exp-main" :data="ocrItems" size="small" border height="100%" empty-text="左侧粘贴报告文字后点「解析」，或点「填入样例」看效果">
              <el-table-column prop="seqNo" label="#" width="38" align="center" />
              <el-table-column label="项目" width="156">
                <template #default="{ row }"><el-input v-model="row.itemName" size="small" /></template>
              </el-table-column>
              <el-table-column label="结果" width="96">
                <template #default="{ row }"><el-input v-model="row.resultVal" size="small" class="hms-no-clr" /></template>
              </el-table-column>
              <el-table-column label="单位" width="84">
                <template #default="{ row }"><el-input v-model="row.unit" size="small" class="hms-no-clr" /></template>
              </el-table-column>
              <el-table-column label="参考范围" width="96">
                <template #default="{ row }"><el-input v-model="row.refRange" size="small" class="hms-no-clr" /></template>
              </el-table-column>
              <el-table-column label="标记" width="88" align="center">
                <template #default="{ row }">
                  <el-select v-model="row.flag" size="small" clearable placeholder="—">
                    <el-option label="H 高" value="H" />
                    <el-option label="L 低" value="L" />
                    <el-option label="阳性" value="阳性" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column prop="srcLine" label="原文" min-width="110" show-overflow-tooltip />
            </el-table>
          </div>
        </div>
      </div>

      <!-- 六、智能排班建议 -->
      <div v-show="tab === 'plan'" class="list-table">
        <div class="plan-bar">
          <el-date-picker v-model="planFrom" class="dt" type="date" value-format="YYYY-MM-DD" placeholder="开始日期" />
          <span class="sep">至</span>
          <el-date-picker v-model="planTo" class="dt" type="date" value-format="YYYY-MM-DD" placeholder="结束日期" />
          <span class="muted">共 {{ planRows.length }} 段 · 草稿 {{ draftCnt }} 段 · 已采纳 {{ planRows.length - draftCnt - deadCnt }} 段</span>
        </div>
        <div class="plan-kpi">
          <div class="pk"><b>{{ planHist.totalDays || 0 }}</b><span>历史有量天数</span></div>
          <div class="pk"><b>{{ planHist.avgPerDay || 0 }}</b><span>历史日均人次</span></div>
          <div class="pk"><b>{{ planHist.curveSource === 'SELF' ? '历史时段' : '标准曲线' }}</b><span>时段分配依据</span></div>
          <div class="pk"><b>{{ draftCnt }}</b><span>待采纳草稿段</span></div>
          <div class="pk wide"><span>{{ planHist.curveNote }}</span></div>
        </div>
        <div class="tbl">
          <el-table :data="planRows" v-loading="planLoading" size="small" border height="100%"
            empty-text="选好日期区间点「生成建议」，只生成草稿，点「采纳建议」才写入号源表">
            <el-table-column prop="planDate" label="日期" width="96" class-name="nowrap" />
            <el-table-column prop="weekdayName" label="星期" width="58" align="center" />
            <el-table-column prop="timeSlot" label="时段" width="104" class-name="nowrap" />
            <el-table-column label="历史日均" width="80" align="center">
              <template #default="{ row }">{{ row.histAvg }}</template>
            </el-table-column>
            <el-table-column label="建议号源" width="116" align="center">
              <template #default="{ row }">
                <el-input-number v-model="row.suggestCapacity" :min="1" :max="200" :controls="false" size="small" style="width:84px" />
              </template>
            </el-table-column>
            <el-table-column label="状态" width="70" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="Number(row.statusFlag) === 1 ? 'success' : Number(row.statusFlag) === 9 ? 'info' : 'warning'" disable-transitions>
                  {{ Number(row.statusFlag) === 1 ? '已采纳' : Number(row.statusFlag) === 9 ? '已废弃' : '草稿' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="basis" label="建议依据" min-width="230" show-overflow-tooltip />
            <el-table-column label="操作" width="66" align="center">
              <template #default="{ row }">
                <el-button link type="danger" size="small" :disabled="Number(row.statusFlag) !== 0" @click="discardPlan(row)">废弃</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

    </section>

    <!-- 识别台账抽屉 -->
    <el-drawer v-model="ocrOpen" title="报告识别台账" :size="880" append-to-body>
      <div class="list-table dr">
        <div class="list-toolbar">
          <el-input v-model="ocrKw" class="kw" clearable placeholder="识别编号 / 姓名 / 体检号" @keyup.enter="loadOcrPage(1)" />
          <el-select v-model="ocrStatus" class="sel" clearable placeholder="状态" @change="loadOcrPage(1)">
            <el-option label="已解析" :value="1" />
            <el-option label="已确认" :value="2" />
          </el-select>
          <div class="bar-right"><el-button :icon="Refresh" @click="loadOcrPage()">刷新</el-button></div>
        </div>
        <div class="tbl">
          <el-table :data="ocrLedger" v-loading="ocrLoading" size="small" border height="100%" @row-dblclick="openOcrTask">
            <el-table-column prop="taskNo" label="识别编号" width="120" class-name="nowrap" />
            <el-table-column prop="name" label="姓名" width="78" />
            <el-table-column prop="peNo" label="体检号" width="112" class-name="nowrap" />
            <el-table-column prop="sourceFile" label="来源" min-width="130" show-overflow-tooltip />
            <el-table-column label="指标/异常" width="82" align="center">
              <template #default="{ row }">{{ row.itemCnt }}/{{ row.abnormalCnt }}</template>
            </el-table-column>
            <el-table-column label="状态" width="74" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="Number(row.statusFlag) === 2 ? 'success' : 'info'" disable-transitions>{{ Number(row.statusFlag) === 2 ? '已确认' : '已解析' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="createdAt" label="识别时间" width="124" class-name="nowrap" />
            <el-table-column label="操作" width="86" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openOcrTask(row)">查看</el-button>
                <el-button link type="danger" size="small" @click="delOcr(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="pager" v-if="ocrTotal > 0">
          <el-pagination background layout="total, prev, pager, next" :total="ocrTotal" :current-page="ocrPageNo"
            :page-size="ocrPageSize" @current-change="p => loadOcrPage(p)" />
        </div>
      </div>
    </el-drawer>

    <!-- 解读详情抽屉 -->
    <el-drawer v-model="logOpen" title="解读详情" :size="760" append-to-body>
      <div v-if="logCur" class="dr">
        <div class="res-hd">
          <b>{{ logCur.name }}</b>
          <span class="muted">{{ logCur.sexName || '' }} {{ logCur.age ? logCur.age + ' 岁' : '' }}</span>
          <span class="code">{{ logCur.peNo }}</span>
          <span class="muted">{{ logCur.unitName || '—' }}</span>
          <el-tag size="small" :type="RISK_TAG[logCur.riskLevel]" effect="dark" disable-transitions>{{ logCur.riskLabel }}</el-tag>
          <span class="res-no">{{ logCur.taskNo }}</span>
        </div>
        <div class="sum">{{ logCur.summary }}</div>
        <div class="sec" v-for="(s, i) in logCur.sections" :key="i">
          <div class="sec-hd">
            <span class="dot" :class="'lv' + s.riskLevel"></span>
            <b>{{ s.category }}</b><span class="muted">{{ s.count }} 条</span>
          </div>
          <div class="item" v-for="(it, j) in s.items" :key="j" :class="{ hi: Number(it.riskLevel) >= 3 }">
            <div class="it-hd">
              <b>{{ it.title }}</b>
              <el-tag size="small" type="info" disable-transitions>{{ KIND_NAME[it.kind] }}</el-tag>
              <span v-if="it.value" class="it-val">{{ it.value }}<i v-if="it.unit">{{ it.unit }}</i></span>
            </div>
            <div class="it-p">{{ it.explain }}</div>
            <div class="it-p" v-if="it.advice"><span class="lb">建议</span>{{ it.advice }}</div>
          </div>
        </div>
        <div class="adv">
          <div class="adv-c">
            <div class="adv-t">复查计划</div>
            <div class="adv-l" v-for="(a, i) in advOf(logCur, 'recheck')" :key="'r' + i">{{ i + 1 }}. {{ a }}</div>
          </div>
          <div class="adv-c">
            <div class="adv-t">就医指引</div>
            <div class="adv-l" v-for="(a, i) in advOf(logCur, 'visit')" :key="'v' + i">{{ a }}</div>
          </div>
          <div class="adv-c">
            <div class="adv-t">生活方式</div>
            <div class="adv-l" v-for="(a, i) in advOf(logCur, 'lifestyle')" :key="'l' + i">{{ a }}</div>
          </div>
        </div>
        <div class="caveat">{{ logCur.caveat }}</div>
      </div>
      <template #footer>
        <el-button @click="logOpen = false">关闭</el-button>
        <el-button type="primary" @click="printResult(logCur)">打印</el-button>
      </template>
    </el-drawer>

    <!-- 规则编辑 -->
    <el-dialog v-model="ruleOpen" :title="form.ruleId ? '编辑解读条目' : '新增解读条目'" width="640" class="rule-dlg" append-to-body destroy-on-close>
      <el-form :model="form" label-position="top" label-width="0">
        <div class="fg">
          <el-form-item label="关键词" class="w160">
            <el-input v-model="form.keyword" maxlength="60" placeholder="如 甲状腺结节" />
          </el-form-item>
          <el-form-item label="归类" class="w120">
            <el-input v-model="form.category" maxlength="20" placeholder="如 内分泌" />
          </el-form-item>
          <el-form-item label="风险权重" class="w120">
            <el-select v-model="form.riskLevel">
              <el-option label="低（1）" :value="1" />
              <el-option label="中（2）" :value="2" />
              <el-option label="高（3）" :value="3" />
            </el-select>
          </el-form-item>
          <el-form-item label="排序" class="w90">
            <el-input-number v-model="form.sortNo" :min="1" :max="2000" controls-position="right" />
          </el-form-item>
        </div>
        <el-form-item label="通俗标题">
          <el-input v-model="form.title" maxlength="60" placeholder="给受检者看的短标题" />
        </el-form-item>
        <el-form-item label="通俗解释">
          <el-input v-model="form.explain" type="textarea" :rows="2" placeholder="这条结论是什么意思，用非医学语言说清" />
        </el-form-item>
        <el-form-item label="常见原因">
          <el-input v-model="form.cause" type="textarea" :rows="2" placeholder="可能相关的原因（没有可留空，不留空也别猜具体病因）" />
        </el-form-item>
        <el-form-item label="复查与就医建议">
          <el-input v-model="form.advice" type="textarea" :rows="3" placeholder="什么时间复查、到什么科室、什么情况下要尽快就诊" />
        </el-form-item>
        <el-form-item label="生活方式建议">
          <el-input v-model="form.lifestyle" type="textarea" :rows="2" placeholder="饮食、运动、作息等可执行建议" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleOpen = false">取消</el-button>
        <el-button type="primary" :loading="savingRule" @click="saveRule">保存</el-button>
      </template>
    </el-dialog>

    <!-- 客服试跑 -->
    <el-dialog v-model="mockOpen" title="客服助手试跑" width="520" append-to-body>
      <div class="mock">
        <div class="mock-q">问：{{ mockQ }}</div>
        <div class="mock-a" v-if="mockA">{{ mockA }}</div>
        <div class="muted" v-else>调用中…</div>
      </div>
      <template #footer><el-button type="primary" @click="mockOpen = false">知道了</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportElTableCsv } from '@/utils/exportTable'
/* 顶部「导出」：按 DOM 导出当前页签表格 */
function exportMain () {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: 'AI能力中心_当前页' })
  if (r.ok) ElMessage.success(`已导出当前页 ${r.rows} 行`)
  else ElMessage.warning(r.msg || '导出失败')
}
import { Refresh, Plus, MagicStick, Printer, Tickets, Download } from '@element-plus/icons-vue'
import { aiApi, RISK_NAME, RISK_TAG, KIND_NAME } from '@/utils/ai'
import request from '@/utils/request'

const tab = ref('read')
const ov = ref({})
const kpi = ref({})
const assistant = ref({})

/* ---------- 选人与解读 ---------- */
const kw = ref('')
const candidates = ref([])
const loadingCand = ref(false)
const current = ref(null)
const material = ref({})
const result = ref(null)
const generating = ref(false)

async function loadCandidates () {
  loadingCand.value = true
  try {
    const r = await aiApi.candidates(kw.value, 80)
    candidates.value = r || []
  } catch (e) {
    candidates.value = []
  } finally {
    loadingCand.value = false
  }
}

async function pick (row) {
  if (!row) return
  current.value = row
  result.value = null
  material.value = {}
  try {
    material.value = await aiApi.person(row.peNo)
  } catch (e) {
    material.value = {}
  }
}

async function doGenerate () {
  if (!current.value) return
  generating.value = true
  try {
    result.value = await aiApi.generate(current.value.peNo)
    ElMessage.success('解读已生成：' + result.value.taskNo)
    loadOverview()
    loadCandidates()
  } catch (e) {
    /* 后端已给可读原因（如「该体检号还没有总检结论」），request 拦截器会弹出 */
  } finally {
    generating.value = false
  }
}

const advList = (key) => {
  const a = result.value && result.value.advice
  return a && Array.isArray(a[key]) ? a[key] : []
}
const advOf = (t, key) => {
  const a = t && t.advice
  return a && Array.isArray(a[key]) ? a[key] : []
}

/* ---------- 解读记录 ---------- */
const logs = ref([])
const logTotal = ref(0)
const logPage = ref(1)
const logSize = ref(20)
const logRisk = ref(null)
const loadingLog = ref(false)
const logOpen = ref(false)
const logCur = ref(null)

async function loadLog () {
  loadingLog.value = true
  try {
    const r = await aiApi.page({ keyword: kw.value, riskLevel: logRisk.value, page: logPage.value, size: logSize.value })
    logs.value = r.rows || []
    logTotal.value = r.total || 0
  } catch (e) {
    logs.value = []
    logTotal.value = 0
  } finally {
    loadingLog.value = false
  }
}

async function openLog (row) {
  try {
    logCur.value = await aiApi.task(row.taskId)
    logOpen.value = true
  } catch (e) { /* 提示已由拦截器给出 */ }
}

async function delLog (row) {
  try {
    await ElMessageBox.confirm(`确认删除解读记录 ${row.taskNo}？删除后不可恢复。`, '删除解读记录', { type: 'warning' })
    await aiApi.removeTask(row.taskId)
    ElMessage.success('已删除')
    loadLog()
    loadOverview()
  } catch (e) { /* 取消 */ }
}

/* ---------- 规则 ---------- */
const rules = ref([])
const loadingRule = ref(false)
const ruleKw = ref('')
const ruleStatus = ref(null)
const ruleOpen = ref(false)
const savingRule = ref(false)
const form = reactive({ ruleId: '', keyword: '', category: '', title: '', explain: '', cause: '', advice: '', lifestyle: '', riskLevel: 2, sortNo: 500 })

async function loadRules () {
  loadingRule.value = true
  try {
    const r = await aiApi.rules(ruleKw.value, ruleStatus.value)
    rules.value = r || []
  } catch (e) {
    rules.value = []
  } finally {
    loadingRule.value = false
  }
}

function openRule (row) {
  if (row) {
    Object.assign(form, {
      ruleId: row.ruleId, keyword: row.keyword, category: row.category, title: row.title,
      explain: row.explainText, cause: row.cause, advice: row.advice, lifestyle: row.lifestyle,
      riskLevel: Number(row.riskLevel) || 2, sortNo: Number(row.sortNo) || 500
    })
  } else {
    Object.assign(form, { ruleId: '', keyword: '', category: '', title: '', explain: '', cause: '', advice: '', lifestyle: '', riskLevel: 2, sortNo: 500 })
  }
  ruleOpen.value = true
}

async function saveRule () {
  if (!form.keyword.trim()) { ElMessage.warning('关键词不能为空'); return }
  savingRule.value = true
  try {
    await aiApi.saveRule({ ...form, ruleId: form.ruleId || null })
    ElMessage.success('已保存，60 秒内生效')
    ruleOpen.value = false
    loadRules()
    loadOverview()
  } catch (e) { /* 提示已由拦截器给出 */ } finally {
    savingRule.value = false
  }
}

async function toggleRule (row) {
  const next = Number(row.statusFlag) === 1 ? 9 : 1
  try {
    await aiApi.ruleStatus(row.ruleId, next)
    ElMessage.success(next === 1 ? '已启用' : '已停用')
    loadRules()
    loadOverview()
  } catch (e) { /* 提示已由拦截器给出 */ }
}

/* ---------- 打印 ---------- */
function printResult (t) {
  if (!t) return
  const secHtml = (t.sections || []).map(s => `
    <h3>${esc(s.category)}<span class="c">${s.count} 条</span></h3>
    ${(s.items || []).map(it => `
      <div class="it">
        <div class="it-h">${esc(it.title)}${it.value ? '　<span class="v">' + esc(it.value) + (it.unit || '') + '</span>' : ''}</div>
        <div>${esc(it.explain)}</div>
        ${it.cause ? '<div class="g">常见原因：' + esc(it.cause) + '</div>' : ''}
        ${it.advice ? '<div class="g">建议：' + esc(it.advice) + '</div>' : ''}
        ${it.lifestyle ? '<div class="g">生活方式：' + esc(it.lifestyle) + '</div>' : ''}
      </div>`).join('')}
  `).join('')
  const adv = t.advice || {}
  const advHtml = ['recheck', 'visit', 'lifestyle'].map((k, i) => {
    const arr = Array.isArray(adv[k]) ? adv[k] : []
    const name = ['复查计划', '就医指引', '生活方式'][i]
    return `<div class="adv"><b>${name}</b>${arr.length ? '<ol>' + arr.map(a => '<li>' + esc(a) + '</li>').join('') + '</ol>' : '<div class="g">暂无</div>'}</div>`
  }).join('')
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>报告辅助解读 ${esc(t.taskNo)}</title>
  <style>
  body{font-family:"Microsoft YaHei",sans-serif;color:#1f2937;margin:28px 34px;font-size:13px;line-height:1.7}
  h1{font-size:18px;margin:0 0 6px} h2{font-size:13px;font-weight:500;color:#6b7280;margin:0 0 14px}
  .sum{background:#f4f8fc;border-left:3px solid #0f766e;padding:10px 12px;border-radius:6px;margin:12px 0 16px}
  h3{font-size:14px;margin:18px 0 8px;border-bottom:1px solid #e5e7eb;padding-bottom:4px}
  h3 .c{font-weight:400;font-size:11px;color:#9ca3af;margin-left:8px}
  .it{border:1px solid #eceef3;border-radius:8px;padding:8px 10px;margin:6px 0}
  .it-h{font-weight:600;margin-bottom:2px} .v{color:#0f766e;font-weight:500}
  .g{color:#6b7280;font-size:12px}
  .adv{display:flex;gap:18px;margin:14px 0} .adv>div{flex:1} .adv ol{margin:4px 0 0 18px;padding:0}
  .caveat{color:#9ca3af;font-size:11px;border-top:1px dashed #e5e7eb;padding-top:8px;margin-top:12px}
  @media print{ body{margin:10mm} }
  </style></head><body>
  <h1>报告辅助解读</h1>
  <h2>${esc(t.name)}　${esc(t.sexName || '')}　${t.age ? t.age + ' 岁' : ''}　体检号 ${esc(t.peNo)}　${esc(t.unitName || '')}　${esc(t.taskNo)}</h2>
  <div class="sum">${esc(t.summary)}</div>
  ${secHtml}
  <div class="adv">${advHtml}</div>
  <div class="caveat">${esc(t.caveat)}</div>
  </body></html>`
  const w = window.open('', '_blank', 'width=900,height=760')
  if (!w) { ElMessage.warning('浏览器拦截了新窗口，请允许弹窗后重试'); return }
  w.document.write(html)
  w.document.close()
  setTimeout(() => { try { w.focus(); w.print() } catch (e) { /* 用户可手动打印 */ } }, 320)
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

/* ---------- 报告 OCR ---------- */
const ocrText = ref('')
const ocrPeNo = ref('')
const ocrSource = ref('')
const ocrForm = reactive({})
const ocrKw = ref('')
const ocrStatus = ref(null)
const ocrParsing = ref(false)
const ocrSaving = ref(false)
const ocrItems = ref([])
const ocrHead = ref(null)
const ocrTaskId = ref('')
const ocrOpen = ref(false)
const ocrLedger = ref([])
const ocrLoading = ref(false)
const ocrTotal = ref(0)
const ocrPageNo = ref(1)
const ocrPageSize = ref(10)

async function fillSample () {
  try {
    const r = await aiApi.ocrSample()
    ocrText.value = (r && r.text) || ''
    ocrSource.value = (r && r.sourceFile) || ''
    if (!ocrPeNo.value) ocrPeNo.value = 'TJ202612290010'
    ElMessage.success('已填入样例报告，点「解析」即可')
  } catch (e) { /* 拦截器已提示 */ }
}

async function doParse () {
  if (!ocrText.value.trim()) { ElMessage.warning('请先粘贴报告文字'); return }
  ocrParsing.value = true
  try {
    const r = await aiApi.ocrParse({
      text: ocrText.value, peNo: ocrPeNo.value.trim(), sourceFile: ocrSource.value.trim()
    })
    ocrHead.value = r
    ocrTaskId.value = r.taskId
    ocrItems.value = (r.items || []).map((it, i) => ({ ...it, seqNo: i + 1 }))
    ElMessage.success(`解析完成：${r.itemCnt} 项（异常 ${r.abnormalCnt}）`)
    loadOverview()
  } catch (e) { /* 拦截器已提示 */ } finally {
    ocrParsing.value = false
  }
}

async function confirmOcr () {
  if (!ocrTaskId.value) return
  ocrSaving.value = true
  try {
    const r = await aiApi.ocrConfirm(ocrTaskId.value, ocrItems.value)
    ocrHead.value = r
    ElMessage.success('已确认入库')
    if (ocrOpen.value) loadOcrPage()
  } catch (e) { /* 拦截器已提示 */ } finally {
    ocrSaving.value = false
  }
}

async function loadOcrPage (p) {
  if (p) ocrPageNo.value = p
  ocrLoading.value = true
  try {
    const r = await aiApi.ocrPage({ keyword: ocrKw.value, statusFlag: ocrStatus.value, page: ocrPageNo.value, size: ocrPageSize.value })
    ocrLedger.value = (r && r.rows) || []
    ocrTotal.value = (r && r.total) || 0
  } catch (e) {
    ocrLedger.value = []
    ocrTotal.value = 0
  } finally {
    ocrLoading.value = false
  }
}

function openOcrLedger () {
  ocrOpen.value = true
  loadOcrPage(1)
}

async function openOcrTask (row) {
  try {
    const r = await aiApi.ocrTask(row.taskId)
    ocrOpen.value = false
    tab.value = 'ocr'
    ocrHead.value = r
    ocrTaskId.value = r.taskId
    ocrPeNo.value = r.peNo || ''
    ocrSource.value = r.sourceFile || ''
    ocrItems.value = (r.items || []).map((it, i) => ({ ...it, seqNo: i + 1 }))
  } catch (e) { /* 拦截器已提示 */ }
}

async function delOcr (row) {
  try {
    await ElMessageBox.confirm(`确认删除识别记录 ${row.taskNo}？`, '删除识别记录', { type: 'warning' })
    await aiApi.ocrRemove(row.taskId)
    ElMessage.success('已删除')
    loadOcrPage()
  } catch (e) { /* 取消 */ }
}

/* ---------- 智能排班建议 ---------- */
const planFrom = ref('')
const planTo = ref('')
const planStatus = ref(0)
const planRows = ref([])
const planHist = ref({ byDow: [], curve: [], avgPerDay: 0, totalDays: 0, curveNote: '', curveSource: '' })
const planLoading = ref(false)
const planGenerating = ref(false)
const draftCnt = computed(() => planRows.value.filter(x => Number(x.statusFlag) === 0).length)
const deadCnt = computed(() => planRows.value.filter(x => Number(x.statusFlag) === 9).length)

function todayShift (n) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

async function loadPlanHist () {
  try {
    const r = await aiApi.planHistory()
    planHist.value = r || planHist.value
  } catch (e) { /* 拦截器已提示 */ }
}

async function loadPlan (keepRange) {
  planLoading.value = true
  try {
    const r = await aiApi.planList({
      dateFrom: keepRange ? planFrom.value : undefined,
      dateTo: keepRange ? planTo.value : undefined,
      statusFlag: Number(planStatus.value) >= 0 ? Number(planStatus.value) : undefined
    })
    planRows.value = (r || []).map(x => ({ ...x, suggestCapacity: Number(x.suggestCapacity) || 0 }))
  } catch (e) {
    planRows.value = []
  } finally {
    planLoading.value = false
  }
}

async function doPlan () {
  if (!planFrom.value || !planTo.value) { ElMessage.warning('请先选开始与结束日期'); return }
  planGenerating.value = true
  try {
    const r = await aiApi.planGenerate({ dateFrom: planFrom.value, dateTo: planTo.value, factor: 1.1 })
    planHist.value = { ...planHist.value, curveSource: r.curveSource, curveNote: r.curveNote }
    ElMessage.success(`已生成 ${r.planCnt} 段建议，合计 ${r.personTotal} 人`)
    await loadPlan(true)
  } catch (e) { /* 拦截器已提示 */ } finally {
    planGenerating.value = false
  }
}

async function doApply () {
  const drafts = planRows.value.filter(x => Number(x.statusFlag) === 0)
  if (!drafts.length) { ElMessage.warning('当前区间没有草稿建议'); return }
  try {
    await ElMessageBox.confirm(
      `确认把 ${drafts.length} 段草稿建议写入号源表？同日期同时段已有的号源会改成建议容量。`,
      '采纳排班建议', { type: 'warning' }
    )
    const r = await aiApi.planApply({ dateFrom: planFrom.value, dateTo: planTo.value })
    ElMessage.success(`已采纳：新增 ${r.inserted} 段、更新 ${r.updated} 段`)
    await loadPlan(true)
  } catch (e) { /* 取消 */ }
}

async function discardPlan (row) {
  try {
    await aiApi.planDiscard(row.planId)
    ElMessage.success('已废弃')
    row.statusFlag = 9
    if (Number(planStatus.value) === 0) { await loadPlan(true) }
  } catch (e) { /* 拦截器已提示 */ }
}

/* ---------- 客服助手 ---------- */
const mockOpen = ref(false)
const mockQ = ref('')
const mockA = ref('')

function openBot () { window.dispatchEvent(new CustomEvent('hms-assistant-open')) }

async function showMock (kind) {
  mockOpen.value = true
  mockA.value = ''
  if (kind === 'chat') {
    mockQ.value = '血压 152/96 严不严重？'
    try {
      const r = await request.post('/admin/assistant/chat', { text: '血压 152/96 严不严重？' }, { silent: true })
      mockA.value = (r && r.reply) || '（无回复）'
    } catch (e) { mockA.value = '调用失败：' + (e && e.message ? e.message : '未知错误') }
  } else {
    mockQ.value = '女，45 岁，预算 1500，想重点看甲状腺和血脂'
    try {
      const r = await request.post('/admin/assistant/package/recommend',
        { sex: '2', age: 45, budget: 1500, purpose: 'normal', risks: ['thyroid', 'fatty'] }, { silent: true })
      mockA.value = (r && r.text) || '（无回复）'
    } catch (e) { mockA.value = '调用失败：' + (e && e.message ? e.message : '未知错误') }
  }
}

/* ---------- 其它 ---------- */
const apis = [
  { m: 'GET', p: '/overview', d: '能力看板（解读量、风险分布、规则数、客服知识数）' },
  { m: 'GET', p: '/interpret/candidates', d: '可解读人员（只列已有总检结论者）' },
  { m: 'GET', p: '/interpret/person', d: '解读原材料：结论 / 阳性 / 危急值 / 历史解读' },
  { m: 'POST', p: '/interpret/{peNo}', d: '生成一份解读（RULE，或配了 LLM 走大模型润色）' },
  { m: 'GET', p: '/interpret/page', d: '解读台账（按风险、关键字、日期筛）' },
  { m: 'GET', p: '/interpret/task/{id}', d: '解读详情（分组条目 + 三块建议）' },
  { m: 'DELETE', p: '/interpret/task/{id}', d: '删除解读记录' },
  { m: 'GET', p: '/rule/list', d: '解读知识条目清单' },
  { m: 'POST', p: '/rule/save', d: '新增或修改条目（改后 60 秒生效）' },
  { m: 'POST', p: '/rule/{id}/status', d: '启用 / 停用条目' }
]

function goTab (t, risk) {
  tab.value = t
  if (t === 'log') {
    logRisk.value = risk || null
    logPage.value = 1
    loadLog()
  } else if (t === 'rule') {
    loadRules()
  }
}

function onTab () {
  if (tab.value === 'read') loadCandidates()
  else if (tab.value === 'log') { logPage.value = 1; loadLog() }
  else if (tab.value === 'rule') loadRules()
  else if (tab.value === 'ocr') loadOcrPage(1)
  else if (tab.value === 'plan') { loadPlanHist(); loadPlan(true) }
}

async function loadOverview () {
  try {
    const r = await aiApi.overview()
    ov.value = r || {}
    kpi.value = (r && r.kpi) || {}
    assistant.value = (r && r.assistant) || {}
  } catch (e) { /* 拦截器已提示 */ }
}

function reloadAll () {
  loadOverview()
  if (tab.value === 'read') loadCandidates()
  else if (tab.value === 'log') loadLog()
  else if (tab.value === 'rule') loadRules()
  else if (tab.value === 'ocr') loadOcrPage()
  else if (tab.value === 'plan') { loadPlanHist(); loadPlan(true) }
}

onMounted(() => {
  loadOverview()
  loadCandidates()
  planFrom.value = todayShift(1)
  planTo.value = todayShift(7)
  loadPlanHist()
})
</script>

<style scoped>
.ai-page { display: flex; flex-direction: column; height: calc(100vh - 116px); min-height: 560px; gap: 10px; }
.kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.kpi { background: #fff; border: 1px solid #eceef3; border-left: 3px solid #0f766e; border-radius: 10px;
  padding: 8px 12px; cursor: pointer; transition: box-shadow .16s; }
.kpi:hover { box-shadow: 0 2px 10px rgba(15, 118, 110, .12); }
.kpi.warn { border-left-color: #d97706; }
.kpi.danger { border-left-color: #dd4a3a; }
.kpi-t { font-size: 11px; color: #6b7280; }
.kpi-v { font-size: 22px; font-weight: 700; color: #111827; line-height: 1.22; font-variant-numeric: tabular-nums; }
.kpi-v i { font-size: 12px; font-style: normal; font-weight: 500; color: #6b7280; margin-left: 2px; }
.kpi-s { font-size: 10.5px; color: #9ca3af; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.ai-card { flex: 1; min-height: 0; background: #fff; border: 1px solid #eceef3; border-radius: 10px;
  padding: 10px 12px 8px; display: flex; flex-direction: column; }
.list-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .kw { width: 158px; }
.list-toolbar .sel { width: 110px; }
.bar-right { margin-left: auto; display: flex; gap: 8px; }
.list-table { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.tbl { flex: 1; min-height: 0; }
.pager { padding-top: 6px; display: flex; justify-content: flex-end; }
.muted { color: #9ca3af; font-size: 12px; }
.code { font-family: ui-monospace, Menlo, monospace; font-size: 11.5px; color: #4b5563; }

/* 左右分割 */
.split { flex: 1; min-height: 0; display: flex; gap: 10px; }
.side { width: 318px; flex: 0 0 318px; display: flex; flex-direction: column; border-right: 1px solid #f0f2f6; padding-right: 10px; }
.side-hd { font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 6px; }
.side-sub { font-weight: 400; color: #9ca3af; font-size: 11px; margin-left: 6px; }
.side-tbl { flex: 1; min-height: 0; }
.side-r { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }

.empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
.empty-t { font-size: 14px; color: #4b5563; font-weight: 600; }
.empty-s { font-size: 12px; color: #9ca3af; line-height: 1.9; text-align: center; }

.raw { flex: 1; min-height: 0; overflow: auto; padding: 2px 2px 6px; }
.raw-hd { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px; margin-bottom: 10px; }
.raw-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
.rk { background: #f8fafc; border: 1px solid #eef1f5; border-radius: 8px; padding: 6px 10px; }
.rk b { display: block; font-size: 18px; color: #0f766e; line-height: 1.2; }
.rk span { font-size: 11px; color: #6b7280; }
.raw-list { border: 1px solid #eef1f5; border-radius: 8px; padding: 6px 8px; max-height: 320px; overflow: auto; }
.raw-li { display: flex; align-items: baseline; gap: 8px; padding: 4px 0; border-bottom: 1px dashed #f1f3f7; font-size: 12px; }
.raw-li:last-child { border-bottom: 0; }
.li-name { font-weight: 600; color: #1f2937; }
.li-dept { color: #9ca3af; font-size: 11px; }
.li-sug { color: #6b7280; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.raw-foot { display: flex; align-items: center; gap: 12px; padding-top: 10px; }

.res { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.res-hd { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px; padding-bottom: 8px; border-bottom: 1px solid #f0f2f6; }
.res-no { font-size: 11px; color: #9ca3af; font-family: ui-monospace, Menlo, monospace; }
.res-act { margin-left: auto; display: flex; gap: 8px; }
.res-body { flex: 1; min-height: 0; overflow: auto; padding: 10px 2px 4px; }

.sum { background: #f4f8fc; border-left: 3px solid #0f766e; border-radius: 6px; padding: 10px 12px;
  font-size: 13px; color: #1f2937; line-height: 1.8; margin-bottom: 12px; }
.sec { margin-bottom: 12px; }
.sec-hd { display: flex; align-items: center; gap: 6px; font-size: 13px; margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px solid #f0f2f6; }
.dot { width: 7px; height: 7px; border-radius: 50%; background: #10b981; }
.dot.lv2 { background: #f59e0b; }
.dot.lv3 { background: #dd4a3a; }
.item { border: 1px solid #eceef3; border-radius: 8px; padding: 8px 10px; margin-bottom: 6px; background: #fff; }
.item.hi { border-color: #f7d9d5; background: #fffdfd; }
.it-hd { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-bottom: 3px; }
.it-hd b { font-size: 13px; color: #111827; }
.it-sub { font-size: 11px; color: #9ca3af; }
.it-val { font-size: 12px; color: #0f766e; font-weight: 600; }
.it-val i { font-style: normal; font-weight: 400; color: #6b7280; margin-left: 2px; }
.it-p { font-size: 12px; color: #4b5563; line-height: 1.75; }
.it-p .lb { display: inline-block; min-width: 52px; color: #0f766e; font-weight: 600; margin-right: 4px; }
.adv { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 12px 0; }
.adv-c { border: 1px solid #eceef3; border-radius: 8px; padding: 8px 10px; background: #fafbfd; }
.adv-t { font-size: 12px; font-weight: 700; color: #0f766e; margin-bottom: 4px; }
.adv-l { font-size: 12px; color: #4b5563; line-height: 1.75; }
.caveat { font-size: 11px; color: #9ca3af; line-height: 1.7; border-top: 1px dashed #e5e7eb; padding-top: 8px; }

/* 客服助手 */
.bot { flex: 1; min-height: 0; overflow: auto; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; align-content: start; }
.bot-c { border: 1px solid #eceef3; border-radius: 10px; padding: 12px 14px; background: #fff; }
.bot-c.wide { grid-column: 1 / -1; }
.bot-t { font-size: 13px; font-weight: 700; color: #111827; margin-bottom: 6px; }
.bot-v { font-size: 12px; color: #0f766e; font-weight: 600; margin-bottom: 6px; }
.bot-s { font-size: 12px; color: #6b7280; line-height: 1.85; }
.bot-a { margin-top: 10px; display: flex; gap: 8px; flex-wrap: wrap; }
.api-li { display: flex; align-items: baseline; gap: 10px; font-size: 12px; padding: 4px 0; border-bottom: 1px dashed #f1f3f7; }
.api-li:last-child { border-bottom: 0; }
.api-li .m { width: 52px; color: #0f766e; font-weight: 600; }
.api-li .d { color: #6b7280; margin-left: auto; }

.dr { padding: 0 4px; }
.fg { display: flex; gap: 10px; flex-wrap: wrap; }
.fg .w160 { width: 160px; } .fg .w120 { width: 120px; } .fg .w90 { width: 90px; }
.mock-q { font-size: 13px; color: #1f2937; margin-bottom: 8px; }
.mock-a { background: #f4f8fc; border-radius: 8px; padding: 10px 12px; font-size: 12.5px; color: #374151; line-height: 1.8; white-space: pre-wrap; }
:deep(.nowrap) { white-space: nowrap; }

/* 报告 OCR */
.ocr-pane { flex: 1; min-height: 0; display: flex; gap: 10px; }
.ocr-left { width: 336px; flex: 0 0 336px; display: flex; flex-direction: column; gap: 8px; border-right: 1px solid #f0f2f6; padding-right: 10px; }
.ocr-hd { font-size: 12.5px; font-weight: 600; color: #374151; }
.ocr-hd .muted { font-weight: 400; margin-left: 6px; font-size: 11px; }
.ocr-form { display: flex; gap: 8px; }
.ocr-form .el-form-item { flex: 1; min-width: 0; margin-bottom: 8px; }
.ocr-acts { display: flex; gap: 8px; flex-wrap: wrap; }
.ocr-tip { font-size: 11.5px; color: #6b7280; line-height: 1.7; }
.ocr-tip b { color: #0f766e; }
.ocr-right { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.ocr-right .tbl { flex: 1; min-height: 0; }

/* 排班建议 */
.plan-kpi { display: grid; grid-template-columns: repeat(4, 1fr) 2.4fr; gap: 8px; margin-bottom: 10px; }
.pk { background: #f8fafc; border: 1px solid #eef1f5; border-radius: 8px; padding: 6px 10px; }
.pk b { display: block; font-size: 17px; color: #0f766e; line-height: 1.25; font-variant-numeric: tabular-nums; }
.pk span { font-size: 11px; color: #6b7280; line-height: 1.5; }
.pk.wide { display: flex; align-items: center; }
.pk.wide span { font-size: 11.5px; color: #4b5563; }
.dt { width: 132px; }
.sel { width: 92px; }
.plan-bar { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.sep { color: #9ca3af; font-size: 12px; }
</style>
