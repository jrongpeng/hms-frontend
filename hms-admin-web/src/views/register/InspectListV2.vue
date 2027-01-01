<!--
  在检管理2：在检管理1 的重设计版（1:1 原型版保留在 InspectList.vue）
  设计差异：
  - 顶部 KPI 概览（在检人数 / 待结算 / 已结算 / 总价合计）+ 搜索框 + 视图分段（全部/待结算/已结算/单位）
  - 表格：头像色块姓名、套餐胶囊、金额加粗右对齐、行高 46、吸顶表头
  - 右侧快捷操作坞：92px 图标按钮，主按钮渐变、打印内容下拉收为角标
  - 档案详情：横向页签 + 上标签下取值的四列字段；抽屉统一白卡化
  列表数据来自后端 /admin/v2/inspect 真实接口，明细按需加载。
-->
<template>
  <div class="ins-page v2">
    <!-- ===== 概览头 + 工具条 ===== -->
    <header class="v2-top">
      <div class="v2-hd"><div class="v2-kpis">
          <div class="kpi">
            <span>在检人数</span>
            <b>{{ baseRows.length }}<em>人</em></b>
            <i class="bar b1"></i>
          </div>
          <div class="kpi">
            <span>待结算</span>
            <b>{{ statUnpaid }}<em>人</em></b>
            <i class="bar b2"></i>
          </div>
          <div class="kpi">
            <span>已结算</span>
            <b>{{ statSettled }}<em>人</em></b>
            <i class="bar b3"></i>
          </div>
          <div class="kpi wide">
            <span>总价合计</span>
            <b class="mn">{{ money(statSum) }}</b>
            <i class="bar b4"></i>
          </div>
        </div>
      </div>

      <div class="v2-tool">
        <label class="v2-search">
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
          <input v-model="kw" placeholder="搜索姓名 / 体检号 / 单位 / 套餐" />
          <kbd>⌘K</kbd>
        </label>
        <div class="v2-tabs">
          <button v-for="v in VIEWS" :key="v.k" :class="{ on: viewMode === v.k }" @click="viewMode = v.k">
            {{ v.t }}<em>{{ viewCount(v.k) }}</em>
          </button>
        </div>
        <div class="v2-toolr">
          <span v-if="activeFilters.length" class="tf">已筛选 <b>{{ activeFilters.length }}</b> 列</span>
          <button class="tbtn" @click="clearAll">清除筛选</button>
        </div>
      </div>
    </header>

    <div class="v2-main">
    <!-- ===== 左侧：列表 ===== -->
    <div class="list-panel">
      <div class="fbar">
        <span v-if="!activeFilters.length" class="f-hint">点击列头筛选，值域不超过 5 项的下拉选择，其余输入关键字</span>
        <span v-else class="chips">
          <span v-for="f in activeFilters" :key="f.key" class="chip-on">
            <b>{{ f.title }}</b>：{{ f.text }}<i title="移除该筛选" @click="removeFilter(f.key)">×</i>
          </span>
          <button class="chip" @click="clearAll">全部清除</button>
        </span>
        <span class="f-right">
          <span>点击列头筛选 · 结果 <b>{{ filteredRows.length }}</b> 人</span>
          <i class="sep"></i>
          <button class="chip" @click="clearAll">清除全部筛选</button>
        </span>
      </div>

      <div class="tbl-wrap">
        <table class="grid">
          <colgroup>
            <col class="c-idx"><col class="c-no"><col class="c-name"><col class="c-sex"><col class="c-age">
            <col><col class="c-pkg"><col class="c-price"><col><col class="c-clinic"><col class="c-op">
          </colgroup>
          <thead>
            <tr>
              <th class="c-idx">
                <div class="th-in">
                  <input type="checkbox" :checked="allChecked" :indeterminate.prop="someChecked" @change="toggleAll" />
                  <span style="margin-left:2px">序号</span>
                </div>
              </th>
              <th v-for="c in COLS" :key="c.k" :class="[c.cls, { on: hasFilter(c.k) }]">
                <el-popover
                  v-model:visible="fpop[c.k]" trigger="click" :width="230" placement="bottom-start"
                  popper-class="ins-fpop" @show="onPopShow(c)">
                  <template #reference>
                    <div class="th-in">
                      <span>{{ c.t }}</span>
                      <i class="caret"></i>
                    </div>
                  </template>
                  <div class="fp-h"><b>筛选 {{ c.t }}</b><span>{{ colMode(c) === 'select' ? '值域 ' + domain(c).length + ' 项 · 下拉' : '自由检索' }}</span></div>
                  <select v-if="colMode(c) === 'select'" v-model="draft[c.k]" class="fp-sel" @change="applyFilter(c)">
                    <option value="">全部（不过滤）</option>
                    <option v-for="v in domain(c)" :key="v" :value="v">{{ optLabel(c, v) }}</option>
                  </select>
                  <input v-else v-model="draft[c.k]" class="fp-inp" :placeholder="'输入' + c.t + '关键字，回车应用'" @keyup.enter="applyFilter(c)" />
                  <div class="fp-tip">{{ fpTip(c) }}</div>
                  <div class="fp-acts">
                    <button class="btn sm" @click="clearFilter(c.k)">清除</button>
                    <button class="btn sm primary" @click="applyFilter(c)">应用</button>
                  </div>
                </el-popover>
              </th>
              <th class="c-op"><div class="th-in">操作</div></th>
            </tr>
          </thead>
          <tbody>
            <template v-for="(r, i) in pageRows" :key="r.id">
              <tr class="main-row" :class="{ open: !!open[r.id] }" @click="toggleOpen(r)">
                <td class="c-idx">
                  <div class="ix">
                    <span class="chev"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></span>
                    <input type="checkbox" :checked="!!checked[r.id]" @click.stop @change="toggleCheck(r)" />
                    <span>{{ (page - 1) * size + i + 1 }}</span>
                  </div>
                </td>
                <td class="c-no">{{ r.no }}</td>
                <td class="c-name">
                  <span class="name-cell">
                    <i class="av" :class="r.sex === '女' ? 'f' : 'm'">{{ r.name.slice(0, 1) }}</i>
                    <span class="nm-txt">{{ r.name }}
                      <span v-if="r.vip" class="tag vip">VIP</span>
                      <span v-if="r.contract" class="tag ent">单位</span>
                    </span>
                  </span>
                </td>
                <td class="c-sex">{{ r.sex }}</td>
                <td class="c-age">{{ r.age }}岁</td>
                <td><span :title="r.contract">{{ r.contract || '' }}</span><span v-if="!r.contract" class="muted">—</span></td>
                <td class="c-pkg"><span :title="r.pkgName">{{ r.pkgName }}</span></td>
                <td class="c-price" :class="{ unpaid: r.total === 0 }">{{ money(r.total) }}</td>
                <td><span v-if="r.remark">{{ r.remark }}</span><span v-else class="muted">—</span></td>
                <td class="c-clinic"><span v-if="r.clinicNo">{{ r.clinicNo }}</span><span v-else class="muted">—</span></td>
                <td class="c-op">
                  <div class="op-in" @click.stop>
                    <button class="btn sm danger" @click="onDel(r)">删除</button>
                    <button class="btn sm soft" @click="openDetail(r)">详情</button>
                    <button class="btn sm" @click="openInfo(r)">修改</button>
                  </div>
                </td>
              </tr>

              <tr v-if="open[r.id]" class="exp-row">
                <td colspan="11">
                  <div class="exp-inner">
                    <!-- 组合项目 -->
                    <div class="mini">
                      <div class="mini-h">
                        <b>组合项目</b>
                        <span class="r">
                          原价 <em>{{ money(itemOriginSum(r)) }}</em>
                          总价 <em class="hot">{{ money(itemFinalSum(r)) }}</em>
                          <button class="mbtn solid" @click="openPay(r)">个人结算</button>
                          <button class="mbtn" @click="openItems(r)">项目修改</button>
                        </span>
                      </div>
                      <div class="mini-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th class="c-idx">序号</th><th class="c-name">组合项目名称</th><th>科室</th>
                              <th class="ta-r">原价</th><th>折扣</th>
                              <th class="ta-r">折后</th><th>项目状态</th>
                              <th>结算状态</th><th>付费状态</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr v-for="it in r.items" :key="it.idx">
                              <td class="muted">{{ it.idx }}</td>
                              <td class="c-name">{{ it.name }}</td>
                              <td>{{ it.dept }}</td>
                              <td class="num">{{ money(it.origin) }}</td>
                              <td>{{ (it.disc / 100).toFixed(2) }}</td>
                              <td class="num final">{{ money(it.final) }}</td>
                              <td>{{ it.st }}</td>
                              <td :class="it.settle === '未结算' ? 'st-no' : 'st-ok'">{{ it.settle }}</td>
                              <td :class="it.pay === '未付费' ? 'st-no' : 'st-ok'">{{ it.pay }}</td>
                            </tr>
                            <tr v-if="!r.items.length"><td colspan="9" class="empty">暂无组合项目</td></tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <!-- HIS 结算 -->
                    <div class="mini">
                      <div class="mini-h">
                        <b>HIS 结算</b>
                        <span class="r">
                          结算编号 <em v-if="r.total > 0">JS2026{{ 100000 + r.id }}</em>
                          <span v-else class="muted">未产生结算</span>
                          <button class="mbtn gray" @click="toast(`单据打印：${r.name} 的导检单 / 条码 / 收费单`, 'ok')">单据打印</button>
                        </span>
                      </div>
                      <div class="mini-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th style="width:28px"><input type="checkbox" :checked="!!hisChecked[r.id]" @change="toggleHis(r)" /></th>
                              <th style="width:92px">付费体检号</th><th style="width:56px">付费姓名</th><th style="width:60px">付费状态</th>
                              <th style="width:70px">付费方式</th><th style="width:92px">结算编号</th><th style="width:62px">结算状态</th>
                              <th>结算方式</th><th style="width:100px" class="ta-r">操作</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr v-if="r.total > 0">
                              <td><input type="checkbox" :checked="!!hisChecked[r.id]" @change="toggleHis(r)" /></td>
                              <td>{{ r.no }}</td>
                              <td>{{ r.name }}</td>
                              <td><span class="pay-state ok">已支付</span></td>
                              <td>HIS 扫码</td>
                              <td>JS2026{{ 100000 + r.id }}</td>
                              <td><span class="pay-state ok">已结算</span></td>
                              <td>HIS</td>
                              <td class="ta-r">
                                <span class="linkbtns">
                                  <a @click="toast(`HIS 反结算：接口待接入`, 'err')">反结算</a>
                                  <a @click="toast(`HIS 收费：接口待接入`, 'err')">收费</a>
                                  <a class="red" @click="toast(`HIS 退费：接口待接入`, 'err')">退费</a>
                                </span>
                              </td>
                            </tr>
                            <tr v-else>
                              <td colspan="8" class="empty">暂无数据</td>
                              <td class="ta-r"><span class="linkbtns"><a @click="toast(`HIS 收费：接口待接入`, 'err')">收费</a></span></td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </template>
            <tr v-if="!pageRows.length"><td colspan="11" class="empty" style="padding:36px">没有符合条件的登记记录</td></tr>
          </tbody>
        </table>
      </div>

      <div class="count-bar">
        <span class="stat m"><i class="dot"></i>男 <b>{{ statM }}</b> 人</span>
        <span class="stat f"><i class="dot"></i>女 <b>{{ statF }}</b> 人</span>
        <span class="stat t"><i class="dot"></i>总 <b>{{ filteredRows.length }}</b> 人</span>
        <i class="sep"></i>
        <span class="stat t">总价合计 <b>{{ money(statSum) }}</b></span>
        <div class="pager">
          <span>共 <b class="strong">{{ filteredRows.length }}</b> 条</span>
          <button class="pg" :disabled="page <= 1" @click="page--">‹</button>
          <template v-for="p in pagerNums" :key="'p' + p">
            <span v-if="p === '…'" class="pg-dots">…</span>
            <button v-else class="pg" :class="{ on: p === page }" @click="page = p">{{ p }}</button>
          </template>
          <button class="pg" :disabled="page >= pages" @click="page++">›</button>
          <select v-model.number="size" class="pg-sel" @change="page = 1">
            <option :value="50">50</option><option :value="100">100</option>
            <option :value="500">500</option><option :value="1000">1000</option>
          </select>
          <span>前往</span>
          <input v-model.number="jump" class="pg-jump" @keyup.enter="gotoPage" />
          <span>页</span>
        </div>
      </div>
    </div>

    <!-- ===== 右侧：快捷操作 ===== -->
    <aside class="rail">
      <div class="rail-t">快捷操作</div>
      <button class="rb primary" @click="$router.push('/onsite-register')">
        <svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M12 11v5M9.5 13.5h5" /></svg>
        快速登记
      </button>

      <div class="print-wrap">
        <div class="print-split">
        <button class="rb" title="按已勾选的打印内容直接打印" @click="doPrint">
          <svg viewBox="0 0 24 24"><path d="M7 8V3h10v5M7 17H4v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7h-3M7 14h10v7H7z" /></svg>
          打印
        </button>
        <button class="rb pw-arrow" :class="{ 'has-sel': printCount > 0 }" :title="'选择打印内容（已选 ' + printCount + ' 项）'">
          <el-popover
            v-model:visible="printOpen" placement="left-start" :width="252" :offset="10" trigger="click"
            :show-arrow="false"
            :popper-style="{
              padding: '0', borderRadius: '9px', overflow: 'hidden',
              background: '#fff', border: '1px solid #e4e9f0', boxShadow: '0 10px 26px rgba(15,34,66,.14)',
              '--pri': '#1a73e8', '--pri-dark': '#1765d0', '--pri-soft': '#eef5ff',
              '--txt': '#1f2329', '--txt2': '#55606e', '--txt3': '#8f959e',
              '--bd': '#dde2e8', '--bd-light': '#eef1f5', '--head': '#fafbfd'
            }">
            <template #reference>
              <span class="cv-zone"><span class="cv"></span></span>
            </template>
            <div class="pp-h"><b>打印内容</b>
              <button class="mini-btn" @click="printAll">全选</button>
              <button class="mini-btn" @click="printNone">清空</button>
            </div>
            <div class="pp-body">
              <label v-for="n in PRINT_ITEMS" :key="n" class="pp-item" :class="{ on: printSel[n] }">
                <input type="checkbox" :checked="!!printSel[n]" @change="printSel[n] = !printSel[n]" />
                <span>{{ n }}</span>
              </label>
            </div>
            <div class="pp-f">
              <span>已选 <b>{{ printCount }}</b> 项</span>
              <button class="btn sm" @click="toast('预览体检单：请从打印下拉选择「来检确认」', 'ok')">预览</button>
              <button class="btn sm primary" @click="doPrint">打印</button>
            </div>
          </el-popover>
        </button>
        </div>
      </div>

      <button class="rb" @click="toast('检前问诊：打开检前问诊问卷', 'ok')">
        <svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 3z" /><path d="M9 10h6M9 13h4" /></svg>检前问诊</button>
      <button class="rb" @click="toast('入队：接口待接入', 'err')">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1.2-3 3.8-4.5 7-4.5s5.8 1.5 7 4.5" /></svg>入队</button>
      <button class="rb" @click="toast('人证核验：请将证件放置读卡区', 'ok')">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 15.5c.7-1.5 1.8-2.2 3-2.2s2.3.7 3 2.2M14 9h4M14 12.5h4" /></svg>人证核验</button>
      <button class="rb" @click="exportList">
        <svg viewBox="0 0 24 24"><path d="M12 3v11M7 10l5 5 5-5M4 21h16" /></svg>导出列表</button>
      <button class="rb" @click="toast(`同步体检：已同步 ${rows.length} 条体检数据到 LIS/PACS`, 'ok')">
        <svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" /></svg>同步体检</button>
      <button class="rb" @click="toast('360视图：打开受检人 360 视图', 'ok')">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.5 2.2 2.5 13.8 0 16M12 4c-2.5 2.2-2.5 13.8 0 16" /></svg>360视图</button>

      <div class="rail-sep"></div>
      <div class="rail-sub">更多操作</div>
      <button class="rb" @click="toast('共识问卷：跳转到共识问卷', 'ok')">
        <svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>共识问卷</button>
      <button class="rb" @click="toast('诊间预约：打开诊间预约面板', 'ok')">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><circle cx="12" cy="15" r="1.6" /></svg>诊间预约</button>
    </aside>
    </div>

    <!-- ===== 弹窗：个人档案详情（对齐原型 1240×792 居中弹窗） ===== -->
    <div v-if="drawer.detail" class="amask" @click.self="drawer.detail = false">
      <div class="adlg">
        <div class="adlg-h">
          <div class="adlg-ph">受检人<br />照片</div>
          <div class="adlg-id">
            <div class="adlg-nm">
              {{ arcRow.name }}
              <span class="sex">{{ arcRow.sex }}</span>
              <span class="sex g">{{ arcRow.age }} 岁</span>
            </div>
            <div class="adlg-meta">
              <span><i>体检号</i> {{ arcRow.no }}</span>
              <span><i>档案号</i> {{ arcDA }}</span>
              <span><i>证件号</i> {{ arcId }}</span>
              <span><i>手机</i> {{ arcPhone }}</span>
            </div>
            <div class="adlg-chips">
              <span class="chip b">健康体检</span>
              <span class="chip g">已登记</span>
              <span class="chip g">个人已结算</span>
              <span class="chip n">单位无需结算</span>
              <span class="chip o">待总检</span>
              <span class="chip n">报告未生成</span>
            </div>
          </div>
          <button class="adlg-x" title="关闭" @click="drawer.detail = false">×</button>
        </div>

        <div class="adlg-b">
          <div class="adlg-tabs">
            <a v-for="t in ARC_TABS" :key="t.id" :class="{ on: arcNav === t.id }" @click="scrollArc(t.id)">{{ t.t }}</a>
          </div>


          <div ref="arcBody" class="adlg-c" @scroll="onArcScroll">
            <section id="s-base" class="sec">
              <div class="sec-h"><b>基本信息</b></div>
              <div class="kv">
                <div v-for="p in arcBase" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
              </div>
            </section>

            <section id="s-vital" class="sec">
              <div class="sec-h"><b>体征数据</b></div>
              <div class="kv">
                <div v-for="p in arcVital" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
                <div class="kv-i full"><i>说明</i><b class="e">体征数据来自本次体检检中采集，未采集时显示为空</b></div>
              </div>
            </section>

            <section id="s-exam" class="sec">
              <div class="sec-h"><b>体检信息</b></div>
              <div class="kv">
                <div v-for="p in arcExam" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
              </div>
            </section>

            <section id="s-photo" class="sec">
              <div class="sec-h"><b>照片材料</b><em>点击可查看大图</em></div>
              <div class="ph-row">
                <div v-for="n in PHOTOS" :key="n" class="ph-c">
                  <div class="ph-b">暂无</div><span>{{ n }}</span>
                </div>
              </div>
            </section>

            <section id="s-status" class="sec">
              <div class="sec-h"><b>体检状态</b></div>
              <div class="kv">
                <div v-for="p in arcStatus" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
              </div>
            </section>

            <section id="s-unit" class="sec">
              <div class="sec-h"><b>单位信息</b></div>
              <div class="kv">
                <div v-for="p in arcUnit" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
              </div>
            </section>

            <section id="s-occ" class="sec">
              <div class="sec-h"><b>职业病信息</b></div>
              <div class="kv">
                <div v-for="p in arcOcc" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
              </div>
            </section>

            <section id="s-stu" class="sec">
              <div class="sec-h"><b>学生信息</b></div>
              <div class="kv">
                <div v-for="p in arcStu" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
              </div>
            </section>

            <section id="s-abroad" class="sec">
              <div class="sec-h"><b>出入境信息</b></div>
              <div class="kv">
                <div v-for="p in arcAbroad" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
              </div>
            </section>

            <section id="s-ops" class="sec">
              <div class="sec-h"><b>操作信息</b></div>
              <div class="kv">
                <div v-for="p in arcOps" :key="p[0]" class="kv-i">
                  <i>{{ p[0] }}</i><b :class="{ e: !p[1] }">{{ p[1] || '—' }}</b>
                </div>
              </div>
            </section>

            <section v-for="k in HT_KEYS" :id="'s-' + k" :key="k" class="sec">
              <div class="sec-h">
                <b>{{ HT[k].title }}</b><em>共 {{ HT[k].rows.length }} 条</em>
                <button class="addb" @click="openHt(k)">＋ 新增</button>
              </div>
              <table class="mtab hasop">
                <thead>
                  <tr><th v-for="f in HT[k].fields" :key="f">{{ f }}</th><th class="op">操作</th></tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in HT[k].rows" :key="i">
                    <td v-for="(f, ci) in HT[k].fields" :key="ci"><span :class="{ e: !r[ci] }">{{ r[ci] || '—' }}</span></td>
                    <td class="op">
                      <button class="lbtn" @click="openHt(k, i)">编辑</button>
                      <button class="lbtn del" @click="delHt(k, i)">删除</button>
                    </td>
                  </tr>
                  <tr v-if="!HT[k].rows.length" class="empty">
                    <td :colspan="HT[k].fields.length + 1">暂无记录，点右上角「新增」添加</td>
                  </tr>
                </tbody>
              </table>
            </section>

            <section id="s-history" class="sec">
              <div class="sec-h"><b>历次体检记录</b><em>共 {{ arcHistory.length }} 条</em></div>
              <table class="mtab hasop">
                <thead><tr><th>体检日期</th><th>套餐名称</th><th>总检结论</th><th>总检医生</th><th>报告状态</th><th class="op">操作</th></tr></thead>
                <tbody>
                  <tr v-for="(r, i) in arcHistory" :key="i">
                    <td>{{ r[0] }}</td><td>{{ r[1] }}</td><td>{{ r[2] }}</td><td>{{ r[3] }}</td><td>{{ r[4] }}</td>
                    <td class="op"><button class="lbtn" @click="toast('查看体检报告：' + r[0] + ' ' + r[1], 'ok')">查看</button></td>
                  </tr>
                </tbody>
              </table>
            </section>

            <section id="s-follow" class="sec">
              <div class="sec-h"><b>随访记录</b><em>共 {{ arcFollow.length }} 条</em></div>
              <table class="mtab hasop">
                <thead><tr><th>随访日期</th><th>随访方式</th><th>随访结果</th><th>随访人</th><th class="op">操作</th></tr></thead>
                <tbody>
                  <tr v-for="(r, i) in arcFollow" :key="i">
                    <td>{{ r[0] }}</td><td>{{ r[1] }}</td><td>{{ r[2] }}</td><td>{{ r[3] }}</td>
                    <td class="op"><button class="lbtn" @click="toast('查看随访记录：' + r[0] + ' ' + r[2], 'ok')">查看</button></td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>
        </div>

        <div class="adlg-f">
          <div class="who">登记人员 <b>{{ arcRow.regBy || '—' }}</b> · 登记日期 <b>{{ arcRow.regDate || '—' }}</b> · 最近更新 <b>{{ arcRow.updateDate || '—' }}</b></div>
          <div class="right">
            <button class="btn sm" @click="toast('档案打印任务：接口待接入', 'err')">打印档案</button>
            <button class="btn sm primary" @click="drawer.detail = false">关闭</button>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== 抽屉：人员信息修改 ===== -->
    <el-drawer v-model="drawer.info" size="620px" :with-header="false" class="ins-drawer-info">
      <div class="info-wrap">
        <div class="dr-head">
          <span class="dr-ico">档</span>
          <span class="dr-tt">个人信息修改</span>
          <span class="dr-meta"><span><b>{{ infoRow.name }}</b> · {{ infoRow.sex }} · {{ infoRow.age }}岁</span><span>{{ infoRow.pkgName }}</span></span>
          <button class="dr-x" @click="drawer.info = false">✕</button>
        </div>

        <div class="info-body">
          <div v-for="g in INFO_GROUPS" :key="g.title" class="sec" style="margin-bottom:12px">
            <div class="sec-t" style="padding:0 0 8px"><b>{{ g.title }}</b><em v-if="g.note">{{ g.note }}</em></div>
            <div class="fgrid">
              <div v-for="f in g.fields" :key="f.k" class="fld" :class="{ w2: f.wide, 'has-btn': f.btn || f.k === 'age' }">
                <label :class="{ req: f.req }">{{ f.label }}</label>
                <template v-if="f.k === 'age'">
                  <div class="age-grp">
                    <span class="age-p"><input v-model="infoForm.ageY" /><span class="u">岁</span></span>
                    <span class="age-p"><input v-model="infoForm.ageM" /><span class="u">月</span></span>
                  </div>
                </template>
                <template v-else-if="f.btn">
                  <div class="grp">
                    <input v-model="infoForm[f.k]" :placeholder="f.ph || '请输入…'" />
                    <button class="add" @click="toast(`${f.btn}：${f.label}（接口待接入）`, 'err')">{{ f.btn }}</button>
                  </div>
                </template>
                <template v-else-if="f.type === 'select'">
                  <select v-model="infoForm[f.k]">
                    <option value="">请选择</option>
                    <option v-for="o in f.opts" :key="o" :value="o">{{ o }}</option>
                  </select>
                </template>
                <template v-else>
                  <input v-model="infoForm[f.k]" :placeholder="f.ph || '请输入…'" />
                </template>
              </div>
            </div>
          </div>

          <div class="idcard">
            <div class="idcard-h"><b>身份证读取</b><span class="dot"></span><span class="st">{{ idStatus }}</span></div>
            <div class="idcard-b">
              <div class="photo" :class="{ filled: idRead }">{{ idRead ? '身份证照片' : '未采集照片' }}</div>
              <div class="idcard-acts">
                <button class="read" @click="readCard">读卡</button>
                <button class="del" @click="delPhoto">删除</button>
                <button @click="disconnect">断开</button>
              </div>
              <div class="tip-box">证件号与姓名、性别、出生日期自动校验，<i>*</i> 为必填；选择单位后自动带出合同与套餐。</div>
            </div>
          </div>
        </div>

        <div class="dr-foot">
          <button class="btn" @click="drawer.info = false">取消</button>
          <button class="btn warn" @click="toast('修改人员单位：接口待接入', 'err')">修改人员单位</button>
          <span class="r">
            <label class="chk"><input v-model="updArchive" type="checkbox" />更新档案</label>
            <button class="btn warn" @click="toast('HIS 人员档案信息修改：接口待接入', 'err')">HIS人员档案信息修改</button>
            <button class="btn primary" @click="saveInfo">确定</button>
          </span>
        </div>
      </div>
    </el-drawer>

    <!-- ===== 抽屉：个人结算 ===== -->
    <el-drawer v-model="drawer.pay" size="900px" :with-header="false" class="ins-drawer-pay">
      <div class="info-wrap pay-wrap">
        <div class="dr-head">
          <span class="dr-ico">结</span>
          <span class="dr-tt">个人结算</span>
          <span class="dr-meta"><span><b>{{ payRow.name }}</b> · {{ payRow.sex }} · {{ payRow.age }} 岁</span><span>{{ payRow.pkgName }}</span></span>
          <span class="dr-kv">体检号 <b>{{ payRow.no }}</b></span>
          <span class="dr-due">待支付 <b>{{ money(payDue) }}</b></span>
          <button class="dr-x" @click="drawer.pay = false">✕</button>
        </div>

        <div class="pay-mid">
          <section class="pay-panel">
            <div class="pay-ph">
              <b>结算项目</b><span class="cnt">共 {{ (payRow.items || []).length }} 项</span>
              <div class="r">
                <span class="lab">统一折扣</span>
                <input v-model.number="payForm.discount" class="inp-mini" title="0~1，或 80 表示八折" />
                <button class="btn sm" @click="syncDiscount">同步</button>
              </div>
            </div>
            <div class="pay-tbl">
              <table class="grid tight">
                <thead>
                  <tr>
                    <th style="width:34px"><input type="checkbox" :checked="allOn" @change="togglePayAll" /></th>
                    <th>项目名称</th>
                    <th style="width:96px">允许打折</th>
                    <th style="width:84px" class="ta-r">原价</th>
                    <th style="width:82px" class="ta-c">折扣</th>
                    <th style="width:92px" class="ta-r">折扣价</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="it in payRow.items" :key="it.idx" :class="{ off: !it.on }">
                    <td><input v-model="it.on" type="checkbox" /></td>
                    <td class="pnm"><b>{{ it.name }}</b><span>{{ it.dept }}</span></td>
                    <td><span class="ptag" :class="{ g: it.allow }">{{ it.allow ? '允许' : '不允许' }}</span></td>
                    <td class="num">{{ num2(it.origin) }}</td>
                    <td class="ta-c">
                      <input v-model.number="it.discN" class="inp-mini" :disabled="!it.allow" @change="fixDisc(it)" />
                    </td>
                    <td class="num pnow">{{ num2(discPrice(it)) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="pay-stat">
              <span>已勾选 <b>{{ ckNum }}</b> 项</span>
              <span>勾选合计 <b>{{ money(ckFinal) }}</b></span>
              <span class="hint">不可打折项目不参与折扣</span>
            </div>
          </section>

          <aside class="pay-side">
            <section class="pay-card">
              <div class="pay-card-h">结算信息</div>
              <div class="pay-card-b">
                <div class="prow2"><span>结算方式</span>
                  <select v-model="payForm.way" class="inp-sel">
                    <option>HIS 结算</option><option>自费</option><option>单位记账</option><option>挂账</option>
                  </select>
                </div>
                <div class="prow2"><span>结算项目</span><b>{{ ckNum }} 项</b></div>
                <div class="prow2"><span>应付金额</span><b>{{ money(ckOrigin) }}</b></div>
                <div class="prow2"><span>项目折扣</span><b class="minus">-{{ money(ckDisc) }}</b></div>
                <div class="prow2"><span>优惠券</span>
                  <input v-model="payForm.coupon" class="inp-xs" placeholder="券码" />
                  <input v-model.number="payForm.couponAmt" class="inp-xs" placeholder="0.00" />
                </div>
                <div class="prow2"><span>会员</span>
                  <label class="chk"><input v-model="payForm.vipDisc" type="checkbox" />会员卡折扣</label>
                </div>
                <div class="pay-due"><span>待支付</span><b>{{ money(payDue) }}</b></div>
              </div>
            </section>

            <section class="pay-card">
              <div class="pay-card-h">发票信息<em>抬头 / 税号 / 银行（选填）</em>
                <span class="fold" @click="invOpen = !invOpen">{{ invOpen ? '收起' : '展开' }}</span>
              </div>
              <div v-show="invOpen" class="pay-card-b inv">
                <div class="inv-f full"><label>发票抬头</label><input v-model="payForm.title" /></div>
                <div class="inv-f"><label>税号</label><input v-model="payForm.taxNo" /></div>
                <div class="inv-f"><label>联系电话</label><input v-model="payForm.tel" /></div>
                <div class="inv-f full"><label>发票地址</label><input v-model="payForm.addr" /></div>
                <div class="inv-f"><label>开户银行</label><input v-model="payForm.bank" /></div>
                <div class="inv-f"><label>银行账号</label><input v-model="payForm.acct" /></div>
                <div class="inv-f full"><label>邮箱地址</label><input v-model="payForm.email" /></div>
              </div>
            </section>
          </aside>
        </div>

        <div class="pay-print">
          <span v-for="n in PAY_PRINT" :key="n" class="pchip" :class="{ on: payPrint[n] }" @click="payPrint[n] = !payPrint[n]">
            <i v-if="payPrint[n]">✓</i>{{ n }}
          </span>
          <span class="sp">打印项 {{ payPrintCount }} / {{ PAY_PRINT.length }}</span>
        </div>

        <div class="dr-foot">
          <button class="btn" @click="toast('折扣申请：接口待接入', 'err')">折扣申请</button>
          <button class="btn" @click="toast('免单申请：接口待接入', 'err')">免单申请</button>
          <button class="btn warn" @click="toast('挂账：接口待接入', 'err')">挂账</button>
          <span class="r">
            <button class="btn" @click="drawer.pay = false">取消</button>
            <button class="btn primary" @click="confirmPay">结算</button>
          </span>
        </div>
      </div>
    </el-drawer>

    <!-- ===== 抽屉：项目修改 / 项目调换 ===== -->
    <el-drawer v-model="drawer.items" size="96%" :with-header="false" class="ins-drawer-items">
      <div class="info-wrap pj-wrap">
        <div class="dr-head pj-head">
          <div class="seg">
            <button :class="{ on: itemMode === 'edit' }" @click="setItemMode('edit')">项目修改</button>
            <button :class="{ on: itemMode === 'swap' }" @click="setItemMode('swap')">项目调换</button>
          </div>
          <span class="pj-sep"></span>
          <span class="pj-who"><b>{{ itemRow.name }}</b><span>{{ itemRow.sex }} · {{ itemRow.age }} 岁</span></span>
          <span class="pj-pkg">{{ itemRow.pkgName }}</span>
          <span class="dr-kv">体检号 <b>{{ itemRow.no }}</b></span>
          <span class="pj-total">合计 <b>{{ money(itemNewTotal) }}</b></span>
          <button class="dr-x" @click="drawer.items = false">✕</button>
        </div>

        <div class="pj-work">
          <!-- 左：组合项目 / 被调换项目 -->
          <section class="pj-col">
            <div class="pj-ch">
              <b>{{ itemMode === 'swap' ? '被调换项目' : '组合项目' }}</b>
              <span class="badge">{{ editItems.length }}</span>
            </div>
            <div class="pj-tool"><input v-model="qCur" class="pj-inp" placeholder="名称 / 拼音" /></div>
            <div class="pj-list">
              <label v-for="it in curView" :key="it.idx" class="pj-it" :class="{ mark: it.marked }">
                <input v-model="it.marked" type="checkbox" />
                <div class="nm"><b>{{ it.name }}</b><span>{{ it.dept }} · 原价 {{ num2(it.origin) }}<template v-if="it.marked"> · {{ itemMode === 'swap' ? '待调出' : '待移除' }}</template></span></div>
                <span class="pr">{{ num2(it.origin) }}</span>
              </label>
              <div v-if="!curView.length" class="pj-empty">没有匹配的项目</div>
            </div>
            <div class="pj-stat">
              <span>{{ itemMode === 'swap' ? '待调出' : '待移除' }} <b>{{ removeCount }}</b></span>
              <a class="pj-link" @click="clearMarks">全部取消</a>
            </div>
          </section>

          <!-- 中：新加入 / 调入 -->
          <section class="pj-col soft">
            <div class="pj-ch">
              <b>{{ itemMode === 'swap' ? '调入项目' : '新加入项目' }}</b>
              <span class="badge on">{{ addedList.length }}</span>
              <div class="r"><button class="btn sm" @click="clearAdded">清空</button></div>
            </div>
            <div class="pj-sum"><span>折后合计 <b>{{ money(addedSum) }}</b></span><span class="num">{{ addedList.length }} 项</span></div>
            <div class="pj-list">
              <div v-for="(x, i) in addedList" :key="x.name + i" class="pj-it added">
                <div class="nm"><b>{{ x.name }}</b><span>{{ x.dept }} · 原价 {{ num2(x.price) }}</span></div>
                <input v-model.number="x.disc" class="pj-dis" title="折扣 0~1" @change="fixAddedDisc(x)" />
                <span class="pr">{{ num2(x.price * (x.disc || 0)) }}</span>
                <a class="pj-rm" @click="removeAdded(i)">移除</a>
              </div>
              <div v-if="!addedList.length" class="pj-empty">从右侧勾选后点「加入所选」</div>
            </div>
          </section>

          <!-- 右：可选项目库 -->
          <section class="pj-col">
            <div class="pj-ch"><b>可选项目</b><span class="badge">{{ optView.length }}</span></div>
            <div class="pj-tool2">
              <select v-model="qCat" class="pj-sel">
                <option value="">全部科室</option>
                <option v-for="d in deptOpts" :key="d" :value="d">{{ d }}</option>
              </select>
              <input v-model="qOpt" class="pj-inp" placeholder="名称 / 拼音" />
            </div>
            <div class="pj-list">
              <label v-for="it in optView" :key="it.code" class="pj-it" :class="{ sel: it.pick, used: it.used }">
                <input v-model="it.pick" type="checkbox" :disabled="it.used" />
                <div class="nm"><b>{{ it.name }}</b><span>{{ it.dept }}<template v-if="it.used"> · 已加入</template></span></div>
                <span class="pr">{{ num2(it.price) }}</span>
              </label>
              <div v-if="!optView.length" class="pj-empty">没有匹配的项目</div>
            </div>
            <div class="pj-stat">
              <span class="hint">勾选后加入</span>
              <button class="btn sm pri" :disabled="!pickCount" @click="addPicked">加入所选</button>
            </div>
          </section>
        </div>

        <div class="dr-foot pj-foot">
          <template v-if="itemMode === 'swap'">
            <div class="f-item">被调出 <b>{{ money(markedOrigin) }}</b></div>
            <div class="f-item">调入 <b>{{ money(addedSum) }}</b></div>
            <div class="f-item">差额 <b :class="diff >= 0 ? 'ok' : 'hot'">{{ money(diff) }}</b></div>
          </template>
          <template v-else>
            <div class="f-item">项目原价 <b>{{ money(editOriginSum) }}</b></div>
            <div v-if="removeCount" class="f-item">移除 <b class="hot">-{{ money(markedOrigin) }}</b></div>
            <div v-if="addedList.length" class="f-item">新增 <b class="ok">+{{ money(addedSum) }}</b></div>
          </template>
          <div class="f-item">调整后应付 <b class="hot">{{ money(itemNewTotal) }}</b></div>
          <span class="r">
            <button class="btn" @click="drawer.items = false">取消</button>
            <button class="btn primary" :disabled="!hasItemChange" @click="confirmItems">{{ itemMode === 'swap' ? '确定调换' : '保存修改' }}</button>
          </span>
        </div>
        </div>
    </el-drawer>

    <!-- ===== 健康档案：新增/编辑（抽屉内浮层） ===== -->
    <div v-if="htEdit.open" class="ht-mask" @click.self="htEdit.open = false">
      <div class="ht-box">
        <div class="ht-box-h">
          <b>{{ htEdit.title }}</b>
          <button class="ht-x" @click="htEdit.open = false">✕</button>
        </div>
        <div class="ht-form">
          <label v-for="(f, i) in htEdit.fields" :key="f" class="ht-fld">
            <span>{{ f }}</span>
            <input v-model="htEdit.vals[i]" :placeholder="'请输入' + f" />
          </label>
        </div>
        <div class="ht-box-f">
          <button class="btn" @click="htEdit.open = false">取消</button>
          <button class="btn primary" @click="saveHt">确定</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { inspectApi, tryApi } from '@/utils/page1'
import { sortCombos, sortTexts, deptOptions } from '@/utils/sortText'

/* ================= 数据加载（真实接口 /admin/v2/inspect） ================= */
const rows = reactive([])

/** 真实接口：按页取全（后端单页上限 200 行）。状态视图切换与统计都基于前端全量，只取首页会漏掉较早登记的人。 */
async function loadRows() {
  try {
    const first = await inspectApi.page({ current: 1, size: 200 })
    const total = Number(first?.total || 0)
    const records = Array.isArray(first?.records) ? first.records.slice() : []
    const pages = Math.min(Math.ceil(total / 200), 40)
    const rest = []
    for (let c = 2; c <= pages; c++) rest.push(inspectApi.page({ current: c, size: 200 }).catch(() => null))
    const list = await Promise.all(rest)
    list.forEach((p) => { if (Array.isArray(p?.records)) records.push(...p.records) })
    rows.splice(0, rows.length)
    records.forEach((r) => {
      rows.push({
        id: String(r.personId ?? r.orderId ?? r.no ?? ''),
        no: r.no || '—',
        name: r.name || '—',
        sex: r.sex || '男',
        age: r.age || '—',
        contract: r.contract || '',
        pkgName: r.pkgName || '—',
        total: Number(r.total || 0),
        remark: r.remark || '',
        clinicNo: r.clinicNo || '',
        vip: !!r.vip,
        settled: r.settled || '未结算',
        paid: r.paidState || '未付费',
        items: [],
        loaded: false,
        noOrder: false
      })
    })
    if (!records.length) ElMessage.warning('暂无在检人员')
  } catch (e) {
    rows.splice(0, rows.length)
    ElMessage.warning(e?.message || '暂无在检人员')
  }
}

/** 展开行 / 打开抽屉前按需取明细，避免一次拉 500 人的全部项目。 */
async function ensureItems(r) {
  if (r.loaded || !r.no || r.no === '—') return
  const d = await tryApi(inspectApi.detail(r.no), null)
  if (!d) return
  r.loaded = true
  r.noOrder = !d.order || !d.order.orderId
  r.total = Number(d.order?.total_receivable ?? r.total)
  r.pkgName = d.order?.pkgName || r.pkgName
  r.phone = d.phone || ''
  r.items = sortCombos(d.combos || []).map((c, i) => ({
    itemId: String(c.itemId),
    code: c.code || '',
    idx: i + 1,
    name: c.name,
    dept: c.dept || '—',
    deptSortNo: c.deptSortNo ?? 9999,
    sortNo: c.sortNo ?? 9999,
    origin: Number(c.origin || 0),
    disc: Number(c.disc || 100),
    final: Number(c.final || 0),
    st: c.st || '登记',
    settle: c.settle || '未结算',
    pay: c.pay || '未付费'
  }))
  r.his = d.his || []
}
onMounted(() => { loadRows() })

/* ================= 工具 ================= */
const money = (n) => '¥' + Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num2 = (n) => (Math.round(Number(n || 0) * 100) / 100).toFixed(2)
function toast(msg, type) {
  type === 'err' ? ElMessage.error(msg) : ElMessage.success(msg)
}

/* ================= 列定义与筛选 ================= */
const COLS = [
  { k: 'no', t: '体检号', cls: 'c-no', type: 'auto' },
  { k: 'name', t: '姓名', cls: 'c-name', type: 'text' },
  { k: 'sex', t: '性别', cls: 'c-sex', type: 'auto' },
  { k: 'age', t: '年龄', cls: 'c-age', type: 'auto' },
  { k: 'contract', t: '单位合同名称', cls: '', type: 'auto' },
  { k: 'pkgName', t: '套餐名称', cls: 'c-pkg', type: 'auto' },
  { k: 'total', t: '总价', cls: 'c-price', type: 'auto' },
  { k: 'remark', t: '备注', cls: '', type: 'text' },
  { k: 'clinicNo', t: '门诊号', cls: 'c-clinic', type: 'text' }
]
const MAX_SELECT = 5
const filters = reactive({})
const fpop = reactive({})
const draft = reactive({})
const open = reactive({})
const checked = reactive({})
const hisChecked = reactive({})
const page = ref(1)
const size = ref(500)
const jump = ref(1)

// 每列唯一值一次性预计算并缓存（rows 变化才算一次），避免在 filteredRows/模板里反复 O(n²) 去重导致 O(n³) 卡死。
const domainMap = computed(() => {
  const map = {}
  COLS.forEach((c) => { map[c.k] = [] })
  rows.forEach((r) => {
    COLS.forEach((c) => {
      const v = String(r[c.k] == null ? '' : r[c.k])
      const arr = map[c.k]
      if (v !== '' && !arr.includes(v)) arr.push(v)
    })
  })
  return map
})
const domain = (col) => domainMap.value[col.k] || []
const colMode = (col) => (col.type === 'text' ? 'text' : (domain(col).length <= MAX_SELECT ? 'select' : 'text'))
const optLabel = (col, v) => (col.k === 'total' ? money(v) : (v === '' ? '（空）' : v))
const fpTip = (col) => {
  if (colMode(col) === 'select') return '该列值域不超过 5 项，已自动改为下拉框。'
  if (col.k === 'total') return '按金额精确匹配，如 1615 或 0。'
  return '近似检索：输入任意片段即可，包含该片段的记录都会命中（不区分大小写）。'
}
const hasFilter = (k) => filters[k] != null && filters[k] !== ''

/* 搜索与视图（V2 新增） */
const kw = ref('')
const viewMode = ref('all')
const VIEWS = [
  { k: 'all', t: '全部' },
  { k: 'unpaid', t: '待结算' },
  { k: 'settled', t: '已结算' },
  { k: 'ent', t: '单位' }
]
const matchView = (r, k) => {
  if (k === 'unpaid') return r.paid !== '已付费' || r.settled !== '已结算'
  if (k === 'settled') return r.settled === '已结算' && r.paid === '已付费'
  if (k === 'ent') return !!r.contract
  return true
}
const viewCount = (k) => baseRows.value.filter((r) => matchView(r, k)).length
const statUnpaid = computed(() => baseRows.value.filter((r) => r.paid !== '已付费').length)
const statSettled = computed(() => baseRows.value.filter((r) => r.paid === '已付费').length)
const statSum = computed(() => baseRows.value.reduce((a, r) => a + r.total, 0))
const baseRows = computed(() => rows.filter((r) => {
  const q = kw.value.trim().toLowerCase()
  if (q) {
    const hay = [r.name, r.no, r.contract, r.pkgName, r.clinicNo].join(' ').toLowerCase()
    if (hay.indexOf(q) === -1) return false
  }
  for (const k of Object.keys(filters)) {
    const fv = filters[k]
    if (fv === '' || fv == null) continue
    const rv = String(r[k] == null ? '' : r[k])
    const col = COLS.find((c) => c.k === k)
    if (k === 'total') { if (Number(rv) !== Number(fv)) return false }
    else if (col && colMode(col) === 'select') { if (rv !== fv) return false }
    else if (rv.toLowerCase().indexOf(String(fv).toLowerCase()) === -1) return false
  }
  return true
}))

const filteredRows = computed(() => baseRows.value.filter((r) => matchView(r, viewMode.value)))
const pages = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / size.value)))
const pageRows = computed(() => {
  if (page.value > pages.value) page.value = pages.value
  const start = (page.value - 1) * size.value
  return filteredRows.value.slice(start, start + size.value)
})
const activeFilters = computed(() => Object.keys(filters)
  .filter((k) => filters[k] !== '' && filters[k] != null)
  .map((k) => {
    const col = COLS.find((c) => c.k === k)
    return { key: k, title: col.t, text: optLabel(col, filters[k]) }
  }))

