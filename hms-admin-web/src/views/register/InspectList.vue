<!--
  在检管理1：由原型「现场登记列表」移植而来
  - 主表：列头筛选 + 行展开「组合项目 / HIS 结算」双子表
  - 右侧：快捷操作竖栏（大圆角图标按钮 + 打印内容下拉复选）
  - 抽屉：人员档案详情 / 人员信息修改 / 个人结算 / 项目修改
 * 说明：在检人员行数据来自后端 /admin/v2/inspect/page 真实接口。
-->
<template>
  <div class="ins-page" :style="[railPadStyle, pageH ? { height: pageH + 'px' } : {}]">
    <!-- ===== 左侧：列表 ===== -->
    <div class="list-panel">
      <div class="fbar">
        <span v-if="activeFilters.length" class="chips">
          <span v-for="f in activeFilters" :key="f.key" class="chip-on">
            <b>{{ f.title }}</b>：{{ f.text }}<i title="移除该筛选" @click="removeFilter(f.key)">×</i>
          </span>
          <button class="chip" @click="clearAll">全部清除</button>
        </span>
        <span class="f-right">
          <span>结果 <b>{{ filteredRows.length }}</b> 人</span>
        </span>
      </div>

      <div class="tbl-wrap">
        <table class="grid">
          <colgroup>
            <col class="c-idx">
            <col v-for="c in cols" :key="'col-' + c.k" :class="c.cls">
            <col class="c-op">
          </colgroup>
          <thead>
            <tr>
              <th class="c-idx">
                <div class="th-in">
                  <el-popover placement="bottom-start" :width="272" trigger="click" popper-class="ins-colset-pop">
                    <template #reference>
                      <button class="idx-gear" title="列设置"><el-icon><Setting /></el-icon></button>
                    </template>
                    <div class="colset">
                      <div class="colset-head">
                        <span class="colset-tip">勾选显示 · 按住 ⋮⋮ 拖动调顺序</span>
                        <button class="colset-reset" @click="resetCols">恢复默认</button>
                      </div>
                      <!-- 列设置按当前操作人员存库：换人登录各看各的，换机器也照样带回来 -->
                      <div class="colset-owner" v-if="operatorName" title="列设置按当前登录的操作人员保存，换人登录互不影响">
                        <span class="colset-owner-dot" />
                        <span class="colset-owner-name">操作人员：<b>{{ operatorName }}</b></span>
                        <span class="colset-owner-state">{{ colPrefSaving ? '保存中…' : (colPrefSaved ? '已保存' : '本表按本人保存') }}</span>
                      </div>
                      <div class="colset-list">
                        <div v-for="(c, i) in allCols" :key="c.k" class="colset-row"
                          :class="{ 'colset-dragging': dragColIndex === i }"
                          draggable="true"
                          @dragstart="onColDragStart(i, $event)"
                          @dragover.prevent
                          @drop.prevent="onColDrop(i)"
                          @dragend="onColDragEnd">
                          <span class="colset-grip" title="拖动排序">⋮⋮</span>
                          <el-checkbox v-model="colVisible[c.k]" @change="persistCols">{{ c.t }}</el-checkbox>
                        </div>
                      </div>
                    </div>
                  </el-popover>
                  <input type="checkbox" :checked="allChecked" :indeterminate.prop="someChecked" @change="toggleAll" />
                  <span style="margin-left:2px">序号</span>
                </div>
              </th>
              <th v-for="c in cols" :key="c.k" :class="[c.cls, { on: hasFilter(c.k) }]">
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
                <td v-for="c in cols" :key="'d-' + c.k" :class="[c.cls, { unpaid: c.k === 'total' && r.total === 0 }]">
                  <template v-if="c.k === 'name'">
                    <span class="name-cell">{{ r.name }}
                      <span v-if="r.vip" class="tag vip">VIP</span>
                      <span v-if="r.contract" class="tag ent">单位</span>
                    </span>
                  </template>
                  <template v-else-if="c.k === 'age'">{{ r.age === '—' ? '—' : r.age + '岁' }}</template>
                  <template v-else-if="c.k === 'total'">{{ money(r.total) }}</template>
                  <template v-else-if="c.k === 'originalPrice'">{{ money(r.originalPrice) }}</template>
                  <template v-else-if="c.k === 'pkgName'"><span :title="r.pkgName">{{ r.pkgName }}</span></template>
                  <template v-else-if="c.k === 'contract'">
                    <span v-if="r.contract" :title="r.contract">{{ r.contract }}</span><span v-else class="muted">—</span>
                  </template>
                  <template v-else-if="isDateCol(c.k)">
                    <span v-if="r[c.k]">{{ r[c.k] }}</span><span v-else class="muted">—</span>
                  </template>
                  <template v-else>
                    <span v-if="r[c.k] !== undefined && r[c.k] !== null && r[c.k] !== ''" :title="String(r[c.k])">{{ r[c.k] }}</span>
                    <span v-else class="muted">—</span>
                  </template>
                </td>
                <td class="c-op">
                  <div class="op-in" @click.stop>
                    <button class="btn sm danger" @click="onDel(r)">删除</button>
                    <button class="btn sm soft" @click="openDetail(r)">档案</button>
                    <button class="btn sm" @click="openInfo(r)">修改</button>
                  </div>
                </td>
              </tr>

              <tr v-if="open[r.id]" class="exp-row">
                <td :colspan="cols.length + 2">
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
                            <tr v-if="!r.items.length">
                              <td colspan="9" class="empty">{{ r.loaded ? (r.noOrder ? '该体检号没有登记单（建档未生成订单，暂无组合项目）' : '暂无组合项目') : '加载中…' }}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <!-- HIS 结算 -->
                    <div class="mini">
                      <div class="mini-h">
                        <b>HIS 结算</b>
                        <span class="r">
                          结算编号 <em v-if="r.his && r.his.length">{{ r.his[0].settleNo }}</em>
                          <span v-else class="muted">未产生结算</span>
                          <button class="mbtn gray" @click="printOne(r, ['导检单', '条码单', '检查单', '缴费单'])">单据打印</button>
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
                            <tr v-for="h in (r.his || [])" :key="h.id">
                              <td><input type="checkbox" :checked="!!hisChecked[r.id]" @change="toggleHis(r)" /></td>
                              <td>{{ h.payNo || r.no }}</td>
                              <td>{{ h.personName || r.name }}</td>
                              <td><span class="pay-state" :class="h.payStatus === '已支付' ? 'ok' : 'no'">{{ h.payStatus || '已支付' }}</span></td>
                              <td>{{ h.payWay || 'HIS' }}</td>
                              <td>{{ h.settleNo }}</td>
                              <td><span class="pay-state" :class="h.settleStatus === '已结算' ? 'ok' : 'no'">{{ h.settleStatus }}</span></td>
                              <td>{{ h.settleWay || 'HIS' }}</td>
                              <td class="ta-r">
                                <span class="linkbtns">
                                  <a @click="hisOperate(r, 'reverse')">反结算</a>
                                  <a @click="hisOperate(r, 'charge')">收费</a>
                                  <a class="red" @click="hisOperate(r, 'refund')">退费</a>
                                </span>
                              </td>
                            </tr>
                            <tr v-if="!(r.his || []).length">
                              <td colspan="8" class="empty">暂无数据</td>
                              <td class="ta-r"><span class="linkbtns"><a @click="hisSettle(r)">HIS 结算</a></span></td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </template>
            <tr v-if="!pageRows.length"><td :colspan="cols.length + 2" class="empty" style="padding:36px">没有符合条件的登记记录</td></tr>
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

    <!-- ===== 右侧：快捷操作（左右拖=挪位置；上下拖=变成贴顶/贴底的横排长条；双击标题复位） ===== -->
    <aside ref="railEl" class="rail" :class="{ 'is-dragging': rail.dragging, 'is-h': rail.mode === 'h' }" :style="railStyle"
      @pointerdown="railDragStart">
      <div class="rail-t" title="左右拖挪位置 · 上下拖变横排长条 · 双击复位" @dblclick.stop="railReset">快捷操作</div>
      <button class="rb primary" title="从右侧滑出抽屉，三步完成现场登记" @click="regOpen = true">
        <svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M12 11v5M9.5 13.5h5" /></svg>
        现场登记
      </button>

      <div class="print-wrap">
        <div class="print-split">
        <button class="rb" :disabled="printing" :title="'按已勾选单据真实出纸（打印机见参数 print.printer.name）'" @click="startPrint">
          <svg viewBox="0 0 24 24"><path d="M7 8V3h10v5M7 17H4v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7h-3M7 14h10v7H7z" /></svg>
          {{ printing ? '打印中…' : '打印' }}
        </button>
        <button class="rb pw-arrow" :class="{ 'has-sel': printCount > 0 }" :title="'选择打印内容（已选 ' + printCount + ' 项）'">
          <el-popover
            v-model:visible="printOpen" placement="left-start" :width="262" :offset="10" trigger="click"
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
            <div class="pp-mode">预览通道：<b>{{ engineLabel }}</b><span class="pp-mode-tip">print.guide.engine</span></div>
            <div class="pp-dest" :class="{ real: dest.mode === 'PRINTER' }">
              <span class="pp-dest-k">出纸</span>
              <b v-if="dest.mode === 'PRINTER'" class="pp-dest-v">{{ dest.printer || '默认打印机' }}</b>
              <b v-else class="pp-dest-v">虚拟打印机</b>
              <span class="pp-dest-path" :title="dest.pdfDir">{{ dest.mode === 'PRINTER' ? '真实送纸' : dest.pdfDir }}</span>
            </div>
            <div class="pp-body">
              <label v-for="n in PRINT_ITEMS" :key="n" class="pp-item" :class="{ on: printSel[n] }">
                <input type="checkbox" :checked="!!printSel[n]" @change="printSel[n] = !printSel[n]" />
                <span>{{ n }}</span>
              </label>
            </div>
            <div class="pp-f">
              <span>已选 <b>{{ printCount }}</b> 项</span>
              <button class="btn sm" @click="previewPrint">预览</button>
              <button class="btn sm primary" :disabled="printing" @click="startPrint">{{ printing ? '打印中…' : '开始打印' }}</button>
            </div>
          </el-popover>
        </button>
        </div>
      </div>

      <button class="rb" title="检前问诊：先勾选一位受检人，或点开他所在的行" @click="openInquiry">
        <svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 3z" /><path d="M9 10h6M9 13h4" /></svg>检前问诊</button>
      <button class="rb" @click="toast('入队：接口待接入', 'err')">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1.2-3 3.8-4.5 7-4.5s5.8 1.5 7 4.5" /></svg>入队</button>
      <button class="rb" @click="toast('人证核验：请将证件放置读卡区', 'ok')">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 15.5c.7-1.5 1.8-2.2 3-2.2s2.3.7 3 2.2M14 9h4M14 12.5h4" /></svg>人证核验</button>
      <button class="rb" @click="exportRows">
        <svg viewBox="0 0 24 24"><path d="M12 3v11M7 10l5 5 5-5M4 21h16" /></svg>导出列表</button>
      <button class="rb" @click="toast(`同步体检：已同步 ${rows.length} 条体检数据到 LIS/PACS`, 'ok')">
        <svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" /></svg>同步体检</button>
      <button class="rb" @click="toast('360视图：打开受检人 360 视图', 'ok')">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.5 2.2 2.5 13.8 0 16M12 4c-2.5 2.2-2.5 13.8 0 16" /></svg>360视图</button>

      <div class="rail-sep"></div>
      <button class="rb" title="共识问卷：先勾选一位受检人，或点开他所在的行" @click="openConsensus">
        <svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>共识问卷</button>
      <button class="rb" @click="toast('诊间预约：打开诊间预约面板', 'ok')">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><circle cx="12" cy="15" r="1.6" /></svg>诊间预约</button>
    </aside>

    <!-- ===== 弹窗：单据预览（按系统参数 print.guide.engine 出单） ===== -->
    <div v-if="pv.open" class="amask" @click.self="closePreview">
      <div class="pvd">
        <div class="pvd-h">
          <b>单据预览</b>
          <span class="pvd-engine">打印方式：{{ pv.engineLabel }}</span>
          <span class="pvd-engine-tip">参数 print.guide.engine</span>
          <button class="pvd-x" title="关闭" @click="closePreview">×</button>
        </div>
        <div class="pvd-meta">
          <span>{{ pv.person }}</span><span class="dot">·</span><span>{{ pv.visitNo }}</span>
          <span class="dot">·</span><span>共 {{ pv.docs.length }} 种单据</span>
          <span v-if="pv.note" class="pvd-note">{{ pv.note }}</span>
        </div>
        <div class="pvd-tabs">
          <button v-for="(d, i) in pv.docs" :key="d.key" class="pvd-tab" :class="{ on: pv.active === i }"
            @click="pv.active = i">{{ d.label }}</button>
        </div>
        <div class="pvd-body">
          <div v-if="pv.loading" class="pvd-loading">正在渲染单据…</div>
          <iframe v-else-if="currentPvDoc" :key="currentPvDoc.key" class="pvd-frame" :src="currentPvDoc.url || null"
            :srcdoc="currentPvDoc.kind === 'html' ? currentPvDoc.html : null" frameborder="0"
            @load="onPvFrameLoad"></iframe>
          <div v-else class="pvd-loading">暂无可预览的单据模板</div>
        </div>
        <div class="pvd-f">
          <span class="pvd-f-tip">出纸：{{ dest.mode === 'PRINTER' ? '打印机「' + (dest.printer || '默认') + '」' : '虚拟打印机 → ' + dest.pdfDir }}</span>
          <button class="btn sm" @click="closePreview">关闭</button>
          <button class="btn sm primary" :disabled="!currentPvDoc" @click="printPvDoc">打印当前单据</button>
          <button class="btn sm primary" :disabled="printing" @click="startPrint">全部开始打印</button>
        </div>
      </div>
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
          <nav class="adlg-nav">
            <div class="adlg-ng">基础档案</div>
            <a :class="{ on: arcNav === 's-base' }" @click="scrollArc('s-base')">基本信息</a>
            <a :class="{ on: arcNav === 's-vital' }" @click="scrollArc('s-vital')">体征数据</a>
            <div class="adlg-ng">体检档案</div>
            <a :class="{ on: arcNav === 's-exam' }" @click="scrollArc('s-exam')">体检信息</a>
            <a :class="{ on: arcNav === 's-photo' }" @click="scrollArc('s-photo')">照片材料</a>
            <a :class="{ on: arcNav === 's-status' }" @click="scrollArc('s-status')">体检状态</a>
            <div class="adlg-ng">扩展信息</div>
            <a :class="{ on: arcNav === 's-unit' }" @click="scrollArc('s-unit')">单位信息</a>
            <a :class="{ on: arcNav === 's-occ' }" @click="scrollArc('s-occ')">职业病信息</a>
            <a :class="{ on: arcNav === 's-stu' }" @click="scrollArc('s-stu')">学生信息</a>
            <a :class="{ on: arcNav === 's-abroad' }" @click="scrollArc('s-abroad')">出入境信息</a>
            <div class="adlg-ng">操作信息</div>
            <a :class="{ on: arcNav === 's-ops' }" @click="scrollArc('s-ops')">操作信息</a>
            <div class="adlg-ng">健康档案</div>
            <a :class="{ on: arcNav === 's-disease' }" @click="scrollArc('s-disease')">疾病史</a>
            <a :class="{ on: arcNav === 's-surgery' }" @click="scrollArc('s-surgery')">手术史</a>
            <a :class="{ on: arcNav === 's-family' }" @click="scrollArc('s-family')">家族史</a>
            <a :class="{ on: arcNav === 's-relation' }" @click="scrollArc('s-relation')">家属关系</a>
            <a :class="{ on: arcNav === 's-history' }" @click="scrollArc('s-history')">历次体检记录</a>
            <a :class="{ on: arcNav === 's-follow' }" @click="scrollArc('s-follow')">随访记录</a>
          </nav>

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
            <button class="btn sm" @click="toast('档案打印任务：接口待接入', 'ok')">打印档案</button>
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
                    <button class="add" @click="toast(`${f.btn}：${f.label}（接口待接入）`, 'ok')">{{ f.btn }}</button>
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
          <button class="btn warn" @click="toast('修改人员单位：接口待接入', 'ok')">修改人员单位</button>
          <span class="r">
            <label class="chk"><input v-model="updArchive" type="checkbox" />更新档案</label>
            <button class="btn warn" @click="toast('HIS 人员档案信息修改：接口待接入', 'ok')">HIS人员档案信息修改</button>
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
          <button class="btn" @click="toast('折扣申请：接口待接入', 'ok')">折扣申请</button>
          <button class="btn" @click="toast('免单申请：接口待接入', 'ok')">免单申请</button>
          <button class="btn warn" @click="toast('挂账：接口待接入', 'ok')">挂账</button>
          <span class="r">
            <button class="btn" @click="printPayItems">打印所选</button>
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
          <span v-if="itemRow.noOrder" class="pj-warn" title="该人员只有建档记录、未生成登记单，项目修改将在保存时补建订单">该体检号没有登记单</span>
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
              <span class="hint">库内 {{ optTotal || optList.length }} 项<template v-if="optLoading"> · 读取中</template> · 勾选后加入</span>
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

    <!-- ===== 左侧抽屉：现场登记（三步：人员 → 套餐 → 收费） ===== -->
    <OnsiteRegDrawer v-model="regOpen" @saved="onRegSaved" />

    <!-- ===== 检前问诊（方案三：卡片病历 + 购物车） ===== -->
    <InquiryDialog v-model="inqOpen" :row="curRow" @saved="onInquirySaved" />

    <!-- ===== 共识问卷（检前问诊问卷合并版原型，iframe 承载，带受检人） ===== -->
    <div v-if="consOpen" class="amask" @click.self="closeConsensus">
      <div class="csdlg">
        <div class="csdlg-h">
          <b>共识问卷</b>
          <span class="csdlg-meta">{{ consRow?.name || '—' }}<i>·</i>{{ consRow?.no || '—' }}<i>·</i>{{ consRow?.sex || '' }} {{ consRow?.age || '' }}</span>
          <button class="csdlg-x" title="关闭" @click="closeConsensus">✕</button>
        </div>
        <iframe :src="consSrc" ref="consFrame" class="csdlg-frame" title="共识问卷" @load="onConsFrameLoad" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Setting } from '@element-plus/icons-vue'
