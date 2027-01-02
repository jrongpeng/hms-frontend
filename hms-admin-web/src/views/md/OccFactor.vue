<template>
  <div class="occ-page">
    <header class="occ-head">
      <div class="h-left">
        <div class="h-title">
          <span>职业病危害因素配置</span>
          <el-tag size="small" effect="plain" type="info">GBZ 188—2025</el-tag>
          <el-tag size="small" effect="plain" type="info">危害因素 {{ stat.factorTotal || '—' }} 项</el-tag>
          <el-tag size="small" effect="plain" type="success">关联组合项目 {{ stat.linkTotal || '—' }} 条</el-tag>
        </div>
        <div class="h-sub">
          第 5~9 章（化学 65 · 粉尘 9 · 物理 8 · 生物 5 · 特殊作业 10）共 97 项危害因素；
          每项按「上岗前 / 在岗期间 / 离岗时 / 应急」挂现有主数据组合项目，名称一致与近似自动带出，可人工增删。
        </div>
      </div>
      <div class="h-right">
        <el-button :icon="DataLine" @click="openDiff">名称对照</el-button>
        <el-button :icon="Refresh" @click="reloadAll">刷新</el-button>
        <el-button :icon="Download" @click="exportMain">导出</el-button>
      </div>
    </header>

    <div class="occ-body">
      <aside class="occ-tree occ-card">
        <div class="card-title">检查因素分类</div>
        <div class="tree-list">
          <div v-for="t in tree" :key="t.scope" class="tree-item" :class="{ on: scope === t.scope }"
            @click="pickScope(t.scope)">
            <span class="t-name">{{ t.scope }}</span>
            <span class="t-count">{{ t.count }}</span>
          </div>
        </div>
        <div class="tree-foot">
          名称近似或系统缺失的项目见「名称对照」，已导出 Excel 供确认。
        </div>
      </aside>

      <section class="occ-list occ-card">
        <div class="list-toolbar">
          <el-input v-model="keyword" placeholder="危害因素名称 / 编码 / 拼音简码" clearable :prefix-icon="Search"
            style="width: 250px" @keyup.enter="search" @clear="search" />
          <el-select v-model="statusFlag" placeholder="状态" clearable style="width: 110px" @change="search">
            <el-option label="启用" value="1" />
            <el-option label="停用" value="0" />
          </el-select>
          <el-button type="primary" :icon="Search" @click="search">查询</el-button>
          <span class="bar-tip">共 {{ total }} 项 · 展开行查看各阶段体检项目，点「配置」维护</span>
        </div>
        <div class="list-table">
          <el-table :data="rows" class="exp-main" v-loading="loading" height="100%" size="small" border
            :row-class-name="rowClass">
            <el-table-column type="expand">
              <template #default="{ row }">
                <div class="expand-body">
                  <el-radio-group :model-value="rowCat(row)" size="small" @change="(v) => setRowCat(row, v)">
                    <el-radio-button v-for="c in OCC_CATS" :key="c" :value="c">{{ c }}（{{ rowRealCount(row, c) }}）</el-radio-button>
                  </el-radio-group>
                  <el-table :data="rowRowLinks(row, rowCat(row))" size="small" border class="expand-table"
                    empty-text="该阶段暂无组合项目">
                    <el-table-column label="序号" width="58" align="center">
                      <template #default="{ $index }">{{ $index + 1 }}</template>
                    </el-table-column>
                    <el-table-column prop="comboName" label="组合项目" min-width="150" show-overflow-tooltip>
                      <template #default="{ row: l }">
                        <span v-if="l.matchType === 'missing'" class="miss-tip">系统暂无，建议新增</span>
                        <span v-else :class="{ 'txt-off': Number(l.comboStatus) !== 1 }">{{ l.comboName || '（组合项目已删除）' }}</span>
                      </template>
                    </el-table-column>
                    <el-table-column prop="comboCode" label="编码" width="106">
                      <template #default="{ row: l }">
                        <span v-if="l.matchType === 'missing'" class="muted">—</span><span v-else class="code">{{ l.comboCode }}</span>
                      </template>
                    </el-table-column>
                    <el-table-column prop="deptName" label="执行科室" width="110" show-overflow-tooltip>
                      <template #default="{ row: l }"><span class="muted">{{ l.deptName || '—' }}</span></template>
                    </el-table-column>
                    <el-table-column prop="refName" label="GBZ188 原文项目" min-width="130" show-overflow-tooltip>
                      <template #default="{ row: l }"><span class="muted">{{ l.refName || '—' }}</span></template>
                    </el-table-column>
                    <el-table-column label="匹配" width="94" align="center">
                      <template #default="{ row: l }">
                        <el-tag size="small" :type="l.matchType === 'exact' ? 'success' : l.matchType === 'approx' ? 'warning' : 'info'">
                          {{ MATCH_TEXT[l.matchType] || l.matchType || '手工' }}
                        </el-tag>
                      </template>
                    </el-table-column>
                    <el-table-column label="必检" width="66" align="center">
                      <template #default="{ row: l }">
                        <span v-if="l.matchType === 'missing'" class="muted">—</span>
                        <el-tag v-else size="small" :type="Number(l.mustFlag) === 1 ? 'danger' : 'info'">
                          {{ Number(l.mustFlag) === 1 ? '必检' : '选检' }}
                        </el-tag>
                      </template>
                    </el-table-column>
                  </el-table>
                  <div class="expand-tip">需要增删组合项目或调整必检，请点右侧「配置」维护。</div>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="factorCode" label="GBZ条款" width="88">
              <template #default="{ row }"><span class="code">{{ row.factorCode }}</span></template>
            </el-table-column>
            <el-table-column prop="factorName" label="危害因素" min-width="170" show-overflow-tooltip />
            <el-table-column prop="factorScope" label="所属类别" width="92">
              <template #default="{ row }"><span class="scope-tag">{{ row.factorScope }}</span></template>
            </el-table-column>
            <el-table-column label="已配类别" width="140">
              <template #default="{ row }">
                <span v-for="c in catsOf(row)" :key="c" class="cat-chip">{{ c }}</span>
                <span v-if="!catsOf(row).length" class="muted">未配置</span>
              </template>
            </el-table-column>
            <el-table-column prop="linkCount" label="组合项目" width="78" align="right">
              <template #default="{ row }"><b :class="{ zero: !row.linkCount }">{{ row.linkCount }}</b></template>
            </el-table-column>
            <el-table-column label="状态" width="70">
              <template #default="{ row }">
                <el-tag :type="Number(row.statusFlag) === 1 ? 'success' : 'info'" size="small">
                  {{ Number(row.statusFlag) === 1 ? '启用' : '停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="74" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click.stop="openDetail(row)">配置</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="pager">
          <el-pagination background size="small" layout="total, sizes, prev, pager, next" :total="total"
            v-model:current-page="pageNum" v-model:page-size="pageSize" :page-sizes="[20, 30, 50, 100]"
            @current-change="loadList" @size-change="search" />
        </div>
      </section>
    </div>

    <!-- 右侧详情抽屉 -->
    <el-drawer v-model="drawer" size="min(1100px, 86%)" direction="rtl" :with-header="false" class="occ-drawer">
      <div v-if="factor" class="dw">
        <div class="dw-head">
          <div class="dw-head-l">
            <div class="dw-name">
              {{ factor.factorName }}
              <span class="code">{{ factor.factorCode }}</span>
              <el-tag size="small" effect="plain">{{ factor.factorScope }}</el-tag>
              <el-tag v-if="factor.riskType" size="small" effect="plain" type="warning">{{ factor.riskType }}</el-tag>
            </div>
            <div class="dw-sub">
              在岗期间周期：{{ factor.onjobCycle || '按 GBZ188 推荐' }} · 离岗时周期：{{ factor.offjobCycle || '按 GBZ188 推荐' }}
              · 拼音简码 {{ factor.pinyinCode || '-' }}
            </div>
          </div>
          <div class="dw-head-r">
            <el-switch :model-value="Number(factor.statusFlag) === 1" active-text="启用" inactive-text="停用"
              inline-prompt @change="onStatus" />
            <el-button size="small" :icon="CopyDocument" @click="copyCurFactor">复制</el-button>
            <el-button size="small" type="danger" plain :icon="Delete" @click="removeCurFactor">删除</el-button>
            <el-button :icon="Close" circle size="small" @click="drawer = false" />
          </div>
        </div>

        <el-tabs v-model="tab" class="dw-tabs">
          <el-tab-pane label="基本信息" name="base" lazy>
            <el-form :model="form" label-width="106px" class="dw-form" label-position="left">
              <div class="sect-title">因素定义<span class="sub">职业病危害因素主数据</span></div>
              <div class="form-grid">
                <el-form-item label="危害因素名称"><el-input v-model="form.factorName" /></el-form-item>
                <el-form-item label="GBZ条款/代码"><el-input v-model="form.factorCode" disabled /></el-form-item>
                <el-form-item label="危害因素类型">
                  <el-select v-model="form.occType" style="width: 100%" clearable>
                    <el-option v-for="t in TYPE_OPTIONS" :key="t" :label="t" :value="t" />
                  </el-select>
                </el-form-item>
                <el-form-item label="检查因素">
                  <el-select v-model="form.factorScope" style="width: 100%">
                    <el-option v-for="s in SCOPE_OPTIONS" :key="s" :label="s" :value="s" />
                  </el-select>
                </el-form-item>
                <el-form-item label="拼音简码"><el-input v-model="form.pinyinCode" placeholder="留空自动生成" /></el-form-item>
                <el-form-item label="排序"><el-input-number v-model="form.sortNo" :min="0" :max="9999" controls-position="right" style="width: 100%" /></el-form-item>
              </div>

              <div class="sect-title">体检周期与监测<span class="sub">决定该因素人员的复查提醒与主动监测名单</span></div>
              <div class="form-grid">
                <el-form-item label="在岗检查周期">
                  <el-select v-model="form.onjobCycle" style="width: 100%" filterable allow-create clearable placeholder="如：12 个月">
                    <el-option v-for="c in ONJOB_OPTIONS" :key="c" :label="c" :value="c" />
                  </el-select>
                </el-form-item>
                <el-form-item label="离岗随访周期">
                  <el-select v-model="form.offjobCycle" style="width: 100%" filterable allow-create clearable placeholder="如：不随访">
                    <el-option v-for="c in OFFJOB_OPTIONS" :key="c" :label="c" :value="c" />
                  </el-select>
                </el-form-item>
                <el-form-item label="启用">
                  <el-switch v-model="form.statusFlag" :active-value="1" :inactive-value="0" />
                </el-form-item>
                <el-form-item label="主动监测">
                  <el-switch v-model="form.monitorFlag" :active-value="1" :inactive-value="0" />
                  <span class="fld-tip">纳入职业健康监护名单</span>
                </el-form-item>
              </div>

              <div class="sect-title">判断依据<span class="sub">随报告与告知书带出</span></div>
              <el-alert type="info" :closable="false" show-icon class="stage-tip"
                title="「判断标准」与「关联症状」已按 上岗前 / 在岗期间 / 离岗时 / 应急 拆分，到「体检项目配置」页签对应类别下分别维护" />
              <div class="form-grid">
                <el-form-item label="评价依据"><el-input v-model="form.evaluateStd" type="textarea" :autosize="{ minRows: 2 }" /></el-form-item>
                <el-form-item label="防护措施"><el-input v-model="form.protect" type="textarea" :autosize="{ minRows: 2 }" /></el-form-item>
              </div>
              <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :autosize="{ minRows: 2 }" /></el-form-item>
              <div class="form-foot">
                <el-button type="primary" :loading="saving" @click="saveFactor">保存基本信息</el-button>
                <el-button @click="resetForm">还原</el-button>
              </div>
            </el-form>
          </el-tab-pane>

          <el-tab-pane label="体检项目配置" name="exam">
            <div class="cat-bar">
              <el-radio-group v-model="cat" size="small">
                <el-radio-button v-for="c in OCC_CATS" :key="c" :value="c">{{ c }}（{{ realCount(c) }}<i v-if="missCount(c)" class="miss-num">+{{ missCount(c) }}缺</i>）</el-radio-button>
              </el-radio-group>
              <div class="cat-bar-r">
                <el-button type="primary" size="small" :icon="Plus" @click="openPick(cat)">添加组合项目</el-button>
                <el-button size="small" :icon="Files" @click="copyFromOther(cat)">从其他类别复制</el-button>
              </div>
            </div>

            <div class="cat-note">
              <b>{{ cat }}</b>：{{ CAT_NOTE[cat] }}
            </div>

            <div class="stage-box">
              <div class="stage-head">
                <span class="stage-title">{{ cat }}判读依据</span>
                <span class="stage-sub">GBZ188 原文按体检类别拆分，只作用于本类别，不与其他类别混用</span>
                <el-button text type="primary" size="small" :loading="saving" @click="saveFactor">保存判读依据</el-button>
              </div>
              <div class="stage-grid">
                <div class="stage-cell">
                  <label>目标疾病（判断标准）</label>
                  <el-input v-model="stageTarget[cat]" type="textarea" :autosize="{ minRows: 2 }"
                    :placeholder="`GBZ188 未规定「${cat}」的目标疾病`" />
                </div>
                <div class="stage-cell">
                  <label>关联症状</label>
                  <el-input v-model="stageSym[cat]" type="textarea" :autosize="{ minRows: 2 }"
                    :placeholder="`GBZ188 未规定「${cat}」的症状询问`" />
                </div>
              </div>
            </div>

            <el-table :data="linksByCat[cat] || []" size="small" border max-height="calc(100% - 230px)" empty-text="该类别暂无组合项目，点右上角「添加组合项目」">
              <el-table-column label="序号" width="58" align="center">
                <template #default="{ $index }">{{ $index + 1 }}</template>
              </el-table-column>
              <el-table-column prop="comboName" label="组合项目" min-width="150" show-overflow-tooltip>
                <template #default="{ row }">
                  <span v-if="row.matchType === 'missing'" class="miss-tip">系统暂无，建议新增</span>
                  <span v-else :class="{ 'txt-off': Number(row.comboStatus) !== 1 }">{{ row.comboName || '（组合项目已删除）' }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="comboCode" label="编码" width="106">
                <template #default="{ row }"><span v-if="row.matchType === 'missing'" class="muted">—</span><span v-else class="code">{{ row.comboCode }}</span></template>
              </el-table-column>
              <el-table-column prop="deptName" label="执行科室" width="110" show-overflow-tooltip>
                <template #default="{ row }"><span class="muted">{{ row.deptName || '—' }}</span></template>
              </el-table-column>
              <el-table-column prop="refName" label="GBZ188 原文项目" min-width="130" show-overflow-tooltip>
                <template #default="{ row }"><span class="muted">{{ row.refName || '—' }}</span></template>
              </el-table-column>
              <el-table-column label="匹配" width="94" align="center">
                <template #default="{ row }">
                  <el-tag size="small" :type="row.matchType === 'exact' ? 'success' : row.matchType === 'approx' ? 'warning' : 'info'">
                    {{ MATCH_TEXT[row.matchType] || row.matchType || '手工' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="必检" width="66" align="center">
                <template #default="{ row }">
                  <span v-if="row.matchType === 'missing'" class="muted">—</span>
                  <el-switch v-else :model-value="Number(row.mustFlag) === 1" size="small" @change="(v) => onMust(row, v)" />
                </template>
              </el-table-column>
              <el-table-column label="操作" width="66" align="center">
                <template #default="{ row }">
                  <el-button link type="danger" size="small" @click="removeLink(row)">移除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>

          <el-tab-pane :label="`复检项目（${reexam.length}）`" name="reexam">
            <div class="cat-bar">
              <span class="bar-note">复检项目与该危害因素的法定体检项目独立，仅在「复查」结论下带出</span>
              <div class="cat-bar-r">
                <el-button type="primary" size="small" :icon="Plus" @click="openReexamPick">设置复检项目</el-button>
                <el-button size="small" :loading="reexamSaving" @click="saveReexamAll">保存复检项目</el-button>
              </div>
            </div>
            <el-table :data="reexam" size="small" border height="calc(100% - 96px)" empty-text="尚未设置复检项目，点右上角「设置复检项目」">
              <el-table-column label="序号" width="58" align="center">
                <template #default="{ $index }">{{ $index + 1 }}</template>
              </el-table-column>
              <el-table-column prop="comboName" label="组合项目" min-width="200" show-overflow-tooltip>
                <template #default="{ row }">
                  <span :class="{ 'txt-off': Number(row.comboStatus) !== 1 }">{{ row.comboName || '（组合项目已删除）' }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="comboCode" label="编码" width="112">
                <template #default="{ row }"><span class="code">{{ row.comboCode }}</span></template>
              </el-table-column>
              <el-table-column prop="deptName" label="执行科室" width="130" show-overflow-tooltip>
                <template #default="{ row }"><span class="muted">{{ row.deptName || '—' }}</span></template>
              </el-table-column>
              <el-table-column label="是否必检" width="92" align="center">
                <template #default="{ row }">
                  <el-switch v-model="row.mustFlag" :active-value="1" :inactive-value="0" size="small" />
                </template>
              </el-table-column>
              <el-table-column label="操作" width="72" align="center">
                <template #default="{ $index }">
                  <el-button link type="danger" size="small" @click="reexam.splice($index, 1)">移除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>

          <el-tab-pane :label="`禁忌与疑似（${bans.length + susses.length}）`" name="ban">
            <div class="two-col">
              <div class="mini-card">
                <div class="mh">
                  <span class="t">职业禁忌证</span><span class="c num">{{ bans.length }}</span>
                  <span class="spacer"></span>
                  <el-button size="small" @click="openDiseaseLib('ban')">病种库</el-button>
                  <el-button size="small" type="primary" @click="openDiseaseLib('ban', true)">添加</el-button>
                </div>
                <div class="mlist">
                  <div v-for="d in bans" :key="d.linkId" class="mitem">
                    <span class="mn">{{ d.diseaseName }}</span>
                    <span class="mc code">{{ d.diseaseCode || '—' }}</span>
                    <span class="spacer"></span>
                    <el-button link type="danger" size="small" @click="removeDisease(d)">移除</el-button>
                  </div>
                  <div v-if="!bans.length" class="muted empty-tip">暂无职业禁忌证</div>
                </div>
              </div>
              <div class="mini-card">
                <div class="mh">
                  <span class="t">疑似职业病</span><span class="c num">{{ susses.length }}</span>
                  <span class="spacer"></span>
                  <el-button size="small" @click="openDiseaseLib('sus')">病种库</el-button>
                  <el-button size="small" type="primary" @click="openDiseaseLib('sus', true)">添加</el-button>
                </div>
                <div class="mlist">
                  <div v-for="d in susses" :key="d.linkId" class="mitem">
                    <span class="mn">{{ d.diseaseName }}</span>
                    <span class="mc code">{{ d.diseaseCode || '—' }}</span>
                    <span class="spacer"></span>
                    <el-button link type="danger" size="small" @click="removeDisease(d)">移除</el-button>
                  </div>
                  <div v-if="!susses.length" class="muted empty-tip">暂无疑似职业病</div>
                </div>
              </div>
            </div>
            <div class="src-note">
              病种库由 GBZ188 各条款的目标疾病整理而成，维护在「病种库」抽屉；本处只做勾选，不直接改病种属性。<br />
              GBZ188 原文禁忌证：{{ factor.banDisease || '—' }}<br />
              GBZ188 原文职业病：{{ factor.occDisease || '—' }}
            </div>
          </el-tab-pane>

          <el-tab-pane :label="`判断标准（${standards.length}）`" name="std">
            <div class="cat-bar">
              <el-input v-model="stdKeyword" placeholder="体检项目名称 / 编码" clearable :prefix-icon="Search" style="width: 220px" />
              <span class="bar-note">共 {{ stdFiltered.length }} 项；数值型按「结果区间」判异常，定性型按「关键字 / 定性结论」匹配</span>
              <div class="cat-bar-r">
                <el-button size="small" :icon="Download" @click="exportStandards">导出判断标准</el-button>
                <el-button type="primary" size="small" :icon="Plus" @click="openItemPick">添加体检项目</el-button>
                <el-button size="small" :loading="stdSaving" @click="saveStandardsAll">保存判断标准</el-button>
              </div>
            </div>
            <div class="std-wrap">
              <el-table :data="stdFiltered" size="small" border empty-text="尚未配置判断标准，点右上角「添加体检项目」">
                <el-table-column prop="itemCode" label="项目编码" width="96">
                  <template #default="{ row }"><span class="code">{{ row.itemCode }}</span></template>
                </el-table-column>
                <el-table-column prop="itemName" label="项目名称" min-width="132" show-overflow-tooltip />
                <el-table-column label="数据类型" width="88">
                  <template #default="{ row }">
                    <el-select v-model="row.dataType" size="small" style="width: 100%">
                      <el-option label="数值" value="数值" /><el-option label="定性" value="定性" /><el-option label="文本" value="文本" />
                    </el-select>
                  </template>
                </el-table-column>
                <el-table-column label="性别限制" width="84">
                  <template #default="{ row }">
                    <el-select v-model="row.sexFlag" size="small" style="width: 100%">
                      <el-option label="不限" value="0" /><el-option label="男" value="1" /><el-option label="女" value="2" />
                    </el-select>
                  </template>
                </el-table-column>
                <el-table-column label="年龄限制" width="76" align="center">
                  <template #default="{ row }">
                    <el-switch v-model="row.ageLimitFlag" active-value="1" inactive-value="0" size="small" />
                  </template>
                </el-table-column>
                <el-table-column label="年龄区间" width="146">
                  <template #default="{ row }">
                    <div class="range-cell">
                      <el-input v-model="row.ageMin" size="small" placeholder="低" :disabled="row.ageLimitFlag !== '1'" />
                      <span class="sep">~</span>
                      <el-input v-model="row.ageMax" size="small" placeholder="高" :disabled="row.ageLimitFlag !== '1'" />
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="结果区间" width="146">
                  <template #default="{ row }">
                    <div class="range-cell">
                      <el-input v-model="row.resultLow" size="small" placeholder="下限" :disabled="row.dataType !== '数值'" />
                      <span class="sep">~</span>
                      <el-input v-model="row.resultHigh" size="small" placeholder="上限" :disabled="row.dataType !== '数值'" />
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="关键字" width="112">
                  <template #default="{ row }"><el-input v-model="row.kw" size="small" placeholder="如：+、阳性" /></template>
                </el-table-column>
                <el-table-column label="定性结论" width="100">
                  <template #default="{ row }"><el-input v-model="row.qualitative" size="small" placeholder="如：异常" /></template>
                </el-table-column>
                <el-table-column label="职业病建议" width="88" align="center">
                  <template #default="{ row }">
                    <el-switch v-model="row.occSuggestFlag" :active-value="1" :inactive-value="0" size="small" />
                  </template>
                </el-table-column>
                <el-table-column label="诊断结果" width="120">
                  <template #default="{ row }"><el-input v-model="row.diagnoseResult" size="small" /></template>
                </el-table-column>
                <el-table-column label="诊断建议" min-width="150">
                  <template #default="{ row }"><el-input v-model="row.diagnoseAdvice" size="small" /></template>
                </el-table-column>
                <el-table-column label="操作" width="66" align="center">
                  <template #default="{ row }">
                    <el-button link type="danger" size="small" @click="removeStandardRow(row)">移除</el-button>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-tab-pane>

          <el-tab-pane label="名称对照" name="diff">
            <el-alert type="info" :closable="false" show-icon class="mb10"
              title="GBZ188 必检项目名称与系统现有组合项目「相近但不一致」的对照"
              description="系统按别名规则自动挂到最接近的组合项目，确认无误可保留；不认可可到「体检项目配置」移除后手工添加。" />
            <div class="diff-sec">
              <div class="diff-title">名称近似（{{ factorApprox.length }}）</div>
              <el-table :data="factorApprox" size="small" border max-height="260" empty-text="本因素无名称近似项">
                <el-table-column prop="refName" label="GBZ188 原文项目" min-width="170" show-overflow-tooltip />
                <el-table-column prop="comboName" label="系统组合项目" min-width="180" show-overflow-tooltip />
                <el-table-column prop="comboCode" label="编码" width="106">
                  <template #default="{ row }"><span class="code">{{ row.comboCode }}</span></template>
                </el-table-column>
                <el-table-column prop="checkCategory" label="类别" width="88" />
                <el-table-column label="差异说明" min-width="170">
                  <template #default="{ row }">
                    <span class="muted">「{{ row.refName }}」→「{{ row.comboName }}」</span>
                  </template>
                </el-table-column>
              </el-table>
            </div>
            <div class="diff-sec">
              <div class="diff-title">系统无对应组合项目（{{ factorMissing.length }}）</div>
              <el-table :data="factorMissing" size="small" border max-height="240" empty-text="本因素无缺失项">
                <el-table-column prop="refName" label="GBZ188 必检项目" min-width="200" show-overflow-tooltip />
                <el-table-column prop="checkCategory" label="类别" width="96" />
                <el-table-column label="处理建议" min-width="200">
                  <template #default><span class="muted">建议在「主数据·组合项目」新增同名/近似组合项目后回头挂接</span></template>
                </el-table-column>
              </el-table>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
      <div v-else class="dw-loading">加载中…</div>
    </el-drawer>

    <!-- 添加组合项目 / 设置复检项目 -->
    <el-dialog v-if="pickDlg" v-model="pickDlg" :title="pickMode === 'reexam' ? '设置复检项目' : `添加组合项目 · ${pickCat}`" width="820px" top="8vh" class="occ-pick">
      <div class="pick-bar">
        <el-input v-model="pickKeyword" placeholder="组合项目名称 / 编码" clearable :prefix-icon="Search"
          style="width: 260px" @keyup.enter="loadPick" @clear="loadPick" />
        <el-button @click="loadPick">查询</el-button>
        <span class="bar-tip">已选 {{ pickSel.length }} 项 · {{ pickMode === 'reexam' ? '已排除已设置的复检项目' : '列表已排除该类别已挂的组合项目' }}</span>
      </div>
      <el-table :data="pickRows" v-loading="pickLoading" size="small" border height="380"
        ref="pickTable" @selection-change="(v) => (pickSel = v)" empty-text="没有匹配的组合项目">
        <el-table-column type="selection" width="42" />
        <el-table-column prop="comboCode" label="编码" width="106">
          <template #default="{ row }"><span class="code">{{ row.comboCode }}</span></template>
        </el-table-column>
        <el-table-column prop="comboName" label="组合项目" min-width="200" show-overflow-tooltip />
        <el-table-column prop="execDeptName" label="执行科室" width="140" show-overflow-tooltip />
        <el-table-column label="价格" width="96" align="right">
          <template #default="{ row }"><span class="code">{{ Number(row.comboPrice || 0).toFixed(2) }}</span></template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="pickDlg = false">取消</el-button>
        <el-button type="primary" :loading="pickSaving" @click="confirmPick">确定添加（{{ pickSel.length }}）</el-button>
      </template>
    </el-dialog>

    <!-- 全量名称对照 -->
    <el-dialog v-if="diffDlg" v-model="diffDlg" title="名称对照（GBZ188 必检项目 × 现有组合项目）" width="900px" top="6vh">
      <el-tabs v-model="diffTab">
        <el-tab-pane :label="`名称近似（${diffData.approx.length}）`" name="approx">
          <el-table :data="diffData.approx" size="small" border height="440" v-loading="diffLoading">
            <el-table-column prop="gbzName" label="GBZ188 必检项目" min-width="170" show-overflow-tooltip />
            <el-table-column prop="comboName" label="系统组合项目" min-width="180" show-overflow-tooltip />
            <el-table-column prop="comboCode" label="编码" width="106">
              <template #default="{ row }"><span class="code">{{ row.comboCode }}</span></template>
            </el-table-column>
            <el-table-column prop="deptName" label="执行科室" width="110" show-overflow-tooltip />
            <el-table-column prop="factorCount" label="涉及因素" width="84" align="right" />
            <el-table-column prop="factors" label="涉及危害因素" min-width="200" show-overflow-tooltip />
          </el-table>
        </el-tab-pane>
        <el-tab-pane :label="`未匹配（${diffData.missing.length}）`" name="missing">
          <el-table :data="diffData.missing" size="small" border height="440" v-loading="diffLoading">
            <el-table-column prop="gbzName" label="GBZ188 必检项目" min-width="240" show-overflow-tooltip />
            <el-table-column prop="factorCount" label="涉及因素数" width="110" align="right" />
            <el-table-column label="处理建议" min-width="220">
              <template #default><span class="muted">系统无此组合项目，建议新增后挂接</span></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
      <template #footer><el-button @click="diffDlg = false">关闭</el-button></template>
    </el-dialog>

    <!-- 病种库（职业禁忌症 / 疑似职业病） -->
    <el-drawer v-if="libDlg" v-model="libDlg" :title="libKind === 'ban' ? '病种库 · 职业禁忌症' : '病种库 · 疑似职业病'" size="620px" direction="rtl">
      <div class="pick-bar">
        <el-input v-model="libKeyword" placeholder="病种名称 / 编码 / 拼音简码" clearable :prefix-icon="Search"
          style="width: 240px" @keyup.enter="loadLib" @clear="loadLib" />
        <el-button @click="loadLib">查询</el-button>
        <span class="bar-tip">共 {{ libTotal }} 条</span>
      </div>
      <el-table :data="libRows" v-loading="libLoading" size="small" border height="calc(100vh - 220px)"
        @selection-change="(v) => (libSel = v)" empty-text="病种库暂无数据">
        <el-table-column type="selection" width="42" :selectable="(r) => !libUsed.has(r.id)" />
        <el-table-column prop="diseaseCode" label="编码" width="104">
          <template #default="{ row }"><span class="code">{{ row.diseaseCode || '—' }}</span></template>
        </el-table-column>
        <el-table-column prop="diseaseName" label="病种名称" min-width="220" show-overflow-tooltip />
        <el-table-column label="已在清单" width="86" align="center">
          <template #default="{ row }">
            <el-tag v-if="libUsed.has(row.id)" size="small" type="info">已加入</el-tag>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="libDlg = false">关闭</el-button>
        <el-button type="primary" :loading="libSaving" @click="confirmLibAdd">加入清单（{{ libSel.length }}）</el-button>
      </template>
    </el-drawer>

    <!-- 添加体检项目（判断标准） -->
    <el-dialog v-if="itemDlg" v-model="itemDlg" title="添加体检项目 · 判断标准" width="760px" top="10vh">
      <div class="pick-bar">
        <el-input v-model="itemKeyword" placeholder="体检项目名称 / 编码" clearable :prefix-icon="Search"
          style="width: 260px" @keyup.enter="loadItems" @clear="loadItems" />
        <el-button @click="loadItems">查询</el-button>
        <span class="bar-tip">已选 {{ itemSel.length }} 项 · 已在本标准里的项目不再列出</span>
      </div>
      <el-table :data="itemRows" v-loading="itemLoading" size="small" border height="380"
        @selection-change="(v) => (itemSel = v)" empty-text="没有匹配的体检项目">
        <el-table-column type="selection" width="42" />
        <el-table-column prop="itemCode" label="编码" width="104">
          <template #default="{ row }"><span class="code">{{ row.itemCode }}</span></template>
        </el-table-column>
        <el-table-column prop="itemName" label="项目名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="execDeptName" label="执行科室" width="130" show-overflow-tooltip />
        <el-table-column prop="refRange" label="参考范围" width="150" show-overflow-tooltip />
      </el-table>
      <template #footer>
        <el-button @click="itemDlg = false">取消</el-button>
        <el-button type="primary" :loading="itemSaving" @click="confirmItems">确定添加（{{ itemSel.length }}）</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, Plus, Refresh, Close, DataLine, Files, CopyDocument, Delete, Download } from '@element-plus/icons-vue'
import { occApi, OCC_CATS, MATCH_TEXT } from '@/utils/occ'
import { exportElTableCsv } from '@/utils/exportTable'

const SCOPE_OPTIONS = ['化学因素类', '粉尘类', '物理因素类', '放射性因素类', '生物因素类', '其他因素类', '特殊作业类']
const TYPE_OPTIONS = ['化学物质', '粉尘', '物理因素', '放射性因素', '生物因素', '特殊作业']
const ONJOB_OPTIONS = ['6 个月', '12 个月', '24 个月', '36 个月']
const OFFJOB_OPTIONS = ['不随访', '6 个月', '12 个月', '24 个月']
const CAT_NOTE = {
  上岗前: '上岗前职业健康检查的必检组合项目（GBZ188 各节 x.y.1）。',
  在岗期间: '在岗期间定期检查（x.y.2），周期见基本信息里的「在岗期间周期」。',
  离岗时: '离岗时职业健康检查（x.y.3），应在离岗后 90 天内完成。',
  应急: '应急健康检查（x.y.4，仅部分因素规定）。'
}

const stat = reactive({ factorTotal: 0, linkTotal: 0, comboUsed: 0, approxCount: 0, missingCount: 0 })
const tree = ref([])
const scope = ref('全部')
const keyword = ref('')
const statusFlag = ref('')
const rows = ref([])
// 主表行展开时各自选中的体检阶段：row.id -> 阶段名
const expandCat = reactive({})
const total = ref(0)
const pageNum = ref(1)
const pageSize = ref(30)
const loading = ref(false)

const drawer = ref(false)
const tab = ref('exam')
const curId = ref(null)
const factor = ref(null)
const form = reactive({})
const links = ref([])
const cat = ref('上岗前')
const saving = ref(false)

/* 判断标准 / 关联症状：按体检类别拆分维护（与上方 cat 联动） */
const STAGE_KEYS = ['上岗前', '在岗期间', '离岗时', '应急']
const stageTarget = reactive({ 上岗前: '', 在岗期间: '', 离岗时: '', 应急: '' })
const stageSym = reactive({ 上岗前: '', 在岗期间: '', 离岗时: '', 应急: '' })
function splitStages(text) {
  const out = { 上岗前: '', 在岗期间: '', 离岗时: '', 应急: '' }
  String(text || '').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^(上岗前|在岗期间|离岗时|离岗后|应急)\s*[：:]\s*(.*)$/)
    if (!m) return
    const k = m[1] === '离岗后' ? '离岗时' : m[1]
    out[k] = out[k] ? `${out[k]} ${m[2]}` : m[2]
  })
  return out
}
function joinStages(map) {
  return STAGE_KEYS.filter((k) => String(map[k] || '').trim())
    .map((k) => `${k}：${String(map[k]).trim()}`)
    .join('\n')
}
function fillStages() {
  const t = splitStages(form.judgeStd)
  const s = splitStages(form.symptoms)
  STAGE_KEYS.forEach((k) => { stageTarget[k] = t[k]; stageSym[k] = s[k] })
}

const pickDlg = ref(false)
const pickMode = ref('link')
const pickCat = ref('上岗前')
const pickKeyword = ref('')
const pickRows = ref([])
const pickSel = ref([])
const pickLoading = ref(false)
const pickSaving = ref(false)
const pickTable = ref()

/* 复检项目 */
const reexam = ref([])
const reexamSaving = ref(false)

/* 禁忌与疑似 */
const bans = ref([])
const susses = ref([])
const libDlg = ref(false)
const libKind = ref('ban')
const libKeyword = ref('')
const libRows = ref([])
const libTotal = ref(0)
const libSel = ref([])
const libLoading = ref(false)
const libSaving = ref(false)
const libUsed = computed(() => new Set((libKind.value === 'ban' ? bans.value : susses.value).map((d) => d.diseaseId)))

/* 判断标准 */
const standards = ref([])
const stdKeyword = ref('')
const stdSaving = ref(false)
const stdFiltered = computed(() => {
  const kw = stdKeyword.value.trim().toLowerCase()
  if (!kw) return standards.value
  return standards.value.filter(
    (s) => String(s.itemName || '').toLowerCase().includes(kw) || String(s.itemCode || '').toLowerCase().includes(kw)
  )
})
const itemDlg = ref(false)
const itemKeyword = ref('')
const itemRows = ref([])
const itemSel = ref([])
const itemLoading = ref(false)
const itemSaving = ref(false)

const diffDlg = ref(false)
const diffTab = ref('approx')
const diffLoading = ref(false)
const diffData = reactive({ approx: [], missing: [] })

const linksByCat = computed(() => {
  const m = {}
  OCC_CATS.forEach((c) => (m[c] = []))
  links.value.forEach((l) => {
    if (!m[l.checkCategory]) m[l.checkCategory] = []
    m[l.checkCategory].push(l)
  })
  return m
})
const factorApprox = computed(() => links.value.filter((l) => l.matchType === 'approx'))
const factorMissing = computed(() =>
  links.value.filter((l) => l.matchType === 'missing' || !l.comboCode)
)

const realCount = (c) => (linksByCat.value[c] || []).filter((l) => l.matchType !== 'missing').length
const missCount = (c) => (linksByCat.value[c] || []).filter((l) => l.matchType === 'missing').length

function catsOf(row) {
  const s = String(row.catNames || '')
  return s ? s.split(',').filter(Boolean) : []
}

/* ============ 主表行展开：按阶段分组的组合项目（只读展示） ============ */
function linksOfRow(row) {
  const m = {}
  OCC_CATS.forEach((c) => (m[c] = []))
  ;(row.links || []).forEach((l) => {
    ;(m[l.checkCategory] = m[l.checkCategory] || []).push(l)
  })
  return m
}
// 该行当前选中阶段：优先保留用户切换，否则默认取第一个有（非 missing）项目的阶段
function rowCat(row) {
  if (expandCat[row.id]) return expandCat[row.id]
  const m = linksOfRow(row)
  const first = OCC_CATS.find((c) => (m[c] || []).some((l) => l.matchType !== 'missing'))
  return first || OCC_CATS[0]
}
function rowRowLinks(row, c) {
  return linksOfRow(row)[c] || []
}
function rowRealCount(row, c) {
  return rowRowLinks(row, c).filter((l) => l.matchType !== 'missing').length
}
function setRowCat(row, c) {
  expandCat[row.id] = c
}

async function loadTree() {
  try {
    tree.value = (await occApi.tree()) || []
  } catch (e) {
    tree.value = []
  }
}
async function loadStat() {
  try {
    Object.assign(stat, (await occApi.summary()) || {})
  } catch (e) { /* 统计失败不影响主流程 */ }
}
async function loadList() {
  loading.value = true
  try {
    const d = await occApi.page({
      scope: scope.value,
      keyword: keyword.value,
      statusFlag: statusFlag.value,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    })
    rows.value = d?.records || []
    total.value = Number(d?.total || 0)
  } catch (e) {
    rows.value = []
    ElMessage.error(e?.message || '列表加载失败')
  } finally {
    loading.value = false
  }
}
function pickScope(s) {
  scope.value = s
  pageNum.value = 1
  loadList()
}
function search() {
  pageNum.value = 1
  loadList()
}
function reloadAll() {
  loadTree()
  loadStat()
  loadList()
}
function exportMain() {
  const r = exportElTableCsv({ selector: '.exp-main', fileName: '职业病危害因素_当前页' })
  r.ok ? ElMessage.success(`已导出当前页 ${r.rows} 行`) : ElMessage.warning(r.msg)
}
function rowClass({ row }) {
  return Number(row.linkCount) ? '' : 'row-empty'
}

async function openDetail(row) {
  curId.value = row.id
  drawer.value = true
  tab.value = 'exam'
  cat.value = '上岗前'
  factor.value = null
  await loadDetail()
}
async function loadDetail() {
  try {
    const d = await occApi.detail(curId.value)
    factor.value = d?.factor || null
    links.value = d?.links || []
    reexam.value = (d?.reexam || []).map((r) => ({ ...r, mustFlag: Number(r.mustFlag ?? 1) }))
    standards.value = (d?.standards || []).map((s) => ({
      ...s,
      dataType: s.dataType || '数值',
      sexFlag: String(s.sexFlag ?? '0'),
      ageLimitFlag: String(s.ageLimitFlag ?? '0'),
      ageMin: s.ageMin == null ? '' : String(s.ageMin),
      ageMax: s.ageMax == null ? '' : String(s.ageMax),
      resultLow: s.resultLow == null ? '' : String(s.resultLow),
      resultHigh: s.resultHigh == null ? '' : String(s.resultHigh),
      occSuggestFlag: Number(s.occSuggestFlag ?? 0)
    }))
    bans.value = d?.bans || []
    susses.value = d?.susses || []
    Object.assign(form, {
      id: factor.value?.id,
      factorCode: factor.value?.factorCode,
      factorName: factor.value?.factorName,
      factorScope: factor.value?.factorScope,
      occType: factor.value?.occType || '',
      pinyinCode: factor.value?.pinyinCode,
      onjobCycle: factor.value?.onjobCycle,
      offjobCycle: factor.value?.offjobCycle,
      banDisease: factor.value?.banDisease,
      occDisease: factor.value?.occDisease,
      judgeStd: factor.value?.judgeStd,
      evaluateStd: factor.value?.evaluateStd,
      protect: factor.value?.protect,
      symptoms: factor.value?.symptoms,
      sortNo: Number(factor.value?.sortNo || 10),
      monitorFlag: Number(factor.value?.monitorFlag ?? 0),
      statusFlag: Number(factor.value?.statusFlag ?? 1),
      remark: factor.value?.remark
    })
    // 默认切到有内容的类别
    fillStages()
    const first = OCC_CATS.find((c) => (linksByCat.value[c] || []).length)
    if (first) cat.value = first
    await nextTick()
    fitTextareas()
  } catch (e) {
    ElMessage.error(e?.message || '详情加载失败')
  }
}

/* 多行文本框一律按内容撑开：不依赖组件内部的一次性测量，切换类别/页签/抽屉时重算 */
function fitTextareas() {
  const root = document.querySelector('.occ-drawer')
  if (!root) return
  root.querySelectorAll('textarea').forEach((el) => {
    if (!el.offsetParent) return
    const prev = el.style.height
    el.style.height = 'auto'
    const h = el.scrollHeight
    if (h > 0) el.style.height = h + 'px'
    else el.style.height = prev
  })
}
watch(
  () => [drawer.value, tab.value, cat.value, stageTarget[cat.value], stageSym[cat.value]],
  () => nextTick(fitTextareas)
)
window.addEventListener('resize', () => nextTick(fitTextareas))

async function onStatus(v) {
  try {
    await occApi.status(curId.value, v ? 1 : 0)
    factor.value.statusFlag = v ? 1 : 0
    ElMessage.success(v ? '已启用' : '已停用')
    loadList()
  } catch (e) {
    ElMessage.error(e?.message || '操作失败')
  }
}

async function openPick(c) {
  pickMode.value = 'link'
  pickCat.value = c
  pickKeyword.value = ''
  pickSel.value = []
  pickDlg.value = true
  await loadPick()
}
async function openReexamPick() {
  pickMode.value = 'reexam'
  pickKeyword.value = ''
  pickSel.value = []
  pickDlg.value = true
  await loadPick()
}
async function loadPick() {
  pickLoading.value = true
  try {
    const list = (await occApi.comboOptions({ keyword: pickKeyword.value, limit: 300 })) || []
    const used = new Set(
      pickMode.value === 'reexam'
        ? reexam.value.map((r) => r.comboCode)
        : (linksByCat.value[pickCat.value] || []).map((l) => l.comboCode)
    )
    pickRows.value = list.filter((r) => !used.has(r.comboCode))
    pickSel.value = []
  } catch (e) {
    pickRows.value = []
    ElMessage.error(e?.message || '候选加载失败')
  } finally {
    pickLoading.value = false
  }
}
async function confirmPick() {
  if (!pickSel.value.length) return ElMessage.warning('请先勾选组合项目')
  pickSaving.value = true
  let ok = 0
  try {
    if (pickMode.value === 'reexam') {
      pickSel.value.forEach((r) => {
        reexam.value.push({
          comboCode: r.comboCode,
          comboName: r.comboName,
          deptName: r.execDeptName,
          comboStatus: r.statusFlag,
          mustFlag: 1
        })
        ok++
      })
      pickDlg.value = false
      ElMessage.success(`已加入 ${ok} 个复检项目，点「保存复检项目」生效`)
      return
    }
    for (const r of pickSel.value) {
      await occApi.addLink({
        factorId: curId.value,
        checkCategory: pickCat.value,
        comboCode: r.comboCode,
        refName: '',
        matchType: 'manual',
        mustFlag: 1
      })
      ok++
    }
    ElMessage.success(`已添加 ${ok} 个组合项目到「${pickCat.value}」`)
    pickDlg.value = false
    cat.value = pickCat.value
    await loadDetail()
    loadStat()
    loadList()
  } catch (e) {
    ElMessage.error(e?.message || `添加失败（成功 ${ok} 项）`)
  } finally {
    pickSaving.value = false
  }
}

/* ============ 复检项目保存 ============ */
async function saveReexamAll() {
  reexamSaving.value = true
  try {
    await occApi.saveReexam(
      curId.value,
      reexam.value.map((r) => ({ comboCode: r.comboCode, mustFlag: Number(r.mustFlag ?? 1) }))
    )
    ElMessage.success('复检项目已保存')
    await loadDetail()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    reexamSaving.value = false
  }
}

/* ============ 禁忌与疑似 ============ */
async function openDiseaseLib(kind, autoSelect) {
  libKind.value = kind
  libKeyword.value = ''
  libSel.value = []
  libDlg.value = true
  await loadLib(autoSelect)
}
async function loadLib() {
  libLoading.value = true
  try {
    const d = await occApi.diseasePage({
      diseaseType: libKind.value === 'ban' ? '1' : '2',
      keyword: libKeyword.value,
      pageSize: 300
    })
    libRows.value = d?.records || []
    libTotal.value = Number(d?.total || 0)
    libSel.value = []
  } catch (e) {
    libRows.value = []
    ElMessage.error(e?.message || '病种库加载失败')
  } finally {
    libLoading.value = false
  }
}
async function confirmLibAdd() {
  if (!libSel.value.length) return ElMessage.warning('请先勾选病种')
  libSaving.value = true
  let ok = 0
  try {
    for (const d of libSel.value) {
      await occApi.addDisease(curId.value, libKind.value, d.id)
      ok++
    }
    ElMessage.success(`已加入 ${ok} 个病种`)
    libDlg.value = false
    await loadDetail()
  } catch (e) {
    ElMessage.error(e?.message || `加入失败（成功 ${ok} 项）`)
  } finally {
    libSaving.value = false
  }
}
async function removeDisease(row) {
  try {
    await occApi.removeDisease(row.linkId)
    ElMessage.success('已移除')
    await loadDetail()
  } catch (e) {
    ElMessage.error(e?.message || '移除失败')
  }
}

/* ============ 判断标准 ============ */
async function openItemPick() {
  itemKeyword.value = ''
  itemSel.value = []
  itemDlg.value = true
  await loadItems()
}
async function loadItems() {
  itemLoading.value = true
  try {
    const list = (await occApi.itemOptions({ keyword: itemKeyword.value, limit: 300 })) || []
    const used = new Set(standards.value.map((s) => s.itemCode))
    itemRows.value = list.filter((r) => !used.has(r.itemCode))
    itemSel.value = []
  } catch (e) {
    itemRows.value = []
    ElMessage.error(e?.message || '体检项目加载失败')
  } finally {
    itemLoading.value = false
  }
}
async function confirmItems() {
  if (!itemSel.value.length) return ElMessage.warning('请先勾选体检项目')
  itemSaving.value = true
  let ok = 0
  try {
    for (const r of itemSel.value) {
      await occApi.addStandard(curId.value, r.itemCode, r.itemName)
      ok++
    }
    ElMessage.success(`已添加 ${ok} 个判断标准项`)
    itemDlg.value = false
    await loadDetail()
  } catch (e) {
    ElMessage.error(e?.message || `添加失败（成功 ${ok} 项）`)
  } finally {
    itemSaving.value = false
  }
}
async function saveStandardsAll() {
  stdSaving.value = true
  try {
    await occApi.saveStandards(
      curId.value,
      standards.value.map((s) => ({
        itemCode: s.itemCode,
        itemName: s.itemName,
        dataType: s.dataType,
        sexFlag: s.sexFlag,
        ageLimitFlag: s.ageLimitFlag,
        ageMin: s.ageLimitFlag === '1' ? s.ageMin : '',
        ageMax: s.ageLimitFlag === '1' ? s.ageMax : '',
        resultLow: s.resultLow,
        resultHigh: s.resultHigh,
        kw: s.kw,
        qualitative: s.qualitative,
        occSuggestFlag: Number(s.occSuggestFlag ?? 0),
        diagnoseResult: s.diagnoseResult,
        diagnoseAdvice: s.diagnoseAdvice
      }))
    )
    ElMessage.success('判断标准已保存')
    await loadDetail()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    stdSaving.value = false
  }
}
async function removeStandardRow(row) {
  if (row.id) {
    try {
      await occApi.removeStandard(row.id)
    } catch (e) {
      return ElMessage.error(e?.message || '移除失败')
    }
  }
  standards.value = standards.value.filter((s) => s !== row)
  ElMessage.success('已移除，保存后生效')
}
async function exportStandards() {
  if (!curId.value) return
  try {
    const token = localStorage.getItem('hms_token')
    const base = import.meta.env.VITE_API_BASE || ''
    const res = await fetch(base + occApi.exportStandardsUrl(curId.value), {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    if (!res.ok) throw new Error('导出失败')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `危害因素判断标准-${factor.value?.factorName || '危害因素'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  } catch (e) {
    ElMessage.error(e?.message || '导出失败')
  }
}

/* ============ 复制 / 删除 ============ */
async function copyCurFactor() {
  try {
    await ElMessageBox.confirm(
      `复制「${factor.value?.factorName}」为新危害因素？（关联项目、复检、禁忌疑似、判断标准一并复制）`,
      '复制危害因素',
      { type: 'info', confirmButtonText: '复制', cancelButtonText: '取消' }
    )
    const d = await occApi.copyFactor(curId.value)
    ElMessage.success(`已复制为「${factor.value?.factorName}（副本）」，编码 ${d?.factorCode || ''}`)
    reloadAll()
    drawer.value = false
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error(e?.message || '复制失败')
  }
}
async function removeCurFactor() {
  try {
    await ElMessageBox.confirm(
      `删除危害因素「${factor.value?.factorName}」？其组合项目关联、复检、禁忌疑似、判断标准会一并删除。`,
      '删除确认',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消', confirmButtonClass: 'el-button--danger' }
    )
    await occApi.removeFactor(curId.value)
    ElMessage.success('已删除')
    drawer.value = false
    reloadAll()
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error(e?.message || '删除失败')
  }
}

async function onMust(row, v) {
  try {
    await occApi.toggleMust(row.id, v ? 1 : 0)
    row.mustFlag = v ? 1 : 0
    loadList()
  } catch (e) {
    ElMessage.error(e?.message || '操作失败')
  }
}
async function removeLink(row) {
  try {
    await ElMessageBox.confirm(
      `从「${row.checkCategory}」移除组合项目「${row.comboName || row.comboCode}」？`,
      '移除确认',
      { type: 'warning', confirmButtonText: '移除', cancelButtonText: '取消' }
    )
    await occApi.removeLink(row.id)
    ElMessage.success('已移除')
    await loadDetail()
    loadStat()
    loadList()
  } catch (e) {
    if (e !== 'cancel' && e?.message && !String(e.message).includes('cancel')) ElMessage.error(e?.message || '移除失败')
  }
}
async function copyFromOther(c) {
  const src = OCC_CATS.find((x) => x !== c && (linksByCat.value[x] || []).length)
  if (!src) return ElMessage.warning('其他类别暂无可复制的组合项目')
  try {
    await ElMessageBox.confirm(
      `把「${src}」的 ${linksByCat.value[src].length} 个组合项目复制到「${c}」？（已存在的会自动跳过）`,
      '从其他类别复制',
      { type: 'info', confirmButtonText: '复制', cancelButtonText: '取消' }
    )
    const exist = new Set((linksByCat.value[c] || []).map((l) => l.comboCode))
    let ok = 0
    for (const l of linksByCat.value[src]) {
      if (l.matchType === 'missing' || exist.has(l.comboCode)) continue
      await occApi.addLink({
        factorId: curId.value,
        checkCategory: c,
        comboCode: l.comboCode,
        refName: l.refName,
        matchType: l.matchType || 'manual',
        mustFlag: l.mustFlag ?? 1
      })
      ok++
    }
    ElMessage.success(`已复制 ${ok} 项到「${c}」`)
    cat.value = c
    await loadDetail()
    loadStat()
    loadList()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e?.message || '复制失败')
  }
}

async function saveFactor() {
  if (!String(form.factorName || '').trim()) return ElMessage.warning('危害因素名称不能为空')
  // 把按类别维护的目标疾病 / 关联症状合回两个文本字段（类别全空时保留原值）
  const jt = joinStages(stageTarget)
  const sy = joinStages(stageSym)
  if (jt) form.judgeStd = jt
  if (sy) form.symptoms = sy
  saving.value = true
  try {
    const d = await occApi.save({ ...form })
    ElMessage.success('已保存')
    factor.value.factorName = form.factorName
    factor.value.factorScope = form.factorScope
    factor.value.statusFlag = form.statusFlag
    if (d?.id) curId.value = d.id
    loadList()
    loadTree()
    loadStat()
  } catch (e) {
    ElMessage.error(e?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
function resetForm() {
  if (factor.value) {
    form.factorName = factor.value.factorName
    form.factorScope = factor.value.factorScope
    form.occType = factor.value.occType || ''
    form.onjobCycle = factor.value.onjobCycle
    form.offjobCycle = factor.value.offjobCycle
    form.pinyinCode = factor.value.pinyinCode
    form.sortNo = Number(factor.value.sortNo || 10)
    form.monitorFlag = Number(factor.value.monitorFlag ?? 0)
    form.banDisease = factor.value.banDisease
    form.occDisease = factor.value.occDisease
    form.judgeStd = factor.value.judgeStd
    form.evaluateStd = factor.value.evaluateStd
    form.protect = factor.value.protect
    form.symptoms = factor.value.symptoms
    form.statusFlag = Number(factor.value.statusFlag ?? 1)
    form.remark = factor.value.remark
    fillStages()
  }
}

async function openDiff() {
  diffDlg.value = true
  diffLoading.value = true
  try {
    const d = await occApi.diff()
    diffData.approx = d?.approx || []
    diffData.missing = d?.missing || []
  } catch (e) {
    ElMessage.error(e?.message || '对照加载失败')
  } finally {
    diffLoading.value = false
  }
}

onMounted(() => reloadAll())
</script>

<style scoped lang="scss">
.occ-page { display: flex; flex-direction: column; gap: 12px; height: calc(100vh - 116px); min-height: 520px; }

.occ-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap;
  background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 14px 20px;
}
.occ-head .h-left { min-width: 0; flex: 1 1 auto; }
.occ-head .h-title { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 17px; font-weight: 600; color: #111827; }
.occ-head .h-sub { margin-top: 6px; font-size: 12px; color: #9ca3af; line-height: 1.6; }
.occ-head .h-right { display: flex; gap: 8px; flex: none; }

.occ-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 232px minmax(0, 1fr); gap: 12px; }
.occ-card { background: #fff; border: 1px solid #eceef3; border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; min-height: 0; min-width: 0; }

.card-title { font-size: 13px; font-weight: 600; color: #1f2937; padding-left: 9px; border-left: 3px solid #0f766e; line-height: 1.2; margin-bottom: 12px; }

.tree-list { flex: 1; min-height: 0; overflow: auto; }
.tree-item {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 10px; margin-bottom: 4px; border-radius: 8px; cursor: pointer;
  font-size: 13px; color: #374151; border: 1px solid transparent;
}
.tree-item:hover { background: #f2faf8; }
.tree-item.on { background: #e8f5f2; color: #0f766e; font-weight: 600; border-color: #bfe6de; }
.tree-item .t-count { font-size: 11px; color: #6b7280; background: #f3f4f6; border-radius: 9px; padding: 1px 7px; }
.tree-item.on .t-count { background: #fff; color: #0f766e; }
.tree-foot { margin-top: 10px; font-size: 11px; color: #9ca3af; line-height: 1.6; border-top: 1px dashed #eceef3; padding-top: 8px; }

.list-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.list-toolbar .bar-tip, .pick-bar .bar-tip { margin-left: auto; font-size: 11px; color: #9ca3af; }
.list-table { flex: 1; min-height: 0; }
.pager { display: flex; justify-content: flex-end; padding-top: 10px; }

.code { font-family: Consolas, monospace; font-size: 12px; }
.muted { color: #9ca3af; font-size: 12px; }
.zero { color: #dd4a3a; }
.txt-off { color: #b0b6c1; text-decoration: line-through; }
.miss-tip { color: #c2410c; font-size: 11.5px; }
.miss-num { font-style: normal; color: #c2410c; font-size: 11px; margin-left: 2px; }
.scope-tag { font-size: 11.5px; color: #4b5563; background: #f3f4f6; border-radius: 4px; padding: 1px 6px; }
.cat-chip { display: inline-block; font-size: 10.5px; color: #0f766e; background: #e8f5f2; border-radius: 9px; padding: 1px 6px; margin: 0 4px 2px 0; white-space: nowrap; }

.expand-body { display: flex; flex-direction: column; gap: 10px; padding: 12px 16px 10px; background: #fafbfc; }
.expand-table { width: 100%; }
.expand-tip { font-size: 11.5px; color: #9ca3af; }

.dw { height: 100%; display: flex; flex-direction: column; }
.dw-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 2px 4px 12px; border-bottom: 1px solid #eceef3; }
.dw-name { display: flex; align-items: center; gap: 8px; font-size: 17px; font-weight: 600; color: #111827; flex-wrap: wrap; }
.dw-sub { margin-top: 6px; font-size: 12px; color: #9ca3af; }
.dw-head-r { display: flex; align-items: center; gap: 12px; flex: none; }
.dw-tabs { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.dw-tabs :deep(.el-tabs__content) { flex: 1; min-height: 0; overflow: hidden; }
.dw-tabs :deep(.el-tab-pane) { height: 100%; overflow: auto; box-sizing: border-box; padding-top: 10px; }
.dw-loading { padding: 40px; text-align: center; color: #9ca3af; }

.cat-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.cat-bar-r { display: flex; gap: 8px; }
.cat-note { font-size: 12px; color: #6b7280; background: #f7fbfa; border: 1px solid #e6f2ef; border-radius: 6px; padding: 6px 10px; margin-bottom: 10px; }
.cat-note b { color: #0f766e; }

/* 体检项目配置：本类别判读依据（目标疾病 / 关联症状） */
.stage-tip { margin-bottom: 12px; }
.stage-box { border: 1px solid #e6f2ef; background: #f8fcfb; border-radius: 8px; padding: 9px 12px 11px; margin-bottom: 10px; }
.stage-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.stage-head .stage-title { font-size: 12.5px; font-weight: 600; color: #0f766e; padding-left: 8px; border-left: 3px solid #0f766e; line-height: 1.2; }
.stage-head .stage-sub { flex: 1; min-width: 0; font-size: 11.5px; color: #9ca3af; line-height: 1.5; }
.stage-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.stage-cell { min-width: 0; }
.stage-cell label { display: block; font-size: 12px; color: #6b7280; margin-bottom: 4px; }
.stage-cell :deep(.el-textarea__inner) {
  font-size: 12.5px; line-height: 1.55; overflow-y: hidden;
  field-sizing: content;              /* 支持时由浏览器按内容定高 */
  min-height: 2.2em;                  /* 至少一行，短文本不撑成两行空白 */
}
/* 框外已有「目标疾病／关联症状」标签，框内不再叠一层浮动占位标签（会把第一行正文压住） */
.stage-cell :deep(.el-textarea)::before { display: none !important; }
.stage-cell :deep(.el-textarea__inner)::placeholder { color: #a8abb2 !important; opacity: 1; }
@media (max-width: 900px) { .stage-grid { grid-template-columns: minmax(0, 1fr); } }

.dw-form { padding-right: 6px; }
.sect-title {
  grid-column: 1 / -1; font-size: 12.5px; font-weight: 600; color: #0f766e;
  margin: 4px 0 10px; padding-left: 8px; border-left: 3px solid #0f766e; line-height: 1.2;
}
.sect-title .sub { margin-left: 8px; font-size: 11px; color: #9ca3af; font-weight: 400; }
.fld-tip { margin-left: 8px; font-size: 11px; color: #9ca3af; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18px; }
.form-foot { display: flex; gap: 10px; padding: 4px 0 12px; }
.bar-note { font-size: 11.5px; color: #6b7280; }

/* 复检 / 禁忌与疑似 / 判断标准 */
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.mini-card { border: 1px solid #eceef3; border-radius: 8px; overflow: hidden; min-width: 0; }
.mini-card .mh { display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: #f7f8fa; border-bottom: 1px solid #eceef3; }
.mini-card .mh .t { font-size: 12.5px; font-weight: 600; color: #1f2937; }
.mini-card .mh .c { font-size: 11px; color: #0f766e; background: #e8f5f2; border-radius: 9px; padding: 1px 7px; }
.mini-card .spacer, .mitem .spacer { flex: 1; }
.mlist { max-height: 300px; overflow: auto; padding: 4px 0; }
.mitem { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-bottom: 1px dashed #f0f2f5; }
.mitem:last-child { border-bottom: none; }
.mitem .mn { font-size: 12.5px; color: #374151; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mitem .mc { font-size: 11px; color: #9ca3af; flex: none; }
.empty-tip { padding: 12px; }
.src-note { margin-top: 10px; font-size: 11px; color: #9ca3af; line-height: 1.8; border-top: 1px dashed #eceef3; padding-top: 8px; }

.std-wrap { overflow-x: auto; }
.std-wrap :deep(.el-table) { min-width: 1380px; }
.range-cell { display: flex; align-items: center; gap: 3px; }
.range-cell .sep { color: #c0c6cf; font-size: 11px; }

.diff-sec { margin-bottom: 14px; }
.diff-title { font-size: 12.5px; font-weight: 600; color: #1f2937; margin-bottom: 6px; }
.mb10 { margin-bottom: 10px; }
.pick-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }

:deep(.el-table) { font-size: 12.5px; --el-table-border-color: #eef0f4; --el-table-header-bg-color: #f7f8fa; }
:deep(.el-table th.el-table__cell) { background: #f7f8fa !important; color: #4b5563; font-weight: 600; }
:deep(.el-table .cell) { font-size: 12px; }
:deep(.el-table .row-empty td) { color: #6b7280; }

/* 窄屏：分类树横排到顶部，列表吃满宽度 */
@media (max-width: 1080px) {
  .occ-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .occ-tree { padding-bottom: 10px; }
  .tree-list { display: flex; gap: 6px; overflow-x: auto; flex: none; }
  .tree-item { flex: none; margin-bottom: 0; }
  .tree-foot { display: none; }
}
</style>