const statM = computed(() => filteredRows.value.filter((r) => r.sex === '男').length)
const statF = computed(() => filteredRows.value.filter((r) => r.sex === '女').length)

const allChecked = computed(() => pageRows.value.length > 0 && pageRows.value.every((r) => checked[r.id]))
const someChecked = computed(() => pageRows.value.some((r) => checked[r.id]) && !allChecked.value)

const pagerNums = computed(() => {
  const cur = page.value, total = pages.value, out = []
  if (total <= 7) { for (let i = 1; i <= total; i++) out.push(i); return out }
  out.push(1)
  if (cur > 3) out.push('…')
  for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i++) out.push(i)
  if (cur < total - 2) out.push('…')
  out.push(total)
  return out
})

function onPopShow(col) {
  draft[col.k] = filters[col.k] == null ? '' : filters[col.k]
}
function applyFilter(col) {
  const v = draft[col.k]
  if (v === '' || v == null) delete filters[col.k]
  else filters[col.k] = v
  fpop[col.k] = false
  page.value = 1
}
function clearFilter(k) {
  delete filters[k]
  fpop[k] = false
  page.value = 1
}
function removeFilter(k) { delete filters[k]; page.value = 1 }
function clearAll() {
  Object.keys(filters).forEach((k) => delete filters[k])
  page.value = 1
}
function gotoPage() {
  const n = Number(jump.value) || 1
  page.value = Math.min(Math.max(1, n), pages.value)
}