import { inspectApi, tryApi } from '@/utils/page1'
import { v2Api, v2Try, currentUser } from '@/utils/v2'
import { resolveGuideEngine, guideEngineMeta, buildGuidePreview, hideJimuToolbar, dispatchPrint, loadPrintSettings } from '@/utils/printEngine'
import { buildPreviewHtml, buildPreviewPdfBlob } from '@/utils/slipPreview'
import { pdfUrl } from '@/utils/pdfTemplate'
import { sortCombos, sortTexts, deptOptions } from '@/utils/sortText'
import OnsiteRegDrawer from '@/components/reg/OnsiteRegDrawer.vue'
import InquiryDialog from '@/components/reg/InquiryDialog.vue'
const router = useRouter()

/* ===== 快捷操作面板：竖排可左右拖；往上下拖就变成贴顶/贴底的横排长条；位置按浏览器记忆 ===== */
const RAIL_POS_KEY = 'hms.inspect.rail.pos'
const railEl = ref(null)
const rail = reactive({
  x: 0, y: 0, dragging: false,
  mode: 'v',        // v=竖排（列表右侧那条），h=横排长条（贴内容区顶或底）
  dock: 'top',      // h 模式贴哪条边
  dy: 0,            // h 模式拖动中的纵向偏移，松手吸附
  hh: 0,            // 横条高度（用来给内容区让出位置，别压住表格）
  hl: 0, ht: 0, hb: 0, hw: 0
})
/** 横条贴底/贴顶时在内容区给出一条等高的空位，表格让出来，不再被盖住 */
const railPadStyle = computed(() => {
  if (rail.mode !== 'h' || !rail.hh) return {}
  const pad = rail.hh + 8 // 横条高 + 8px 与表格的间隔
  return rail.dock === 'bottom' ? { paddingBottom: pad + 'px' } : { paddingTop: pad + 'px' }
})
const railStyle = computed(() => {
  if (rail.mode === 'h') {
    return {
      position: 'fixed',
      left: rail.hl + 'px',
      width: rail.hw ? rail.hw + 'px' : 'auto',
      // 贴底时用 bottom 定，不依赖高度（高度要等渲染后才准）
      top: rail.dock === 'top' ? rail.ht + 'px' : 'auto',
      bottom: rail.dock === 'bottom' ? rail.hb + 'px' : 'auto',
      transform: rail.dy ? `translateY(${rail.dy}px)` : 'none',
      zIndex: rail.dragging ? 60 : 6
    }
  }
  return {
    transform: rail.x || rail.y ? `translate(${rail.x}px, ${rail.y}px)` : 'none',
    zIndex: rail.dragging ? 60 : 6
  }
})
/** 拖动时不当作拖动起点的手势区（按钮、下拉、输入等一律不拦截） */
const RAIL_NOHANDLE = 'button,input,textarea,select,a,label,.pp-item,.mini-btn,.el-popper,.el-popover'
let railS = null

