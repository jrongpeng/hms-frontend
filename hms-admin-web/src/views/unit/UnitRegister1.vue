<template>
  <div class="ur1"><div class="stats">
      <div>
        <label>合作单位</label>
        <b>{{ units.length }}<small>家</small></b>
        <i>草稿 <em class="w">{{ draftCount }}</em></i>
      </div>
      <div>
        <label>在册人员</label>
        <b>{{ fmtNum(totalPeople) }}<small>人</small></b>
        <i>合同 {{ totalContracts }} 份</i>
      </div>
      <div>
        <label>已完成体检</label>
        <b>{{ fmtNum(totalExamined) }}<small>人</small></b>
        <i>完成率 <em>{{ finishRate }}%</em></i>
      </div>
      <div>
        <label>待结算金额</label>
        <b class="money">{{ money(totalPending) }}</b>
        <i><em class="w">{{ pendingUnits }} 家</em> 待收</i>
      </div>
    </div>

    <div class="body">
      <section class="tablecard">
        <div class="filterbar">
          <div class="search">
            <span class="sicon">⌕</span>
            <input ref="qInput" v-model="q" placeholder="单位名称 / 编码 / 联系人" autocomplete="off" />
          </div>
          <select v-model="typeFilter" class="sel">
            <option value="全部">单位类型：全部</option>
            <option>单位</option>
            <option>团体</option>
          </select>
          <select v-model="settleFilter" class="sel">
            <option value="全部">结算状态：全部</option>
            <option value="待结算">待结算</option>
            <option value="已结清">已结清</option>
          </select>
          <label class="cklabel"><input v-model="showHidden" type="checkbox" /> 显示隐藏单位</label>
          <span class="spacer"></span>
          <span class="cnt">共 <b>{{ filtered.length }}</b> 家 · 待结算 <b>{{ money(sumPending) }}</b></span>
        </div>

        <div class="tablewrap">
          <table class="main">
            <thead>
              <tr>
                <th style="width:248px">单位</th>
                <th style="width:88px">类型</th>
                <th style="width:80px">地区</th>
                <th style="width:136px">联系人</th>
                <th class="num" style="width:62px">在册</th>
                <th style="width:108px">体检完成</th>
                <th class="num" style="width:70px">合同</th>
                <th class="num" style="width:116px">待结算</th>
                <th style="width:88px">建档状态</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="u in filtered" :key="u.id">
                <tr class="row" :class="{ sel: selId === u.id, open: openId === u.id }" @click="toggleRow(u)">
                  <td>
                    <div class="unitcell">
                      <span class="caret">▶</span>
                      <div class="ava">{{ (u.name || '·').slice(0, 1) }}</div>
                      <div class="tx">
                        <b>{{ u.name }}</b>
                        <span>{{ u.code }}{{ u.hidden ? ' · 已隐藏' : '' }} · 建档 {{ u.created || '—' }}</span>
                      </div>
                    </div>
                  </td>
                  <td><span class="chip">{{ u.type }}</span></td>
                  <td class="muted">{{ u.area || '—' }}</td>
                  <td>
                    <span class="ink">{{ u.contact || '—' }}</span><br />
                    <span class="sub2">{{ u.phone || '—' }}</span>
                  </td>
                  <td class="num">{{ u.people || 0 }}</td>
                  <td>
                    <div class="rate">{{ u.examined || 0 }} 人 · {{ rateOf(u) }}%</div>
                    <div class="mini" :class="{ low: rateOf(u) < 70 }"><i :style="{ width: rateOf(u) + '%' }"></i></div>
                  </td>
                  <td class="num">
                    {{ activeContracts(u) }}<span class="dim"> / {{ u.contracts.length }}</span>
                  </td>
                  <td class="num" :class="u.pending ? 'strong' : 'muted'">{{ u.pending ? money(u.pending) : '—' }}</td>
                  <td>
                    <span v-if="u.submitted" class="chip green">已建档</span>
                    <span v-else class="chip amber">草稿</span>
                  </td>
                </tr>
                <tr v-if="openId === u.id" class="subrow">
                  <td colspan="9">
                    <div class="sub">
                      <div class="sub-head">
                        <div class="subtabs">
                          <button v-for="t in subTabs(u)" :key="t.k" :class="{ on: subTab === t.k }" @click="subTab = t.k">
                            {{ t.label }}<span class="n">{{ t.n }}</span>
                          </button>
                        </div>
                        <div class="sub-sum">
                          <span>在册<b>{{ u.people || 0 }}</b></span>
                          <span>已检<b>{{ u.examined || 0 }}</b></span>
                          <span>有效合同<b>{{ activeContracts(u) }}</b> 份</span>
                          <span>待结算<b class="warn">{{ money(u.pending) }}</b></span>
                        </div>
                      </div>

                      <div class="sub-body">
                        <!-- 合同 -->
                        <template v-if="subTab === 'contracts'">
                          <div v-if="u.contracts.length" class="pick-note">
                            名单导入合同：<b>{{ importContract(u)?.name || '未选择' }}</b>
                            <span v-if="u.contracts.length > 1">· 该单位有 {{ u.contracts.length }} 份合同，点行切换，选中行底色加深</span>
                          </div>
                          <table v-if="u.contracts.length" class="sub-tb">
                            <thead>
                              <tr>
                                <th class="pickcol"></th>
                                <th>合同名称 / 编号</th>
                                <th>体检类型</th>
                                <th>合同期</th>
                                <th class="num">人数</th>
                                <th class="num">合同金额</th>
                                <th class="num">已收</th>
                                <th>状态</th>
                                <th class="opth">操作</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr v-for="c in u.contracts" :key="c.no" class="ctrow"
                                :class="{ 'row-pick': contractKey(importContract(u)) === contractKey(c) }" @click="pickContract(u, c)">
                                <td class="pickcol"><span class="rdot" :class="{ on: contractKey(importContract(u)) === contractKey(c) }"></span></td>
                                <td class="strong">
                                  {{ c.name }}
                                  <div class="sub2">{{ c.no }}</div>
                                </td>
                                <td class="muted">{{ c.type }}</td>
                                <td class="muted small">{{ c.from }} ~ {{ c.to }}</td>
                                <td class="num">{{ c.people || 0 }}</td>
                                <td class="num strong">{{ money(c.amount) }}</td>
                                <td class="num">{{ money(c.settled) }}</td>
                                <td><span class="chip" :class="chipOf(c.status)">{{ c.status }}</span></td>
                                <td class="opcell">
                                  <button class="lnk" @click="openSettle(c)">结算</button>
                                  <button class="lnk" @click="openPkgMgr(c)">套餐</button>
                                  <button class="lnk" @click="openContract(c)">修改</button>
                                  <button class="lnk danger" @click="delContract(c)">删除</button>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                          <div v-else class="sub-empty">该单位还没有合同，点右侧「新增合同」开始建档</div>
                        </template>

                        <!-- 人员名单 -->
                        <template v-else-if="subTab === 'roster'">
                          <div class="pick-note">
                            当前合同：<b>{{ importContract(u)?.name || '未选择' }}</b>
                            <span class="muted">（该合同名单 {{ rosterByContract(u).length }} 人）</span>
                            <template v-if="(u.contracts || []).length > 1">
                              <span class="muted">· 切换合同：</span>
                              <select class="ctsel" :value="contractKey(importContract(u))"
                                @change="pickContract(u, (u.contracts || []).find(c => contractKey(c) === $event.target.value))">
                                <option v-for="c in u.contracts" :key="c.no" :value="contractKey(c)">
                                  {{ c.no }} · {{ c.people || 0 }} 人
                                </option>
                              </select>
                            </template>
                          </div>
                          <table v-if="rosterByContract(u).length" class="sub-tb pr">
                            <thead>
                              <tr>
                                <th class="ckth" style="width:30px">
                                  <input type="checkbox" :checked="allDelPicked(u)" :disabled="!delCandidate(u).length"
                                    :title="delCandidate(u).length ? '全选可删除的人（还没出体检单）' : '没有可删除的人'" @change="toggleDelAll(u, $event)" />
                                </th>
                                <th class="num" style="width:34px">#</th>
                                <th>姓名</th>
                                <th style="min-width:0">体检号</th>
                                <th style="min-width:0">身份证号</th>
                                <th>性别 / 年龄</th>
                                <th>部门</th>
                                <th>合同</th>
                                <th>套餐</th>
                                <th>体检状态</th>
                                <th>手机号</th>
                                <th class="opth" style="width:92px">操作</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr v-for="(r, i) in rosterByContract(u)" :key="r.rosterId || i" :class="{ 'row-del': isDelPicked(r.rosterId) }">
                                <td class="cktd">
                                  <input v-if="canDeleteRoster(r)" type="checkbox" :checked="isDelPicked(r.rosterId)" @change="toggleDelPick(r, $event)" />
                                  <span v-else class="ckph" :title="delReason(r)">·</span>
                                </td>
                                <td class="num dim2">{{ i + 1 }}</td>
                                <td class="strong">{{ r.name }}</td>
                                <td class="idno">{{ r.no || '—' }}</td>
                                <td class="idno">{{ r.idCard || '—' }}</td>
                                <td class="muted">{{ r.sex }} / {{ r.age }}</td>
                                <td>{{ r.dept }}</td>
                                <td class="muted small">
                                  <span v-if="r.contractNo" :title="r.contractName">{{ r.contractNo }}</span>
                                  <span v-else-if="r.contractName" :title="r.contractName">{{ r.contractName }}</span>
                                  <span v-else class="chip amber">未挂合同</span>
                                </td>
                                <td>
                                  <span v-if="r.pkg === '未分配'" class="chip amber">未分配</span>
                                  <span v-else>{{ r.pkg }}</span>
                                </td>
                                <td><span class="chip" :class="chipOf(r.status)">{{ r.status }}</span></td>
                                <td class="muted">{{ r.phone }}</td>
                                <td class="opcell">
                                  <button class="lnk" @click="openPerson(r)">档案</button>
                                  <button v-if="canDeleteRoster(r)" class="lnk danger" @click="deleteRoster(u, [r])">删除</button>
                                  <span v-else class="lnk dis" :title="delReason(r)">删除</span>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                          <div v-else class="sub-empty">
                            该合同下还没有人员名单（合同 {{ importContract(u)?.no || '—' }}）·
                            <button class="lnk" @click="openImport">导入名单</button>
                          </div>
                          <div class="subfoot">
                            共 {{ rosterByContract(u).length }} 人
                            <template v-if="delPickedCount">
                              · 已选 <b>{{ delPickedCount }}</b> 人
                              <button class="lnk danger" @click="deleteRoster(u, rosterByContract(u).filter(r => isDelPicked(r.rosterId)))">删除选中</button>
                              <button class="lnk" @click="clearDelPick">取消选择</button>
                            </template>
                            · 名单导入即生成体检号并置「登记」，还没出体检单的人可删，已出体检单 / 已体检的只能作废 ·
                            <button class="lnk" @click="goRoster(u)">导入名单</button>
                          </div>
                        </template>

                        <!-- 收款记录 -->
                        <template v-else>
                          <table v-if="u.records.length" class="sub-tb">
                            <thead>
                              <tr>
                                <th>到账日期</th>
                                <th>收款单号</th>
                                <th>收款方式</th>
                                <th class="num">金额</th>
                                <th>经办人</th>
                                <th>备注</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr v-for="r in u.records" :key="r.no">
                                <td class="muted">{{ r.date }}</td>
                                <td class="strong">{{ r.no }}</td>
                                <td>{{ r.way }}</td>
                                <td class="num strong">{{ money(r.amount) }}</td>
                                <td class="muted">{{ r.op }}</td>
                                <td class="muted">{{ r.note }}</td>
                              </tr>
                            </tbody>
                          </table>
                          <div v-else class="sub-empty">暂无收款记录</div>
                        </template>
                      </div>
                    </div>
                  </td>
                </tr>
              </template>
              <tr v-if="!filtered.length">
                <td colspan="9" class="empty-row">没有匹配的单位</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pager">
          <span>共 {{ filtered.length }} 条</span>
          <span class="spacer"></span>
          <span>每页</span>
          <select><option>50</option><option>100</option><option>500</option></select>
          <button class="on">1</button>
          <button>›</button>
        </div>
      </section>

      <aside class="dock">
        <div class="who">
          <label>当前单位</label>
          <b>{{ current?.name || '未选择单位' }}</b>
          <span v-if="current">
            <span class="chip" :class="current.submitted ? 'green' : 'amber'">{{ current.submitted ? '已建档' : '草稿' }}</span>
            <span class="chip">{{ current.contracts.length }} 合同</span>
          </span>
          <span v-else class="chip">请先选择</span>
        </div>

        <div class="dgroup">新 建</div>
        <button class="dbtn pri" title="新增单位" @click="openUnit"><span class="ico">＋</span><span>新增单位</span></button>
        <button class="dbtn" :disabled="!current" :title="current ? '修改单位' : '修改单位（请先选择单位）'" @click="openUnitEdit">
          <span class="ico">✎</span><span>修改单位</span>
        </button>
        <button class="dbtn" :disabled="!current" :title="current ? '新增合同' : '新增合同（请先选择单位）'" @click="openContract()">
          <span class="ico">▤</span><span>新增合同</span>
        </button>
        <button class="dbtn" :disabled="!current" :title="current ? '导入人员名单' : '导入人员名单（请先选择单位）'" @click="openImport">
          <span class="ico">⇪</span><span>导入名单</span>
        </button>

        <div class="dsep"></div>
        <div class="dgroup">办 理</div>
        <button class="dbtn" :disabled="!current" title="单位套餐分配" @click="openAssign">
          <span class="ico">◎</span><span>套餐分配</span>
        </button>
        <button class="dbtn" :disabled="!current" title="合同结算" @click="openSettle()">
          <span class="ico">▭</span><span>合同结算</span>
        </button>
        <button class="dbtn" :disabled="!current" title="生成结算单" @click="makeBill">
          <span class="ico">▦</span><span>结算单</span>
        </button>

        <div class="dsep"></div>
        <div class="dgroup">输 出</div>
        <button class="dbtn" title="导出单位台账" @click="exportLedger"><span class="ico">⇩</span><span>导出台账</span></button>
        <button class="dbtn" :disabled="!current" title="打印单位档案" @click="printUnit"><span class="ico">⎙</span><span>打印档案</span></button>
        <button class="dbtn" title="刷新" @click="reload"><span class="ico">↻</span><span>刷新</span></button>

        <div class="dnote">先选单位<br />再点操作</div>
      </aside>
    </div>

    <!-- 抽屉 -->
    <div class="mask" :class="{ on: !!drawer }" @click="closeDrawer"></div>
    <aside class="drawer" :class="{ on: !!drawer, wide: drawer === 'pkg', imp: drawer === 'import', 'imp-occ': drawer === 'import' && impIsOcc, unit: drawer === 'unit', ct: drawer === 'contract' }">
      <div class="dh">
        <div class="dh-tx">
          <h3>{{ dTitle }}<em v-if="dTitleExtra" class="dh-extra">{{ dTitleExtra }}</em></h3>
          <p>{{ dSub }}</p>
        </div>
        <button class="x" @click="closeDrawer">✕</button>
      </div>

      <div class="db" :class="{ 'db-fill': drawer === 'pkg' && pkgPicking }" @input="onFieldEdit" @change="onFieldEdit">
        <!-- 新增 / 编辑单位：按老系统「单位档案」窗体排（两列，左列主体/地址、右列类型/联系/扩展） -->
        <template v-if="drawer === 'unit'">
          <div class="form u2">
            <div class="f" data-k="u.name"><label>单位名称<i>*</i></label><input v-model="unitForm.name" placeholder="请输入单位名称" /></div>
            <div class="f"><label>法人姓名</label><input v-model="unitForm.legal" placeholder="法人姓名" /></div>

            <div class="f" data-k="u.legalIdCard"><label>法人证件号</label><input v-model="unitForm.legalIdCard" maxlength="18" placeholder="身份证号 18 位" /></div>
            <div class="f" data-k="u.type"><label>单位类型<i>*</i></label>
              <select v-model="unitForm.type"><option>单位</option><option>团体</option></select>
            </div>

            <div class="f wide" data-k="u.credit">
              <label>社会信用代码<i>*</i></label>
              <div class="inl">
                <input v-model="unitForm.credit" maxlength="18" placeholder="18 位统一社会信用代码" />
                <button type="button" class="minibtn blue" title="按信用代码查本系统是否已建档" @click="creditCheck">⌕</button>
                <button type="button" class="minibtn green" title="校验并规范化（GB 32100 校验位）" @click="creditNormalize">＋</button>
              </div>
            </div>

            <div class="f"><label>组织结构编码</label><input v-model="unitForm.orgCode" placeholder="集团 / 组织结构编码" /></div>
            <div class="f" data-k="u.area"><label>所在区名称</label>
              <div class="inl">
                <input v-model="unitForm.area" placeholder="如：芙蓉区" />
                <button type="button" class="minibtn plain" title="从区域字典 / 已有单位带入" @click="pickArea">＋</button>
              </div>
            </div>

            <div class="f" data-k="u.areaCode"><label>所在区编码</label><input v-model="unitForm.areaCode" maxlength="6" placeholder="6 位行政区划编码" /></div>
            <div class="f"><label>联系人</label><input v-model="unitForm.contact" placeholder="联系人姓名" /></div>

            <div class="f" data-k="u.phone"><label>联系电话</label><input v-model="unitForm.phone" maxlength="13" placeholder="手机或固话" /></div>
            <div class="f"><label>介绍人</label><input v-model="unitForm.introducer" placeholder="介绍人姓名" /></div>

            <div class="f" data-k="u.introPhone"><label>介绍人电话</label><input v-model="unitForm.introducerPhone" maxlength="13" /></div>
            <div class="f" data-k="u.industry"><label>行业类别</label>
              <div class="inl">
                <input v-model="unitForm.industry" placeholder="点右侧 ＋ 从行业类别字典选（GB/T4754 门类/小类）" />
                <button type="button" class="minibtn plain" title="从行业类别字典（sys_unit_dict）选择" @click="pickIndustry('unit')">＋</button>
              </div>
            </div>

            <div class="f"><label>经济类型</label>
              <select v-model="unitForm.economicType">
                <option value="">请选择</option>
                <option v-for="t in economicOptions" :key="t">{{ t }}</option>
                <option v-if="unitForm.economicType && !economicOptions.includes(unitForm.economicType)" :value="unitForm.economicType">{{ unitForm.economicType }}</option>
              </select>
            </div>
            <div class="f"><label>企业规模</label>
              <select v-model="unitForm.scale">
                <option value="">请选择</option>
                <option v-for="t in scaleOptions" :key="t">{{ t }}</option>
                <option v-if="unitForm.scale && !scaleOptions.includes(unitForm.scale)" :value="unitForm.scale">{{ unitForm.scale }}</option>
              </select>
            </div>

            <div class="f" data-k="u.email"><label>电子邮箱</label><input v-model="unitForm.email" maxlength="60" /></div>
            <div class="f" data-k="u.postCode"><label>邮政编码</label><input v-model="unitForm.postCode" maxlength="6" /></div>

            <div class="f"><label>传真</label><input v-model="unitForm.fax" maxlength="30" /></div>
            <div class="f"><label>是否隐藏</label>
              <select v-model="unitForm.hideFlagName"><option>非隐藏</option><option>隐藏</option></select>
            </div>

            <div class="f"><label>备注</label><input v-model="unitForm.remark" placeholder="如体检批次要求、特殊约定" /></div>
            <div class="f"><label>报告识别号</label><input v-model="unitForm.reportNo" maxlength="50" placeholder="团体报告抬头识别号" /></div>

            <div class="f"><label>单位地址</label><textarea v-model="unitForm.addr" rows="2" placeholder="省市区 + 门牌" /></div>
          </div>
        </template>

        <!-- 新增 / 编辑合同：按「单位合同信息」四段式排（主体与体检类型 / 期限与金额 / 人数统计 / 银行信息与备注） -->
        <template v-else-if="drawer === 'contract'">
          <!-- 顶部摘要：金额与人数口径 -->
          <div class="ct-kpi">
            <div><span>合同总金额</span><b class="brand">{{ money(numOf(contractForm.amount)) }}</b></div>
            <div><span>预付额</span><b>{{ money(numOf(contractForm.prepayAmount)) }}</b></div>
            <div><span>意向总价</span><b>{{ money(numOf(contractForm.intentAmount)) }}</b></div>
            <div><span>职工 / 接害</span><b>{{ numOf(contractForm.staffTotal) }} / {{ numOf(contractForm.hazardTotal) }}</b></div>
          </div>
          <div class="ct-meta">
            <span class="mi">合同编号 <b>{{ contractForm.no || '保存后自动生成' }}</b></span>
            <span class="mi">合同状态
              <select v-model="contractForm.status"><option>执行中</option><option>待结算</option><option>已结束</option></select>
            </span>
            <span class="mi">约定人数 <b>{{ contractPeopleAuto }}</b><i>取该合同名下名单人数</i></span>
          </div>

          <div class="form u3 ct">
            <div class="sec-b">单位合同信息</div>

            <div class="sec-h"><i></i>主体与体检类型</div>
            <div class="f full" data-k="c.name"><label>单位合同名称<i>*</i></label><input v-model="contractForm.name" placeholder="单位名称 + 年份 + 体检" /></div>
            <div class="f"><label>体检类别</label>
              <select v-model="contractForm.type"><option v-for="t in CT_EXAM_TYPES" :key="t">{{ t }}</option></select>
            </div>
            <div class="f" data-k="c.isEmployer"><label>是否用工单位<i>*</i></label><select v-model="contractForm.isEmployer"><option>是</option><option>否</option></select></div>
            <div class="f" data-k="c.payAfter"><label>是否付费后体检<i>*</i></label><select v-model="contractForm.payAfter"><option>是</option><option>否</option></select></div>
            <div class="f" data-k="c.activeMonitor"><label>是否主动监测<i>*</i></label><select v-model="contractForm.activeMonitor"><option>是</option><option>否</option></select></div>
            <div class="f" data-k="c.quotaSettle"><label>是否定额结算<i>*</i></label><select v-model="contractForm.quotaSettle"><option>是</option><option>否</option></select></div>
            <div class="f"><label>是否放射体检</label><select v-model="contractForm.radioExam"><option>是</option><option>否</option></select></div>

            <div class="sec-h"><i></i>期限与金额<span class="sh-sub">日期按合同起止，金额随录入实时合计</span></div>
            <div class="f" data-k="c.from"><label>开始日期<i>*</i></label><input v-model="contractForm.from" type="date" /></div>
            <div class="f" data-k="c.to"><label>结束日期<i>*</i></label><input v-model="contractForm.to" type="date" /></div>
            <div class="f"><label>合同总金额（元）</label><input v-model="contractForm.amount" inputmode="decimal" placeholder="按套餐自动计算" @input="onAmountInput" />
              <span class="tip">自动：套餐协议价 × 套餐人数<a v-if="amountManual" class="lnk" @click.prevent="resetAmount">恢复自动</a></span>
            </div>
            <div class="f"><label>意向总价（元）</label><input v-model="contractForm.intentAmount" inputmode="decimal" placeholder="0" /></div>
            <div class="f"><label>预付额（元）</label><input v-model="contractForm.prepayAmount" inputmode="decimal" placeholder="0" /></div>
            <div class="f" data-k="c.overRate"><label>超额比例（%）</label><input v-model="contractForm.overRate" inputmode="decimal" placeholder="0" /></div>

            <div class="sec-h"><i></i>人数统计<span class="sh-sub">女职工不超过职工总人数，接害人数按合同报备口径</span></div>
            <div class="f" data-k="c.staffTotal"><label>职工总人数</label><input v-model="contractForm.staffTotal" inputmode="numeric" /></div>
            <div class="f" data-k="c.staffFemale"><label>职工女总人数</label><input v-model="contractForm.staffFemale" inputmode="numeric" /></div>
            <div class="f"><label>生产总人数</label><input v-model="contractForm.produceTotal" inputmode="numeric" /></div>
            <div class="f"><label>生产职工女总人数</label><input v-model="contractForm.produceFemale" inputmode="numeric" /></div>
            <div class="f" data-k="c.hazardTotal"><label>接害总人数</label><input v-model="contractForm.hazardTotal" inputmode="numeric" /></div>
            <div class="f" data-k="c.hazardFemale"><label>接害女职工人数</label><input v-model="contractForm.hazardFemale" inputmode="numeric" /></div>
            <div class="f"><label>外委人员数</label><input v-model="contractForm.outsourceCount" inputmode="numeric" /></div>

            <div class="sec-h"><i></i>银行信息与备注</div>
            <div class="f"><label>开户银行卡号</label><input v-model="contractForm.bankCard" placeholder="对公收款账号" /></div>
            <div class="f"><label>开户银行名称</label><input v-model="contractForm.bankName" placeholder="如：中国工商银行长沙芙蓉支行" /></div>
            <div class="f"><label>特殊要求</label><input v-model="contractForm.specialReq" placeholder="如：报告需加盖职业健康检查专用章" /></div>
            <div class="f full"><label>备注</label><input v-model="contractForm.remark" placeholder="如：含女职工专项等" /></div>

            <div class="sec-b">单位信息</div>
            <div class="sec-h"><i></i>主体信息</div>
            <div class="f full" data-k="u.name"><label>单位名称<i>*</i></label><input v-model="ctUnit.name" placeholder="用工主体全称" /></div>
            <div class="f"><label>单位类型</label><select v-model="ctUnit.type"><option>团体</option><option>单位</option><option>机关事业</option><option v-if="ctUnit.type && !['团体','单位','机关事业'].includes(ctUnit.type)" :value="ctUnit.type">{{ ctUnit.type }}</option></select></div>
            <div class="f"><label>法人姓名</label><input v-model="ctUnit.legal" /></div>
            <div class="f" data-k="u.credit"><label>社会信用代码</label><input v-model="ctUnit.credit" maxlength="18" /></div>
            <div class="f"><label>组织机构编码</label><input v-model="ctUnit.orgCode" /></div>
            <div class="f" data-k="u.industry"><label>行业类别<i v-if="ctIsOcc">*</i></label>
              <div class="inl">
                <input v-model="ctUnit.industry" placeholder="点右侧 ＋ 从行业类别字典选" />
                <button type="button" class="minibtn plain" title="从行业类别字典（sys_unit_dict）选择" @click="pickIndustry('contract')">＋</button>
              </div>
            </div>
            <div class="f" data-k="u.economicType"><label>经济类型<i v-if="ctIsOcc">*</i></label><select v-model="ctUnit.economicType"><option value="" disabled>请选择</option><option v-for="t in economicPickOptions" :key="t">{{ t }}</option><option v-if="ctUnit.economicType && !economicPickOptions.includes(ctUnit.economicType)" :value="ctUnit.economicType">{{ ctUnit.economicType }}</option></select></div>
            <div class="f" data-k="u.scale"><label>企业规模<i v-if="ctIsOcc">*</i></label><select v-model="ctUnit.scale"><option value="" disabled>请选择</option><option v-for="t in scalePickOptions" :key="t">{{ t }}</option><option v-if="ctUnit.scale && !scalePickOptions.includes(ctUnit.scale)" :value="ctUnit.scale">{{ ctUnit.scale }}</option></select></div>

            <div class="sec-h"><i></i>联系人与联系方式</div>
            <div class="f" data-k="u.contact"><label>联系人<i v-if="ctIsOcc">*</i></label><input v-model="ctUnit.contact" /></div>
            <div class="f" data-k="u.phone"><label>联系电话<i v-if="ctIsOcc">*</i></label><input v-model="ctUnit.phone" maxlength="13" /></div>
            <div class="f"><label>介绍人</label><input v-model="ctUnit.introducer" /></div>
            <div class="f" data-k="u.introPhone"><label>介绍人电话</label><input v-model="ctUnit.introducerPhone" maxlength="13" /></div>
            <div class="f" data-k="u.email"><label>电子邮箱</label><input v-model="ctUnit.email" /></div>
            <div class="f"><label>传真</label><input v-model="ctUnit.fax" /></div>

            <div class="sec-h"><i></i>所在区与地址</div>
            <div class="f" data-k="u.area"><label>所在区名称<i v-if="ctIsOcc">*</i></label><input v-model="ctUnit.area" placeholder="如：芙蓉区" /></div>
            <div class="f" data-k="u.areaCode"><label>所在区编码<i v-if="ctIsOcc">*</i></label><input v-model="ctUnit.areaCode" maxlength="6" placeholder="如：430102" /></div>
            <div class="f" data-k="u.postCode"><label>邮政编码<i v-if="ctIsOcc">*</i></label><input v-model="ctUnit.postCode" maxlength="6" /></div>
            <div class="f full" data-k="u.addr"><label>单位地址<i v-if="ctIsOcc">*</i></label><input v-model="ctUnit.addr" placeholder="省市区 + 门牌" /></div>
            <div class="f full"><label>单位备注</label><input v-model="ctUnit.remark" placeholder="如体检批次要求、特殊约定" /></div>
          </div>
        </template>

        <!-- 导入名单 -->
        <template v-else-if="drawer === 'import'">
          <div class="imp-ct">
            <span class="lab">导入到合同</span>
            <template v-if="(current?.contracts || []).length">
              <button v-for="c in current.contracts" :key="c.no" class="ct"
                :class="{ on: contractKey(importContract(current)) === contractKey(c) }" @click="pickContract(current, c)">
                <b>{{ c.name }}</b>
                <em>{{ c.no }} · {{ c.status }}{{ c.people ? ` · ${c.people} 人` : '' }}</em>
              </button>
            </template>
            <span v-else class="muted">该单位还没有合同，导入的名单不会挂合同</span>
          </div>
          <!-- 选中合同 → 直接看这份合同已经导入的人员 -->
          <div v-if="importContract(current)" class="imp-roster">
            <div class="ir-head">
              <b>该合同已导入人员</b>
              <span class="muted">{{ impRosterTotal }} 人<template v-if="impRosterTotal > impRoster.length">，显示前 {{ impRoster.length }} 人</template></span>
              <span v-if="impIsOcc" class="muted">· 组合项目按「体检阶段 + 危害因素」自动匹配</span>
              <span class="sp"></span>
              <button class="lnk" @click="loadImpRoster">刷新</button>
            </div>
            <div v-if="impRosterLoading" class="ir-empty">名单加载中…</div>
            <div v-else-if="impRoster.length" class="ir-scroll">
              <table class="mini-tb imp-rt" :class="{ occ: impIsOcc }">
                <thead>
                  <tr>
                    <th>姓名</th><th>身份证号</th><th>部门</th><th>手机号</th>
                    <template v-if="impIsOcc"><th>工种</th><th>职业病危害因素</th><th>接害工龄(年)</th><th>体检阶段</th><th>自动匹配组合项目</th></template>
                    <th>套餐</th><th>状态</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in impRoster" :key="p.rosterId || p.idCard || p.personName">
                    <td class="strong">{{ p.personName }}</td>
                    <td class="idno">{{ p.idCard || '—' }}</td>
                    <td>{{ p.department || '未分组' }}</td>
                    <td class="muted">{{ p.phone || '—' }}</td>
                    <template v-if="impIsOcc">
                      <td>{{ p.workType || '—' }}</td>
                      <td>{{ p.hazardFactors || '—' }}</td>
                      <td>{{ p.exposureYears == null || p.exposureYears === '' ? '—' : p.exposureYears }}</td>
                      <td>{{ p.examStage || '—' }}</td>
                      <td class="occ-auto" :title="p.occComboNames || '导入时没匹配到组合项目，请检查危害因素名称'">{{ p.occComboNames || '—' }}</td>
                    </template>
                    <td :title="p.comboName || ''">{{ p.comboName || '未分配' }}</td>
                    <td><span class="chip">{{ p.rosterStatusName || '待登记' }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="ir-empty">这份合同下还没有导入人员，选文件导入后这里会立刻出现。</div>
          </div>
          <!-- 未自动分配套餐：把没匹配上组合项目 / 套餐为空的人单独摊开，并写明原因 -->
          <div v-if="importContract(current)" class="imp-un" :class="{ 'is-ok': !impUnLoading && !impUnTotal }">
            <div class="iu-head">
              <b>未自动分配套餐</b>
              <span v-if="impUnLoading" class="chip">查询中…</span>
              <template v-else-if="impUnTotal">
                <span class="chip amber">{{ impUnTotal }} 人</span>
                <span class="muted">下面是套餐为空的人员和没自动分配上的原因</span>
              </template>
              <span v-else class="chip green">本合同人员都已分配套餐</span>
              <span class="sp"></span>
              <button v-if="impUnTotal" class="lnk" @click="openAssign">去分配套餐</button>
            </div>
            <div v-if="!impUnLoading && impUnTotal" class="iu-scroll">
              <table class="mini-tb imp-ut" :class="{ occ: impIsOcc }">
                <thead>
                  <tr>
                    <th>姓名</th><th>身份证号</th><th>部门</th>
                    <template v-if="impIsOcc"><th>工种</th><th>职业病危害因素</th><th>接害工龄(年)</th><th>体检阶段</th></template>
                    <th class="iu-rsn-col">未自动分配套餐原因</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in impUn" :key="p.rosterId">
                    <td class="strong">{{ p.personName }}</td>
                    <td class="idno">{{ p.idCard || '—' }}</td>
                    <td :title="p.department || ''">{{ p.department || '未分组' }}</td>
                    <template v-if="impIsOcc">
                      <td>{{ p.workType || '—' }}</td>
                      <td :title="p.hazardFactors || ''">{{ p.hazardFactors || '—' }}</td>
                      <td>{{ p.exposureYears == null || p.exposureYears === '' ? '—' : p.exposureYears }}</td>
                      <td>{{ p.examStage || '—' }}</td>
                    </template>
                    <td class="iu-rsn">{{ p.reason }}</td>
                    <td class="iu-op"><button class="lnk" @click="openAssignFor(p)">分配</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="drop" @dragover.prevent @drop.prevent="onDropFile" :class="{ busy: impParsing }">
            <b>{{ impParsing ? '正在读取名单…' : '拖入文件或点击选择' }}</b>
            <template v-if="!impParsing">.xlsx / .xls / .csv，最大 10 MB</template>
            <div class="mt9">
              <button class="btn sm" :disabled="impParsing" @click="pickFile">选择文件</button>
              <button class="btn sm" :disabled="impParsing" @click="downloadTpl">下载模板</button>
              <input ref="fileInput" type="file" accept=".xlsx,.xls,.csv" style="display:none" @change="onFile" />
            </div>
            <div v-if="importFile && !impParsing" class="mt9 muted">{{ importFile }} · 已解析 {{ importRows.length }} 行</div>
          </div>
          <!-- 读取名单进度条：读文件 → 解析表格 → 逐行按映射取值校验 → 职业病组合项目预匹配 -->
          <div v-if="impParsing" class="imp-prog">
            <div class="ip-h">
              <b>{{ impStepText || '正在读取…' }}</b>
              <span class="ip-stat">{{ impStat }}</span>
              <span class="sp"></span>
              <em class="ip-pct">{{ impPct }}%</em>
            </div>
            <el-progress :percentage="impPct" :stroke-width="8" :show-text="false" :duration="3"
              :color="impPct >= 100 ? '#0e9f6e' : '#0f766e'" />
            <div class="ip-tip">大文件逐行校验会慢一点，请稍等，不要关闭抽屉</div>
          </div>
          <div v-if="importRows.length" class="imp-sum">
            <span>共 <b>{{ importRows.length }}</b> 行</span>
            <span class="ok">可导入 <b>{{ importValidCount }}</b> 行</span>
            <span v-if="importBadCount" class="bad">有问题 <b>{{ importBadCount }}</b> 行（已标红），可直接在下面表里改，改对即转有效</span>
          </div>
          <!-- 预览表行内输入框不注入全站「×」清空按钮（几千个格子会造成卡顿，也会盖住数字） -->
          <div v-if="importRows.length" class="imp-wrap hms-no-clr">
            <table class="mini-tb imp-edit" :class="{ occ: impIsOcc }">
              <thead>
                <tr>
                  <th>姓名</th><th>身份证号</th><th>部门</th><th>手机号</th>
                  <template v-if="impIsOcc"><th>工种</th><th>职业病危害因素</th><th>接害工龄(年)</th><th>体检阶段</th><th>自动匹配组合项目</th></template>
                  <th>套餐</th><th>校验</th><th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in importRows" :key="i" :class="{ 'imp-bad': r.valid === false }">
                  <td>
                    <input v-model="r.personName" class="cell-inp" placeholder="姓名" @change="revalidateRow(r)" />
                    <i v-if="r.sex" class="sub">{{ r.sex }} · {{ r.age }} 岁</i>
                  </td>
                  <td>
                    <input v-model="r.idCard" class="cell-inp idno" maxlength="18" placeholder="18 位身份证号" @change="revalidateRow(r)" />
                    <i v-if="r.valid === false" class="errl">{{ r.err }}</i>
                  </td>
                  <td><input v-model="r.department" class="cell-inp" placeholder="未分组" /></td>
                  <td><input v-model="r.phone" class="cell-inp" maxlength="11" placeholder="手机号" @change="revalidateRow(r)" /></td>
                  <template v-if="impIsOcc">
                    <td><input v-model="r.workType" class="cell-inp" placeholder="如 打磨工" @change="revalidateRow(r)" /></td>
                    <td><input v-model="r.hazardFactors" class="cell-inp" placeholder="噪声、粉尘" @change="revalidateRow(r)" /></td>
                    <td><input v-model="r.exposureYears" class="cell-inp num" placeholder="3.5" @change="revalidateRow(r)" /></td>
                    <td>
                      <select v-model="r.examStage" class="cell-sel" @change="revalidateRow(r)">
                        <option value="">请选择</option>
                        <option v-for="st in EXAM_STAGES" :key="st" :value="st">{{ st }}</option>
                      </select>
                    </td>
                    <td class="occ-auto">
                      <span v-if="!r.examStage || !r.hazardFactors" class="chip">—</span>
                      <span v-else-if="r.occCount" class="chip green" :title="r.occNames">{{ r.occCount }} 项</span>
                      <span v-else-if="r.occUnmatched && r.occUnmatched.length" class="chip red" :title="`危害因素没对上主数据：${r.occUnmatched.join('、')}`">未匹配</span>
                      <span v-else class="chip">—</span>
                    </td>
                  </template>
                  <td><input v-model="r.comboName" class="cell-inp" placeholder="单位默认套餐" @change="revalidateRow(r)" /></td>
                  <td>
                    <span v-if="r.valid === false" class="chip red" :title="r.err">错误</span>
                    <span v-else-if="r.idCard" class="chip green">有效</span>
                    <span v-else class="chip">无证件</span>
                  </td>
                  <td class="rowdel"><button class="lnk danger" title="删除这一行" @click="removeImportRow(i)">删</button></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="importRows.length" class="note mt9"><b>校验</b><span>身份证号按 18 位 + 校验位 + 出生日期校验，性别取第 17 位奇偶、年龄按出生日期算到今天。姓名 / 身份证号 / 部门 / 手机号可以直接在表里点开修改，改完按 Enter 或点空白处即按新值重算（性别、年龄、校验结果同步刷新），身份证空着也允许导入。导入时按身份证号去重。<template v-if="impIsOcc">当前合同是<b>职业病体检</b>，工种 / 职业病危害因素 / 接害工龄(年) / 体检阶段缺一项都会判为错误、不导入；体检阶段只认「上岗前 / 在岗期间 / 离岗时 / 应急」。导入时按每行的<b>体检阶段 + 职业病危害因素</b>去「主数据 → 职业病危害因素配置」里自动匹配组合项目（可多值，顿号/逗号分隔取并集），匹配结果同时生成/复用一份「职业病自动·阶段·因素」单位套餐挂到这个人身上，后面的分配套餐、现场登记出体检单直接用这份套餐的明细；预览表「自动匹配组合项目」列可先看匹配到几项，鼠标停在上面看具体项目。</template></span></div>
          <!-- 字段映射：默认收起，展开可增删行、存库 -->
          <div class="sect map-sect" @click="toggleMapping">
            <span class="caret" :class="{ open: mapOpen }">›</span>
            <span>字段映射</span>
            <em class="map-count">{{ mappingRows.length }} 项{{ mapOpen ? '' : '，点这里展开可改' }}</em>
            <span class="sp"></span>
            <template v-if="mapOpen">
              <button class="lnk" @click.stop="addMappingRow">＋ 添加行</button>
              <button class="btn sm" :disabled="!mapDirty || mapSaving" @click.stop="saveMapping">
                {{ mapSaving ? '保存中…' : mapDirty ? '保存映射' : '已存库' }}
              </button>
            </template>
          </div>
          <div v-show="mapOpen" class="map-box">
            <table class="mini-tb map-tb">
              <thead><tr><th>系统字段</th><th>名单列名（多个用逗号）</th><th>校验 / 取值</th><th class="c">必填</th><th class="c">结果</th><th></th></tr></thead>
              <tbody>
                <tr v-for="(mr, i) in mappingRows" :key="mr.uid">
                  <td>
                    <select v-model="mr.targetField" class="cell-sel" @change="onMappingFieldChange(mr)">
                      <option v-for="f in fieldOptions" :key="f.field" :value="f.field">{{ f.label }}</option>
                    </select>
                  </td>
                  <td>
                    <input v-model="mr.sourceHeader" class="cell-inp" :disabled="mr.autoFlag" :title="mr.sourceHeader"
                      :placeholder="mr.autoFlag ? '自动推导，不取文件列' : '如 姓名,人员姓名'" @input="mapDirty = true" />
                  </td>
                  <td><input v-model="mr.ruleText" class="cell-inp" :title="mr.ruleText" placeholder="校验说明" @input="mapDirty = true" /></td>
                  <td class="c"><input v-model="mr.required" type="checkbox" :disabled="mr.autoFlag" @change="mapDirty = true" /></td>
                  <td class="c">
                    <span v-if="mr.autoFlag" class="chip">自动</span>
                    <span v-else-if="!importHeaders.length" class="chip">待检</span>
                    <span v-else-if="mapHit(mr)" class="chip green">已匹配</span>
                    <span v-else class="chip amber">未匹配</span>
                  </td>
                  <td class="rowdel"><button class="lnk danger" title="删除这条映射" @click="removeMappingRow(i)">删</button></td>
                </tr>
              </tbody>
            </table>
            <div class="note mt9"><b>映射</b><span>系统字段对应的名单列名，可写多个别名（逗号分隔），导入时按顺序找表头；勾「自动」的字段（性别 / 年龄）由身份证号推，不取文件列。改完点「保存映射」写入数据库 sys_import_mapping，下次打开按库里的配置解析。</span></div>
          </div>
          <div class="note warn mt11"><b>去重</b><span>身份证号为唯一键：已存在则更新部门与套餐，不新建档案；重复行高亮提示。</span></div>
        </template>

        <!-- 套餐分配 -->
        <template v-else-if="drawer === 'assign'">
          <div class="pickbar">
            <span class="plab">选择套餐</span>
            <select v-model="assignPkgCode">
              <option v-for="p in currentPkgs" :key="p.code" :value="p.code">{{ p.code }} · {{ p.name }} · ¥{{ Number(p.price).toFixed(2) }}</option>
            </select>
            <span class="n">已选 {{ picked.size }} 人</span>
            <span class="spacer"></span>
            <button class="btn sm" :class="{ pri: assignCfgOpen }" @click="assignCfgOpen = !assignCfgOpen">⚙ 筛选字段配置</button>
          </div>
          <!-- 筛选字段配置：勾选后出现在「添加筛选」的下拉里，配置记在本机 -->
          <div v-if="assignCfgOpen" class="fcfg">
            <div class="fcfg-h">
              <b>人员信息表可用筛选字段</b>
              <span class="muted">勾选要出现在筛选条里的字段，配置保存在本机（换机器需重设）</span>
              <span class="spacer"></span>
              <button class="lnk" @click="resetAssignFields">恢复默认</button>
            </div>
            <div class="fcfg-b">
              <label v-for="f in ASSIGN_FIELDS" :key="f.key" class="fcfg-i" :class="{ on: assignFcfg.includes(f.key) }">
                <input type="checkbox" :checked="assignFcfg.includes(f.key)" @change="toggleAssignField(f.key, $event)" />
                <span>{{ f.label }}</span>
              </label>
            </div>
          </div>
          <!-- 生效的筛选条件：字段可选、可增删 -->
          <div class="fbar">
            <template v-for="(c, ci) in assignConds" :key="ci">
              <select v-model="c.field" class="fsel" @change="onCondFieldChange(c)">
                <option v-for="f in activeAssignFields" :key="f.key" :value="f.key">{{ f.label }}</option>
              </select>
              <template v-if="fieldOf(c.field).type === 'text'">
                <input v-model="c.value" class="fin" :placeholder="fieldOf(c.field).ph || '输入关键词'" @input="onCondInput" />
              </template>
              <template v-else-if="fieldOf(c.field).type === 'age'">
                <input v-model.number="c.min" class="fin numw" type="number" min="0" placeholder="最小" @input="onCondInput" />
                <span class="dash">~</span>
                <input v-model.number="c.max" class="fin numw" type="number" min="0" placeholder="最大" @input="onCondInput" />
              </template>
              <template v-else>
                <select v-model="c.value" class="fsel" @change="onCondInput">
                  <option value="">全部</option>
                  <option v-for="o in optionsOf(c.field)" :key="o" :value="o">{{ o }}</option>
                </select>
              </template>
              <button class="lnk danger fdel" title="移除该筛选" @click="removeCond(ci)">×</button>
            </template>
            <button class="btn sm" :disabled="!canAddCond" :title="canAddCond ? '' : '可选字段都用上了'" @click="addCond">＋ 添加筛选</button>
            <span class="spacer"></span>
            <span class="n">筛出 <b>{{ assignRows.length }}</b> / {{ assignTotal }} 人</span>
            <button v-if="assignConds.length" class="lnk" @click="clearConds">清除筛选</button>
          </div>
          <table class="mini-tb">
            <thead>
              <tr>
                <th style="width:34px"><input class="chk" type="checkbox" :checked="allPicked" @change="togglePickAll($event)" /></th>
                <th>姓名</th><th>体检号</th><th>性别/年龄</th><th>部门</th><th>当前套餐</th><th>状态</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in assignRows" :key="pickKey(r)">
                <td><input class="chk" type="checkbox" :checked="isPicked(r)" @change="togglePick(r, $event)" /></td>
                <td class="strong">{{ r.name }}</td>
                <td class="idno">{{ r.no || '—' }}</td>
                <td class="muted">{{ r.sex }} / {{ r.age }}</td>
                <td>{{ r.dept }}</td>
                <td>{{ r.pkg }}</td>
                <td><span class="chip" :class="chipOf(r.status)">{{ r.status }}</span></td>
              </tr>
              <tr v-if="!assignRows.length">
                <td colspan="7" class="sub-empty">当前筛选条件下没有人员，换个条件或点「清除筛选」</td>
              </tr>
            </tbody>
          </table>
        </template>

        <!-- 套餐管理（增删改查） -->
        <template v-else-if="drawer === 'pkg'">
          <!-- 视图替换：整块换成组合项目选择视图（套餐明细只到组合项目） -->
          <div v-if="pkgForm && pkgPicking" class="pkgpick">
            <div class="pp-bar">
              <button class="btn sm" @click="pkgPicking = false">‹ 返回套餐编辑</button>
              <span class="pp-title">为「{{ pkgForm.name || '新套餐' }}」选择组合项目</span>
              <span class="spacer"></span>
              <span class="pp-sum">已选 <b>{{ pickCount }}</b> 个组合 · 合计 <b>{{ money(pickSum) }}</b></span>
            </div>
            <div class="pp-body">
              <ComboPickerPanel ref="pkgPickRef" :visible="true" :fill="true"
                :already-codes="pickAlready" :initial-basket="pickBasket" :sex-flag="pkgPickSex"
                :dup-check="true" :dup-extra="pkgDupExtra"
                :load-combos="loadPickSource" @change="onPickChange" />
            </div>
            <div class="pp-foot">
              <span class="pp-sum">已选 <b>{{ pickCount }}</b> 个组合 · 合计 <b>{{ money(pickSum) }}</b></span>
              <span class="spacer"></span>
              <button class="btn sm" @click="clearPick">清空已选</button>
              <button class="btn sm" @click="pkgPicking = false">取消</button>
              <!-- 不用 pickCount 禁用：勾选后外层计数可能晚一拍，按钮先灰着会让人以为「点了没反应」，改由 applyPick 以面板内实选为准并给出提示 -->
              <button class="btn pri" @click="applyPick">确定并带回{{ pickCount ? '（' + pickCount + '）' : '' }}</button>
            </div>
          </div>

          <template v-else-if="pkgForm">
            <div class="note"><b>套餐说明</b><span>单位套餐决定本单位人员的默认检查组合，协议价参与合同结算；停用不影响已分配的历史名单。</span></div>
            <div class="sect">套餐信息</div>
            <div class="pkgform">
              <div class="f"><label>套餐名称<i>*</i></label><input v-model="pkgForm.name" placeholder="如：优选套餐B（男）" /></div>
              <div class="f"><label>套餐编码</label><input :value="pkgForm.code || '保存后自动生成'" readonly /></div>
              <div class="f"><label>适用对象</label><select v-model="pkgForm.target"><option>男</option><option>女</option><option>不限</option></select></div>
              <div class="f"><label>原价（元）</label><input :value="pkgOrigSum" readonly title="各组合原价（标准价）合计" /></div>
              <div class="f">
                <label>协议单价（元）<i>*</i></label>
                <input v-model="pkgForm.price" placeholder="0.00" @input="pkgPriceManual = true"
                  :title="pkgPriceManual ? '已手工填写，不再跟随明细自动合计' : '默认=各组合协议单价相加，改动后不再自动跟随'" />
                <em class="fhint">{{ pkgPriceManual ? '手工填写，不再自动合计' : '默认按各组合协议单价相加' }}</em>
              </div>
              <div class="f"><label>适用岗位</label><input v-model="pkgForm.post" placeholder="如：噪声岗 / 不限" /></div>
              <div class="f"><label>状态</label><select v-model="pkgForm.status"><option>启用</option><option>停用</option></select></div>
            </div>
            <div class="sect">套餐明细（组合项目） <span class="sect-n">已选 {{ (pkgForm.items || []).length }} 个组合 · 原价 ¥{{ pkgOrigSum }} · 协议价合计 ¥{{ pkgItemsSum }}</span></div>
            <div class="pickbar">
              <button class="btn" @click="openPkgPick">＋ 选择组合项目</button>
              <button class="btn" @click="openPkgPkgDlg">＋ 选择套餐</button>
              <span class="n" v-if="(pkgForm.items || []).length">已选组合：{{ comboNamesBrief }}</span>
            </div>
            <div class="subnote">「选择组合项目」按科室挑单个组合；「选择套餐」从体检套餐表里按名称检索整套体检套餐，选中后把它包含的组合项目一次性并入明细（同编码组合自动跳过）。套餐明细只存组合项目这一层，组内体检项目到场登记时按组合自动展开。</div>

            <table v-if="(pkgForm.items || []).length" class="mini-tb">
              <thead>
                <tr><th style="width:104px">组合编码</th><th>组合名称</th><th style="width:110px">执行科室</th><th class="num" style="width:96px">原价（元）</th><th class="num" style="width:132px">协议单价（元）</th><th style="width:52px"></th></tr>
              </thead>
              <tbody>
                <tr v-for="c in pkgDetailRows" :key="c.code">
                  <td class="mono">{{ c.code }}</td>
                  <td class="strong">{{ c.name }}<em v-if="c.items" class="srcp">含 {{ c.items }} 个体检项目</em></td>
                  <td class="muted">{{ c.dept || '—' }}</td>
                  <td class="num">{{ money(c.std) }}</td>
                  <td class="num">
                    <input v-model="pkgForm.prices[c.code]" class="pin" type="number" min="0" step="0.01"
                      :placeholder="String(c.def)" />
                    <em class="srcp" v-if="c.sumItem > 0">单项相加 ¥{{ money(c.sumItem) }}</em>
                  </td>
                  <td><button class="lnk danger" @click="removePkgItem(c.code)">移除</button></td>
                </tr>
              </tbody>
            </table>
            <div v-else class="subnote">还没选组合项目：点「＋ 选择组合项目」整组带回，明细只记组合这一层。</div>
            <div class="f mt12"><label>套餐说明</label><textarea v-model="pkgForm.desc" rows="2"></textarea></div>
          </template>

          <template v-else>
            <div class="pickbar">
              <div class="search" style="width:250px">
                <span class="sicon">⌕</span>
                <input v-model="pkgQ" placeholder="套餐名称 / 编码 / 岗位" autocomplete="off" />
              </div>
              <span class="n">{{ pkgFiltered.length }} 个套餐</span>
              <span class="spacer"></span>
              <button class="btn sm" @click="newPkg">＋ 新增套餐</button>
            </div>
            <table class="mini-tb">
              <thead>
                <tr>
                  <th style="width:96px">套餐编码</th>
                  <th>套餐名称 / 岗位</th>
                  <th style="width:70px">适用</th>
                  <th style="width:74px">组合数</th>
                  <th class="num" style="width:96px">协议单价</th>
                  <th class="num" style="width:88px">已分配</th>
                  <th style="width:70px">状态</th>
                  <th style="width:150px;text-align:right">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in pkgFiltered" :key="p.code">
                  <td class="muted">{{ p.code }}</td>
                  <td class="strong">
                    {{ p.name }}
                    <div class="sub2">{{ p.post || '—' }}</div>
                  </td>
                  <td>{{ p.target }}</td>
                  <td>{{ (p.items || []).length }} 个</td>
                  <td class="num">{{ money(p.price) }}</td>
                  <td class="num">{{ pkgUsage[p.name] || 0 }}</td>
                  <td>
                    <span v-if="p.status === '启用'" class="chip green">启用</span>
                    <span v-else class="chip">停用</span>
                  </td>
                  <td class="opcell">
                    <button class="lnk" @click="editPkg(p)">编辑</button>
                    <button class="lnk" @click="togglePkgStatus(p)">{{ p.status === '启用' ? '停用' : '启用' }}</button>
                    <button class="lnk warn" @click="delPkg(p)">删除</button>
                  </td>
                </tr>
                <tr v-if="!pkgFiltered.length">
                  <td colspan="8" class="empty-pkg">
                    {{ currentPkgs.length ? '没有匹配的套餐，换个关键词试试' : '该单位还没有套餐，点右上角「新增套餐」创建第一个' }}
                  </td>
                </tr>
              </tbody>
            </table>
            <div class="note mt11"><b>与名单的关系</b><span>套餐分配给人员后写入名单「体检套餐」字段；删除套餐只影响后续分配，已有名单保留原套餐名称。</span></div>
          </template>
        </template>

        <!-- 合同结算（四种口径） -->
        <template v-else-if="drawer === 'settle'">
          <template v-if="settleCtx">
            <div class="note">
              <b>{{ settleCtx.c.name }}</b>
              <span>
                约定 {{ settleCtx.c.people }} 人，合同金额 {{ money(settleCtx.c.amount) }}，已收
                {{ money(settleCtx.c.settled) }}，待收 {{ money(settleCtx.c.amount - settleCtx.c.settled) }}。请选择结算口径后生成结算单。
              </span>
            </div>
            <div class="mt10"></div>
            <div class="smode">
              <button v-for="m in SETTLE_MODES" :key="m.k" :class="{ on: settleMode === m.k }" @click="switchMode(m.k)">{{ m.label }}</button>
            </div>
            <div class="mhint" v-html="modeHint"></div>

            <!-- 按项目 -->
            <template v-if="settleMode === 'item'">
              <table v-if="settleCtx.items.length" class="mini-tb">
                <thead>
                  <tr>
                    <th style="width:34px"><input class="chk" type="checkbox" :checked="allChecked" @change="toggleCheckAll($event)" /></th>
                    <th>组合项目 / 项目</th><th>科室</th><th class="num">单价</th><th class="num">数量</th><th class="num">金额</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(it, i) in settleCtx.items" :key="i">
                    <td><input class="chk" type="checkbox" :checked="checked.has(i)" @change="toggleCheck(i, $event)" /></td>
                    <td class="strong">{{ it.name }}</td>
                    <td class="muted">{{ it.dept || '—' }}</td>
                    <td class="num">{{ money(it.price) }}</td>
                    <td class="num">{{ it.qty }}</td>
                    <td class="num">{{ money(it.price * it.qty) }}</td>
                  </tr>
                </tbody>
              </table>
              <div v-else class="subnote">
                该合同人员还没有分配单位套餐（或套餐里没有组合项目），没有可结算的明细。
                <template v-if="settleCtx.pkgPeople === 0">本合同的 {{ settleCtx.persons.length }} 人套餐均为空，请先在「套餐分配」给人员分配套餐。</template>
                <template v-else>请到「单位套餐」把组合项目加进套餐后再来结算。</template>
              </div>
              <div v-if="settleCtx.items.length && !settleCtx.items.some((i) => i.price > 0)" class="subnote">
                套餐里的项目单价都是 0：组合项目表 <b>pe_combo.combo_price</b> 或体检项目库 <b>pe_exam_item.price</b> 还没有维护价格，也没有在套餐里填协议单价。到「单位套餐 → 编辑套餐 → 套餐明细」填上协议单价后，这里的金额才是实数。
              </div>
            </template>

            <!-- 按人员 -->
            <template v-else-if="settleMode === 'person'">
              <table class="mini-tb">
                <thead>
                  <tr>
                    <th style="width:34px"><input class="chk" type="checkbox" :checked="allChecked" @change="toggleCheckAll($event)" /></th>
                    <th>姓名</th><th>部门</th><th>套餐</th><th class="num">套餐价</th><th>体检状态</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in settleCtx.persons" :key="i">
                    <td><input class="chk" type="checkbox" :checked="checked.has(i)" @change="toggleCheck(i, $event)" /></td>
                    <td class="strong">{{ r.name }}</td>
                    <td class="muted">{{ r.dept }}</td>
                    <td>{{ r.pkg }}</td>
                    <td class="num">{{ money(r.price) }}</td>
                    <td><span class="chip" :class="chipOf(r.status)">{{ r.status }}</span></td>
                  </tr>
                </tbody>
              </table>
              <div class="subnote">共 {{ settleCtx.persons.length }} 人（按合同约定人数生成），默认全选；取消勾选即视为本次不计费。</div>
            </template>

            <!-- 按套餐 -->
            <template v-else-if="settleMode === 'package'">
              <table v-if="settleCtx.rows.length" class="mini-tb">
                <thead>
                  <tr>
                    <th style="width:34px"><input class="chk" type="checkbox" :checked="allChecked" @change="toggleCheckAll($event)" /></th>
                    <th>套餐</th><th>编码</th><th class="num">协议单价</th><th class="num">计费人数</th><th class="num">金额</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(p, i) in settleCtx.rows" :key="p.code">
                    <td><input class="chk" type="checkbox" :checked="checked.has(i)" @change="toggleCheck(i, $event)" /></td>
                    <td class="strong">{{ p.name }}</td>
                    <td class="muted">{{ p.code }}</td>
                    <td class="num">{{ money(p.price) }}</td>
                    <td class="num">{{ p.count }}</td>
                    <td class="num">{{ money(p.amount) }}</td>
                  </tr>
                </tbody>
              </table>
              <div v-else class="note warn">
                <b>未配置套餐</b><span>该单位还没有单位套餐，请先在右侧「套餐分配」中配置套餐并写回名单，再按套餐结算。</span>
              </div>
            </template>

            <!-- 定额 -->
            <template v-else>
              <div class="fixgrid">
                <div class="f">
                  <label>人均定额（元）</label>
                  <input v-model="fixedPrice" />
                  <span class="tip">默认取合同金额 ÷ 约定人数</span>
                </div>
                <div class="f"><label>计费人数</label><input v-model="fixedPeople" /></div>
                <div class="f">
                  <label>调整金额（可负）</label>
                  <input v-model="fixedAdj" />
                  <span class="tip">如缺检扣减、加项补收</span>
                </div>
                <div class="f">
                  <label>定额依据</label>
                  <select v-model="fixedBasis"><option>框架协议包干价</option><option>招标约定单价</option><option>补充协议</option></select>
                </div>
              </div>
              <div class="note mt11"><b>说明</b><span>定额结算不与项目、套餐明细挂钩，结算单仅体现“人均定额 × 人数 + 调整”，适合总价包干类合同。</span></div>
            </template>

            <div class="calc">
              <div class="r"><span>结算原价</span><b>{{ money(settleGross) }}</b></div>
              <div class="r">
                <span>折扣（几折）</span>
                <b class="disc"><input v-model="settleDiscInput" class="pin pind" inputmode="decimal" /><em>折</em></b>
              </div>
              <div class="r"><span>折后金额</span><b>{{ money(settleAfterDisc) }}</b></div>
              <div class="r">
                <span>应付金额（可直接手填）</span>
                <b class="disc">
                  <input v-model="settleFinalInput" class="pin" inputmode="decimal" />
                  <button v-if="settleFinalInput" class="lnk" @click="settleFinalInput = ''">恢复自动</button>
                  <em v-else class="hint">{{ money(settleAfterDisc) }}</em>
                </b>
              </div>
              <div class="r"><span>本次结算合计</span><b class="pay">{{ money(settlePay) }}</b></div>
              <div class="r"><span>合同金额</span><b>{{ money(settleCtx.c.amount) }}</b></div>
              <div class="r"><span>差额（结算 - 合同）</span><b :class="diffClass">{{ diffText }}</b></div>
              <div class="r sub"><span>合同折扣换算</span><b>{{ settleMode === 'item' ? settleRatio + ' 折' : '按协议价' }}</b></div>
            </div>
          </template>
        </template>
      </div>

      <div class="df" v-show="!(drawer === 'pkg' && pkgPicking)">
        <span class="sum" v-html="footSum"></span>
        <button class="btn" @click="closeDrawer">取消</button>
        <button v-if="drawer === 'unit'" class="btn pri" @click="saveUnit">保存单位</button>
        <label v-if="drawer === 'contract'" class="ct-sync"><input v-model="ctSyncUnit" type="checkbox" /><span>更新单位信息</span></label>
        <button v-if="drawer === 'contract'" class="btn pri" @click="saveContract">保存合同</button>
        <button v-if="drawer === 'import'" class="btn pri" :disabled="!importValidCount || importing" @click="doImport">{{ importing ? '导入中…' : `开始导入 (${importValidCount} 行${importBadCount ? `，跳过 ${importBadCount} 行错误` : ''})` }}</button>
        <button v-else-if="drawer === 'assign'" class="btn pri" @click="doAssign">分配并写回名单</button>
        <button v-if="drawer === 'pkg' && !pkgForm" class="btn" @click="openAssign">去分配套餐</button>
        <button v-if="drawer === 'pkg' && !pkgForm" class="btn pri" @click="newPkg">＋ 新增套餐</button>
        <button v-if="drawer === 'pkg' && pkgForm" class="btn" @click="cancelPkgEdit">取消编辑</button>
        <button v-if="drawer === 'pkg' && pkgForm" class="btn pri" @click="savePkg">保存套餐</button>
        <button v-if="drawer === 'settle'" class="btn pri" @click="doSettle">按{{ modeName }}结算</button>
      </div>
    </aside>

    <!-- 所在区选择：区域字典（sys_unit_dict.area）+ 已有单位档案里用过的区 -->
    <div v-if="areaPick.show" class="areapk-mask" @click.self="areaPick.show = false">
      <div class="areapk">
        <div class="areapk-h">
          <b>选择所在区</b>
          <span class="muted">选中即回填「所在区名称 + 所在区编码」，也可直接手打</span>
          <span class="spacer"></span>
          <button class="plnk" title="关闭" @click="areaPick.show = false">×</button>
        </div>
        <div class="areapk-s">
          <input v-model="areaPick.q" class="pinp" placeholder="按区名称 / 编码过滤" />
          <span class="pkgpk-n">共 {{ areaPickList.length }} 个</span>
        </div>
        <div class="areapk-b">
          <button v-for="a in areaPickList" :key="a.key" class="areapk-i" :class="{ on: a.area === unitForm.area }" @click="applyArea(a)">
            <b>{{ a.area }}</b>
            <span>{{ a.areaCode || '—' }}</span>
            <em>{{ a.count ? a.count + ' 家单位' : '字典' }}</em>
          </button>
          <div v-if="!areaPickList.length" class="areapk-empty">没有匹配的区域，直接在「所在区名称」里手打即可</div>
        </div>
      </div>
    </div>

    <!-- 行业类别选择：sys_unit_dict.industryCategory（GB/T4754 全量小类，名称带「门类/小类」） -->
    <div v-if="indPick.show" class="areapk-mask" @click.self="indPick.show = false">
      <div class="areapk indpk">
        <div class="areapk-h">
          <b>选择行业类别</b>
          <span class="muted">行业类别字典共 {{ industryOptions.length }} 项，按门类 / 小类 / 编码检索</span>
          <span class="spacer"></span>
          <button class="plnk" :disabled="!indPickValue()" title="清空行业类别" @click="applyIndustry('')">清空</button>
          <button class="plnk" title="关闭" @click="indPick.show = false">×</button>
        </div>
        <div class="areapk-s">
          <input v-model="indPick.q" class="pinp" placeholder="如：建筑 / 铁路 / 47" />
          <span class="pkgpk-n">{{ indPickList.length }} / {{ industryOptions.length }}</span>
        </div>
        <div class="areapk-b">
          <button v-for="d in indPickList" :key="d.name" class="areapk-i" :class="{ on: d.name === indPickValue() }" @click="applyIndustry(d.name)">
            <b>{{ d.major }}</b>
            <span>{{ d.minor || '—' }}</span>
            <em>{{ d.code }}</em>
          </button>
          <div v-if="!indPickList.length" class="areapk-empty">没有匹配的行业，换个关键词试试</div>
        </div>
      </div>
    </div>

    <!-- 选择套餐：体检套餐表（pe_package）按名称检索，选中后把套餐里的组合项目并入明细 -->
    <div v-if="pkgPkgDlg" class="pkgpk-mask" @click.self="pkgPkgApplying ? null : (pkgPkgDlg = false)">
      <div class="pkgpk">
        <div class="pkgpk-h">
          <b>选择体检套餐</b>
          <span class="muted">数据来源：体检套餐表，选中后把套餐里的组合项目并入当前套餐明细</span>
          <button class="plnk" title="关闭" @click="pkgPkgApplying ? null : (pkgPkgDlg = false)">×</button>
        </div>
        <div class="pkgpk-s">
          <input v-model="pkgPkgQ" class="pinp" placeholder="按套餐名称 / 编码检索，回车即查" @input="onPkgPkgInput" @keyup.enter="searchPkgPkg" />
          <span class="pkgpk-n">{{ pkgPkgLoading ? '检索中…' : `共 ${pkgPkgTotal} 个套餐` }}</span>
          <span class="spacer"></span>
          <span class="pkgpk-n">已选 <b>{{ pkgPkgPick.length }}</b> 个套餐</span>
        </div>
        <div class="pkgpk-body">
          <table class="mini-tb">
            <thead>
              <tr>
                <th style="width:34px"><input class="chk" type="checkbox" :checked="!!pkgPkgRows.length && pkgPkgPick.length === pkgPkgRows.length" @change="togglePkgPkgAll" /></th>
                <th style="width:118px">套餐编码</th>
                <th>套餐名称</th>
                <th style="width:112px">类别</th>
                <th style="width:72px">适用</th>
                <th class="num" style="width:72px">组合数</th>
                <th class="num" style="width:104px">套餐价（元）</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in pkgPkgRows" :key="r.id">
                <td><input class="chk" type="checkbox" :checked="pkgPkgPick.includes(r.id)" @change="togglePkgPkg(r, $event)" /></td>
                <td class="mono">{{ r.code || '—' }}</td>
                <td class="strong">{{ r.name }}</td>
                <td class="muted">{{ r.category || '—' }}</td>
                <td>{{ pkgPkgSexText(r.sex) }}</td>
                <td class="num">{{ r.comboCount }}</td>
                <td class="num">{{ money(r.price) }}</td>
              </tr>
              <tr v-if="!pkgPkgRows.length">
                <td colspan="7" class="sub-empty">{{ pkgPkgLoading ? '正在检索套餐…' : '没有匹配的套餐，换个名称或编码再查' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="pkgpk-f">
          <span v-if="pkgPkgStep" class="pkgpk-step">{{ pkgPkgStep }}</span>
          <span v-else class="pkgpk-n">已选 <b>{{ pkgPkgPick.length }}</b> 个套餐<template v-if="pkgPkgPick.length">：{{ pkgPkgPicked.map((r) => r.name).join('、') }}</template></span>
          <span class="spacer"></span>
          <button class="btn" :disabled="pkgPkgApplying" @click="pkgPkgDlg = false">取消</button>
          <button class="btn pri" :disabled="!pkgPkgPick.length || pkgPkgApplying" @click="applyPkgPkg">{{ pkgPkgApplying ? '带入中…' : `确定并带回（${pkgPkgPick.length}）` }}</button>
        </div>
      </div>
    </div>

    <!-- 人员档案：抽屉式，与「在检管理1」「总检」同一版式 -->
    <ArchiveDrawer v-model="arcOpen" :row="arcRow" />

    <!-- 下载导入模板：先选职业病模板还是健康体检模板 -->
    <TemplatePickDialog v-model="tplPickOpen" title="下载导入模板"
      desc="这份名单要按哪种口径填？职业病体检合同必填 工种 / 职业病危害因素 / 接害工龄 / 体检阶段，健康体检只要姓名和身份证号。"
      hint="选好后浏览器直接下载 xlsx" :options="tplPickOptions" @pick="downloadTplOf" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { unitApi } from '@/utils/unit'
import { medApi, medTry } from '@/utils/medicare'
import { unit1Api, tryApi } from '@/utils/page1'
import { regApi } from '@/utils/reg'
import { dupByItemCode, dupBlockHtml } from '@/utils/comboDup'
import { parseIdCard } from '@/utils/idcard'
import { pinyinInitials } from '@/utils/pinyin'
import { cmpCombo } from '@/utils/sortText'
import { markBad, clearAllBad, clearBadFromEvent, isBlank, isPhone, isZip, isAreaCode, isCreditCode, isEmail } from '@/utils/formCheck'
import ArchiveDrawer from '@/components/reg/ArchiveDrawer.vue'
import ComboPickerPanel from '@/components/reg/ComboPickerPanel.vue'
import TemplatePickDialog from '@/components/ui/TemplatePickDialog.vue'
import * as XLSX from 'xlsx'

const router = useRouter()

/* ================= 常量 ================= */
const SETTLE_MODES = [
  { k: 'item', label: '按项目结算' }, { k: 'person', label: '按人员结算' },
  { k: 'package', label: '按套餐结算' }, { k: 'fixed', label: '定额结算' }
]


/* ================= 状态 ================= */
const units = ref([])
const q = ref('')
const typeFilter = ref('全部')
const settleFilter = ref('全部')
const showHidden = ref(false)
const selId = ref('')
const openId = ref('')
const subTab = ref('contracts')
/* 人员档案抽屉（统一组件 ArchiveDrawer） */
const arcOpen = ref(false)
const arcRow = ref({})
/** 名单导入归属合同（点合同行 / 导入抽屉里切换），空则退回「当前执行中合同」 */
const pickContractId = ref('')
const drawer = ref(null)
const qInput = ref(null)

const dTitle = ref('')
const dSub = ref('')
/** 抽屉标题后面的补充信息，如「导入人员名单（12）实习合同」 */
const dExtra = ref('')

const emptyUnitForm = {
  id: '', name: '', code: '', type: '单位', credit: '',
  area: '', areaCode: '', industry: '', scale: '', economicType: '', orgCode: '',
  legal: '', legalIdCard: '', hideFlagName: '非隐藏', reportNo: '',
  contact: '', phone: '', introducer: '', introducerPhone: '', email: '', fax: '',
  postCode: '', manager: '', level: '', addr: '', remark: ''
}
const unitForm = reactive({ ...emptyUnitForm })

/* 单位窗体下拉字典（行业类别 1390 项 / 经济类型 / 企业规模 / 区域），首次打开单位抽屉时拉一次 */
const unitDict = reactive({ industryCategory: [], economicType: [], enterpriseScale: [], area: [] })
const unitDictLoaded = ref(false)
const industryOptions = computed(() => unitDict.industryCategory.map((d) => d.dictName))
const uniqNames = (arr) => [...new Set(arr.map((x) => String(x || '').trim()).filter(Boolean))]
const economicOptions = computed(() => uniqNames(unitDict.economicType.map((d) => d.dictName)))
const scaleOptions = computed(() => uniqNames(unitDict.enterpriseScale.map((d) => d.dictName)))
async function ensureUnitDict() {
  if (unitDictLoaded.value) return
  const res = await tryApi(unit1Api.dictAll(), null)
  if (!res) return
  Object.keys(unitDict).forEach((k) => { unitDict[k] = res[k] || [] })
  unitDictLoaded.value = true
}

/* 所在区选择：区域字典 + 已有单位档案里用过的区（含使用单位数） */
const areaPick = reactive({ show: false, q: '' })
const areaPickList = computed(() => {
  const map = new Map()
  ;(unitDict.area || []).forEach((d) => {
    const code = d.areaCode || d.dictCode || ''
    map.set('d:' + code + ':' + d.dictName, { key: 'd:' + code, area: d.dictName, areaCode: code, count: 0 })
  })
  units.value.forEach((u) => {
    const a = String(u.area || '').trim()
    if (!a || a === '—') return
    const key = 'u:' + a + ':' + (u.areaCode || '')
    if (map.has(key)) map.get(key).count += 1
    else map.set(key, { key, area: a, areaCode: u.areaCode || '', count: 1 })
  })
  const kw = areaPick.q.trim().toLowerCase()
  const list = [...map.values()]
  return kw ? list.filter((x) => (x.area + x.areaCode).toLowerCase().includes(kw)) : list
})
function pickArea() {
  ensureUnitDict()
  areaPick.q = ''
  areaPick.show = true
}
function applyArea(a) {
  unitForm.area = a.area
  unitForm.areaCode = a.areaCode || ''
  areaPick.show = false
}

/* 行业类别选择：sys_unit_dict.industryCategory（GB/T4754 全量小类，名称「门类/小类」），单位窗体与合同抽屉共用 */
const indPick = reactive({ show: false, q: '', target: 'unit' })
const indPickList = computed(() => {
  const list = (unitDict.industryCategory || []).map((d) => {
    const name = d.dictName || ''
    const i = name.indexOf('/')
    return {
      name,
      major: i > 0 ? name.slice(0, i) : name,
      minor: i > 0 ? name.slice(i + 1) : '',
      code: String(d.dictCode || d.dictId || '')
    }
  })
  // 排序口径（用户确认）：按名称里的词（、与 / 分隔）逐级取拼音简码升序——第一个词相同再看第二个、第三个词，同前缀的排在一起
  const wordsOf = (n) => String(n || '').split(/[\/、]/).map((w) => w.trim()).filter(Boolean)
  const keys = new Map()
  const keyOf = (n) => {
    if (keys.has(n)) return keys.get(n)
    const k = wordsOf(n).map((w) => pinyinInitials(w))
    keys.set(n, k)
    return k
  }
  const cmpWords = (a, b) => {
    const ka = keyOf(a)
    const kb = keyOf(b)
    for (let i = 0; i < 3; i += 1) {
      const x = ka[i] || ''
      const y = kb[i] || ''
      if (x !== y) return x < y ? -1 : 1
    }
    // 前三个词全同：比后续词，最后按名称稳定排序
    const restA = ka.slice(3).join('')
    const restB = kb.slice(3).join('')
    if (restA !== restB) return restA < restB ? -1 : 1
    return a.localeCompare(b, 'zh')
  }
  list.sort((a, b) => cmpWords(a.name, b.name))
  const kw = indPick.q.trim().toLowerCase()
  if (!kw) return list.slice(0, 200)
  return list.filter((x) => (x.name + ' ' + x.code).toLowerCase().includes(kw)).slice(0, 300)
})
function indPickValue() {
  return indPick.target === 'contract' ? ctUnit.industry : unitForm.industry
}
function pickIndustry(target) {
  ensureUnitDict()
  indPick.target = target
  indPick.q = ''
  indPick.show = true
}
function applyIndustry(name) {
  if (indPick.target === 'contract') ctUnit.industry = name
  else unitForm.industry = name
  indPick.show = false
}
/* 合同抽屉里的经济类型 / 企业规模同样走字典，字典没搬时回退内置值 */
const economicPickOptions = computed(() => (economicOptions.value.length ? economicOptions.value : ECONOMIC_TYPES))
const scalePickOptions = computed(() => (scaleOptions.value.length ? scaleOptions.value : ENTERPRISE_SCALES))

/** 社会信用代码校验位（GB 32100-2015）：字符集 31 位，C18 = 31 - (Σ Ci×Wi mod 31) */
function creditCheckDigit(code17) {
  const chars = '0123456789ABCDEFGHJKLMNPQRTUWXY'
  const w = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28]
  let sum = 0
  for (let i = 0; i < 17; i++) {
    const idx = chars.indexOf(code17[i])
    if (idx < 0) return ''
    sum += idx * w[i]
  }
  let r = 31 - (sum % 31)
  if (r === 31) r = 0
  return chars[r]
}

/** 信用代码后的「＋」：去空格转大写 + 按 GB 32100 校验位规范化 */
function creditNormalize() {
  const raw = String(unitForm.credit || '').replace(/\s+/g, '').toUpperCase()
  if (!raw) { toast('先填写社会信用代码'); return }
  unitForm.credit = raw
  if (raw.length !== 18) { toast(`已去空格并转大写，当前 ${raw.length} 位，应为 18 位`); return }
  const expect = creditCheckDigit(raw.slice(0, 17))
  if (!expect) { toast('第 1–17 位含信用代码不允许的字符（I/O/S/V/Z 不能用）'); return }
  if (raw[17] === expect) { ElMessage.success('校验位正确：' + raw); return }
  unitForm.credit = raw.slice(0, 17) + expect
  ElMessage.warning(`校验位不对，已按 GB 32100 修正为「${expect}」`)
}

/** 信用代码后的「⌕」：按代码查本系统是否已建档，已建档可一键带入 */
async function creditCheck() {
  const c = String(unitForm.credit || '').replace(/\s+/g, '').toUpperCase()
  if (!c) { toast('先填写社会信用代码再查询'); return }
  unitForm.credit = c
  const res = await tryApi(unit1Api.creditCheck(c), null)
  if (!res) { ElMessage.error('查询失败，请稍后重试'); return }
  const list = (res.records || []).filter((r) => String(r.unitId) !== String(unitForm.id || ''))
  if (!list.length) { ElMessage.success('本系统没有同信用代码的单位，可继续录入'); return }
  const one = list[0]
  try {
    await ElMessageBox.confirm(
      `该信用代码已建档：${one.name}${one.code ? '（' + one.code + '）' : ''}。是否带入它的档案信息补全当前表单？`,
      '信用代码已存在',
      { confirmButtonText: '带入信息', cancelButtonText: '不改', type: '' }
    )
  } catch (e) { return }
  const fill = (k, v) => { if (!String(unitForm[k] || '').trim() && v) unitForm[k] = v }
  unitForm.credit = c
  fill('name', one.name === '—' ? '' : one.name)
  fill('type', one.type)
  fill('area', one.area)
  fill('areaCode', one.areaCode)
  fill('contact', one.contact)
  fill('phone', one.phone)
  ElMessage.success('已带入该单位信息（空字段才填，已填的不覆盖）')
}

const contractForm = reactive({
  id: '', editing: false, no: '', name: '', type: '职业病体检 · 在岗期间',
  amount: '', people: '', status: '执行中', from: '', to: '', contact: '', phone: '', remark: '',
  // 四段式扩展字段：主体开关 / 期限与金额 / 人数统计 / 银行信息
  isEmployer: '是', payAfter: '否', activeMonitor: '否', quotaSettle: '否', radioExam: '否',
  intentAmount: '', prepayAmount: '', overRate: '0',
  staffTotal: '0', staffFemale: '0', produceTotal: '0', produceFemale: '0',
  hazardTotal: '0', hazardFemale: '0', outsourceCount: '0',
  bankCard: '', bankName: '', specialReq: ''
})

/** 合同抽屉下半段「单位信息」：与单位档案同一份数据，勾选「更新单位信息」时随合同一并保存 */
const ctUnit = reactive({
  name: '', type: '团体', credit: '', orgCode: '', legal: '',
  area: '', areaCode: '', industry: '', economicType: '', scale: '',
  postCode: '', contact: '', phone: '', introducer: '', introducerPhone: '',
  email: '', fax: '', addr: '', remark: ''
})
const ctSyncUnit = ref(true)
const ECONOMIC_TYPES = ['国有全资', '集体全资', '私营有限责任', '私营合伙', '外商投资', '港澳台投资', '其他']
const ENTERPRISE_SCALES = ['大', '中', '小', '微']
const CT_EXAM_TYPES = ['职业病体检 · 上岗前', '职业病体检 · 在岗期间', '职业病体检 · 离岗时', '职业病体检 · 应急', '职业健康体检', '健康体检', '入职体检']
/**
 * 体检类别是否属于职业健康（职业病）体检。
 * 「职业健康体检」是职业卫生口径的总称（GBZ188 职业健康监护），与「职业病体检 · 上岗前/在岗期间/…」
 * 是同一套必填与匹配口径，不能用 startsWith('职业病体检') 把前者漏掉。
 */
function isOccExamType(v) {
  const s = String(v || '')
  return s.includes('职业病') || s.includes('职业健康')
}
/** 体检类别是职业病/职业健康体检时：单位主体信息按职业卫生报备口径全部必填 */
const ctIsOcc = computed(() => isOccExamType(contractForm.type))

const picked = reactive(new Set())
const checked = reactive(new Set())
const assignPkgCode = ref('')

const settleCtx = ref(null)
const settleMode = ref('item')
const fixedPrice = ref('0')
const fixedPeople = ref('0')
const fixedAdj = ref('0')
const fixedBasis = ref('框架协议包干价')
/** 折扣（几折）与手改应付：四种结算方式各存一份，切页签互不影响 */
const settleDisc = reactive({ item: '10.00', person: '10.00', package: '10.00', fixed: '10.00' })
const settleFinal = reactive({ item: '', person: '', package: '', fixed: '' })

const pkgQ = ref('')
const pkgForm = ref(null)
const pkgNo = ref('')
const pkgContractId = ref('')
const pkgUsage = reactive({})
const rosterCache = reactive({})

/* ================= 工具 ================= */
const money = (n) => '¥' + Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** 合同抽屉：把「1,234.00」「¥0」这类展示值还原成数字，用于顶部汇总 */
const numOf = (v) => Number(String(v ?? '').replace(/[^\d.-]/g, '') || 0)
/** 合同开关字段：'是'/'否' ↔ 1/0 */
const yn = (v) => (typeof v === 'number' ? (v ? '是' : '否') : (String(v || '') === '是' ? '是' : '否'))
const ynNum = (v) => (yn(v) === '是' ? 1 : 0)
const fmtNum = (n) => Number(n || 0).toLocaleString('zh-CN')
const toast = (t) => ElMessage({ message: t, type: 'info', duration: 1800 })
const chipOf = (s) => ({ 执行中: 'blue', 待结算: 'amber', 已检: 'green', 已结算: 'green', 在检: 'blue', 登记: 'blue' }[s] || '')

const current = computed(() => units.value.find((u) => u.id === selId.value) || null)
const rateOf = (u) => (u.people ? Math.round((u.examined / u.people) * 100) : 0)
const activeContracts = (u) => (u.contracts || []).filter((c) => c.status !== '已结束').length
const subTabs = (u) => [
  { k: 'contracts', label: '合同', n: (u.contracts || []).length },
  // 人数跟着选中的合同走：名单已拉回来时按合同过滤，否则先用单位口径
  { k: 'roster', label: '人员名单', n: rosterCache[u.id] ? rosterByContract(u).length : (u.people || 0) },
  { k: 'records', label: '收款记录', n: (u.records || []).length }
]

const filtered = computed(() => {
  const kw = q.value.trim().toLowerCase()
  return units.value.filter((u) => {
    if (!showHidden.value && u.hidden) return false
    if (typeFilter.value !== '全部' && u.type !== typeFilter.value) return false
    if (settleFilter.value === '待结算' && !(u.pending > 0)) return false
    if (settleFilter.value === '已结清' && u.pending > 0) return false
    if (!kw) return true
    return `${u.name}${u.code}${u.contact}${u.phone}`.toLowerCase().includes(kw)
  })
})

const totalPeople = computed(() => units.value.reduce((a, u) => a + (u.people || 0), 0))
const totalExamined = computed(() => units.value.reduce((a, u) => a + (u.examined || 0), 0))
const totalContracts = computed(() => units.value.reduce((a, u) => a + (u.contracts || []).length, 0))
const totalPending = computed(() => units.value.reduce((a, u) => a + (u.pending || 0), 0))
const sumPending = computed(() => filtered.value.reduce((a, u) => a + (u.pending || 0), 0))
const draftCount = computed(() => units.value.filter((u) => !u.submitted).length)
const pendingUnits = computed(() => units.value.filter((u) => (u.pending || 0) > 0).length)
const finishRate = computed(() => (totalPeople.value ? ((totalExamined.value / totalPeople.value) * 100).toFixed(1) : '0.0'))

/* ================= 名单 / 套餐 ================= */
function rosterOf(u) {
  if (!u) return []
  return rosterCache[u.id] || []
}

/** 名单按「当前选中合同」过滤：切到某份合同时只显示挂在这份合同上的人（未挂合同的也列出来，方便分配） */
function rosterByContract(u) {
  if (!u) return []
  const rows = rosterOf(u) || []
  const c = importContract(u)
  if (!c) return rows
  const key = c.id || ''
  return rows.filter((r) => !r.contractId || r.contractId === key)
}

function pkgNameOf(u, code) {
  const p = (u?.pkgList || []).find((x) => x.code === code)
  return p ? p.name : code
}

const currentPkgs = computed(() => current.value?.pkgList || [])
const pkgFiltered = computed(() => {
  const kw = pkgQ.value.trim().toLowerCase()
  return currentPkgs.value.filter((p) => !kw || `${p.name}${p.code}${p.post || ''}`.toLowerCase().includes(kw))
})

/* ================= 体检项目库（真实 pe_exam_item，单位套餐与结算共用） ================= */
const itemLib = ref([])
const itemByCode = computed(() => {
  const m = new Map()
  for (const it of itemLib.value) m.set(String(it.code), it)
  return m
})
const itemByName = computed(() => {
  const m = new Map()
  for (const it of itemLib.value) if (!m.has(it.name)) m.set(it.name, it)
  return m
})
/** 项目库按关键词筛选（1542 条不能全铺出来，最多渲染 80 个） */
const pkgItemQ = ref('')
const pkgItemFiltered = computed(() => {
  const kw = pkgItemQ.value.trim().toLowerCase()
  const list = itemLib.value.filter((it) => !kw || `${it.name}${it.code}${it.dept}`.toLowerCase().includes(kw))
  return list.slice(0, 80)
})
/** 套餐里存的是项目编码；老数据（演示用的 IT1/项目名）按名字回查编码 */
function pkgItemCodesOf(p) {
  const codes = (p?.items || []).map((c) => String(c || ''))
  const names = p?.itemNames || []
  return codes
    .map((c, idx) => (itemByCode.value.has(c) ? c : (itemByName.value.get(names[idx])?.code || '')))
    .filter(Boolean)
}
async function loadItemLib() {
  if (itemLib.value.length) return
  const list = await tryApi(unit1Api.itemOptions({ limit: 2000 }), [])
  itemLib.value = (list || []).map((i) => ({
    code: String(i.code || ''), name: i.name || '', dept: i.dept || '', price: Number(i.price || 0)
  })).filter((i) => i.code && i.name)
}

/* ================= 组合项目表（真实 pe_combo + pe_combo_item，套餐项目按「组合项目 / 全部项目」选） ================= */
const comboLib = ref([])
const comboLapLen = computed(() => comboLib.value.length)
const comboByCode = computed(() => {
  const m = new Map()
  for (const c of comboLib.value) m.set(String(c.comboCode), c)
  return m
})
async function loadComboLib() {
  if (comboLib.value.length) return
  const list = await tryApi(medApi.comboWithItems(), [])
  comboLib.value = (list || []).map((c) => ({
    comboCode: String(c.comboCode || ''),
    comboName: c.comboName || '',
    deptName: c.deptName || '',
    price: Number(c.price || 0),
    items: (c.items || []).map((i) => ({ code: String(i.code || ''), name: i.name || '', price: Number(i.price || 0), dept: i.dept || '' }))
      .filter((i) => i.code)
  })).filter((c) => c.comboCode && c.comboName)
}
/** 组合的「单项相加」：组内各体检项目单价之和 */
function comboItemSum(c) {
  return Number((c?.items || []).reduce((a, i) => a + Number(i.price || 0), 0).toFixed(2))
}
/** 组合协议单价默认值：单项相加；单项价全为 0 时回退组合原价 */
function comboDefaultPrice(c) {
  const s = comboItemSum(c)
  return s > 0 ? s : Number(c?.price || 0)
}
/** 组合项目带入后若项目库还没转出名称，用组合明细里的名字兜底 */
function pkgItemName(code) {
  for (const c of comboLib.value) {
    const hit = (c.items || []).find((i) => i.code === String(code))
    if (hit) return hit.name
  }
  return ''
}
/** 已选组合名字，超过 3 个只显示前 3 个再给总数，避免撑开一行 */
const comboNamesBrief = computed(() => {
  const codes = pkgForm.value?.items || []
  const names = codes.map((c) => comboByCode.value.get(String(c))?.comboName || c)
  return names.length > 3 ? `${names.slice(0, 3).join('、')} 等 ${names.length} 个组合` : names.join('、')
})
/** 明细表行：套餐明细只记组合项目这一层；展示按「执行科室 → 组合名称」升序（不改存储顺序） */
const pkgDetailRows = computed(() => (pkgForm.value?.items || []).map((code) => {
  const c = comboByCode.value.get(String(code))
  const sum = comboItemSum(c)
  return {
    code: String(code),
    name: c?.comboName || String(code),
    dept: c?.deptName || '',
    price: Number(c?.price || 0),
    std: Number(c?.price || 0),
    sumItem: sum,
    def: comboDefaultPrice(c),
    items: (c?.items || []).length
  }
}).sort((a, b) => cmpCombo({ deptName: a.dept, comboName: a.name, comboCode: a.code }, { deptName: b.dept, comboName: b.name, comboCode: b.code })))
/** 加入一个组合项目：明细只加组合这一行，组内体检项目到场登记时按组合自动展开 */
function addComboToForm(cb) {
  const f = pkgForm.value
  if (!f || !cb?.comboCode) return
  const items = [...(f.items || [])]
  const prices = { ...(f.prices || {}) }
  if (!items.includes(cb.comboCode)) items.push(cb.comboCode)
  if (prices[cb.comboCode] == null) prices[cb.comboCode] = comboDefaultPrice(comboByCode.value.get(String(cb.comboCode)) || cb)
  f.items = items
  f.prices = prices
  f.comboCodes = items
}
/** 老套餐（明细里存的是展开后的体检项目）回显：按「整组覆盖」折回组合行，并去掉被更大组合整体包含的小组合 */
function inferComboCodes(items) {
  const set = new Set((items || []).map(String))
  const full = comboLib.value.filter((c) => (c.items || []).length && c.items.every((i) => set.has(i.code)))
  const sets = new Map(full.map((c) => [c.comboCode, new Set((c.items || []).map((i) => i.code))]))
  return full
    .filter((c) => !full.some((o) => o.comboCode !== c.comboCode
      && (o.items || []).length > (c.items || []).length
      && (c.items || []).every((i) => sets.get(o.comboCode).has(i.code))))
    .map((c) => c.comboCode)
}

/* ================= 套餐项目选择：视图替换（只选组合项目） ================= */
const pkgPicking = ref(false)
const pkgPickRef = ref(null)
const pickSel = reactive({ combo: [] })
/** 面板里的勾选由子组件 change 事件实时回传 */
const pickLive = reactive({ count: 0, sum: 0 })
function onPickChange(e) {
  pickLive.count = Number(e?.count || 0)
  pickLive.sum = Number(e?.sum || 0)
}
const pickCount = computed(() => pickLive.count)
const pickSum = computed(() => pickLive.sum)
/** 已经进套餐的组合编码：选择器里显示「已添加」并禁选，避免重复 */
const pickAlready = computed(() => (pkgForm.value?.items || []))
/** 重复明细校验时，套餐里已添加的组合也要比对 */
const pkgDupExtra = computed(() => (pkgForm.value?.items || []).map((c) => ({
  comboCode: String(c), comboName: comboByCode.value.get(String(c))?.comboName || String(c)
})))
/** 再次打开选择器时，用上次勾选回显 */
const pickBasket = computed(() => pickSel.combo)
const pkgPickSex = computed(() => (pkgForm.value?.target === '男' ? '1' : pkgForm.value?.target === '女' ? '2' : ''))

async function openPkgPick() {
  pickSel.combo = []
  pickLive.count = 0
  pickLive.sum = 0
  await Promise.all([loadComboLib(), loadItemLib()])
  pkgPicking.value = true
}
/** 把面板里勾的存回 pickSel（确定前调） */
function syncPickPanel() {
  const b = pkgPickRef.value?.basket || []
  pickSel.combo = Array.isArray(b) ? b.slice() : []
}
function clearPick() {
  pickSel.combo = []
  pickLive.count = 0
  pickLive.sum = 0
  pkgPickRef.value?.reset?.()
}
/** 选择器数据源：只读数据库组合项目表（pe_combo + 组内明细），按 100/页给面板分页 */
function loadPickSource(p) {
  const kw = String(p?.keyword || '').trim().toLowerCase()
  const cur = Math.max(1, Number(p?.current || 1))
  const size = Math.max(1, Number(p?.size || 100))
  const list = comboLib.value
    .filter((c) => !kw || `${c.comboName}${c.comboCode}${c.deptName || ''}`.toLowerCase().includes(kw))
    .map((c) => ({ comboCode: c.comboCode, comboName: c.comboName, deptName: c.deptName, price: c.price, sexFlag: '' }))
  return Promise.resolve({ total: list.length, records: list.slice((cur - 1) * size, cur * size) })
}
/** 确定并带回：勾一个组合就在明细里落一行组合项目（不展开成体检项目） */
async function applyPick() {
  syncPickPanel()
  const f = pkgForm.value
  if (!f) return
  // 面板勾选时要先按体检项目编号查重（异步，组合多时会慢一两秒），手快点「确定并带回」时篮子可能还没落好；
  // 这里短轮询等它（最多约 3s），等待期间给个轻提示，避免“点了没反应”
  let waits = 0
  let hinted = false
  while (!pickSel.combo.length && waits < 25) {
    if (!hinted && waits >= 2) { hinted = true; ElMessage.info('正在校验组合项目，请稍候…') }
    await new Promise((r) => setTimeout(r, 120))
    syncPickPanel()
    waits += 1
  }
  if (!pickSel.combo.length) return toast('请先勾选组合项目')
  // 首次进抽屉时组合库可能还没加载完，先补一次，避免“带回后明细没变化”
  if (!comboLib.value.length) {
    try { await loadComboLib() } catch (e) { /* 组合库失败时走下面的未取到提示 */ }
  }
  let added = 0
  const miss = []
  for (const cb of pickSel.combo) {
    const full = comboByCode.value.get(String(cb.comboCode))
    if (!full) { miss.push(String(cb.comboCode)); continue }
    if (!(f.items || []).includes(full.comboCode)) added += 1
    addComboToForm(full)
  }
  pickSel.combo = []
  pkgPicking.value = false
  if (!added) {
    toast(miss.length ? `组合库未取到 ${miss.slice(0, 3).join('、')}${miss.length > 3 ? ' 等' : ''}，请刷新后重试` : '所选组合已在套餐里')
    return
  }
  toast(`已带回 ${added} 个组合项目${miss.length ? `，${miss.length} 个未取到` : ''}`)
}

/* ================= 选择套餐（体检套餐表 pe_package）→ 把套餐里的组合项目并入明细 ================= */
const pkgPkgDlg = ref(false)
const pkgPkgQ = ref('')
const pkgPkgLoading = ref(false)
const pkgPkgRows = ref([])
const pkgPkgTotal = ref(0)
const pkgPkgPick = ref([])          // 选中的套餐 id
const pkgPkgApplying = ref(false)   // 「确定并带回」处理中：按钮转「带入中…」并禁用，避免连点/误判没反应
const pkgPkgStep = ref('')          // 处理进度文案（读取套餐详情 x/y、按编号查重）
const pkgPkgCache = ref({})         // id → { name, combos:[{comboCode,comboName,price,deptName}] }
let pkgPkgTimer = null

function openPkgPkgDlg() {
  if (!pkgForm.value) return
  pkgPkgPick.value = []
  pkgPkgQ.value = ''
  pkgPkgDlg.value = true
  loadComboLib()
  searchPkgPkg()
}
function onPkgPkgInput() {
  clearTimeout(pkgPkgTimer)
  pkgPkgTimer = setTimeout(searchPkgPkg, 260)
}
async function searchPkgPkg() {
  pkgPkgLoading.value = true
  try {
    const r = await tryApi(regApi.packages({ keyword: String(pkgPkgQ.value || '').trim(), current: 1, size: 100 }), null)
    const rec = r?.records || (Array.isArray(r) ? r : [])
    pkgPkgRows.value = rec.map((x) => ({
      id: String(x.packageId || x.id || ''),
      code: x.packageCode || '',
      name: x.packageName || '',
      price: Number(x.price || 0),
      orig: Number(x.originalPrice || 0),
      sex: x.sexLimit || '0',
      category: x.category || '',
      comboCount: Number(x.comboCount || 0)
    })).filter((x) => x.id && x.name)
    pkgPkgTotal.value = Number(r?.total || pkgPkgRows.value.length)
  } finally {
    pkgPkgLoading.value = false
  }
}
const pkgPkgPicked = computed(() => pkgPkgRows.value.filter((r) => pkgPkgPick.value.includes(r.id)))
const pkgPkgSexText = (s) => (s === '1' ? '男' : s === '2' ? '女' : '不限')
function togglePkgPkg(row, e) {
  const list = pkgPkgPick.value.filter((id) => id !== row.id)
  if (e.target.checked) list.push(row.id)
  pkgPkgPick.value = list
}
function togglePkgPkgAll(e) {
  pkgPkgPick.value = e.target.checked ? pkgPkgRows.value.map((r) => r.id) : []
}
/** 取套餐详情里的组合项目（per 套餐缓存，避免重复请求） */
async function pkgCombosOf(id) {
  if (pkgPkgCache.value[id]) return pkgPkgCache.value[id]
  const d = await tryApi(regApi.packageDetail(id), null)
  const combos = (d?.comboList || d?.combos || []).map((c) => ({
    comboCode: String(c.comboCode || c.code || ''),
    comboName: c.comboName || c.name || '',
    price: Number(c.price || 0),
    deptName: c.deptName || ''
  })).filter((c) => c.comboCode)
  pkgPkgCache.value = { ...pkgPkgCache.value, [id]: { name: d?.packageName || '', combos } }
  return pkgPkgCache.value[id]
}
/** 组合的体检项目（按编号），优先用已加载的组合库，缺的再查接口 */
const subsCacheU1 = new Map()
async function comboSubsU1(code) {
  const k = String(code || '').trim()
  if (!k) return []
  const hit = comboByCode.value.get(k)
  if (hit && (hit.items || []).length) return hit.items.map((i) => ({ code: i.code, name: i.name }))
  if (subsCacheU1.has(k)) return subsCacheU1.get(k)
  let arr = []
  try {
    const list = (await regApi.comboSubs(k)) || []
    arr = (list || []).map((x) => ({ code: String(x.subCode ?? x.code ?? x.itemCode ?? '').trim(), name: x.subName || x.name || '' })).filter((x) => x.code)
  } catch (e) { arr = [] }
  subsCacheU1.set(k, arr)
  return arr
}
/** 确定：把所选套餐的组合项目并入当前套餐明细（按体检项目编号查重，重复的弹提醒并跳过） */
async function applyPkgPkg() {
  const f = pkgForm.value
  if (!f) return
  if (pkgPkgApplying.value) return
  if (!pkgPkgPick.value.length) return toast('请先勾选套餐')
  pkgPkgApplying.value = true
  pkgPkgStep.value = '正在准备组合项目库…'
  try {
    await loadComboLib()
    const pkgCnt = pkgPkgPick.value.length
    const incoming = []
    const empty = []
    let seq = 0
    for (const id of pkgPkgPick.value) {
      seq += 1
      const row = pkgPkgRows.value.find((r) => r.id === id)
      // 逐个套餐取详情，把进度写出来：套餐组合多时不会让人以为“没反应”
      pkgPkgStep.value = pkgCnt > 1 ? `正在读取套餐 ${seq}/${pkgCnt}：${row?.name || id}` : `正在读取套餐组合：${row?.name || id}`
      const pk = await pkgCombosOf(id)
      if (!pk || !pk.combos.length) { empty.push(row?.name || id); continue }
      for (const cb of pk.combos) {
        if (incoming.some((x) => x.comboCode === cb.comboCode)) continue
        incoming.push({ comboCode: cb.comboCode, comboName: cb.comboName || cb.comboCode })
      }
    }
    const existing = (f.items || []).map((c) => ({ comboCode: String(c), comboName: comboByCode.value.get(String(c))?.comboName || String(c) }))
    // 按体检项目编号查重：带入的组合与「明细里已有的组合」同编号即弹提醒并跳过（套餐自身内部重叠不算重复录入）
    const oldCodes = new Set(existing.map((x) => x.comboCode))
    pkgPkgStep.value = `正在按体检项目编号查重（${incoming.length} 个组合）…`
    const blockedAll = await dupByItemCode([...existing, ...incoming], comboSubsU1)
    const blocked = blockedAll
      .filter((b) => !oldCodes.has(b.comboCode) && b.hits.some((h) => oldCodes.has(h.comboCode)))
    const blockedCodes = new Set(blocked.map((b) => b.comboCode))
    let added = 0
    let dup = 0
    for (const cb of incoming) {
      if (blockedCodes.has(cb.comboCode)) { dup += 1; continue }
      if ((f.items || []).includes(cb.comboCode)) { dup += 1; continue }
      addComboToForm(comboByCode.value.get(cb.comboCode) || cb)
      added += 1
    }
    pkgPkgDlg.value = false
    pkgPkgPick.value = []
    if (blocked.length) {
      ElMessageBox.alert(dupBlockHtml(blocked), '组合项目明细重复（按体检项目编号）',
        { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' }).catch(() => {})
    }
    if (!added) {
      if (!blocked.length) {
        ElMessage.warning(empty.length
          ? `所选套餐在套餐表里没有组合明细，未带入：${empty.join('、')}`
          : '所选套餐的组合项目都已在明细里')
      }
      return
    }
    const tail = [dup ? `${dup} 个组合因编号重复已跳过` : '', empty.length ? `${empty.length} 个套餐无组合明细` : ''].filter(Boolean).join('，')
    ElMessage.success(`已从 ${pkgCnt} 个套餐带入 ${added} 个组合项目${tail ? `（${tail}）` : ''}`)
  } catch (e) {
    // 任何环节出错都给明确提示，绝不留下“点了没反应”的状态
    ElMessage.error(`带入失败：${(e && e.message) || e || '未知错误'}`)
  } finally {
    pkgPkgApplying.value = false
    pkgPkgStep.value = ''
  }
}

/* ================= 合同金额 / 约定人数：按「该合同名下的名单人数 + 单位套餐」实时计算 ================= */
/** 抽屉里正在编辑的合同（编辑已有合同 → 取该合同；新增合同还没挂名单） */
const formContract = computed(() => {
  const u = current.value
  if (!u || !contractForm.id) return null
  return (u.contracts || []).find((c) => c.id === contractForm.id) || null
})

/** 约定人数 = 该合同名下的名单人数（导入名单时选哪份合同，人就算到哪份合同） */
const contractPeopleAuto = computed(() => (formContract.value ? Number(formContract.value.people || 0) : 0))

/** 该合同各套餐人数：按名单里「套餐名」归堆（名单只取了前 200 条时按比例放大到该合同人数） */
const pkgPeopleStat = computed(() => {
  const u = current.value
  if (!u) return []
  const cid = formContract.value ? formContract.value.id : ''
  const rows = (rosterOf(u) || []).filter((r) => cid && r.contractId === cid)
  const total = contractPeopleAuto.value
  const scale = rows.length && total > rows.length ? total / rows.length : 1
  const byName = new Map()
  for (const r of rows) byName.set(r.pkg, (byName.get(r.pkg) || 0) + 1)
  return (u.pkgList || [])
    .filter((p) => p.status !== '停用')
    .map((p) => ({
      code: p.code,
      name: p.name,
      price: Number(p.price || 0),
      // 有名单时按名单套餐归堆；该合同还没导名单时不计人数
      people: rows.length ? Math.round((byName.get(p.name) || 0) * scale) : 0
    }))
})

/** 合同金额自动值 = Σ(套餐协议单价 × 该套餐人数)；未分到套餐的人不计入，算不出就返回 0 */
const contractAmountAuto = computed(() => {
  const u = current.value
  if (!u) return 0
  const stat = pkgPeopleStat.value
  if (!stat.length) return 0
  const sum = stat.reduce((a, p) => a + p.price * p.people, 0)
  return Math.round(sum * 100) / 100
})

/** true = 用户手改过金额，之后不再被自动值覆盖（可点「恢复自动」） */
const amountManual = ref(false)
let amountSyncing = false
function autoAmountText() {
  const v = contractAmountAuto.value
  return v ? v.toFixed(2) : ''
}
function syncAutoAmount() {
  if (amountManual.value) return
  const txt = autoAmountText()
  if (!txt) return // 单位还没维护套餐（或套餐没人数）时算不出金额，保留原值
  amountSyncing = true
  contractForm.amount = txt
  nextTick(() => { amountSyncing = false })
}
function onAmountInput() { if (!amountSyncing) amountManual.value = true }
function resetAmount() {
  amountManual.value = false
  syncAutoAmount()
}
/** 打开合同抽屉时铺自动值：人数一律取名单人数；金额有套餐且算得出才覆盖 */
function applyAutoContractFields() {
  amountManual.value = false
  contractForm.people = String(contractPeopleAuto.value || 0)
  const txt = autoAmountText()
  if (txt) contractForm.amount = txt
}
// 套餐/名单变化（打开单位、改套餐、导入名单）→ 合同金额跟着变
watch(contractAmountAuto, () => syncAutoAmount())
// 名单人数变化 → 约定人数跟着变
watch(contractPeopleAuto, (v) => { contractForm.people = String(v || 0) })

/* ================= 主表操作 ================= */
function toggleRow(u) {
  selId.value = u.id
  openId.value = openId.value === u.id ? '' : u.id
  subTab.value = 'contracts'
  ensureDetail(u)
  ensureRoster(u)
}

/** 展开单位时补齐合同 / 收款 / 套餐（真实接口，只拉一次）。 */
async function ensureDetail(u) {
  if (!u || u.loaded) return
  u.loaded = true
  const [cs, rc, pk] = await Promise.all([
    tryApi(unit1Api.contracts(u.id), []),
    tryApi(unit1Api.receipts(u.id), []),
    tryApi(unit1Api.comboOptions(u.id), [])
  ])
  u.contracts = (cs || []).map((c) => ({
    id: String(c.contractId || ''),
    no: c.contractNo || '—',
    name: c.contractName || '单位合同',
    type: c.examType || '健康体检',
    from: c.startDate || '—',
    to: c.endDate || '—',
    people: Number(c.people || 0),
    amount: Number(c.amount || 0),
    settled: Number(c.received || 0),
    status: Number(c.status) === 1 ? '执行中' : '已结束',
    contact: c.contactName || '',
    phone: c.contactPhone || '',
    // 四段式字段（后端 grp_contract 已补齐）
    isEmployer: Number(c.isEmployer) === 0 ? '否' : '是',
    payAfter: Number(c.payAfter) ? '是' : '否',
    activeMonitor: Number(c.activeMonitor) ? '是' : '否',
    quotaSettle: Number(c.quotaSettle) ? '是' : '否',
    radioExam: Number(c.radioExam) ? '是' : '否',
    intentAmount: Number(c.intentAmount || 0),
    prepayAmount: Number(c.prepayAmount || 0),
    overRate: Number(c.overRate || 0),
    staffTotal: Number(c.staffTotal || 0),
    staffFemale: Number(c.staffFemale || 0),
    produceTotal: Number(c.produceTotal || 0),
    produceFemale: Number(c.produceFemale || 0),
    hazardTotal: Number(c.hazardTotal || 0),
    hazardFemale: Number(c.hazardFemale || 0),
    outsourceCount: Number(c.outsourceCount || 0),
    bankCard: c.bankCard || '',
    bankName: c.bankName || '',
    specialReq: c.specialReq || '',
    remark: c.remark || ''
  }))
  u.records = (rc || []).map((r) => ({
    date: r.date || '—',
    no: r.no || '—',
    way: r.way || '—',
    amount: Number(r.amount || 0),
    op: r.op || '—',
    note: r.note || ''
  }))
  u.pkgList = (pk || []).map((p) => {
    const its = p.itemList || []
    return {
    id: String(p.comboId || ''),
    code: p.code || '',
    name: p.name || '单位套餐',
    price: Number(p.price || 0),
    original: Number(p.originalPrice || 0),
    target: '不限',
    status: Number(p.activeFlag) === 0 ? '停用' : '启用',
    post: '不限',
    desc: '',
    used: Number(p.usedCount || 0),
    // 明细按真实编码存，编辑套餐时用编码回显；名字、协议单价与行类型（1=组合项目 2=体检项目）一并带回
    itemList: its.map((i) => ({
      code: String(i.code || ''), name: i.name || '', price: Number(i.price || 0),
      dept: i.dept || '', itemType: Number(i.itemType || 2)
    })).filter((i) => i.code),
    items: its.map((i) => String(i.code || '')).filter(Boolean),
    itemPrices: Object.fromEntries(its.map((i) => [String(i.code || ''), Number(i.price || 0)])),
    itemNames: its.length ? its.map((i) => i.name).filter(Boolean) : (p.itemNames ? String(p.itemNames).split(',').filter(Boolean) : new Array(Number(p.itemCount || 0)).fill(''))
    }
  })
  u.pkgs = u.pkgList.filter((p) => p.status === '启用').map((p) => p.code)
}

function ensureRoster(u) {
  if (!u || rosterCache[u.id]) return
  unit1Api.roster({ unitId: u.id, current: 1, size: 200 }).then((res) => {
    u.people = Number(res?.total || 0)
    rosterCache[u.id] = (res?.records || []).map((r) => ({
      personId: String(r.personId || ''),
      rosterId: String(r.rosterId || ''),
      no: r.no || '',
      name: r.name || '—',
      idCard: r.idCard || '',
      sex: r.sex || '男',
      age: r.age || '—',
      dept: r.dept || '—',
      pkg: r.pkgName || '未分配',
      contractId: String(r.contractId || ''),
      contractName: r.contractName || '',
      contractNo: r.contractNo || '',
      status: r.examStatus || '待检',
      hasOrder: !!Number(r.hasOrder || 0),
      phone: r.phone || '—'
    }))
  }).catch(() => { rosterCache[u.id] = [] })
}

/* ================= 数据加载 ================= */
async function fetchAllUnits() {
  // 后端 /admin/v2/unit/page 单页最多 100 条，这里循环把所有单位取全，避免只显示前 100 家
  const first = await unitApi.page({ current: 1, size: 100 })
  let records = first?.records || []
  const total = Number(first?.total || records.length)
  const pages = Math.min(Math.ceil(total / 100), 60)
  const rest = []
  for (let c = 2; c <= pages; c++) rest.push(unitApi.page({ current: c, size: 100 }).catch(() => null))
  const list = await Promise.all(rest)
  list.forEach((p) => { records = records.concat(p?.records || []) })
  return { records, total }
}

async function fetchAllStats(total) {
  // 统计口径同样分页取全（单页最多 500 条）
  const stat = {}
  const pages = Math.min(Math.ceil(total / 500), 10)
  const reqs = []
  for (let c = 1; c <= pages; c++) reqs.push(tryApi(unit1Api.overview({ current: c, size: 500 }), { records: [] }))
  const list = await Promise.all(reqs)
  list.forEach((ov) => { (ov.records || []).forEach((r) => { stat[String(r.unitId)] = r }) })
  return stat
}

async function loadFromApi() {
  // 基础档案走既有 /admin/v2/unit，统计口径（在册/已检/待结算/合同数）走 /admin/v2/unit1/overview
  const { records, total } = await fetchAllUnits()
  if (!records.length) return false
  const stat = await fetchAllStats(total)
  units.value = records.map((r) => {
    const id = String(r.organizationArchivesId)
    const s = stat[id] || {}
    const api = { ...r, ...s }
    const v = (a, b) => (a === undefined || a === null || a === '' ? (b ?? '') : a)
    return {
      id,
      api,
      name: v(api.name, '—'),
      code: v(api.code, api.organizationCode || '—'),
      type: v(api.type, api.organizationTypeName || '单位'),
      area: v(api.area, '—'),
      areaCode: v(api.areaCode, ''),
      industry: v(api.industry, api.industryCategory || '—'),
      scale: v(api.scale, api.enterpriseScale || '—'),
      economicType: v(api.economicType, ''),
      credit: v(api.credit, api.creditCode || '—'),
      orgCode: v(api.orgCode, api.organizationStructureCode || ''),
      legal: v(api.legal, api.legalPerson || '—'),
      legalIdCard: v(api.legalIdCard, api.legalPersonCertificateNo ?? ''),
      reportNo: v(api.reportNo, ''),
      hideFlagName: v(api.hideFlagName, Number(api.hideFlag) === 1 ? '隐藏' : '非隐藏'),
      contact: v(api.contactName, '—'),
      phone: v(api.contactPhone, '—'),
      introducer: v(api.introducer, ''),
      introducerPhone: v(api.introducerPhone, ''),
      email: v(api.email, ''),
      fax: v(api.fax, ''),
      postCode: v(api.postCode, ''),
      manager: v(api.customerManager, '—'),
      level: v(api.customerLevel, '常规客户'),
      addr: v(api.addr, api.address || '—'),
      remark: v(api.remark, ''),
      created: v(api.created, '—'),
      hidden: Number(api.hideFlag) === 1,
      people: Number(s.people || 0),
      examined: Number(s.examined || 0),
      pending: Number(s.pending || 0),
      submitted: Number(s.submitFlag || r.submitFlag) === 1,
      contractCount: Number(s.contractCount || 0),
      contracts: [], records: [], pkgs: [], pkgList: [], loaded: false
    }
  })
  selId.value = units.value[0]?.id || ''
  openId.value = selId.value
  ensureDetail(units.value[0])
  ensureRoster(units.value[0])
  return true
}

async function reload(silent = false) {
  try {
    const ok = await loadFromApi()
    if (!ok) {
      // 单位档案为空时展示空态
      units.value = []
      selId.value = ''
      openId.value = ''
      if (!silent) toast('暂无单位数据，可在右侧「新增单位」开始录入')
    } else if (!silent) toast('已刷新')
  } catch (e) {
    units.value = []
    selId.value = ''
    openId.value = ''
    toast('单位列表加载失败：' + (e?.message || '请稍后重试'))
  }
}

/* ================= 抽屉基础 ================= */
function openDrawer(kind, title, sub, extra = '') {
  pkgForm.value = null
  drawer.value = kind
  dTitle.value = title
  dSub.value = sub || ''
  dExtra.value = extra || ''
}
function closeDrawer() {
  drawer.value = null
  pkgForm.value = null
  dExtra.value = ''
}

/* ================= 新增 / 修改单位 ================= */
function openUnit() {
  Object.assign(unitForm, { ...emptyUnitForm })
  ensureUnitDict()
  openDrawer('unit', '新增单位', '录入主体信息，保存后回列表可直接建合同')
}
function openUnitEdit() {
  const u = current.value
  if (!u) return toast('请先选择一个单位')
  const norm = (x) => (x === '—' || x === undefined || x === null ? '' : String(x))
  Object.assign(unitForm, {
    ...emptyUnitForm,
    id: u.id,
    name: norm(u.name),
    code: norm(u.code),
    type: ['单位', '团体'].includes(u.type) ? u.type : '单位',
    credit: norm(u.credit),
    area: norm(u.area),
    areaCode: norm(u.areaCode),
    industry: norm(u.industry),
    scale: norm(u.scale),
    economicType: norm(u.economicType),
    orgCode: norm(u.orgCode),
    legal: norm(u.legal),
    legalIdCard: norm(u.legalIdCard),
    hideFlagName: u.hidden ? '隐藏' : '非隐藏',
    reportNo: norm(u.reportNo),
    contact: norm(u.contact),
    phone: norm(u.phone),
    introducer: norm(u.introducer),
    introducerPhone: norm(u.introducerPhone),
    email: norm(u.email),
    fax: norm(u.fax),
    postCode: norm(u.postCode),
    manager: norm(u.manager),
    level: norm(u.level),
    addr: norm(u.addr),
    remark: norm(u.remark)
  })
  ensureUnitDict()
  openDrawer('unit', '修改单位', `${u.name || ''} · 保存后列表与合同里的单位信息一起更新`, unitForm.code)
}
async function saveUnit() {
  // 必填 / 格式校验：填错或没填的字段闪红框
  const miss = []
  const badKeys = []
  const req = (key, label, val) => {
    if (isBlank(val)) { miss.push(label + '未填'); badKeys.push(key) }
  }
  req('u.name', '单位名称', unitForm.name)
  req('u.type', '单位类型', unitForm.type)
  req('u.credit', '社会信用代码', unitForm.credit)
  if (unitForm.credit && !isCreditCode(unitForm.credit)) { miss.push('社会信用代码应为 18 位数字/字母'); badKeys.push('u.credit') }
  if (unitForm.legalIdCard && !/^\d{17}[\dXx]$/.test(String(unitForm.legalIdCard).trim())) { miss.push('法人证件号应为 18 位身份证号'); badKeys.push('u.legalIdCard') }
  if (unitForm.phone && !isPhone(unitForm.phone)) { miss.push('联系电话格式不正确'); badKeys.push('u.phone') }
  if (unitForm.introducerPhone && !isPhone(unitForm.introducerPhone)) { miss.push('介绍人电话格式不正确'); badKeys.push('u.introPhone') }
  if (unitForm.postCode && !isZip(unitForm.postCode)) { miss.push('邮政编码应为 6 位数字'); badKeys.push('u.postCode') }
  if (unitForm.email && !isEmail(unitForm.email)) { miss.push('电子邮箱格式不正确'); badKeys.push('u.email') }
  if (unitForm.areaCode && !isAreaCode(unitForm.areaCode)) { miss.push('所在区编码应为 6 位数字'); badKeys.push('u.areaCode') }
  if (miss.length) {
    const root = document.querySelector('.drawer.on .db')
    if (root) clearAllBad(root)
    markBad([...new Set(badKeys)], root || document)
    return toast('还有 ' + miss.length + ' 项填写不正确：' + miss.join('；'))
  }
  const isEdit = !!unitForm.id
  try {
    const res = await unit1Api.unitSave({
      unitId: unitForm.id || '',
      name: unitForm.name.trim(),
      type: unitForm.type,
      area: unitForm.area,
      areaCode: unitForm.areaCode,
      industry: unitForm.industry,
      scale: unitForm.scale,
      economicType: unitForm.economicType,
      orgCode: unitForm.orgCode,
      credit: unitForm.credit,
      legal: unitForm.legal,
      legalIdCard: unitForm.legalIdCard,
      hideFlag: unitForm.hideFlagName === '隐藏' ? 1 : 0,
      reportNo: unitForm.reportNo,
      contact: unitForm.contact,
      phone: unitForm.phone,
      introducer: unitForm.introducer,
      introducerPhone: unitForm.introducerPhone,
      email: unitForm.email,
      fax: unitForm.fax,
      postCode: unitForm.postCode,
      manager: unitForm.manager,
      level: unitForm.level,
      addr: unitForm.addr,
      remark: unitForm.remark
    })
    closeDrawer()
    await reload()
    selId.value = String(res.unitId)
    openId.value = selId.value
    toast(isEdit ? '单位已更新' : '单位已创建，可在右侧继续新增合同')
    ElMessage.success(isEdit ? '单位已更新' : '单位已保存')
  } catch (e) {
    ElMessage.error(e.message || '单位保存失败')
  }
}

/* 抽屉里任何字段一改，就把它自己的红框摘掉（事件委托，不用逐个绑 @input） */
function onFieldEdit(ev) {
  clearBadFromEvent(ev)
}

/* ================= 合同 ================= */
function openContract(c) {
  const u = current.value
  if (!u) return toast('请先选择一个单位')
  ensureUnitDict()
  const y = new Date().getFullYear()
  const dash = (v) => (v && v !== '—' ? v : '')
  // 单位信息块：取当前单位档案预填，保存合同时可同步回单位档案
  Object.assign(ctUnit, {
    name: dash(u.name), type: dash(u.type) || '团体', credit: dash(u.credit), orgCode: u.orgCode || '',
    legal: dash(u.legal), area: dash(u.area), areaCode: u.areaCode || '', industry: dash(u.industry),
    economicType: u.economicType || '', scale: dash(u.scale), postCode: u.postCode || '',
    contact: dash(u.contact), phone: dash(u.phone), introducer: u.introducer || '',
    introducerPhone: u.introducerPhone || '', email: u.email || '', fax: u.fax || '',
    addr: dash(u.addr), remark: u.remark || ''
  })
  ctSyncUnit.value = true
  if (c) {
    Object.assign(contractForm, {
      id: c.id || '',
      editing: true,
      no: c.no, name: c.name, type: c.type, amount: String(c.amount || 0),
      people: String(c.people || 0), status: c.status, from: c.from, to: c.to,
      contact: c.contact || u.contact || '', phone: c.phone || u.phone || '', remark: c.remark || '',
      isEmployer: yn(c.isEmployer), payAfter: yn(c.payAfter), activeMonitor: yn(c.activeMonitor),
      quotaSettle: yn(c.quotaSettle), radioExam: yn(c.radioExam),
      intentAmount: String(c.intentAmount || 0), prepayAmount: String(c.prepayAmount || 0),
      overRate: String(c.overRate || 0),
      staffTotal: String(c.staffTotal || 0), staffFemale: String(c.staffFemale || 0),
      produceTotal: String(c.produceTotal || 0), produceFemale: String(c.produceFemale || 0),
      hazardTotal: String(c.hazardTotal || 0), hazardFemale: String(c.hazardFemale || 0),
      outsourceCount: String(c.outsourceCount || 0),
      bankCard: c.bankCard || '', bankName: c.bankName || '', specialReq: c.specialReq || ''
    })
    // 编辑也实时覆盖：金额按套餐重算、人数取名单人数
    applyAutoContractFields()
    openDrawer('contract', '修改单位合同', `${u.name} · ${c.no}`)
  } else {
    Object.assign(contractForm, {
      id: '', editing: false, no: '', name: `${u.name.slice(0, 6)} ${y} 年度职工体检`, type: '职业病体检 · 在岗期间',
      amount: '', people: '0', status: '执行中',
      from: `${y}-01-01`, to: `${y}-12-31`, contact: u.contact === '—' ? '' : u.contact,
      phone: u.phone === '—' ? '' : u.phone, remark: '',
      isEmployer: '是', payAfter: '否', activeMonitor: '否', quotaSettle: '否', radioExam: '否',
      intentAmount: '', prepayAmount: '', overRate: '0',
      staffTotal: '0', staffFemale: '0', produceTotal: '0', produceFemale: '0',
      hazardTotal: '0', hazardFemale: '0', outsourceCount: '0',
      bankCard: '', bankName: '', specialReq: ''
    })
    amountManual.value = false
    applyAutoContractFields()
    openDrawer('contract', '新增单位合同', `${u.name} · 保存后出现在子表第一行`)
  }
}
async function saveContract() {
  const u = current.value
  if (!u) return
  // 必填 / 格式校验：不合格的字段直接闪红框（data-k → .hms-bad），一眼看到是哪一个
  const miss = []
  const badKeys = []
  const req = (key, label, val) => {
    if (isBlank(val)) { miss.push(label + '未填'); badKeys.push(key); return false }
    return true
  }
  req('c.name', '单位合同名称', contractForm.name)
  req('c.isEmployer', '是否用工单位', contractForm.isEmployer)
  req('c.payAfter', '是否付费后体检', contractForm.payAfter)
  req('c.quotaSettle', '是否定额结算', contractForm.quotaSettle)
  req('c.activeMonitor', '是否主动监测', contractForm.activeMonitor)
  req('c.from', '开始日期', contractForm.from)
  req('c.to', '结束日期', contractForm.to)
  if (contractForm.from && contractForm.to && contractForm.to < contractForm.from) {
    miss.push('结束日期早于开始日期'); badKeys.push('c.to')
  }
  // 单位名称是合同归属主体，永远必填
  req('u.name', '单位名称', ctUnit.name)
  if (ctSyncUnit.value) {
    // 勾了「更新单位信息」时把单位档案一起写回。
    // 职业病体检按职业卫生报备口径要求单位主体信息齐全（图上打星的那 9 项）；
    // 非职业病体检只要求单位名称，免得老档案的历史缺项把合同保存挡住，其余字段有值才校验格式
    if (ctIsOcc.value) {
      req('u.industry', '行业类别', ctUnit.industry)
      req('u.economicType', '经济类型', ctUnit.economicType)
      req('u.scale', '企业规模', ctUnit.scale)
      req('u.contact', '联系人', ctUnit.contact)
      req('u.phone', '联系电话', ctUnit.phone)
      req('u.area', '所在区名称', ctUnit.area)
      req('u.areaCode', '所在区编码', ctUnit.areaCode)
      req('u.postCode', '邮政编码', ctUnit.postCode)
      req('u.addr', '单位地址', ctUnit.addr)
    }
    if (ctUnit.credit && !isCreditCode(ctUnit.credit)) { miss.push('社会信用代码应为 18 位数字/字母'); badKeys.push('u.credit') }
    if (ctUnit.phone && !isPhone(ctUnit.phone)) { miss.push('联系电话格式不正确'); badKeys.push('u.phone') }
    if (ctUnit.introducerPhone && !isPhone(ctUnit.introducerPhone)) { miss.push('介绍人电话格式不正确'); badKeys.push('u.introPhone') }
    if (ctUnit.areaCode && !isAreaCode(ctUnit.areaCode)) { miss.push('所在区编码应为 6 位数字'); badKeys.push('u.areaCode') }
    if (ctUnit.postCode && !isZip(ctUnit.postCode)) { miss.push('邮政编码应为 6 位数字'); badKeys.push('u.postCode') }
    if (ctUnit.email && !isEmail(ctUnit.email)) { miss.push('电子邮箱格式不正确'); badKeys.push('u.email') }
  }
  // 人数/比例口径
  const n = (v) => Number(String(v ?? '').replace(/[^\d.-]/g, '') || 0)
  if (n(contractForm.staffFemale) > n(contractForm.staffTotal)) {
    miss.push('职工女总人数多于职工总人数'); badKeys.push('c.staffFemale', 'c.staffTotal')
  }
  if (n(contractForm.hazardFemale) > n(contractForm.hazardTotal)) {
    miss.push('接害女职工多于接害总人数'); badKeys.push('c.hazardFemale', 'c.hazardTotal')
  }
  if (contractForm.overRate !== '' && (n(contractForm.overRate) < 0 || n(contractForm.overRate) > 100)) {
    miss.push('超额比例应在 0-100 之间'); badKeys.push('c.overRate')
  }
  if (miss.length) {
    // 先清掉上一轮的红框，再按 keys 依次点亮并滚到第一个
    const root = document.querySelector('.drawer.on .db')
    if (root) clearAllBad(root)
    markBad([...new Set(badKeys)], root || document)
    return toast('还有 ' + miss.length + ' 项填写不正确：' + miss.slice(0, 3).join('；') + (miss.length > 3 ? ' 等' : ''))
  }
  const amount = Number(String(contractForm.amount).replace(/[^\d.]/g, '') || 0)
  const row = {
    id: contractForm.id || '',
    // 合同编号由后端按 HT + 年份后两位 + 4 位流水生成，前端不再拼假号
    no: contractForm.no || '',
    name: contractForm.name.trim(),
    type: contractForm.type,
    from: contractForm.from,
    to: contractForm.to,
    people: Number(contractForm.people || 0),
    amount,
    settled: 0,
    status: contractForm.status,
    contact: ctUnit.contact,
    phone: ctUnit.phone
  }
  try {
    // 勾选「更新单位信息」时先落单位档案，再存合同
    if (ctSyncUnit.value) {
      await unit1Api.unitSave({
        unitId: u.id,
        name: ctUnit.name.trim(),
        type: ctUnit.type,
        area: ctUnit.area,
        areaCode: ctUnit.areaCode,
        industry: ctUnit.industry,
        scale: ctUnit.scale,
        economicType: ctUnit.economicType,
        orgCode: ctUnit.orgCode,
        credit: ctUnit.credit,
        legal: ctUnit.legal,
        contact: ctUnit.contact,
        phone: ctUnit.phone,
        introducer: ctUnit.introducer,
        introducerPhone: ctUnit.introducerPhone,
        email: ctUnit.email,
        fax: ctUnit.fax,
        postCode: ctUnit.postCode,
        manager: u.manager === '—' ? '' : u.manager,
        level: u.level,
        addr: ctUnit.addr,
        remark: ctUnit.remark
      })
    }
    const res = await unit1Api.contractSave({
      unitId: u.id,
      contractId: row.id,
      contractNo: row.no,
      contractName: row.name,
      examType: row.type,
      startDate: row.from,
      endDate: row.to,
      contractAmount: row.amount,
      contractPeople: row.people,
      contactName: row.contact,
      contactPhone: row.phone,
      // 四段式字段（对齐「单位合同信息」版式）
      isEmployer: ynNum(contractForm.isEmployer),
      payAfter: ynNum(contractForm.payAfter),
      activeMonitor: ynNum(contractForm.activeMonitor),
      quotaSettle: ynNum(contractForm.quotaSettle),
      radioExam: ynNum(contractForm.radioExam),
      intentAmount: numOf(contractForm.intentAmount),
      prepayAmount: numOf(contractForm.prepayAmount),
      overRate: numOf(contractForm.overRate),
      staffTotal: numOf(contractForm.staffTotal),
      staffFemale: numOf(contractForm.staffFemale),
      produceTotal: numOf(contractForm.produceTotal),
      produceFemale: numOf(contractForm.produceFemale),
      hazardTotal: numOf(contractForm.hazardTotal),
      hazardFemale: numOf(contractForm.hazardFemale),
      outsourceCount: numOf(contractForm.outsourceCount),
      bankCard: contractForm.bankCard,
      bankName: contractForm.bankName,
      specialReq: contractForm.specialReq,
      remark: contractForm.remark
    })
    closeDrawer()
    u.loaded = false
    await ensureDetail(u)
    u.submitted = true
    subTab.value = 'contracts'
    openId.value = u.id
    ElMessage.success('合同已保存：' + res.contractNo)
  } catch (e) {
    ElMessage.error(e.message || '合同保存失败')
  }
}

/** 删除当前单位的一行合同。 */
async function delContract(c) {
  const u = current.value
  if (!u || !c) return
  try {
    await ElMessageBox.confirm(`确认删除合同「${c.name}（${c.no}）」？删除后不再出现在子表。`, '删除合同', { type: 'warning' })
  } catch (e) { return }
  try {
    await unit1Api.contractDelete({ contractId: c.id })
    u.loaded = false
    await ensureDetail(u)
    ElMessage.success('合同已删除')
  } catch (e) {
    ElMessage.error(e.message || '删除失败')
  }
}

/* ================= 导入名单 ================= */
/** 抽屉标题后面的「（该合同名单人数）合同名称」，跟着选中的合同变 */
const importContractText = computed(() => {
  const u = current.value
  if (!u) return ''
  const c = importContract(u)
  return `（${Number(c?.people || 0)}）${c ? c.name : '未建合同'}`
})
const dTitleExtra = computed(() => (drawer.value === 'import' ? importContractText.value : dExtra.value))
/* 身份证号解析与校验统一走 utils/idcard.js：18 位 + 校验位 + 出生日期，顺带算出性别与年龄 */
const importValidCount = computed(() => importRows.value.filter((r) => r.valid !== false).length)
const importBadCount = computed(() => importRows.value.filter((r) => r.valid === false).length)
/** 名单导入/结算默认挂到该单位当前执行中的合同（没有则取第一条） */
function activeContractOf(u) {
  if (!u || !Array.isArray(u.contracts)) return null
  return u.contracts.find((c) => c.status !== '已结束') || u.contracts[0] || null
}
/** 合同唯一键：优先 id，兜底合同编号（本地建档的合同可能还没 id） */
function contractKey(c) { return c ? (c.id || c.no || '') : '' }
/** 名单要导入到哪份合同：优先用户点选的那份，否则退回默认合同 */
function importContract(u) {
  const list = u?.contracts || []
  return list.find((c) => contractKey(c) === pickContractId.value) || activeContractOf(u)
}
/** 点合同行 = 选定名单导入合同（多合同时用来切换考点） */
/** 当前选中的导入合同是否职业病体检：决定预览表 / 已导入人员表要不要显示那 4 列 */
const impIsOcc = computed(() => isOccContract(importContract(current.value)))
function pickContract(u, c) {
  if (!u || !c) return
  pickContractId.value = contractKey(c)
  loadImpRoster()
}
function openImport() {
  const u = current.value
  if (!u) return toast('请先选择一个单位')
  importRows.value = []
  importFile.value = ''
  importHeaders.value = []
  // 换过单位、点选的合同不属于本单位时，落回默认合同
  if (!(u.contracts || []).some((c) => contractKey(c) === pickContractId.value)) {
    pickContractId.value = contractKey(activeContractOf(u))
  }
  openDrawer('import', '导入人员名单', `${u.name} · 支持 Excel / CSV，单次 ≤ 2000 行`)
  loadMapping()
  loadImpRoster()
}

/* -------- 选中合同已导入的人员（按 contract_id 拉名单） -------- */
const impRoster = ref([])
const impRosterTotal = ref(0)
const impRosterLoading = ref(false)
/** 未自动分配套餐的人 + 原因（后端按导入时同一套「阶段 + 危害因素」逻辑诊断） */
const impUn = ref([])
const impUnTotal = ref(0)
const impUnLoading = ref(false)
async function loadImpUnassigned() {
  const u = current.value
  const c = importContract(u)
  const cid = c?.id
  if (!u || !cid) { impUn.value = []; impUnTotal.value = 0; return }
  impUnLoading.value = true
  try {
    const res = await medTry(medApi.rosterUnassigned({ orgId: u.id, contractId: cid, current: 1, size: 200 }),
      { records: [], total: 0 })
    impUn.value = res?.records || []
    impUnTotal.value = Number(res?.total ?? impUn.value.length ?? 0)
  } catch (e) {
    impUn.value = []
    impUnTotal.value = 0
  } finally {
    impUnLoading.value = false
  }
}
async function loadImpRoster() {
  const u = current.value
  const c = importContract(u)
  const cid = c?.id
  if (!u || !cid) {
    impRoster.value = []; impRosterTotal.value = 0
    impUn.value = []; impUnTotal.value = 0
    return
  }
  impRosterLoading.value = true
  loadImpUnassigned()
  try {
    const res = await medTry(medApi.rosterPage({ orgId: u.id, contractId: cid, current: 1, size: 200 }), { records: [], total: 0 })
    impRoster.value = res?.records || []
    impRosterTotal.value = Number(res?.total ?? impRoster.value.length ?? 0)
  } catch (e) {
    impRoster.value = []
    impRosterTotal.value = 0
  } finally {
    impRosterLoading.value = false
  }
}

/* -------- 字段映射：存 sys_import_mapping，默认收起 -------- */
const fieldOptions = [
  { field: 'personName', label: '姓名', alias: ['姓名', '人员姓名', '名字'] },
  { field: 'idCard', label: '身份证号', alias: ['身份证号', '身份证', '证件号码', '证件号'] },
  { field: 'department', label: '部门', alias: ['部门', '所属部门', '科室'] },
  { field: 'phone', label: '手机号', alias: ['手机号', '联系电话', '电话', '手机'] },
  { field: 'comboName', label: '体检套餐', alias: ['体检套餐', '套餐'] },
  { field: 'sex', label: '性别', alias: ['性别'] },
  { field: 'birthday', label: '出生日期', alias: ['出生日期', '生日'] },
  { field: 'examNo', label: '体检号', alias: ['体检号', '体检编号'] },
  // 职业病体检合同的名单必填字段
  { field: 'workType', label: '工种', alias: ['工种', '岗位', '作业岗位'] },
  { field: 'hazardFactors', label: '职业病危害因素', alias: ['职业病危害因素', '危害因素', '接触危害因素'] },
  { field: 'exposureYears', label: '接害工龄(年)', alias: ['接害工龄(年)', '接害工龄（年）', '接害工龄', '接触工龄', '工龄'] },
  { field: 'examStage', label: '体检阶段', alias: ['体检阶段', '体检类型'] },
  { field: 'sexAge', label: '性别 / 年龄（自动）', alias: [] }
]
/** 职业病体检的体检阶段：与名单模板下拉、后端校验同一口径 */
const EXAM_STAGES = ['上岗前', '在岗期间', '离岗时', '应急']
const OCC_REQUIRED_FIELDS = [
  { field: 'workType', label: '工种' },
  { field: 'hazardFactors', label: '职业病危害因素' },
  { field: 'exposureYears', label: '接害工龄(年)' },
  { field: 'examStage', label: '体检阶段' }
]
/** 名单导入口径跟着选中合同走：合同的体检类别是职业病体检就要那 4 个必填字段 */
function isOccContract(c) {
  // 合同行上的类别字段可能是 type / examType / examTypeName，口径与 ctIsOcc 一致：
  // 「职业健康体检」也算职业病体检（名单要 4 个必填字段、要自动匹配组合项目）
  return isOccExamType(c?.type || c?.examType || c?.examTypeName)
}
const mappingRows = ref([])
const mapOpen = ref(false)
const mapDirty = ref(false)
const mapSaving = ref(false)
const importHeaders = ref([])
let mapUid = 1
function labelOfField(f) { return fieldOptions.find((x) => x.field === f)?.label || f }
function splitAlias(raw) {
  return String(raw || '').split(/[,，、;；/|]/).map((x) => x.trim()).filter(Boolean)
}
/** 某系统字段在名单文件里的候选列名：优先用库里配的，没配就用内置默认 */
function aliasOf(field) {
  const row = mappingRows.value.find((x) => x.targetField === field)
  const list = splitAlias(row?.sourceHeader)
  if (list.length) return list
  return fieldOptions.find((x) => x.field === field)?.alias || []
}
function mapHit(mr) {
  if (!importHeaders.value.length || mr.autoFlag) return false
  const alias = splitAlias(mr.sourceHeader)
  return alias.some((a) => importHeaders.value.includes(a))
}
async function loadMapping() {
  try {
    const list = await medTry(medApi.rosterMapping({ bizCode: 'unit_roster' }), [])
    mappingRows.value = (list || []).map((x) => ({
      uid: mapUid++,
      id: x.id,
      targetField: x.targetField,
      sourceHeader: x.sourceHeader || '',
      required: !!x.required,
      autoFlag: !!x.autoFlag,
      ruleText: x.ruleText || ''
    }))
    mapDirty.value = false
  } catch (e) {
    mappingRows.value = []
  }
}
function toggleMapping() {
  mapOpen.value = !mapOpen.value
  if (mapOpen.value && !mappingRows.value.length) loadMapping()
}
function addMappingRow() {
  const used = new Set(mappingRows.value.map((r) => r.targetField))
  const free = fieldOptions.find((f) => !used.has(f.field))
  mappingRows.value.push({
    uid: mapUid++,
    id: null,
    targetField: free ? free.field : `custom${Date.now()}`,
    sourceHeader: '',
    required: false,
    autoFlag: false,
    ruleText: ''
  })
  mapDirty.value = true
}
function removeMappingRow(i) {
  mappingRows.value.splice(i, 1)
  mapDirty.value = true
}
function onMappingFieldChange(mr) {
  const opt = fieldOptions.find((x) => x.field === mr.targetField)
  if (!splitAlias(mr.sourceHeader).length && opt) mr.sourceHeader = opt.alias.join(',')
  if (mr.targetField === 'sexAge') { mr.autoFlag = true; mr.sourceHeader = ''; mr.required = false }
  mapDirty.value = true
}
async function saveMapping() {
  if (!mappingRows.value.length) return ElMessage.error('至少保留一条字段映射')
  mapSaving.value = true
  try {
    const rows = mappingRows.value.map((r, i) => ({
      targetField: r.targetField,
      targetLabel: labelOfField(r.targetField),
      sourceHeader: r.sourceHeader,
      required: !!r.required,
      autoFlag: !!r.autoFlag,
      ruleText: r.ruleText,
      sortNo: (i + 1) * 10
    }))
    const res = await medApi.rosterMappingSave({ bizCode: 'unit_roster', rows })
    ElMessage.success(`字段映射已存库：${res?.saved ?? rows.length} 项`)
    await loadMapping()
  } catch (e) {
    ElMessage.error(e.message || '映射保存失败')
  } finally {
    mapSaving.value = false
  }
}
const fileInput = ref(null)
const importRows = ref([])
const importFile = ref('')
const importing = ref(false)
/* 读取名单进度条：文件读入 → 解析表格 → 按字段映射逐行取值校验 → 职业病组合项目预匹配 */
const impParsing = ref(false)
const impPct = ref(0)
const impStepText = ref('')
const impStat = ref('')          // 例：1,286 / 2,000 行
function setImpProg(pct, text, stat) {
  impPct.value = Math.max(0, Math.min(100, Math.round(pct)))
  if (text != null) impStepText.value = text
  impStat.value = stat == null ? impStat.value : stat
}
/** 让出一帧，进度条才有机会重绘（解析是同步循环，不 await 就会一直卡住） */
function yieldFrame(ms = 0) { return new Promise((r) => setTimeout(r, ms)) }
/** 预览表内直接改一行：姓名/手机号顺手规整，身份证重新推性别、年龄与校验结果 */
function revalidateRow(r) {
  r.personName = String(r.personName || '').trim()
  r.department = String(r.department || '').trim()
  r.comboName = String(r.comboName || '').trim()
  r.phone = String(r.phone || '').replace(/\s/g, '')
  r.workType = String(r.workType || '').trim()
  r.hazardFactors = String(r.hazardFactors || '').trim()
  r.exposureYears = String(r.exposureYears == null ? '' : r.exposureYears).trim()
  r.examStage = String(r.examStage || '').trim()
  const info = parseIdCard(r.idCard)
  r.idCard = info.id
  if (!r.personName) { r.valid = false; r.err = '缺姓名'; return }
  if (!info.valid) { r.valid = false; r.err = info.err; r.sex = ''; r.age = ''; r.birthday = ''; return }
  // 身份证空着也允许导入，此时保留表里的性别/出生日期
  if (info.sex) r.sex = info.sex
  if (info.age) r.age = info.age
  if (info.birthday) r.birthday = info.birthday
  if (r.phone && !/^1\d{10}$/.test(r.phone)) { r.valid = false; r.err = '手机号应为 11 位'; return }
  // 职业病体检合同：工种 / 危害因素 / 接害工龄 / 体检阶段 缺一项都不导入
  if (isOccContract(importContract(current.value))) {
    const miss = OCC_REQUIRED_FIELDS.filter((f) => !r[f.field]).map((f) => f.label)
    if (miss.length) { r.valid = false; r.err = '职业病体检必填：' + miss.join('、'); return }
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(r.exposureYears)) { r.valid = false; r.err = '接害工龄(年)应为数字，如 3 或 3.5'; return }
    if (!EXAM_STAGES.includes(r.examStage)) { r.valid = false; r.err = '体检阶段应为 ' + EXAM_STAGES.join(' / '); return }
  }
  r.valid = true
  r.err = ''
  // 职业病体检：阶段 / 危害因素一改就重新预匹配组合项目（只算不落库）
  if (isOccContract(importContract(current.value))) scheduleOccMatch()
}
/* -------- 职业病体检：预览表按「体检阶段 + 危害因素」预匹配组合项目 -------- */
let occMatchTimer = null
function scheduleOccMatch() {
  if (!isOccContract(importContract(current.value))) return
  // 读取文件期间逐行校验会反复触发，这里先不排任务，解析完统一跑一次
  if (impParsing.value) return
  clearTimeout(occMatchTimer)
  occMatchTimer = setTimeout(runOccMatch, 250)
}
async function runOccMatch() {
  if (!importRows.value.length) return
  const payload = importRows.value.map((r, i) => ({
    index: i,
    examStage: r.examStage || '',
    hazardFactors: r.hazardFactors || ''
  }))
  try {
    const res = await medTry(medApi.rosterOccComboMatch({ rows: payload }), [])
    const map = new Map((res || []).map((x) => [Number(x.index), x]))
    importRows.value.forEach((r, i) => {
      const it = map.get(i)
      r.occCount = it ? Number(it.count || 0) : 0
      r.occNames = it?.names || ''
      r.occUnmatched = it?.unmatched || []
    })
  } catch (e) {
    // 预匹配只是给个提示，算不出来不影响导入（导入时后端会真匹配）
  }
}
function removeImportRow(i) {
  importRows.value.splice(i, 1)
  if (!importRows.value.length) importFile.value = ''
}
function pickFile() { fileInput.value?.click() }
/** 表头归一：去 BOM、空格和必填星号，「姓名*」与「姓名」按同一列处理 */
function normHead(s) {
  return String(s == null ? '' : s).replace(/^\ufeff/, '').replace(/\s/g, '').replace(/\*/g, '').trim()
}
function onDropFile(e) {
  const f = e.dataTransfer?.files?.[0]
  if (f) parseImportFile(f)
}
function onFile(e) {
  const f = e.target.files?.[0]
  if (f) parseImportFile(f)
  e.target.value = ''
}
async function parseImportFile(f) {
  if (impParsing.value) return
  if (f.size > 10 * 1024 * 1024) return ElMessage.error('文件超过 10 MB')
  impParsing.value = true
  setImpProg(1, `读取文件 ${f.name}`, '')
  await yieldFrame()
  try {
    let arr = []
    if (/\.csv$/i.test(f.name)) {
      const text = (await f.text()).replace(/^\ufeff/, '')
      setImpProg(12, '解析表格…')
      await yieldFrame()
      const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '')
      const split = (line) => {
        const out = []
        let cur = ''
        let quoted = false
        for (let i = 0; i < line.length; i++) {
          const ch = line[i]
          if (ch === '"') {
            if (quoted && line[i + 1] === '"') { cur += '"'; i++ } else quoted = !quoted
          } else if (ch === ',' && !quoted) { out.push(cur); cur = '' } else cur += ch
        }
        out.push(cur)
        return out.map((s) => s.trim())
      }
      const heads = split(lines[0] || '')
      arr = lines.slice(1).map((line) => {
        const cells = split(line)
        const row = {}
        heads.forEach((h, i) => { row[h] = cells[i] ?? '' })
        return row
      })
    } else {
      const buf = await f.arrayBuffer()
      setImpProg(12, '解析表格…')
      await yieldFrame()
      const wb = XLSX.read(buf, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      arr = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false })
    }
    setImpProg(22, '解析完成，开始按字段映射取值', `共 ${arr.length} 行`)
    await yieldFrame()
    const pick = (row, keys) => {
      for (const k of keys) {
        const hit = Object.keys(row).find((x) => normHead(x) === k)
        if (hit && String(row[hit]).trim() !== '') return String(row[hit]).trim()
      }
      return ''
    }
    // 记下这份文件真实表头，字段映射那一栏据此判断「已匹配 / 未匹配」
    const headSet = new Set()
    arr.forEach((row) => Object.keys(row).forEach((k) => headSet.add(normHead(k))))
    importHeaders.value = [...headSet]
    // 映射未加载时先按库里的配置取一次（表头对不上就退回内置别名）
    if (!mappingRows.value.length) {
      setImpProg(26, '加载字段映射…', `共 ${arr.length} 行`)
      await yieldFrame()
      await loadMapping()
    }
    const mappingFields = ['personName', 'idCard', 'department', 'phone', 'comboName', 'sex', 'birthday', 'examNo',
      'workType', 'hazardFactors', 'exposureYears', 'examStage']
    const extraMapRows = mappingRows.value.filter((m) => !m.autoFlag && !mappingFields.includes(m.targetField))
    const total = arr.length || 1
    const out = []
    // 逐行取值 + 校验（大文件会跑很久，分片让出主线程刷进度条）
    for (let i = 0; i < arr.length; i++) {
      const row = arr[i]
      // 按映射逐字段取值：映射里配了名单列名就用它（支持多个别名）
      const flat = {}
      mappingFields.forEach((f) => { flat[f] = pick(row, aliasOf(f)) })
      extraMapRows.forEach((m) => { flat[m.targetField] = pick(row, aliasOf(m.targetField)) })
      const info = parseIdCard(flat.idCard)
      const sexCol = flat.sex
      const r = {
        personName: flat.personName,
        department: flat.department,
        phone: flat.phone,
        idCard: info.id,
        // 性别、出生日期、年龄一律以身份证号为准，身份证空时才认表里的性别/出生日期
        sex: info.sex || (sexCol === '1' ? '男' : sexCol === '2' ? '女' : sexCol),
        birthday: info.birthday || flat.birthday,
        age: info.age || '',
        comboName: flat.comboName,
        examNo: flat.examNo || '',
        // 职业病体检字段（健康体检合同导入时留空即可）
        workType: flat.workType || '',
        hazardFactors: flat.hazardFactors || '',
        exposureYears: flat.exposureYears || '',
        examStage: flat.examStage || '',
        valid: info.valid,
        err: info.err
      }
      revalidateRow(r)
      if (r.personName) out.push(r)
      if (i % 40 === 39 || i === arr.length - 1) {
        setImpProg(26 + 58 * ((i + 1) / total), '按字段映射取值并校验身份证…', `${i + 1} / ${arr.length} 行`)
        await yieldFrame()
      }
    }
    importRows.value = out
    importFile.value = f.name
    // 职业病体检合同：解析完先让后端按「阶段 + 危害因素」预匹配一遍，表里直接看到几项
    if (isOccContract(importContract(current.value))) {
      setImpProg(88, '预匹配职业病组合项目…', `${out.length} 行`)
      await yieldFrame()
      clearTimeout(occMatchTimer)
      await runOccMatch()
    }
    setImpProg(100, '读取完成', `${out.length} 行`)
    await yieldFrame(320)
    if (!importRows.value.length) ElMessage.warning('未解析到有效行，请检查表头与「字段映射」里的名单列名是否一致')
    else ElMessage.success(`已解析 ${importRows.value.length} 行`)
  } catch (e) {
    ElMessage.error('文件解析失败：' + (e.message || e))
    setImpProg(100, '读取失败')
    await yieldFrame(200)
  } finally {
    impParsing.value = false
    impStepText.value = ''
  }
}
/* 下载导入模板：先弹出「职业病人员模板 / 健康体检人员模板」二选一，选完再生成 xlsx */
const tplPickOpen = ref(false)
const tplPickOptions = computed(() => {
  const occ = isOccContract(importContract(current.value))
  return [
    { key: 'occ', title: '职业病人员模板', sub: '带 工种 / 危害因素 / 接害工龄 / 体检阶段', accent: occ },
    { key: 'health', title: '健康体检人员模板', sub: '姓名 + 身份证号，其余可选', accent: !occ }
  ]
})
function downloadTpl() {
  tplPickOpen.value = true
}
/** 模板列：key 与字段映射的系统字段对应，必填列名后带 * */
const TPL_COLS = {
  occ: [
    { h: '姓名*', k: 'personName', required: true },
    { h: '身份证号*', k: 'idCard', required: true },
    { h: '性别', k: 'sex' },
    { h: '出生日期', k: 'birthday' },
    { h: '部门', k: 'department' },
    { h: '手机号', k: 'phone' },
    { h: '体检套餐', k: 'comboName' },
    { h: '体检号', k: 'examNo' },
    { h: '工种*', k: 'workType', required: true },
    { h: '职业病危害因素*', k: 'hazardFactors', required: true },
    { h: '接害工龄(年)*', k: 'exposureYears', required: true },
    { h: '体检阶段*', k: 'examStage', required: true }
  ],
  health: [
    { h: '姓名*', k: 'personName', required: true },
    { h: '身份证号*', k: 'idCard', required: true },
    { h: '性别', k: 'sex' },
    { h: '出生日期', k: 'birthday' },
    { h: '部门', k: 'department' },
    { h: '手机号', k: 'phone' },
    { h: '体检套餐', k: 'comboName' },
    { h: '体检号', k: 'examNo' }
  ]
}
const TPL_SAMPLE = {
  occ: ['张三', '341602199001011234', '男', '1990-01-01', '生产部打磨组', '13800001234', '职业病体检 · 在岗期间套餐', '', '打磨工', '噪声、粉尘', '3.5', '在岗期间'],
  health: ['张三', '341602199001011234', '男', '1990-01-01', '行政部', '13800001234', '健康体检套餐', '']
}
function downloadTplOf(kind) {
  const cols = TPL_COLS[kind] || TPL_COLS.health
  const heads = cols.map((c) => c.h)
  const sample = TPL_SAMPLE[kind] || []
  const ws = XLSX.utils.aoa_to_sheet([heads, sample.slice(0, heads.length)])
  ws['!cols'] = heads.map((h) => ({ wch: Math.max(10, String(h).length * 2 + 4) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '名单模板')
  // 第二张表只作填写说明，解析时只读第一张表
  const tips = kind === 'occ'
    ? [
        ['填写说明（职业病体检人员名单）'],
        ['1. 带 * 的列必填：姓名、身份证号、工种、职业病危害因素、接害工龄(年)、体检阶段。'],
        ['2. 体检阶段只能填：' + EXAM_STAGES.join(' / ') + '。'],
        ['3. 接害工龄填数字，可带 1 位小数，如 3 或 3.5。'],
        ['4. 职业病危害因素有多个时用逗号或顿号分隔，如「噪声、粉尘」。'],
        ['5. 身份证号用于生成体检号、判断性别年龄，错误行不会导入。']
      ]
    : [
        ['填写说明（健康体检人员名单）'],
        ['1. 带 * 的列必填：姓名、身份证号。'],
        ['2. 部门、手机号、体检套餐、体检号可留空，留空时按单位默认值处理。'],
        ['3. 身份证号用于生成体检号、判断性别年龄，错误行不会导入。']
      ]
  const ws2 = XLSX.utils.aoa_to_sheet(tips)
  ws2['!cols'] = [{ wch: 90 }]
  XLSX.utils.book_append_sheet(wb, ws2, '填写说明')
  XLSX.writeFile(wb, kind === 'occ' ? '职业病体检人员名单模板.xlsx' : '健康体检人员名单模板.xlsx')
}
async function doImport() {
  const u = current.value
  if (!u || !importRows.value.length) return
  // 身份证号校验不过的行只留在预览里，不提交
  const sendRows = importRows.value.filter((r) => r.valid !== false)
  if (!sendRows.length) {
    return ElMessage.error(`没有可导入的行：${importBadCount.value} 行校验没通过，请先在预览表里改好`)
  }
  const contract = importContract(u)
  importing.value = true
  try {
    const res = await medApi.rosterImport({
      orgId: u.id,
      orgName: u.name,
      batchName: `${u.name.slice(0, 8)} 导入 ${new Date().toLocaleDateString('zh-CN')}`,
      contractId: contract?.id || '',
      contractName: contract?.name || '',
      rows: sendRows
    })
    const ok = Number(res?.success ?? res?.successCount ?? 0)
    const failRows = res?.failRows || []
    const fail = Number(res?.fail ?? res?.failCount ?? failRows.length)
    importLast.value = { date: new Date().toLocaleDateString('zh-CN'), ok, fail }
    // 职业病体检：导入时后端按「体检阶段 + 危害因素」自动匹配组合项目，把结果一并提示
    const occMatched = Number(res?.occMatched ?? 0)
    const occNoCombo = Number(res?.occNoCombo ?? 0)
    const occUnmatched = res?.unmatchedFactors || []
    const occTip = isOccContract(contract)
      ? `；自动匹配组合项目 ${occMatched} 人${occNoCombo ? `，${occNoCombo} 人没匹配到（危害因素对不上主数据）` : ''}${occUnmatched.length ? `，没对上主数据的：${occUnmatched.slice(0, 5).join('、')}` : ''}`
      : ''
    const reasons = failRows.slice(0, 3).map((x) => `${x.personName || x.name || '某行'}：${x.failReason || '校验失败'}`)
    // 后端也判失败的行挑出来，和前端判错的一起留在抽屉里
    const failKey = new Set(failRows.map((x) => `${x.idCard || ''}|${x.personName || x.name || ''}`))
    const remain = importRows.value
      .filter((r) => r.valid === false || failKey.has(`${r.idCard || ''}|${r.personName}`))
      .map((r) => {
        if (r.valid === false) return r
        const hit = failRows.find((x) => `${x.idCard || ''}|${x.personName || x.name || ''}` === `${r.idCard || ''}|${r.personName}`)
        return { ...r, valid: false, err: hit?.failReason || '后端校验未通过' }
      })
    u.loaded = false
    rosterCache[u.id] = null
    await ensureDetail(u)
    ensureRoster(u)
    await refreshOverview()
    // 导入完成后，抽屉里「该合同已导入人员」同步刷新
    await loadImpRoster()
    subTab.value = 'roster'
    openId.value = u.id
    if (remain.length) {
      // 留部分未导入：抽屉不关，错误行继续显示在上面
      importRows.value = remain
      ElMessage.warning(`已导入 ${ok} 人${occTip}；${remain.length} 行未导入，原因见「校验」列`)
    } else {
      importRows.value = []
      closeDrawer()
      if (ok === 0) ElMessage.error(`导入 0 人${fail ? `，${fail} 行未通过：` + reasons.join('；') : ''}`)
      else ElMessage.success(`导入完成：成功 ${ok} 人${fail ? `，${fail} 行未通过（${reasons.join('；')}）` : ''}${occTip}`)
    }
  } catch (e) {
    ElMessage.error(e.message || '导入失败')
  } finally {
    importing.value = false
  }
}
function goRoster(u) {
  if (!u) return toast('请先选择一个单位')
  router.push({ path: '/unit-register/roster', query: { unitId: u.id, unitName: u.name } })
}

/* ================= 套餐分配 ================= */
/* 人员信息表里可用来筛选的字段（套餐分配界面「筛选字段配置」按此清单勾选，配置记本机） */
const ASSIGN_FIELDS = [
  { key: 'dept', label: '部门', type: 'select', get: (r) => r.dept || '' },
  { key: 'sex', label: '性别', type: 'select', get: (r) => r.sex || '' },
  { key: 'age', label: '年龄段', type: 'age', get: (r) => Number(r.age || 0) },
  { key: 'pkg', label: '当前套餐', type: 'select', get: (r) => r.pkg || '' },
  { key: 'status', label: '体检状态', type: 'select', get: (r) => r.status || '' },
  { key: 'contract', label: '合同', type: 'select', get: (r) => r.contractNo || r.contractName || '' },
  { key: 'name', label: '姓名', type: 'text', ph: '姓名关键词', get: (r) => r.name || '' },
  { key: 'idCard', label: '身份证号', type: 'text', ph: '证件号片段', get: (r) => r.idCard || '' },
  { key: 'phone', label: '手机号', type: 'text', ph: '手机号片段', get: (r) => r.phone || '' },
  { key: 'examNo', label: '体检号', type: 'text', ph: '体检号', get: (r) => r.examNo || '' }
]
const ASSIGN_FCFG_KEY = 'hms_assign_filter_fields'
const ASSIGN_DEFAULT_FCFG = ['dept', 'sex', 'age', 'pkg', 'status']
function loadAssignFcfg() {
  try {
    const arr = JSON.parse(localStorage.getItem(ASSIGN_FCFG_KEY) || 'null')
    if (Array.isArray(arr)) {
      const keep = arr.filter((k) => ASSIGN_FIELDS.some((f) => f.key === k))
      if (keep.length) return keep
    }
  } catch (e) { /* 忽略 */ }
  return [...ASSIGN_DEFAULT_FCFG]
}
const assignFcfg = ref(loadAssignFcfg())
const assignCfgOpen = ref(false)
const assignConds = ref([])            // [{ field, value, min, max }]
const activeAssignFields = computed(() => ASSIGN_FIELDS.filter((f) => assignFcfg.value.includes(f.key)))
const assignAll = computed(() => rosterOf(current.value))
const assignTotal = computed(() => assignAll.value.length)
function saveAssignFcfg() {
  try { localStorage.setItem(ASSIGN_FCFG_KEY, JSON.stringify(assignFcfg.value)) } catch (e) { /* 忽略 */ }
}
function toggleAssignField(key, e) {
  const set = new Set(assignFcfg.value)
  if (e.target.checked) set.add(key); else set.delete(key)
  assignFcfg.value = ASSIGN_FIELDS.map((f) => f.key).filter((k) => set.has(k))
  if (!assignFcfg.value.length) assignFcfg.value = [...ASSIGN_DEFAULT_FCFG]
  saveAssignFcfg()
  // 被取消的字段对应的条件一并去掉
  assignConds.value = assignConds.value.filter((c) => set.has(c.field))
}
function resetAssignFields() {
  assignFcfg.value = [...ASSIGN_DEFAULT_FCFG]
  saveAssignFcfg()
  assignConds.value = assignConds.value.filter((c) => assignFcfg.value.includes(c.field))
}
function fieldOf(key) { return ASSIGN_FIELDS.find((f) => f.key === key) || ASSIGN_FIELDS[0] }
const canAddCond = computed(() => activeAssignFields.value.some((f) => !assignConds.value.some((c) => c.field === f.key)))
function addCond() {
  const f = activeAssignFields.value.find((x) => !assignConds.value.some((c) => c.field === x.key))
  if (!f) return
  assignConds.value.push({ field: f.key, value: '', min: '', max: '' })
}
function removeCond(i) { assignConds.value.splice(i, 1) }
function clearConds() { assignConds.value = [] }
function onCondFieldChange(c) { c.value = ''; c.min = ''; c.max = '' }
function onCondInput() { /* 条件变化即重算 assignRows（computed） */ }
/** 下拉候选：取该字段在当前单位名单里的去重值 */
function optionsOf(key) {
  const f = fieldOf(key)
  const set = new Set()
  for (const r of assignAll.value) {
    const v = String(f.get(r) || '').trim()
    if (v) set.add(v)
  }
  return [...set]
}
function condHit(r, c) {
  const f = fieldOf(c.field)
  if (f.type === 'text') {
    const kw = String(c.value || '').trim().toLowerCase()
    return !kw || String(f.get(r) || '').toLowerCase().includes(kw)
  }
  if (f.type === 'age') {
    const age = Number(f.get(r) || 0)
    const min = c.min === '' || c.min == null ? null : Number(c.min)
    const max = c.max === '' || c.max == null ? null : Number(c.max)
    if (min != null && !Number.isNaN(min) && age < min) return false
    if (max != null && !Number.isNaN(max) && age > max) return false
    return true
  }
  const v = String(c.value || '').trim()
  return !v || String(f.get(r) || '') === v
}
const assignRows = computed(() => {
  const conds = assignConds.value.filter((c) => c.field)
  if (!conds.length) return assignAll.value
  return assignAll.value.filter((r) => conds.every((c) => condHit(r, c)))
})
/** 勾选按人员标识记（rosterId），筛选变化后不会错位 */
function pickKey(r) { return String(r?.rosterId || r?.personId || r?.idCard || r?.name || '') }
function isPicked(r) { return picked.has(pickKey(r)) }
const allPicked = computed(() => assignRows.value.length > 0 && assignRows.value.every((r) => picked.has(pickKey(r))))
function openAssign() {
  if (!current.value) return toast('请先选择一个单位')
  picked.clear()
  assignConds.value = []
  assignPkgCode.value = currentPkgs.value[0]?.code || ''
  openDrawer('assign', '单位套餐分配', `${current.value.name} · 勾选人员后写回套餐`)
}
/** 「未自动分配套餐」表里点「分配」：打开分配抽屉并预勾这一人 */
function openAssignFor(p) {
  openAssign()
  const row = assignAll.value.find((r) => String(r.rosterId || '') === String(p.rosterId || ''))
  if (row) picked.add(pickKey(row))
}
function togglePick(r, e) {
  const k = pickKey(r)
  if (e.target.checked) picked.add(k)
  else picked.delete(k)
}
function togglePickAll(e) {
  const rows = assignRows.value
  if (e.target.checked) rows.forEach((r) => picked.add(pickKey(r)))
  else rows.forEach((r) => picked.delete(pickKey(r)))
}
async function doAssign() {
  const u = current.value
  if (!u) return toast('请先选择一个单位')
  if (!picked.size) return toast('请先勾选人员')
  const pkg = currentPkgs.value.find((x) => x.code === assignPkgCode.value)
  const rows = assignAll.value.filter((r) => picked.has(pickKey(r)))
  if (pkg) {
    try {
      const res = await medApi.orgComboAssign({
        orgId: u.id,
        orgName: u.name,
        department: rows[0]?.dept || '',
        orgComboId: pkg.id || '0',
        comboName: pkg.name,
        rosterIds: rows.map((r) => r.rosterId || r.personId).filter(Boolean),
        activeFlag: 1,
        memo: '单位套餐分配'
      })
      rosterCache[u.id] = null
      ensureRoster(u)
      closeDrawer()
      const gen = Number(res?.visitNoGenerated || 0)
      ElMessage.success(`套餐已写回 ${rows.length} 人，状态置「登记」${gen ? `，新生成体检号 ${gen} 个` : '，体检号已存在'}`)
    } catch (e) {
      ElMessage.error(e.message || '套餐分配失败')
    }
    return
  }
  toast('请先选择要分配的套餐')
}

/* ================= 套餐管理（增删改查） ================= */
function openPkgMgr(c) {
  const u = current.value
  if (!u) return toast('请先选择一个单位')
  pkgNo.value = c?.no || ''
  pkgContractId.value = c?.id || ''
  pkgQ.value = ''
  pkgForm.value = null
  refreshUsage()
  renderPkgTitle()
  drawer.value = 'pkg'
}
function renderPkgTitle() {
  const u = current.value
  dTitle.value = '单位套餐管理'
  dSub.value = `${u?.name || ''}${pkgNo.value ? ' · 关联合同 ' + pkgNo.value : ''}　|　编码规则 DT + 6 位流水（由系统自动取号，如 DT000001）`
}
function refreshUsage() {
  const u = current.value
  const map = {}
  if (u) {
    const ps = rosterCache[u.id] || []
    ps.forEach((p) => { map[p.pkg] = (map[p.pkg] || 0) + 1 })
  }
  Object.keys(pkgUsage).forEach((k) => delete pkgUsage[k])
  Object.assign(pkgUsage, map)
}
function newPkg() {
  if (!current.value) return toast('请先选择一个单位')
  pkgItemQ.value = ''
  pkgPicking.value = false
  pkgForm.value = { code: '', name: '', price: '', target: '不限', status: '启用', post: '', desc: '', items: [], prices: {}, comboCodes: [] }
  pkgPriceManual.value = false
  loadComboLib()
}
function cancelPkgEdit() {
  pkgForm.value = null
  pkgPicking.value = false
  renderPkgTitle()
}
/** 编辑套餐：明细只回显组合项目行（item_type=1）；老套餐存的是展开后的体检项目时按整组覆盖折回组合 */
function editPkg(p) {
  pkgItemQ.value = ''
  pkgPicking.value = false
  const its = p.itemList || []
  const comboRows = its.filter((i) => Number(i.itemType) === 1)
  if (comboRows.length) {
    const codes = comboRows.map((i) => String(i.code || '')).filter(Boolean)
    const prices = {}
    codes.forEach((c) => {
      const saved = p.itemPrices?.[c]
      prices[c] = saved != null ? Number(saved) : comboDefaultPrice(comboByCode.value.get(String(c)))
    })
    pkgForm.value = { ...p, items: codes, prices, comboCodes: [...codes] }
    pkgPriceManual.value = true
    loadComboLib()
    return
  }
  const legacy = pkgItemCodesOf(p)
  pkgForm.value = { ...p, items: [], prices: {}, comboCodes: [] }
  loadComboLib().then(() => {
    const f = pkgForm.value
    if (!f) return
    const combos = inferComboCodes(legacy)
    f.items = combos
    f.comboCodes = [...combos]
    f.prices = Object.fromEntries(combos.map((c) => [c, comboDefaultPrice(comboByCode.value.get(String(c)))]))
    if (!combos.length) toast('该套餐明细是老格式（逐个体检项目），请重新按组合项目选择')
  })
}
/** 勾一个组合项目：默认带出组合价，可再改协议价 */
function togglePkgItem(code, e) {
  const f = pkgForm.value
  const list = [...(f.items || [])]
  if (e.target.checked) {
    if (!list.includes(code)) list.push(code)
    if (f.prices?.[code] == null) (f.prices || (f.prices = {}))[code] = comboDefaultPrice(comboByCode.value.get(String(code)))
  } else {
    const i = list.indexOf(code)
    if (i >= 0) list.splice(i, 1)
    if (f.prices) delete f.prices[code]
  }
  f.items = list
  f.comboCodes = list
}
/** 从套餐明细里移除一个组合项目 */
function removePkgItem(code) {
  const f = pkgForm.value
  if (!f) return
  const i = (f.items || []).indexOf(code)
  if (i >= 0) f.items.splice(i, 1)
  if (f.prices) delete f.prices[code]
  f.comboCodes = [...(f.items || [])]
}
/** 套餐原价 = 各组合原价（标准价）合计 */
const pkgOrigSum = computed(() => {
  const f = pkgForm.value
  if (!f) return '0.00'
  const sum = (f.items || []).reduce((a, c) => a + Number(comboByCode.value.get(String(c))?.price || 0), 0)
  return sum.toFixed(2)
})
/** 协议单价是否被手工改过：没改过就跟着「各组合协议单价相加」自动走 */
const pkgPriceManual = ref(false)
const pkgPriceAuto = computed(() => {
  const f = pkgForm.value
  if (!f) return 0
  return Number((f.items || []).reduce((a, c) => a + Number(f.prices?.[c] ?? comboDefaultPrice(comboByCode.value.get(String(c)))), 0).toFixed(2))
})
watch(pkgPriceAuto, (v) => {
  const f = pkgForm.value
  if (!f || pkgPriceManual.value) return
  f.price = Number(v || 0).toFixed(2)
})
/** 已选组合的协议价合计，没填就取组合默认价 */
const pkgItemsSum = computed(() => {
  const f = pkgForm.value
  if (!f) return '0.00'
  const sum = (f.items || []).reduce((a, c) => a + Number(f.prices?.[c] ?? comboByCode.value.get(String(c))?.price ?? 0), 0)
  return sum.toFixed(2)
})
async function savePkg() {
  const u = current.value
  const f = pkgForm.value
  if (!f) return
  const name = String(f.name || '').trim()
  const price = Number(String(f.price || '0').replace(/[^\d.]/g, ''))
  if (!name) return toast('请填写套餐名称')
  if (!(price > 0)) return toast('请填写协议单价')
  const list = u.pkgList || (u.pkgList = [])
  const editing = list.find((p) => p.code && p.code === f.code)
  if (!(f.items || []).length) return toast('请先选择组合项目')
  try {
      // 套餐明细只到组合项目这一层：item_type=1，编码/名称取 pe_combo，价格取组合价（可改协议价）
      await loadComboLib()
      const items = (f.items || []).map((code) => {
        const cb = comboByCode.value.get(String(code))
        const p = Number(f.prices?.[String(code)] ?? (cb ? cb.price : 0))
        return { itemType: 1, refId: '', refCode: String(code), refName: cb ? cb.comboName : (pkgItemName(code) || String(code)), price: Number.isFinite(p) ? p : 0, discount: 1, requiredFlag: 1 }
      }).filter((it) => it.refCode && it.refName)
      const original = items.reduce((a, it) => a + Number(it.price || 0), 0)
      const saved = await medApi.orgComboSave({
        master: {
          orgId: u.id,
          orgName: u.name,
          orgComboId: editing?.id || '',
          unitPackageCode: editing?.code || '',
          comboCode: editing?.code || '',
          comboName: name,
          originalPrice: original || price,
          agreementPrice: price,
          discount: original ? Number((price / original).toFixed(4)) : 1,
          activeFlag: f.status === '停用' ? 0 : 1,
          personLimit: u.people || 0,
          memo: f.desc || '',
          packageType: 'unit',
          contractId: pkgContractId.value || '',
          contractNo: pkgNo.value || ''
        },
        items
      })
      const code = editing?.code || saved?.unitPackageCode || ''
      u.loaded = false
      await ensureDetail(u)
      pkgForm.value = null
      renderPkgTitle()
      refreshUsage()
      ElMessage.success(editing ? `套餐「${name}」已保存` : `套餐已新增：${code}`)
      return
    } catch (e) {
      ElMessage.error(e.message || '套餐保存失败')
    }
}
function syncUnitPkgs() {
  const u = current.value
  if (!u) return
  u.pkgs = (u.pkgList || []).filter((p) => p.status === '启用').map((p) => p.code)
}
async function togglePkgStatus(p) {
  const u = current.value
  const next = p.status === '启用' ? '停用' : '启用'
  try {
    await loadComboLib()
    // 明细按组合项目回写（item_type=1），单价跟套餐履约价走（原来这里硬写 price:0 会把报价清零）
    const codes = pkgItemCodesOf(p)
    const items = codes.map((code) => {
      const cb = comboByCode.value.get(String(code))
      const pz = Number(p.itemPrices?.[code] ?? (cb ? cb.price : 0))
      return { itemType: 1, refId: '', refCode: code, refName: cb ? cb.comboName : (pkgItemName(code) || code), price: Number.isFinite(pz) ? pz : 0, discount: 1, requiredFlag: 1 }
    }).filter((it) => it.refCode && it.refName)
    await medApi.orgComboSave({
      master: {
        orgId: u.id, orgName: u.name, orgComboId: p.id, unitPackageCode: p.code, comboCode: p.code,
        comboName: p.name, originalPrice: p.original || p.price, agreementPrice: p.price,
        discount: 1, activeFlag: next === '启用' ? 1 : 0, personLimit: u.people || 0, memo: p.desc || '',
        packageType: 'unit'
      },
      items
    })
    p.status = next
    syncUnitPkgs()
    ElMessage.success(`套餐「${p.name}」已${next}`)
  } catch (e) {
    ElMessage.error(e.message || '状态修改失败')
  }
}
async function delPkg(p) {
  const u = current.value
  const i = (u.pkgList || []).findIndex((x) => x.code === p.code)
  if (i < 0) return
  try {
    await medApi.orgComboDelete(p.id)
    u.pkgList.splice(i, 1)
    syncUnitPkgs()
    refreshUsage()
    ElMessage.success(`套餐「${p.name}」已删除`)
  } catch (e) {
    ElMessage.error(e.message || '套餐删除失败（可能已被分配引用）')
  }
}

/* ================= 结算 ================= */
function pkgRowsOf(u, persons) {
  return (u.pkgList || []).filter((p) => p.status === '启用').map((p) => {
    const cnt = persons.filter((x) => x.pkg === p.name).length
    return { id: p.id, code: p.code, name: p.name, price: p.price, count: cnt, amount: p.price * cnt }
  })
}
/** 该合同人员（清单口径）：未挂合同、已作废的人都不算 */
function personsOfContract(u, contractId) {
  const pkgPrice = new Map((u.pkgList || []).map((p) => [p.name, Number(p.price || 0)]))
  return (rosterCache[u.id] || [])
    .filter((r) => String(r.contractId || '') === String(contractId || ''))
    .filter((r) => r.status !== '作废')
    .map((r) => ({ ...r, price: pkgPrice.get(r.pkg) || 0 }))
}
async function openSettle(c) {
  const u = current.value
  if (!u) return toast('请先选择一个单位')
  const contract = c || u.contracts.find((x) => x.status !== '已结束') || u.contracts[0]
  if (!contract) return toast('该单位暂无合同，请先新增合同')
  const persons = personsOfContract(u, contract.id)
  if (!persons.length) return toast(`合同 ${contract.no || ''} 名下暂无人员名单，请先导入名单再结算`)
  // 按项目结算的明细只认真实数据：该合同人员所分配单位套餐里的体检项目 × 该合同人数
  const res = await tryApi(unit1Api.settleItems({ unitId: u.id, contractId: contract.id || '' }), { items: [], total: 0, pkgPeople: 0 })
  const items = (res?.items || []).map((i) => ({ code: i.code, name: i.name, dept: i.dept || '', price: Number(i.price || 0), qty: Number(i.count || 0) }))
    // 结算明细按「科室 → 组合项目名称」升序，和选项目界面的顺序保持一致
    .sort((a, b) => cmpCombo({ deptName: a.dept, comboName: a.name, comboCode: a.code }, { deptName: b.dept, comboName: b.name, comboCode: b.code }))
  const gross = items.reduce((a, i) => a + i.price * i.qty, 0)
  const rows = pkgRowsOf(u, persons)
  settleCtx.value = { u, c: contract, items, gross, persons, rows, pkgPeople: Number(res?.pkgPeople || 0) }
  fixedPrice.value = contract.amount && contract.people ? (contract.amount / contract.people).toFixed(2) : '0'
  fixedPeople.value = String(contract.people || 0)
  fixedAdj.value = '0'
  // 折扣默认：按项目按「合同金额 ÷ 项目原价」自动折；其它口径默认 10 折。应付默认不手填（手填即覆盖）
  const autoDisc = items.length && gross > 0 && Number(contract.amount) > 0
    ? ((Number(contract.amount) / gross) * 10).toFixed(2) : '10.00'
  settleDisc.item = autoDisc
  settleDisc.person = '10.00'
  settleDisc.package = '10.00'
  settleDisc.fixed = '10.00'
  settleFinal.item = ''
  settleFinal.person = ''
  settleFinal.package = ''
  settleFinal.fixed = ''
  if (settleMode.value === 'package' && !rows.length) settleMode.value = 'item'
  resetChecked()
  openDrawer('settle', `合同结算 · ${contract.no}`, `${u.name} · ${contract.from} 至 ${contract.to}　|　已收 ${money(contract.settled)}`)
}
function resetChecked() {
  checked.clear()
  const ctx = settleCtx.value
  if (!ctx) return
  const n = settleMode.value === 'item' ? ctx.items.length
    : settleMode.value === 'person' ? ctx.persons.length
      : settleMode.value === 'package' ? ctx.rows.length : 0
  for (let i = 0; i < n; i++) checked.add(i)
}
function switchMode(k) {
  settleMode.value = k
  resetChecked()
}
const allChecked = computed(() => {
  const ctx = settleCtx.value
  if (!ctx) return false
  const n = settleMode.value === 'item' ? ctx.items.length
    : settleMode.value === 'person' ? ctx.persons.length
      : settleMode.value === 'package' ? ctx.rows.length : 0
  return n > 0 && checked.size === n
})
function toggleCheck(i, e) {
  if (e.target.checked) checked.add(i)
  else checked.delete(i)
}
function toggleCheckAll(e) {
  checked.clear()
  if (!e.target.checked) return
  const ctx = settleCtx.value
  if (!ctx) return
  const n = settleMode.value === 'item' ? ctx.items.length
    : settleMode.value === 'person' ? ctx.persons.length
      : settleMode.value === 'package' ? ctx.rows.length : 0
  for (let i = 0; i < n; i++) checked.add(i)
}
const modeName = computed(() => ({ item: '项目', person: '人员', package: '套餐', fixed: '定额' }[settleMode.value] || '项目'))
const modeHint = computed(() => ({
  item: '<b>按项目结算</b>　按检查项目的协议单价 × 数量计费，逐项勾选核对，适合项目明细清晰、需要与科室工作量对账的合同。',
  person: '<b>按人员结算</b>　按每人所选套餐的协议价计费，勾选实际到检人员生成结算，未到检人员不计费。',
  package: '<b>按套餐结算</b>　按套餐 + 计费人数计价，适合单位统一套餐、按批次统一结算的场景。',
  fixed: '<b>定额结算</b>　按合同约定的人均包干定额 × 计费人数计价，可加调整金额（扣减或补收），适合招标或框架协议。'
}[settleMode.value]))
const settleRatio = computed(() => {
  const ctx = settleCtx.value
  // 合同金额为 0（还没签金额）或没有项目时不能拿 0 去除，按不折算（10 折）显示
  if (!ctx || !ctx.gross || !(Number(ctx.c.amount) > 0)) return '10.00'
  return ((ctx.c.amount / ctx.gross) * 10).toFixed(2)
})
/** 结算原价（未打折）：按各口径的勾选/录入直接相加 */
const settleGross = computed(() => {
  const ctx = settleCtx.value
  if (!ctx) return 0
  if (settleMode.value === 'item') return [...checked].reduce((a, i) => a + ctx.items[i].price * ctx.items[i].qty, 0)
  if (settleMode.value === 'person') return [...checked].reduce((a, i) => a + ctx.persons[i].price, 0)
  if (settleMode.value === 'package') return [...checked].reduce((a, i) => a + (ctx.rows[i]?.amount || 0), 0)
  const p = Number(fixedPrice.value || 0)
  const n = Number(fixedPeople.value || 0)
  const adj = Number(fixedAdj.value || 0)
  return p * n + adj
})
const round2 = (x) => Math.round((Number(x) || 0) * 100) / 100
/** 折扣输入（几折）：空值/非法值按 10 折，上限 10 折、下限 0 折 */
function normDisc(v) {
  const n = Number(String(v ?? '').replace(/[^\d.]/g, ''))
  if (!Number.isFinite(n) || n <= 0) return 10
  return Math.min(10, n)
}
const settleDiscInput = computed({
  get: () => settleDisc[settleMode.value],
  set: (v) => { settleDisc[settleMode.value] = String(v ?? '').replace(/[^\d.]/g, '') }
})
const settleFinalInput = computed({
  get: () => settleFinal[settleMode.value],
  set: (v) => { settleFinal[settleMode.value] = String(v ?? '').replace(/[^\d.-]/g, '') }
})
const settleAfterDisc = computed(() => round2((settleGross.value * normDisc(settleDiscInput.value)) / 10))
/** 应付：手填了具体金额就按手填的，否则原价 × 折扣 */
const settlePay = computed(() => {
  const raw = String(settleFinalInput.value ?? '').replace(/[^\d.-]/g, '')
  if (raw !== '' && Number.isFinite(Number(raw))) return round2(Number(raw))
  return settleAfterDisc.value
})
const diff = computed(() => settlePay.value - (settleCtx.value?.c.amount || 0))
const diffClass = computed(() => (diff.value > 0 ? 'pos' : diff.value < 0 ? 'neg' : ''))
const diffText = computed(() => (diff.value > 0 ? '+' : diff.value < 0 ? '-' : '') + money(Math.abs(diff.value)))

const importLast = ref(null)   // 本次会话最近一次导入结果（初始为空，不预置演示数据）

const footSum = computed(() => {
  if (drawer.value === 'unit') return '带 <b style="color:#b23a30">*</b> 为必填'
  if (drawer.value === 'contract') return `合同金额 <b>${money(Number(String(contractForm.amount).replace(/[^\d.]/g, '')))}</b>`
  if (drawer.value === 'import') {
    const l = importLast.value
    if (!l) return '选择文件后点「开始导入」，身份证号重复的行按更新处理'
    return `上次导入 ${l.date} · 新增 <b>${l.ok}</b> 人${l.fail ? ` / 跳过 <b>${l.fail}</b> 人` : ''}`
  }
  if (drawer.value === 'assign') {
    const p = currentPkgs.value.find((x) => x.code === assignPkgCode.value)
    return `已选 <b>${picked.size}</b> 人 · 预估 <b>${money(picked.size * Number(p?.price || 618))}</b>`
  }
  if (drawer.value === 'pkg') {
    if (pkgForm.value) return pkgForm.value.code ? `编辑套餐 ${pkgForm.value.code}` : '新增套餐 · 编码保存时自动生成'
    const store = currentPkgs.value
    const enabled = store.filter((p) => p.status === '启用')
    const avg = enabled.length ? enabled.reduce((a, p) => a + p.price, 0) / enabled.length : 0
    return `共 ${store.length} 个 · 启用 ${enabled.length} 个 · 均价 ${money(avg)}`
  }
  if (drawer.value === 'settle') {
    const n = settleMode.value === 'fixed' ? Number(fixedPeople.value || 0) : checked.size
    const unit = { item: '项', person: '人', package: '个套餐', fixed: '人' }[settleMode.value]
    const label = settleMode.value === 'fixed' ? `计费 ${n} 人 × 定额 ${money(fixedPrice.value)}` : `已选 ${n} ${unit}`
    return `${label} · 应付 <b>${money(settlePay.value)}</b>`
  }
  return ''
})

async function doSettle() {
  const ctx = settleCtx.value
  const u = current.value
  if (!ctx || !u) return
  const modeMap = { item: 'ITEM', person: 'PERSON', package: 'COMBO', fixed: 'FIXED' }
  const body = {
    unitId: u.id,
    contractId: ctx.c.id,
    mode: modeMap[settleMode.value],
    personCount: Number(fixedPeople.value || 0) || ctx.persons.length,
    fixedPrice: Number(fixedPrice.value || 0),
    fixedPeople: Number(fixedPeople.value || 0),
    adjust: Number(fixedAdj.value || 0),
    periodStart: ctx.c.from,
    periodEnd: ctx.c.to,
    discount: normDisc(settleDiscInput.value),
    finalAmount: (() => {
      const raw = String(settleFinalInput.value ?? '').replace(/[^\d.-]/g, '')
      return raw === '' || !Number.isFinite(Number(raw)) ? null : Number(raw)
    })(),
    memo: `${modeName.value} · ${ctx.c.no}${normDisc(settleDiscInput.value) < 10 ? ` · ${normDisc(settleDiscInput.value)} 折` : ''}`
  }
  if (settleMode.value === 'item') {
    body.items = [...checked].map((i) => ({ name: ctx.items[i].name, price: ctx.items[i].price, count: ctx.items[i].qty }))
  } else if (settleMode.value === 'package') {
    body.combos = [...checked].map((i) => ({ comboId: ctx.rows[i].id, count: ctx.rows[i].count }))
  }
  try {
    const res = await unit1Api.settleCreate(body)
    closeDrawer()
    u.loaded = false
    await ensureDetail(u)
    await refreshOverview()
    subTab.value = 'records'
    ElMessage.success(`结算单已生成：${res.settlementNo} · ¥${Number(res.total).toFixed(2)}`)
  } catch (e) {
    ElMessage.error(e.message || '结算单生成失败')
  }
}

/** 只刷新主表统计（保存结算/合同后调用）。 */
async function refreshOverview() {
  const ov = await tryApi(unit1Api.overview({ current: 1, size: 200 }), { records: [] })
  const stat = {}
  ;(ov.records || []).forEach((r) => { stat[String(r.unitId)] = r })
  units.value.forEach((u) => {
    const s = stat[u.id]
    if (!s) return
    u.people = Number(s.people || 0)
    u.examined = Number(s.examined || 0)
    u.pending = Number(s.pending || 0)
    u.contractCount = Number(s.contractCount || 0)
  })
}

/* ================= 其它操作 ================= */
function makeBill() {
  const u = current.value
  if (!u) return toast('请先选择一个单位')
  const contract = u.contracts && (u.contracts.find((x) => x.status !== '已结束') || u.contracts[0])
  if (!contract) return toast('该单位暂无合同，请先新增合同')
  openSettle(contract)
}
function printUnit() {
  if (!current.value) return toast('请先选择一个单位')
  toast('单位档案打印任务已提交')
  window.print()
}
async function exportLedger() {
  try {
    const token = localStorage.getItem('hms_token') || ''
    const res = await fetch('/admin/v2/unit1/ledger.csv', { headers: token ? { Authorization: 'Bearer ' + token } : {} })
    if (!res.ok) throw new Error('导出失败 ' + res.status)
    const blob = await res.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `单位台账_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    ElMessage.success('单位台账已导出（后端口径）')
  } catch (e) {
    ElMessage.error(e.message || '导出失败')
  }
}
/* ================= 名单人员删除 ================= */
/** 勾选要删的人（还没出体检单的名单人员可删；已登记但没来体检的也能删） */
const delPicked = ref(new Set())
function canDeleteRoster(r) { return !!r?.rosterId && !r.hasOrder && r.status !== '已检' }
function delReason(r) {
  if (!r?.rosterId) return '不是导入名单里的人员（来自建档档案），不能在这里删'
  if (r.status === '已检') return '已体检完成，不能删除（可作废）'
  if (r.hasOrder) return '已有体检单，不能删除（可作废）'
  return '当前状态不能删除'
}
function delCandidate(u) { return rosterByContract(u).filter(canDeleteRoster) }
function allDelPicked(u) {
  const list = delCandidate(u)
  return list.length > 0 && list.every((r) => delPicked.value.has(r.rosterId))
}
function toggleDelPick(r, e) {
  if (e.target.checked) delPicked.value.add(r.rosterId)
  else delPicked.value.delete(r.rosterId)
}
function toggleDelAll(u, e) {
  const list = delCandidate(u)
  if (e.target.checked) list.forEach((r) => delPicked.value.add(r.rosterId))
  else list.forEach((r) => delPicked.value.delete(r.rosterId))
  delPicked.value = new Set(delPicked.value)
}
function clearDelPick() { delPicked.value = new Set() }
function isDelPicked(id) { return delPicked.value.has(id) }
const delPickedCount = computed(() => delPicked.value.size)
// 换单位 / 换子标签 / 换合同，清空勾选，避免误删别的合同的人
watch([openId, subTab, pickContractId], () => clearDelPick())
/** 删除名单人员：后端只放行待登记的人，已登记/已体检的回 blocked 提示 */
async function deleteRoster(u, rows) {
  const list = (rows || []).filter(canDeleteRoster)
  if (!u || !list.length) return ElMessage.warning('没有可删除的人（已出体检单或已体检的人只能作废）')
  const names = list.slice(0, 3).map((r) => r.name).join('、')
  try {
    await ElMessageBox.confirm(
      `确认从「${u.name}」名单里删除 ${list.length} 人${list.length > 3 ? `（${names} 等）` : `（${names}）`}？\n删除后不再出现在名单与合同人数里，已建档的档案不受影响；要重新入名单可再导入一次。`,
      '删除名单人员',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch (e) { return }
  try {
    const res = await medApi.rosterDelete({ rosterIds: list.map((r) => r.rosterId) })
    const deleted = Number(res?.deleted || 0)
    const blocked = res?.blocked || []
    clearDelPick()
    u.loaded = false
    rosterCache[u.id] = null
    await ensureDetail(u)
    ensureRoster(u)
    await refreshOverview()
    if (blocked.length) {
      ElMessage.warning(`已删除 ${deleted} 人；${blocked.length} 人没删：${blocked.slice(0, 3).map((b) => `${b.name}（${b.reason}）`).join('、')}`)
    } else {
      ElMessage.success(`已删除 ${deleted} 人`)
    }
  } catch (e) {
    ElMessage.error(e.message || '删除失败')
  }
}

function openPerson(r) {
  const u = current.value
  if (!r) return
  // 档案走统一抽屉组件 ArchiveDrawer：按体检号取完整档案，取不到的字段显示「—」
  arcRow.value = {
    no: r.no || '',
    name: r.name,
    sex: r.sex,
    age: r.age,
    idCardNo: r.idCard || '',
    phone: r.phone && r.phone !== '—' ? r.phone : '',
    pkgName: r.pkg && r.pkg !== '未分配' ? r.pkg : '',
    unit: u?.name || '',
    dept: r.dept && r.dept !== '—' ? r.dept : '',
    statusText: r.status,
    contract: r.contractName || ''
  }
  arcOpen.value = true
}

/* ================= 生命周期 ================= */
function onKeydown(e) {
  if (e.key === 'Escape' && drawer.value) closeDrawer()
  if (e.key === '/' && document.activeElement !== qInput.value) {
    e.preventDefault()
    qInput.value?.focus()
  }
}

onMounted(async () => {
  document.addEventListener('keydown', onKeydown)
  await reload(true)
  loadItemLib()
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
</script>

<style scoped lang="scss">
.ur1 {
  --ink: #1c2733; --ink2: #3b4c5e; --sub: #6b7d90;
  --line: #e3e8ef; --line2: #eef1f6;
  --blue: #2b6cb0; --blue-soft: #eaf1fa; --blue-line: #cfe0f2;
  --amber: #a8681a; --amber-soft: #fdf3e6; --amber-line: #f0dcbe;
  --green: #2f7d58; --green-soft: #e9f4ee; --green-line: #cde7da;
  --red: #b23a30; --red-soft: #fcecea;
  --r: 8px;
  padding: 12px 14px 20px;
  background: #f2f4f7;
  min-height: calc(100vh - 60px);
  font-size: 13px;
  color: var(--ink);
}
.ur1 * { box-sizing: border-box; }

/* 页头 */
.phead { display: flex; align-items: flex-end; gap: 12px; margin-bottom: 11px; }
.phead h1 { margin: 0; font-size: 19px; font-weight: 650; letter-spacing: .2px; display: flex; align-items: center; gap: 9px; }
.phead p { margin: 3px 0 0; font-size: 11.8px; color: var(--sub); }
.phead .hint { margin-left: auto; font-size: 11.8px; color: var(--sub); display: flex; align-items: center; gap: 7px; }
.kbd { border: 1px solid var(--line); background: #fff; border-radius: 4px; padding: 0 5px; font-size: 10.5px; color: #8a9aab; }

/* 数据条 */
.stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); background: #fff; border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; margin-bottom: 11px; }
.stats > div { padding: 10px 15px; border-right: 1px solid var(--line2); }
.stats > div:last-child { border-right: none; }
.stats label { font-size: 11.3px; color: var(--sub); display: block; }
.stats b { font-size: 20px; font-weight: 650; font-variant-numeric: tabular-nums; letter-spacing: .2px; }
.stats b.money { font-size: 19px; }
.stats b small { font-size: 11.3px; color: var(--sub); font-weight: 400; margin-left: 3px; }
.stats i { font-style: normal; font-size: 11px; color: var(--sub); margin-left: 8px; }
.stats i em { font-style: normal; color: var(--green); font-weight: 600; }
.stats i em.w { color: var(--amber); }

/* 布局 */
.body { display: grid; grid-template-columns: minmax(0, 1fr) 108px; gap: 11px; align-items: start; }
.tablecard { background: #fff; border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; }
.filterbar { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-bottom: 1px solid var(--line2); flex-wrap: wrap; background: #fcfdfe; }
.search { display: flex; align-items: center; gap: 6px; height: 30px; border: 1px solid var(--line); border-radius: 6px; background: #fff; padding: 0 9px; width: 250px; }
.search:focus-within { border-color: #9dbde2; box-shadow: 0 0 0 3px rgba(43, 108, 176, .08); }
.search input { border: none; outline: none; background: none; flex: 1; font-size: 12.4px; font-family: inherit; color: var(--ink); min-width: 0; }
.sicon { color: #94a6b9; font-size: 12px; }
.sel { height: 30px; border: 1px solid var(--line); border-radius: 6px; background: #fff; font-size: 12.3px; font-family: inherit; color: var(--ink2); padding: 0 7px; cursor: pointer; }
.cklabel { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--ink2); cursor: pointer; }
.cklabel input { accent-color: var(--blue); }
.spacer { flex: 1; }
.cnt { font-size: 11.8px; color: var(--sub); }
.cnt b { color: var(--ink); font-weight: 600; }

.tablewrap { overflow: auto; max-height: calc(100vh - 300px); }
table.main { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 12.4px; }
table.main th { position: sticky; top: 0; z-index: 2; background: #f6f8fb; border-bottom: 1px solid var(--line); text-align: left; padding: 8px 10px; font-size: 11.5px; font-weight: 600; color: #5d7085; white-space: nowrap; }
table.main th.num, table.main td.num { text-align: right; font-variant-numeric: tabular-nums; }
table.main th:first-child, table.main td:first-child { position: sticky; left: 0; z-index: 1; background: #fff; }
table.main th:first-child { z-index: 4; background: #f6f8fb; }
table.main td { padding: 0 10px; height: 40px; border-bottom: 1px solid var(--line2); color: var(--ink2); vertical-align: middle; background: #fff; white-space: nowrap; }
tr.row { cursor: pointer; }
tr.row:hover td { background: #f9fbfd; }
tr.row.sel td { background: #f2f7fc; }
tr.row.sel td:first-child { box-shadow: inset 3px 0 0 var(--blue); }
tr.row.open td { background: #f2f7fc; }
.caret { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 4px; border: 1px solid transparent; color: #8a9aab; font-size: 10px; margin-right: 6px; transition: .15s; vertical-align: -4px; }
tr.open .caret { transform: rotate(90deg); color: var(--blue); }
.unitcell { display: flex; align-items: center; gap: 8px; min-width: 0; }
.unitcell .ava { width: 26px; height: 26px; border-radius: 6px; background: #eef3f9; color: #2f6091; display: grid; place-items: center; font-size: 11.5px; font-weight: 650; flex: 0 0 auto; }
.unitcell .tx { min-width: 0; }
.unitcell b { display: block; font-size: 12.6px; font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 330px; }
.unitcell span { display: block; font-size: 10.6px; color: #8a9aab; margin-top: 1px; }
.chip { display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; border-radius: 4px; padding: 1px 7px; border: 1px solid #e3e8ef; background: #f8fafc; color: #61748a; white-space: nowrap; }
.chip.blue { color: #2f6091; border-color: var(--blue-line); background: var(--blue-soft); }
.chip.amber { color: var(--amber); border-color: var(--amber-line); background: var(--amber-soft); }
.chip.green { color: var(--green); border-color: var(--green-line); background: var(--green-soft); }
.mini { width: 72px; height: 5px; border-radius: 5px; background: #e9eef4; overflow: hidden; margin-top: 4px; }
.mini i { display: block; height: 100%; background: var(--green); border-radius: 5px; }
.mini.low i { background: var(--amber); }
.rate { font-size: 11px; color: #6b7d90; }
.muted { color: var(--sub); }
.strong { color: var(--ink); font-weight: 600; }
.dim { color: #a8b4c2; }
.dim2 { color: #9aa9b9; }
.ink { color: #3b4c5e; }
.sub2 { font-size: 10.5px; color: #8a9aab; font-weight: 400; }
.small { font-size: 11.5px; }
.empty-row { text-align: center; padding: 38px !important; color: #8a9aab; }

/* 子表 */
tr.subrow td { padding: 0; border-bottom: 1px solid var(--line); background: #f7f9fc; }
.sub { border-top: 1px solid #e6edf5; padding: 0 14px 12px; background: #f7f9fc; }
.sub-head { display: flex; align-items: center; gap: 12px; padding: 9px 0 8px; flex-wrap: wrap; }
.subtabs { display: flex; gap: 2px; }
.subtabs button { border: 1px solid transparent; background: none; padding: 5px 11px; border-radius: 6px; font-size: 12.3px; color: var(--sub); cursor: pointer; font-family: inherit; display: inline-flex; align-items: center; gap: 5px; }
.subtabs button:hover { background: #eef3f9; color: var(--ink2); }
.subtabs button.on { background: #fff; border-color: var(--blue-line); color: var(--blue); font-weight: 600; }
.subtabs .n { font-size: 10.5px; background: #e7eef7; color: #4a6d92; border-radius: 20px; padding: 0 5px; }
.subtabs button.on .n { background: var(--blue-soft); color: var(--blue); }
.sub-sum { display: flex; gap: 14px; margin-left: auto; font-size: 11.5px; color: var(--sub); flex-wrap: wrap; }
.sub-sum b { color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; margin-left: 3px; }
.sub-sum b.warn { color: var(--amber); }
.sub-body { background: #fff; border: 1px solid var(--line); border-radius: 7px; overflow: auto; }
table.sub-tb { width: 100%; border-collapse: collapse; font-size: 12.2px; }
table.sub-tb th { background: #fafbfd; border-bottom: 1px solid var(--line2); text-align: left; padding: 7px 10px; font-size: 11.2px; font-weight: 600; color: #6b7d90; white-space: nowrap; }
table.sub-tb td { padding: 7px 10px; border-bottom: 1px solid var(--line2); color: var(--ink2); }
table.sub-tb tr:last-child td { border-bottom: none; }
table.sub-tb tbody tr:hover td { background: #fbfcfe; }
/* 合同行：点一下选定「名单导入」归属合同，选中行底色加深 */
table.sub-tb tr.ctrow { cursor: pointer; }
table.sub-tb th.pickcol, table.sub-tb td.pickcol { width: 30px; padding-right: 0; text-align: center; }
.rdot { display: inline-block; width: 13px; height: 13px; border-radius: 50%; border: 1.5px solid #c8d6e5; background: #fff; vertical-align: -2px; }
.rdot.on { border-color: #2f6091; background: #2f6091; box-shadow: inset 0 0 0 3px #fff; }
table.sub-tb tbody tr.row-pick td { background: #e8f1fd; }
table.sub-tb tbody tr.row-pick:hover td { background: #e1edfc; }
table.sub-tb tbody tr.row-pick td.pickcol { box-shadow: inset 3px 0 0 #2f6091; }
table.sub-tb tbody tr.row-pick td.strong { color: #17456f; }
.pick-note { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 11.6px; color: #6b7d90; background: #f7fafd; border-bottom: 1px solid var(--line2); padding: 6px 10px; }
.pick-note b { color: #2f6091; font-weight: 600; }
/* 名单页签里的合同切换（值域小，用原生下拉，不占高度） */
.pick-note .ctsel { height: 24px; border: 1px solid #d5dfea; border-radius: 6px; background: #fff; color: #33475b; font-size: 11.6px; font-family: inherit; padding: 0 6px; }
/* 导入抽屉：导入到哪份合同 */
.imp-ct { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 0 0 10px; }
.imp-ct .lab { font-size: 12px; color: #6b7d90; }
.imp-ct .ct { display: flex; flex-direction: column; gap: 1px; align-items: flex-start; text-align: left; padding: 6px 10px; border: 1px solid var(--line); border-radius: 8px; background: #fff; cursor: pointer; font-family: inherit; }
.imp-ct .ct b { font-size: 12.3px; font-weight: 600; color: var(--ink2); }
.imp-ct .ct em { font-style: normal; font-size: 10.8px; color: #8b9aab; }
.imp-ct .ct:hover { border-color: #b9cde3; }
.imp-ct .ct.on { border-color: #2f6091; background: #eaf2fb; box-shadow: 0 0 0 2px rgba(47, 96, 145, .1); }
.imp-ct .ct.on b { color: #17456f; }
table.sub-tb.pr { table-layout: fixed; }
table.sub-tb.pr th, table.sub-tb.pr td { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 7px 8px; }
/* 名单表：勾选 / 序号 / 姓名 / 体检号 / 身份证号 / 性别年龄 / 部门 / 合同 / 套餐 / 体检状态 / 手机号 / 操作 */
table.sub-tb.pr th:nth-child(1) { width: 30px; }
table.sub-tb.pr th:nth-child(2) { width: 34px; }
table.sub-tb.pr th:nth-child(3) { width: 84px; }
table.sub-tb.pr th:nth-child(4) { width: 122px; }
table.sub-tb.pr th:nth-child(5) { width: 168px; }
table.sub-tb.pr th:nth-child(6) { width: 88px; }
table.sub-tb.pr th:nth-child(7) { width: 96px; }
table.sub-tb.pr th:nth-child(8) { width: 84px; }
table.sub-tb.pr th:nth-child(9) { width: 96px; }
table.sub-tb.pr th:nth-child(10) { width: 76px; }
table.sub-tb.pr th:nth-child(11) { width: 108px; }
table.sub-tb.pr th.opth { width: 92px; }
/* 身份证号 / 体检号整串显示，不省略 */
table.sub-tb.pr td.idno { text-overflow: clip; font-size: 11.6px; }
table.sub-tb td.num { text-align: right; font-variant-numeric: tabular-nums; }
th.opth, td.opcell { text-align: right; white-space: nowrap; width: 118px; }
.lnk { border: none; background: none; color: var(--blue); font-size: 12.1px; cursor: pointer; padding: 0; font-family: inherit; }
.lnk:hover { text-decoration: underline; }
.lnk + .lnk { margin-left: 12px; }
.lnk.warn { color: var(--amber); }
.lnk.danger { color: var(--red); }
.mono { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11.6px; color: #4a5d70; }
.pin { width: 100%; height: 26px; border: 1px solid var(--line); border-radius: 5px; padding: 0 7px; font-size: 12px; text-align: right; font-family: inherit; background: #fff; }
.pin:focus { outline: none; border-color: #9dbde2; box-shadow: 0 0 0 2px rgba(43, 108, 176, .1); }
.sub-empty { padding: 18px; text-align: center; color: #8a9aab; font-size: 12.2px; }
.subfoot { padding: 8px 10px; font-size: 11.4px; color: #8a9aab; border-top: 1px solid #eef1f6; }

.pager { display: flex; align-items: center; gap: 9px; padding: 8px 12px; font-size: 11.6px; color: var(--sub); border-top: 1px solid var(--line2); background: #fcfdfe; flex-wrap: wrap; }
.pager button { min-width: 24px; height: 24px; border: 1px solid var(--line); background: #fff; border-radius: 5px; font-size: 11.4px; color: var(--ink2); cursor: pointer; padding: 0 6px; }
.pager button.on { background: var(--blue); border-color: var(--blue); color: #fff; }
.pager select { height: 24px; border: 1px solid var(--line); border-radius: 5px; font-size: 11.4px; font-family: inherit; color: var(--ink2); background: #fff; }

/* 操作坞 */
.dock { position: sticky; top: 12px; background: #fff; border: 1px solid var(--line); border-radius: var(--r); padding: 8px 7px 10px; max-height: calc(100vh - 78px); overflow: auto; }
.dock .who { border-bottom: 1px dashed var(--line); padding: 2px 3px 8px; margin-bottom: 7px; }
.dock .who label { display: block; font-size: 10px; color: #93a2b3; letter-spacing: .4px; }
.dock .who b { display: block; font-size: 11.4px; color: var(--ink); font-weight: 600; line-height: 1.4; margin-top: 2px; max-height: 32px; overflow: hidden; }
.dock .who span { display: inline-block; margin-top: 4px; }
.dgroup { font-size: 10px; color: #9aa9b9; letter-spacing: .8px; padding: 7px 4px 4px; }
.dbtn { width: 100%; border: 1px solid transparent; background: none; border-radius: 7px; padding: 7px 2px 6px; display: flex; flex-direction: column; align-items: center; gap: 4px; cursor: pointer; font-family: inherit; color: #42566b; transition: .14s; margin-bottom: 2px; }
.dbtn .ico { font-size: 17px; line-height: 1; }
.dbtn span:last-child { font-size: 11px; line-height: 1.2; text-align: center; }
.dbtn:hover { background: #f3f7fc; color: var(--blue); border-color: #e2ebf6; }
.dbtn.pri { background: linear-gradient(180deg, #3b7cc0, #2b6cb0); color: #fff; border-color: #2b6cb0; box-shadow: 0 1px 2px rgba(43, 108, 176, .3); }
.dbtn.pri:hover { background: linear-gradient(180deg, #3572b4, #25629f); color: #fff; }
.dbtn[disabled] { opacity: .38; cursor: not-allowed; background: none; color: #7b8d9f; border-color: transparent; }
.dsep { height: 1px; background: var(--line2); margin: 6px 4px; }
.dnote { font-size: 10px; color: #9aa9b9; line-height: 1.5; padding: 6px 5px 0; text-align: center; }

/* 抽屉 */
.mask { position: fixed; inset: 0; background: rgba(16, 28, 40, .34); opacity: 0; pointer-events: none; transition: .18s; z-index: 2400; }
.mask.on { opacity: 1; pointer-events: auto; }
.drawer { position: fixed; top: 0; right: 0; bottom: 0; width: 640px; max-width: 96vw; background: #fff; z-index: 2401; display: flex; flex-direction: column; transform: translateX(102%); transition: transform .25s cubic-bezier(.33, .72, .28, 1); box-shadow: -16px 0 44px rgba(14, 28, 42, .2); }
.drawer.on { transform: none; }
.drawer.wide { width: 840px; }
.drawer.imp { width: 780px; }
/* 职业病合同导入：多 工种/危害因素/工龄/阶段/自动匹配 5 列，抽屉加宽避免挤成省略号 */
.drawer.imp.imp-occ { width: 1000px; }
.dh { padding: 13px 16px 11px; border-bottom: 1px solid var(--line); display: flex; gap: 10px; align-items: flex-start; background: #fbfcfe; }
.dh-tx { min-width: 0; }
.dh h3 { margin: 0; font-size: 14.5px; }
.dh-extra { margin-left: 7px; font-style: normal; font-size: 11.5px; font-weight: 500; color: #2f6091; background: #eaf2fb; border: 1px solid #d7e6f7; border-radius: 9px; padding: 1px 8px; vertical-align: 1px; white-space: nowrap; }
.dh p { margin: 2px 0 0; font-size: 11.6px; color: var(--sub); }
.x { margin-left: auto; width: 27px; height: 27px; border: none; background: none; border-radius: 6px; color: #8496a9; font-size: 14px; cursor: pointer; display: grid; place-items: center; }
.x:hover { background: #f1f4f8; color: var(--ink); }
.db { flex: 1; overflow: auto; padding: 14px 16px 18px; }
/* 视图替换：抽屉主体改成纵向 flex，选择面板吃满剩余高度（内部自己滚动） */
.db.db-fill { overflow: hidden; padding: 10px 12px 12px; display: flex; flex-direction: column; }
.pkgpick { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.pp-bar { display: flex; align-items: center; gap: 10px; flex: 0 0 auto; flex-wrap: wrap; }
.pp-title { font-size: 12.8px; font-weight: 600; color: #33475b; }
.pp-bar .spacer, .pp-foot .spacer { flex: 1; }
.pp-sum { font-size: 12px; color: var(--sub); white-space: nowrap; }
.pp-sum b { color: #2f6091; font-variant-numeric: tabular-nums; }
.pp-tabs { display: inline-flex; gap: 2px; padding: 2px; background: #f2f5f9; border-radius: 7px; flex: 0 0 auto; align-self: flex-start; }
.pp-tabs button { border: 1px solid transparent; background: none; padding: 4px 12px; border-radius: 5px; font-size: 12.4px; color: #4a5d70; cursor: pointer; font-family: inherit; }
.pp-tabs button em { font-style: normal; font-size: 11px; color: #94a3b8; margin-left: 3px; }
.pp-tabs button.on { background: #fff; color: #25629f; font-weight: 600; box-shadow: 0 1px 2px rgba(16, 40, 70, .1); }
.pp-body { flex: 1 1 auto; min-height: 0; }
.pp-body :deep(.cp-main) { height: 100%; }
.pp-foot { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; border-top: 1px solid var(--line2); padding-top: 8px; }
.df { padding: 10px 16px; border-top: 1px solid var(--line); display: flex; gap: 8px; align-items: center; background: #fcfdfe; flex-wrap: wrap; }
/* 底部按钮区右侧留出空间，避免被右下角客服浮标压住 */
aside.drawer .df { padding-right: 96px; }
/* 选择套餐弹窗：体检套餐表检索 + 多选 */
.pkgpk-mask { position: fixed; inset: 0; background: rgba(15, 35, 55, .28); z-index: 3200; display: flex; align-items: center; justify-content: center; padding: 24px; }
.pkgpk { width: 860px; max-width: 96vw; max-height: 86vh; background: #fff; border-radius: 12px; box-shadow: 0 18px 48px rgba(16, 40, 66, .22); display: flex; flex-direction: column; overflow: hidden; }
.pkgpk-h { display: flex; align-items: baseline; gap: 10px; padding: 13px 16px; border-bottom: 1px solid var(--line); }
.pkgpk-h b { font-size: 14.5px; color: var(--ink); }
.pkgpk-h .muted { font-size: 11.8px; color: var(--sub); }
.pkgpk-h .plnk { margin-left: auto; border: none; background: none; font-size: 18px; line-height: 1; color: #90a0b2; cursor: pointer; padding: 0 2px; }
.pkgpk-h .plnk:hover { color: #40556b; }
.pkgpk-s { display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid var(--line2); background: #fcfdfe; }
.pkgpk-s .pinp { width: 300px; height: 32px; border: 1px solid var(--line); border-radius: 8px; padding: 0 10px; font-size: 12.4px; color: var(--ink2); background: #fff; }
.pkgpk-s .pinp:focus { outline: none; border-color: #9dbfe0; box-shadow: 0 0 0 2px rgba(47, 96, 145, .1); }
.pkgpk-n { font-size: 12.1px; color: var(--sub); }
.pkgpk-n b { color: #2f6091; }
.pkgpk-body { flex: 1; min-height: 160px; overflow: auto; padding: 0 16px 6px; }
.pkgpk-body table.mini-tb { width: 100%; }
.pkgpk-f { display: flex; align-items: center; gap: 8px; padding: 11px 16px; border-top: 1px solid var(--line); background: #fcfdfe; }
.pkgpk-f .pkgpk-n { max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* 带入进度：读套餐详情 / 按编号查重时占位在左侧，配一个转动的点，明确“正在做” */
.pkgpk-step { display: inline-flex; align-items: center; gap: 6px; font-size: 12.1px; color: #1668dc; max-width: 62%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pkgpk-step::before { content: ''; flex: none; width: 7px; height: 7px; border-radius: 50%; background: #1668dc;
  animation: pkgpkDot 1s ease-in-out infinite; }
@keyframes pkgpkDot { 0%, 100% { opacity: .25; transform: scale(.7); } 50% { opacity: 1; transform: scale(1); } }
.df .sum { margin-right: auto; font-size: 12.3px; color: var(--sub); }
.df .sum b { color: #2f6091; font-size: 14.5px; font-variant-numeric: tabular-nums; }

/* 表单 */
.form { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 13px; }
/* 单位抽屉：按「单位信息」表单的样子分组、三列排（主体 / 联系人 / 地址 / 备注） */
.drawer.unit { width: 820px; }
.form.u3 { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 15px 14px; }
.form.u3 .sec-h { grid-column: 1/-1; display: flex; align-items: center; gap: 6px; margin: 0; font-size: 12.4px; font-weight: 700; color: #24313f; }
.form.u3 .sec-h i { width: 5px; height: 5px; border-radius: 50%; background: #43576b; display: inline-block; flex: none; }
.form.u3 .sec-h:not(:first-child) { margin-top: 4px; padding-top: 14px; border-top: 1px dashed #e6edf5; }
.form.u3 .f label { font-size: 11.5px; color: #566a7f; }
.form.u3 .f input, .form.u3 .f select { height: 34px; }
.form.u3 .f textarea { height: 72px; min-height: 72px; padding: 8px 10px; line-height: 1.65; resize: vertical; }
/* 合同抽屉：按「单位合同信息」四段式放宽到三列 + 顶部汇总 */
.drawer.ct { width: 900px; }
.ct-kpi { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; padding: 12px 14px; border: 1px solid #e3ebf4; border-radius: 8px; background: linear-gradient(180deg, #f7fbff, #f2f7fd); }
.ct-kpi > div { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.ct-kpi span { font-size: 11px; color: #7b8ea3; }
.ct-kpi b { font-size: 16px; color: #24313f; font-variant-numeric: tabular-nums; }
.ct-kpi b.brand { color: #0f766e; }
/* 合同身份三枚紧凑元信息 chips：编号 / 状态 / 约定人数 */
.ct-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: -4px 0 14px; font-size: 11.6px; color: #6c8095; }
.ct-meta .mi { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border: 1px solid #e3ebf4; border-radius: 999px; background: #f8fbfe; white-space: nowrap; }
.ct-meta .mi b { color: #24313f; font-weight: 600; font-variant-numeric: tabular-nums; }
.ct-meta .mi select { height: 22px; border: 0; background: transparent; color: #24313f; font-size: 11.6px; font-weight: 600; padding: 0 2px; outline: none; cursor: pointer; }
.ct-meta .mi i { font-style: normal; color: #9aabbd; font-size: 10.6px; }
/* 两大块的分块标题（单位合同信息 / 单位信息） */
.form.u3 .sec-b { grid-column: 1/-1; display: flex; align-items: center; gap: 8px; margin: 2px 0 -8px; padding-left: 9px; position: relative; font-size: 13px; font-weight: 700; color: #1d3348; }
.form.u3 .sec-b::before { content: ''; position: absolute; left: 0; top: 1px; bottom: 1px; width: 3px; border-radius: 2px; background: #0f766e; }
.form.u3 .sec-b:not(:first-child) { margin-top: 14px; padding-top: 0; }
.form.u3 .sec-b + .sec-h { margin-top: 0; padding-top: 0; border-top: 0; }
/* 底部「更新单位信息」勾选 */
.ct-sync { display: inline-flex; align-items: center; gap: 6px; margin-right: 10px; font-size: 12px; color: #43576b; cursor: pointer; user-select: none; }
.ct-sync input { width: 14px; height: 14px; accent-color: #0f766e; cursor: pointer; }
.form.u3 .sec-h .sh-sub { font-weight: 400; color: #93a2b3; font-size: 11px; margin-left: 2px; }
/* 文本域的框内 × 要落在框内右上角（父级是 .f，含隐藏的标签占位） */
.form.u3 .f:has(> textarea) :deep(button.hms-clr.hms-clr-ta) { top: 27px; right: 11px; }

/* 单位窗体（新增 / 修改单位）：按老系统「单位档案」窗体两列排，信用代码一行放宽并带查询/校验按钮 */
.form.u2 { grid-template-columns: 1fr 1fr; gap: 13px 16px; }
.form.u2 .f.wide { grid-column: 1/-1; }
.inl { display: flex; align-items: center; gap: 6px; min-width: 0; }
.inl > input { flex: 1 1 auto; min-width: 0; }
.minibtn { flex: none; width: 34px; height: 32px; border-radius: 6px; border: 1px solid transparent; font-family: inherit; font-size: 15px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.minibtn.blue { background: #4b8ef0; color: #fff; }
.minibtn.blue:hover { background: #3a7ede; }
.minibtn.green { background: #56b552; color: #fff; }
.minibtn.green:hover { background: #46a343; }
.minibtn.plain { background: #f3f6fa; border-color: #d9e1ea; color: #4a5f75; }
.minibtn.plain:hover { background: #eaf0f7; }
/* 所在区选择弹窗 */
.areapk-mask { position: fixed; inset: 0; background: rgba(16, 40, 66, .28); z-index: 2600; display: flex; align-items: center; justify-content: center; }
.areapk { width: 560px; max-width: 94vw; max-height: 76vh; background: #fff; border-radius: 12px; box-shadow: 0 18px 48px rgba(16, 40, 66, .22); display: flex; flex-direction: column; overflow: hidden; }
.areapk-h { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-bottom: 1px solid #eef3f9; }
.areapk-h b { font-size: 13.5px; color: #1d3348; }
.areapk-h .muted { font-size: 11.4px; color: #93a2b3; }
.areapk-h .spacer { flex: 1; }
.areapk-s { display: flex; align-items: center; gap: 10px; padding: 10px 16px; }
.areapk-s .pinp { flex: 1; height: 32px; border: 1px solid #d9e1ea; border-radius: 7px; padding: 0 10px; font-size: 12.4px; font-family: inherit; outline: none; }
.areapk-b { flex: 1; overflow: auto; padding: 4px 12px 14px; display: flex; flex-direction: column; gap: 6px; }
.areapk-i { display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 12px; border: 1px solid #e6edf5; border-radius: 8px; background: #fbfcfe; font-family: inherit; font-size: 12.4px; color: #2b3b4d; cursor: pointer; text-align: left; }
.areapk-i:hover { border-color: #bcd4ef; background: #f4f9ff; }
.areapk-i.on { border-color: #0f766e; background: #f0fbf9; }
.areapk-i b { font-weight: 600; }
.areapk-i span { color: #6c8095; font-variant-numeric: tabular-nums; }
.areapk-i em { margin-left: auto; font-style: normal; font-size: 11px; color: #93a2b3; }
.areapk-empty { padding: 18px; text-align: center; font-size: 12px; color: #93a2b3; }
/* 行业类别选择：740 宽，门类 + 小类 + 编码一行看完 */
.indpk { width: 740px; }
.indpk .areapk-i { height: auto; min-height: 34px; padding: 6px 12px; text-align: left; }
.indpk .areapk-i b { font-size: 12.6px; color: #1d3348; white-space: normal; }
.indpk .areapk-i span { font-size: 12px; color: #58708a; white-space: normal; }
.indpk .areapk-i em { flex: none; }
.indpk .areapk-s .plnk { height: 32px; padding: 0 8px; }

.f { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.f.full { grid-column: 1/-1; }
.f label { font-size: 11.3px; color: #5d7085; }
.f label i { color: var(--red); font-style: normal; margin-left: 2px; }
/* 必填字段：带红星（<i>*</i>）的标签整条都用红色，一眼看出哪些非填不可；
   抽屉（单位 / 合同）里的三列表单权重更高，单独再提一次，避免被 .form.u3 .f label 压回去 */
.f > label:has(> i),
.form.u3 .f > label:has(> i) { color: var(--red); }
.f > label > i { color: var(--red); font-weight: 700; }
.f input, .f select, .f textarea { height: 32px; border: 1px solid #d9e1ea; border-radius: 6px; padding: 0 9px; font-size: 12.4px; font-family: inherit; color: var(--ink); outline: none; background: #fff; width: 100%; }
.f textarea { height: auto; padding: 7px 9px; resize: vertical; }
.f input:focus, .f select:focus, .f textarea:focus { border-color: #9dbde2; box-shadow: 0 0 0 3px rgba(43, 108, 176, .09); }
.f .tip { font-size: 10.6px; color: #93a2b3; }
.f .tip .lnk { margin-left: 6px; font-size: 10.6px; }
.f input[readonly] { background: #f6f9fc; color: #3f5266; cursor: default; }
.fixgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 13px; }
.sect { font-size: 12px; font-weight: 600; margin: 15px 0 8px; display: flex; align-items: center; gap: 7px; }
.sect::before { content: ''; width: 3px; height: 11px; border-radius: 2px; background: var(--blue); }
.sect-n { font-weight: 400; color: #8a9aab; font-size: 11px; }
.note { display: flex; gap: 8px; border: 1px solid #dbe6f2; background: #f6f9fd; border-radius: 6px; padding: 8px 10px; font-size: 11.7px; color: #45596d; line-height: 1.6; }
.note b { color: #2f6091; flex: 0 0 auto; }
.note.warn { border-color: #f0dcbe; background: #fdf8f0; }
.note.warn b { color: var(--amber); }
.btn { height: 31px; padding: 0 13px; border-radius: 6px; border: 1px solid #d5dde6; background: #fff; color: var(--ink2); font-size: 12.4px; font-family: inherit; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.btn:hover { border-color: #bcc9d8; background: #fafbfd; }
.btn.pri { background: var(--blue); border-color: var(--blue); color: #fff; }
.btn.pri:hover { background: #25619f; color: #fff; }
.btn.sm { height: 27px; padding: 0 9px; font-size: 11.8px; }
.pickbar { display: flex; gap: 9px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
.pickbar .plab { font-size: 11.8px; color: #6b7d90; }
.pickbar select { height: 31px; border: 1px solid #d9e1ea; border-radius: 6px; font-size: 12.3px; font-family: inherit; padding: 0 8px; min-width: 250px; background: #fff; }
.pickbar .n { font-size: 11.4px; color: #2f6091; background: var(--blue-soft); border: 1px solid var(--blue-line); border-radius: 20px; padding: 1px 8px; }
/* 套餐分配：筛选字段配置 + 筛选条 */
.fcfg { border: 1px solid var(--line2); border-radius: 8px; background: #f8fafd; padding: 8px 10px; margin-bottom: 9px; }
.fcfg-h { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 7px; }
.fcfg-h b { font-size: 12px; color: #2c3e50; }
.fcfg-h .muted { font-size: 11.2px; color: #86909c; }
.fcfg-h .lnk { font-size: 11.6px; }
.fcfg-b { display: flex; flex-wrap: wrap; gap: 6px; }
.fcfg-i { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 9px; border: 1px solid #dde5ee; border-radius: 14px; background: #fff; font-size: 11.8px; color: #55677a; cursor: pointer; }
.fcfg-i.on { border-color: var(--blue-line); background: var(--blue-soft); color: #2f6091; font-weight: 600; }
.fcfg-i input { width: 12px; height: 12px; accent-color: var(--blue); cursor: pointer; }
.fbar { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; padding: 7px 9px; border: 1px solid var(--line2); border-radius: 8px; background: #fbfcfe; margin-bottom: 10px; }
.fbar .fsel { height: 28px; border: 1px solid #d9e1ea; border-radius: 6px; background: #fff; font-size: 11.8px; font-family: inherit; padding: 0 6px; max-width: 190px; }
.fbar .fin { height: 28px; border: 1px solid #d9e1ea; border-radius: 6px; background: #fff; font-size: 11.8px; font-family: inherit; padding: 0 7px; width: 130px; }
.fbar .fin.numw { width: 62px; text-align: center; }
.fbar .dash { color: #a7b4c2; font-size: 11px; }
.fbar .fdel { font-size: 14px; line-height: 1; padding: 0 2px; }
.fbar .n { font-size: 11.4px; color: #2f6091; }
.fbar .n b { font-size: 12.4px; }
.chk { width: 13px; height: 13px; accent-color: var(--blue); cursor: pointer; vertical-align: -2px; }
.drop { border: 1.5px dashed #cdd9e6; border-radius: 7px; padding: 20px; text-align: center; background: #fafcfe; color: var(--sub); font-size: 12.2px; }
.drop b { display: block; color: var(--ink); font-size: 12.8px; margin-bottom: 3px; }
.drop.busy { border-color: #a7d3ce; background: #f2fbfa; }
/* 读取名单进度条 */
.imp-prog { margin-top: 9px; padding: 9px 11px 10px; border: 1px solid #cfe4e1; border-radius: 8px; background: #f6fcfb; }
.imp-prog .ip-h { display: flex; align-items: center; gap: 8px; font-size: 11.8px; color: #55697d; margin-bottom: 6px; }
.imp-prog .ip-h b { color: var(--ink); font-size: 12.2px; font-weight: 600; }
.imp-prog .ip-stat { color: #7c8fa2; font-variant-numeric: tabular-nums; }
.imp-prog .sp { flex: 1; }
.imp-prog .ip-pct { font-style: normal; font-weight: 700; color: #0f766e; font-variant-numeric: tabular-nums; }
.imp-prog .ip-tip { margin-top: 5px; font-size: 11px; color: #8a9aab; }
.imp-prog :deep(.el-progress-bar__outer) { border-radius: 5px; background: #e3eeec; }
.imp-prog :deep(.el-progress-bar__inner) { border-radius: 5px; transition: width .28s ease; }
table.mini-tb { width: 100%; border-collapse: collapse; font-size: 12.2px; }
table.mini-tb th { background: #f7f9fc; border-bottom: 1px solid var(--line2); text-align: left; padding: 7px 9px; font-size: 11.2px; color: #6b7d90; font-weight: 600; }
table.mini-tb td { padding: 7px 9px; border-bottom: 1px solid var(--line2); }
table.mini-tb tr:last-child td { border-bottom: none; }
table.mini-tb td.num { text-align: right; font-variant-numeric: tabular-nums; }
td.idno, .idno { font-family: ui-monospace, Menlo, Consolas, monospace; letter-spacing: .2px; white-space: nowrap; }
.imp-sum { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 9px; font-size: 11.8px; color: #5d7085; }
.imp-sum b { color: var(--ink); }
.imp-sum .ok b { color: var(--green); }
.imp-sum .bad { color: var(--red); }
.imp-sum .bad b { color: var(--red); }
.imp-wrap { margin-top: 6px; max-height: 232px; overflow: auto; border: 1px solid var(--line2); border-radius: 6px; }
.imp-wrap table.mini-tb th { position: sticky; top: 0; z-index: 1; }
tr.imp-bad td { background: #fef4f3; }
/* 导入预览表：单元格直接可编辑，错的当场改 */
table.imp-edit { table-layout: fixed; width: 100%; }
table.imp-edit th:nth-child(1) { width: 88px; }
table.imp-edit th:nth-child(2) { width: 146px; }
table.imp-edit th:nth-child(3) { width: 82px; }
table.imp-edit th:nth-child(4) { width: 100px; }
table.imp-edit th:nth-child(5) { width: 104px; }
table.imp-edit th:nth-child(6) { width: 54px; }
table.imp-edit th:nth-child(7) { width: 24px; }
table.imp-edit td { padding: 3px 4px; vertical-align: middle; }
/* 职业病合同多 5 列（工种/危害因素/接害工龄/体检阶段/自动匹配组合项目），列宽按这 12 列重排 */
table.imp-edit.occ th:nth-child(1) { width: 60px; }
table.imp-edit.occ th:nth-child(2) { width: 150px; }
table.imp-edit.occ th:nth-child(3) { width: 50px; }
table.imp-edit.occ th:nth-child(4) { width: 88px; }
table.imp-edit.occ th:nth-child(5) { width: 66px; }
table.imp-edit.occ th:nth-child(6) { width: 74px; }
table.imp-edit.occ th:nth-child(7) { width: 54px; }
table.imp-edit.occ th:nth-child(8) { width: 86px; }
table.imp-edit.occ th:nth-child(9) { width: 60px; }
table.imp-edit.occ th:nth-child(10) { width: 104px; }
table.imp-edit.occ th:nth-child(11) { width: 48px; }
table.imp-edit th { padding: 6px 4px; }
table.imp-edit td.nowrap { white-space: nowrap; color: #5d7085; padding: 3px 4px; }
table.imp-edit .chip { white-space: nowrap; }
table.imp-edit .sub { display: block; font-style: normal; font-size: 10.5px; color: #8fa0b2; padding-left: 5px; line-height: 1.35; }
table.imp-edit .errl { display: block; font-style: normal; font-size: 10.5px; color: #d0463a; padding-left: 5px; line-height: 1.35; }
.cell-inp { width: 100%; min-width: 0; height: 22px; border: 1px solid transparent; border-radius: 4px; background: transparent; padding: 0 5px; font: inherit; font-size: 12px; color: inherit; }
.cell-inp::placeholder { color: #b7c4d1; }
.cell-inp:hover { border-color: #dde6f0; background: #fff; }
.cell-inp:focus { outline: none; border-color: #2f6091; background: #fff; box-shadow: 0 0 0 2px rgba(47, 96, 145, .13); }
.cell-inp.idno { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: .1px; font-size: 11.5px; }
tr.imp-bad .cell-inp { background: #fff; border-color: #f1cfcc; }
tr.imp-bad .cell-inp.idno { color: #b42318; font-weight: 600; }
td.rowdel { width: 30px; text-align: center; padding: 3px 2px; }
td.rowdel .lnk { font-size: 11.4px; }
.chip.red { color: var(--red); border-color: #f3c8c2; background: #fdf1ef; }
/* 名单人员删除：勾选列 + 选中行淡红底 */
.sub-tb .ckth, .sub-tb .cktd { text-align: center; padding: 0 2px; }
.sub-tb .ckth input, .sub-tb .cktd input { margin: 0; cursor: pointer; accent-color: #b42318; }
.sub-tb .cktd .ckph { color: #c9d2dd; cursor: not-allowed; }
.sub-tb tr.row-del td { background: #fdf3f2; }
.lnk.dis { color: #c3ccd6; cursor: not-allowed; }
.subfoot b { color: #b42318; }
.subfoot .lnk.danger { color: #b42318; }
.empty-pkg { padding: 30px; text-align: center; color: #8a9aab; font-size: 12.3px; }

/* 导入抽屉：选中合同的人 + 可折叠字段映射 */
.imp-roster { border: 1px solid var(--line); border-radius: 8px; background: #fbfcfe; margin: 10px 0 4px; overflow: hidden; }
.ir-head { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-bottom: 1px solid var(--line); background: #f5f8fc; font-size: 12px; }
.ir-head b { font-size: 12px; color: var(--ink2); }
.ir-head .sp { flex: 1; }
.ir-head .lnk { font-size: 11.4px; }
.ir-empty { padding: 14px 10px; text-align: center; color: #8a9aab; font-size: 11.8px; }
table.imp-rt { width: 100%; table-layout: fixed; }
table.imp-rt th { padding: 5px 6px; font-size: 11px; position: sticky; top: 0; background: #f5f8fc; z-index: 1; }
table.imp-rt td { padding: 4px 6px; font-size: 11.6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
table.imp-rt th:nth-child(1) { width: 70px; }
table.imp-rt th:nth-child(2) { width: 146px; }
table.imp-rt th:nth-child(3) { width: 84px; }
table.imp-rt th:nth-child(4) { width: 96px; }
table.imp-rt th:nth-child(5) { width: 90px; }
table.imp-rt th:nth-child(6) { width: 62px; }
/* 职业病合同：11 列（多 工种/危害因素/接害工龄/体检阶段/自动匹配组合项目） */
table.imp-rt.occ th:nth-child(1) { width: 78px; }
table.imp-rt.occ th:nth-child(2) { width: 140px; }
table.imp-rt.occ th:nth-child(3) { width: 50px; }
table.imp-rt.occ th:nth-child(4) { width: 84px; }
table.imp-rt.occ th:nth-child(5) { width: 54px; }
table.imp-rt.occ th:nth-child(6) { width: 74px; }
table.imp-rt.occ th:nth-child(7) { width: 44px; }
table.imp-rt.occ th:nth-child(8) { width: 60px; }
table.imp-rt.occ th:nth-child(9) { width: 112px; }
table.imp-rt.occ th:nth-child(10) { width: 96px; }
table.imp-rt.occ th:nth-child(11) { width: 48px; }
table.imp-rt.occ th, table.imp-rt.occ td { padding-left: 4px; padding-right: 4px; }
/* 自动匹配出来的组合项目：一行显示、超出省略，鼠标停住看全量 */
.occ-auto { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #2f6091; }
.imp-roster .ir-scroll { max-height: 178px; overflow-y: auto; }
/* 未自动分配套餐：暖色块区分「缺套餐」，原因列允许换行，一眼看清为什么没匹配上 */
.imp-un { border: 1px solid #f0dfc4; border-radius: 8px; background: #fffdf7; margin: 8px 0 4px; overflow: hidden; }
.iu-head { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-bottom: 1px solid #f0e5d2; background: #fdf6e9; font-size: 12px; }
.iu-head b { font-size: 12px; color: #8a5a12; }
.iu-head .sp { flex: 1; }
.iu-head .lnk { font-size: 11.4px; }
/* 没有未分配人员：只留一条淡绿提示，不占一大块空白 */
.imp-un.is-ok { background: #f7fbf8; border-color: #d5e9dd; }
.imp-un.is-ok .iu-head { background: #f4faf6; border-bottom: none; }
.imp-un.is-ok .iu-head b { color: #3c6b52; }
.imp-un .iu-scroll { max-height: none; overflow: visible; }
table.imp-ut { width: 100%; table-layout: fixed; }
table.imp-ut th { padding: 5px 6px; font-size: 11px; position: sticky; top: 0; background: #fdf6e9; z-index: 1; text-align: left; }
table.imp-ut td { padding: 5px 6px; font-size: 11.6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; vertical-align: top; }
table.imp-ut th:nth-child(1) { width: 76px; }
table.imp-ut th:nth-child(2) { width: 142px; }
table.imp-ut th:nth-child(3) { width: 86px; }
table.imp-ut th.iu-rsn-col { width: auto; }
table.imp-ut th:last-child { width: 52px; }
table.imp-ut.occ th:nth-child(1) { width: 64px; }
table.imp-ut.occ th:nth-child(2) { width: 142px; }
table.imp-ut.occ th:nth-child(3) { width: 64px; }
table.imp-ut.occ th:nth-child(4) { width: 62px; }
table.imp-ut.occ th:nth-child(5) { width: 152px; }
table.imp-ut.occ th:nth-child(6) { width: 56px; }
table.imp-ut.occ th:nth-child(7) { width: 54px; }
table.imp-ut.occ th, table.imp-ut.occ td { padding-left: 5px; padding-right: 5px; }
table.imp-ut td.iu-rsn { white-space: normal; line-height: 1.42; font-size: 11.3px; color: #b4451c; overflow: visible; }
table.imp-ut td.iu-op { text-align: center; white-space: nowrap; }
table.imp-ut td.iu-op .lnk { font-size: 11.4px; }

.map-sect { cursor: pointer; user-select: none; border-radius: 5px; padding: 2px 4px; margin-left: -4px; }
.map-sect:hover { background: #f3f7fc; }
.map-sect .caret { display: inline-block; font-style: normal; font-size: 13px; color: #8b9aab; transition: transform .16s ease; transform: rotate(0deg); margin-right: -2px; }
.map-sect .caret.open { transform: rotate(90deg); }
.map-sect .map-count { font-style: normal; font-weight: 400; font-size: 11px; color: #8a9aab; }
.map-sect .sp { flex: 1; }
.map-sect .btn.sm { height: 24px; padding: 0 9px; font-size: 11.6px; }
.map-box { border: 1px solid var(--line); border-radius: 8px; padding: 9px 10px 10px; background: #fbfcfe; }
table.map-tb { width: 100%; table-layout: fixed; }
table.map-tb th, table.map-tb td { padding: 4px 5px; }
table.map-tb th { font-size: 11px; }
table.map-tb th:nth-child(1) { width: 118px; }
table.map-tb th:nth-child(2) { width: 168px; }
table.map-tb th:nth-child(4) { width: 42px; }
table.map-tb th:nth-child(5) { width: 62px; }
table.map-tb th:nth-child(6) { width: 28px; }
table.map-tb td.c, table.map-tb th.c { text-align: center; }
.cell-sel { width: 100%; height: 24px; border: 1px solid #dde6f0; border-radius: 4px; background: #fff; font: inherit; font-size: 11.6px; color: var(--ink2); }
.cell-sel:focus { outline: none; border-color: #2f6091; box-shadow: 0 0 0 2px rgba(47, 96, 145, .13); }

/* 套餐 */
.pkgform { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 13px; }
.pkgchips { display: flex; flex-wrap: wrap; gap: 6px; }
.pkgchips label { display: inline-flex; align-items: center; gap: 5px; border: 1px solid #dbe3ec; border-radius: 5px; padding: 3px 8px; font-size: 11.6px; color: #4a5d70; background: #fff; cursor: pointer; line-height: 1.5; }
.pkgchips label.on { border-color: #9dbde2; background: #eef5fc; color: #2f6091; }
.pkgchips input { accent-color: var(--blue); margin: 0; }
.pkgchips .pkp { font-style: normal; color: #93a3b3; font-size: 10.8px; margin-left: 2px; }
.pkgchips { max-height: 210px; overflow-y: auto; padding-right: 2px; }
.pkgchips .srcp, .mini-tb .srcp { display: block; font-style: normal; font-size: 10.4px; color: #93a3b3; font-weight: 400; margin-top: 1px; }
/* 套餐表单里协议单价下的取数口径小字 */
.pkgform .f .fhint { display: block; font-style: normal; font-size: 10.4px; color: #93a3b3; margin-top: 2px; }

/* 结算 */
.smode { display: flex; border: 1px solid #d9e1ea; border-radius: 7px; overflow: hidden; background: #fff; margin-bottom: 10px; }
.smode button { flex: 1; border: none; background: none; height: 34px; font-size: 12.2px; color: #5d7085; cursor: pointer; font-family: inherit; }
.smode button + button { border-left: 1px solid #eef1f6; }
.smode button:hover { background: #f7fafd; }
.smode button.on { background: #eaf1fa; color: #2b6cb0; font-weight: 600; box-shadow: inset 0 -2px 0 #2b6cb0; }
.mhint { font-size: 11.5px; color: #5d7085; background: #f7f9fc; border: 1px solid #e6edf5; border-radius: 6px; padding: 7px 10px; margin-bottom: 10px; line-height: 1.65; }
.calc { margin-top: 11px; border: 1px solid #e3e9f1; border-radius: 7px; background: #fbfcfe; padding: 9px 12px; }
.calc .r { display: flex; justify-content: space-between; gap: 14px; font-size: 12.1px; color: #6b7d90; padding: 3px 0; }
.calc .r b { color: #1c2733; font-variant-numeric: tabular-nums; font-weight: 600; }
.calc .r:first-child b { color: #2f6091; font-size: 15px; }
.calc .r b.pos { color: #2f7d58; }
.calc .r b.neg { color: #a8681a; }
.calc .r b.pay { color: #2f6091; font-size: 15px; }
.calc .r.sub b { color: #8194a6; font-weight: 500; }
.calc .r b.disc { display: inline-flex; align-items: center; gap: 4px; }
.calc .pin { width: 108px; height: 26px; }
.calc .pind { width: 66px; }
.calc .r b.disc em { font-style: normal; color: #6b7d90; font-weight: 500; }
.calc .r b.disc em.hint { color: #9aa9b8; }
.calc .r b.disc .lnk { font-size: 11.5px; color: #2f6091; background: none; border: 0; cursor: pointer; font-family: inherit; padding: 0; }
.subnote { font-size: 11.4px; color: #8a9aab; padding: 6px 2px 0; }
.mt9 { margin-top: 9px; }
.mt10 { height: 10px; }
.mt11 { margin-top: 11px; }
.mt12 { margin-top: 12px; }
</style>