const itemOriginSum = (r) => r.items.reduce((a, x) => a + x.origin, 0)
const itemFinalSum = (r) => r.items.reduce((a, x) => a + x.final, 0)

async function toggleOpen(r) {
  open[r.id] = !open[r.id]
  if (open[r.id]) await ensureItems(r)
}
function toggleCheck(r) { checked[r.id] = !checked[r.id] }
function toggleAll() {
  const v = !allChecked.value
  pageRows.value.forEach((r) => { checked[r.id] = v })
}
function toggleHis(r) { hisChecked[r.id] = !hisChecked[r.id] }
async function onDel(r) {
  try {
    await ElMessageBox.confirm(`确认删除登记记录 ${r.no}（${r.name}）？`, '删除登记记录', { type: 'warning' })
  } catch (e) { return }
  try {
    await inspectApi.remove(r.no)
    const i = rows.findIndex((x) => x.id === r.id)
    if (i >= 0) rows.splice(i, 1)
    ElMessage.success(`已删除 ${r.no}`)
  } catch (e) {
    ElMessage.error(e.message || '删除失败')
  }
}

/* ================= 打印下拉 ================= */
const PRINT_ITEMS = ['来检确认', '入队', '导检单打印', '条码单打印', '检查单打印', '病理单打印', '基本信息打印', '开单',
  '临床及其他项目', '碳13碳14条码打印', '职业病导检单打印', '体检登记回执单', '学生导检单打印', '复查通知单',
  '疑似职业病通知单', '职业病问卷', '职业禁忌证通知书', '个人项目明细', 'TCT申请单', '餐券']