function railHostRect() {
  const host = railEl.value && railEl.value.closest('.ins-page')
  if (host) return host.getBoundingClientRect()
  return { left: 8, top: 56, right: window.innerWidth - 8, bottom: window.innerHeight - 8, width: window.innerWidth - 16 }
}
/** 左侧「用户卡」（左下角 admin 账号卡）的底边：内容区与横条都以它为基准，任何窗口尺寸都齐平 */
function railEdgeBottom() {
  const card = document.querySelector('.foot .el-dropdown') || document.querySelector('.foot')
  if (card) {
    const b = card.getBoundingClientRect().bottom
    if (b > 0) return b
  }
  return window.innerHeight - 11
}
/** 内容区高度按「卡片底边 - 内容区顶边」算（不再写死 100vh-76px，缩放/换屏都齐平） */
const pageH = ref(0)
function railMeasurePage() {
  const host = railEl.value && railEl.value.closest('.ins-page')
  if (!host) return
  const top = host.getBoundingClientRect().top
  const h = Math.round(railEdgeBottom() - top)
  if (h > 240 && Math.abs(h - pageH.value) > 0) pageH.value = h
}
function railSave() {
  try {
    localStorage.setItem(RAIL_POS_KEY, JSON.stringify({
      mode: rail.mode, dock: rail.dock, x: rail.x, y: rail.y
    }))
  } catch (_) { /* 隐私模式下忽略 */ }
}
/** 横排时按内容区宽度铺开，并贴到顶/底边（用 top / bottom 定位，不依赖自身高度） */
function railMeasure() {
  const el = railEl.value
  const p = railHostRect()
  // 左右与表格卡片同宽（页面 12px 内边距），底/顶与内容区边缘齐平
  rail.hw = Math.max(220, Math.round(p.width - 24))
  rail.hl = Math.round(p.left + 12)
  rail.ht = Math.round(p.top)
  rail.hb = Math.round(window.innerHeight - railEdgeBottom())
  rail.hh = el ? el.offsetHeight || 0 : 0
  railMeasurePage()
  window.dispatchEvent(new CustomEvent('hms-rail-state', {
    detail: { mode: rail.mode, dock: rail.dock, hh: rail.hh, hb: rail.hb }
  }))
}
function railToHorizontal(dock) {
  rail.mode = 'h'
  rail.dock = dock === 'bottom' ? 'bottom' : 'top'
  rail.dy = 0
  rail.x = 0
  rail.y = 0
  nextTick(() => {
    railMeasure() // 先把宽度落进 DOM
    nextTick(() => {
      railMeasure() // 宽度定了再量高度（高度决定表格要让出多少空位）
      nextTick(() => { railMeasure(); railSave() }) // 让位后高度可能再变一点，收一次
    })
  })
}
function railToVertical() {
  rail.mode = 'v'
  rail.dy = 0
  railSave()
  railKeepInView()
}
function railDragStart(e) {
  if (e.button !== undefined && e.button !== 0) return
  const el = railEl.value
  if (!el) return
  const tgt = e.target
  if (tgt && tgt.closest && tgt.closest(RAIL_NOHANDLE)) return
  const r = el.getBoundingClientRect()
  const baseTop = r.top - (rail.mode === 'h' ? (rail.dy || 0) : rail.y)
  railS = {
    px: e.clientX, py: e.clientY,
    mode: rail.mode,
    x: rail.x, y: rail.y,
    left: r.left - rail.x, top: r.top - rail.y, w: r.width, h: r.height,
    baseTop, tdx: 0, tdy: 0, moved: false
  }
  rail.dragging = true
  document.body.style.userSelect = 'none'
  try { el.setPointerCapture(e.pointerId) } catch (_) {}
  window.addEventListener('pointermove', railDragMove)
  window.addEventListener('pointerup', railDragEnd)
  window.addEventListener('pointercancel', railDragEnd)
}
function railDragMove(e) {
  const s = railS
  if (!s) return
  const dx = e.clientX - s.px
  const dy = e.clientY - s.py
  if (!s.moved && Math.abs(dx) + Math.abs(dy) > 3) s.moved = true
  if (!s.moved) return
  s.tdx = dx
  s.tdy = dy
  const p = railHostRect()
  if (s.mode === 'h') {
    // 横条只允许上下挪，松手会吸附到最近的边上
    const lo = p.top + 8 - s.baseTop
    const hi = p.bottom - 8 - s.h - s.baseTop
    rail.dy = Math.round(Math.min(Math.max(dy, Math.min(lo, hi)), Math.max(lo, hi)))
    return
  }
  const M = 8, TOP = 56 // 8px 边距；顶部留出系统工具条
  const loX = M, hiX = Math.max(M, window.innerWidth - s.w - M)
  const loY = TOP, hiY = Math.max(TOP, window.innerHeight - s.h - M)
  const nextLeft = Math.min(Math.max(s.left + dx, loX), hiX)
  const nextTop = Math.min(Math.max(s.top + dy, loY), hiY)
  rail.x = Math.round(nextLeft - s.left)
  rail.y = Math.round(nextTop - s.top)
}
function railDragEnd() {
  window.removeEventListener('pointermove', railDragMove)
  window.removeEventListener('pointerup', railDragEnd)
  window.removeEventListener('pointercancel', railDragEnd)
  document.body.style.userSelect = ''
  const s = railS
  railS = null
  rail.dragging = false
  if (!s || !s.moved) return
  if (s.mode === 'h') {
    // 用起始位置 + 位移算当前中心，别读 rect（拖动末帧可能还没渲染到 DOM）
    const p = railHostRect()
    const curTop = s.baseTop + rail.dy
    rail.dock = curTop + s.h / 2 < (p.top + p.bottom) / 2 ? 'top' : 'bottom'
    rail.dy = 0
    railMeasure()
    railSave()
    return
  }
  // 竖排时：上下拖动为主 → 变横排长条（往上拖贴顶、往下拖贴底）；左右拖为主 → 就位
  if (Math.abs(s.tdy) > Math.abs(s.tdx) + 6 && Math.abs(s.tdy) > 36) {
    railToHorizontal(s.tdy < 0 ? 'top' : 'bottom')
  } else {
    railSave()
  }
}
function railReset() {
  rail.mode = 'v'
  rail.dy = 0
  rail.x = 0
  rail.y = 0
  railSave()
}
/** 进页面时恢复上次形态与位置，并保证面板落在可视区内（窗口变小/换分辨率也不会飘出去） */
function railRestore() {
  let saved = null
  try { saved = JSON.parse(localStorage.getItem(RAIL_POS_KEY) || 'null') } catch (_) { /* 忽略坏数据 */ }
  if (saved && saved.mode === 'h') { railToHorizontal(saved.dock); return }
  if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') { rail.x = saved.x; rail.y = saved.y }
  railKeepInView()
}
function railKeepInView() {
  if (rail.mode === 'h') { railMeasure(); return }
  nextTick(() => {
    const el = railEl.value
    if (!el) return
    const r = el.getBoundingClientRect()
    const M = 8, TOP = 56
    let dx = 0, dy = 0
    if (r.left < M) dx = M - r.left
    if (r.right > window.innerWidth - M) dx = window.innerWidth - M - r.right
    if (r.top < TOP) dy = TOP - r.top
    if (r.bottom > window.innerHeight - M) dy = window.innerHeight - M - r.bottom
    if (dx || dy) { rail.x += Math.round(dx); rail.y += Math.round(dy); railSave() }
  })
}
function railOnResize() { railMeasurePage(); railKeepInView() }
let railRO = null
onMounted(() => {
  railRestore()
  railMeasurePage()
  window.addEventListener('resize', railOnResize)
  // 横条高度随内容/滚动条变化，实时跟住，表格让出的空位才不会多也不会少
  if (window.ResizeObserver && railEl.value) {
    railRO = new ResizeObserver(() => {
      const el = railEl.value
      if (!el || rail.mode !== 'h') return
      const h = el.offsetHeight || 0
      if (Math.abs(h - rail.hh) > 1) rail.hh = h
    })
    railRO.observe(railEl.value)
  }
})
onBeforeUnmount(() => {
  if (railRO) { railRO.disconnect(); railRO = null }
  window.removeEventListener('resize', railOnResize)
  window.removeEventListener('pointermove', railDragMove)
  window.removeEventListener('pointerup', railDragEnd)
  window.removeEventListener('pointercancel', railDragEnd)
  document.body.style.userSelect = ''
})

const rows = reactive([])

/* ===== 检前问诊（方案三：卡片病历 + 购物车） ===== */
const inqOpen = ref(false)
const curRow = ref(null)
/** 问诊对象：优先取「只勾选了一行」的那一行，其次取最近点开的那一行。 */
function inquiryTarget() {
  const ids = Object.keys(checked).filter((id) => checked[id])
  if (ids.length > 1) return { err: '检前问诊一次只针对一人，请只勾选一位受检人' }
  if (ids.length === 1) return { row: rows.find((r) => r.id === ids[0]) || null }
  return { row: curRow.value }
}
function openInquiry() {
  const { row, err } = inquiryTarget()
  if (err) { ElMessage.warning(err); return }
  if (!row) { ElMessage.warning('请先在左侧勾选一位受检人，或点一下他所在的行'); return }
  curRow.value = row
  inqOpen.value = true
}
function onInquirySaved() { loadRows() }

/* ===== 共识问卷（iform 承载 public/prototypes/consensus-questionnaire.html） ===== */
const consOpen = ref(false)
const consRow = ref(null)
const consSrc = ref('')
const consFrame = ref(null)
const consSaved = ref('')
/** 共识问卷对象：与检前问诊同规则，一次只针对一位受检人 */
function consensusTarget() {
  const ids = Object.keys(checked).filter((id) => checked[id])
  if (ids.length > 1) return { err: '共识问卷一次只针对一位受检人，请只勾选一位' }
  if (ids.length === 1) return { row: rows.find((r) => r.id === ids[0]) || null }
  return { row: curRow.value }
}
/** 身份证取出生日期 yyyy-MM-dd（原型里回填出生年月） */
function birthFromIdCard(idCard) {
  const s = String(idCard || '').trim()
  if (s.length < 14) return ''
  const y = s.slice(6, 10), m = s.slice(10, 12), d = s.slice(12, 14)
  return /^\d{4}$/.test(y) ? `${y}-${m}-${d}` : ''
}
function openConsensus() {
  const { row, err } = consensusTarget()
  if (err) { ElMessage.warning(err); return }
  if (!row) { ElMessage.warning('请先勾选一位受检人，或点一下他所在的行'); return }
  consRow.value = row
  const q = new URLSearchParams({
    peNo: row.no === '—' ? '' : row.no,
    name: row.name === '—' ? '' : row.name,
    sex: row.sex || '',
    age: row.age === '—' ? '' : String(row.age || ''),
    birth: birthFromIdCard(row.idCard)
  })
  consSrc.value = `${import.meta.env.BASE_URL}prototypes/consensus-questionnaire.html?${q.toString()}`
  consSaved.value = ''
  consOpen.value = true
  // 带出该体检号上次填写的答案（无记录则为空）
  if (row.no && row.no !== '—') {
    inspectApi.consensus(row.no).then((r) => {
      const a = r?.data?.answers
      if (a && consRow.value && consRow.value.no === row.no) consSaved.value = a
    }).catch(() => {})
  }
}
function closeConsensus() {
  consOpen.value = false
  consSrc.value = ''
  consSaved.value = ''
}
/** iframe 加载完把历史答案推给问卷 */
function onConsFrameLoad() {
  if (!consSaved.value || !consFrame.value?.contentWindow) return
  consFrame.value.contentWindow.postMessage({ type: 'hms-consensus-load', answers: consSaved.value }, '*')
}
/** 问卷内提交后回传：落库 + 提示 + 关闭弹窗 */
async function onWindowMessage(e) {
  const d = e.data
  if (!d || d.type !== 'hms-consensus-submitted') return
  const who = d.name ? `${d.name}（${d.peNo || '—'}）` : '该受检人'
  const answers = typeof d.answers === 'string' ? d.answers : JSON.stringify(d.answers || d.state || {})
  try {
    await inspectApi.consensusSave({ no: d.peNo, name: d.name, answers })
    ElMessage.success(`共识问卷已提交并归档：${who}`)
    closeConsensus()
  } catch (err) {
    ElMessage.error('问卷保存失败：' + (err?.message || '接口异常'))
  }
}
onMounted(() => window.addEventListener('message', onWindowMessage))
onBeforeUnmount(() => window.removeEventListener('message', onWindowMessage))

/* ===== 现场登记抽屉（右侧滑出） ===== */
const regOpen = ref(false)
function onRegSaved(info) {
  // 抽屉内已提示保存结果，这里只刷新列表，避免重复弹两条
  void info
  loadRows()
}

/** 真实接口：按页取全（后端单页上限 200 行）。本页的列头筛选、分页、男女/总价统计都是前端基于全量算的，
 *  只取首页会漏掉较早的登记（例：12-13 登记的叶霞在 200 行之外，按姓名筛永远筛不到）。 */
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
    if (!records.length) throw new Error('empty')
    rows.splice(0, rows.length)
    records.forEach((r) => {
      rows.push({
        // 19 位雪花号必须用字符串，Number() 会因精度丢失使多行拿到相同 key（表现为点一行全展开）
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
        // 五个日期列 + 人员信息补充字段（后端 /admin/v2/inspect/page 已返回）
        regDate: r.regDate || '',
        examDate: r.examDate || '',
        chiefDate: r.chiefDate || '',
        auditDate: r.auditDate || '',
        reportPrintDate: r.reportPrintDate || '',
        statusText: r.statusText || '',
        archiveNo: r.archiveNo || '',
        idCard: r.idCard || '',
        phone: r.phone || '',
        originalPrice: Number(r.originalPrice || 0),
        operator: r.operator || '',
        vip: !!r.vip,
        settled: r.settled || '未结算',
        paid: r.paidState || '未付费',
        paidNum: Number(r.paid || 0),
        items: [],
        loaded: false,
        noOrder: false
      })
    })
  } catch (e) {
    rows.splice(0, rows.length)
    ElMessage.warning(e?.message && e.message !== 'empty' ? e.message : '暂无在检人员')
  }
}
onMounted(loadRows)
onMounted(() => { loadEngine().catch(() => {}); refreshDest() })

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
  { k: 'clinicNo', t: '门诊号', cls: 'c-clinic', type: 'text' },
  // 五个日期列：登记 / 体检 / 总检 / 审核 / 报告打印
  { k: 'regDate', t: '登记日期', cls: 'c-date', type: 'text' },
  { k: 'examDate', t: '体检日期', cls: 'c-date', type: 'text' },
  { k: 'chiefDate', t: '总检日期', cls: 'c-date', type: 'text' },
  { k: 'auditDate', t: '审核日期', cls: 'c-date', type: 'text' },
  { k: 'reportPrintDate', t: '报告打印日期', cls: 'c-date', type: 'text' },
  // 人员信息表其余字段：默认隐藏，可在「列设置」里勾出来
  { k: 'statusText', t: '人员状态', cls: '', type: 'auto', hidden: true },
  { k: 'archiveNo', t: '档案号', cls: '', type: 'auto', hidden: true },
  { k: 'idCard', t: '身份证号', cls: '', type: 'text', hidden: true },
  { k: 'phone', t: '手机号', cls: '', type: 'auto', hidden: true },
  { k: 'originalPrice', t: '原价', cls: 'c-price', type: 'auto', hidden: true },
  { k: 'operator', t: '登记人', cls: '', type: 'auto', hidden: true }
]
const DATE_KEYS = ['regDate', 'examDate', 'chiefDate', 'auditDate', 'reportPrintDate']
const isDateCol = (k) => DATE_KEYS.includes(k)