const printOpen = ref(false)
const printSel = reactive({ '导检单打印': true, '条码单打印': true })
const printCount = computed(() => PRINT_ITEMS.filter((n) => printSel[n]).length)
function printAll() { PRINT_ITEMS.forEach((n) => { printSel[n] = true }) }
function printNone() { PRINT_ITEMS.forEach((n) => { printSel[n] = false }) }
/** 导出列表：把当前筛选后的行导成 CSV（Excel 可直接打开）。 */
function exportList() {
  const list = filteredRows.value && filteredRows.value.length ? filteredRows.value : rows
  if (!list.length) { ElMessage.warning('没有可导出的数据'); return }
  const head = ['体检号', '姓名', '性别', '年龄', '单位合同', '套餐', '总价', '备注', '门诊号', '结算状态', '付费状态']
  const lines = [head.join(',')]
  list.forEach((r) => {
    const cells = [r.no, r.name, r.sex, r.age, r.contract, r.pkgName, num2(r.total), r.remark, r.clinicNo, r.settled, r.paid]
    lines.push(cells.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(','))
  })
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `在检人员-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
  toast(`已导出 ${list.length} 条`, 'ok')
}
function doPrint() {
  const picked = PRINT_ITEMS.filter((n) => printSel[n])
  if (!picked.length) { toast('还没有勾选打印内容，请在右侧下拉里选择', 'err'); printOpen.value = true; return }
  toast('已提交打印：' + picked.join('、'), 'ok')
  printOpen.value = false
}

/* ================= 抽屉通用 ================= */
const drawer = reactive({ detail: false, info: false, pay: false, items: false })
const arcRow = ref({})
const infoRow = ref({})
const payRow = ref({})
const itemRow = ref({})
const arcBody = ref(null)
const arcNav = ref('s-base')
const ARC_TABS = [
  { id: 's-base', t: '基本信息' }, { id: 's-vital', t: '体征数据' },
  { id: 's-exam', t: '体检信息' }, { id: 's-photo', t: '照片材料' }, { id: 's-status', t: '体检状态' },
  { id: 's-unit', t: '单位信息' }, { id: 's-occ', t: '职业病' }, { id: 's-stu', t: '学生' }, { id: 's-abroad', t: '出入境' },
  { id: 's-ops', t: '操作信息' }, { id: 's-disease', t: '疾病史' }, { id: 's-surgery', t: '手术史' },
  { id: 's-family', t: '家族史' }, { id: 's-relation', t: '家属关系' }, { id: 's-history', t: '历次体检' },
  { id: 's-follow', t: '随访记录' }
]
let arcPinUntil = 0
function onArcScroll() {
  const box = arcBody.value
  if (!box || Date.now() < arcPinUntil) return
  const secs = [...box.querySelectorAll('.sec')]
  const atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 6
  let cur = secs[0] ? secs[0].id : 's-base'
  const base = box.getBoundingClientRect().top
  secs.forEach((s) => { if (s.getBoundingClientRect().top - base <= 24) cur = s.id })
  if (atBottom && secs.length) cur = secs[secs.length - 1].id
  arcNav.value = cur
}

const arcDA = computed(() => arcRow.value.archiveNo || '')
const arcId = computed(() => arcRow.value.idCard || '')
const arcPhone = computed(() => arcRow.value.phone || '')
const PHOTOS = ['前台照片', '样本确认照片', '收导检单照片', '婚孕检照片', '领取报告签字']
const arcUnitName = computed(() => (arcRow.value.contract || '').replace(/【.*$/, ''))

const rv = () => arcRow.value || {}
const arcBase = computed(() => [
  ['姓名', rv().name || ''], ['性别', rv().sex || ''], ['年龄', rv().age ? rv().age + ' 岁' : ''], ['出生日期', rv().birth || ''],
  ['证件类型', rv().idType || ''], ['证件号码', arcId.value], ['手机号', arcPhone.value], ['国籍', rv().nation || ''],
  ['民族', rv().ethnic || ''], ['婚姻状况', rv().marriage || ''], ['文化程度', rv().edu || ''], ['职业', rv().job || ''],
  ['户籍类别', rv().houseType || ''], ['户籍地址', rv().houseAddr || ''], ['工作单位', arcUnitName.value], ['用户等级', rv().userLevel || ''],
  ['家庭住址', rv().homeAddr || ''], ['介绍人', rv().introducer || ''], ['备注', rv().remark || ''], ['体检类别', rv().examType || '']
])
const arcVital = computed(() => [
  ['身高', rv().height ? rv().height + ' cm' : ''], ['体重', rv().weight ? rv().weight + ' kg' : ''],
  ['心率', rv().heartRate ? rv().heartRate + ' 次/分' : ''],
  ['收缩压', rv().sbp ? rv().sbp + ' mmHg' : ''], ['舒张压', rv().dbp ? rv().dbp + ' mmHg' : '']
])
const arcExam = computed(() => [
  ['体检号', rv().no || ''], ['体检日期', rv().examDate || ''], ['登记类型', rv().regType || ''], ['体检方式', rv().examWay || ''],
  ['单位套餐名称', rv().pkgName || ''], ['合同名称', rv().contract || ''], ['是否定额', rv().quota ? '是' : ''], ['定额金额', rv().quotaAmt || ''],
  ['被代检体检号', rv().proxyNo || ''], ['代检金额', rv().proxyAmt || ''], ['复检号', rv().reexamNo || ''], ['档案号', arcDA.value]
])
const arcStatus = computed(() => [
  ['体检状态', rv().examStatus || ''], ['总检状态', rv().chiefStatus || ''], ['上传状态', rv().uploadStatus || ''], ['报告状态', rv().reportStatus || ''],
  ['证件状态', rv().idStatus || ''], ['被代检', rv().proxyNo ? '是' : ''], ['延检状态', rv().delayStatus || ''], ['挂账状态', rv().creditStatus || ''],
  ['冻结状态', rv().frozenStatus || ''], ['个人结算状态', rv().settled || ''], ['单位结算状态', rv().unitSettle || ''], ['接种状态', rv().vaccineStatus || ''],
  ['转卡状态', rv().cardStatus || ''], ['分配状态', rv().assignStatus || ''], ['有无体检结果', rv().hasResult ? '有' : ''], ['排队号', rv().queueNo || ''],
  ['HIS建档就诊卡号', rv().hisCardNo || ''], ['互认标记', rv().mutualFlag || '']
])
const arcUnit = computed(() => [
  ['单位名称', arcUnitName.value], ['单位合同名称', rv().contract || ''],
  ['社会信用代码', rv().creditCode || ''], ['部门', rv().deptName || ''], ['工号', rv().staffNo || '']
])
const arcOcc = computed(() => [
  ['工种', rv().jobType || ''], ['总工龄', rv().workYears ? rv().workYears + ' 年' : ''],
  ['接害工龄', rv().exposeYears || ''], ['开始接害日期', rv().exposeDate || '']
])
const arcStu = computed(() => [
  ['学年', rv().schoolYear || ''], ['学校名称', rv().schoolName || ''], ['年级', rv().grade || ''], ['班级', rv().className || ''], ['生源', rv().studentSource || ''], ['学籍证号', rv().studentNo || ''], ['专业', rv().major || ''], ['是否住校', rv().boarding || '']
])
const arcAbroad = computed(() => [
  ['出入境类型', rv().abroadType || ''], ['起始国家', rv().abroadFrom || ''], ['前往国家', rv().abroadTo || ''], ['人员类别', rv().abroadCategory || '']
])
const arcOps = computed(() => [
  ['登记人员', rv().regBy || ''], ['登记日期', rv().regDate || ''], ['预检日期', rv().preDate || ''], ['体检日期', rv().examDate || ''],
  ['预备总检人员', rv().preChiefBy || ''], ['预备总检日期', rv().preChiefDate || ''], ['撤销预备总检人员', ''], ['撤销预备总检日期', ''],
  ['强制科室结束人员', ''], ['强制科室结束日期', '']
])

async function openDetail(r) {
  arcRow.value = r
  drawer.detail = true
  arcNav.value = 's-base'
  await ensureItems(r)
  await loadHealth(r)
  nextTick(() => { if (arcBody.value) arcBody.value.scrollTop = 0 })
}
function scrollArc(id) {
  arcNav.value = id
  arcPinUntil = Date.now() + 700
  const box = arcBody.value || document.querySelector('.adlg-c')
  const el = box && box.querySelector('#' + id)
  if (box && el) {
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 6
    box.scrollTop = top
  }
}

/* ================= 健康档案（疾病史 / 手术史 / 家族史 / 家属关系） ================= */
const HT = reactive({
  disease: { title: '疾病史', fields: ['疾病名称', '确诊日期', '当前状态', '备注'], rows: [] },
  surgery: { title: '手术史', fields: ['手术名称', '手术日期', '医院', '备注'], rows: [] },
  family: { title: '家族史', fields: ['亲属关系', '疾病名称', '是否健在', '备注'], rows: [], ids: [] },
  relation: { title: '家属关系', fields: ['关系', '姓名', '联系电话', '备注'], rows: [], ids: [] }
})
const HT_KEYS = ['disease', 'surgery', 'family', 'relation']
const htEdit = reactive({ open: false, key: '', idx: -1, title: '', fields: [], vals: [] })
function openHt(key, idx) {
  const t = HT[key]
  htEdit.key = key
  htEdit.idx = typeof idx === 'number' ? idx : -1
  htEdit.fields = t.fields.slice()
  htEdit.vals = t.fields.map((f, i) => (htEdit.idx >= 0 ? t.rows[htEdit.idx][i] || '' : ''))
  htEdit.title = (htEdit.idx >= 0 ? '编辑' : '新增') + t.title
  htEdit.open = true
}
async function loadHealth(r) {
  if (!r || !r.no) return
  const d = await tryApi(inspectApi.health(r.no), null)
  if (!d) return
  ;['disease', 'surgery', 'family', 'relation'].forEach((k) => {
    const list = (d[k] || []).map((x) => [x.n1 || '', x.n2 || '', x.n3 || '', x.n4 || ''])
    HT[k].rows = list
    HT[k].ids = (d[k] || []).map((x) => String(x.id))
  })
}
async function saveHt() {
  const t = HT[htEdit.key]
  if (!String(htEdit.vals[0] || '').trim() && htEdit.key !== 'family' && htEdit.key !== 'relation') {
    toast('请填写' + t.fields[0], 'err'); return
  }
  const vals = htEdit.vals.map((v) => String(v || '').trim())
  const no = arcRow.value && arcRow.value.no
  if (!no) { toast('缺少体检号，无法保存', 'err'); return }
  try {
    await inspectApi.healthSave({
      no, key: htEdit.key,
      id: htEdit.idx >= 0 ? (t.ids[htEdit.idx] || '') : '',
      vals
    })
    await loadHealth(arcRow.value)
    htEdit.open = false
    toast(htEdit.idx >= 0 ? '已保存修改' : '已新增 1 条' + t.title + '记录', 'ok')
  } catch (e) {
    toast(e.message || '保存失败', 'err')
  }
}
async function delHt(key, idx) {
  const t = HT[key]
  const nm = t.rows[idx][0] || '该记录'
  try {
    await inspectApi.healthDelete({ key, id: t.ids[idx] })
    await loadHealth(arcRow.value)
    toast('已删除「' + nm + '」', 'ok')
  } catch (e) {
    toast(e.message || '删除失败', 'err')
  }
}

const arcHistory = computed(() => (arcRow.value.history || []).map((h) => [h.date || '—', h.packageName || '—', h.result || '—', h.doctor || '—', h.reportStatus || '—']))
const arcFollow = computed(() => (arcRow.value.followups || []).map((f) => [f.date || '—', f.way || '—', f.content || '—', f.operator || '—']))

/* 人员信息修改 */
const INFO_GROUPS = [
  {
    title: '登记信息', note: '首行必填业务项', fields: [
      { k: 'examType', label: '体检类别', type: 'select', opts: ['常规体检 / 健康体检', '职业健康检查', '入职体检', '团体补检'] },
      { k: 'examWay', label: '体检方式', type: 'select', req: true, opts: ['体检', '职业体检', '入职体检', '团体补检'] }
    ]
  },
  {
    title: '必填信息', note: '带 * 为必填', fields: [
      { k: 'idType', label: '证件类型', type: 'select', req: true, opts: ['居民身份证', '护照', '港澳通行证', '台胞证'] },
      { k: 'idNo', label: '证件号码', req: true, wide: true, btn: '修改信息', ph: '请输入证件号码' },
      { k: 'name', label: '姓名', req: true, ph: '请输入姓名' },
      { k: 'sex', label: '性别', type: 'select', req: true, opts: ['男', '女'] },
      { k: 'birth', label: '出生日期', req: true, ph: 'YYYY-MM-DD' },
      { k: 'phone', label: '联系电话', req: true, ph: '请输入手机号' },
      { k: 'reportWay', label: '报告领取方式', type: 'select', opts: ['自取', '邮寄', '单位统一领取'] },
      { k: 'smsTpl', label: '报告短信模板', type: 'select', opts: ['否', '是'] }
    ]
  },
  {
    title: '基础信息', fields: [
      { k: 'age', label: '年龄' },
      { k: 'marriage', label: '婚姻', type: 'select', opts: ['其他', '未婚', '已婚', '离异'] },
      { k: 'nation', label: '国籍', type: 'select', opts: ['中国', '中国香港', '中国澳门', '中国台湾'] },
      { k: 'ethnic', label: '民族', type: 'select', opts: ['汉族', '回族', '满族', '蒙古族'] },
      { k: 'edu', label: '文化程度', type: 'select', opts: ['小学', '初中', '高中/中专', '大专', '本科', '硕士及以上'] },
      { k: 'job', label: '职业', type: 'select', opts: ['职员', '工人', '退休', '学生'] },
      { k: 'preSlot', label: '预检时段', type: 'select', opts: ['07:30-08:30', '08:30-09:30', '09:30-10:30'] },
      { k: 'preDate', label: '预检时间', ph: 'YYYY-MM-DD' }
    ]
  },
  {
    title: '单位与介绍', note: '团体客户必填', fields: [
      { k: 'unit', label: '工作单位', wide: true, btn: '选择单位', ph: '请选择或输入单位名称' },
      { k: 'deptName', label: '部门', ph: '请输入部门' },
      { k: 'staffNo', label: '工号', ph: '请输入工号' },
      { k: 'homeTel', label: '家庭联系方式', ph: '请输入家庭联系方式' },
      { k: 'introducer', label: '介绍人', type: 'select', opts: ['院内员工', '合作单位'] },
      { k: 'introDept', label: '介绍人科室', type: 'select', opts: ['体检中心', '内科', '外科'] },
      { k: 'userLevel', label: '用户等级', type: 'select', opts: ['普通', 'VIP', 'SVIP'] },
      { k: 'identity', label: '身份说明', ph: '如劳模、专家、军属等' }
    ]
  },
  {
    title: '地址与其他标记', fields: [
      { k: 'houseType', label: '户口类型', type: 'select', opts: ['本地城镇', '本地农村', '外地'] },
      { k: 'houseAddr', label: '户籍地址', ph: '请输入户籍地址' },
      { k: 'homeAddr', label: '家庭地址', wide: true, btn: '同户籍', ph: '请输入家庭地址' },
      { k: 'pregnant', label: '是否怀孕', type: 'select', opts: ['是', '否'] },
      { k: 'area', label: '院区类型', type: 'select', opts: ['本部', '分院', '外检点'] },
      { k: 'breakfast', label: '免费早餐标记', type: 'select', opts: ['否', '是'] },
      { k: 'planCode', label: '计划编码', ph: '请输入计划编码' },
      { k: 'planName', label: '计划名称', ph: '请输入计划名称' }
    ]
  },
  {
    title: '套餐与家属', fields: [
      { k: 'pkgName', label: '套餐', ph: '请输入套餐' },
      { k: 'source', label: '数据来源', type: 'select', opts: ['前台登记', '线上预约', '团体导入'] },
      { k: 'famNo', label: '家属预约体检号', ph: '请输入家属体检号' },
      { k: 'famName', label: '家属预约姓名', ph: '请输入家属姓名' },
      { k: 'famUnit', label: '家属预约单位', wide: true, ph: '请输入家属单位' }
    ]
  },
  {
    title: '备注', note: '选填', fields: [
      { k: 'remark', label: '备注', ph: '请输入备注' },
      { k: 'remark2', label: '备注2', ph: '请输入备注2' },
      { k: 'remark3', label: '备注3', ph: '请输入备注3' },
      { k: 'year', label: '体检年度', type: 'select', opts: ['2026', '2027'] },
      { k: 'groupNote', label: '分组说明', wide: true, ph: '请输入分组说明' }
    ]
  }
]
const infoForm = reactive({})
const updArchive = ref(true)
const idRead = ref(false)
const idStatus = ref('读卡器已连接 · 请放置身份证')

const defaults = () => ({
  examType: '常规体检 / 健康体检', examWay: '体检', idType: '居民身份证',
  idNo: '330281199412222539', name: '', sex: '男', birth: '1996-11-11', phone: '13115785787',
  reportWay: '', smsTpl: '否', ageY: '30', ageM: '0', marriage: '其他', nation: '中国', ethnic: '汉族',
  edu: '', job: '', preSlot: '', preDate: '2026-12-09', unit: '', deptName: '', staffNo: '',
  homeTel: '', introducer: '', introDept: '', userLevel: '', identity: '', houseType: '',
  houseAddr: '', homeAddr: '', pregnant: '', area: '', breakfast: '否', planCode: '', planName: '',
  pkgName: '', source: '', famNo: '', famName: '', famUnit: '',
  remark: '', remark2: '', remark3: '', year: '2026', groupNote: ''
})

async function openInfo(r) {
  if (!r.loaded) await ensureItems(r)
  infoRow.value = r
  Object.assign(infoForm, defaults(), {
    name: r.name, sex: r.sex, ageY: String(r.age), unit: r.contract || '',
    pkgName: r.pkgName, remark: r.remark || ''
  })
  idRead.value = false
  idStatus.value = '读卡器已连接 · 请放置身份证'
  drawer.info = true
}
function readCard() {
  idRead.value = true
  idStatus.value = '已读卡 ' + new Date().toLocaleString('zh-CN')
  toast('读卡成功：已读取身份证信息', 'ok')
}
function delPhoto() { idRead.value = false; toast('已删除身份证照片', 'ok') }
function disconnect() { idStatus.value = '读卡器已断开，可点击“读卡”重新连接'; toast('读卡器已断开', 'ok') }
async function saveInfo() {
  const r = infoRow.value
  if (!infoForm.name) { toast('请填写姓名', 'err'); return }
  try {
    await inspectApi.update({
      no: r.no,
      name: infoForm.name,
      sex: infoForm.sex || r.sex,
      age: Number(infoForm.ageY) || r.age,
      phone: infoForm.phone || r.phone || '',
      unit: infoForm.unit || '',
      pkgName: infoForm.pkgName || '',
      remark: infoForm.remark || ''
    })
  } catch (e) {
    toast(e.message || '保存失败', 'err')
    return
  }
  r.name = infoForm.name
  r.sex = infoForm.sex || r.sex
  r.age = Number(infoForm.ageY) || r.age
  r.contract = infoForm.unit || ''
  r.pkgName = infoForm.pkgName || r.pkgName
  r.remark = infoForm.remark || ''
  drawer.info = false
  toast(`人员信息已保存：${r.name}${updArchive.value ? '（已同步更新档案）' : ''}`, 'ok')
}

/* 个人结算 */
const PAY_PRINT = ['来检确认', '门诊开单', '入队', '导检单', '条码单', '检查单', '病理单',
  '临床及其他项目', 'C13/C14', '基本信息', '缴费单']
const payForm = reactive({})
const payPrint = reactive({ '导检单': true, '条码单': true, '检查单': true, '病理单': true })
const payPrintCount = computed(() => PAY_PRINT.filter((n) => payPrint[n]).length)
const invOpen = ref(true)

async function openPay(r) {
  if (!r.loaded) await ensureItems(r)
  payRow.value = r
  Object.assign(payForm, {
    title: r.name || '', taxNo: '', tel: '', addr: '', bank: '', acct: '', email: '',
    way: 'HIS 结算', discount: 1, coupon: '', couponAmt: 0, vipDisc: false
  })
  ;(r.items || []).forEach((it) => {
    it.on = true
    it.allow = it.origin > 0
    it.discN = (it.disc || 100) / 100
  })
  invOpen.value = false
  drawer.pay = true
}
const discPrice = (it) => Math.round(it.origin * (Number(it.discN) || 0) * 100) / 100
function fixDisc(it) {
  let v = Number(it.discN)
  if (!v || v <= 0) v = 1
  if (v > 1) v = v / 100
  it.discN = Math.round(v * 100) / 100
}
function syncDiscount() {
  let v = Number(payForm.discount)
  if (v > 1) v = v / 100
  if (!v || v <= 0) v = 1
  payForm.discount = Math.round(v * 100) / 100
  ;(payRow.value.items || []).forEach((it) => {
    it.discN = it.allow ? payForm.discount : 1
  })
  toast('已同步统一折扣：' + payForm.discount, 'ok')
}
const payChecked = computed(() => (payRow.value.items || []).filter((x) => x.on))
const ckNum = computed(() => payChecked.value.length)
const ckOrigin = computed(() => payChecked.value.reduce((a, x) => a + x.origin, 0))
const ckFinal = computed(() => payChecked.value.reduce((a, x) => a + discPrice(x), 0))
const ckDisc = computed(() => Math.round((ckOrigin.value - ckFinal.value) * 100) / 100)
const allOn = computed(() => (payRow.value.items || []).length > 0 && payChecked.value.length === payRow.value.items.length)
function togglePayAll(e) {
  const on = e.target.checked
  ;(payRow.value.items || []).forEach((it) => { it.on = on })
}
const payDue = computed(() => {
  let v = ckFinal.value - (Number(payForm.couponAmt) || 0)
  if (payForm.vipDisc) v = v * 0.95
  return Math.max(0, Math.round(v * 100) / 100)
})
function confirmPay() {
  const r = payRow.value
  if (!r.items) { drawer.pay = false; return }
  if (!ckNum.value) { toast('请至少勾选 1 个结算项目', 'err'); return }
  const rest = r.items.map((x) => ({ ...x }))
  rest.forEach((x) => {
    x.final = discPrice(x)
    x.disc = Math.round((Number(x.discN) || 1) * 100)
    x.settle = x.on ? '已结算' : '未结算'
    x.pay = x.on ? '已付费' : '未付费'
  })
  r.items = rest
  r.total = payDue.value
  r.settled = '已结算'
  r.paid = '已付费'
  drawer.pay = false
  toast(`个人结算完成：${money(payDue.value)}（${ckNum.value} 项，${payForm.way}）`, 'ok')
}

/* 项目修改 / 项目调换 */
const optLoading = ref(false)
const itemMode = ref('edit')
const qCur = ref('')
const qOpt = ref('')
const qCat = ref('')
const editItems = ref([])
const addedList = ref([])
const optList = ref([])

function setItemMode(m) {
  itemMode.value = m
}
async function openItems(r, mode) {
  itemRow.value = r
  itemMode.value = mode === 'swap' ? 'swap' : 'edit'
  qCur.value = ''
  qOpt.value = ''
  qCat.value = ''
  addedList.value = []
  if (!r.loaded) await ensureItems(r)
  editItems.value = (r.items || []).map((x) => ({ ...x, marked: false }))
  const exists = (r.items || []).map((x) => x.name)
  optList.value = []
  drawer.items = true
  optLoading.value = true
  try {
    const res = await inspectApi.itemLib({ size: 800 })
    const lib = (res?.records || []).map((x) => ({
      code: x.code, name: x.name, dept: x.dept || '—',
      price: Number(x.price || 0), pinyin: x.pinyin || ''
    }))
    optList.value = sortCombos(lib).map((x) => ({ ...x, pick: false, used: exists.includes(x.name) }))
  } catch (e) {
    optList.value = []
  } finally {
    optLoading.value = false
  }
}
const curView = computed(() => {
  const k = qCur.value.trim().toLowerCase()
  if (!k) return sortCombos(editItems.value)
  return sortCombos(editItems.value.filter((x) => x.name.toLowerCase().includes(k) || x.dept.toLowerCase().includes(k)))
})
const deptOpts = computed(() => deptOptions(optList.value))
const optView = computed(() => {
  const k = qOpt.value.trim().toLowerCase()
  return sortCombos(optList.value.filter((x) => {
    if (qCat.value && x.dept !== qCat.value) return false
    if (k && !x.name.toLowerCase().includes(k) && !x.dept.toLowerCase().includes(k)) return false
    return true
  }))
})
const removeCount = computed(() => editItems.value.filter((x) => x.marked).length)
const keepCount = computed(() => editItems.value.length - removeCount.value)
const pickCount = computed(() => optList.value.filter((x) => x.pick && !x.used).length)
const addedSum = computed(() => Math.round(addedList.value.reduce((a, x) => a + x.price * (Number(x.disc) || 0), 0) * 100) / 100)
const editOriginSum = computed(() => Math.round(editItems.value.reduce((a, x) => a + x.origin, 0) * 100) / 100)
const markedOrigin = computed(() => Math.round(editItems.value.filter((x) => x.marked).reduce((a, x) => a + x.origin, 0) * 100) / 100)
const diff = computed(() => Math.round((addedSum.value - markedOrigin.value) * 100) / 100)
const itemNewTotal = computed(() => {
  const keep = editItems.value.filter((x) => !x.marked).reduce((a, x) => a + x.final, 0)
  return Math.round((keep + addedSum.value) * 100) / 100
})
const hasItemChange = computed(() => removeCount.value > 0 || addedList.value.length > 0)
function removeAdded(i) { addedList.value.splice(i, 1) }
function fixAddedDisc(x) {
  let v = Number(x.disc)
  if (!v || v <= 0) v = 1
  if (v > 1) v = v / 100
  x.disc = Math.round(v * 100) / 100
}
function clearMarks() {
  editItems.value.forEach((x) => { x.marked = false })
}
function addPicked() {
  const picked = optList.value.filter((x) => x.pick && !x.used)
  if (!picked.length) { toast('请先在右侧勾选要加入的项目', 'err'); return }
  picked.forEach((x) => {
    if (!addedList.value.some((a) => a.name === x.name)) {
      addedList.value.push({ name: x.name, dept: x.dept, price: x.price, disc: 1, sortNo: x.sortNo ?? 9999, deptSortNo: x.deptSortNo ?? 9999 })
    }
    x.used = true
    x.pick = false
  })
  addedList.value = sortCombos(addedList.value)
  toast(`已加入 ${picked.length} 个项目`, 'ok')
}
function clearAdded() {
  addedList.value = []
}
async function confirmItems() {
  const r = itemRow.value
  if (itemMode.value === 'swap' && (!removeCount.value || !addedList.value.length)) {
    toast('项目调换需同时选择被调换项目与调入项目', 'err')
    return
  }
  if (!hasItemChange.value) return
  const removed = editItems.value.filter((x) => x.marked && x.itemId).map((x) => x.itemId)
  const added = addedList.value.map((x) => {
    const d = Number(x.disc) || 1
    const meta = optList.value.find((o) => (x.code ? o.code === x.code : o.name === x.name))
    return { code: meta?.code || x.code || '', name: x.name, dept: x.dept, deptId: meta?.deptId || '',
             price: x.price, disc: Math.round(d * 100) }
  })
  try {
    const res = await inspectApi.itemsUpdate({ no: r.no, removed, added })
    r.total = Number(res.total || 0)
    await loadDetail(r)
    drawer.items = false
    toast(`${itemMode.value === 'swap' ? '项目调换' : '项目修改'}已保存：${r.items.length} 项，合计 ${money(r.total)}`, 'ok')
  } catch (e) {
    toast(e.message || '保存失败', 'err')
  }
}
</script>

<style scoped>
.ins-page {
  display: flex; gap: 10px; padding: 12px;
  height: calc(100vh - 110px); min-height: 560px;
  --pri: #1a73e8; --pri-soft: #eef5ff; --pri-dark: #1765d0;
  --red: #e5484d; --green: #0f9d58;
  --txt: #1f2329; --txt2: #55606e; --txt3: #8f959e;
  --bd: #dde2e8; --bd-light: #eef1f5; --head: #fafbfd;
}
.list-panel {
  flex: 1; min-width: 0; display: flex; flex-direction: column;
  background: #fff; border: 1px solid var(--bd-light); border-radius: 8px; overflow: hidden;
  box-shadow: 0 1px 3px rgba(16, 24, 40, .05);
}

/* 筛选条 */
.fbar { flex: none; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-bottom: 1px solid var(--bd-light); background: var(--head); }
.f-hint { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--txt3); }
.chips { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.chip-on { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; color: var(--txt2); background: var(--pri-soft); border: 1px solid #d6e6ff; border-radius: 4px; padding: 2px 8px; }
.chip-on b { color: var(--pri); font-weight: 600; }
.chip-on i { font-style: normal; cursor: pointer; color: var(--txt3); padding: 0 1px; }
.chip-on i:hover { color: var(--red); }
.chip { height: 27px; padding: 0 9px; border-radius: 6px; border: 1px solid var(--bd); background: #fff; font-size: 12px; font-family: inherit; color: var(--txt2); cursor: pointer; white-space: nowrap; }
.chip:hover { border-color: #c7d4e6; background: #f8fafd; color: var(--txt); }
.f-right { margin-left: auto; flex: none; white-space: nowrap; display: flex; align-items: center; gap: 8px; font-size: 11.5px; color: var(--txt3); }
.f-right b { color: var(--txt); font-size: 12px; font-variant-numeric: tabular-nums; }
.sep { width: 1px; height: 17px; background: #e8edf4; }

/* 列筛选浮层 */
.fp-h { display: flex; align-items: center; justify-content: space-between; margin-bottom: 7px; font-size: 11.5px; color: var(--txt3); }
.fp-h b { color: var(--txt); font-weight: 600; font-size: 12px; }
.fp-sel, .fp-inp { width: 100%; height: 30px; border: 1px solid var(--bd); border-radius: 6px; padding: 0 8px; font-size: 12.5px; font-family: inherit; color: var(--txt); outline: none; background: #fff; }
.fp-sel { appearance: none; padding-right: 24px; background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238f959e' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 7px center/11px; }
.fp-sel:focus, .fp-inp:focus { border-color: var(--pri); box-shadow: 0 0 0 3px rgba(26, 115, 232, .1); }
.fp-tip { margin-top: 7px; font-size: 10.5px; color: #aeb6c2; line-height: 1.5; }
.fp-acts { display: flex; justify-content: flex-end; gap: 6px; margin-top: 9px; }

/* 表格 */
.tbl-wrap { flex: 1; min-height: 0; overflow: auto; }
table.grid { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 12.5px; }
table.grid th, table.grid td { padding: 7px 9px; border-bottom: 1px solid var(--bd-light); text-align: left; white-space: nowrap; }
table.grid thead th { position: sticky; top: 0; z-index: 2; background: var(--head); color: var(--txt2); font-weight: 600; font-size: 12px; border-bottom: 1px solid var(--bd); }
table.grid thead th .th-in { display: flex; align-items: center; gap: 5px; cursor: pointer; user-select: none; }
table.grid thead th.on { background: #eaf3ff; }
table.grid thead th.on .th-in span { color: var(--pri); }
.caret { width: 0; height: 0; border-left: 3px solid transparent; border-right: 3px solid transparent; border-top: 3.5px solid currentColor; opacity: .35; }
table.grid thead th.on .caret { opacity: .9; color: var(--pri); }
.c-idx { width: 78px; color: var(--txt3); }
.c-no { width: 120px; font-variant-numeric: tabular-nums; }
.c-name { width: 102px; }
.c-sex { width: 50px; color: var(--txt2); }
.c-age { width: 58px; color: var(--txt2); }
.c-pkg { width: 166px; color: var(--pri); }
.c-price { width: 94px; }
.c-clinic { width: 94px; color: var(--txt2); }
.c-op { width: 186px; }
.ix { display: flex; align-items: center; gap: 6px; }
.chev { width: 13px; height: 13px; flex: none; display: flex; align-items: center; justify-content: center; color: #9aa3af; transition: transform .18s; }
.chev svg { width: 9px; height: 9px; fill: none; stroke: currentColor; stroke-width: 2.2; display: block; transition: transform .18s; }
.main-row { cursor: pointer; }
.main-row:hover > td { background: #f7faff; }
.main-row.open > td { background: #f3f8ff; }
.main-row.open .chev { transform: rotate(90deg); color: var(--pri); }
.name-cell { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; }
.tag { display: inline-flex; align-items: center; height: 16px; padding: 0 5px; border-radius: 3px; font-size: 10.5px; font-weight: 400; vertical-align: 1px; border: 1px solid transparent; }
.tag.vip { background: #fff3e6; color: #c96a00; border-color: #ffe3bf; }
.tag.ent { background: #eef5ff; color: var(--pri); border-color: #d8e6fd; }
.tag.sex { background: var(--pri-soft); color: var(--pri); height: 20px; font-size: 11.5px; padding: 0 8px; border-radius: 11px; }
.tag.age { background: #f4f6fa; color: var(--txt2); height: 20px; font-size: 11.5px; padding: 0 8px; border-radius: 11px; }
.num { font-variant-numeric: tabular-nums; }
.c-price { color: var(--txt); font-variant-numeric: tabular-nums; font-weight: 600; text-align: right !important; }
.c-price.unpaid { color: var(--red); }
.final { color: var(--txt); font-weight: 600; }
.op-in { display: flex; gap: 5px; }
.btn { display: inline-flex; align-items: center; justify-content: center; height: 26px; padding: 0 10px; border-radius: 5px; border: 1px solid var(--bd); background: #fff; color: var(--txt2); font-size: 12px; font-family: inherit; cursor: pointer; white-space: nowrap; }
.btn:hover { border-color: #c7d4e6; background: #f8fafd; color: var(--txt); }
.btn.sm { height: 24px; padding: 0 8px; font-size: 11.5px; }
.btn.primary { background: var(--pri); border-color: var(--pri); color: #fff; font-weight: 500; }
.btn.primary:hover { background: var(--pri-dark); border-color: var(--pri-dark); }
.btn.soft { background: var(--pri-soft); border-color: #d3e4fd; color: var(--pri); }
.btn.danger { color: var(--red); border-color: #f6ccce; }
.btn.danger:hover { background: #fef2f2; }
.btn.warn { background: #fff7e8; border-color: #f3d19e; color: #a16207; }
.muted { color: #b3bac4; }
.st-ok { color: var(--green); }
.st-no { color: var(--red); }
.ta-r { text-align: right !important; }

/* 展开区 */
.exp-row > td { background: #f7f9fd; padding: 0 !important; border-bottom: 1px solid var(--bd); }
.exp-inner { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; padding: 9px 10px 10px 26px; }
.mini { min-width: 0; border: 1px solid var(--bd-light); border-radius: 7px; background: #fff; overflow: hidden; display: flex; flex-direction: column; }
.mini-h { flex: none; display: flex; align-items: center; gap: 7px; height: 29px; padding: 0 10px; background: #fafbfd; border-bottom: 1px solid var(--bd-light); }
.mini-h b { font-size: 11.5px; font-weight: 600; color: var(--txt2); }
.mini-h .r { margin-left: auto; display: flex; align-items: center; gap: 10px; font-size: 11px; color: var(--txt3); }
.mini-h em { font-style: normal; color: var(--txt); font-weight: 600; }
.mini-h em.hot { color: var(--red); }
.mbtn { flex: none; height: 19px; padding: 0 6px; border-radius: 4px; border: 1px solid #cfe0fb; background: #f4f9ff; color: var(--pri); font-size: 10.5px; font-family: inherit; cursor: pointer; line-height: 1; }
.mbtn:hover { background: #e8f2ff; }
.mbtn.solid { background: var(--pri); border-color: var(--pri); color: #fff; }
.mbtn.solid:hover { background: #1765d0; }
.mbtn.gray { border-color: var(--bd); background: #fff; color: var(--txt2); }
/* 不设最大高度：有几行就多高，不出纵向滚动条；仅横向内容过宽时才横向滚动 */
.mini-scroll { overflow-x: auto; overflow-y: hidden; }
/* 表格按内容自适应：除序号固定窄列外不写死列宽，名称列吃掉剩余宽度并按需换行 */
.mini table { width: 100%; border-collapse: collapse; font-size: 11.5px; table-layout: auto; }
.mini th, .mini td { padding: 0 8px; border-bottom: 1px solid #f6f8fb; text-align: left; white-space: nowrap; height: 27px; }
.mini th.c-idx { width: 40px; }
.mini th.c-name { width: 100%; white-space: normal; }
.mini td.c-name { white-space: normal; word-break: break-word; }
.mini thead th { background: #fcfdfe; color: var(--txt3); font-weight: 500; font-size: 10.5px; height: 26px; }
.mini tbody tr:last-child td { border-bottom: 0; }
.mini tbody tr:hover { background: #f8fbff; }
.mini .final { color: var(--red); font-weight: 600; }
.mini .empty { text-align: center; color: var(--txt3); padding: 18px; }
.pay-state { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 10.5px; background: #f2f4f8; color: #7b8494; }
.pay-state.ok { background: #e9f8ee; color: #0f9d58; }
.pay-state.no { background: #fdeef0; color: #d23b3f; }
.linkbtns { display: inline-flex; gap: 7px; justify-content: flex-end; white-space: nowrap; }
.linkbtns a { color: var(--pri); cursor: pointer; font-size: 10.5px; }
.linkbtns a:hover { text-decoration: underline; }
.linkbtns a.red { color: var(--red); }

/* 底部统计 */
.count-bar { flex: none; display: flex; align-items: center; gap: 12px; padding: 7px 12px; border-top: 1px solid var(--bd-light); background: var(--head); font-size: 12px; color: var(--txt2); flex-wrap: wrap; row-gap: 6px; }
.stat { flex: none; white-space: nowrap; display: inline-flex; align-items: center; gap: 5px; }
.stat .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--txt3); }
.stat.m .dot { background: #3b82f6; }
.stat.f .dot { background: #ec4899; }
.stat.t .dot { background: #94a3b8; }
.stat b { color: var(--txt); font-variant-numeric: tabular-nums; font-weight: 600; }
.stat.t b { color: var(--txt); }
.strong { color: var(--txt); }
.pager { margin-left: auto; display: flex; align-items: center; gap: 6px; white-space: nowrap; flex: none; }
.pg { flex: none; min-width: 26px; height: 26px; padding: 0 7px; border-radius: 5px; border: 1px solid var(--bd); background: #fff; font-size: 12px; font-family: inherit; color: var(--txt2); cursor: pointer; font-variant-numeric: tabular-nums; }
.pg:hover:not(:disabled) { border-color: #c7d4e6; color: var(--txt); }
.pg.on { background: var(--pri); border-color: var(--pri); color: #fff; font-weight: 600; }
.pg:disabled { opacity: .45; cursor: not-allowed; }
.pg-dots { color: var(--txt3); padding: 0 2px; }
.pg-sel { height: 26px; border: 1px solid var(--bd); border-radius: 5px; font-size: 12px; font-family: inherit; color: var(--txt2); background: #fff; padding: 0 4px; outline: none; }
.pg-jump { width: 46px; height: 26px; border: 1px solid var(--bd); border-radius: 5px; padding: 0 6px; font-size: 12px; font-family: inherit; text-align: center; outline: none; color: var(--txt); }
.pg-jump:focus { border-color: var(--pri); }

/* 右侧快捷操作 */
.rail {
  flex: none; width: 120px; display: flex; flex-direction: column; gap: 10px; padding: 13px 10px;
  align-self: flex-start; max-height: 100%; overflow-y: auto;
  background: #fff; border: 1px solid #eef1f5; border-radius: 16px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, .04), 0 12px 28px -22px rgba(16, 24, 40, .45);
}
.rail-t { font-size: 13px; color: #9aa3af; text-align: center; letter-spacing: 1px; padding: 0 0 2px; }
.rb {
  width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px;
  height: 76px; padding: 8px 4px; border-radius: 14px; border: 1px solid #e6ebf1; background: #fff;
  color: #46525f; font-size: 12.5px; font-family: inherit; cursor: pointer; box-shadow: 0 1px 2px rgba(16, 24, 40, .05);
  transition: all .14s;
}
.rb svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.rb:hover { border-color: #c9d6e2; background: #f7fafc; color: var(--txt); }
.rb.primary { background: #2f7d84; border-color: #2f7d84; color: #fff; font-weight: 600; }
.rb.primary:hover { background: #286d73; border-color: #286d73; color: #fff; }
.rail-sep { height: 1px; background: #eef1f5; margin: 2px 2px 0; }
.rail-sub { font-size: 11px; color: #9aa3af; text-align: center; letter-spacing: 1px; padding: 0 0 2px; }
.print-wrap { position: relative; }
.print-split { display: flex; align-items: stretch; gap: 4px; }
.print-split > .rb:first-child { flex: 1 1 auto; min-width: 0; }
.pw-arrow { flex: 0 0 22px; width: 22px; height: 76px; padding: 0; justify-content: center; position: relative; }
.pw-arrow.has-sel { color: var(--pri); border-color: #c9dcfb; background: var(--pri-soft); }
/* 触发区铺满按钮，避免 flex 行内 span 宽度塌成 0 点不到 */
.cv-zone { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
.cv { width: 0; height: 0; border-left: 3px solid transparent; border-right: 3px solid transparent; border-top: 3.5px solid currentColor; opacity: .6; }
.pp-h { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 11px; border-bottom: 1px solid var(--bd-light); background: var(--head); }
.pp-h b { font-size: 12px; }
.mini-btn { margin-left: auto; border: 0; background: none; font-size: 11.5px; font-family: inherit; color: var(--pri); cursor: pointer; padding: 0 2px; }
.mini-btn + .mini-btn { margin-left: 4px; }
.pp-body { max-height: 320px; overflow: auto; padding: 4px; }
.pp-item { display: flex; align-items: center; gap: 8px; height: 27px; padding: 0 8px; border-radius: 5px; cursor: pointer; font-size: 12px; color: var(--txt2); white-space: nowrap; }
.pp-item:hover { background: var(--pri-soft); color: var(--pri); }
.pp-item input { width: 13px; height: 13px; accent-color: var(--pri); margin: 0; cursor: pointer; }
.pp-item.on { color: var(--pri); font-weight: 500; }
.pp-f { display: flex; align-items: center; gap: 6px; padding: 7px 9px; border-top: 1px solid var(--bd-light); background: #fbfcfe; }
.pp-f span { font-size: 11.5px; color: var(--txt3); margin-right: auto; }
.pp-f span b { color: var(--pri); }

/* 抽屉通用 */
.dr-head { flex: none; display: flex; align-items: center; gap: 9px; height: 52px; padding: 0 8px 0 16px; background: #fff; border-bottom: 1px solid var(--bd-light); }
.dr-ico { width: 26px; height: 26px; border-radius: 7px; background: var(--pri-soft); color: var(--pri); font-size: 12.5px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
.dr-tt { font-size: 14.5px; font-weight: 600; }
.dr-meta { display: flex; align-items: center; gap: 6px; margin-left: 2px; }
.dr-meta span { font-size: 11px; color: var(--txt3); background: #f4f6fa; border: 1px solid var(--bd-light); border-radius: 11px; padding: 2px 8px; white-space: nowrap; }
.dr-meta b { color: var(--txt); font-weight: 600; }
.dr-x { margin-left: auto; width: 28px; height: 28px; border: 0; background: transparent; color: var(--txt3); font-size: 15px; border-radius: 7px; cursor: pointer; }
.dr-x:hover { background: #f1f3f7; color: var(--txt); }
.info-wrap { display: flex; flex-direction: column; height: 100%; }
.info-body { flex: 1; min-height: 0; overflow: auto; padding: 12px 14px 16px; background: #f1f4f8; }
.dr-foot { flex: none; display: flex; align-items: center; gap: 8px; height: 54px; padding: 0 14px; background: #fff; border-top: 1px solid var(--bd-light); }
.dr-foot .r { margin-left: auto; display: flex; align-items: center; gap: 8px; }

/* 分组卡 */
.sec { background: #fff; border: 1px solid var(--bd-light); border-radius: 9px; padding: 11px 12px 13px; }
.sec-t { display: flex; align-items: center; gap: 7px; margin-bottom: 9px; }
.sec-t::before { content: ''; width: 3px; height: 12px; border-radius: 2px; background: var(--pri); flex: none; }
.sec-t b { font-size: 12.5px; font-weight: 600; }
.sec-t em { margin-left: auto; font-style: normal; font-size: 11px; color: var(--txt3); }

/* 表单：label 右上角 */
.fgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px 10px; }
.fld { position: relative; min-height: 38px; background: #fff; border: 1px solid var(--bd); border-radius: 7px; transition: border-color .14s, box-shadow .14s; }
.fld:hover { border-color: #c7d4e6; }
.fld:focus-within { border-color: var(--pri); box-shadow: 0 0 0 2px rgba(26, 115, 232, .12); }
/* 标签固定在输入框上边框线上（不占框内空间，绝不遮住框里的值） */
.fld > label { position: absolute; top: 0; left: 10px; right: auto; transform: translateY(-50%); padding: 0 4px; background: #fff; font-size: 10.5px; line-height: 13px; color: var(--txt3); white-space: nowrap; pointer-events: none; z-index: 2; }
.fld > label.req::before { content: '*'; color: var(--red); margin-right: 2px; }
.fld.has-btn > label { right: auto; left: 10px; }
.fld:focus-within > label { color: var(--pri); }
.fld input, .fld select { width: 100%; height: 38px; border: 0; outline: none; background: transparent; padding: 0 8px; font-size: 12.5px; font-family: inherit; color: var(--txt); }
.fld select { appearance: none; padding-right: 20px; background: transparent url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238f959e' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 7px center/10px; }
.fld input::placeholder { color: #aeb6c2; }
.fld.w2 { grid-column: span 2; }
.grp { display: flex; align-items: center; height: 38px; padding: 0; }
.grp input { flex: 1; min-width: 0; height: 38px; padding: 0 8px; }
.grp .add { flex: none; height: 24px; border: 0; border-left: 1px solid var(--bd-light); background: #f7faff; color: var(--pri); font-size: 11.5px; font-family: inherit; padding: 0 9px; cursor: pointer; white-space: nowrap; }
.grp .add:hover { background: var(--pri-soft); }
.age-grp { display: flex; gap: 7px; padding: 5px 8px; }
.age-p { flex: 1; display: flex; align-items: center; border: 1px solid var(--bd); border-radius: 5px; overflow: hidden; }
.age-p input { height: 24px; padding: 0 6px; }
.age-p .u { flex: none; padding-right: 6px; font-size: 11px; color: var(--txt3); }

/* 读卡卡 */
.idcard { background: #fff; border: 1px solid var(--bd-light); border-radius: 9px; overflow: hidden; margin-top: 4px; }
.idcard-h { display: flex; align-items: center; gap: 7px; height: 34px; padding: 0 11px; border-bottom: 1px solid var(--bd-light); background: var(--head); }
.idcard-h b { font-size: 12px; }
.idcard-h .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--green); }
.idcard-h .st { margin-left: auto; font-size: 11px; color: var(--txt3); }
.idcard-b { display: flex; gap: 10px; padding: 10px; align-items: stretch; }
.photo { flex: none; width: 132px; height: 92px; border: 1px dashed #d5dbe4; border-radius: 7px; background: #fafbfd; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #b3bac4; }
.photo.filled { border-style: solid; border-color: #cfe0d6; background: #f4faf6; color: var(--green); }
.idcard-acts { flex: none; width: 62px; display: flex; flex-direction: column; gap: 6px; }
.idcard-acts button { height: 26px; border-radius: 5px; border: 1px solid var(--bd); background: #fff; font-size: 12px; font-family: inherit; color: var(--txt2); cursor: pointer; }
.idcard-acts .read { background: var(--pri); border-color: var(--pri); color: #fff; }
.idcard-acts .read:hover { background: var(--pri-dark); }
.idcard-acts .del { color: var(--red); border-color: #f6ccce; }
.tip-box { flex: 1; min-width: 0; font-size: 11px; line-height: 1.8; color: var(--txt3); background: #fbfcfe; border: 1px solid var(--bd-light); border-radius: 7px; padding: 8px 10px; }
.tip-box i { font-style: normal; color: var(--red); }
.chk { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--txt2); cursor: pointer; white-space: nowrap; }
.chk input { width: 14px; height: 14px; accent-color: var(--green); margin: 0; cursor: pointer; }

/* 结算 */
.coupon { display: flex; align-items: center; gap: 8px; margin-top: 10px; font-size: 12px; color: var(--txt2); }
.coupon input { flex: 1; height: 30px; border: 1px solid var(--bd); border-radius: 6px; padding: 0 9px; font-size: 12.5px; font-family: inherit; outline: none; }
.coupon input:focus { border-color: var(--pri); }
.check-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px 10px; }
.grid.tight { font-size: 12px; }
.grid.tight th, .grid.tight td { border-bottom: 1px solid var(--bd-light); }

/* 项目修改 */
.items-body { display: flex; gap: 10px; }
.items-col { flex: 1; min-width: 0; background: #fff; border: 1px solid var(--bd-light); border-radius: 9px; overflow: hidden; display: flex; flex-direction: column; }
.items-h { display: flex; align-items: center; gap: 7px; padding: 9px 11px; background: var(--head); border-bottom: 1px solid var(--bd-light); }
.items-h b { font-size: 12.5px; }
.items-h em { margin-left: auto; font-style: normal; font-size: 11px; color: var(--txt3); }
.items-list { flex: 1; min-height: 0; overflow: auto; padding: 4px; }
.items-row { display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 8px; border-radius: 5px; font-size: 12.5px; color: var(--txt2); cursor: pointer; }
.items-row:hover { background: #f7fafc; }
.items-row input { width: 13px; height: 13px; accent-color: var(--pri); margin: 0; }
.items-row .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--txt); }
.items-row .dp { flex: none; font-size: 11px; color: var(--txt3); }
.items-row .num { flex: none; width: 68px; text-align: right; font-variant-numeric: tabular-nums; }
.items-row.removed .nm { color: var(--red); text-decoration: line-through; }
.items-row.added { background: var(--pri-soft); }
.items-row.added .nm { color: var(--pri); font-weight: 500; }
.sum { font-size: 12px; color: var(--txt3); }
.sum b { color: var(--txt); }

/* 档案详情（原型 1240×792 居中弹窗） */
.amask { position: fixed; inset: 0; z-index: 3200; background: rgba(16, 24, 40, .42); display: flex; align-items: center; justify-content: center; padding: 22px; }
.adlg { width: min(1240px, 100%); height: min(792px, 100%); background: #fff; border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 34px 90px -34px rgba(16, 24, 40, .55); }
.adlg-h { flex: none; display: flex; align-items: center; gap: 14px; padding: 13px 16px; border-bottom: 1px solid var(--bd-light); background: linear-gradient(180deg, #fbfdff, #fff); }
.adlg-ph { width: 60px; height: 74px; flex: none; border-radius: 7px; border: 1px dashed #d5dbe4; background: #f7f9fc; display: flex; align-items: center; justify-content: center; color: #b3bac4; font-size: 11px; line-height: 1.4; text-align: center; }
.adlg-id { flex: 1; min-width: 0; }
.adlg-nm { display: flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 600; color: var(--txt); line-height: 1.3; }
.adlg-nm .sex { font-size: 11.5px; font-weight: 500; color: var(--pri); background: var(--pri-soft); border-radius: 4px; padding: 1px 6px; }
.adlg-nm .sex.g { background: #f4f6f9; color: #6b7280; }
.adlg-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 16px; margin-top: 6px; font-size: 12px; color: var(--txt2); }
.adlg-meta i { font-style: normal; color: var(--txt3); margin-right: 4px; }
.adlg-chips { display: flex; align-items: center; gap: 6px; margin-top: 7px; flex-wrap: wrap; }
.adlg-chips .chip { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px; border-radius: 11px; font-size: 11px; border: 1px solid transparent; white-space: nowrap; }
.adlg-chips .chip.b { background: #eef5ff; color: #1a73e8; border-color: #d8e6fd; }
.adlg-chips .chip.g { background: #eaf7ef; color: #0f8a4d; border-color: #cfead9; }
.adlg-chips .chip.o { background: #fff5e6; color: #b25e09; border-color: #ffe3bf; }
.adlg-chips .chip.n { background: #f4f6f9; color: #6b7280; border-color: #e6eaf0; }
.adlg-x { flex: none; width: 30px; height: 30px; border: 0; background: none; border-radius: 6px; cursor: pointer; color: #98a2b3; font-size: 20px; line-height: 1; }
.adlg-x:hover { background: #f2f4f7; color: #475467; }
.adlg-b { flex: 1; min-height: 0; display: flex; }
.adlg-nav { width: 146px; flex: none; border-right: 1px solid var(--bd-light); background: #fbfcfe; padding: 6px; overflow: auto; }
.adlg-ng { font-size: 10.5px; color: var(--txt3); letter-spacing: .4px; padding: 9px 8px 4px; }
.adlg-nav a { display: block; padding: 6px 9px; border-radius: 6px; font-size: 12.5px; color: var(--txt2); cursor: pointer; text-decoration: none; white-space: nowrap; }
.adlg-nav a:hover { background: #f1f5fb; color: var(--txt); }
.adlg-nav a.on { background: var(--pri-soft); color: var(--pri); font-weight: 500; }
.adlg-c { position: relative; flex: 1; min-width: 0; overflow: auto; padding: 12px 16px 20px; background: #f6f8fb; }
.adlg-c .sec { padding: 0; margin-bottom: 11px; overflow: hidden; }
.sec-h { display: flex; align-items: center; gap: 8px; height: 35px; padding: 0 12px; border-bottom: 1px solid var(--bd-light); background: #fcfdff; }
.sec-h::before { content: ''; width: 3px; height: 13px; border-radius: 2px; background: var(--pri); flex: none; }
.sec-h b { font-size: 12.5px; font-weight: 600; color: var(--txt); }
.sec-h em { margin-left: auto; font-style: normal; font-size: 11.5px; color: var(--txt3); }
.sec-h .addb { margin-left: 8px; }
.kv { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.kv-i { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 7px 12px; border-bottom: 1px solid #f2f5f9; border-right: 1px solid #f2f5f9; }
.kv-i i { font-style: normal; flex: none; width: 86px; white-space: nowrap; font-size: 11.5px; line-height: 19px; color: var(--txt3); }
.kv-i b { font-weight: 400; font-size: 12.5px; line-height: 19px; color: var(--txt); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kv-i b.e { color: #c2c8d2; }
.kv-i.full { grid-column: 1 / -1; border-right: 0; }
.ph-row { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; padding: 12px; }
.ph-c { text-align: center; }
.ph-b { height: 92px; border: 1px dashed #d9dee7; border-radius: 6px; background: #fafbfd; display: flex; align-items: center; justify-content: center; color: #bcc3cd; font-size: 11.5px; }
.ph-c span { display: block; margin-top: 6px; font-size: 11.5px; color: var(--txt3); }
.mtab { width: 100%; border-collapse: collapse; font-size: 12px; table-layout: fixed; }
.mtab th { background: #fafbfd; color: var(--txt3); font-weight: 500; font-size: 11.5px; text-align: left; padding: 7px 12px; border-bottom: 1px solid var(--bd-light); white-space: nowrap; }
.mtab td { padding: 8px 12px; border-bottom: 1px solid #f2f5f9; color: var(--txt); }
.mtab tr:last-child td { border-bottom: 0; }
.mtab tr.empty td { color: var(--txt3); text-align: center; padding: 16px; }
.mtab td .e { color: #c2c8d2; }
.mtab .op { width: 104px; text-align: right; }
.adlg-f { flex: none; display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 16px; border-top: 1px solid var(--bd-light); background: #fbfcfe; }
.adlg-f .who { font-size: 11.5px; color: var(--txt3); }
.adlg-f .who b { color: var(--txt2); font-weight: 500; }
.adlg-f .right { margin-left: auto; display: flex; gap: 8px; }
.addb { flex: none; height: 22px; padding: 0 8px; border: 1px solid #cfe0fb; border-radius: 5px; background: #f4f9ff; color: var(--pri); font-size: 11.5px; font-family: inherit; cursor: pointer; }
.addb:hover { background: #e8f2ff; }

@media (max-width: 1200px) {
  .f-hint { display: none; }
}
@media (max-width: 1280px) {
  .kv { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ph-row { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

/* 档案详情：健康档案表 */
.lbtn { border: 0; background: none; color: var(--pri); font-size: 11.5px; font-family: inherit; cursor: pointer; padding: 2px 4px; border-radius: 4px; }
.lbtn:hover { background: var(--pri-soft); }
.lbtn.del { color: var(--red); }
.lbtn.del:hover { background: #fef2f2; }
.empty-cell { text-align: center; color: var(--txt3); font-size: 11.5px; height: 44px !important; }

/* ===== 个人结算 ===== */
.pay-wrap { background: #f1f4f8; }
.dr-kv { font-size: 11.5px; color: var(--txt3); white-space: nowrap; }
.dr-kv b { color: var(--txt); font-weight: 600; }
.dr-due { margin-left: auto; font-size: 11.5px; color: var(--txt3); white-space: nowrap; }
.dr-due b { color: var(--red); font-size: 14px; font-weight: 600; margin-left: 4px; }
.pay-wrap .dr-head .dr-x { margin-left: 10px; }
.pay-mid { flex: 1; min-height: 0; display: flex; gap: 10px; padding: 10px 12px; }
.pay-panel { flex: 1; min-width: 0; display: flex; flex-direction: column; background: #fff; border: 1px solid var(--bd-light); border-radius: 8px; overflow: hidden; }
.pay-ph { flex: none; display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 11px; border-bottom: 1px solid var(--bd-light); background: var(--head); }
.pay-ph b { font-size: 12.5px; font-weight: 600; }
.pay-ph .cnt { font-size: 11px; color: var(--txt3); }
.pay-ph .r { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.pay-ph .r .lab { font-size: 11.5px; color: var(--txt3); }
.inp-mini { width: 56px; height: 24px; border: 1px solid var(--bd); border-radius: 5px; padding: 0 6px; font-size: 11.5px; font-family: inherit; color: var(--txt); text-align: center; outline: none; background: #fff; }
.inp-mini:focus { border-color: var(--pri); }
.inp-mini:disabled { background: #f6f8fb; color: #b6bdc8; }
.pay-tbl { flex: 1; min-height: 0; overflow: auto; }
.pay-tbl table { width: 100%; border-collapse: separate; border-spacing: 0; }
.pay-tbl th { position: sticky; top: 0; z-index: 1; height: 30px; padding: 0 9px; background: #f7f9fc; border-bottom: 1px solid var(--bd-light); font-size: 11.5px; font-weight: 500; color: var(--txt2); text-align: left; white-space: nowrap; }
.pay-tbl td { height: 32px; padding: 0 9px; border-bottom: 1px solid #f4f7fa; font-size: 12px; color: var(--txt); }
.pay-tbl td.final { color: var(--pri); font-weight: 500; }
.pay-stat { flex: none; display: flex; align-items: center; gap: 14px; height: 30px; padding: 0 11px; border-top: 1px solid var(--bd-light); background: #fbfcfe; font-size: 11.5px; color: var(--txt3); }
.pay-stat b { color: var(--txt2); font-weight: 600; }
.pay-stat .hint { margin-left: auto; }
.pay-side { flex: none; width: 268px; display: flex; flex-direction: column; gap: 10px; overflow: auto; }
.pay-card { background: #fff; border: 1px solid var(--bd-light); border-radius: 8px; overflow: hidden; }
.pay-card-h { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border-bottom: 1px solid var(--bd-light); background: var(--head); font-size: 12.5px; font-weight: 600; }
.pay-card-h em { font-style: normal; font-weight: 400; font-size: 10.5px; color: var(--txt3); }
.pay-card-h .fold { margin-left: auto; font-size: 11.5px; font-weight: 400; color: var(--pri); cursor: pointer; }
.pay-card-b { padding: 8px 10px; }
.prow2 { display: flex; align-items: center; gap: 8px; min-height: 30px; font-size: 12px; color: var(--txt2); }
.prow2 > span:first-child { flex: none; width: 62px; color: var(--txt3); font-size: 11.5px; }
.prow2 b { margin-left: auto; font-weight: 600; color: var(--txt); font-variant-numeric: tabular-nums; }
.prow2 b.minus { color: var(--green); }
.prow2 .chk { margin-left: auto; font-size: 11.5px; }
.inp-sel { margin-left: auto; width: 132px; height: 26px; border: 1px solid var(--bd); border-radius: 5px; font-size: 11.5px; font-family: inherit; color: var(--txt); background: #fff; padding: 0 6px; outline: none; }
.inp-xs { width: 78px; height: 26px; border: 1px solid var(--bd); border-radius: 5px; padding: 0 7px; font-size: 11.5px; font-family: inherit; outline: none; }
.inp-xs:first-of-type { margin-left: auto; }
.pay-due { display: flex; align-items: center; margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--bd); font-size: 12px; color: var(--txt2); }
.pay-due b { margin-left: auto; color: var(--red); font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; }
.inv { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.inv-f { position: relative; }
.inv-f.full { grid-column: span 2; }
.inv-f label { position: absolute; top: 3px; right: 7px; font-size: 10px; color: var(--txt3); pointer-events: none; }
.inv-f input { width: 100%; height: 30px; border: 1px solid var(--bd); border-radius: 5px; padding: 11px 7px 3px; font-size: 11.5px; font-family: inherit; color: var(--txt); outline: none; }
.inv-f input:focus { border-color: var(--pri); }
.pay-print { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 8px 12px; background: #fff; border-top: 1px solid var(--bd-light); }
.pay-print .lab { font-size: 11.5px; color: var(--txt3); }
.pay-print .chk { font-size: 11.5px; }
.ta-c { text-align: center !important; }

/* ===== 项目修改 / 项目调换 ===== */
.pj-wrap { background: #f1f4f8; }
.pj-head { gap: 10px; height: 54px; }
.seg { display: flex; flex: none; background: #f2f5f9; border-radius: 8px; padding: 2px; }
.seg button { height: 28px; padding: 0 14px; border: 0; background: transparent; border-radius: 6px; font-size: 12.5px; font-family: inherit; font-weight: 500; color: var(--txt2); cursor: pointer; }
.seg button.on { background: #fff; color: var(--pri); box-shadow: 0 1px 3px rgba(16, 24, 40, .1); }
.pj-sep { width: 1px; height: 18px; background: #e8ecf2; flex: none; }
.pj-who { display: flex; align-items: baseline; gap: 6px; font-size: 12px; color: var(--txt3); white-space: nowrap; }
.pj-who b { font-size: 13.5px; color: var(--txt); font-weight: 600; }
.pj-pkg { font-size: 11px; color: var(--txt2); background: #f4f6fa; border: 1px solid var(--bd-light); border-radius: 11px; padding: 2px 8px; white-space: nowrap; }
.pj-total { margin-left: auto; font-size: 12px; color: var(--txt3); white-space: nowrap; }
.pj-total b { color: var(--pri); font-size: 14px; font-weight: 600; margin-left: 4px; }
.pj-work { flex: 1; min-height: 0; display: flex; gap: 10px; padding: 10px 12px; }
.pj-col { flex: 1; min-width: 0; display: flex; flex-direction: column; background: #fff; border: 1px solid var(--bd-light); border-radius: 8px; overflow: hidden; }
.pj-col.soft { background: #fbfdff; }
.pj-ch { flex: none; display: flex; align-items: center; gap: 7px; height: 36px; padding: 0 10px; border-bottom: 1px solid var(--bd-light); background: var(--head); }
.pj-ch b { font-size: 12.5px; font-weight: 600; }
.pj-ch .badge { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: #eef1f5; color: var(--txt2); font-size: 10.5px; display: inline-flex; align-items: center; justify-content: center; }
.pj-ch .badge.on { background: var(--pri-soft); color: var(--pri); }
.pj-ch .r { margin-left: auto; }
.pj-tool { flex: none; padding: 8px 10px 0; }
.pj-tool2 { flex: none; display: flex; gap: 6px; padding: 8px 10px 0; }
.pj-inp { flex: 1; min-width: 0; width: 100%; height: 28px; border: 1px solid var(--bd); border-radius: 5px; padding: 0 8px; font-size: 11.5px; font-family: inherit; outline: none; background: #fff; }
.pj-inp:focus { border-color: var(--pri); }
.pj-sel { flex: none; width: 92px; height: 28px; border: 1px solid var(--bd); border-radius: 5px; font-size: 11.5px; font-family: inherit; color: var(--txt2); background: #fff; padding: 0 5px; outline: none; }
.pj-sum { flex: none; display: flex; align-items: center; justify-content: space-between; height: 30px; padding: 0 10px; border-bottom: 1px solid var(--bd-light); font-size: 11.5px; color: var(--txt3); }
.pj-sum b { color: var(--pri); font-weight: 600; }
.pj-list { flex: 1; min-height: 0; overflow: auto; padding: 6px; }
.pj-it { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 4px 7px; border-radius: 6px; cursor: pointer; }
.pj-it:hover { background: #f7f9fd; }
.pj-it.mark { background: #fff5f5; }
.pj-it.sel { background: var(--pri-soft); }
.pj-it.added { cursor: default; }
.pj-it input[type=checkbox] { flex: none; width: 13px; height: 13px; margin: 0; accent-color: var(--pri); cursor: pointer; }
.pj-it .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.pj-it .nm b { font-size: 12px; font-weight: 500; color: var(--txt); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pj-it .nm span { font-size: 10.5px; color: var(--txt3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pj-it .pr { flex: none; font-size: 11.5px; color: var(--txt2); font-variant-numeric: tabular-nums; }
.pj-del { flex: none; width: 18px; height: 18px; border: 0; background: none; color: #b6bdc8; font-size: 12px; border-radius: 4px; cursor: pointer; }
.pj-del:hover { background: #fef2f2; color: var(--red); }
.pj-empty { padding: 24px 8px; text-align: center; font-size: 11.5px; color: var(--txt3); }
.pj-stat { flex: none; display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px; border-top: 1px solid var(--bd-light); font-size: 11.5px; color: var(--txt3); background: #fbfcfe; }
.pj-stat b { color: var(--txt2); font-weight: 600; }
.pj-stat .hint { color: #b6bdc8; }
.pj-stat .btn.pri { margin-left: auto; background: var(--pri); border-color: var(--pri); color: #fff; }
.pj-link { margin-left: auto; color: var(--pri); cursor: pointer; }
.pj-link:hover { text-decoration: underline; }
.pj-it.used { cursor: default; opacity: .6; }
.pj-it.used .nm b { color: var(--txt3); }
.pj-dis { flex: none; width: 46px; height: 24px; border: 1px solid var(--bd); border-radius: 5px; padding: 0 5px; font-size: 11.5px; font-family: inherit; text-align: center; outline: none; color: var(--txt); background: #fff; }
.pj-dis:focus { border-color: var(--pri); }
.pj-rm { flex: none; font-size: 11px; color: var(--red); cursor: pointer; }
.pj-rm:hover { text-decoration: underline; }
.pj-foot { gap: 18px; }
.pj-foot .f-item { font-size: 11.5px; color: var(--txt3); white-space: nowrap; }
.pj-foot .f-item b { font-size: 12.5px; color: var(--txt); font-weight: 600; font-variant-numeric: tabular-nums; margin-left: 2px; }
.pj-foot .f-item b.hot { color: var(--red); }
.pj-foot .f-item b.ok { color: var(--green); }
.btn:disabled { opacity: .5; cursor: not-allowed; }

/* 结算：项目行 */
.pnm b { display: block; font-size: 12px; font-weight: 500; color: var(--txt); line-height: 1.35; }
.pnm span { display: block; font-size: 10.5px; color: var(--txt3); line-height: 1.3; }
.ptag { display: inline-flex; align-items: center; height: 17px; padding: 0 5px; border-radius: 3px; font-size: 10.5px; background: #f4f6f9; color: #8b93a1; }
.ptag.g { background: #eaf7ef; color: #0f8a4d; }
.pnow { color: var(--txt); font-weight: 500; }
.pay-tbl tr.off td { color: #c2c8d2; }
.pay-tbl tr.off td b { color: #c2c8d2; }
.pay-print { flex: none; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 10px 14px; border-top: 1px solid var(--bd-light); background: #fbfcfe; }
.pchip { display: inline-flex; align-items: center; gap: 4px; height: 27px; padding: 0 10px; border: 1px solid var(--bd); border-radius: 6px; font-size: 12px; color: var(--txt2); cursor: pointer; background: #fff; user-select: none; }
.pchip:hover { border-color: #c7d4e6; }
.pchip.on { background: var(--pri-soft); border-color: #c9dcfb; color: var(--pri); font-weight: 500; }
.pchip i { font-style: normal; font-size: 10px; }
.pay-print .sp { margin-left: auto; font-size: 11.5px; color: var(--txt3); white-space: nowrap; }


/* 健康档案新增/编辑浮层 */
.ht-mask { position: fixed; inset: 0; z-index: 4000; background: rgba(20, 28, 42, .3); display: flex; align-items: center; justify-content: center; }
.ht-box { width: 420px; background: #fff; border-radius: 10px; box-shadow: 0 20px 60px rgba(15, 23, 42, .28); overflow: hidden; }
.ht-box-h { display: flex; align-items: center; height: 44px; padding: 0 8px 0 14px; border-bottom: 1px solid var(--bd-light); }
.ht-box-h b { font-size: 13.5px; font-weight: 600; }
.ht-x { margin-left: auto; width: 26px; height: 26px; border: 0; background: none; color: var(--txt3); font-size: 14px; border-radius: 5px; cursor: pointer; }
.ht-x:hover { background: #f1f3f7; color: var(--txt); }
.ht-form { display: grid; grid-template-columns: 1fr; gap: 10px; padding: 14px; }
.ht-fld { position: relative; display: block; }
.ht-fld span { position: absolute; top: 4px; right: 9px; font-size: 10.5px; color: var(--txt3); pointer-events: none; }
.ht-fld input { width: 100%; height: 36px; border: 1px solid var(--bd); border-radius: 6px; padding: 14px 9px 4px; font-size: 12.5px; font-family: inherit; color: var(--txt); outline: none; background: #fff; }
.ht-fld input:focus { border-color: var(--pri); box-shadow: 0 0 0 2px rgba(26, 115, 232, .12); }
.ht-box-f { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--bd-light); background: var(--head); }

/* 抽屉：显式还原打开态位移，避免被 Element Plus 的 enter-from 位移残留挡住 */
:deep(.el-drawer.rtl.open),
:deep(.el-drawer.ltr.open) { transform: translateX(0) !important; }
:deep(.el-overlay.is-drawer) { z-index: 3000; }
:deep(.el-drawer) { box-shadow: -8px 0 30px rgba(15, 34, 66, .12); }

/* ============================================================
   V2 主题覆盖（在检管理2）：靛蓝主色 + 卡片化 + 胶囊与柔和阴影
   ============================================================ */
.ins-page.v2 {
  flex-direction: column; gap: 12px; padding: 14px 16px 16px;
  height: calc(100vh - 96px); min-height: 620px;
  --pri: #4f5bd5; --pri-dark: #3f4ac0; --pri-soft: #eef0ff;
  --red: #ef5350; --green: #12a594;
  --txt: #172033; --txt2: #5a6478; --txt3: #98a1b3;
  --bd: #e4e9f2; --bd-light: #eef1f7; --head: #fbfcfe;
  background: #f2f4f9;
}

/* ---- 概览头 ---- */
.v2-top {
  flex: none; background: #fff; border: 1px solid #eaeef6; border-radius: 16px;
  box-shadow: 0 10px 30px -26px rgba(23, 32, 51, .5); overflow: hidden;
}
.v2-hd { display: flex; align-items: center; gap: 18px; padding: 14px 18px 12px; }
.v2-tt h1 { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: .3px; color: var(--txt); }
.v2-tt p { margin: 4px 0 0; font-size: 11.5px; color: var(--txt3); letter-spacing: .2px; }
.v2-kpis { flex: 1; display: flex; align-items: stretch; gap: 10px; }
.v2-kpis .kpi { flex: 1 1 0; }
.kpi {
  position: relative; min-width: 96px; padding: 7px 14px 8px 13px; border-radius: 12px;
  background: #f8fafd; border: 1px solid #eef2f9; overflow: hidden;
}
.kpi > span { display: block; font-size: 10.5px; color: var(--txt3); letter-spacing: .3px; }
.kpi > b { display: block; margin-top: 2px; font-size: 19px; font-weight: 700; color: var(--txt); font-variant-numeric: tabular-nums; line-height: 1.15; }
.kpi > b em { font-style: normal; font-size: 10.5px; font-weight: 400; color: var(--txt3); margin-left: 2px; }
.kpi > b.mn { font-size: 17px; }
.kpi .bar { position: absolute; left: 0; top: 8px; bottom: 8px; width: 3px; border-radius: 0 3px 3px 0; }
.kpi .b1 { background: #4f5bd5; }
.kpi .b2 { background: #f59e0b; }
.kpi .b3 { background: #12a594; }
.kpi .b4 { background: #ef5350; }

/* ---- 工具条 ---- */
.v2-tool { display: flex; align-items: center; gap: 12px; padding: 9px 18px 11px; border-top: 1px solid #f2f5fa; background: #fcfdff; flex-wrap: wrap; row-gap: 8px; }
.v2-tool .v2-search { flex: 1 1 220px; min-width: 160px; }
.v2-search {
  flex: 0 1 340px; display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px 0 11px;
  background: #fff; border: 1px solid #e4e9f2; border-radius: 10px; cursor: text;
  transition: border-color .15s, box-shadow .15s;
}
.v2-search:focus-within { border-color: #b9c2f5; box-shadow: 0 0 0 3px rgba(79, 91, 213, .1); }
.v2-search svg { width: 15px; height: 15px; flex: none; fill: none; stroke: #98a1b3; stroke-width: 2; stroke-linecap: round; }
.v2-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 12.5px; font-family: inherit; color: var(--txt); }
.v2-search input::placeholder { color: #b3bbca; }
.v2-search kbd { flex: none; font-family: inherit; font-size: 10px; color: #98a1b3; background: #f3f5fa; border: 1px solid #e8edf5; border-radius: 4px; padding: 1px 5px; }
.v2-tabs { display: flex; align-items: center; gap: 2px; padding: 3px; background: #f2f4f9; border-radius: 10px; }
.v2-tabs button {
  display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 11px; border: 0; border-radius: 8px;
  background: transparent; font-size: 12px; font-family: inherit; color: var(--txt2); cursor: pointer; white-space: nowrap;
}
.v2-tabs button em { font-style: normal; font-size: 10.5px; color: var(--txt3); background: #fff; border-radius: 6px; padding: 0 4px; min-width: 16px; text-align: center; }
.v2-tabs button:hover { color: var(--txt); }
.v2-tabs button.on { background: #fff; color: var(--pri); font-weight: 600; box-shadow: 0 1px 3px rgba(23, 32, 51, .1); }
.v2-tabs button.on em { background: var(--pri-soft); color: var(--pri); }
.v2-toolr { margin-left: auto; display: flex; align-items: center; gap: 10px; font-size: 11.5px; color: var(--txt3); white-space: nowrap; }
.v2-toolr .tf b { color: var(--pri); }
.tbtn { height: 28px; padding: 0 10px; border: 1px solid #e4e9f2; border-radius: 8px; background: #fff; font-size: 11.5px; font-family: inherit; color: var(--txt2); cursor: pointer; }
.tbtn:hover { border-color: #cdd5e6; color: var(--txt); background: #f8fafd; }

/* ---- 主体 ---- */
.v2-main { flex: 1; min-height: 0; display: flex; gap: 12px; }
.ins-page.v2 .list-panel { border: 1px solid #eaeef6; border-radius: 16px; box-shadow: 0 10px 30px -26px rgba(23, 32, 51, .5); }
.ins-page.v2 .fbar { padding: 8px 14px; background: #fff; border-bottom: 1px solid #f2f5fa; }
.ins-page.v2 .f-hint { display: none; }
.ins-page.v2 .chip { height: 26px; border-radius: 8px; background: #fff; }
.ins-page.v2 .f-right { display: none; }

/* ---- 表格 ---- */
.ins-page.v2 .tbl-wrap { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; }
.ins-page.v2 .tbl-wrap::-webkit-scrollbar { width: 8px; height: 8px; }
.ins-page.v2 .tbl-wrap::-webkit-scrollbar-thumb { background: #dfe5f0; border-radius: 8px; }
.ins-page.v2 .tbl-wrap::-webkit-scrollbar-track { background: transparent; }
table.grid { border-collapse: separate; border-spacing: 0; width: 100%; }
.ins-page.v2 .tbl-wrap table.grid { min-width: 1110px; }
table.grid thead th {
  position: sticky; top: 0; z-index: 3; height: 38px; padding: 0 10px; background: #fbfcfe;
  border-bottom: 1px solid #eef1f7; font-size: 11.5px; font-weight: 500; color: #7c8698; letter-spacing: .2px; white-space: nowrap;
}
table.grid tbody td { height: 46px; padding: 0 10px; border-bottom: 1px solid #f4f6fa; font-size: 12.5px; color: var(--txt); }
table.grid tbody tr.main-row:hover > td { background: #f7f9ff; }
table.grid tbody tr.main-row.open > td { background: #f2f4ff; }
.main-row.open .chev { transform: rotate(90deg); color: var(--pri); }
.c-idx { color: #a9b1c1; }
.c-no { font-variant-numeric: tabular-nums; color: #46505f; }
.name-cell { display: inline-flex; align-items: center; gap: 7px; }
.name-cell .av {
  flex: none; width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  font-style: normal; font-size: 11px; font-weight: 600; background: #eef0ff; color: #4f5bd5;
}
.name-cell .av.f { background: #ffeff5; color: #e0489b; }
.name-cell .nm-txt { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; }
.tag { height: 16px; border-radius: 4px; font-size: 10px; }
.tag.vip { background: #fff4e5; color: #b26400; border-color: #ffe2b8; }
.tag.ent { background: #eef0ff; color: #4f5bd5; border-color: #dde1ff; }
.c-pkg span { color: #4f5bd5; background: #f4f5ff; border-radius: 6px; padding: 2px 6px; font-size: 12px; display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; vertical-align: middle; }
.c-price { text-align: right !important; font-size: 13px; font-weight: 700; }
.c-price.unpaid { color: #ef5350; }
.c-clinic { font-variant-numeric: tabular-nums; color: #5a6478; }
.op-in { display: flex; gap: 6px; justify-content: flex-end; }
.btn.sm { height: 24px; padding: 0 9px; border-radius: 7px; font-size: 11.5px; border-color: #e4e9f2; color: #46505f; background: #fff; }
.btn.sm:hover { border-color: #cbd4e6; background: #f8fafd; color: var(--txt); }
.btn.sm.soft { color: var(--pri); border-color: #dfe3ff; background: #f5f6ff; }
.btn.sm.soft:hover { background: #eceeff; }
.btn.sm.danger { color: #ef5350; border-color: #ffe0df; background: #fff7f7; }
.btn.sm.danger:hover { background: #ffeded; }

/* ---- 展开区 ---- */
.exp-row > td { background: #f8faff; padding: 0 !important; border-bottom: 1px solid #e9edf7; }
.exp-inner { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 12px; padding: 12px 14px 14px 40px; }
.ins-page.v2 .mini-scroll { overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; }
.mini { border: 1px solid #e9edf7; border-radius: 12px; background: #fff; box-shadow: 0 6px 18px -16px rgba(23, 32, 51, .5); }
.mini-h { height: 34px; padding: 0 12px; background: #fff; border-bottom: 1px solid #f1f4fa; border-radius: 12px 12px 0 0; }
.mini-h b { font-size: 12px; }
.mini-h em.hot { color: #ef5350; }
.mbtn { height: 22px; padding: 0 8px; border-radius: 6px; font-size: 11px; }
.mbtn.solid { background: var(--pri); border-color: var(--pri); }
.mini th, .mini td { height: 29px; font-size: 11.5px; }
.mini thead th { background: #fbfcfe; font-size: 10.5px; letter-spacing: .2px; }
.pay-state { border-radius: 6px; }

/* ---- 统计栏 ---- */
.ins-page.v2 .count-bar { height: 50px; padding: 0 14px; background: #fff; border-top: 1px solid #f0f3f9; gap: 12px; }
.ins-page.v2 .stat { font-size: 11.5px; color: var(--txt3); }
.ins-page.v2 .stat b { font-size: 13px; }
.ins-page.v2 .pg-sel, .ins-page.v2 .pg-jump, .ins-page.v2 .pg { border-radius: 8px; border-color: #e4e9f2; }
.ins-page.v2 .pg.on { background: var(--pri); border-color: var(--pri); box-shadow: 0 4px 10px -6px rgba(79, 91, 213, .8); }

/* ---- 快捷操作坞 ---- */
.ins-page.v2 .rail {
  width: 92px; padding: 10px 8px; gap: 8px; border: 1px solid #eaeef6; border-radius: 16px;
  box-shadow: 0 10px 30px -26px rgba(23, 32, 51, .5); background: #fff;
  scrollbar-width: thin;
}
.ins-page.v2 .rail::-webkit-scrollbar { width: 4px; }
.ins-page.v2 .rail::-webkit-scrollbar-thumb { background: #e2e7f1; border-radius: 4px; }
.ins-page.v2 .rail-t { font-size: 10.5px; letter-spacing: .5px; color: #a3abbb; white-space: nowrap; }
.ins-page.v2 .rb {
  height: 62px; flex: none; gap: 5px; border-radius: 12px; border-color: #edf1f8; font-size: 10.5px; color: #55607a;
  box-shadow: none; white-space: nowrap; padding: 0 2px;
}
.ins-page.v2 .rb svg { width: 19px; height: 19px; stroke-width: 1.7; }
.ins-page.v2 .rb:hover { background: #f6f8ff; border-color: #d9e0f5; color: var(--pri); }
.ins-page.v2 .rb.primary {
  background: linear-gradient(160deg, #4f5bd5, #3f4ac0); border-color: transparent; color: #fff;
  box-shadow: 0 10px 20px -12px rgba(79, 91, 213, .9); font-size: 10.5px; height: 66px; letter-spacing: 0;
}
.ins-page.v2 .rb.primary:hover { filter: brightness(1.05); }
.ins-page.v2 .print-split { position: relative; display: block; }
.ins-page.v2 .print-split > .rb:first-child { width: 100%; }
.ins-page.v2 .pw-arrow {
  position: absolute; right: 5px; bottom: 6px; width: 17px; height: 17px; min-width: 0; flex: none;
  border: 1px solid #edf1f8; border-radius: 6px; background: #fff; padding: 0;
}
.ins-page.v2 .pw-arrow.has-sel { background: #eef0ff; border-color: #d9ddff; color: var(--pri); }
.ins-page.v2 .rail-sep { margin: 3px 0; }

/* ---- 抽屉通用：白卡 + 圆角 ---- */
.ins-page.v2 :deep(.el-drawer) { background: #f2f4f9; }
.dr-head { padding: 0 16px; height: 58px; background: #fff; border-bottom: 1px solid #eef1f7; }
.dr-head .dr-t { font-size: 14.5px; font-weight: 700; }
.dr-head .dr-ico { width: 26px; height: 26px; border-radius: 8px; background: var(--pri-soft); color: var(--pri); font-size: 12px; }
.dr-head .dr-kv { font-size: 11.5px; color: var(--txt3); }
.dr-x { width: 28px; height: 28px; border-radius: 8px; }
.dr-foot { height: 58px; background: #fff; border-top: 1px solid #eef1f7; padding: 0 16px; }
.btn { border-radius: 8px; height: 30px; font-size: 12px; border-color: #e4e9f2; }
.btn.primary { background: var(--pri); border-color: var(--pri); box-shadow: 0 8px 18px -12px rgba(79, 91, 213, .9); }

/* 结算 */
.pay-mid { gap: 12px; padding: 12px; }
.pay-panel, .pay-side .pay-card { border: 0; border-radius: 14px; background: #fff; box-shadow: 0 8px 24px -22px rgba(23, 32, 51, .6); }
.pay-ph { height: 44px; border-bottom: 1px solid #f1f4fa; padding: 0 14px; }
.pay-ph b { font-size: 12.5px; }
.ins-page.v2 .pay-tbl table.grid thead th { height: 36px; }
.ins-page.v2 .pay-tbl table.grid tbody td { height: 42px; }
.pay-side { gap: 12px; }
.pay-print { background: #fff; border-top: 1px solid #eef1f7; }
.pchip { border-radius: 8px; height: 26px; font-size: 11.5px; }
.pchip.on { background: var(--pri-soft); border-color: #d9ddff; color: var(--pri); }
.pay-due b { color: #ef5350; font-size: 20px; }

/* 项目修改 */
.pj-work { gap: 12px; padding: 12px; }
.pj-col { border: 0; border-radius: 14px; background: #fff; box-shadow: 0 8px 24px -22px rgba(23, 32, 51, .6); }
.pj-col.soft { background: #fbfcff; box-shadow: none; border: 1px dashed #dfe4f2; }
.pj-ch { height: 40px; border-bottom: 1px solid #f1f4fa; }
.pj-ch b { font-size: 12.5px; }
.pj-it { border-radius: 8px; }
.pj-foot .f-item b { font-size: 13px; }

/* 个人信息修改 */
.sec { border-radius: 14px; border: 0; box-shadow: 0 8px 24px -24px rgba(23, 32, 51, .6); }
.sec-t { height: 38px; }
.sec-t b { font-size: 12.5px; }

/* ---- 档案详情弹窗 V2：横向页签 + 堆叠字段 ---- */
.amask { background: rgba(20, 26, 45, .45); backdrop-filter: blur(2px); }
.adlg { width: min(1280px, 100%); height: min(820px, 100%); border-radius: 18px; box-shadow: 0 40px 100px -50px rgba(10, 16, 34, .8); }
.adlg-h { padding: 16px 18px; background: #fff; border-bottom: 1px solid #eef1f7; gap: 16px; }
.adlg-ph { width: 64px; height: 80px; border-radius: 12px; background: #f6f8fd; }
.adlg-nm { font-size: 18px; }
.adlg-nm .sex { background: var(--pri-soft); color: var(--pri); border-radius: 6px; }
.adlg-chips .chip { height: 21px; border-radius: 7px; font-size: 10.5px; }
.adlg-b { flex-direction: column; }
.adlg-tabs {
  flex: none; display: flex; align-items: center; gap: 6px; padding: 9px 16px; overflow-x: auto;
  background: #fff; border-bottom: 1px solid #eef1f7;
  scrollbar-width: none;
}
.adlg-tabs::-webkit-scrollbar { height: 0; }
.adlg-tabs a {
  flex: none; padding: 5px 11px; border-radius: 8px; font-size: 12px; color: var(--txt2);
  background: #f5f7fb; cursor: pointer; text-decoration: none; white-space: nowrap;
}
.adlg-tabs a:hover { background: #eef1f9; color: var(--txt); }
.adlg-tabs a.on { background: var(--pri); color: #fff; box-shadow: 0 6px 14px -8px rgba(79, 91, 213, .9); }
.adlg-c { padding: 14px 16px 24px; background: #f4f6fb; }
.adlg-c .sec { border-radius: 14px; border: 0; box-shadow: 0 10px 26px -26px rgba(23, 32, 51, .7); }
.sec-h { height: 38px; background: #fff; }
.sec-h b { font-size: 12.5px; }
.kv { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.kv-i { flex-direction: column; align-items: flex-start; gap: 1px; padding: 8px 12px; border-right: 1px solid #f4f6fb; }
.kv-i i { width: auto; font-size: 10.5px; color: #98a1b3; line-height: 16px; }
.kv-i b { font-size: 12.5px; line-height: 19px; }
.adlg-f { height: 54px; background: #fff; }

</style>