/* ---------- 列设置：勾选显示 + 拖动排序，按当前操作人员存库（后端 sys_table_column_pref） ---------- */
const COLS_STORE = 'hms-cols-inspect-1'
const colOrder = ref(COLS.map((c) => c.k))
const colVisible = reactive({})
COLS.forEach((c) => { colVisible[c.k] = !c.hidden })
const dragColIndex = ref(-1)
const operatorName = ref('')
const colPrefSaving = ref(false)
const colPrefSaved = ref(false)
const ownerName = computed(() => currentUser().username || 'anonymous')
const lsKey = computed(() => `${COLS_STORE}::${ownerName.value}`)
/** 列设置面板里展示的全部列（按保存的顺序，含已隐藏的） */
const allCols = computed(() => {
  const map = new Map(COLS.map((c) => [c.k, c]))
  const out = []
  colOrder.value.forEach((k) => { const c = map.get(k); if (c) { out.push(c); map.delete(k) } })
  map.forEach((c) => out.push(c))
  return out
})
/** 表格实际渲染的列（可见 + 已排序） */
const cols = computed(() => allCols.value.filter((c) => colVisible[c.k]))
function persistCols() {
  const visible = {}
  COLS.forEach((c) => { visible[c.k] = !!colVisible[c.k] })
  const payload = { visible, order: colOrder.value.slice() }
  try { localStorage.setItem(lsKey.value, JSON.stringify(payload)) } catch (e) { /* 忽略 */ }
  saveColPref(payload)
}
/** 落到后端（防抖保存），失败静默留给本机缓存兜底 */
let colSaveTimer = null
function saveColPref(payload) {
  clearTimeout(colSaveTimer)
  colPrefSaving.value = true
  colSaveTimer = setTimeout(async () => {
    const ok = await v2Try(v2Api.columnPrefSave({ pageCode: COLS_STORE, visible: payload.visible, order: payload.order }), false)
    colPrefSaving.value = false
    colPrefSaved.value = ok !== false
  }, 400)
}
function applyColPref(cfg) {
  if (!cfg || typeof cfg !== 'object') return false
  let hit = false
  if (cfg.visible && typeof cfg.visible === 'object') {
    Object.keys(cfg.visible).forEach((k) => { if (k in colVisible) { colVisible[k] = !!cfg.visible[k]; hit = true } })
  }
  if (Array.isArray(cfg.order)) {
    const known = new Set(COLS.map((c) => c.k))
    const list = cfg.order.filter((k) => known.has(k))
    if (list.length) { colOrder.value = list; hit = true }
  }
  return hit
}
function onColDragStart(i, e) {
  dragColIndex.value = i
  if (e?.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    try { e.dataTransfer.setData('text/plain', String(i)) } catch (err) { /* 忽略 */ }
  }
}
function onColDrop(i) {
  const from = dragColIndex.value
  dragColIndex.value = -1
  if (from < 0 || from === i) return
  const list = allCols.value.map((c) => c.k)
  const [moved] = list.splice(from, 1)
  list.splice(i, 0, moved)
  colOrder.value = list
  persistCols()
}
function onColDragEnd() { dragColIndex.value = -1 }
async function resetCols() {
  clearTimeout(colSaveTimer)
  colOrder.value = COLS.map((c) => c.k)
  COLS.forEach((c) => { colVisible[c.k] = !c.hidden })
  try { localStorage.removeItem(lsKey.value) } catch (e) { /* 忽略 */ }
  colPrefSaved.value = false
  await v2Try(v2Api.columnPrefReset({ pageCode: COLS_STORE }), false)
}
onMounted(async () => {
  // 先用本机缓存上屏，再以服务端该操作人员的设置为准
  try {
    const saved = JSON.parse(localStorage.getItem(lsKey.value) || localStorage.getItem(COLS_STORE) || '{}')
    applyColPref(saved)
  } catch (e) { /* 忽略损坏的本地配置 */ }
  const cp = await v2Try(v2Api.columnPrefGet(COLS_STORE), null)
  if (cp) {
    if (cp.realName || cp.userName) operatorName.value = cp.realName || cp.userName
    if (cp.saved && cp.columns) {
      applyColPref(cp.columns)
      try { localStorage.setItem(lsKey.value, JSON.stringify(cp.columns)) } catch (e) { /* 忽略 */ }
      colPrefSaved.value = true
    }
  }
})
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

// 每列唯一值一次性预计算并缓存（rows 变化才算一次）。避免在 filteredRows/模板里反复 O(n²) 去重，
// 否则按行 × 按列去重会退化成 O(n³)，回车应用筛选时主线程卡死。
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

const filteredRows = computed(() => rows.filter((r) => {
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
const statSum = computed(() => filteredRows.value.reduce((a, r) => a + r.total, 0))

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

function toggleOpen(r) {
  curRow.value = r
  open[r.id] = !open[r.id]
  if (open[r.id] && !r.loaded) loadDetail(r)
}
async function loadDetail(r) {
  const d = await tryApi(inspectApi.detail(r.no), null)
  if (!d) return
  r.loaded = true
  r.noOrder = !d.order || !d.order.orderId
  r.total = Number(d.order?.total_receivable || r.total)
  r.paidNum = Number(d.order?.total_paid || 0)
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
    pay: c.pay || '未付费',
    subs: c.subs || []
  }))
  r.his = d.his || []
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
function exportRows() {
  const list = pageRows.value
  if (!list.length) { toast('当前没有可导出的记录', 'err'); return }
  const head = ['体检号', '姓名', '性别', '年龄', '单位', '套餐', '总金额', '已收', '结算状态', 'HIS结算号']
  const lines = [head.join(',')]
  list.forEach((r) => {
    const cells = [r.no, r.name, r.sex, r.age, r.contract, r.pkgName, r.total, r.paid, r.settled ? '已结算' : '未结算', r.his || '']
    lines.push(cells.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(','))
  })
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `在检人员_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
  toast(`已导出 ${list.length} 条记录`, 'ok')
}
/* ================= 打印：按系统参数 print.guide.engine 出单 =================
   流程：下拉勾选单据类型 → 点「开始打印」/「预览」→ 先读参数判定通道 →
        导检单 JIMU / ITEXT / HTML，条码单、检查单、申请单按所选类型逐份出单。 */
const engineLabel = ref('积木报表')
const printing = ref(false)
const DOC_LABEL = { GUIDE: '导检单', BARCODE: '条码单', CHECK: '检查单', APPLY: '电子申请单' }
/** 前端单据键 → 后端 PDF 模板类型。 */
const DOC_TYPE = { GUIDE: 'GUIDE', BARCODE: 'BARCODE', CHECK: 'CHECK_SHEET', APPLY: 'ELECTRONIC_REQUEST' }
/** 出纸目的地：真实打印机 / 虚拟打印机（PDF 目录）。 */
const dest = reactive({ mode: 'PDF', modeLabel: '虚拟打印机（PDF 落地）', printer: '', printerParam: '', pdfDir: '' })
const pv = reactive({
  open: false, loading: false, engine: 'JIMU', engineLabel: '积木报表',
  person: '', visitNo: '', docs: [], active: 0, note: '', row: null
})
const currentPvDoc = computed(() => pv.docs[pv.active] || null)

/** 在检行 → 单据数据（visitNo 取体检号）。 */
function slipOf(r = {}) {
  return {
    visitNo: r.no || '',
    name: r.name || '',
    gender: r.sex || '',
    age: r.age || '',
    orgName: r.contract || '',
    companyName: r.contract || '',
    packageName: r.pkgName || '',
    phone: r.phone || '',
    examDate: ''
  }
}
/** 打印项名称 → 可出单的单据类型。 */
function docKeyOf(name) {
  if (name.indexOf('导检单') > -1) return 'GUIDE'
  if (name.indexOf('条码') > -1) return 'BARCODE'
  if (name.indexOf('检查单') > -1) return 'CHECK'
  if (name.indexOf('申请单') > -1) return 'APPLY'
  return ''
}
/** 当前下拉勾选内容 → { picked, keys }。 */
function pickedDocs() {
  const picked = PRINT_ITEMS.filter((n) => printSel[n])
  const keys = []
  picked.forEach((n) => {
    const k = docKeyOf(n)
    if (k && !keys.includes(k)) keys.push(k)
  })
  return { picked, keys }
}
function pickedTargets() {
  return pageRows.value.filter((r) => checked[r.id])
}
/** 读取系统参数并刷新方式标签。 */
async function loadEngine(force = false) {
  const engine = await resolveGuideEngine({ fresh: force })
  const meta = guideEngineMeta(engine)
  engineLabel.value = meta.label
  return { engine, meta }
}
/** 刷新出纸目的地（真实打印机 / 虚拟打印目录）。 */
async function refreshDest() {
  const s = await loadPrintSettings().catch(() => null)
  if (!s) return
  dest.mode = s.mode || 'PDF'
  dest.modeLabel = s.modeLabel || (s.mode === 'PRINTER' ? '真实打印机' : '虚拟打印机（PDF 落地）')
  dest.printer = s.printer || ''
  dest.printerParam = s.printerParam || ''
  dest.pdfDir = s.pdfDir || ''
}
/** 打开打印内容面板时刷新一次目的地，避免参数中心改完还显示旧值。 */
watch(printOpen, (v) => { if (v) refreshDest() })
/** 未勾选/未选人时的统一提示。 */
function guardPrint(picked, targets) {
  if (!picked.length) { toast('还没有勾选打印内容，请在右侧下拉里选择', 'err'); printOpen.value = true; return false }
  if (!targets.length) { toast('请先勾选要打印的人员', 'err'); return false }
  return true
}

/** 预览：先把下拉里选中的单据全部渲染出来（不占打印队列）。 */
async function previewPrint() {
  const { picked, keys } = pickedDocs()
  const targets = pickedTargets()
  if (!guardPrint(picked, targets)) return
  // 预览一次只渲染一个人的单据，多选时先提示清楚，避免两个人拼在同一份预览里
  if (targets.length > 1) {
    const first = targets[0]
    try {
      await ElMessageBox.alert(
        `已勾选 ${targets.length} 人，单据预览一次只显示一个人的单据。当前预览：${first.name}（${first.no}）；要看其他人的单据，请只勾选该人后再预览。`,
        '一次只能预览一人',
        { confirmButtonText: '知道了', distinguishCancelAndClose: true }
      )
    } catch (e) { /* 关闭弹窗也继续预览第一个 */ }
  }
  printOpen.value = false
  const r = targets[0]
  const { engine, meta } = await loadEngine(true)
  Object.assign(pv, {
    open: true, loading: true, engine, engineLabel: meta.label,
    person: r.name, visitNo: r.no, docs: [], active: 0, note: '', row: r
  })
  const list = []
  if (keys.includes('GUIDE')) {
    const g = await buildGuidePreview(slipOf(r), { engine })
    pv.engine = g.engine
    pv.engineLabel = g.engineLabel
    engineLabel.value = g.engineLabel
    list.push({ key: 'GUIDE', label: '导检单', kind: g.kind, url: g.url, html: g.html, blob: g.blob })
    if (g.note) pv.note = g.note
  }
  for (const key of keys.filter((k) => k !== 'GUIDE')) {
    const type = key === 'BARCODE' ? 2 : key === 'CHECK' ? 4 : 6
    let doc = null
    if (pv.engine === 'ITEXT') {
      try {
        const blob = await buildPreviewPdfBlob([slipOf(r)], [type])
        if (blob) doc = { key, label: DOC_LABEL[key], kind: 'url', url: pdfUrl(blob) + '#toolbar=0&navpanes=0', blob }
      } catch (e) { doc = null }
    }
    if (!doc) {
      const html = await buildPreviewHtml([slipOf(r)], [type])
      doc = { key, label: DOC_LABEL[key], kind: 'html', html }
    }
    list.push(doc)
  }
  if (!list.length) pv.note = '所选内容暂无单据模板，可预览导检单 / 条码单 / 检查单 / 申请单'
  pv.docs = list
  pv.loading = false
}
/** 统一开始打印：参数判模式 + 下拉多选单据 → 交后端打印服务真实出纸 / 落 PDF。 */
async function startPrint() {
  if (printing.value) return
  const { picked, keys } = pickedDocs()
  const targets = pickedTargets()
  if (!guardPrint(picked, targets)) return
  if (!keys.length) { toast('所选内容暂无可出单模板（支持导检单/条码单/检查单/申请单）', 'err'); return }
  const { meta } = await loadEngine(true)
  printOpen.value = false
  pv.open = false
  printing.value = true
  const results = []
  let lastErr = ''
  for (const r of targets) {
    for (const key of keys) {
      try {
        const res = await dispatchPrint(DOC_TYPE[key], slipOf(r), {
          pageCode: 'inspect-list', fileName: `${DOC_LABEL[key]}-${r.no}`
        })
        results.push({ person: r.name, key, ...res })
      } catch (e) { lastErr = e?.message || '出单失败' }
    }
  }
  printing.value = false
  await refreshDest()
  if (!results.length) {
    ElMessage.error(lastErr || '打印失败，请检查打印服务与模板')
    return
  }
  const docsLabel = [...new Set(results.map((x) => DOC_LABEL[x.key]))].join('、')
  const printerRes = results.filter((x) => x.mode === 'PRINTER')
  const pdfRes = results.filter((x) => x.mode !== 'PRINTER')
  if (printerRes.length) {
    const printer = printerRes[0].printer || '打印机'
    ElMessage({ type: 'success', showClose: true, duration: 6000,
      message: `已真实打印 ${new Set(printerRes.map((x) => x.person)).size} 人：${docsLabel} → 打印机「${printer}」` })
  }
  if (pdfRes.length) {
    const first = pdfRes[0]
    ElMessage({ type: 'success', showClose: true, duration: 9000,
      message: `已按虚拟打印机生成 ${pdfRes.length} 份 PDF：${first.filePath || first.pdfDir || ''}${pdfRes.length > 1 ? ' 等' : ''}（单据：${docsLabel}）` })
  }
}

/** 关闭预览并释放 PDF 临时链接。 */
function closePreview() {
  pv.docs.forEach((d) => { if (d.kind === 'url' && d.blob) { try { URL.revokeObjectURL(d.url) } catch (e) { /* ignore */ } } })
  pv.open = false
  pv.docs = []
}
function onPvFrameLoad(e) {
  const d = currentPvDoc.value
  if (d?.kind === 'url' && !d.blob) hideJimuToolbar(e?.target?.contentWindow)
}
/** 打印预览里当前这一份单据（同样交后端真实出纸 / 落 PDF）。 */
async function printPvDoc() {
  const d = currentPvDoc.value
  if (!d) return
  try {
    const res = await dispatchPrint(DOC_TYPE[d.key], slipOf(pv.row || { no: pv.visitNo, name: pv.person }), {
      pageCode: 'inspect-list', fileName: `${d.label}-${pv.visitNo}`
    })
    await refreshDest()
    ElMessage({ type: 'success', showClose: true, duration: res.mode === 'PRINTER' ? 5000 : 9000,
      message: `${d.label} ${pv.visitNo}：${res.message}` })
  } catch (e) {
    ElMessage.error(e?.message || '出单失败')
  }
}

/** HIS 结算：生成 / 更新结算单。 */
async function hisSettle(r) {
  try {
    const res = await inspectApi.hisSettle({ no: r.no, way: 'HIS' })
    await loadDetail(r)
    ElMessage.success(`HIS 结算完成：${res.settleNo} · ¥${Number(res.amount).toFixed(2)}`)
  } catch (e) {
    ElMessage.error(e.message || 'HIS 结算失败')
  }
}
/** HIS 收费 / 退费 / 反结算。 */
async function hisOperate(r, action) {
  const label = { charge: '收费', refund: '退费', reverse: '反结算' }[action] || action
  if (action !== 'charge') {
    const tip = action === 'reverse'
      ? `反结算会作废该结算单、回冲已收款项，组合项目恢复为「未付费」。确定对 ${r.name}（${r.no}）执行反结算？`
      : `退费会回冲该单已收款项并把组合项目恢复为「未付费」。确定对 ${r.name}（${r.no}）退费？`
    try {
      await ElMessageBox.confirm(tip, `确认${label}`, {
        type: 'warning', confirmButtonText: '确定' + label, cancelButtonText: '取消'
      })
    } catch { return }
  }
  try {
    const res = await inspectApi.hisOperate({ no: r.no, action })
    await loadDetail(r)
    const back = Number(res?.reversed || 0)
    ElMessage.success(`${label}完成：${r.name}${back > 0 ? ' · 回冲 ' + money(back) : ''}${res?.items ? ' · ' + res.items + ' 项恢复未付费' : ''}`)
  } catch (e) {
    ElMessage.error(e.message || 'HIS 操作失败')
  }
}
/** 单人按类型打印。 */
async function printOne(r, kinds) {
  try {
    await inspectApi.print({ no: r.no, kinds })
    ElMessage.success(`已提交打印：${r.name} · ${kinds.join('、')}`)
  } catch (e) {
    ElMessage.error(e.message || '打印失败')
  }
}

/* ================= 抽屉通用 ================= */
const drawer = reactive({ detail: false, info: false, pay: false, items: false })
const arcRow = ref({})
const infoRow = ref({})
const payRow = ref({})
const itemRow = ref({})
const arcBody = ref(null)
const arcNav = ref('s-base')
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
  ['学年', ''], ['学校名称', ''], ['年级', ''], ['班级', ''], ['生源', ''], ['学籍证号', ''], ['专业', ''], ['是否住校', '']
])
const arcAbroad = computed(() => [
  ['出入境类型', rv().abroadType || ''], ['起始国家', rv().abroadFrom || ''], ['前往国家', rv().abroadTo || ''], ['人员类别', rv().abroadCategory || '']
])
const arcOps = computed(() => [
  ['登记人员', rv().regBy || ''], ['登记日期', rv().regDate || ''], ['预检日期', rv().preDate || ''], ['体检日期', rv().examDate || ''],
  ['预备总检人员', rv().preChiefBy || ''], ['预备总检日期', rv().preChiefDate || ''], ['撤销预备总检人员', ''], ['撤销预备总检日期', ''],
  ['强制科室结束人员', ''], ['强制科室结束日期', '']
])

function openDetail(r) {
  arcRow.value = r
  drawer.detail = true
  arcNav.value = 's-base'
  if (!r.loaded) loadDetail(r)
  loadHealth(r)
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
  disease: { title: '疾病史', fields: ['疾病名称', '确诊日期', '当前状态', '备注'], rows: [], ids: [] },
  surgery: { title: '手术史', fields: ['手术名称', '手术日期', '医院', '备注'], rows: [], ids: [] },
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
  const no = arcRow.value.no
  if (no) {
    try {
      await inspectApi.healthSave({
        no, key: htEdit.key,
        id: htEdit.idx >= 0 ? (t.ids[htEdit.idx] || '') : '',
        vals
      })
      await loadHealth(arcRow.value)
      htEdit.open = false
      toast(htEdit.idx >= 0 ? '已保存修改' : '已新增 1 条' + t.title + '记录', 'ok')
      return
    } catch (e) {
      toast(e.message || '保存失败', 'err')
      return
    }
  }
  htEdit.open = false
  toast('缺少体检号，无法保存', 'err')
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

function openInfo(r) {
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
/** 个人结算页的打印项落 pe_print_task（只映射后端支持的 4 类）。 */
function printPayItems() {
  const names = PAY_PRINT.filter((n) => payPrint[n])
  const kinds = []
  names.forEach((n) => {
    if (n.indexOf('导检单') > -1) kinds.push('导检单')
    else if (n.indexOf('条码') > -1) kinds.push('条码单')
    else if (n.indexOf('检查单') > -1 || n.indexOf('病理单') > -1) kinds.push('检查单')
    else if (n.indexOf('缴费单') > -1 || n.indexOf('基本信息') > -1) kinds.push('缴费单')
  })
  const uniq = [...new Set(kinds)]
  if (!uniq.length) { toast('所选打印项暂不含可落库的单据（导检单/条码单/检查单/缴费单）', 'err'); return }
  printOne(payRow.value, uniq)
}
const invOpen = ref(true)

async function openPay(r) {
  payRow.value = r
  if (!r.loaded) await loadDetail(r)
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
async function confirmPay() {
  const r = payRow.value
  if (!r.items) { drawer.pay = false; return }
  if (!ckNum.value) { toast('请至少勾选 1 个结算项目', 'err'); return }
  const amount = Number(payDue.value)
  const cnt = ckNum.value
  const ids = payChecked.value.map((x) => x.itemId).filter(Boolean)
  try {
    await inspectApi.pay({ no: r.no, amount, payType: '1', itemIds: ids })
  } catch (e) {
    toast(e.message || '收款失败', 'err')
    return
  }
  const rest = r.items.map((x) => ({ ...x }))
  rest.forEach((x) => {
    x.final = discPrice(x)
    x.disc = Math.round((Number(x.discN) || 1) * 100)
    x.settle = x.on ? '已结算' : '未结算'
    x.pay = x.on ? '已付费' : '未付费'
  })
  r.items = rest
  r.total = amount
  r.paidNum = Number(r.paidNum || 0) + amount
  r.settled = '已结算'
  r.paid = '已付费'
  drawer.pay = false
  // 结算后回读详情：刷新组合项目付费状态 + HIS 结算子表（结算编号/方式/状态）
  await loadDetail(r)
  const hisNo = (r.his && r.his[0] && r.his[0].settleNo) || ''
  toast(`个人结算完成：${money(amount)}（${cnt} 项）${hisNo ? ' · HIS 结算编号 ' + hisNo : ''}`, 'ok')
}

/* 项目修改 / 项目调换 */
const itemMode = ref('edit')
const qCur = ref('')
const qOpt = ref('')
const qCat = ref('')
const editItems = ref([])
const addedList = ref([])
const optList = ref([])
const optTotal = ref(0)
const optLoading = ref(false)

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
  // 组合项目左栏必须来自库里明细：未加载过详情先拉一次，避免出现「组合项目 0」
  if (!r.loaded) await loadDetail(r)
  editItems.value = (r.items || []).map((x) => ({ ...x, marked: false }))
  const existsCode = (r.items || []).map((x) => x.code).filter(Boolean)
  const existsName = (r.items || []).map((x) => x.name).filter(Boolean)
  const isUsed = (x) => (x.code ? existsCode.includes(x.code) : existsName.includes(x.name))
  optList.value = []
  drawer.items = true
  optLoading.value = true
  inspectApi.itemLib({ size: 800 }).then((res) => {
  const lib = (res?.records || []).map((x) => ({
  code: x.code, name: x.name, dept: x.dept || '—', deptId: x.deptId || '',
  price: Number(x.price || 0), pinyin: x.pinyin || ''
  }))
  if (!lib.length) return
  optTotal.value = Number(res?.total || lib.length)
  optList.value = sortCombos(lib).map((x) => ({ ...x, pick: false, used: isUsed(x) }))
  }).catch(() => {}).finally(() => { optLoading.value = false })
  }
const curView = computed(() => {
  const k = qCur.value.trim().toLowerCase()
  if (!k) return sortCombos(editItems.value)
  return sortCombos(editItems.value.filter((x) => (x.name || '').toLowerCase().includes(k) || (x.dept || '').toLowerCase().includes(k)))
})
const deptOpts = computed(() => deptOptions(optList.value))
const optView = computed(() => {
  const k = qOpt.value.trim().toLowerCase()
  return sortCombos(optList.value.filter((x) => {
    if (qCat.value && x.dept !== qCat.value) return false
    if (!k) return true
    return (x.name || '').toLowerCase().includes(k) || (x.dept || '').toLowerCase().includes(k)
      || (x.code || '').toLowerCase().includes(k) || (x.pinyin || '').toLowerCase().includes(k)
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
    if (!addedList.value.some((a) => (x.code ? a.code === x.code : a.name === x.name))) {
      addedList.value.push({ code: x.code || '', name: x.name, dept: x.dept, deptId: x.deptId || '', price: x.price, disc: 1, sortNo: x.sortNo ?? 9999, deptSortNo: x.deptSortNo ?? 9999 })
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
/** 项目修改 / 调换保存：落 pe_order_item（缺订单时由后端补建）。 */
async function confirmItems() {
  const r = itemRow.value
  if (r.noOrder && !addedList.value.length && !editItems.value.length) {
    toast('该体检号没有登记单，先从右侧勾选要加入的项目', 'err')
    return
  }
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
    return
  } catch (e) {
    toast(e.message || '保存失败', 'err')
    return
  }
}
</script>

<style scoped>
.ins-page {
  display: flex; gap: 10px; padding: 12px;
  /* 底边与左侧「用户卡」底边齐平（原先 110px 会短一截，右下方空出一条） */
  height: calc(100vh - 76px); min-height: 560px;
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
.c-idx { width: 96px; color: var(--txt3); }
.idx-gear { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; padding: 0; border: 0; background: transparent; color: var(--txt3); cursor: pointer; border-radius: 4px; }
.idx-gear:hover { color: var(--pri); background: var(--pri-soft); }
.idx-gear .el-icon { font-size: 14px; }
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
  align-self: flex-start; max-height: calc(100% - 56px); overflow-y: auto;
  position: relative; z-index: 6; will-change: transform;
  background: #fff; border: 1px solid #eef1f5; border-radius: 16px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, .04), 0 12px 28px -22px rgba(16, 24, 40, .45);
  transition: box-shadow .14s, border-color .14s;
}
/* 拖动中：抬高层级 + 加重投影，明示「正在搬」 */
.rail.is-dragging {
  border-color: #c9d6e2;
  box-shadow: 0 18px 44px -16px rgba(16, 24, 40, .5);
}
.rail.is-dragging .rail-t { cursor: grabbing; }
.rail-t { cursor: move; }
.rail-t { font-size: 13px; color: #9aa3af; text-align: center; letter-spacing: 1px; padding: 0 0 2px; user-select: none; }
/* 悬停时标题前浮出拖动手柄，告诉用户「这块能抓」 */
.rail-t::before { content: '⋮⋮'; letter-spacing: -2px; margin-right: 3px; opacity: 0; transition: opacity .14s; }
.rail:hover .rail-t::before { opacity: .55; }

/* ===== 上下拖动后切换成「横排长条」：贴内容区顶部或底部 ===== */
/* 按钮按「底部操作条」样式：一条白色长条 + 单排文字按钮（圆角 8、浅灰描边），主按钮深色实底 */
.rail.is-h {
  flex-direction: row; align-items: center; gap: 8px;
  width: auto; padding: 8px 10px; border-radius: 14px;
  max-height: none; max-width: none;
  overflow-x: auto; overflow-y: hidden; scrollbar-width: thin;
  transition: box-shadow .14s, border-color .14s;
}
.rail.is-h::-webkit-scrollbar { height: 4px; }
.rail.is-h::-webkit-scrollbar-thumb { background: #e2e8ee; border-radius: 2px; }
.rail.is-h .rail-t { flex: none; align-self: center; padding: 0 8px 0 4px; font-size: 13px; color: #5a6472; letter-spacing: 0; white-space: nowrap; cursor: move; }
.rail.is-h .rail-t::before { display: none; }
.rail.is-h .rb {
  flex: 0 0 auto; width: auto; height: 34px; padding: 0 14px; flex-direction: row; gap: 6px;
  border-radius: 8px; border-color: #dfe4ea; box-shadow: none; font-size: 13.5px; color: #33404f; white-space: nowrap;
}
.rail.is-h .rb svg { display: none; }
.rail.is-h .rb:hover { background: #f6f8fa; border-color: #cbd5df; }
.rail.is-h .rb.primary { background: #22384a; border-color: #22384a; color: #fff; }
.rail.is-h .rb.primary:hover { background: #1b2e3d; border-color: #1b2e3d; }
.rail.is-h .print-wrap { flex: none; }
.rail.is-h .print-split { height: 34px; gap: 4px; }
.rail.is-h .pw-arrow { flex: 0 0 26px; width: 26px; height: 34px; border-radius: 8px; }
.rail.is-h .rail-sep { width: 1px; height: 20px; min-height: 20px; align-self: center; margin: 0 4px; }
.rail.is-h .rail-sub { flex: none; align-self: center; writing-mode: horizontal-tb; font-size: 12px; padding: 0 2px; white-space: nowrap; }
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
/* 箭头触发区铺满按钮：横排模式下按钮是 flex 行、span 的 width:100% 会塌成 0，点击不落到 trigger 上就弹不出下拉 */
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
/* 打印方式行 */
.pp-mode { display: flex; align-items: center; gap: 4px; padding: 5px 11px; font-size: 11.5px; color: var(--txt2); background: #f7faff; border-bottom: 1px solid var(--bd-light); white-space: nowrap; }
.pp-mode b { color: var(--pri); font-weight: 600; }
.pp-mode-tip { margin-left: auto; color: var(--txt3); font-size: 10px; font-family: ui-monospace, Consolas, monospace; }
.pp-dest { display: flex; align-items: center; gap: 5px; padding: 4px 11px 5px; font-size: 11px; color: var(--txt2); background: #f7faff; border-bottom: 1px solid var(--bd-light); }
.pp-dest-k { color: var(--txt3); }
.pp-dest-v { color: #c2721a; font-weight: 600; max-width: 96px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pp-dest.real .pp-dest-v { color: #1a9a5b; }
.pp-dest-path { margin-left: auto; color: var(--txt3); font-size: 10px; max-width: 118px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* 单据预览弹窗 */
.pvd { width: 940px; max-width: 94vw; height: 88vh; display: flex; flex-direction: column; background: #fff; border-radius: 10px; overflow: hidden; box-shadow: 0 18px 48px rgba(15, 34, 66, .22); }
.pvd-h { display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 12px 0 16px; border-bottom: 1px solid var(--bd-light); background: #fff; }
.pvd-h b { font-size: 14.5px; }
.pvd-engine { font-size: 12px; color: var(--pri); background: var(--pri-soft); border: 1px solid #c9dcfb; border-radius: 4px; padding: 2px 7px; }
.pvd-engine-tip { font-size: 11px; color: var(--txt3); }
.pvd-x { margin-left: auto; width: 26px; height: 26px; border: 0; background: none; font-size: 18px; line-height: 1; color: var(--txt3); cursor: pointer; border-radius: 6px; }
.pvd-x:hover { background: #f1f3f7; color: var(--txt); }
.pvd-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 6px 16px; font-size: 12px; color: var(--txt2); background: #fafbfd; border-bottom: 1px solid var(--bd-light); }
.pvd-meta .dot { color: var(--txt3); }
.pvd-note { color: #c2721a; }
.pvd-tabs { display: flex; align-items: center; gap: 6px; padding: 7px 14px; border-bottom: 1px solid var(--bd-light); }
.pvd-tab { height: 26px; padding: 0 12px; border: 1px solid var(--bd); border-radius: 13px; background: #fff; font-size: 12px; color: var(--txt2); cursor: pointer; font-family: inherit; }
.pvd-tab.on { border-color: var(--pri); color: var(--pri); background: var(--pri-soft); font-weight: 600; }
.pvd-body { flex: 1 1 auto; min-height: 0; background: #eef1f6; }
.pvd-frame { width: 100%; height: 100%; border: 0; display: block; background: #fff; }
.pvd-loading { height: 100%; display: flex; align-items: center; justify-content: center; color: var(--txt3); font-size: 13px; }
.pvd-f { display: flex; align-items: center; gap: 8px; height: 50px; padding: 0 14px; border-top: 1px solid var(--bd-light); background: #fbfcfe; }
.pvd-f-tip { margin-right: auto; font-size: 11.5px; color: var(--txt3); }
.pvd-f .btn[disabled] { opacity: .5; cursor: not-allowed; }

/* 共识问卷弹窗：整页承载原型，不留内部滚动 */
.csdlg { width: min(1180px, 96vw); height: min(92vh, 100%); background: #fff; border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 34px 90px -34px rgba(16, 24, 40, .55); }
.csdlg-h { flex: none; display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 8px 0 16px; border-bottom: 1px solid var(--bd-light); background: #fff; }
.csdlg-h b { font-size: 14.5px; }
.csdlg-meta { font-size: 12px; color: var(--txt2); display: inline-flex; align-items: center; gap: 6px; }
.csdlg-meta i { font-style: normal; color: var(--txt3); }
.csdlg-x { margin-left: auto; width: 28px; height: 28px; border: 0; background: none; color: var(--txt3); font-size: 15px; border-radius: 6px; cursor: pointer; }
.csdlg-x:hover { background: #f1f3f7; color: var(--txt); }
.csdlg-frame { flex: 1 1 auto; width: 100%; min-height: 0; border: 0; display: block; background: #f4f6f8; }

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

/* 日期列（登记/体检/总检/审核/报告打印） */
.c-date { width: 96px; color: var(--txt2); font-variant-numeric: tabular-nums; white-space: nowrap; }

/* 列设置面板：勾选显示 + 拖动排序 */
.colset { padding: 2px 2px 0; }
.colset-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 2px 8px;
  border-bottom: 1px solid #eef1f6; margin-bottom: 6px; }
.colset-tip { font-size: 11.5px; color: #8a93a0; }
.colset-reset { border: 0; background: none; padding: 0; font-size: 12px; color: var(--pri); cursor: pointer; }
.colset-reset:hover { text-decoration: underline; }
/* 列设置归属的操作人员条 */
.colset-owner { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: #5b6472;
  background: #f4f8ff; border: 1px solid #e2ebfb; border-radius: 6px; padding: 5px 8px; margin-bottom: 8px; }
.colset-owner b { color: var(--pri); font-weight: 600; }
.colset-owner-dot { width: 6px; height: 6px; border-radius: 50%; background: #16a34a; flex: none; }
.colset-owner-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.colset-owner-state { margin-left: auto; color: #8a93a0; white-space: nowrap; flex: none; }
.colset-list { max-height: 340px; overflow: auto; }
.colset-row { display: flex; align-items: center; gap: 8px; padding: 4px 6px; border-radius: 6px; background: #fff;
  border: 1px solid transparent; }
.colset-row:hover { background: #f5f8ff; }
.colset-row.colset-dragging { opacity: .5; border-color: var(--pri); background: #eef4ff; }
.colset-grip { flex: none; font-size: 12px; line-height: 1; color: #b6bdc8; cursor: grab; letter-spacing: -1px; user-select: none; }
.colset-grip:active { cursor: grabbing; }
.colset-row :deep(.el-checkbox) { flex: 1; min-width: 0; height: 24px; }
.colset-row :deep(.el-checkbox__label) { font-size: 12.5px; color: var(--txt); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>








