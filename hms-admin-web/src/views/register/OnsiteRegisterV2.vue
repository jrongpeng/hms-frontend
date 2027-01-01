<template>
  <div ref="rootEl" class="reg2" :class="{ embedded, 'voice-on': embedded && voiceOpen, 'picker-on': pickerVisible }" :data-step="step">
    <!-- ============ 浏览全部项目（视图替换）：整页切换，不弹窗 ============ -->
    <section v-if="pickerVisible" class="pkv" :style="{ height: pkvH ? pkvH + 'px' : '100%' }">
      <div class="pkv-hd">
        <button class="pkv-back" @click="pickerVisible = false">‹ 返回现场登记</button>
        <span class="pkv-title">选择套餐与项目</span>
        <span class="pkv-sum">已选 <b>{{ pickerPanel?.basket?.length || 0 }}</b> 项 · 合计 <b>{{ money(pickerPanel?.basketSum || 0) }}</b></span>
      </div>
      <div class="pkv-body">
        <ComboPickerPanel ref="pickerPanel" :visible="pickerVisible" :already-codes="addedCodes"
          :dup-check="true" :dup-extra="pickerDupExtra"
          :sex-flag="form.sexFlag" fill @confirm="onPickerConfirm" />
      </div>
      <div class="pkv-ft">
        <span class="pkv-sum">已选 <b>{{ pickerPanel?.basket?.length || 0 }}</b> 项 · 合计 <b>{{ money(pickerPanel?.basketSum || 0) }}</b></span>
        <div class="pkv-act">
          <button class="btn" @click="pickerPanel?.basket?.length && (pickerPanel.basket = [])" :disabled="!pickerPanel?.basket?.length">清空已选</button>
          <button class="btn" @click="pickerVisible = false">取消</button>
          <button class="btn primary" @click="confirmPicker">确定并带回{{ pickerPanel?.basket?.length ? `（${pickerPanel.basket.length}）` : '' }}</button>
        </div>
      </div>
    </section>
    <!-- ================= 顶部 ================= -->
    <header v-if="!pickerVisible" class="hd">
      <div class="brand">
        <span class="logo"><img src="/logo-mark.png" alt="智能体检" /></span>
        <div class="brand-txt">
          <h1>现场登记<i>（{{ headerUnitName }}）</i></h1>
          <div class="hd-meta">{{ headerMeta }}</div>
        </div>
      </div>
      <div class="hd-act">
        <button class="btn shot-btn" :class="{ on: !!form.sitePhoto }" :title="form.sitePhoto ? '已采集，点击重拍现场照（存到本受检人档案）' : '调用摄像头给受检人拍现场照（存到本受检人档案）'" @click="openCamera">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2l1.2-1.7h5.6L15 7h4a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" /><circle cx="12" cy="13" r="3.2" /></svg>
          {{ form.sitePhoto ? '重拍现场照' : '现场拍照' }}
          <i v-if="form.sitePhoto" class="shot-dot"></i>
        </button>
        <button v-if="embedded" class="btn" :class="{ on: voiceOpen }" title="在抽屉里收起/展开语音助手" @click="voiceOpen = !voiceOpen">
          语音助手
        </button>
        <button class="btn" title="复用上一次保存的人员与项目（本机缓存）" @click="reuseLast">复用上次</button>
        <button class="btn" @click="resetPage">清空</button>
        <button class="btn primary" :disabled="saving" @click="saveOnly">保存信息</button>
        <button v-if="embedded" class="btn" title="关闭抽屉" @click="emit('close')">关闭 ✕</button>
      </div>
    </header>

    <div v-if="!pickerVisible" class="shell">
      <!-- ================= 左：步骤 ================= -->
      <nav class="rail">
        <button class="rail-step" :class="{ on: step === 1, done: step > 1 }" @click="step = 1"><b>1</b>人员</button>
        <span class="rail-line"></span>
        <button class="rail-step" :class="{ on: step === 2, done: step > 2 }" @click="goStep(2)"><b>2</b>套餐</button>
        <span class="rail-line"></span>
        <button class="rail-step" :class="{ on: step === 3 }" @click="goStep(3)"><b>3</b>收费</button>
      </nav>

      <!-- ================= 中：主流程 ================= -->
      <main class="main">
        <!-- 受检人摘要 -->
        <section class="summary">
          <div class="sum-av">{{ avatarText }}</div>
          <div class="sum-id">
            <div class="sum-name">
              <span class="nm">{{ form.name || '未填写姓名' }}</span>
              <span v-if="form.sexFlag" class="tag" :class="form.sexFlag === '1' ? 'male' : 'female'">{{ sexText(form.sexFlag) }}</span>
              <span v-if="form.age" class="tag">{{ form.age }} 岁</span>
              <button class="tag clickable" :class="photoState.ok ? 'ok' : 'warn'" title="点击现场拍照 / 重拍"
                @click="openCamera">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2l1.2-1.7h5.6L15 7h4a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" /><circle cx="12" cy="13" r="3.2" /></svg>
                {{ photoState.text }}
              </button>
            </div>
            <div class="sum-meta">
              <span>{{ unitName || '个人登记' }}</span><i>·</i>
              <span>{{ deptText }}</span><i>·</i>
              <span>{{ selectedPkg ? selectedPkg.packageName : (items.length ? '自选项目' : '未选套餐') }}</span>
            </div>
          </div>
          <div class="sum-kv">
            <div class="kv">证件号码<b class="num" :title="form.idCardNo">{{ maskId }}</b></div>
            <div class="kv">手机号<b class="num">{{ maskPhone }}</b></div>
            <div class="kv">档案<b>{{ archText }}</b></div>
          </div>
          <div class="sum-prog">
            <div class="prog-top"><span>资料完成度</span><b>{{ progress.pct }}%</b></div>
            <div class="prog-bar"><i :style="{ width: progress.pct + '%' }"></i></div>
            <button class="prog-btn" @click="progOpen = !progOpen">
              {{ progress.missing.length ? '还差 ' + progress.missing.length + ' 项 · 查看清单' : '资料齐全' }}
            </button>
            <div v-if="progOpen" class="prog-pop">
              <ul>
                <li v-for="m in progress.missing" :key="m"><span>·</span>{{ m }}</li>
                <li v-if="!progress.missing.length" class="all">资料已齐全，可以直接保存</li>
              </ul>
            </div>
          </div>
        </section>

        <!-- ================= 步骤 1 ================= -->
        <section v-show="step === 1" class="panel">
          <section class="card">
            <div class="card-hd">
              <h2>人员信息</h2>
              <span class="hint">刷身份证自动带出，或手工填写；必填 4 项</span>
              <div class="right"><span class="tag" :class="cardConnected ? 'ok' : ''">{{ cardConnected ? '已读卡' : '未读卡' }}</span></div>
            </div>
            <div class="card-bd person-bd">
              <div class="ptop">
              <div class="frm-rows">
                <!-- ⓪ 体检类别 / 体检性质：放在证件行之上 -->
                <div class="rf-2">
                  <label class="rf">
                    <span class="rl">体检类别<i class="req">*</i></span>
                    <select v-model="form.physicalTypeFlag" class="inp" data-f="physicalTypeFlag">
                      <option v-for="o in opts('physicalTypeFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                    </select>
                  </label>
                  <label class="rf">
                    <span class="rl">体检性质</span>
                    <select v-model="form.examNatureFlag" class="inp" title="本次登记的性质：常规体检 / 结果异常复检 / 代他人检查">
                      <option v-for="o in examNatureOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                    </select>
                  </label>
                </div>

                <!-- ① 证件行：选类型 → 录号码 → 读卡，号码与读卡按钮连成一体 -->
                <div class="rf-line">
                  <span class="rl">证件类型</span>
                  <select v-model="form.idTypeFlag" class="inp">
                    <option v-for="o in opts('idType')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                  </select>
                  <span class="rl">证件号码<i class="req">*</i></span>
                  <div class="idgroup">
                    <input ref="idCardInput" v-model.trim="form.idCardNo" class="inp" data-f="idCardNo"
                      placeholder="读卡自动填入，或手工录入 18 位号码后按回车校验"
                      :class="{ bad: errors.idCardNo }" @blur="onIdCardBlur" @keyup.enter="onIdCardEnter" />
                    <button class="btn primary idbtn" :disabled="cardReading" title="读身份证，自动带出姓名、性别、出生日期与证件照" @click="readCard">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></svg>
                      {{ cardReading ? '读卡中…' : '读卡' }}
                    </button>
                  </div>
                </div>

                <!-- ② 基本信息：两列行式，标签与输入同一行 -->
                <div class="rf-2">
                  <label class="rf">
                    <span class="rl">姓名<i class="req">*</i></span>
                    <input v-model.trim="form.name" class="inp" data-f="name" placeholder="请输入姓名" :class="{ bad: errors.name }" />
                  </label>
                  <label class="rf">
                    <span class="rl">性别<i class="req">*</i></span>
                    <select v-model="form.sexFlag" class="inp" data-f="sexFlag" :class="{ bad: errors.sexFlag }">
                      <option value="">请选择</option>
                      <option v-for="o in opts('sexFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                    </select>
                  </label>
                  <label class="rf">
                    <span class="rl">出生日期</span>
                    <input v-model="form.birthday" type="date" class="inp" @change="syncAge" />
                  </label>
                  <label class="rf">
                    <span class="rl">手机号<i class="req">*</i><i v-if="archFilled.phone" class="arch-b">档案</i></span>
                    <input v-model.trim="form.phone" class="inp" data-f="phone" placeholder="11 位手机号" :class="{ bad: errors.phone }"
                      @input="archFilled.phone = false" />
                  </label>
                </div>
              </div>

                  <!-- 影像 -->
                  <div class="imgrow">
                    <div class="imgchip" :class="{ done: !!form.idcardPhoto }" @click="readCard">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 16c.8-1.6 1.9-2.3 3-2.3s2.2.7 3 2.3M14 9.5h4M14 13h3" /></svg>
                      <img v-if="form.idcardPhoto" :src="form.idcardPhoto" class="chip-thumb" alt="身份证读卡照" />
                      <div class="txt"><b>身份证读卡照</b><span>{{ form.idcardPhoto ? '已采集 ' + idcardPhotoTime : '未采集' }}</span></div>
                      <span class="mini-act">{{ form.idcardPhoto ? '重读' : '读卡获取' }}</span>
                    </div>
                    <div class="imgchip" :class="{ done: !!form.sitePhoto, shake: siteShake }" @click="openCamera">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="9" r="3.4" /><path d="M4.5 20c1.3-3.4 4.1-5 7.5-5s6.2 1.6 7.5 5" /></svg>
                      <img v-if="form.sitePhoto" :src="form.sitePhoto" class="chip-thumb" alt="现场摄像头照" />
                      <div class="txt"><b>现场摄像头照</b><span>{{ form.sitePhoto ? '已采集 ' + sitePhotoTime : '未采集' }}</span></div>
                      <span class="mini-act">{{ form.sitePhoto ? '重拍' : '打开摄像头' }}</span>
                    </div>
                  </div>
              </div>

                  <!-- 登记上下文：只读信息沉到一条，不占表单格 -->
                  <div class="reg-meta">
                    <span>体检号<b>{{ form.peNo || lastPeNo || '保存后生成' }}</b></span>
                    <i class="sep"></i>
                    <span>登记台<b>{{ deskText }}</b></span>
                    <i class="sep"></i>
                    <span>体检类别<b>{{ physicalTypeText || '健康体检' }}</b></span>
                  </div>

                  <!-- 补充信息 -->
                  <div class="fold" :class="{ open: foldMore }">
                    <div class="fold-hd" @click="foldMore = !foldMore">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#7b8c9d" stroke-width="1.8"><circle cx="12" cy="8" r="3.6" /><path d="M5 20c1.2-3.2 3.9-4.8 7-4.8s5.8 1.6 7 4.8" /></svg>
                      补充信息（单位、民族、住址、介绍人等）
                      <span class="cnt">已填 {{ extraFilled }} 项</span>
                      <span class="arw"></span>
                    </div>
                    <div class="fold-body">
                      <div class="inner grid g3">
                        <label class="field unit-field">
                          <span class="lb">工作单位</span>
                          <div class="with-btn">
                            <div class="uc-box" :class="{ open: unitOpen }">
                              <input v-model.trim="unitText" class="inp" :title="unitText"
                                :placeholder="form.contractId ? '' : '输入单位名称 / 合同编号搜索'"
                                @focus="openUnitPanel" @input="onUnitTextInput" @keyup.enter="pickFirstUnit"
                                @keyup.esc="unitOpen = false" @blur="closeUnitPanelSoon" />
                              <button v-if="form.contractId" class="uc-x" title="清除已选单位" @mousedown.prevent="clearUnitPick">✕</button>
                              <span class="uc-arrow">▾</span>
                              <div v-if="unitOpen" class="uc-panel">
                                <div class="uc-hd"><span>单位名称 / 合同名称</span><span>合同期限</span></div>
                                <div class="uc-list">
                                  <div v-for="row in unitFiltered" :key="row.contractId" class="uc-item"
                                    :class="{ on: String(row.contractId) === String(form.contractId) }"
                                    @mousedown.prevent="pickUnitRow(row)">
                                    <div class="uo-main">
                                      <b :class="{ 'unit-derived': unitDisplayName(row).derived }">{{ unitDisplayName(row).text }}</b>
                                      <i>{{ row.contractName || row.unitName }}</i>
                                    </div>
                                    <div class="uo-meta">
                                      <span class="uo-date">{{ row.startDate || '—' }} ~ {{ row.endDate || '—' }}</span>
                                      <span class="unit-state" :class="row.status === 1 ? 'on' : 'off'"><i></i>{{ row.status === 1 ? '进行中' : '已结束' }}</span>
                                    </div>
                                  </div>
                                  <div v-if="!unitFiltered.length" class="uc-empty">没有匹配的单位合同，换个关键词试试</div>
                                </div>
                              </div>
                            </div>
                            <button class="btn sm" title="打开合同列表（可看合同期限与状态、勾选已结束合同）" @click="openUnitPick">合同列表</button>
                          </div>
                        </label>
                        <label class="field"><span class="lb">部门 / 岗位</span><input v-model.trim="form.deptName" class="inp" /></label>
                        <label class="field">
                          <span class="lb">职业</span>
                          <select v-model="form.occupationFlag" class="inp" data-f="occupationFlag">
                            <option value="">选择</option>
                            <option v-for="o in opts('occupationFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                          </select>
                        </label>
                        <label class="field">
                          <span class="lb">民族</span>
                          <select v-model="form.nationFlag" class="inp">
                            <option value="">选择</option>
                            <option v-for="o in opts('nationFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                          </select>
                        </label>
                        <label class="field">
                          <span class="lb">国籍</span>
                          <select v-model="form.nationalityFlag" class="inp">
                            <option value="">选择</option>
                            <option v-for="o in opts('nationalityFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                          </select>
                        </label>
                        <label class="field">
                          <span class="lb">婚姻状况</span>
                          <select v-model="form.marriageFlag" class="inp">
                            <option value="">选择</option>
                            <option v-for="o in opts('marriageFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                          </select>
                        </label>
                        <label class="field">
                          <span class="lb">文化程度</span>
                          <select v-model="form.cultureFlag" class="inp">
                            <option value="">选择</option>
                            <option v-for="o in opts('cultureFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                          </select>
                        </label>
                        <label class="field">
                          <span class="lb">户口类型</span>
                          <select v-model="form.residenceTypeFlag" class="inp">
                            <option value="">选择</option>
                            <option v-for="o in opts('residenceTypeFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                          </select>
                        </label>
                        <label class="field"><span class="lb">户籍地址</span><input v-model.trim="form.residenceAddress" class="inp" /></label>
                        <label class="field span2">
                          <span class="lb">家庭地址</span>
                          <div class="with-btn">
                            <input v-model.trim="form.homeAddress" class="inp" />
                            <button class="btn sm" @click="sameAddress">同户籍</button>
                          </div>
                        </label>
                        <label class="field"><span class="lb">家庭联系方式</span><input v-model.trim="form.familyPhone" class="inp" placeholder="座机或家属手机" /></label>
                        <label class="field"><span class="lb">介绍人</span><input v-model.trim="form.introducerId" class="inp" placeholder="姓名 / 工号" /></label>
                        <label class="field">
                          <span class="lb">用户等级</span>
                          <select v-model="form.userLevelFlag" class="inp">
                            <option v-for="o in opts('userLevelFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                          </select>
                        </label>
                        <label class="field"><span class="lb">备注</span><input v-model.trim="form.remark" class="inp" placeholder="特殊情况说明，随登记单存档" /></label>
                      </div>
                    </div>
                  </div>
            </div>
          </section>

          <!-- 体检设置（可折叠） -->
          <section class="card acc" :class="{ open: accOpen }">
            <div class="acc-hd" @click="accOpen = !accOpen">
              <h2>体检设置</h2>
              <span class="sm">{{ settingSummary }}</span>
              <span class="arw"></span>
            </div>
            <div class="acc-body">
              <div class="inner grid g3">
                <label class="field">
                  <span class="lb">体检方式<i class="req">*</i></span>
                  <select v-model="form.examMethodFlag" class="inp">
                    <option value="01">到院体检</option>
                    <option value="02">外出体检</option>
                  </select>
                </label>
                <label class="field">
                  <span class="lb">数据来源</span>
                  <input :value="labelOf('dataSourceFlag', form.dataSourceFlag)" class="inp" readonly />
                </label>
                <label class="field">
                  <span class="lb">院区类型</span>
                  <select v-model="form.hospitalAreaFlag" class="inp" @change="onAreaChange">
                    <option v-for="o in areaOptions" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                  </select>
                </label>
                <label class="field">
                  <span class="lb">预检时段</span>
                  <select v-model="form.precheckPeriod" class="inp">
                    <option value="">选择时段</option>
                    <option v-for="o in periodOptions" :key="o.dictCode" :value="o.dictCode" :disabled="!o.available">
                      {{ o.dictName }}{{ o.available ? '' : '（已约满）' }}
                    </option>
                  </select>
                </label>
                <label class="field"><span class="lb">使用地点</span><input v-model.trim="form.usePlace" class="inp" placeholder="如：总院 3 楼体检中心" /></label>
                <label class="field">
                  <span class="lb">报告领取方式</span>
                  <select v-model="form.reportGetFlag" class="inp">
                    <option value="">选择</option>
                    <option v-for="o in opts('reportGetFlag')" :key="o.dictCode" :value="o.dictCode">{{ o.dictName }}</option>
                  </select>
                </label>
                <label class="field span2">
                  <span class="lb">套餐名称备注<span class="opt">（打印在导检单抬头）</span></span>
                  <input v-model.trim="form.packageNameRemark" class="inp" placeholder="如：2026 年度职业健康检查 · 装配车间" />
                </label>
                <div class="field">
                  <span class="lb">免费早餐</span>
                  <div class="switch" :class="{ on: form.breakfastFlag === '1' }" @click="form.breakfastFlag = form.breakfastFlag === '1' ? '0' : '1'">
                    <i></i><span>{{ form.breakfastFlag === '1' ? '已提供' : '不提供' }}</span>
                  </div>
                </div>
                <label class="field"><span class="lb">分组说明</span><input v-model.trim="form.groupDesc" class="inp" placeholder="如：噪声作业组" /></label>
                <label class="field"><span class="lb">登记日期</span><input v-model="form.registerDate" type="date" class="inp" @change="onDateChange" /></label>
                <label class="field"><span class="lb">体检年度</span><input v-model.trim="form.examYear" class="inp" placeholder="如 2026" /></label>
              </div>
            </div>
          </section>
        </section>

        <!-- ================= 步骤 2 ================= -->
        <section v-show="step === 2" class="panel">
          <section class="card">
            <div class="pkgband">
              <h2>选择套餐</h2>
              <span class="hint">套餐库共 {{ pkgTotal || '—' }} 个 · 检索或语音匹配后进候选表</span>
              <div class="right">
                <button class="btn sm" @click="discountAll">统一折扣</button>
                <button class="btn sm" @click="batchPrice">批量改价</button>
              </div>
            </div>

            <div class="pkgbar">
              <input v-model.trim="pkgKeyword" class="inp pkg-search" placeholder="搜套餐：名称 / 简码 / 岗位，如 入职、噪声、ZY"
                @input="pkgSearchDebounce" />
              <div class="chipfilter">
                <button :class="{ on: !pkgCat }" @click="setCat('')">全部</button>
                <button v-for="c in pkgCats" :key="c" :class="{ on: pkgCat === c }" @click="setCat(c)">{{ c }}</button>
              </div>
              <select v-model="pkgSort" class="inp pkg-sort">
                <option value="match">按匹配度</option>
                <option value="priceAsc">价格升序</option>
                <option value="priceDesc">价格降序</option>
              </select>
            </div>

            <div class="candwrap">
              <table class="candtable">
                <thead>
                  <tr>
                    <th>套餐候选</th>
                    <th style="width: 112px">适用岗位</th>
                    <th class="c" style="width: 52px">项目</th>
                    <th class="r" style="width: 80px">单价</th>
                    <th class="c" style="width: 68px">匹配度</th>
                    <th class="c" style="width: 54px">来源</th>
                    <th class="c" style="width: 54px">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in pkgCands" :key="p.packageId" :class="{ on: selectedPkg && selectedPkg.packageId === p.packageId, 'sex-block': pkgSexBad(p), 'unit-pkg-row': p.contractPkg }">
                    <td>
                      <div class="cnm">{{ p.packageName }}<span v-if="p.contractPkg" class="unit-pkg-tag" title="该套餐在本单位合同里授权，优先推荐">单位套餐</span></div>
                      <div class="csub">{{ [p.packageCode, p.sexLimit === '1' ? '男' : p.sexLimit === '2' ? '女' : '不限', p.category || '通用'].filter(Boolean).join(' · ') }}</div>
                    </td>
                    <td class="cf">{{ p.jobText }}</td>
                    <td class="c cf">{{ p.comboCount || 0 }}</td>
                    <td class="r cf">{{ money(p.price) }}</td>
                    <td class="c"><span class="sc" :class="p.confidence >= 80 ? 'hi' : (p.confidence ? '' : 'dash')">{{ p.confidence ? p.confidence : '—' }}</span></td>
                    <td class="c src">{{ p.sourceLabel }}</td>
                    <td class="c"><button class="link-pick" :class="{ 'pick-off': pkgSexBad(p) }"
                      :disabled="pkgLoadingId === p.packageId"
                      :title="pkgSexBad(p) ? '限' + sexLabel(p.sexLimit) + '，与受检人性别不符，不能带入' : ''"
                      @click="pickPackage(p)">带入</button></td>
                  </tr>
                </tbody>
              </table>
              <div v-if="!pkgCands.length" class="cand-empty">
                {{ pkgLoading ? '正在检索套餐…' : '没有匹配的套餐。换个关键词，或让客户再说一遍需求。' }}
              </div>
            </div>
            <div class="candfoot">
              <span>列出 {{ pkgCands.length }} 个候选{{ pkgTotal > pkgCands.length ? '（共 ' + pkgTotal + ' 个，已按匹配度截取前 ' + pkgCands.length + '）' : '' }}</span>
              <span class="tip">「带入」会把套餐项目写进下方项目表，可再增删</span>
            </div>

            <!-- 已带入套餐 -->
            <div class="selstrip" :class="{ empty: !selectedPkg }">
              <div class="ss-ico">套</div>
              <div class="ss-main">
                <div class="ss-name">{{ selectedPkg ? selectedPkg.packageName : '尚未带入套餐' }}</div>
                <div class="ss-meta">{{ selectedPkg ? (selectedPkg.packageCode + ' · 含 ' + pkgItemCount + ' 个组合项目') : '在上方候选表点「带入」，项目会自动进入下方明细' }}</div>
              </div>
              <div class="ss-right">
                <b>{{ money(selectedPkg ? selectedPkg.price : 0) }}</b>
                <button class="btn sm" :disabled="!selectedPkg" @click="clearPackage">清空</button>
              </div>
            </div>

            <div class="addbar">
              <input v-model.trim="itemKeyword" class="inp item-search" placeholder="快速添加：项目名称 / 简码 / 科室，回车连续添加"
                @keyup.enter="quickAdd" />
              <button class="btn" @click="pickerVisible = true">浏览全部 (F2)</button>
              <button class="btn" @click="queryPersonItems">查询人员项目</button>
              <span class="tip">已选 {{ itemCount }} 项 · 覆盖 {{ deptCover }} 个科室</span>
            </div>

            <div v-if="sexBadRows.length" class="sexwarn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></svg>
              <span>{{ sexBadTip }}</span>
              <button class="btn sm" @click="removeSexBadRows">一键删除不符项</button>
            </div>

            <div class="tblwrap">
              <table class="itemtable">
                <thead>
                  <tr>
                    <th class="c" style="width: 32px"><input type="checkbox" :checked="allChecked" @change="toggleAll($event)" /></th>
                    <th style="width: 40px">#</th>
                    <th>组合项目名称</th>
                    <th class="r" style="width: 76px">单价</th>
                    <th class="c" style="width: 82px">折扣</th>
                    <th class="r" style="width: 80px">折扣价</th>
                    <th style="width: 100px" :title="hasUnit ? '单位人员：套餐默认单位支付，单独加项时逐项确认' : '个人登记只能个人支付'">支付方</th>
                    <th class="c" style="width: 54px">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in items" :key="r.tempId" :class="{ 'pkg-row': r.itemType === '1', sub: r.billing === false, 'sex-bad': sexConflict(r.sexLimit) }">
                    <td class="c"><input type="checkbox" v-model="r.checked" /></td>
                    <td class="idx">{{ i + 1 }}</td>
                    <td>
                      <div class="item-name">{{ r.name }}<span v-if="sexConflict(r.sexLimit)" class="sexbad-tag">性别不符·限{{ sexLabel(r.sexLimit) }}</span></div>
                      <div class="item-sub">{{ r.deptName || '—' }}{{ r.billing === false ? ' · 套餐内项目' : '' }}</div>
                    </td>
                    <td class="r money">{{ money(r.unitPrice) }}</td>
                    <td class="c">
                      <input v-model.number="r.discount" type="number" min="0" max="1" step="0.05" class="mini-inp"
                        :disabled="r.billing === false" @change="normalizeDiscount(r)" />
                    </td>
                    <td class="r money b">{{ r.billing === false ? '含' : money(r.unitPrice * r.discount) }}</td>
                    <td>
                      <select v-model="r.payWay" class="mini-sel pay-sel" :class="{ unit: r.payWay === '1' }"
                        :disabled="r.billing === false || !hasUnit" @change="onPayerChange(r)">
                        <option value="1">单位支付</option>
                        <option value="2">个人支付</option>
                      </select>
                    </td>
                    <td class="c"><button class="link-del" @click="removeRow(r)">删除</button></td>
                  </tr>
                </tbody>
              </table>
              <div v-if="!items.length" class="emptybox">
                还没有检查项目。上方选择<b>套餐</b>一键带入，或用右侧语音推荐、快速添加框逐项添加。
              </div>
            </div>

            <!-- 合计与「下一步」统一放到底部固定栏，避免与底栏重复 -->
          </section>
        </section>

        <!-- ================= 步骤 3 ================= -->
        <section v-show="step === 3" class="panel">
          <section class="card">
            <div class="card-hd">
              <h2>{{ chargeTogether ? '收费与打印' : '结算与打印' }}</h2>
              <span class="hint">{{ chargeTogether ? '收款后打印导检单，受检人按单到各科室检查' : '本界面只做结算与开票，收款由收费台单独完成' }}</span>
              <div class="right">
                <button class="btn sm" :disabled="saving" @click="saveDraft">存草稿</button>
                <span class="tag" :class="{ warn: !chargeTogether }">{{ chargeTogether ? '结算+收费' : '结算收费分开' }}</span>
              </div>
            </div>
            <div class="card-bd">
              <div class="fee">
                <div>
                  <div class="feebox">
                    <h3>结算信息</h3>
                    <div class="frow"><span>项目合计（{{ itemCount }} 项原价）</span><b>{{ money(totals.origin) }}</b></div>
                    <div class="frow"><span>套餐 / 折扣优惠</span><b class="disc">-{{ money(totals.discount) }}</b></div>
                    <div class="frow"><span>减免</span>
                      <input v-model.number="feeReduce" type="number" min="0" step="1" class="mini-inp" />
                    </div>
                    <div class="frow fdue"><span class="lb">应收</span><b>{{ money(totals.receivable) }}</b></div>
                    <template v-if="totals.quotaOn">
                      <div class="frow qrow"><span>定额标准（人均定额）</span>
                        <span class="qinp"><b>¥</b><input v-model.number="quota.amount" type="number" min="0" step="1" class="mini-inp" /></span>
                      </div>
                    </template>
                    <template v-if="hasUnit">
                      <div class="frow payrow"><span>其中 · 单位支付{{ totals.quotaOn ? '（定额内挂账）' : '（挂账）' }}</span><b class="unit">{{ money(totals.unitDue) }}</b></div>
                      <div class="frow payrow"><span>其中 · 个人自付</span><b>{{ money(totals.selfPay) }}</b></div>
                      <div v-if="totals.quotaOn && totals.overQuota > 0" class="frow payrow over">
                        <span>其中 · 超定额自付<i class="fee-tag">费用行 · 不进检查</i></span><b class="over">{{ money(totals.overQuota) }}</b>
                      </div>
                      <div v-if="totals.quotaOn" class="note blue quota-note">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5h1" /></svg>
                        <span v-if="totals.quotaCap <= 0">本合同为定额结算，请先填人均定额；单位按定额挂账，超出定额的差额自动转成本人自付。</span>
                        <span v-else>定额 {{ money(totals.quotaCap) }}：单位按定额挂账 {{ money(totals.unitDue) }}，超出定额的 {{ money(totals.overQuota) }} 由本人自付（生成「超定额自付」费用行，不占检查项目）。</span>
                      </div>
                    </template>
                  </div>
                  <div v-if="chargeTogether" class="feebox mt10">
                    <h3>收费信息</h3>
                    <div class="frow"><span>{{ hasUnit ? '实收（个人自付）' : '实收' }}</span>
                      <input v-model.number="cashPaid" type="number" min="0" step="1" class="mini-inp" />
                    </div>
                    <div class="frow"><span>找零</span><b>{{ money(changeAmount) }}</b></div>
                    <div v-if="hasUnit && totals.unitDue > 0" class="note blue">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5h1" /></svg>
                      <span>单位支付 {{ money(totals.unitDue) }} 挂单位合同账户（合同编号 {{ form.contractCode || '—' }}），本次只收个人自付 {{ money(totals.selfPay) }}。</span>
                    </div>
                    <div class="paychips">
                      <button v-for="o in opts('payType')" :key="o.dictCode" :class="{ on: payWay === o.dictCode }" @click="payWay = o.dictCode">{{ o.dictName }}</button>
                    </div>
                    <div class="frow fnote">
                      <span>收费备注</span>
                      <input v-model.trim="feeRemark" class="inp" placeholder="如：单位挂账，月底结算" />
                    </div>
                  </div>
                  <div v-else class="note blue mt10">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5h1" /></svg>
                    <span>参数 <code>settle.charge.mode</code> 为「结算收费分开」：这里只生成结算单并登记开票信息，受检人凭体检号到收费台付款。</span>
                  </div>
                  <div class="feebox mt10">
                    <h3>开票信息</h3>
                    <div class="inv-grid">
                      <label class="fl"><input v-model.trim="invoice.title" class="inp" placeholder=" " /><span>发票抬头</span></label>
                      <label class="fl"><input v-model.trim="invoice.taxNo" class="inp" placeholder=" " /><span>税号</span></label>
                      <label class="fl"><input v-model.trim="invoice.tel" class="inp" placeholder=" " /><span>电话</span></label>
                      <label class="fl"><input v-model.trim="invoice.email" class="inp" placeholder=" " /><span>邮箱地址</span></label>
                      <label class="fl col2"><input v-model.trim="invoice.addr" class="inp" placeholder=" " /><span>地址</span></label>
                      <label class="fl"><input v-model.trim="invoice.bank" class="inp" placeholder=" " /><span>开户银行</span></label>
                      <label class="fl"><input v-model.trim="invoice.acct" class="inp" placeholder=" " /><span>银行账号</span></label>
                    </div>
                    <div class="frow fnote"><span>开票金额</span><b>{{ money(totals.receivable) }}</b></div>
                  </div>
                </div>
                <div>
                  <div class="feebox">
                    <h3>打印与通知</h3>
                    <label class="optrow"><input v-model="printOpts.guide" type="checkbox" /> 导检单（A4）<span class="lb2">含条码与科室顺序</span></label>
                    <label class="optrow"><input v-model="printOpts.barcode" type="checkbox" /> 条码贴（每科 1 张）<span class="lb2">共 {{ deptCover }} 张</span></label>
                    <label class="optrow"><input v-model="printOpts.settle" type="checkbox" /> 结算单（A4）<span class="lb2">{{ itemCount }} 项 · 原价/优惠/应收</span></label>
                    <label class="optrow"><input v-model="printOpts.receipt" type="checkbox" /> 收费凭条<span class="lb2">热敏小票</span></label>
                    <label class="optrow"><input v-model="printOpts.sms" type="checkbox" /> 短信通知<span class="lb2">报告领取：{{ labelOf('reportGetFlag', form.reportGetFlag) || '自取' }}</span></label>
                    <div class="frow fnote">
                      <span>预计出报告</span><b>{{ reportDate }}（3 个工作日）</b>
                    </div>
                  </div>
                  <div v-if="!savedInfo" class="note blue">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5h1" /></svg>
                    <span>保存后停留在本界面（不会自动跳回人员界面），确认无误再点「下一位登记」。</span>
                  </div>
                  <div v-else class="note ok">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 6L9 17l-5-5" /></svg>
                    <span>本次已保存：体检号 <b>{{ savedInfo.peNo }}</b>（{{ savedInfo.at }}）。可补打导检单，或点「下一位登记」继续。</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </section>
      </main>

      <!-- ================= 右：语音助手 ================= -->
      <aside class="voice">
        <div class="voice-hd">
          <h2><span class="dot"></span>语音助手</h2>
          <span class="tag">预留</span>
          <div class="right">
            <button class="btn sm" @click="resetVoice">重置</button>
            <button class="btn sm vclose" title="收起语音助手（Esc）" @click="closeVoice">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18" /></svg>
              收起
            </button>
          </div>
        </div>
        <div class="voice-bd">
          <div ref="chatRef" class="vcchat">
            <div v-if="!bubbles.length" class="chat-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              边聊边登记：点「开始倾听」<br />或粘贴聊天记录生成推荐
            </div>
            <div v-for="(b, i) in bubbles" :key="i" class="bubble" :class="{ me: b.me }">
              <span class="who">{{ b.me ? '受检人' : '登记台' }}</span>{{ b.text }}
            </div>
          </div>
          <div class="microw">
            <button class="mic" :class="{ live: listening }" @click="toggleMic">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              <span>{{ listening ? '结束倾听' : '开始倾听' }}</span>
            </button>
            <div class="waves" :class="{ on: listening }">
              <i v-for="n in 8" :key="n" :style="{ animationDelay: (n * 0.07) + 's' }"></i>
            </div>
            <div class="vctime">时长 <b>{{ timerText }}</b></div>
            <div class="vctools">
              <button class="btn sm" @click="voiceTextOpen = !voiceTextOpen">粘贴</button>
            </div>
          </div>
          <div v-show="voiceTextOpen" class="voice-text">
            <textarea v-model="voiceText" class="inp" rows="3" placeholder="粘贴与受检人的聊天记录，如：车间噪音大，最近耳朵嗡嗡响，想查听力和血脂"></textarea>
            <div class="vt-act">
              <button class="btn primary sm" :disabled="voiceLoading" @click="analyzeVoice">{{ voiceLoading ? '生成中…' : '生成推荐' }}</button>
              <span>按关键词匹配，替代 ASR 联调</span>
            </div>
          </div>
          <div class="vchint">接口预留：<code>POST /admin/v2/onsite/voice/recommend</code>（对话文本 + 岗位 → 套餐、项目、依据、置信度）。倾听需接入语音识别服务，推荐走真实接口。</div>

          <div class="rechead"><b>推荐结果</b><span>{{ recHeadText }}</span></div>
          <div class="reclist">
            <div v-for="r in recPackages" :key="'p' + r.packageId" class="recrow pkg">
              <div class="rt">
                <span class="nm">{{ r.packageName }}</span>
                <span class="score" :class="{ hi: r.confidence >= 80 }">{{ r.confidence }}%</span>
              </div>
              <div class="ds">{{ r.packageCode }} · {{ money(r.price) }} · {{ r.comboCount || 0 }} 项</div>
              <div v-if="r.basis" class="quote">{{ r.basis }}</div>
            </div>
            <div v-for="(r, i) in recItems" :key="'i' + i" class="recrow">
              <div class="rt"><span class="nm">{{ r.comboName }}</span><span class="score">{{ r.confidence || '—' }}%</span></div>
              <div class="ds">{{ r.deptName || '—' }} · {{ money(r.price) }}</div>
              <div v-if="r.basis" class="quote">{{ r.basis }}</div>
            </div>
            <div v-if="!recPackages.length && !recItems.length" class="recempty">
              结束倾听后给出<br /><b>1 个套餐 + 若干项目</b>，每条带依据
            </div>
          </div>
          <div class="recact">
            <button class="btn primary" :disabled="!recPackages.length" @click="applyRec(false)">套用套餐</button>
            <button class="btn" :disabled="!recPackages.length && !recItems.length" @click="applyRec(true)">套餐 + 项目</button>
          </div>
        </div>
      </aside>
    </div>

    <!-- ================= 底部 ================= -->
    <footer v-if="!pickerVisible" class="bar">
      <div class="bar-sum">
        <div class="bar-kv big">应收<b>{{ money(totals.receivable) }}</b></div>
        <div v-if="step === 2" class="bar-kv sep">原价<b class="sm-b">{{ money(totals.origin) }}</b></div>
        <div v-if="step === 2" class="bar-kv sep">优惠<b class="sm-b">-{{ money(totals.discount) }}</b></div>
        <div v-if="step >= 2 && hasUnit" class="bar-kv sep">单位 / 个人<b class="sm-b">{{ money(totals.unitDue) }} / {{ money(totals.selfPay) }}</b></div>
        <div class="bar-kv sep">
          完成度<b class="sm-b">{{ progress.pct }}% · {{ itemCount }} 项</b>
        </div>
      </div>
      <div class="bar-act">
        <button v-if="step === 1" class="btn primary" @click="goStep(2)">下一步：选套餐</button>
        <template v-if="step === 2">
          <button class="btn" @click="step = 1">上一步</button>
          <button class="btn primary" @click="goStep(3)">下一步：{{ chargeTogether ? '收费' : '结算' }}</button>
        </template>
        <template v-if="step === 3">
          <button class="btn" @click="step = 2">上一步</button>
          <template v-if="savedInfo">
            <button class="btn" :disabled="saving" @click="printSaved">补打导检单</button>
            <button class="btn primary" :disabled="saving" @click="nextPerson">下一位登记</button>
          </template>
          <template v-else-if="chargeTogether">
            <button class="btn" :disabled="saving" @click="saveOnly">仅保存</button>
            <button class="btn primary" :disabled="saving" @click="saveAndPrint">收费并打印导检单</button>
          </template>
          <template v-else>
            <button class="btn primary" :disabled="saving" @click="settleOnly">结算</button>
            <button class="btn" :disabled="saving" @click="guideOnly">导检单</button>
          </template>
        </template>
      </div>
    </footer>

    <!-- 选择单位（团体合同）：高度按内容自适应，一屏看全，不出现表格内部滚动条 -->
    <el-dialog v-model="unitVisible" title="选择单位合同" width="min(1120px, 92vw)" class="unit-pick-dlg" align-center>
      <div class="unit-pick-bar">
        <el-input v-model="unitKeyword" class="unit-pick-kw" placeholder="按合同编号 / 合同名称 / 单位名称检索"
          clearable @input="loadUnits()" @keyup.enter="loadUnits()" />
        <el-checkbox v-model="showHidden" @change="loadUnits()">显示已结束/作废合同</el-checkbox>
        <span class="unit-pick-count">共 {{ units.length }} 份合同</span>
      </div>
      <el-table :data="units" size="small" class="mt8 unit-pick-table" highlight-current-row
        :row-class-name="unitRowClass" empty-text="没有匹配的单位合同，换个关键词试试"
        @row-dblclick="onUnitRowDblClick">
        <el-table-column prop="contractCode" label="合同编号" min-width="176" show-overflow-tooltip />
        <el-table-column label="单位名称" min-width="196" show-overflow-tooltip>
          <template #default="{ row }">
            <span :class="{ 'unit-derived': unitDisplayName(row).derived }"
              :title="unitDisplayName(row).derived ? '该合同未关联单位档案，名称按合同名推算' : ''">{{ unitDisplayName(row).text }}</span>
          </template>
        </el-table-column>
        <el-table-column label="合同名称" min-width="230" show-overflow-tooltip>
          <template #default="{ row }">{{ row.contractName || row.unitName }}</template>
        </el-table-column>
        <el-table-column label="合同期限" min-width="178">
          <template #default="{ row }">
            <span class="unit-date">{{ row.startDate || '—' }} ~ {{ row.endDate || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="88" align="center">
          <template #default="{ row }">
            <span class="unit-state" :class="row.status === 1 ? 'on' : 'off'">
              <i></i>{{ row.status === 1 ? '进行中' : '已结束' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ row }">
            <span v-if="isUnitSelected(row)" class="unit-picked" title="当前已选合同（双击取消选择）" @dblclick.stop="cancelUnit(row)">✔</span>
            <el-button v-else link type="primary" size="small" @click="chooseUnit(row)">选择</el-button>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <div class="unit-pick-foot">
          <span class="unit-pick-tip">双击行可直接选择；已选合同再次双击可取消</span>
          <el-button @click="unitVisible = false">关闭</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 现场摄像头 -->
    <el-dialog v-model="cameraVisible" title="现场摄像头拍照" width="680px" class="camera-dlg"
      append-to-body align-center :close-on-click-modal="false" @closed="stopCamera">
      <div class="cam-stage" :class="{ live: !!cameraStream }">
        <video ref="videoRef" class="cam-video" autoplay playsinline muted />
        <canvas ref="canvasRef" class="cam-canvas" width="480" height="360" />
        <div v-if="!cameraStream && !cameraShot" class="cam-empty">
          <i class="cam-ico">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.7l1.1-1.7A1.5 1.5 0 0 1 9.6 3.6h4.8a1.5 1.5 0 0 1 1.3.7L16.8 6h1.7A2.5 2.5 0 0 1 21 8.5v8A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z" /><circle cx="12" cy="12.2" r="3.6" /></svg>
          </i>
          <b>摄像头未开启</b>
          <span>允许浏览器访问摄像头后，点右下角「开启摄像头」</span>
        </div>
        <img v-if="!cameraStream && cameraShot" :src="cameraShot" class="cam-still" alt="拍摄预览" />
        <img v-if="cameraStream && cameraShot" :src="cameraShot" class="cam-thumb" alt="本次拍摄" />
        <span class="cam-badge" :class="{ ok: !!cameraShot }">{{ cameraShot ? '已拍照' : (cameraStream ? '预览中' : '未开启') }}</span>
      </div>
      <template #footer>
        <div class="cam-foot">
          <span class="cam-tip">{{ cameraStream ? (cameraShot ? '照片已拍下，确认无误后点「保存照片」落库' : '请受检人正对镜头，点「拍照」采集') : (cameraShot ? '下方为上次采集的照片，可重新开启摄像头重拍' : '点「开启摄像头」，浏览器会弹出授权提示') }}</span>
          <div class="cam-acts">
            <el-button @click="cameraVisible = false">取消</el-button>
            <el-button v-if="!cameraStream" :loading="cameraLoading" @click="startCamera">开启摄像头</el-button>
            <el-button v-else @click="stopCamera">关闭摄像头</el-button>
            <el-button :disabled="!cameraStream" @click="takePhoto">拍照</el-button>
            <el-button type="primary" :disabled="!cameraShot" :loading="cameraSaving" @click="saveSitePhoto">保存照片</el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- 查询人员项目：只查「当前登记这个人」自己的历史体检项目 -->
    <el-dialog v-model="personItemsVisible" width="min(720px, calc(100vw - 16px))" top="2vh" class="person-items-dlg" :close-on-click-modal="false">
      <template #header>
        <div class="pi-hd">
          <div class="pi-hd-row">
            <span class="pi-hd-title">查询人员项目</span>
            <el-tag size="small" type="info" effect="plain">按本人证件号查历史，不是项目库</el-tag>
          </div>
          <div class="pi-hd-sub">查的是<b>当前登记这个人</b>在本院历次体检做过的组合项目（跨年度、跨轮次按组合去重），勾选后写入本次项目表</div>
        </div>
      </template>

      <div class="pi-person">
        <div class="pi-face">{{ (personInfo.name || form.name || '?').slice(0, 1) }}</div>
        <div class="pi-fields">
          <div class="pi-name">
            <b>{{ personInfo.name || form.name || '未填写姓名' }}</b>
            <span class="pi-dot">·</span>{{ personInfo.sexName || sexLabel(form.sexFlag) }}
            <span class="pi-dot">·</span>{{ personInfo.age != null && personInfo.age !== '' ? personInfo.age + ' 岁' : '年龄未填' }}
            <span class="pi-dot">·</span>{{ personInfo.phone || form.phone || '无手机号' }}
          </div>
          <div class="pi-meta">
            <span>证件号码 <b>{{ personInfo.idCardNo || form.idCardNo || '未填写' }}</b></span>
            <span class="pi-sep" />
            <span>历次体检 <b>{{ personInfo.visitCount ?? 0 }}</b> 次</span>
            <span class="pi-sep" />
            <span>最近一次 <b>{{ personInfo.lastDate || '—' }}</b></span>
          </div>
        </div>
        <div class="pi-tools">
          <el-input v-model="personItemsKw" size="small" clearable placeholder="按组合名称 / 科室过滤"
            @keyup.enter="loadPersonItems" @clear="loadPersonItems">
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-checkbox v-model="personItemsHideAdded" size="small">隐藏已在本次</el-checkbox>
        </div>
      </div>

      <el-alert v-if="personItemsReason === 'NO_ID_CARD'" type="warning" :closable="false" show-icon class="pi-alert"
        title="还没填证件号码，查不到是谁的历史"
        description="先回到「人员信息」录入或刷身份证，再点「查询人员项目」，这里只按证件号查这个人自己的体检史。" />
      <el-alert v-else-if="!personItemsLoading && personItemsReason === 'NOT_FOUND'" type="info" :closable="false" show-icon class="pi-alert"
        title="这个证件号在本院还没有体检记录"
        description="首次来检的人员没有历史可复用，请用「浏览全部项目」从组合项目库里挑选。" />
      <el-alert v-else-if="!personItemsLoading && personItemsReason === 'EMPTY'" type="info" :closable="false" show-icon class="pi-alert"
        title="历史体检里没有可复用的组合项目"
        description="可能历次体检只走了套餐项目缓存，未落组合明细；可从「浏览全部项目」手动添加。" />

      <el-table ref="personItemsTable" v-loading="personItemsLoading" :data="personItemsView" size="small"
        :height="piTableH" border :row-key="r => r.comboCode" @selection-change="personItemsSel = $event">
        <el-table-column type="selection" width="40" :selectable="(row) => !row.added" />
        <el-table-column label="组合项目" min-width="170">
          <template #default="{ row }">
            <div class="pi-combo">
              <span class="pi-combo-name">{{ row.comboName }}</span>
              <span class="pi-code">{{ row.comboCode }}</span>
              <el-tag v-if="row.added" size="small" type="info" class="pi-tag">已在本次</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="deptName" label="执行科室" min-width="92" show-overflow-tooltip />
        <el-table-column label="单价" width="76" align="right">
          <template #default="{ row }"><span class="num-cell">{{ money(row.price) }}</span></template>
        </el-table-column>
        <el-table-column label="做过" width="60" align="right">
          <template #default="{ row }"><span class="pi-times">{{ row.times }} 次</span></template>
        </el-table-column>
        <el-table-column prop="lastDate" label="最近一次" width="96" />
        <el-table-column prop="lastPeNo" label="最近体检号" min-width="118">
          <template #default="{ row }"><span class="pi-peno">{{ row.lastPeNo || '—' }}</span></template>
        </el-table-column>
      </el-table>

      <template #footer>
        <div class="pi-foot">
          <div class="pi-sum">
            已选 <b>{{ personItemsSel.length }}</b> 项 · 合计
            <b class="pi-amt">{{ money(personItemsSel.reduce((a, x) => a + Number(x.price || 0), 0)) }}</b>
            <span class="pi-hint-txt">（过滤后 {{ personItemsView.length }} / 共 {{ personItems.length }} 条）</span>
          </div>
          <div>
            <el-button @click="personItemsVisible = false">取消</el-button>
            <el-button type="primary" :disabled="!personItemsSel.length" @click="applyPersonItems">
              写入项目表{{ personItemsSel.length ? `（${personItemsSel.length}）` : '' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- 浏览全部项目：视图替换模式（不再弹窗），取消回到现场登记 -->
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted, onBeforeUnmount, onActivated } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import ComboPickerPanel from '@/components/reg/ComboPickerPanel.vue'
import { defaultForm } from './regConfig'
import { regApi, money } from '@/utils/reg'
import { parseIdCard as parseIdCardLocal } from '@/utils/idcard'
import { toSlip } from '@/utils/slipPreview'
import { printHtml } from '@/utils/print'
import { resolveGuideEngine, dispatchPrint } from '@/utils/printEngine'
import { v2Api } from '@/utils/v2'
import { confirmPayer } from '@/utils/confirmPayer'
import { dupByItemCode, dupBlockHtml } from '@/utils/comboDup'
import { cmpCombo } from '@/utils/sortText'
import JsBarcode from 'jsbarcode'

const LAST_KEY = 'hms.onsite.last'
// 抽屉内嵌模式（在检管理1 · 现场登记）：同一套三步流程，换成抽屉版布局
const props = defineProps({ embedded: { type: Boolean, default: false } })
const emit = defineEmits(['saved', 'close'])
const embedded = computed(() => props.embedded)
const voiceOpen = ref(false)

// ---------------- 基础状态 ----------------
const rootEl = ref(null)
const config = ref({})
const dictMap = ref({})
const deptTree = ref([])
const form = reactive(defaultForm())
const errors = reactive({})
const step = ref(1)
const accOpen = ref(false)
const foldMore = ref(false)
const cardConnected = ref(false)
const cardReading = ref(false)
const unitMode = ref(false)
const lastPeNo = ref('')
const savedPeNo = ref('')
const idcardPhotoTime = ref('')
const sitePhotoTime = ref('')
const siteShake = ref(false)
const idCardInput = ref(null)
const nowText = ref(new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-'))
const areaOptions = ref([])
const periodOptions = ref([])
const archText = ref('首次来检')
const archFilled = ref({})
const archNoDone = ref('')
const progOpen = ref(false)

// 后端字典键与表单字段名不同：统一做一次映射与字段归一（itemCode/itemName → dictCode/dictName）
const DICT_ALIAS = {
  sexFlag: 'sex', nationFlag: 'nation', nationalityFlag: 'nationality', marriageFlag: 'marriage', cultureFlag: 'culture',
  occupationFlag: 'occupation', residenceTypeFlag: 'residenceType', userLevelFlag: 'userLevel',
  reportGetFlag: 'reportGet', physicalTypeFlag: 'physicalType', dataSourceFlag: 'dataSource',
  hospitalAreaFlag: 'hospitalArea', breakfastFlag: 'breakfast', idTypeFlag: 'idType', payType: 'payType'
}
// 字典接口偶发 500 / 超时时的兜底，保证证件类型、性别这两项关键下拉永不为空
const FALLBACK_DICT = {
  idType: [
    { itemCode: '01', itemName: '居民身份证' },
    { itemCode: '02', itemName: '护照' },
    { itemCode: '03', itemName: '港澳居民来往内地通行证' },
    { itemCode: '04', itemName: '台湾居民来往大陆通行证' },
    { itemCode: '05', itemName: '军官证' },
    { itemCode: '06', itemName: '其他' }
  ],
  sex: [{ itemCode: '1', itemName: '男' }, { itemCode: '2', itemName: '女' }]
}
function opts(key) {
  const real = DICT_ALIAS[key] || key
  const arr = dictMap.value?.[real] || dictMap.value?.[key] || FALLBACK_DICT[real] || []
  return arr.map((o) => ({ dictCode: o.itemCode ?? o.dictCode, dictName: o.itemName ?? o.dictName }))
}
/* 字典加载：失败重试，仍失败就用兜底值，不让下拉空白 */
async function loadDict(retry = 2) {
  try {
    const d = await regApi.dictAll()
    if (!d || !Object.keys(d).length) throw new Error('字典为空')
    dictMap.value = d
    areaOptions.value = opts('hospitalAreaFlag')
    return
  } catch (e) {
    if (retry > 0) {
      await new Promise((r) => setTimeout(r, 600))
      return loadDict(retry - 1)
    }
    dictMap.value = {}
    areaOptions.value = opts('hospitalAreaFlag')
    ElMessage.warning('字典没取到，证件类型/性别先用本地兜底值，刷新页面可重新拉取')
  }
}
function labelOf(key, code) {
  const hit = opts(key).find((o) => String(o.dictCode) === String(code))
  return hit ? hit.dictName : ''
}
function sexText(code) {
  if (!code) return ''
  return labelOf('sexFlag', code) || (String(code) === '1' ? '男' : String(code) === '2' ? '女' : '')
}
function nowTime() { return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100 }
function addDays(dateStr, days) {
  const d = dateStr ? new Date(dateStr) : new Date()
  if (Number.isNaN(d.getTime())) return '—'
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

// ---------------- 摘要区 ----------------
const avatarText = computed(() => (form.name || '?').slice(0, 1))
const maskId = computed(() => {
  const s = form.idCardNo || ''
  if (s.length < 8) return s || '未填写'
  return s.slice(0, 4) + '*'.repeat(Math.max(4, s.length - 8)) + s.slice(-4)
})
const maskPhone = computed(() => {
  const s = form.phone || ''
  if (s.length < 7) return s || '未填写'
  return s.slice(0, 3) + '****' + s.slice(-4)
})
const deptText = computed(() => {
  const d = [form.deptName, labelOf('occupationFlag', form.occupationFlag)].filter(Boolean).join(' / ')
  return d || '岗位未填'
})
const photoState = computed(() => {
  if (form.sitePhoto && form.idcardPhoto) return { ok: true, text: '照片已采集' }
  if (form.idcardPhoto) return { ok: false, text: '待采集现场照' }
  if (form.sitePhoto) return { ok: false, text: '待读身份证照' }
  return { ok: false, text: '待采集照片' }
})
const deskText = computed(() => `${labelOf('hospitalAreaFlag', form.hospitalAreaFlag) || mergeAreaName(form.hospitalAreaFlag) || '总院区'} 1 号台 · 管理员`)
const physicalTypeText = computed(() => labelOf('physicalTypeFlag', form.physicalTypeFlag) || mergePhysicalName(form.physicalTypeFlag))
function mergePhysicalName(code) { return ({ '1': '健康体检', '2': '职业体检', '3': '入职体检', '4': '专项体检' })[String(code)] || '' }
function mergeAreaName(code) { return ({ '01': '总院区', '02': '东院区', '03': '西院区' })[String(code)] || '' }
const headerMeta = computed(() => `体检号 ${form.peNo || lastPeNo.value || '待生成'} · ${nowText.value} · ${deskText.value}`)

const progress = computed(() => {
  const checks = [
    ['姓名', !!form.name], ['证件号码', !!form.idCardNo], ['性别', !!form.sexFlag], ['手机号', !!form.phone],
    ['出生日期', !!form.birthday], ['工作单位', !!form.workUnit], ['部门 / 岗位', !!form.deptName],
    ['身份证读卡照', !!form.idcardPhoto], ['现场摄像头照', !!form.sitePhoto],
    ['体检类别', !!form.physicalTypeFlag], ['报告领取方式', !!form.reportGetFlag],
    ['套餐 / 项目', !!items.value.length]
  ]
  const missing = checks.filter((c) => !c[1]).map((c) => c[0])
  const pct = Math.round(((checks.length - missing.length) / checks.length) * 100)
  return { pct, missing }
})
const extraFilled = computed(() => ['workUnit', 'deptName', 'occupationFlag', 'nationFlag',
  'cultureFlag', 'residenceTypeFlag', 'residenceAddress', 'homeAddress', 'familyPhone', 'introducerId', 'remark']
  .filter((k) => !!form[k]).length)
// 体检性质：本次登记的属性（不是到院/外出那种“方式”），默认常规体检
const examNatureOptions = [
  { value: '01', label: '体检' },
  { value: '02', label: '复检' },
  { value: '03', label: '代检' }
]
const examNatureText = computed(() => (examNatureOptions.find((o) => o.value === form.examNatureFlag) || examNatureOptions[0]).label)
const settingSummary = computed(() => [
  labelOf('physicalTypeFlag', form.physicalTypeFlag) || '体检类别未选',
  form.examNatureFlag && form.examNatureFlag !== '01' ? examNatureText.value : '',
  form.examMethodFlag === '02' ? '外出体检' : '到院体检',
  labelOf('hospitalAreaFlag', form.hospitalAreaFlag) || mergeAreaName(form.hospitalAreaFlag) || '总院区',
  labelOf('reportGetFlag', form.reportGetFlag) || '报告方式未选',
  form.breakfastFlag === '1' ? '已提供早餐' : '无早餐'
].filter(Boolean).join(' · '))
const reportDate = computed(() => addDays(form.registerDate, 3))

// ---------------- 套餐 / 项目 ----------------
let seq = 0
const items = ref([])
const selectedPkg = ref(null)
const pkgKeyword = ref('')
const pkgCat = ref('')
const pkgCats = ref([])
const pkgCatCount = ref(0)
const pkgSort = ref('match')
const pkgCands = ref([])
const pkgTotal = ref(0)
const pkgLoading = ref(false)
const pkgLoadingId = ref('')
const itemKeyword = ref('')
const pickerVisible = ref(false)
/** 视图替换模式下选择器的高度（按页面可视高度算，避免出现两层滚动条） */
const pickerPanel = ref(null)
const pkvH = ref(0)
function measurePkv() {
  // 抽屉里的 embedded 模式：.reg2 本身由 flex 撑满抽屉，直接用 100%
  if (props.embedded) { pkvH.value = 0; return }
  const top = rootEl.value ? rootEl.value.getBoundingClientRect().top : 0
  pkvH.value = Math.max(420, Math.round(window.innerHeight - top - 8))
}
let pkgTimer = null

const pkgItemCount = computed(() => items.value.filter((r) => r.itemType !== '1').length)
const manualRows = computed(() => items.value.filter((r) => r.sourceType === 'MANUAL'))
const itemCount = computed(() => items.value.filter((r) => r.itemType !== '1').length)
const deptCover = computed(() => new Set(items.value.filter((r) => r.itemType !== '1').map((r) => r.deptName || '未分科')).size)
const addedCodes = computed(() => items.value.filter((r) => r.comboCode).map((r) => r.comboCode))
/** 重复校验用的「登记单里已有的组合」：套餐带出的组合 + 手工加的组合（不含套餐头行） */
const pickerDupExtra = computed(() => {
  const seen = new Set()
  const out = []
  for (const r of items.value) {
    const code = String(r.comboCode || '').trim()
    if (!code || r.itemType === '1' || seen.has(code)) continue
    seen.add(code)
    out.push({ comboCode: code, comboName: r.name || code })
  }
  return out
})
const allChecked = computed(() => items.value.length > 0 && items.value.every((r) => r.checked))

/** 是否单位人员（已选单位合同）——决定明细「支付方」：单位人员可单位支付，个人只能个人支付 */
const hasUnit = computed(() => !!(String(form.contractId || '').trim() || String(form.unitId || '').trim()))
const PAYER_UNIT = '1'
const PAYER_SELF = '2'

/**
 * 定额结算（合同「是否定额结算」=是）：单位只按人均定额支付，项目合计超出定额的部分
 * 转成本人自付的「超定额自付」费用行——不挂到任何检查项目上，因此不参与检查、
 * 不打印导检单、不计入项目统计，只在结算信息、结算单和报表里体现。
 */
const quota = reactive({ on: false, amount: 0, contractId: '', contractCode: '', fromContract: 0 })
function adoptQuota(row) {
  const flag = row?.quotaSettle
  quota.on = flag === 1 || flag === '1' || flag === true
  const people = Number(row?.people || 0)
  const contractAmount = Number(row?.amount || 0)
  const saved = Number(row?.quotaAmount || 0)
  // 人均定额默认口径：合同上记住的值 → 合同金额 ÷ 约定人数 → 现场手填
  const fromContract = saved > 0 ? saved : (people > 0 && contractAmount > 0 ? round2(contractAmount / people) : 0)
  quota.fromContract = fromContract
  quota.amount = fromContract
  quota.contractId = String(row?.contractId || '')
  quota.contractCode = row?.contractCode || ''
}
function resetQuota() {
  quota.on = false; quota.amount = 0; quota.fromContract = 0
  quota.contractId = ''; quota.contractCode = ''
}

function makeRow(o) {
  return {
    tempId: 'T' + Date.now().toString(36) + '-' + (++seq),
    name: o.name || '', deptId: o.deptId || '', deptName: o.deptName || '',
    unitPrice: Number(o.unitPrice || 0), discount: Number(o.discount ?? 1), qty: 1,
    itemType: o.itemType || '2', sourceType: o.sourceType || 'MANUAL', sourceId: o.sourceId || '',
    comboCode: o.comboCode || '', payWay: o.payWay || (hasUnit.value ? PAYER_UNIT : PAYER_SELF),
    payerTouched: !!o.payerTouched,
    billing: o.billing !== false,
    parentTempId: o.parentTempId || '', checked: false, sexLimit: o.sexLimit == null ? '' : String(o.sexLimit)
  }
}

const totals = computed(() => {
  const bill = items.value.filter((r) => r.billing !== false)
  const origin = bill.reduce((a, r) => a + r.unitPrice * r.qty, 0)
  const afterDiscount = bill.reduce((a, r) => a + r.unitPrice * r.discount * r.qty, 0)
  const receivable = Math.max(0, afterDiscount - Number(feeReduce.value || 0))
  const unitRaw = bill.filter((r) => r.payWay === PAYER_UNIT).reduce((a, r) => a + r.unitPrice * r.discount * r.qty, 0)
  // 单位本应承担的部分（不超过应收）；定额结算时再按人均定额封顶，封顶外的差额转个人自付
  const unitPart = Math.min(unitRaw, receivable)
  const quotaOn = quota.on && hasUnit.value
  const quotaCap = quotaOn ? Math.max(0, Number(quota.amount || 0)) : null
  const unitDue = quotaCap == null ? unitPart : Math.min(unitPart, quotaCap)
  const overQuota = quotaCap == null ? 0 : Math.max(0, unitPart - quotaCap)
  return {
    origin: round2(origin),
    final: round2(afterDiscount),
    discount: round2(origin - receivable),
    receivable: round2(receivable),
    unitDue: round2(unitDue),
    selfPay: round2(Math.max(0, receivable - unitDue)),
    overQuota: round2(overQuota),
    quotaOn,
    quotaCap: quotaCap == null ? 0 : round2(quotaCap)
  }
})

/**
 * 单位人员「单独新增组合项目」时的支付方提醒：弹一次（版一二选一大按钮）。
 * 返回 '1' 单位支付 / '2' 个人支付 / '' 放弃本次添加（关闭弹窗、Esc、点遮罩）。
 */
async function askPayerFor(list, scene) {
  const arr = (list || []).filter(Boolean)
  if (!hasUnit.value || !arr.length) return PAYER_SELF
  const amount = round2(arr.reduce((a, x) => a + Number(x.amount || 0), 0))
  return await confirmPayer({
    unit: String(unitName.value || form.workUnit || '').trim() || '该单位',
    contractCode: form.contractCode || '',
    names: arr.map((x) => x.name),
    amount,
    scene: scene || '单独新增'
  })
}
/** 手改明细支付方：标记为人工指定，后续切换单位不再覆盖 */
function onPayerChange(r) {
  if (!hasUnit.value) { r.payWay = PAYER_SELF; return }
  r.payerTouched = true
}
/** 选中/清除单位合同后，按当前身份重置未被人工改过的支付方 */
function syncPayerForAll() {
  const unit = hasUnit.value
  items.value.forEach((r) => {
    if (!unit) { r.payWay = PAYER_SELF; r.payerTouched = false; return }
    if (!r.payerTouched) r.payWay = PAYER_UNIT
  })
}
const feeReduce = ref(0)
const cashPaid = ref(0)
const payWay = ref('1')
const feeRemark = ref('')
const saving = ref(false)
const changeAmount = computed(() => round2(Math.max(0, Number(cashPaid.value || 0) - totals.value.receivable)))
const printOpts = reactive({ guide: true, barcode: true, settle: true, receipt: false, sms: true })
// 结算收费模式（系统参数 settle.charge.mode）：BOTH 结算+收费 / SEPARATE 结算收费分开
const chargeMode = ref('BOTH')
const chargeTogether = computed(() => chargeMode.value !== 'SEPARATE')
const CHARGE_MODE_KEY = 'settle.charge.mode'
// 开票信息（与结算同存，同一体检号覆盖）
const invoice = reactive({ invoiceType: '个人', title: '', taxNo: '', tel: '', addr: '', bank: '', acct: '', email: '' })
// 本次登记已保存的结果：保存后停留在收费/结算界面，需显式点「下一位登记」才清空
const savedInfo = ref(null)
function resetInvoice() {
  Object.assign(invoice, { invoiceType: '个人', title: '', taxNo: '', tel: '', addr: '', bank: '', acct: '', email: '' })
}
async function loadChargeMode() {
  try {
    const v = await v2Api.paramGet(CHARGE_MODE_KEY)
    const mode = typeof v === 'string' ? v : (v?.paramValue ?? v?.value ?? '')
    if (mode === 'BOTH' || mode === 'SEPARATE') chargeMode.value = mode
  } catch (e) { /* 读取失败保持默认结算+收费 */ }
}

function normalizeDiscount(r) {
  const v = Number(r.discount)
  if (!Number.isFinite(v)) r.discount = 1
  else r.discount = Math.min(1, Math.max(0, round2(v)))
}
function toggleAll(e) {
  const v = !!e.target.checked
  items.value.forEach((r) => { r.checked = v })
}
function removeSexBadRows() {
  const bad = new Set(sexBadRows.value.map((r) => r.tempId))
  if (!bad.size) return
  const before = items.value.length
  items.value = items.value.filter((r) => !bad.has(r.tempId) && !bad.has(r.parentTempId))
  cashPaid.value = 0
  ElMessage.success(`已删除 ${before - items.value.length} 个性别不符的项目`)
}
function removeRow(r) {
  if (r.itemType === '1') {
    ElMessageBox.confirm('删除套餐行将级联移除其带出的组合项目，是否继续？', '删除确认', { type: 'warning' })
      .then(() => {
        items.value = items.value.filter((x) => x.tempId !== r.tempId && x.parentTempId !== r.tempId)
        selectedPkg.value = null
        cashPaid.value = 0
      }).catch(() => {})
    return
  }
  items.value = items.value.filter((x) => x.tempId !== r.tempId)
}

// ---------------- 套餐检索 ----------------
function pkgSearchDebounce() { clearTimeout(pkgTimer); pkgTimer = setTimeout(loadPackages, 300) }
function setCat(c) { pkgCat.value = c; loadPackages() }

function jobGuess(p) {
  const text = (p.packageName || '') + (p.category || '')
  if (/噪声|听力|粉尘|尘肺|职业|接害|苯|化学/.test(text)) return '接害岗位'
  if (/入职|招工|用工/.test(text)) return '通用入职'
  if (/商务|白领|办公/.test(text)) return '行政办公'
  if (/女|妇|乳腺|孕/.test(text)) return '女性专项'
  if (/学生|入学/.test(text)) return '学生'
  return '通用'
}
// ---------------- 性别适配（男不可选女性专用套餐/项目，女不可选男性专用）----------------
function sexLabel(code) { return String(code) === '1' ? '男' : String(code) === '2' ? '女' : '不限' }
/** 套餐候选是否与当前受检人性别冲突（渲染时实时算，性别改动后无需重载列表） */
function pkgSexBad(p) { return !!p && sexConflict(p.sexLimit) }
/** sex_flag 口径：'' / null / '0' = 不限；'1' = 男；'2' = 女 */
function sexConflict(limit) {
  if (!form.sexFlag || limit == null || limit === '') return false
  const l = String(limit)
  return l !== '0' && l !== String(form.sexFlag)
}
const sexBadRows = computed(() => items.value.filter((r) => sexConflict(r.sexLimit)))
const sexBadTip = computed(() => {
  if (!sexBadRows.value.length) return ''
  const names = sexBadRows.value.map((r) => r.name).filter(Boolean)
  const head = names.slice(0, 3).join('、') + (names.length > 3 ? ' 等' : '')
  return `有 ${sexBadRows.value.length} 项与受检人性别（${sexLabel(form.sexFlag)}）不符：${head}`
})
/** 保存/下一步前拦截：存在性别不符项目时定位到明细表 */
function validateSexItems() {
  if (!sexBadRows.value.length) return true
  const first = sexBadRows.value[0]
  ElMessage.error(`${sexBadTip.value}，请删除或将性别改为${sexLabel(first.sexLimit)}`)
  const tbl = rootEl.value?.querySelector('.tblwrap')
  if (tbl) {
    try { tbl.scrollIntoView({ block: 'center', behavior: 'smooth' }) } catch (e) { tbl.scrollIntoView() }
  }
  return false
}
function decorate(p) {
  const hit = p.__rec || null
  const sexBad = !!(form.sexFlag && p.sexLimit && String(p.sexLimit) !== '0' && String(p.sexLimit) !== String(form.sexFlag))
  return {
    ...p,
    jobText: `${sexBad ? '性别不符 · ' : ''}${jobGuess(p)} · ${p.sexLimit === '1' ? '男' : p.sexLimit === '2' ? '女' : '不限'}`,
    sexBad,
    confidence: hit ? Number(hit.confidence || 0) : 0,
    sourceLabel: hit ? '语音' : '套餐库',
    // 已选单位合同时，该合同授权的套餐排在前面并打「单位套餐」标
    contractPkg: !!p.contractPackage
  }
}
async function loadPackages() {
  pkgLoading.value = true
  try {
    const r = await regApi.packages({
      keyword: pkgKeyword.value, category: pkgCat.value, physicalTypeFlag: form.physicalTypeFlag,
      sexFlag: form.sexFlag, contractId: form.contractId || '', current: 1, size: 50
    })
    const recs = (r?.records || []).map(decorate)
    pkgTotal.value = r?.total || recs.length
    pkgCands.value = sortCands(recs)
  } catch (e) { pkgCands.value = []; pkgTotal.value = 0 }
  finally { pkgLoading.value = false }
}
function sortCands(list) {
  const arr = list.slice()
  if (pkgSort.value === 'priceAsc') arr.sort((a, b) => Number(a.price || 0) - Number(b.price || 0))
  else if (pkgSort.value === 'priceDesc') arr.sort((a, b) => Number(b.price || 0) - Number(a.price || 0))
  else arr.sort((a, b) => (Number(pkgSexBad(a)) - Number(pkgSexBad(b))) || Number(b.confidence || 0) - Number(a.confidence || 0))
  // 单位套餐恒排最前（不受排序方式影响），其余保持已选排序
  return [...arr.filter((x) => x.contractPkg), ...arr.filter((x) => !x.contractPkg)]
}
// 性别改变后：重新按性别检索套餐（服务端按 sex_flag 过滤），已选项目由 sexBadRows 实时提示
watch(() => form.sexFlag, () => { if (step.value >= 2) loadPackages() })
// 换单位合同后：重新检索，把该合同的单位套餐顶到最前并打标
watch(() => form.contractId, (v, old) => { if (v !== old && step.value >= 2) loadPackages() })

async function pickPackage(p) {
  if (sexConflict(p.sexLimit)) {
    ElMessage.error(`套餐「${p.packageName}」限${sexLabel(p.sexLimit)}，与受检人（${sexLabel(form.sexFlag)}）性别不符，不能选用`)
    return
  }
  if (!form.sexFlag && p.sexLimit && String(p.sexLimit) !== '0') {
    ElMessage.warning(`套餐「${p.packageName}」限${sexLabel(p.sexLimit)}，请先确定受检人性别`)
    focusFirstError(['sexFlag'])
    return
  }
  pkgLoadingId.value = p.packageId
  try {
    const d = await regApi.packageDetail(p.packageId)
    if (!d) { ElMessage.error('套餐详情加载失败'); return }
    await applyPackageDetail(d)
  } catch (e) { ElMessage.error(e?.message || '套餐详情加载失败') }
  finally { pkgLoadingId.value = '' }
}

function applyPackageDetail(d) {
  return applyPackageDetailAsync(d)
}

async function applyPackageDetailAsync(d) {
  const price = Number(d.price || 0)
  const disc = Number(config.value?.defaultUserLevelDiscount?.[form.userLevelFlag] ?? 1) || 1
  // 清掉旧的套餐行与其子行，保留手工行
  const keep = items.value.filter((r) => r.sourceType === 'MANUAL')
  // 套餐带出的组合与「手工加的组合」按体检项目编号查重：同编号的弹提醒并不带入
  const manual = keep.filter((r) => r.comboCode).map((r) => ({ comboCode: String(r.comboCode), comboName: r.name || String(r.comboCode) }))
  const manualCodes = new Set(manual.map((x) => x.comboCode))
  const cands = (d.comboList || []).map((c) => ({ comboCode: String(c.comboCode || ''), comboName: c.comboName || String(c.comboCode || '') })).filter((c) => c.comboCode)
  const blocked = (await dupByItemCode([...manual, ...cands], comboSubsOf))
    .filter((b) => !manualCodes.has(b.comboCode) && b.hits.some((h) => manualCodes.has(h.comboCode)))
  const blockedCodes = new Set(blocked.map((b) => b.comboCode))
  if (blocked.length) {
    ElMessageBox.alert(dupBlockHtml(blocked), '组合项目明细重复（按体检项目编号）',
      { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' }).catch(() => {})
  }
  const pkgTemp = 'P' + Date.now().toString(36)
  const rows = [makeRow({
    name: d.packageName, unitPrice: price, discount: disc, itemType: '1', sourceType: 'PKG',
    sourceId: d.packageCode || '', comboCode: d.packageCode || '', tempId: pkgTemp, sexLimit: d.sexLimit || ''
  })]
  rows[0].tempId = pkgTemp
  let n = 0
  let dupSkipped = 0
  const skippedSex = []
  for (const c of d.comboList || []) {
    if (blockedCodes.has(String(c.comboCode || ''))) { dupSkipped += 1; continue }
    if (form.sexFlag === '2' && form.pregnantFlag === '1' && /放射|DR|CT|X光|胸片|钼靶/i.test(c.comboName || '')) continue
    if (sexConflict(c.sexFlag)) { skippedSex.push(`${c.comboName}（限${sexLabel(c.sexFlag)}）`); continue }
    const r = makeRow({
      name: c.comboName, deptId: c.deptId, deptName: c.deptName, unitPrice: c.price,
      itemType: '2', sourceType: 'PKG', sourceId: c.comboCode, comboCode: c.comboCode,
      billing: false, parentTempId: pkgTemp, subList: c.subList || [], sexLimit: c.sexFlag || ''
    })
    rows.push(r)
    n++
  }
  items.value = keep.concat(rows)
  selectedPkg.value = {
    packageId: d.packageId || d.id, packageCode: d.packageCode, packageName: d.packageName,
    price, packageType: d.packageType
  }
  cashPaid.value = 0
  ElMessage.success(`套餐「${d.packageName}」带出 ${n} 个组合项目`)
  if (dupSkipped) ElMessage.warning(`有 ${dupSkipped} 个组合与手工项目体检项目编号重复，已跳过`)
  if (skippedSex.length) {
    ElMessage.warning(`已按性别跳过 ${skippedSex.length} 个不适用的组合：${skippedSex.join('、')}`)
  }
}

function clearPackage() {
  if (!selectedPkg.value) return
  items.value = items.value.filter((r) => r.sourceType !== 'PKG')
  selectedPkg.value = null
  cashPaid.value = 0
  ElMessage.info('已清空套餐，手工项目保留')
}

// ---------------- 组合明细重复校验（按体检项目编号判定，同编号才算重复） ----------------
const comboSubCache = new Map()
/** 取组合的体检明细 [{code,name}]，带缓存（只认编号，不用名称兜底） */
async function comboSubsOf(code) {
  const k = String(code || '').trim()
  if (!k) return []
  if (comboSubCache.has(k)) return comboSubCache.get(k)
  let list = []
  try { list = (await regApi.comboSubs(k)) || [] } catch (e) { list = [] }
  const arr = (list || []).map((x) => ({
    code: String(x.subCode ?? x.code ?? x.itemCode ?? '').trim(),
    name: x.subName || x.name || x.itemName || ''
  })).filter((x) => x.code)
  comboSubCache.set(k, arr)
  return arr
}
/** 待加组合与登记单已有组合（+ extra）按体检项目编号重复的冲突块 */
async function dupHitsFor(code, extra, name) {
  const others = pickerDupExtra.value.concat(extra || [])
  const all = [{ comboCode: String(code || ''), comboName: name || String(code || '') }, ...others]
  const blocked = await dupByItemCode(all, comboSubsOf)
  return blocked.filter((b) => b.comboCode === String(code || ''))
}
function showDupBlock(blocked) {
  ElMessageBox.alert(dupBlockHtml(blocked), '组合项目明细重复（按体检项目编号）',
    { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' }).catch(() => {})
}

async function quickAdd() {
  const kw = itemKeyword.value.trim()
  if (!kw) return
  try {
    const r = await regApi.combos({ keyword: kw, current: 1, size: 1 })
    const hit = (r?.records || [])[0]
    if (!hit) { ElMessage.warning(`没有找到「${kw}」对应的组合项目`); return }
    if (sexConflict(hit.sexFlag)) {
      ElMessage.error(`「${hit.comboName}」限${sexLabel(hit.sexFlag)}，与受检人（${sexLabel(form.sexFlag)}）性别不符，不能添加`)
      return
    }
    const dup = await dupHitsFor(hit.comboCode, null, hit.comboName)
    if (dup.length) { showDupBlock(dup); return }
    const payer = await askPayerFor([{ name: hit.comboName, amount: Number(hit.price || 0) }], '单独新增')
    if (!payer) return
    items.value.push(makeRow({
      name: hit.comboName, deptId: hit.deptId, deptName: hit.deptName, unitPrice: hit.price,
      comboCode: hit.comboCode, sexLimit: hit.sexFlag, payWay: payer, payerTouched: payer === PAYER_SELF && hasUnit.value
    }))
    itemKeyword.value = ''
    ElMessage.success(`已添加：${hit.comboName}（${payer === PAYER_UNIT ? '单位支付' : '个人支付'}）`)
  } catch (e) { ElMessage.error(e?.message || '项目检索失败') }
}

/**
 * 「确定并带回」：没勾选任何项目时等同「取消」，直接退回现场登记页，
 * 不再弹「还没有勾选组合项目」把人留在选择页里。
 */
function confirmPicker() {
  const n = pickerPanel.value?.basket?.length || 0
  if (!n) { pickerVisible.value = false; return }
  pickerPanel.value.confirm()
}

async function onPickerConfirm(rows) {
  let n = 0
  let addedPayer = ''
  const skipped = []
  const valid = []
  const acc = []
  const dupBlocked = []
  for (const c of rows || []) {
    if (sexConflict(c.sexFlag)) { skipped.push(`${c.comboName}（限${sexLabel(c.sexFlag)}）`); continue }
    const dup = await dupHitsFor(c.comboCode, acc, c.comboName)
    if (dup.length) { dupBlocked.push({ name: c.comboName, hits: dup }); continue }
    acc.push({ comboCode: String(c.comboCode || ''), comboName: c.comboName })
    valid.push(c)
  }
  if (dupBlocked.length) {
    const blocks = []
    dupBlocked.forEach((b) => b.hits.forEach((h) => blocks.push(h)))
    showDupBlock(blocks)
  }
  if (valid.length) {
    const payer = await askPayerFor(valid.map((c) => ({ name: c.comboName, amount: Number(c.price || 0) })), '勾选新增')
    if (!payer) return
    addedPayer = payer
    for (const c of valid) {
      items.value.push(makeRow({
        name: c.comboName, deptId: c.deptId, deptName: c.deptName, unitPrice: c.price,
        comboCode: c.comboCode, sourceId: c.comboCode, sexLimit: c.sexFlag,
        payWay: payer, payerTouched: payer === PAYER_SELF && hasUnit.value
      }))
      n++
    }
  }
  pickerVisible.value = false
  if (n) ElMessage.success(`已加入 ${n} 个组合项目（支付方：${addedPayer === PAYER_UNIT ? '单位支付' : '个人支付'}）`)
  if (skipped.length) ElMessage.error(`已按性别跳过 ${skipped.length} 个不适用的组合：${skipped.join('、')}`)
}

function discountAll() {
  ElMessageBox.prompt('统一折扣（0–1，如 0.9 表示九折），作用于套餐行与手工项目', '统一折扣', {
    inputValue: '1', inputPattern: /^(0(\.\d+)?|1(\.0+)?)$/, inputErrorMessage: '请输入 0–1 之间的数'
  }).then(({ value }) => {
    const v = Number(value)
    let n = 0
    items.value.forEach((r) => { if (r.billing !== false) { r.discount = v; n++ } })
    ElMessage.success(`已对 ${n} 行设置折扣 ${v}`)
  }).catch(() => {})
}

async function batchPrice() {
  const sel = items.value.filter((r) => r.checked)
  if (!sel.length) { ElMessage.warning('请先勾选要改价的行（套餐行=改套餐价，手工项=改单价）'); return }
  try {
    const { value } = await ElMessageBox.prompt(`把选中的 ${sel.length} 行单价改为（元）`, '批量改价', {
      inputValue: String(sel[0].unitPrice), inputPattern: /^\d+(\.\d{1,2})?$/, inputErrorMessage: '请输入金额'
    })
    const v = Number(value)
    sel.forEach((r) => { r.unitPrice = v })
    ElMessage.success(`已把 ${sel.length} 行单价改为 ${money(v)}`)
  } catch (e) { /* 取消 */ }
}

// ---------------- 人员：读卡 / 照片 ----------------
async function focusIdCard() { foldMore.value = false; await nextTick(); idCardInput.value?.focus() }

function syncAge() {
  if (!form.birthday) return
  const b = new Date(form.birthday)
  if (Number.isNaN(b.getTime())) return
  const t = new Date()
  let age = t.getFullYear() - b.getFullYear()
  const m = t.getMonth() - b.getMonth()
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--
  form.age = Math.max(0, age)
}

/** 清掉上一位受检人由档案带出的字段，避免换人后残留别人的手机号/姓名。 */
function clearArchiveFilled() {
  const prev = archFilled.value || {}
  Object.keys(prev).forEach((k) => { if (prev[k]) form[k] = '' })
  archFilled.value = {}
}

/** 本地按身份证号校验并回填出生日期 / 性别（字典码 1男 2女）/ 年龄；返回解析结果，valid=false 即校验不通过 */
function fillIdCardFields(raw) {
  const p = parseIdCardLocal(raw)
  if (!p.valid) return p
  form.idCardNo = p.id
  if (p.birthday) form.birthday = p.birthday
  if (p.sex) form.sexFlag = p.sex === '男' ? '1' : '2'
  if (p.age !== '' && p.age != null) form.age = Number(p.age)
  return p
}

/** 证件号码按回车：校验 18 位身份证（位数 / 出生日期 / 校验位），通过后自动算出出生日期、性别、年龄 */
async function onIdCardEnter() {
  const raw = String(form.idCardNo || '').trim().toUpperCase()
  if (!raw) { errors.idCardNo = '请填写证件号码'; idCardInput.value?.focus(); return }
  if (String(form.idTypeFlag || '01') !== '01') { onIdCardBlur(); return } // 非居民身份证不做身份证校验，只回填档案
  const p = fillIdCardFields(raw)
  if (!p.valid) {
    errors.idCardNo = `身份证号校验不通过：${p.err}`
    ElMessage.error(`身份证号校验不通过：${p.err}，请核对后重试`)
    idCardInput.value?.focus()
    return
  }
  errors.idCardNo = ''
  if (p.id !== archNoDone.value) clearArchiveFilled()
  ElMessage.success(`身份证号校验通过：${p.sex} · 出生 ${p.birthday} · ${p.age} 岁`)
  try {
    const r = await regApi.parseIdCard(p.id)
    if (r && !form.name && r.name) form.name = r.name
  } catch (e) { /* 后端拿不到姓名不影响本地解析结果 */ }
  loadArchiveFlag(p.id)
}

async function onIdCardBlur() {
  const no = String(form.idCardNo || '').trim().toUpperCase()
  if (!/^\d{17}[\dX]$/.test(no)) return
  if (no !== archNoDone.value) clearArchiveFilled()
  const p = fillIdCardFields(no)
  if (p.valid) {
    try {
      const r = await regApi.parseIdCard(p.id)
      if (r && !form.name && r.name) form.name = r.name
    } catch (e) { /* 解析失败不阻塞 */ }
  }
  loadArchiveFlag(no)
}

/** 按证件号取历史档案：只填空字段，不覆盖手输内容；换证号时先清掉上一个人从档案带出的值。 */
async function loadArchiveFlag(no) {
  archText.value = '首次来检'
  if (no !== archNoDone.value) clearArchiveFilled()
  archNoDone.value = no || ''
  if (!no) return null
  try {
    const d = await regApi.personItems(no)
    const payload = d || {}
    if (Array.isArray(payload)) {
      if (payload.length) archText.value = `历史 ${payload.length} 项记录`
      return null
    }
    const rows = payload.records || []
    if (rows.length) archText.value = `历史 ${rows.length} 项记录`
    return fillFromArchive(payload.person || {})
  } catch (e) { return null }
}

/** 档案回填：手机号优先，其余仅补空；并记录哪些字段来自档案（界面加「档案」标记）。 */
function fillFromArchive(p) {
  const filled = {}
  const put = (key, val) => {
    if (val == null) return
    const v = String(val).trim()
    if (!v) return
    if (String(form[key] ?? '').trim()) return
    form[key] = v
    filled[key] = true
  }
  put('name', p.name)
  put('phone', p.phone)
  put('sexFlag', p.sexFlag)
  put('birthday', p.birthday ? String(p.birthday).slice(0, 10) : '')
  put('age', p.age)
  put('workUnit', p.workUnit || p.work_unit)
  archFilled.value = filled
  if (filled.phone) {
    ElMessage({ type: 'success', message: `已从档案带出手机号 ${form.phone}`, duration: 2600 })
  }
  return filled
}

async function readCard() {
  if (cardReading.value) return
  const no = String(form.idCardNo || '').trim().toUpperCase()
  if (!/^\d{17}[\dX]$/.test(no)) {
    ElMessage.warning('未检测到读卡设备：请手工录入 18 位身份证号，系统会自动解析出生日期与性别')
    return
  }
  cardReading.value = true
  try {
    form.idTypeFlag = form.idTypeFlag || '01'
    try {
      const r = await regApi.parseIdCard(no)
      if (r) {
        if (r.name) form.name = r.name
        if (r.birthday) form.birthday = r.birthday
        if (r.sexFlag) form.sexFlag = r.sexFlag
        if (r.age) form.age = r.age
      }
    } catch (e) { /* 解析服务未就绪时按本地证件号规则继续 */ }
    cardConnected.value = true
    // 读卡照：已存过则取回，未存过留待现场拍照
    try {
      const p = await regApi.getPhoto({ idCardNo: no })
      if (p?.idcardPhoto) { form.idcardPhoto = p.idcardPhoto; idcardPhotoTime.value = nowTime() }
    } catch (e) { /* 读卡照服务未就绪不阻塞登记 */ }
    loadArchiveFlag(no)
    ElMessage.success('已回填身份信息')
  } finally { cardReading.value = false }
}

function openCamera() {
  if (!form.idCardNo) { ElMessage.warning('请先读卡或填写证件号码，照片才能正确入库'); return }
  cameraShot.value = form.sitePhoto || ''
  cameraVisible.value = true
}
const cameraVisible = ref(false)
const cameraStream = ref(null)
const cameraShot = ref('')
const cameraLoading = ref(false)
const cameraSaving = ref(false)
const videoRef = ref(null)
const canvasRef = ref(null)
async function startCamera() {
  cameraLoading.value = true
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('当前浏览器不支持摄像头采集')
    stopCamera()
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 360 }, audio: false })
    cameraStream.value = stream
    await nextTick()
    if (videoRef.value) { videoRef.value.srcObject = stream; await videoRef.value.play() }
    ElMessage.success('摄像头已开启')
  } catch (e) { ElMessage.error(e?.message || '摄像头开启失败，请检查权限') }
  finally { cameraLoading.value = false }
}
function takePhoto() {
  const video = videoRef.value, canvas = canvasRef.value
  if (!video || !canvas || !cameraStream.value) { ElMessage.warning('请先开启摄像头'); return }
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
  cameraShot.value = canvas.toDataURL('image/jpeg', 0.86)
}
async function saveSitePhoto() {
  if (!cameraShot.value) { ElMessage.warning('请先拍照'); return }
  cameraSaving.value = true
  try {
    await regApi.savePhoto({ idCardNo: form.idCardNo, sitePhoto: cameraShot.value, peNo: form.peNo || '' })
    form.sitePhoto = cameraShot.value
    sitePhotoTime.value = nowTime()
    ElMessage.success('现场照片已保存到数据库')
    cameraVisible.value = false
  } catch (e) { ElMessage.error(e?.message || '照片保存失败') }
  finally { cameraSaving.value = false }
}
function stopCamera() {
  try { cameraStream.value?.getTracks()?.forEach((t) => t.stop()) } catch (e) { /* ignore */ }
  cameraStream.value = null
  if (videoRef.value) videoRef.value.srcObject = null
}
function shakeSitePhoto() {
  siteShake.value = false
  nextTick(() => { siteShake.value = true; setTimeout(() => { siteShake.value = false }, 600) })
}

// ---------------- 单位合同选择 ----------------
const unitVisible = ref(false)
const unitKeyword = ref('')
const units = ref([])
const showHidden = ref(false)
// 工作单位下拉：输入框显示「单位名称｜合同名称」，选中后 unitName 用于顶部标题
const unitText = ref('')
const unitName = ref('')
const unitSearch = ref('')
const unitOpen = ref(false)
const unitFiltered = computed(() => {
  const kw = unitSearch.value.trim().toLowerCase()
  // 下拉里只出现执行中的合同：作废或合同期已过的一律不列；同一单位多份合同按新建日期倒序
  const base = units.value
    .filter(isUnitActive)
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  if (!kw) return base
  return base.filter((r) => [r.unitName, r.contractName, r.contractCode, r.companyName, r.archiveName, r.unitCode]
    .some((x) => String(x || '').toLowerCase().includes(kw)))
})
/** 合同是否还在执行期内（status=1 且未过合同结束日） */
function isUnitActive(row) {
  if (Number(row?.status) !== 1) return false
  const end = String(row?.endDate || '').trim()
  if (!end) return true
  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return end >= today
}
const headerUnitName = computed(() => (unitName.value || '').trim() || '个人')
/** 下拉里一行的文案：单位名称｜合同名称 */
function unitLabelOf(row) {
  const dn = unitDisplayName(row).text
  const name = dn === '—' ? (row.contractName || row.unitName || '') : dn
  const contract = String(row.contractName || row.unitName || '').trim()
  return contract && contract !== name ? `${name}｜${contract}` : name
}
/** 从「单位｜合同名称」里取回单位名称（旧数据只有纯单位名时原样返回） */
function unitNameOf(text) {
  return String(text || '').split('｜')[0].split('|')[0].trim()
}
function openUnitPanel() {
  unitOpen.value = true
  unitSearch.value = form.contractId ? '' : unitText.value
  loadUnits(false)
}
function onUnitTextInput() {
  unitSearch.value = unitText.value
  unitOpen.value = true
  // 手动改动文本即视为放弃原来的选择，避免显示的合同与已存的编号不一致
  if (form.contractId && unitText.value !== unitLabelOfSelected()) clearUnitPick(true)
}
function unitLabelOfSelected() {
  const row = units.value.find((r) => String(r.contractId) === String(form.contractId))
  return row ? unitLabelOf(row) : unitText.value
}
function closeUnitPanelSoon() {
  setTimeout(() => {
    unitOpen.value = false
    // 失焦时把文本恢复成当前选择（没选就留空）
    unitText.value = form.contractId ? unitLabelOfSelected() : ''
    unitSearch.value = ''
  }, 160)
}
function pickUnitRow(row) { applyUnitPick(row) }
function pickFirstUnit() {
  if (unitFiltered.value.length) applyUnitPick(unitFiltered.value[0])
}
/** 选中一份合同：文本框显示「单位｜合同名称」，单位编号 / 合同编号一起带进 payload */
function applyUnitPick(row) {
  const label = unitLabelOf(row)
  const dn = unitDisplayName(row).text
  unitName.value = dn === '—' ? (row.contractName || row.unitName || '') : dn
  form.workUnit = label
  form.unitId = row.unitId ? String(row.unitId) : ''
  form.unitCode = row.unitCode || ''
  form.contractId = row.contractId ? String(row.contractId) : ''
  form.contractCode = row.contractCode || ''
  unitText.value = label
  unitOpen.value = false
  unitSearch.value = ''
  unitMode.value = true
  unitVisible.value = false
  // 合同是否定额结算：是则单位只付人均定额，多出的差额转个人自付
  adoptQuota(row)
  // 变成单位人员：已带入的项目（未被人工指定过支付方的）改为单位支付
  syncPayerForAll()
  ElMessage.success(`已选择「${label}」· 单位编号 ${form.unitCode || '—'} / 合同编号 ${form.contractCode || '—'}`
    + (quota.on ? `（定额结算，人均定额 ${quota.amount > 0 ? money(quota.amount) : '待填'}）` : ''))
}
function clearUnitPick(silent) {
  unitName.value = ''
  unitText.value = ''
  unitSearch.value = ''
  unitOpen.value = false
  form.unitId = ''; form.unitCode = ''; form.contractId = ''; form.contractCode = ''; form.workUnit = ''
  unitMode.value = false
  resetQuota()
  // 退回个人：明细全部只能个人支付
  syncPayerForAll()
  if (!silent) ElMessage.success('已清除单位选择，按个人登记')
}
function openUnitPick() { unitVisible.value = true; loadUnits(showHidden.value) }
async function loadUnits(hidden) {
  const inc = hidden === undefined ? showHidden.value : !!hidden
  try { units.value = await regApi.units(unitKeyword.value, inc) || [] } catch (e) { units.value = [] }
  units.value.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}
/** 单位名称：优先取单位档案名称，档案未关联时留空 */
function unitCompanyName(row) {
  return String(row?.companyName || row?.archiveName || '').trim()
}
/** 列表显示用：无档案关联时按合同名推算单位名称（灰色 + 悬浮说明，避免看起来像空列） */
function unitDisplayName(row) {
  const real = unitCompanyName(row)
  if (real) return { text: real, derived: false }
  let s = String(row?.contractName || row?.unitName || '').trim()
  // 去掉中间的“2026 / 2026年 / 2026年度”片段
  s = s.replace(/[\s\-·]*[（(]?\s*20\d{2}\s*[)）]?\s*年?度?\s*/g, ' ')
  // 去掉结尾的“（职工|员工|学生|职业健康…）体检/检查 + 序号 + 合同/协议”
  s = s.replace(/[\s\-·]*(职工|员工|学生|职业健康|入职|健康)?\s*(体检|检查)\s*(合同|协议)?\s*\d*\s*$/, ' ')
  s = s.replace(/[\s\-·]*(合同|协议)\s*\d*\s*$/, ' ')
  s = s.replace(/\s+/g, ' ').trim()
  // 推算结果只剩通用词（“员工”“学生”“体检”等）时不显示，避免看起来像真实单位
  if (/^(职工|员工|学生|职业健康|入职|健康|体检|检查|健康体检|健康检查|职业健康检查|合同|协议)$/.test(s)) s = ''
  return { text: s || '—', derived: !!s }
}
/** 已选合同行高亮 */
function unitRowClass({ row }) {
  return isUnitSelected(row) ? 'unit-row-picked' : ''
}
function isUnitSelected(row) {
  if (form.contractId) return String(form.contractId) === String(row.contractId)
  if (form.unitId) return String(form.unitId) === String(row.unitId)
  const dn = unitDisplayName(row)
  const name = dn.text === '—' ? (row.contractName || row.unitName) : dn.text
  return !!form.workUnit && form.workUnit === name
}
function onUnitRowDblClick(row) {
  if (isUnitSelected(row)) cancelUnit(row)
  else chooseUnit(row)
}
function cancelUnit(row) {
  const dn = unitDisplayName(row)
  const name = dn.text === '—' ? (row.contractName || row.unitName) : dn.text
  clearUnitPick()
  ElMessage.success(`已取消单位「${name}」，当前按个人登记`)
}
function chooseUnit(row) {
  const label = unitLabelOf(row)
  if (form.workUnit && form.workUnit !== label) {
    ElMessageBox.confirm(`当前人员已有工作单位「${form.workUnit}」，是否覆盖为「${label}」？`,
      '重复选择单位', { type: 'warning' }).then(() => applyUnitPick(row)).catch(() => {})
  } else applyUnitPick(row)
}
function sameAddress() {
  if (!form.residenceAddress) { ElMessage.warning('户籍地址为空'); return }
  const apply = () => { form.homeAddress = form.residenceAddress; ElMessage.success('已把户籍地址复制到家庭地址') }
  if (form.homeAddress) ElMessageBox.confirm('家庭地址已有内容，是否覆盖？', '同户籍', { type: 'warning' }).then(apply).catch(() => {})
  else apply()
}

// ---------------- 查询人员项目（只查当前登记人本人的历史） ----------------
const personItemsVisible = ref(false)
const personItems = ref([])
const personItemsSel = ref([])
const personItemsKw = ref('')
const personItemsLoading = ref(false)
const personItemsReason = ref('')
const personItemsHideAdded = ref(false)
const personInfo = ref({})
const personItemsTable = ref(null)
// 弹窗表格高度跟着窗口高度走：小屏（600 多高）时自动缩短，保证标题、信息条、表格、底部按钮一屏放完；
// 高度取整数行（表头 33 + 行高 34 的整数倍），避免最后一行被切半截
const vpHeight = ref(typeof window !== 'undefined' ? window.innerHeight : 900)
const piTableH = computed(() => {
  const raw = Math.max(170, Math.min(430, vpHeight.value - 400))
  const rows = Math.max(4, Math.floor((raw - 33) / 34))
  return 33 + rows * 34
})
const onVpResize = () => { vpHeight.value = window.innerHeight }
onMounted(() => window.addEventListener('resize', onVpResize))
onBeforeUnmount(() => window.removeEventListener('resize', onVpResize))
// 已在本次项目表里的组合码：命中就打「已在本次」并禁止再勾
const addedComboSet = computed(() => new Set(addedCodes.value))
const personItemsView = computed(() => personItems.value
  .map((x) => ({ ...x, added: addedComboSet.value.has(x.comboCode) }))
  .filter((x) => !personItemsHideAdded.value || !x.added)
  // 统一按「执行科室 → 组合项目名称」升序
  .sort((a, b) => cmpCombo(a, b)))

async function queryPersonItems() {
  personItemsVisible.value = true
  personItemsKw.value = ''
  personItemsSel.value = []
  await loadPersonItems()
}
async function loadPersonItems() {
  const card = String(form.idCardNo || '').trim()
  personItemsSel.value = []
  personItems.value = []
  personInfo.value = {}
  personItemsReason.value = ''
  if (!card) { personItemsReason.value = 'NO_ID_CARD'; return }
  personItemsLoading.value = true
  try {
    const d = await regApi.personItems(card, personItemsKw.value.trim())
    // 兼容旧版（直接返回数组）
    const payload = Array.isArray(d) ? { person: {}, records: d } : (d || {})
    personInfo.value = payload.person || {}
    personItems.value = payload.records || []
    personItemsReason.value = payload.reason || (personItems.value.length ? '' : 'EMPTY')
    if (!personInfo.value.visitCount && !personItems.value.length) personItemsReason.value = payload.reason || 'NOT_FOUND'
  } catch (e) {
    personItemsReason.value = 'EMPTY'
    ElMessage.error('查询人员历史项目失败：' + (e?.message || '接口异常'))
  } finally { personItemsLoading.value = false }
}
async function applyPersonItems() {
  if (!personItemsSel.value.length) { ElMessage.warning('请先勾选项目'); return }
  let added = 0
  const skipped = []
  const payer = await askPayerFor(personItemsSel.value.map((x) => ({ name: x.comboName, amount: Number(x.price || 0) })), '查询人员项目写入')
  if (!payer) return
  for (const x of personItemsSel.value) {
    if (sexConflict(x.sexFlag)) { skipped.push(`${x.comboName}（限${sexLabel(x.sexFlag)}）`); continue }
    const comboCode = x.comboCode || x.sourceId || ''
    if (!comboCode) continue
    let subList = x.subList || []
    if (!subList.length) {
      try { subList = await regApi.comboSubs(comboCode) || [] } catch (e) { subList = [] }
    }
    items.value.push(makeRow({
      name: x.comboName, deptName: x.deptName, unitPrice: x.price,
      comboCode, sourceId: comboCode, subList, sexLimit: x.sexFlag,
      payWay: payer, payerTouched: payer === PAYER_SELF && hasUnit.value
    }))
    added++
  }
  personItemsVisible.value = false
  if (added) ElMessage.success(`已写入 ${added} 个项目（支付方：${payer === PAYER_UNIT ? '单位支付' : '个人支付'}）`)
  if (skipped.length) ElMessage.error(`已按性别跳过 ${skipped.length} 个不适用的组合：${skipped.join('、')}`)
}

// ---------------- 语音助手（真实接口） ----------------
const bubbles = ref([])
const listening = ref(false)
const seconds = ref(0)
const voiceTextOpen = ref(false)
const voiceText = ref('')
const voiceLoading = ref(false)
const recPackages = ref([])
const recItems = ref([])
const recQueried = ref(false)
const chatRef = ref(null)
let micTimer = null
const timerText = computed(() => {
  const m = String(Math.floor(seconds.value / 60)).padStart(2, '0')
  const s = String(seconds.value % 60).padStart(2, '0')
  return `${m}:${s}`
})
const recHeadText = computed(() => {
  if (voiceLoading.value) return '正在匹配…'
  if (!recQueried.value) return '等待对话输入'
  return `套餐 ${recPackages.value.length} · 项目 ${recItems.value.length}`
})
function toggleMic() {
  if (listening.value) {
    listening.value = false
    clearInterval(micTimer)
    micTimer = null
    ElMessage.info('已结束倾听（未接入 ASR）；可点「粘贴」输入对话文本生成推荐')
    return
  }
  listening.value = true
  seconds.value = 0
  bubbles.value.push({ me: true, text: '（开始倾听…受检人可说话）' })
  micTimer = setInterval(() => { seconds.value++ }, 1000)
}
function resetVoice() {
  listening.value = false
  clearInterval(micTimer); micTimer = null
  seconds.value = 0
  bubbles.value = []
  voiceText.value = ''
  recPackages.value = []
  recItems.value = []
  recQueried.value = false
}
/* 收起语音助手：停掉倾听、关浮层，回到正文 */
function closeVoice() {
  if (listening.value) { listening.value = false; clearInterval(micTimer); micTimer = null }
  voiceOpen.value = false
}
async function analyzeVoice() {
  const text = voiceText.value.trim()
  if (!text) { ElMessage.warning('请先粘贴或输入对话文本'); return }
  voiceLoading.value = true
  bubbles.value.push({ me: true, text })
  try {
    const r = await regApi.voiceRecommend({
      text, sexFlag: form.sexFlag || '', age: form.age || null,
      occupation: labelOf('occupationFlag', form.occupationFlag) || form.deptName || ''
    })
    const pkgs = (r?.packages || []).map((p) => decorate({ ...p, __rec: p }))
    recPackages.value = pkgs
    recItems.value = r?.items || []
    recQueried.value = true
    if (pkgs.length) pkgCands.value = sortCands(pkgs.concat(pkgCands.value.filter((x) => !pkgs.some((p) => p.packageId === x.packageId))))
    const top = pkgs[0]
    bubbles.value.push({ me: false, text: top ? `建议套餐「${top.packageName}」（匹配 ${top.confidence}%），可再补 ${recItems.value.length} 个单项。` : '没匹配到套餐，建议按项目自选。' })
    await nextTick()
    if (chatRef.value) chatRef.value.scrollTop = chatRef.value.scrollHeight
  } catch (e) { ElMessage.error(e?.message || '推荐接口调用失败') }
  finally { voiceLoading.value = false }
}
async function applyRec(withItems) {
  const top = recPackages.value[0]
  if (!top) { ElMessage.warning('没有可套用的套餐'); return }
  await pickPackage(top)
  let addedRec = 0
  const skippedRec = []
  if (withItems && recItems.value.length) {
    const payer = await askPayerFor(recItems.value.map((it) => ({ name: it.comboName, amount: Number(it.price || 0) })), '语音推荐补项')
    if (!payer) { step.value = 2; ElMessage.info('已套用套餐，推荐项目未加入'); return }
    for (const it of recItems.value) {
      if (sexConflict(it.sexFlag ?? it.sexLimit)) { skippedRec.push(`${it.comboName}（限${sexLabel(it.sexFlag ?? it.sexLimit)}）`); continue }
      items.value.push(makeRow({
        name: it.comboName, deptName: it.deptName, deptId: it.deptId, unitPrice: it.price,
        comboCode: it.comboCode, sexLimit: it.sexFlag ?? it.sexLimit,
        payWay: payer, payerTouched: payer === PAYER_SELF && hasUnit.value
      }))
      addedRec++
    }
  }
  step.value = 2
  if (addedRec || !withItems) ElMessage.success(`已套用「${top.packageName}」${addedRec ? '并加入 ' + addedRec + ' 个推荐项目' : ''}`)
  if (skippedRec.length) ElMessage.warning(`已按性别跳过：${skippedRec.join('、')}`)
}

// ---------------- 步骤与校验 ----------------
const FIELD_LABEL = { name: '姓名', idCardNo: '证件号码', sexFlag: '性别', phone: '手机号', occupationFlag: '职业' }

// 校验不通过时：滚到第一个未通过的输入框 → 展开所在折叠区 → 聚焦并脉冲高亮
async function focusFirstError(keys) {
  const key = (keys || [])[0]
  if (!key) return false
  if (key === 'occupationFlag') { foldMore.value = true; accOpen.value = true }
  step.value = 1
  await nextTick()
  const host = rootEl.value || document
  const el = host.querySelector(`[data-f="${key}"]`)
  if (!el) return false
  try { el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }) } catch (e) { el.scrollIntoView() }
  const doFocus = () => {
    try { el.focus({ preventScroll: true }) } catch (e) { try { el.focus() } catch (e2) {} }
    if (el.tagName === 'INPUT' && el.type === 'text') { try { el.select() } catch (e) {} }
  }
  doFocus()
  // 页面可能同时弹出提醒抽屉（el-drawer 的焦点陷阱会把焦点抢走），补几次重试
  ;[60, 200, 420].forEach((ms) => setTimeout(doFocus, ms))
  try {
    el.animate([
      { boxShadow: '0 0 0 0 rgba(214,69,69,.55)', borderColor: '#d64545' },
      { boxShadow: '0 0 0 7px rgba(214,69,69,0)', borderColor: '#d64545' }
    ], { duration: 900, iterations: 2, easing: 'ease-out' })
  } catch (e) {}
  return true
}

function collectBad() {
  Object.keys(errors).forEach((k) => delete errors[k])
  if (!form.name) errors.name = '请填写姓名'
  if (!form.idCardNo) errors.idCardNo = '请填写证件号码'
  else if (!/^\d{17}[\dXx]$/.test(form.idCardNo) && form.idTypeFlag === '01') errors.idCardNo = '身份证号应为 18 位'
  if (!form.sexFlag) errors.sexFlag = '请选择性别'
  if (!form.phone) errors.phone = '请填写手机号'
  else if (!/^1[3-9]\d{9}$/.test(form.phone)) errors.phone = '手机号格式不正确'
  const bad = Object.keys(errors)
  if (!bad.length && form.physicalTypeFlag === '02' && !form.occupationFlag) return ['occupationFlag']
  return bad
}

function goStep(n) {
  if (n >= 2) {
    const bad = collectBad()
    if (bad.length) {
      focusFirstError(bad)
      ElMessage.error(`${FIELD_LABEL[bad[0]] || bad[0]}：${errors[bad[0]] || '必填'}（共 ${bad.length} 项未通过，已定位到第 1 项）`)
      return
    }
  }
  if (n >= 3 && !items.value.length) {
    ElMessage.warning('还没有选择套餐或项目，先在第二步带入套餐')
    step.value = 2
    return
  }
  if (n >= 3 && !validateSexItems()) return
  step.value = n
  if (n === 3 && chargeTogether.value && !Number(cashPaid.value)) cashPaid.value = totals.value.selfPay
  // 每次进入第 2 步都按当前性别重检索：性别可能在第一步改过，旧候选里可能夹着性别不符的套餐
  if (n === 2) loadPackages()
}
function validatePerson(silent) {
  const bad = collectBad()
  if (!bad.length) return true
  focusFirstError(bad)
  if (silent) return false
  if (bad[0] === 'occupationFlag') ElMessage.warning('职业病体检时「职业」必填（已展开补充信息并定位）')
  else ElMessage.error('请检查：' + bad.map((k) => FIELD_LABEL[k] || k).join('、') + '（已定位到第一个未通过的输入框）')
  return false
}

// ---------------- 保存 ----------------
function buildPayload() {
  const list = items.value.map((r) => ({
    tempId: r.tempId,
    parentTempId: r.parentTempId || '',
    itemType: r.itemType,
    sourceType: r.sourceType === 'PKG' ? '1' : r.sourceType === 'MANUAL' ? '3' : r.sourceType,
    sourceId: r.sourceId || '',
    name: r.name,
    deptId: r.deptId || '',
    deptName: r.deptName || '',
    // 套餐内项目不计费：金额全部落在套餐行，避免明细合计超出套餐价
    originPrice: r.billing === false ? 0 : r.unitPrice,
    unitPrice: r.billing === false ? 0 : r.unitPrice,
    discount: r.billing === false ? 1 : r.discount,
    finalPrice: r.billing === false ? 0 : round2(r.unitPrice * r.discount),
    qty: r.qty,
    // 明细支付方：1 单位支付 / 2 个人支付（后端落 pe_order_item.pay_way）
    payWay: r.payWay || PAYER_SELF,
    subList: r.subList || [],
    addChannel: 'ONSITE'
  }))
  const order = {
    packageId: selectedPkg.value?.packageId || '',
    packageCode: selectedPkg.value?.packageCode || '',
    packageName: selectedPkg.value?.packageName || (items.value.length ? '现场自选项目' : ''),
    packagePrice: selectedPkg.value?.price || 0,
    packageType: selectedPkg.value?.packageType || '',
    physicalTypeFlag: form.physicalTypeFlag,
    totalOrigin: totals.value.origin,
    totalReceivable: totals.value.receivable,
    totalPaid: Number(cashPaid.value || 0),
    packageRemark: form.packageNameRemark,
    examYear: form.examYear,
    groupDesc: form.groupDesc,
    examMethodFlag: form.examMethodFlag,
    usePlace: form.usePlace,
    feeRemark: feeRemark.value,
    // 定额结算：单位只按人均定额支付，超出部分转个人自付（费用行，不进检查项目）
    quotaSettleFlag: totals.value.quotaOn ? '1' : '0',
    quotaAmount: totals.value.quotaOn ? round2(quota.amount) : 0,
    overQuotaAmount: totals.value.overQuota,
    sourceChannel: 'ONSITE',
    printFlag: printOpts.guide || printOpts.barcode
  }
  const payable = chargeTogether.value ? Math.min(Number(cashPaid.value || 0), totals.value.receivable) : 0
  const payments = payable > 0 ? [{ payType: payWay.value, amount: round2(payable) }] : []
  const logs = [{ action: 'SAVE', note: chargeTogether.value
    ? `现场登记保存：${itemCount.value} 项，应收 ${totals.value.receivable}，实收 ${payable}（结算+收费）`
    : `现场登记结算：${itemCount.value} 项，应收 ${totals.value.receivable}（结算收费分开，收费待收费台）` }]
  // 分开模式：订单不带实收，收费由收费台写 pe_payment；开票信息随结算一起落库
  if (!chargeTogether.value) order.totalPaid = 0
  return {
    person: { ...form, groupNum: Number(form.groupNum || 0) },
    order, items: list, payments, logs, fees: buildFeeRows(), forceContinue: 'true',
    invoice: { ...invoice, amount: totals.value.receivable }
  }
}

/**
 * 费用行装配：定额结算超出人均定额的差额单独成行（fee_type=OVER_QUOTA、pay_way=个人）。
 * 不混进 items —— 项目明细仍只有检查项目，导检单、科室工作站、项目统计都不受影响。
 */
function buildFeeRows() {
  const out = []
  if (totals.value.overQuota > 0) {
    out.push({
      feeType: 'OVER_QUOTA', feeName: '超定额自付',
      amount: totals.value.overQuota, payWay: PAYER_SELF,
      remark: `项目合计 ${money(totals.value.receivable).replace('¥', '')}，人均定额 ${money(totals.value.quotaCap).replace('¥', '')}`
    })
  }
  return out
}

/** 结算前确认：定额体检超出定额时，明确告诉前台“单位多少、个人多少”，确认后才落单 */
async function confirmQuotaSettle() {
  const t = totals.value
  if (!t.quotaOn || t.overQuota <= 0) return true
  try {
    await ElMessageBox.confirm(
      `本次按定额结算：项目合计 ${money(t.receivable)}，人均定额 ${money(t.quotaCap)}。`
      + `单位承担 ${money(t.unitDue)}（挂账），超出的 ${money(t.overQuota)} 由本人自付，`
      + '生成一条「超定额自付」费用行（不占检查项目、不上导检单）。确认后按此结算？',
      '超定额自付确认',
      { type: 'warning', confirmButtonText: `确认：单位 ${money(t.unitDue)} + 个人 ${money(t.selfPay)}`, cancelButtonText: '返回调整' })
    return true
  } catch (e) { return false }
}
async function doSave(silent) {
  if (saving.value) return null
  if (!form.sitePhoto) {
    shakeSitePhoto()
    try {
      await ElMessageBox.confirm('现场照片尚未采集，是否仍然保存？保存后可在人员档案中补拍。', '未采集现场照片',
        { type: 'warning', confirmButtonText: '继续保存', cancelButtonText: '去拍照' })
    } catch (e) { return null }
  }
  if (!validatePerson()) { step.value = 1; return null }
  if (!validateSexItems()) { step.value = 2; return null }
  try {
    const chk = await regApi.checkRepeat(form.idCardNo, form.physicalTypeFlag)
    if (chk?.repeat) {
      const no = chk.orders?.[0]?.pe_no || ''
      await ElMessageBox.confirm(`近 30 天已存在同类体检登记（体检号 ${no}），是否仍要继续保存？`, '重复登记提示', { type: 'warning' })
    }
  } catch (e) { return null }
  // 定额体检：超出人均定额时先确认「单位 X + 个人 Y」，避免前台把差额记错支付方
  if (!(await confirmQuotaSettle())) {
    step.value = 3
    ElMessage.info('已取消结算：可改项目、改定额，或把支付方调整后再结算')
    return null
  }
  saving.value = true
  try {
    const r = await regApi.save(buildPayload())
    lastPeNo.value = r?.peNo || ''
    savedPeNo.value = lastPeNo.value
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ form: { ...form, unitName: unitName.value }, order: buildPayload().order, items: buildPayload().items })) } catch (e) { /* ignore */ }
    if (!silent) ElMessage.success(`保存成功，体检号 ${r?.peNo || ''}（${r?.itemCount || 0} 条明细）`)
    // 保存后停留在收费/结算界面：不清空人员与项目，需显式点「下一位登记」才清空
    return r
  } catch (e) {
    ElMessage.error(e?.message || '保存失败，请检查后端服务')
    return null
  } finally { saving.value = false }
}
function clearAfterSave() {
  const keep = {
    hospitalAreaFlag: form.hospitalAreaFlag, physicalTypeFlag: form.physicalTypeFlag,
    registerDate: form.registerDate, examMethodFlag: form.examMethodFlag,
    dataSourceFlag: form.dataSourceFlag, usePlace: form.usePlace, userLevelFlag: form.userLevelFlag
  }
  Object.assign(form, defaultForm(config.value), keep)
  form.peNo = lastPeNo.value
  form.unitId = ''; form.unitCode = ''; form.contractId = ''; form.contractCode = ''
  unitName.value = ''; unitText.value = ''; unitSearch.value = ''
  unitMode.value = false
  resetQuota()
  items.value = []
  selectedPkg.value = null
  feeReduce.value = 0; cashPaid.value = 0; feeRemark.value = ''
  archText.value = '首次来检'
  archFilled.value = {}
  archNoDone.value = ''
  bubbles.value = []; recPackages.value = []; recItems.value = []; voiceText.value = ''; voiceQueriedReset()
  resetInvoice()
  savedInfo.value = null
  step.value = 1
}
/** 保存后停在本界面，只有点这里才清空并回到人员界面 */
function nextPerson() {
  clearAfterSave()
  ElMessage.info('已清空本次数据，可登记下一位')
}
function voiceQueriedReset() { recQueried.value = false }

async function saveOnly() {
  if (savedInfo.value) {
    ElMessage.info(`本次已保存（体检号 ${savedInfo.value.peNo}），如需登记下一位请点「下一位登记」`)
    return
  }
  const r = await doSave(false)
  if (!r) return
  savedInfo.value = { peNo: r?.peNo || lastPeNo.value, at: nowText.value }
  ElMessage.success(`已保存，体检号 ${savedInfo.value.peNo}；本界面保留，可补打或点「下一位登记」`)
  emit('saved', { peNo: r?.peNo || '', printed: false })
}
async function saveDraft() {
  try { localStorage.setItem('hms.onsite.draft', JSON.stringify(buildPayload())) ; ElMessage.success('草稿已存到本机（未提交后端）') } catch (e) { ElMessage.error('草稿保存失败') }
}
/** 结算收费分开：①「结算」只生成结算单（exam_settlement 一条），不写收费流水、不打印 */
async function settleOnly() {
  if (savedInfo.value) {
    ElMessage.info(`本次已结算（体检号 ${savedInfo.value.peNo}），收费请到收费台；如需登记下一位请点「下一位登记」`)
    return
  }
  const r = await doSave(true)
  if (!r) return
  savedInfo.value = { peNo: r?.peNo || lastPeNo.value, at: nowText.value }
  ElMessage({ type: 'success', showClose: true, duration: 9000,
    message: `已结算，体检号 ${savedInfo.value.peNo}；只生成结算单（不写收费流水），收费由收费台完成` })
  emit('saved', { peNo: r?.peNo || '', printed: false })
}
/** 结算收费分开：②「导检单」只出纸；尚未结算时先结算一次，保证只有一条结算单 */
async function guideOnly() {
  if (!savedInfo.value) {
    const r = await doSave(true)
    if (!r) return
    savedInfo.value = { peNo: r?.peNo || lastPeNo.value, at: nowText.value }
    ElMessage.info(`已结算，体检号 ${savedInfo.value.peNo}；随后按右侧勾选项出纸`)
  }
  await doPrint(savedInfo.value.peNo)
  emit('saved', { peNo: savedInfo.value.peNo || '', printed: true })
}
async function saveAndPrint() {
  if (savedInfo.value) { await doPrint(savedInfo.value.peNo); return }
  const r = await doSave(true)
  if (!r) return
  savedInfo.value = { peNo: r?.peNo || lastPeNo.value, at: nowText.value }
  await doPrint(savedInfo.value.peNo)
  emit('saved', { peNo: r?.peNo || '', printed: !!(printOpts.guide || printOpts.barcode || printOpts.settle) })
}
/** 补打：已保存后仍可按本次体检号重出导检单 */
async function printSaved() {
  if (!savedInfo.value) return
  await doPrint(savedInfo.value.peNo)
}
/** 结算单装配：金额与明细由前端算好后传给后端 SETTLEMENT 模板，避免两边口径不一致 */
function settlePayload(visitNo) {
  const rows = items.value.filter((x) => x.itemType !== '1').map((x) => ({
    itemName: x.name,
    deptName: x.deptName || '',
    unitPrice: x.billing === false ? 0 : Number(x.unitPrice || 0),
    discount: x.discount == null ? 1 : Number(x.discount),
    billing: x.billing !== false
  }))
  const paidCash = Math.min(Number(cashPaid.value || 0), totals.value.receivable)
  // 支付方式口径：单位结算 → 单位支付；其余（现金/微信/支付宝/银行卡/个人）→ 个人支付
  const payLabel = labelOf('payType', payWay.value) || '现金'
  const hasUnit = !!(form.contractId || form.unitId || unitName.value)
  const payerLabel = !chargeTogether.value
    ? (hasUnit ? '单位支付' : '个人支付')
    : (payLabel.indexOf('单位') >= 0 ? '单位支付' : '个人支付')
  return {
    visitNo,
    person: {
      visitNo,
      name: form.name,
      gender: sexText(form.sexFlag),
      age: form.age,
      registerDate: form.registerDate,
      companyName: unitName.value || form.workUnit || '个人',
      packageName: selectedPkg.value?.packageName || form.packageNameRemark || '现场自选项目'
    },
    items: rows,
    totals: {
      origin: totals.value.origin,
      discount: round2(totals.value.origin - totals.value.final),
      reduce: Number(feeReduce.value || 0),
      receivable: totals.value.receivable,
      unitDue: totals.value.unitDue,
      selfPay: totals.value.selfPay,
      quotaAmount: totals.value.quotaCap,
      overQuota: totals.value.overQuota
    },
    // 定额结算快照 + 费用行：结算单模板按这两块单独列「单位定额挂账」和「超定额自付」
    quota: totals.value.quotaOn
      ? { settle: '1', amount: totals.value.quotaCap, unitDue: totals.value.unitDue,
          overQuota: totals.value.overQuota, selfPay: totals.value.selfPay }
      : { settle: '0', amount: 0, unitDue: 0, overQuota: 0, selfPay: 0 },
    fees: buildFeeRows(),
    pay: chargeTogether.value
      ? { mode: 'PAY', cash: paidCash, change: changeAmount.value, payTypeLabel: payLabel, payerLabel, cashier: '前台收费' }
      : { mode: 'SETTLE', payTypeLabel: payLabel, payerLabel, cashier: '前台收费' },
    remark: feeRemark.value || '',
    invoice: {
      title: invoice.title, taxNo: invoice.taxNo, tel: invoice.tel, email: invoice.email,
      addr: invoice.addr, bank: invoice.bank, acct: invoice.acct
    }
  }
}
async function doPrint(peNo) {
  const slip = buildSlip(peNo)
  try {
    // 打印方式（print.guide.engine）只决定预览通道；真实出纸统一交后端打印服务：
    // 有打印机 → 真实送纸；未配置/打印机不存在 → PDF 落到 print.pdf.dir
    const engine = await resolveGuideEngine()
    const visitNo = peNo || slip.visitNo
    const person = { ...slip, visitNo }
    const msgs = []
    if (printOpts.guide) {
      const res = await dispatchPrint('GUIDE', person, { pageCode: 'onsite-register', fileName: `导检单-${visitNo}` })
      msgs.push(res.message)
    }
    if (printOpts.barcode) {
      const res = await dispatchPrint('BARCODE', person, { pageCode: 'onsite-register', fileName: `条码单-${visitNo}` })
      msgs.push(res.message)
    }
    if (printOpts.settle) {
      // 结算单与导检单同一通道出纸（后端 SETTLEMENT 模板 → 打印机 / PDF），不再弹浏览器预览
      try {
        const res = await dispatchPrint('SETTLEMENT', person, {
          pageCode: 'onsite-register', fileName: `体检结算单-${visitNo}`, extra: settlePayload(visitNo)
        })
        msgs.push(res.message)
      } catch (e) {
        // 后端模板异常时才回落到本地 HTML 预览，保证现场仍能出单
        await printHtml(settleHtml({ peNo: visitNo }), { title: '体检结算单' })
        msgs.push(`结算单模板异常（${e?.message || '后端渲染失败'}），已用本地模板预览出单`)
      }
    }
    if (printOpts.receipt) await printHtml(receiptHtml({ peNo: visitNo }), { title: '体检登记回执单' })
    try {
      window.__lastPrint = {
        guide: printOpts.guide, barcode: printOpts.barcode, settle: printOpts.settle, receipt: printOpts.receipt,
        engine, messages: msgs, at: new Date().toISOString()
      }
    } catch (e) { /* 忽略 */ }
    if (msgs.length) {
      ElMessage({ type: 'success', showClose: true, duration: 9000,
        message: `体检号 ${visitNo}；${msgs.join('；')}` })
    } else {
      ElMessage.success(`体检号 ${visitNo} 打印任务已提交`)
    }
  } catch (e) { ElMessage.error(e?.message || '打印失败') }
}
function receiptHtml(r) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>收费凭条</title>
  <style>body{font-family:'Microsoft YaHei',SimSun,sans-serif;padding:8mm;width:80mm}
  h3{text-align:center;margin:0 0 6px;font-size:15px}.row{display:flex;justify-content:space-between;font-size:12px;line-height:1.9}
  hr{border:0;border-top:1px dashed #999;margin:6px 0}</style></head><body>
  <h3>收费凭条</h3>
  <div class="row"><span>体检号</span><span>${r?.peNo || ''}</span></div>
  <div class="row"><span>姓名</span><span>${form.name || ''}</span></div>
  <div class="row"><span>应收</span><span>${money(totals.value.receivable)}</span></div>
  ${chargeTogether.value ? `<div class="row"><span>实收</span><span>${money(Math.min(Number(cashPaid.value || 0), totals.value.receivable))}</span></div>
  <div class="row"><span>找零</span><span>${money(changeAmount.value)}</span></div>
  <div class="row"><span>支付方式</span><span>${settlePayload(r?.peNo || '').pay.payerLabel}</span></div>`
    : `<div class="row"><span>支付方式</span><span>${settlePayload(r?.peNo || '').pay.payerLabel}（收费台收款）</span></div>`}
  <hr/><div style="text-align:center;font-size:11px;color:#666">${nowText.value}</div></body></html>`
}
/** 结算单（A4）：项目逐条明细 + 原价/优惠/应收 + 收费方式，随「收费/结算并打印」一起出纸 */
/** 体检号 Code128 条码：同步生成 SVG 字符串内联进打印 HTML，不依赖 iframe 内脚本执行。 */
function barcodeSvg(text, opt) {
  const val = String(text == null ? '' : text).trim()
  if (!val) return ''
  const o = opt || {}
  try {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    JsBarcode(svg, val, {
      format: 'CODE128',
      width: o.width || 1.3,
      height: o.height || 42,
      displayValue: o.displayValue !== false,
      fontSize: o.fontSize || 13,
      margin: o.margin == null ? 0 : o.margin,
      background: '#fff',
      lineColor: '#000'
    })
    return svg.outerHTML
  } catch (e) {
    return ''
  }
}
function settleHtml(r) {
  const peNo = r?.peNo || lastPeNo.value || '待生成'
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const rows = items.value.filter((x) => x.itemType !== '1')
  const lines = rows.map((x, i) => {
    const disc = x.discount == null ? 1 : Number(x.discount)
    return `<tr><td class="c">${i + 1}</td><td>${esc(x.name)}</td><td>${esc(x.deptName || '—')}</td>
      <td class="r">${money(x.unitPrice)}</td><td class="c">${(disc * 10).toFixed(1)}</td>
      <td class="r">${x.billing === false ? '含' : money(Number(x.unitPrice || 0) * disc)}</td></tr>`
  }).join('')
  const payerLabel = settlePayload(peNo).pay.payerLabel
  // 费用行（超定额自付）：单独一行打印，注明“非检查项目”，与项目明细区分开
  const feeLines = buildFeeRows().map((f, i) => `<tr class="fee"><td class="c">${rows.length + i + 1}</td>
    <td>${esc(f.feeName)}<span class="tagf">费用行 · 非检查项目</span></td><td class="c">—</td>
    <td class="r">${money(f.amount)}</td><td class="c">—</td><td class="r">${money(f.amount)}</td></tr>`).join('')
  const quotaBlock = totals.value.quotaOn
    ? `<div class="pays quota"><span>定额标准 <b>${money(totals.value.quotaCap)}</b></span>
       <span>单位定额挂账 <b>${money(totals.value.unitDue)}</b></span>
       <span>超定额自付 <b>${money(totals.value.overQuota)}</b></span></div>`
    : ''
  const payBlock = chargeTogether.value
    ? `<div class="kv"><span>实收</span><b>${money(Math.min(Number(cashPaid.value || 0), totals.value.receivable))}</b></div>
       <div class="kv"><span>找零</span><b>${money(changeAmount.value)}</b></div>
       <div class="kv"><span>支付方式</span><b>${payerLabel}</b></div>`
    : `<div class="kv"><span>支付方式</span><b>${payerLabel}（收费台收款）</b></div>`
  return `<!doctype html><html><head><meta charset="utf-8"><title>体检结算单</title>
  <style>
  body{font-family:'Microsoft YaHei',SimSun,sans-serif;padding:10mm 12mm;color:#111;font-size:12px}
  h1{font-size:19px;text-align:center;margin:0 0 2px;letter-spacing:2px}
  .sub{text-align:center;color:#666;font-size:11px;margin-bottom:10px}
  .topwrap{position:relative}
  .bc{position:absolute;right:0;top:0;text-align:center}
  .bc svg{height:46px;width:auto;display:block}
  .bc i{font-style:normal;display:block;font-size:9px;color:#777;margin-top:2px;letter-spacing:1px}
  .head{display:grid;grid-template-columns:1fr 1fr;gap:2px 18px;margin-bottom:8px}
  .head div{font-size:12px;line-height:1.8}.head i{font-style:normal;color:#777;margin-right:6px}
  table{width:100%;border-collapse:collapse;font-size:11.5px}
  th,td{border:1px solid #b9c0c8;padding:4px 6px}
  th{background:#f2f5f8;font-weight:600}
  .r{text-align:right}.c{text-align:center}
  .sum{display:flex;justify-content:flex-end;gap:16px;margin-top:8px;font-size:12px}
  .sum b{font-size:13px}
  .pays{display:flex;justify-content:flex-end;gap:16px;margin-top:4px;font-size:12px}
  .pays.quota span{color:#b45309}
  tr.fee td{background:#fff8ee}
  .tagf{margin-left:6px;font-size:10px;color:#b45309;border:1px solid #f0c08a;border-radius:8px;padding:0 5px}
  .remark{margin-top:8px;font-size:11.5px;color:#333}
  .sign{display:flex;justify-content:space-between;margin-top:26px;font-size:11.5px;color:#444}
  .foot{margin-top:10px;text-align:center;font-size:10.5px;color:#888}
  </style></head><body>
  <div class="topwrap">
    <h1>体检结算单</h1>
    <div class="sub">${esc(labelOf('hospitalAreaFlag', form.hospitalAreaFlag) || mergeAreaName(form.hospitalAreaFlag))} · ${nowText.value}</div>
    <div class="bc">${barcodeSvg(peNo, { displayValue: false })}</div>
  </div>
  <div class="head">
    <div><i>体检号</i>${esc(peNo)}</div>
    <div><i>登记日期</i>${esc(form.registerDate || '—')}</div>
    <div><i>姓名</i>${esc(form.name || '—')}</div>
    <div><i>性别 / 年龄</i>${sexText(form.sexFlag)} / ${esc(form.age || '—')}</div>
    <div><i>单位</i>${esc(unitName.value || form.workUnit || '个人')}</div>
    <div><i>套餐</i>${esc(selectedPkg.value?.packageName || form.packageNameRemark || '现场自选项目')}</div>
  </div>
  <table><thead><tr><th style="width:40px">序号</th><th>项目名称</th><th style="width:110px">科室</th>
  <th style="width:80px">单价</th><th style="width:52px">折扣</th><th style="width:80px">应收</th></tr></thead>
  <tbody>${(lines || (feeLines ? '' : '<tr><td colspan="6" class="c">无项目</td></tr>')) + feeLines}</tbody></table>
  <div class="sum"><span>共 <b>${rows.length}</b> 项</span>
    <span>原价 <b>${money(totals.value.origin)}</b></span>
    <span>优惠 <b>${money(totals.value.discount)}</b></span>
    <span>应收 <b>${money(totals.value.receivable)}</b></span></div>
  ${quotaBlock}
  <div class="pays">${payBlock}</div>
  ${feeRemark.value ? `<div class="remark">备注：${esc(feeRemark.value)}</div>` : ''}
  <div class="sign"><span>收费员：____________</span><span>受检人 / 经办人：____________</span></div>
  <div class="foot">本单一式两联，白联交受检人（单位），存根联留存</div>
  </body></html>`
}
function buildSlip(peNo) {  const rows = items.value.filter((r) => r.itemType !== '1').map((r) => ({
    comboName: r.name, deptName: r.deptName || '—', comboCode: r.comboCode || r.sourceId || ''
  }))
  return toSlip({
    visitNo: peNo || lastPeNo.value || '待生成',
    name: form.name, gender: sexText(form.sexFlag), age: form.age,
    idCard: form.idCardNo, phone: form.phone,
    orgName: unitName.value || form.workUnit, packageName: selectedPkg.value?.packageName || form.packageNameRemark || '现场自选项目',
    campusName: labelOf('hospitalAreaFlag', form.hospitalAreaFlag) || mergeAreaName(form.hospitalAreaFlag),
    examDate: form.registerDate
  }, rows)
}

// ---------------- 复用上次 / 重置 ----------------
function reuseLast() {
  let cache = null
  try { cache = JSON.parse(localStorage.getItem(LAST_KEY) || 'null') } catch (e) { cache = null }
  if (!cache?.form) { ElMessage.info('本机还没有保存过登记记录'); return }
  ElMessageBox.confirm(`将回填上一次保存的「${cache.form.name || '人员'}」人员信息与 ${(cache.items || []).length} 条项目，是否继续？`,
    '复用上次登记', { type: 'info' }).then(() => {
    const keep = { hospitalAreaFlag: form.hospitalAreaFlag, registerDate: form.registerDate }
    Object.assign(form, defaultForm(config.value), keep, cache.form)
    form.peNo = ''
    // 恢复已选单位：合同ID 存在则按缓存回填，没有就退化成单位名称
    unitText.value = String(form.workUnit || '')
    unitName.value = String(cache.form.unitName || unitNameOf(cache.form.workUnit || '')).trim()
    unitMode.value = !!unitName.value
    items.value = (cache.items || []).map((x) => ({
      tempId: x.tempId || ('R' + Math.random().toString(36).slice(2)), name: x.name, deptId: x.deptId,
      deptName: x.deptName, unitPrice: Number(x.unitPrice || 0), discount: Number(x.discount ?? 1), qty: 1,
      itemType: x.itemType, sourceType: x.sourceType === '1' ? 'PKG' : 'MANUAL', sourceId: x.sourceId,
      comboCode: x.sourceId, payWay: x.payWay || x.payType || (unitName.value ? PAYER_UNIT : PAYER_SELF),
      billing: x.finalPrice !== 0, parentTempId: x.parentTempId || '', checked: false
    }))
    const pkgRow = items.value.find((r) => r.itemType === '1')
    selectedPkg.value = pkgRow ? { packageId: '', packageCode: pkgRow.sourceId, packageName: pkgRow.name, price: pkgRow.unitPrice, packageType: '' } : null
    step.value = 1
    ElMessage.success('已复用上次信息，请核对后保存')
  }).catch(() => {})
}
function resetPage() {
  ElMessageBox.confirm('将清空全部录入内容（保留院区与登记日期），是否继续？', '重置页面', { type: 'warning' })
    .then(() => {
      const keep = { hospitalAreaFlag: form.hospitalAreaFlag, registerDate: form.registerDate }
      Object.assign(form, defaultForm(config.value), keep)
      Object.keys(errors).forEach((k) => delete errors[k])
      unitName.value = ''; unitText.value = ''; unitSearch.value = ''
      unitMode.value = false; cardConnected.value = false
      items.value = []; selectedPkg.value = null
      feeReduce.value = 0; cashPaid.value = 0; feeRemark.value = ''
      step.value = 1
      resetVoice()
      ElMessage.success('页面已重置')
    }).catch(() => {})
}

// ---------------- 联动 ----------------
function onAreaChange(v) {
  regApi.deptTree(v).then((t) => { deptTree.value = t || [] }).catch(() => {})
  loadPeriods()
  loadPackages()
}
function loadPeriods() {
  regApi.periods({ hospitalAreaFlag: form.hospitalAreaFlag, date: form.registerDate })
    .then((p) => {
      periodOptions.value = (p || []).map((x) => ({
        dictCode: x.itemCode ?? x.dictCode ?? x.periodCode,
        dictName: x.itemName ?? x.dictName ?? x.periodName,
        available: x.available !== false
      }))
    })
    .catch(() => {})
}
function onDateChange() { loadPeriods() }

onMounted(async () => {
  loadChargeMode()
  try { config.value = await regApi.config() || {} } catch (e) { config.value = {} }
  Object.assign(form, defaultForm(config.value))
  await loadDict(2)
  try { deptTree.value = await regApi.deptTree(form.hospitalAreaFlag) || [] } catch (e) { deptTree.value = [] }
  loadPeriods()
  try {
    const cats = await regApi.packageCategories() || []
    pkgCats.value = cats.map((x) => (typeof x === 'string' ? x : (x.category || x.categoryName || x.name)))
      .filter(Boolean)
    pkgCatCount.value = cats.reduce((a, x) => a + Number(x.count || 0), 0)
  } catch (e) { pkgCats.value = [] }
  loadPackages()
  if (!form.examYear) form.examYear = String(new Date().getFullYear())
  pageReady = true
  readyWaiters.splice(0).forEach((r) => r())
  applyAssistantFillOnce()
})

/* ===== 体检助手「照着做」：把示范用例直接填进表单并带入套餐 ===== */
// 页面初始化（拉参数、重置表单）是异步的，助手消息可能来得更早，这里等初始化完成再填，避免被 defaultForm 覆盖
let pageReady = false
const readyWaiters = []
function waitPageReady() {
  if (pageReady) return Promise.resolve()
  return new Promise((r) => readyWaiters.push(r))
}
/** 填人员信息 → 校验必填 → 进第 2 步 → 按套餐编码/关键词带入套餐 */
async function applyAssistantFill(d) {
  if (!d || typeof d !== 'object') return
  await waitPageReady()
  // 页面上已经有别人在登记时先问一声，避免误清掉手上的单子
  const incomingId = String(d.idCardNo || '').trim().toUpperCase()
  const busy = (form.name && form.name !== String(d.name || '')) || (form.idCardNo && form.idCardNo !== incomingId)
  if (busy) {
    try {
      await ElMessageBox.confirm(`当前正在登记「${form.name || form.idCardNo}」，助手示范会覆盖已填的人员与项目，是否继续？`,
        '覆盖当前登记', { type: 'warning', confirmButtonText: '覆盖', cancelButtonText: '取消' })
    } catch (e) { return }
    items.value = []
    selectedPkg.value = null
    cashPaid.value = 0
  }
  const id = incomingId
  if (id) {
    form.idTypeFlag = '01'
    form.idCardNo = id
    const p = fillIdCardFields(id)
    if (p && p.valid === false) errors.idCardNo = p.err
  }
  if (d.name) form.name = d.name
  if (d.phone) form.phone = d.phone
  delete errors.name; delete errors.idCardNo; delete errors.phone; delete errors.sexFlag
  if (d.pkgKeyword) pkgKeyword.value = d.pkgKeyword
  step.value = 1
  const bad = collectBad()
  if (bad.length) {
    ElMessage.warning('助手已填人员信息，但还有字段未通过：' + bad.map((k) => FIELD_LABEL[k] || k).join('、'))
    return
  }
  step.value = 2
  await loadPackages()
  const list = pkgCands.value || []
  const code = String(d.pkgCode || '')
  const kw = String(d.pkgKeyword || '')
  let hit = (code && list.find((x) => String(x.packageCode) === code))
    || list.find((x) => String(x.packageName || '').includes(kw))
  // 「商务A」这种库里没有的名字：退一步按字母/数字段找同类套餐（如 优选套餐A）
  if (!hit && kw) {
    const seg = (kw.match(/[A-Za-z0-9]{1,4}/g) || []).pop()
    if (seg) hit = list.find((x) => String(x.packageName || '').toUpperCase().includes(seg.toUpperCase()) && !x.sexBad)
  }
  if (hit) await pickPackage(hit)
  ElMessage.success(`已按助手示范填好人员信息${hit ? `，并带入套餐「${hit.packageName}」` : `；套餐库里没有叫「${kw || '-'}」的套餐，请在候选表点「带入」选一个`}，核对后点「下一步：收费」`)
}
/** 从其它界面跳过来时，读一次主框架存下的示范数据（按 at 去重，读完即删） */
let lastAssistantFillAt = 0
function applyAssistantFillOnce() {
  let raw = ''
  try { raw = sessionStorage.getItem('hms:assistant-fill') || '' } catch (e) { raw = '' }
  if (!raw) return
  let d = null
  try { d = JSON.parse(raw) } catch (e) { d = null }
  if (!d || d.act !== 'onsite-register') return
  if (lastAssistantFillAt && Number(d.at) === lastAssistantFillAt) return
  lastAssistantFillAt = Number(d.at) || 1
  try { sessionStorage.removeItem('hms:assistant-fill') } catch (e) { /* ignore */ }
  nextTick(() => { applyAssistantFill(d.payload).catch(() => {}) })
}
/** 已经停在本界面时，助手再点「照着做」直接生效，不必刷新 */
function onAssistantFill(e) {
  const d = e?.detail || {}
  if (d.act !== 'onsite-register') return
  if (Number(d.at) && Number(d.at) === lastAssistantFillAt) return
  lastAssistantFillAt = Number(d.at) || 1
  applyAssistantFill(d.payload).catch(() => {})
}
onMounted(() => window.addEventListener('hms:assistant-fill', onAssistantFill))
// keep-alive 缓存的页面再次被激活时，也要能接住助手刚发来的示范数据
onActivated(applyAssistantFillOnce)
function onKeydown(e) {
  if (e.key === 'F2') { e.preventDefault(); if (step.value === 2) pickerVisible.value = true }
  if (e.key === 'Escape') {
    if (pickerVisible.value) { pickerVisible.value = false; return }
    if (voiceOpen.value) closeVoice()
  }
}
onMounted(() => window.addEventListener('keydown', onKeydown))
// 选择器是整页替换视图：打开/窗口变化时重算高度，保证一屏排满不出现双层滚动条
watch(pickerVisible, (v) => { if (v) nextTick(measurePkv) })
const onPkvResize = () => { if (pickerVisible.value) measurePkv() }
onMounted(() => window.addEventListener('resize', onPkvResize))
/** 参数中心改了结算收费模式后即时切换，不必刷新页面 */
function onParamChanged(e) {
  if (e?.detail?.key === CHARGE_MODE_KEY) {
    const v = String(e.detail.value || '')
    if (v === 'BOTH' || v === 'SEPARATE') chargeMode.value = v
    // 切到「结算+收费」且还没填实收时，按应收预填，省得手工再输一遍
    if (v === 'BOTH' && !Number(cashPaid.value) && step.value === 3) cashPaid.value = totals.value.selfPay
  }
}
onMounted(() => window.addEventListener('hms:param-changed', onParamChanged))
onBeforeUnmount(() => {
  clearInterval(micTimer); stopCamera()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('hms:param-changed', onParamChanged)
  window.removeEventListener('resize', onPkvResize)
  window.removeEventListener('hms:assistant-fill', onAssistantFill)
})
</script>

<style scoped>
.reg2 {
  --accent: #0f766e; --accent-soft: #e9f6f4; --ok: #12936a; --danger: #dd4a3a;
  --ink: #1b2b3a; --ink-2: #33475b; --sub: #5b6e81; --muted: #8b9cae;
  --line: #e8eff5; --line-2: #dde6ee; --mono: ui-monospace, SFMono-Regular, Menlo, monospace;
  position: relative; min-width: 0; padding: 0 0 68px; background: #f4f7fa; color: var(--ink);
  font-size: 12.5px;
}
/* ============ 浏览全部项目：视图替换（整页切换，不弹窗） ============ */
.reg2.picker-on { padding-bottom: 0; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.pkv { display: flex; flex-direction: column; min-height: 0; background: #f4f7fa; }
.pkv-hd { display: flex; align-items: center; gap: 14px; padding: 8px 16px; background: #fff; border-bottom: 1px solid var(--line); flex: 0 0 auto; }
.pkv-back { height: 28px; padding: 0 12px; border: 1px solid var(--line-2); background: #fff; border-radius: 8px; color: var(--ink-2); font-size: 13px; cursor: pointer; }
.pkv-back:hover { border-color: #1d64b8; color: #1d64b8; background: #f6fbff; }
.pkv-title { font-size: 15px; font-weight: 700; color: var(--ink); }
.pkv-sum { margin-left: auto; font-size: 13px; color: var(--ink-2); white-space: nowrap; }
.pkv-sum b { color: #1d64b8; font-size: 15px; margin: 0 2px; font-variant-numeric: tabular-nums; }
.pkv-body { flex: 1 1 auto; min-height: 0; padding: 10px 16px 0; }
.pkv-ft { flex: 0 0 auto; display: flex; align-items: center; gap: 14px; padding: 9px 16px; background: #fff; border-top: 1px solid var(--line); }
.pkv-act { margin-left: auto; display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }
.pkv-act .btn { white-space: nowrap; flex: 0 0 auto; }
.pkv-act .btn.primary { background: #1d64b8; border-color: #1d64b8; color: #fff; }
.pkv-act .btn:disabled { opacity: .5; cursor: not-allowed; }
/* 顶部 */
.hd { display: flex; align-items: center; gap: 12px; padding: 9px 16px; background: #fff; border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 9px; min-width: 0; }
.logo { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center;
  box-shadow: 0 2px 6px rgba(15,58,112,.16); overflow: hidden; background: #fff; }
.logo img { width: 26px; height: 26px; display: block; }
.brand-txt h1 { margin: 0; font-size: 14.5px; font-weight: 600; }
.brand-txt h1 i { font-style: normal; font-size: 11.5px; color: var(--muted); font-weight: 400; margin-left: 3px; }
.hd-meta { font-size: 10.5px; color: var(--muted); margin-top: 1px; }
.hd-act { margin-left: auto; display: flex; gap: 6px; }
/* 按钮 */
.btn { height: 31px; padding: 0 11px; border-radius: 8px; border: 1px solid var(--line-2); background: #fff;
  color: var(--ink-2); font-size: 12px; display: inline-flex; align-items: center; gap: 5px; cursor: pointer; transition: .15s; }
.btn:hover { border-color: #b9d8d3; color: var(--accent); }
.btn.primary { border: 0; color: #fff; background: linear-gradient(180deg, #15887f, #0f766e); box-shadow: 0 5px 14px rgba(15,118,110,.2); font-weight: 600; }
.btn.primary:disabled, .btn:disabled { opacity: .55; cursor: not-allowed; }
.btn.sm { height: 27px; padding: 0 9px; font-size: 11.5px; }
.btn svg { width: 14px; height: 14px; }
/* 布局 */
.shell { display: grid; grid-template-columns: 78px minmax(0, 1fr) 356px; gap: 12px; padding: 12px 16px 0; align-items: start; }
.reg2[data-step="1"] .shell, .reg2[data-step="3"] .shell { grid-template-columns: 78px minmax(0, 1fr); }
.reg2[data-step="1"] .voice, .reg2[data-step="3"] .voice { display: none; }
/* 步骤条 */
.rail { position: sticky; top: 10px; display: flex; flex-direction: column; align-items: center; gap: 4px;
  background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 7px; }
.rail-step { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 9px 4px;
  border: 0; background: transparent; border-radius: 9px; color: var(--muted); font-size: 11.5px; cursor: pointer; }
.rail-step b { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: 11px;
  background: #eff4f8; color: #7b8c9d; }
.rail-step.on { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.rail-step.on b { background: var(--accent); color: #fff; }
.rail-step.done b { background: #d7f0ea; color: var(--ok); }
.rail-line { width: 1px; height: 14px; background: var(--line-2); }
/* 主区 */
.main { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.panel { display: flex; flex-direction: column; gap: 12px; }
.card { background: #fff; border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 1px 2px rgba(18,41,61,.03); overflow: hidden; }
.card-hd { display: flex; align-items: center; gap: 8px; padding: 11px 14px; border-bottom: 1px solid #eef3f7; }
.card-hd h2 { margin: 0; font-size: 13px; font-weight: 600; }
.card-hd .hint { font-size: 11px; color: var(--muted); }
.card-hd .right { margin-left: auto; }
.card-bd { padding: 13px 14px; }
.tag { display: inline-flex; align-items: center; height: 18px; padding: 0 6px; border-radius: 5px;
  background: #f1f5f9; color: #6b7f92; font-size: 10.5px; }
.tag.male { background: #eaf2ff; color: #3c6ea8; }
.tag.female { background: #fdeef3; color: #b0527a; }
.tag.warn { background: #fff5e6; color: #a8791b; }
.tag.ok { background: #e7f7f0; color: var(--ok); }
.tag.clickable { border: 0; font-family: inherit; cursor: pointer; gap: 3px; transition: .15s; }
.tag.clickable:hover { filter: brightness(.96); box-shadow: 0 0 0 2px rgba(15,118,110,.12); }
.tag.clickable svg { width: 11px; height: 11px; }
/* 顶部「现场拍照」 */
.shot-btn { gap: 5px; }
.shot-btn svg { width: 14px; height: 14px; }
.shot-btn.on { border-color: #bfe3da; background: #f1fbf8; color: var(--accent); }
.shot-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); display: inline-block; }
/* 摘要 */
.summary { display: flex; align-items: center; gap: 12px; padding: 11px 14px; background: #fff;
  border: 1px solid var(--line); border-radius: 12px; flex-wrap: wrap; }
.sum-av { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; flex: none;
  background: linear-gradient(150deg, #d9f0eb, #eaf7f4); color: var(--accent); font-size: 15px; font-weight: 700; }
.sum-id { min-width: 0; }
.sum-name { display: flex; align-items: center; gap: 6px; }
.sum-name .nm { font-size: 14px; font-weight: 600; }
.sum-meta { font-size: 11px; color: var(--muted); margin-top: 2px; }
.sum-meta i { font-style: normal; margin: 0 4px; color: #c8d4de; }
.sum-kv { display: flex; gap: 18px; margin-left: auto; padding-left: 14px; border-left: 1px solid var(--line); }
.sum-kv .kv { font-size: 10.5px; color: var(--muted); display: flex; flex-direction: column; gap: 1px; }
.sum-kv .kv b { font-size: 12px; color: var(--ink-2); font-weight: 500; }
.num { font-variant-numeric: tabular-nums; }
.sum-prog { width: 168px; flex: none; position: relative; margin-left: 14px; }
.prog-top { display: flex; justify-content: space-between; font-size: 10.5px; color: var(--muted); }
.prog-top b { color: var(--accent); font-size: 11.5px; }
.prog-bar { height: 5px; border-radius: 99px; background: #edf2f7; margin: 4px 0 5px; overflow: hidden; }
.prog-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #3ec2b4, #0f766e); transition: width .3s; }
.prog-btn { border: 0; background: transparent; color: var(--accent); font-size: 10.5px; padding: 0; cursor: pointer; }
.prog-pop { position: absolute; right: 0; top: calc(100% + 6px); z-index: 30; width: 220px; background: #fff;
  border: 1px solid var(--line-2); border-radius: 10px; box-shadow: 0 16px 34px rgba(18,41,61,.13); padding: 8px 10px; }
.prog-pop ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 3px; }
.prog-pop li { font-size: 11px; color: var(--sub); display: flex; gap: 4px; }
.prog-pop li.all { color: var(--ok); }
/* 人员区 */
/* 人员区：行式表单（标签在左、输入在右，一条一行，视线横向扫读） */
.frm-rows { display: flex; flex-direction: column; gap: 9px; }
.rf-line { display: grid; grid-template-columns: 58px 132px 64px minmax(0, 1fr) auto; gap: 8px; align-items: center; }
.rf-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 26px; }
.rf { display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 8px; align-items: center; min-width: 0; }
.rf .rl, .rf-line .rl { font-size: 11px; color: #7b8c9d; text-align: right; white-space: nowrap;
  display: inline-flex; align-items: center; justify-content: flex-end; gap: 2px; }
.rl .req { color: var(--danger); font-size: 10px; font-style: normal; line-height: 1; }
.rl .arch-b { font-style: normal; font-size: 9px; line-height: 1; color: #0f7b6c; background: #e8f5f1;
  border: 1px solid #cbe8e0; border-radius: 3px; padding: 1px 3px; transform: scale(.92); }
/* 登记上下文条（只读信息） */
.reg-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; margin-top: 11px;
  padding: 7px 10px; border-radius: 8px; background: #f6f9fc; border: 1px dashed #e3ecf4;
  font-size: 10.5px; color: var(--muted); }
.reg-meta b { font-weight: 500; color: var(--ink-2); font-size: 11.5px; margin-left: 5px; }
.reg-meta .sep { width: 1px; height: 11px; background: #e0e9f1; }
.grid { display: grid; gap: 10px 12px; }
.g3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.span2 { grid-column: span 2; }
.field { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.field > .lb { font-size: 10.5px; color: #7b8c9d; display: flex; align-items: center; gap: 3px; }
.lb .req { color: var(--danger); font-size: 10px; font-style: normal; line-height: 1; }
.lb .opt { color: #b1becb; font-size: 10px; }
.inp { height: 31px; border: 1px solid #dde6ee; border-radius: 8px; background: #fcfdfe; padding: 0 9px; width: 100%;
  outline: none; transition: .15s; font-size: 12.5px; color: var(--ink); font-family: inherit; }
.inp:focus { border-color: var(--accent); background: #fff; box-shadow: 0 0 0 3px rgba(15,118,110,.1); }
.inp[readonly] { background: #f4f7fa; color: #8c9cad; }
.inp.bad { border-color: var(--danger); background: #fffafa; }
select.inp { appearance: none; padding-right: 18px;
  background-image: linear-gradient(45deg, transparent 50%, #9fb0c0 50%), linear-gradient(135deg, #9fb0c0 50%, transparent 50%);
  background-position: calc(100% - 13px) 13px, calc(100% - 8px) 13px; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; }
.with-btn { display: flex; gap: 6px; }
.with-btn .btn { flex: none; }
.switch { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; color: #485b6f; height: 31px; cursor: pointer; }
.switch i { width: 30px; height: 17px; border-radius: 99px; background: #dde5ee; position: relative; transition: .18s; }
.switch i::after { content: ""; position: absolute; left: 2px; top: 2px; width: 13px; height: 13px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.18); transition: .18s; }
.switch.on i { background: var(--accent); }
.switch.on i::after { left: 15px; }
/* 影像小卡 */
.imgrow { display: flex; gap: 8px; margin-top: 11px; }
.imgchip { flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 7px; padding: 7px 9px;
  border: 1px dashed #d7e2ec; border-radius: 9px; background: #fcfdfe; cursor: pointer; transition: .15s; }
.imgchip:hover { border-color: #b9d8d3; }
.imgchip.done { border-style: solid; border-color: #cfe6e0; background: #f2fbf8; }
.imgchip svg { width: 16px; height: 16px; flex: none; opacity: .7; }
.chip-thumb { width: 30px; height: 22px; object-fit: cover; border-radius: 4px; flex: none; }
.imgchip .txt { min-width: 0; }
.imgchip b { display: block; font-size: 11px; color: var(--ink-2); font-weight: 500; white-space: nowrap; }
.imgchip span { display: block; font-size: 10px; color: #a4b3c2; white-space: nowrap; }
.imgchip.done span { color: var(--ok); }
.imgchip .mini-act { margin-left: auto; flex: none; font-size: 10.5px; color: var(--accent); padding: 2px 5px; border-radius: 5px; }
/* 人员信息版式：左边表单收紧、右边两张竖版照片（读卡照 / 现场照），照片区变高变窄 */
.person-bd { container-type: inline-size; }
.ptop { display: grid; grid-template-columns: minmax(0, 1fr) 272px; gap: 12px 16px; align-items: start; }
.ptop .frm-rows { min-width: 0; }
.ptop .rf-2 { gap: 12px 12px; grid-template-columns: repeat(2, minmax(0, 380px)); }
.ptop .imgrow { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 0; }
.ptop .imgchip { position: relative; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  height: 172px; padding: 12px 8px 38px; gap: 7px; }
.ptop .imgchip > svg { width: 30px; height: 30px; opacity: .5; }
.ptop .imgchip .chip-thumb { width: 100%; height: 58px; border-radius: 6px; }
.ptop .imgchip .txt { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.ptop .imgchip b { font-size: 11.5px; white-space: normal; line-height: 1.3; }
.ptop .imgchip .mini-act { position: absolute; left: 8px; right: 8px; bottom: 8px; margin: 0; padding: 3px 6px;
  border-radius: 7px; background: var(--accent-soft); text-align: center; }
.ptop .imgchip.done > svg { display: none; }
/* 证件号码不用拉满，读卡按钮与号码框连成一体（同一高度、无缝） */
.ptop .rf-line { grid-template-columns: 58px 132px 58px minmax(0, 380px); justify-content: start; }
.reg2.embedded .ptop .rf-line { grid-template-columns: 128px minmax(0, 380px); }
.ptop .idgroup { display: flex; align-items: stretch; min-width: 0; }
.ptop .idgroup .inp { border-top-right-radius: 0; border-bottom-right-radius: 0; border-right-color: #cfe0da; }
.ptop .idgroup .idbtn { flex: none; height: 31px; padding: 0 13px; border-radius: 0 8px 8px 0; font-size: 12px; gap: 4px; }
/* 抽屉再窄（<660）时照片落到表单下面 */
@container (max-width: 660px) {
  .ptop { grid-template-columns: minmax(0, 1fr); }
  .ptop .imgrow { grid-template-columns: repeat(2, minmax(0, 150px)); }
}
/* 表单区不够宽（960 屏放两张照片卡后只剩 ~390）时，「证件类型 + 证件号码/读卡」挤在一行会把号码框压到 40 多像素，
   读卡按钮还会盖住浮动标签。这里改成一行两项、自动换行，证件号码整组独占一行 */
@container (max-width: 780px) {
  .ptop .rf-line { grid-template-columns: 58px minmax(0, 1fr); row-gap: 8px; }
  .ptop .rf-line .idgroup { grid-column: 2 / span 1; }
  .ptop .idgroup .inp { min-width: 120px; }
}
.shake { animation: shake .5s ease; }
@keyframes shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-5px); } 40% { transform: translateX(5px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(3px); } }
/* 折叠 */
.fold { border-top: 1px dashed var(--line); margin-top: 12px; }
.fold-hd { display: flex; align-items: center; gap: 7px; padding: 8px 0 0; cursor: pointer; font-size: 11.5px; color: #5b6e81; user-select: none; }
.fold-hd .cnt { font-size: 10.5px; color: var(--muted); }
.fold-hd .arw { margin-left: auto; width: 6px; height: 6px; border-right: 1.4px solid #97a8b8; border-bottom: 1.4px solid #97a8b8;
  transform: rotate(45deg); transition: .2s; }
.fold.open .fold-hd .arw { transform: rotate(-135deg); }
.fold-body { max-height: 0; overflow: hidden; transition: max-height .3s ease; }
.fold.open .fold-body { max-height: 720px; }
/* 工作单位下拉展开时不要让折叠区把面板切掉 */
.fold.open:has(.uc-box.open) .fold-body { overflow: visible; max-height: none; }
.fold-body .inner { padding-top: 12px; }
/* 体检设置折叠 */
.acc-hd { display: flex; align-items: center; gap: 8px; padding: 11px 14px; cursor: pointer; user-select: none; }
.acc-hd h2 { margin: 0; font-size: 13px; font-weight: 600; }
.acc-hd .sm { font-size: 11px; color: var(--muted); }
.acc-hd .arw { margin-left: auto; width: 6px; height: 6px; border-right: 1.4px solid #97a8b8; border-bottom: 1.4px solid #97a8b8;
  transform: rotate(45deg); transition: .2s; }
.acc.open .arw { transform: rotate(-135deg); }
.acc-body { max-height: 0; overflow: hidden; transition: max-height .3s ease; }
.acc.open .acc-body { max-height: 520px; }
.acc-body .inner { padding: 12px 14px 14px; }
/* 套餐 */
.pkgband { display: flex; align-items: center; gap: 8px; padding: 11px 14px; border-bottom: 1px solid #eef3f7; }
.pkgband h2 { margin: 0; font-size: 13px; font-weight: 600; }
.pkgband .hint { font-size: 11px; color: var(--muted); }
.pkgband .right { margin-left: auto; display: flex; gap: 6px; }
.pkgbar { display: flex; gap: 8px; align-items: center; padding: 10px 14px 8px; flex-wrap: wrap; }
.pkg-search { flex: 1 1 230px; min-width: 190px; }
.chipfilter { display: flex; gap: 4px; flex-wrap: wrap; }
.chipfilter button { height: 26px; padding: 0 9px; border-radius: 99px; border: 1px solid var(--line-2); background: #fff;
  font-size: 11px; color: #5b6e81; cursor: pointer; }
.chipfilter button:hover { border-color: #b9d8d3; color: var(--accent); }
.chipfilter button.on { border-color: #a9d5ce; background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.pkg-sort { width: 112px; flex: none; }
.candwrap, .tblwrap { overflow-x: auto; border-top: 1px solid #eef3f7; border-bottom: 1px solid #eef3f7; }
.candtable { width: 100%; border-collapse: separate; border-spacing: 0; min-width: 620px; }
.candtable th { background: #f8fafc; color: #7c8d9e; font-weight: 500; font-size: 10.5px; text-align: left;
  padding: 7px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; }
.candtable td { padding: 7px 10px; border-bottom: 1px solid #f2f6fa; font-size: 12px; vertical-align: middle; }
.candtable tr:last-child td { border-bottom: 0; }
.candtable tr:hover td { background: #fbfdfe; }
.candtable tr.on td { background: #f4fbf9; }
.cnm { font-weight: 600; color: var(--ink); }
.csub { font-size: 10px; color: var(--muted); margin-top: 1px; }
/* 单位套餐：该单位合同里授权的套餐，恒排最前 + 角标 */
.unit-pkg-tag { display: inline-block; margin-left: 6px; padding: 0 5px; border-radius: 4px;
  font-size: 10px; font-weight: 500; line-height: 15px; color: #0f766e; background: #e6f6f2;
  border: 1px solid #bfe8df; vertical-align: 1px; }
.candtable tr.unit-pkg-row td { background: #fbfefd; }
.cf { font-size: 10.5px; color: #6b7f92; white-space: nowrap; }
.candtable .c { text-align: center; }
.candtable .r { text-align: right; }
.src { font-size: 10px; color: var(--muted); }
.sc { display: inline-flex; align-items: center; height: 17px; padding: 0 5px; border-radius: 5px; background: #eef4f8;
  color: #6b7f92; font-size: 10px; font-weight: 600; }
.sc.hi { background: #e7f7f0; color: var(--ok); }
.sc.dash { background: #f4f7fa; color: #9aabbb; }
.link-pick { border: 0; background: transparent; color: var(--accent); font-size: 11.5px; cursor: pointer; padding: 2px 4px; border-radius: 5px; }
.link-pick:hover { background: var(--accent-soft); }
.cand-empty, .emptybox { padding: 20px 12px; text-align: center; color: var(--muted); font-size: 11.5px; line-height: 1.7; }
.cand-empty b, .emptybox b { color: var(--accent); font-weight: 500; }
.candfoot { display: flex; align-items: center; gap: 8px; padding: 7px 14px; font-size: 10.5px; color: var(--muted); flex-wrap: wrap; }
.candfoot .tip { margin-left: auto; color: #a4b3c2; }
.selstrip { display: flex; align-items: center; gap: 10px; margin: 10px 14px 0; padding: 9px 11px;
  border: 1px solid #cbe7e1; border-radius: 9px; background: linear-gradient(120deg, #f3fbf9, #fff); }
.selstrip.empty { border-color: var(--line-2); background: #fbfcfd; }
.ss-ico { width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; background: #e9f6f4; color: var(--accent);
  font-size: 11px; font-weight: 600; flex: none; }
.selstrip.empty .ss-ico { background: #eff4f8; color: #8ea0b3; }
.ss-main { min-width: 0; }
.ss-name { font-size: 12.5px; font-weight: 600; }
.ss-meta { font-size: 10.5px; color: var(--muted); margin-top: 1px; }
.ss-right { margin-left: auto; display: flex; align-items: center; gap: 8px; flex: none; }
.ss-right b { font-size: 14px; color: var(--accent); font-variant-numeric: tabular-nums; }
.selstrip.empty .ss-right b { color: #8ea0b3; }
.addbar { display: flex; gap: 8px; align-items: center; padding: 10px 14px; flex-wrap: wrap; }
.item-search { flex: 1 1 300px; min-width: 200px; max-width: 520px; }
.addbar .tip { font-size: 10.5px; color: var(--muted); }
.itemtable { width: 100%; border-collapse: separate; border-spacing: 0; min-width: 660px; }
.itemtable th { background: #f8fafc; color: #7c8d9e; font-weight: 500; font-size: 10.5px; text-align: left;
  padding: 8px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; }
.itemtable td { padding: 7px 10px; border-bottom: 1px solid #f2f6fa; font-size: 12px; vertical-align: middle; }
.itemtable tr:last-child td { border-bottom: 0; }
.itemtable tr:hover td { background: #fbfdfe; }
.itemtable .pkg-row td { background: #f6fbfa; font-weight: 600; }
.itemtable .sub td { color: #7b8c9d; }
.itemtable .c { text-align: center; }
.itemtable .r { text-align: right; }
.itemtable th:nth-child(3) { min-width: 180px; }
/* 性别适配：不符的行/候选置灰并标红，套餐候选「带入」变灰 */
.itemtable tr.sex-bad td { background: #fff6f6; }
.itemtable tr.sex-bad td:first-child { box-shadow: inset 3px 0 0 #d64545; }
.sexbad-tag { margin-left: 6px; padding: 1px 5px; border-radius: 4px; font-size: 10px; font-weight: 500;
  color: #d64545; background: #fdecec; border: 1px solid #f7cdcd; vertical-align: 1px; }
.sexwarn { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 7px 10px; border-radius: 8px;
  background: #fff6f6; border: 1px solid #f7cdcd; color: #b23b3b; font-size: 11.5px; }
.sexwarn svg { flex: none; }
.sexwarn span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sexwarn .btn.sm { flex: none; height: 24px; padding: 0 10px; font-size: 11px; color: #b23b3b; border-color: #f0c1c1; background: #fff; }
.itemtable tr.sex-block td, .candtable tr.sex-block td { color: #b6bcc4; }
.candtable tr.sex-block .cnm { color: #b6bcc4; }
.link-pick.pick-off { color: #b6bcc4; }
.link-pick.pick-off:hover { background: #f5f6f8; }
.idx { color: var(--muted); font-variant-numeric: tabular-nums; }
.item-name { font-weight: 500; color: var(--ink-2); }
.item-sub { font-size: 10px; color: var(--muted); margin-top: 1px; }
.money { font-variant-numeric: tabular-nums; color: var(--ink-2); }
.money.b { font-weight: 600; color: var(--ink); }
.mini-inp { width: 62px; height: 26px; border: 1px solid #e2eaf1; border-radius: 6px; background: #fff; text-align: right;
  padding: 0 6px; font-size: 11.5px; outline: none; font-variant-numeric: tabular-nums; font-family: inherit; }
.mini-inp:focus { border-color: var(--accent); box-shadow: 0 0 0 2px rgba(15,118,110,.1); }
.mini-inp:disabled { background: #f5f8fa; color: #a4b3c2; }
.mini-sel { height: 26px; border: 1px solid #e2eaf1; border-radius: 6px; background: #fff; font-size: 11.5px; padding: 0 4px;
  outline: none; color: var(--ink-2); width: 100%; font-family: inherit; }
.link-del { color: #a9b8c6; font-size: 11.5px; padding: 2px 4px; border-radius: 5px; border: 0; background: transparent; cursor: pointer; }
/* 明细支付方：单位支付=青绿实底，个人支付=中性；套餐内/个人登记禁用 */
.mini-sel.pay-sel.unit { color: #0b6b61; border-color: #b6e0d9; background: #eefaf7; font-weight: 600; }
.mini-sel.pay-sel:disabled { color: #8494a4; background: #f5f8fa; }
.frow.payrow { font-size: 11.5px; color: #7b8794; padding: 3px 0; }
.frow.payrow b { font-size: 12.5px; }
.frow.payrow b.unit { color: #0b6b61; }
/* 定额结算：定额标准可改，超定额自付单独一行（费用行，不占检查项目） */
.frow.qrow { border-top: 1px dashed #dbe5ee; margin-top: 4px; padding-top: 7px; }
.frow.qrow .qinp { display: inline-flex; align-items: center; gap: 4px; color: #5b6e81; font-size: 12px; }
.frow.qrow .qinp b { color: #5b6e81; font-weight: 600; }
.frow.qrow .qinp input { width: 88px; text-align: right; }
.frow.payrow.over { color: #a8641a; }
.frow.payrow b.over { color: #b45309; }
.fee-tag { margin-left: 6px; padding: 1px 6px; border-radius: 999px; background: #fff4e5; color: #b45309; font-size: 10.5px; font-style: normal; }
.quota-note { line-height: 1.65; }
.link-del:hover { color: var(--danger); background: #fdf1ef; }
.totals { display: flex; align-items: center; gap: 12px; padding: 10px 14px; flex-wrap: wrap; background: #fbfdfe; }
.tot { font-size: 11px; color: var(--sub); display: flex; align-items: baseline; gap: 4px; }
.tot b { font-size: 13px; color: var(--ink); font-variant-numeric: tabular-nums; }
.tot b.disc { color: #0f8f63; }
.tot b.due { color: var(--accent); font-size: 15px; }
.tot-sep { width: 1px; height: 14px; background: var(--line-2); }
.totals .right { margin-left: auto; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.totals .tip { font-size: 10.5px; color: var(--muted); }
/* 收费 */
.fee { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; }
.feebox { border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; background: #fbfdfe; }
.feebox.mt10 { margin-top: 10px; }
.feebox h3 { margin: 0 0 5px; font-size: 11px; color: #7c8d9e; font-weight: 500; letter-spacing: .3px; }
.frow { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: #5b6e81; padding: 5px 0; gap: 8px; }
.frow b { color: var(--ink); font-variant-numeric: tabular-nums; font-weight: 600; }
.frow b.disc { color: #0f8f63; }
.frow .mini-inp { width: 92px; height: 28px; font-size: 12.5px; }
.frow.fnote { border-top: 1px dashed #dbe5ee; margin-top: 6px; padding-top: 7px; }
.frow.fnote .inp { width: 58%; height: 28px; font-size: 11.5px; }
.fdue { border-top: 1px dashed #dbe5ee; margin-top: 5px; padding-top: 9px; }
.fdue .lb { font-size: 11.5px; color: var(--ink-2); }
.fdue b { font-size: 21px; color: var(--accent); }
.paychips { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 4px; }
.paychips button { height: 28px; padding: 0 11px; border-radius: 7px; border: 1px solid var(--line-2); background: #fff;
  font-size: 11.5px; color: #5b6e81; cursor: pointer; }
.paychips button.on { border-color: #a9d5ce; background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.optrow { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #485b6f; padding: 6px 0; }
.optrow input { accent-color: #0f766e; width: 14px; height: 14px; }
.optrow .lb2 { margin-left: auto; font-size: 10.5px; color: var(--muted); }
.note { display: flex; gap: 7px; padding: 8px 10px; border-radius: 9px; font-size: 10.5px; line-height: 1.55; }
.note.blue { background: #eef4ff; color: #3c5a92; margin-top: 10px; }
.note.ok { background: #ecf8f1; color: #12805c; margin-top: 10px; }
/* 开票信息：浮动标签（标签压在输入框上边框线上，全站统一口径） */
.inv-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px 10px; margin-top: 10px; }
.inv-grid .fl { position: relative; display: block; min-width: 0; }
.inv-grid .fl.col2 { grid-column: 1 / -1; }
.inv-grid .fl .inp { height: 34px; padding: 0 9px; font-size: 12.5px; }
.inv-grid .fl > span {
  position: absolute; left: 9px; top: -6px; padding: 0 4px; background: #fbfdfe;
  font-size: 10.5px; line-height: 12px; color: #7c8d9e; pointer-events: none;
  transition: color .15s ease;
}
.inv-grid .fl:focus-within > span { color: var(--accent); }
/* 结算收费分开：模式标签用暖色提醒，避免被当成“已收款” */
.card-hd .tag.warn { background: #fff6e8; color: #a4690b; border-color: #f3ddb7; }
.note svg { width: 12px; height: 12px; flex: none; margin-top: 1px; }
.feeact { display: flex; gap: 8px; margin-top: 12px; }
.feeact .btn { flex: 1; justify-content: center; height: 34px; }
/* 语音助手 */
.voice { position: sticky; top: 10px; background: #fff; border: 1px solid var(--line); border-radius: 12px;
  display: flex; flex-direction: column; max-height: calc(100vh - 120px); overflow: hidden; }
.voice-hd { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #eef3f7; }
.voice-hd h2 { margin: 0; font-size: 12.5px; font-weight: 600; display: flex; align-items: center; gap: 6px; }
.voice-hd .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
.voice-hd .right { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.voice-hd .vclose { color: var(--accent); border-color: #bfe6e1; background: #f2fbf9; display: inline-flex; align-items: center; gap: 4px; }
.voice-hd .vclose svg { width: 11px; height: 11px; }
.voice-hd .vclose:hover { background: var(--accent-soft); border-color: var(--accent); }
.voice-bd { padding: 10px 12px; overflow: auto; display: flex; flex-direction: column; gap: 9px; }
.vcchat { height: 180px; overflow: auto; border: 1px solid var(--line); border-radius: 9px; background: #fafcfd;
  padding: 8px; display: flex; flex-direction: column; gap: 6px; flex: none; }
.bubble { max-width: 92%; font-size: 11.5px; line-height: 1.55; padding: 6px 9px; border-radius: 9px; background: #fff;
  border: 1px solid #e7eef5; color: var(--ink-2); }
.bubble .who { display: block; font-size: 9.5px; color: var(--muted); margin-bottom: 1px; }
.bubble.me { align-self: flex-end; background: #e9f6f4; border-color: #d3ece8; }
.chat-empty { margin: auto; text-align: center; color: #a4b3c2; font-size: 10.5px; line-height: 1.7; }
.chat-empty svg { width: 20px; height: 20px; opacity: .5; display: block; margin: 0 auto 4px; }
.microw { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.mic { height: 32px; padding: 0 12px; border: 0; border-radius: 8px; color: #fff; font-size: 11.5px; font-weight: 600;
  display: inline-flex; align-items: center; gap: 6px; background: linear-gradient(180deg, #15887f, #0f766e); cursor: pointer;
  box-shadow: 0 5px 14px rgba(15,118,110,.22); }
.mic.live { background: linear-gradient(180deg, #f4695a, #dd4a3a); box-shadow: 0 5px 14px rgba(221,74,58,.24); }
.mic svg { width: 13px; height: 13px; }
.waves { display: flex; align-items: flex-end; gap: 2px; height: 18px; opacity: 0; transition: .2s; }
.waves.on { opacity: 1; }
.waves i { width: 2px; border-radius: 2px; background: #5cc2b8; height: 5px; animation: wv .9s ease-in-out infinite; }
@keyframes wv { 0%,100% { height: 4px; } 50% { height: 16px; } }
.vctime { font-size: 10.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
.vctime b { color: var(--ink-2); }
.vctools { margin-left: auto; display: flex; gap: 5px; }
.voice-text textarea { height: auto; padding: 7px 9px; resize: vertical; }
.vt-act { display: flex; gap: 6px; margin-top: 6px; align-items: center; }
.vt-act span { font-size: 10px; color: #a4b3c2; }
.vchint { font-size: 10px; color: #a4b3c2; line-height: 1.55; }
.vchint code { font-family: var(--mono); font-size: 9.5px; background: #f3f6f9; border-radius: 4px; padding: 1px 3px; color: #7b8c9d; }
.rechead { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--sub); margin-top: 2px; }
.rechead b { font-size: 11.5px; color: var(--ink-2); }
.reclist { display: flex; flex-direction: column; gap: 7px; }
.recrow { border: 1px solid #e6eef4; border-radius: 9px; padding: 8px 9px; background: #fff; }
.recrow.pkg { border-color: #bfe3de; background: linear-gradient(150deg, #f3fbf9, #fff); }
.recrow .rt { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.recrow .nm { font-size: 12px; font-weight: 600; color: var(--ink); }
.recrow .ds { font-size: 10.5px; color: var(--muted); margin-top: 1px; }
.score { font-size: 9.5px; height: 17px; padding: 0 5px; border-radius: 5px; display: inline-flex; align-items: center;
  background: #e9f6f4; color: var(--accent); font-weight: 600; flex: none; }
.score.hi { background: #e7f7f0; color: var(--ok); }
.quote { margin-top: 5px; font-size: 10px; color: #7b8c9d; line-height: 1.5; background: #f7fafc;
  border-left: 2px solid #bfe3de; padding: 3px 6px; border-radius: 0 5px 5px 0; }
.recempty { border: 1px dashed #cfdde8; border-radius: 9px; padding: 20px 10px; text-align: center; color: #93a5b7;
  font-size: 11px; line-height: 1.7; }
.recempty b { color: var(--accent); font-weight: 500; }
.recact { display: flex; gap: 6px; }
.recact .btn { flex: 1; justify-content: center; height: 30px; font-size: 11.5px; }
/* 底部 */
.bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 45; display: flex; align-items: center; gap: 16px;
  padding: 9px 18px; background: rgba(255,255,255,.94); backdrop-filter: blur(12px);
  border-top: 1px solid var(--line); box-shadow: 0 -6px 18px rgba(18,41,61,.04); }
.bar-sum { display: flex; align-items: center; gap: 14px; min-width: 0; }
.bar-kv { font-size: 10.5px; color: var(--muted); line-height: 1.3; }
.bar-kv b { display: block; font-size: 13px; color: var(--ink); font-variant-numeric: tabular-nums; font-weight: 600; }
.bar-kv b.sm-b { font-size: 12.5px; }
.bar-kv.big b { font-size: 17px; color: var(--accent); }
.bar-kv.sep { border-left: 1px solid #e6edf4; padding-left: 14px; }
.bar-act { margin-left: auto; display: flex; gap: 8px; }
/* 弹窗内沿用 */
.mt8 { margin-top: 8px; }
.mb8 { margin-bottom: 8px; }
.tip { font-size: 12px; color: #627d98; }
.num-cell { color: #2563b8; font-variant-numeric: tabular-nums; }
.unit-pick-bar { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.unit-pick-bar .unit-pick-kw { width: min(320px, 46vw); }
/* 工作单位下拉（自绘面板）：输入框显示「单位名称｜合同名称」，点开可选具体合同 */
.unit-field .with-btn { align-items: center; }
.uc-box { position: relative; flex: 1 1 auto; min-width: 0; }
.uc-box .inp { padding-right: 46px; }
.uc-box .uc-x { position: absolute; right: 22px; top: 50%; transform: translateY(-50%);
  width: 16px; height: 16px; border: 0; border-radius: 50%; background: #e6edf4; color: #64748b;
  font-size: 10px; line-height: 1; cursor: pointer; }
.uc-box .uc-x:hover { background: #d6e0ea; color: #334155; }
.uc-box .uc-arrow { position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
  font-size: 10px; color: #9fb0c0; pointer-events: none; transition: .15s; }
.uc-box.open .uc-arrow { transform: translateY(-50%) rotate(180deg); }
.uc-box.open .inp { border-color: var(--accent); background: #fff; box-shadow: 0 0 0 3px rgba(15,118,110,.1); }
.uc-panel { position: absolute; z-index: 40; left: 0; top: calc(100% + 4px); width: min(680px, 86vw);
  background: #fff; border: 1px solid #dee7f0; border-radius: 10px;
  box-shadow: 0 12px 30px rgba(15,42,74,.16); overflow: hidden; }
.uc-hd { display: flex; justify-content: space-between; padding: 6px 12px; font-size: 11px; color: #8a9bb0;
  background: #f7fafd; border-bottom: 1px solid #eef4fa; }
.uc-list { max-height: 380px; overflow: auto; }
.uc-item { display: flex; align-items: center; gap: 12px; padding: 6px 18px 6px 12px; cursor: pointer; }
.uc-item + .uc-item { border-top: 1px solid #f2f6fa; }
.uc-item:hover { background: #f2fbf7; }
.uc-item.on { background: #ecfdf5; }
.uc-empty { padding: 14px 12px; font-size: 12px; color: #94a3b8; text-align: center; }
.uo-main { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.35; }
.uo-main b { font-weight: 600; color: #1f2d3d; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.uo-main b.unit-derived { font-weight: 500; color: #94a3b8; }
.uo-main i { font-style: normal; font-size: 12px; color: #7c8da3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.uo-meta { display: flex; align-items: center; gap: 10px; flex: none; font-size: 12px; color: #64748b; }
.uo-date { font-variant-numeric: tabular-nums; }
.unit-field :deep(.el-select-dropdown__item) { height: auto; line-height: normal; padding: 6px 12px; }
.unit-pick-count { margin-left: auto; font-size: 12px; color: #64748b; }
.unit-pick-table :deep(.unit-date) { font-variant-numeric: tabular-nums; color: #334155; }
.unit-pick-table :deep(.unit-derived) { color: #94a3b8; }
/* 状态列：圆点 + 文字，比 el-tag 更紧凑，窄屏也不会挤成一条 */
.unit-state { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; line-height: 20px; white-space: nowrap; }
.unit-state i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
.unit-state.on { color: #15803d; }
.unit-state.off { color: #94a3b8; }
.unit-pick-table :deep(.unit-row-picked) { background: #ecfdf5; }
.unit-pick-table :deep(.unit-row-picked:hover > td) { background: #d9f7ea !important; }
.unit-pick-foot { display: flex; align-items: center; justify-content: space-between; }
.unit-pick-tip { font-size: 12px; color: #8a9bb0; }
/* 弹窗长高收紧：标题/内容/底部三层留白压缩；内容区最高 92vh 内滚动，任何屏高都不溢出 */
:global(.unit-pick-dlg .el-dialog__header) { padding: 14px 20px 6px; margin-right: 0; }
:global(.unit-pick-dlg .el-dialog__title) { font-size: 17px; font-weight: 600; }
:global(.unit-pick-dlg .el-dialog__body) { padding: 4px 20px 10px; max-height: calc(96vh - 120px); overflow: auto; }
:global(.unit-pick-dlg .el-dialog__footer) { padding: 6px 20px 14px; }
.unit-picked { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px;
  color: #f56c6c; font-size: 18px; font-weight: 700; line-height: 1; }
.quick-unit-form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; padding: 12px;
  background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
/* 现场拍照弹窗：16:9 取景台 + 状态角标，底部一条动作栏不换行 */
.cam-stage { position: relative; aspect-ratio: 16 / 9; border-radius: 10px; overflow: hidden;
  background: radial-gradient(120% 120% at 50% 0%, #1e293b 0%, #0b1220 70%);
  display: grid; place-items: center; border: 1px solid #16233a; }
.cam-video { width: 100%; height: 100%; object-fit: cover; display: none; }
.cam-stage.live .cam-video { display: block; }
.cam-canvas { display: none; }
.cam-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 0 24px; text-align: center; color: #93a7bd; }
.cam-empty .cam-ico { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center;
  background: rgba(62,194,180,.12); color: #4fd1c5; }
.cam-empty .cam-ico svg { width: 26px; height: 26px; }
.cam-empty b { font-size: 13px; font-weight: 600; color: #cfe0ee; }
.cam-empty span { font-size: 11.5px; line-height: 1.6; }
.cam-still { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: #0b1220; }
.cam-thumb { position: absolute; left: 10px; bottom: 10px; width: 96px; height: 72px; object-fit: cover;
  border-radius: 6px; border: 2px solid rgba(255,255,255,.85); box-shadow: 0 4px 12px rgba(0,0,0,.45); }
.cam-badge { position: absolute; right: 10px; top: 10px; padding: 2px 9px; border-radius: 999px;
  font-size: 10.5px; color: #cfe0ee; background: rgba(15,23,42,.72); border: 1px solid rgba(255,255,255,.14); }
.cam-badge.ok { color: #0b3b36; background: #7ee6d8; border-color: #7ee6d8; }
.cam-foot { display: flex; align-items: center; gap: 14px; }
.cam-tip { flex: 1 1 auto; min-width: 0; font-size: 11.5px; color: #627d98; line-height: 1.5; }
.cam-acts { flex: none; display: flex; align-items: center; gap: 8px; }
.cam-acts .el-button + .el-button { margin-left: 0; }
/* 响应式 */
@media (max-width: 1440px) {
  .shell { grid-template-columns: 74px minmax(0, 1fr) 306px; }
}
/* 中等屏（1440 及以下）：语音助手移到主区下方，保证套餐表/项目表 8 列不挤 */
@media (max-width: 1500px) {
  .reg2[data-step="2"] .shell { grid-template-columns: 70px minmax(0, 1fr); }
  .reg2[data-step="2"] .voice { grid-column: 2; position: static; max-height: 460px; overflow: auto; }
}
@media (max-width: 1180px) {
  .shell, .reg2[data-step="1"] .shell, .reg2[data-step="3"] .shell { grid-template-columns: minmax(0, 1fr); padding: 10px 12px 0; }
  .rail { position: static; flex-direction: row; gap: 4px; padding: 6px; }
  .rail-step { flex-direction: row; gap: 5px; padding: 7px 10px; }
  .rail-line { display: none; }
  .voice { position: static; max-height: none; order: 2; }
  .reg2[data-step="1"] .voice, .reg2[data-step="3"] .voice { display: none; }
  .summary { gap: 10px; }
  .sum-kv { margin-left: 0; border-left: 0; padding-left: 0; width: 100%; border-top: 1px dashed var(--line-2); padding-top: 8px; gap: 24px; }
  .sum-prog { width: 100%; margin-left: 0; border-top: 1px dashed var(--line-2); padding-top: 8px; }
  .prog-pop { right: auto; left: 0; }
}
@media (max-width: 980px) {
  .rf-line { grid-template-columns: 58px 120px 64px minmax(0, 1fr) auto; }
  .g3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fee { grid-template-columns: 1fr; }
}
@media (max-width: 720px) {
  .imgrow { flex-direction: column; }
  .hd-act .btn { padding: 0 8px; }
}

/* ===== 排版精修 =====================================================
   1) 顶栏永远单行：品牌区可收缩、元信息省略号，按钮不换行
   2) 摘要 kv 在窄屏改成对齐栅格，值不再挤成竖排
   3) 人员表单在窄屏用 3 列填满（证件类型 + 证件号码并排），不空格子
   4) 底部动作条在窄屏收紧间距 */
.hd { flex-wrap: nowrap; gap: 10px; }
.brand { flex: 1 1 auto; min-width: 0; }
.brand-txt { min-width: 0; overflow: hidden; }
.brand-txt h1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hd-meta { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hd-act { flex: none; align-items: center; }
.hd-act .btn { white-space: nowrap; flex: none; }
.sum-kv { align-items: flex-start; }
.sum-kv .kv { min-width: 84px; }
.sum-kv .kv b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
/* 1080 以下：证件行收紧，号码让出宽度；基本信息两列保持 */
@media (max-width: 1080px) {
  .rf-line { grid-template-columns: 54px 112px 60px minmax(0, 1fr) auto; gap: 7px; }
}
@media (max-width: 980px) {
  .sum-kv { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 16px; }
  .sum-prog { border-top: 0; padding-top: 4px; margin-top: 0; }
  .sum-prog .prog-top { gap: 8px; }
  .g3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .grid { gap: 9px 10px; }
  .card-bd { padding: 12px; }
  .card-hd { padding: 10px 12px; }
}
/* 981–1180：摘要仍排一行，kv 靠右，不要整行铺开 */
@media (min-width: 981px) and (max-width: 1180px) {
  .sum-kv { width: auto; margin-left: auto; border-left: 1px solid var(--line); padding-left: 14px; border-top: 0; padding-top: 0; gap: 18px; }
  .sum-prog { width: 168px; margin-left: 14px; border-top: 0; padding-top: 0; }
  .prog-pop { right: 0; left: auto; }
}
@media (max-width: 760px) {
  .g3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .span2 { grid-column: span 2; }
  .rf-2 { grid-template-columns: 1fr; gap: 8px; }
  .rf-line { grid-template-columns: 58px minmax(0, 1fr); }
  .rf-line .btn { grid-column: 1 / -1; justify-content: center; }
}
@media (max-width: 560px) {
  .g3 { grid-template-columns: 1fr; }
  .span2 { grid-column: span 1; }
  .hd-meta { display: none; }
  .reg-meta .sep { display: none; }
}
@media (max-width: 900px) {
  .bar { padding: 8px 12px; gap: 12px; }
  .bar-sum { gap: 10px; }
  .bar-kv.big b { font-size: 15.5px; }
  .bar-kv.sep { padding-left: 10px; }
}

/* ============ 抽屉内嵌模式（在检管理1 · 现场登记抽屉） ============
   同一套三步流程，布局按原型 onsite-register-drawer.html 适配：
   顶部固定、步骤条横向吸顶、正文整页滚动、底部动作条贴抽屉底、语音助手改右侧浮层 */
.reg2.embedded {
  height: 100%; min-height: 0; display: flex; flex-direction: column; overflow: hidden; background: #f6f9fb;
  padding-bottom: 0;
}
.reg2.embedded .hd { position: static; flex: none; padding: 9px 14px; }
.reg2.embedded .hd-act .btn.on,
.reg2.embedded .hd-act .btn:active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
.reg2.embedded .shell {
  display: block; flex: 1; min-height: 0; overflow: auto; max-width: none; margin: 0;
  padding: 12px 16px 14px; grid-template-columns: none;
}
.reg2.embedded .rail {
  position: sticky; top: -12px; z-index: 6; flex-direction: row; align-items: stretch; gap: 6px;
  padding: 5px; margin: -12px -2px 11px; border-radius: 12px;
  background: rgba(255,255,255,.97); backdrop-filter: blur(8px); border: 1px solid var(--line);
}
.reg2.embedded .rail-step { flex: 1; flex-direction: row; justify-content: center; gap: 7px; padding: 8px 6px; font-size: 11.5px; }
.reg2.embedded .rail-step b { width: 19px; height: 19px; font-size: 10.5px; }
.reg2.embedded .rail-line { display: none; }
.reg2.embedded .main { gap: 11px; }
.reg2.embedded .summary { gap: 10px; }
.reg2.embedded .sum-kv { gap: 14px; }
.reg2.embedded .sum-prog { min-width: 158px; }
/* 语音助手：抽屉右侧浮层，从顶栏下方开始，顶栏的开关始终可点 */
.reg2.embedded .voice {
  position: fixed; top: 53px; right: 0; bottom: 0; width: 392px; max-width: 96vw; z-index: 80;
  max-height: none; border-radius: 0; border: 0; border-left: 1px solid var(--line);
  box-shadow: -24px 0 48px rgba(12,30,44,.18); display: none;
}
.reg2.embedded.voice-on .voice { display: flex; }
/* 抽屉够宽（≥1200 视口）时把正文让出来；窄抽屉里改成纯浮层，正文不再被挤变形 */
@media (min-width: 1200px) {
  .reg2.embedded.voice-on .shell { padding-right: 410px; }
  .reg2.embedded.voice-on .bar { padding-right: 412px; }
}
/* 底部动作条：贴抽屉底，不再 fixed 到浏览器窗口 */
.reg2.embedded .bar {
  position: relative; left: auto; right: auto; bottom: auto; flex: none; z-index: 8;
  padding: 9px 16px; box-shadow: 0 -4px 14px rgba(18,41,61,.05);
}

/* ============ 抽屉收窄到原来 2/3（约 61vw）后的排版 ============
   窄抽屉里不再留左侧标签列：标签直接压在输入框边框线上（同「现场登记3」原型），
   装饰器的浮动标签在该容器里统一关掉，避免和静态标签重复 */
.reg2.embedded .hd { flex-wrap: wrap; gap: 8px; }
.reg2.embedded .hd-act { flex-wrap: wrap; justify-content: flex-end; row-gap: 6px; }
.reg2.embedded .rf, .reg2.embedded .rf-line, .reg2.embedded .field { position: relative; }
.reg2.embedded :deep(.nff-lb) { display: none !important; }
.reg2.embedded .rf { grid-template-columns: minmax(0, 1fr); gap: 0; }
.reg2.embedded .rf-line { grid-template-columns: 128px minmax(0, 1fr) auto; gap: 8px; }
/* 标签压边框线（开关这类没边框的字段仍保持标签在上） */
.reg2.embedded .rf > .rl,
.reg2.embedded .rf-line > .rl,
.reg2.embedded .field:not(:has(> .switch)) > .lb {
  position: absolute; left: 9px; top: 0; transform: translateY(-50%); z-index: 3;
  visibility: visible !important;
  margin: 0; padding: 1px 5px; border-radius: 3px; background: #fff;
  font-size: 10.5px; font-weight: 600; line-height: 1.55; color: var(--accent);
  white-space: nowrap; max-width: calc(100% - 18px); overflow: hidden; text-overflow: ellipsis;
  pointer-events: none;
}
.reg2.embedded .grid.g3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.reg2.embedded .grid.g3 .span2 { grid-column: span 2; }
/* 证件行两个标签各自压在自己那格上（第二格跟着证件类型 128px + 8px 间距走） */
.reg2.embedded .rf-line > .rl ~ .rl { left: 145px; }
.reg2.embedded .summary { padding: 10px 12px; }
.reg2.embedded .sum-kv { gap: 16px; }

/* ---------------- 查询人员项目弹窗 ---------------- */
.pi-hd { padding-right: 24px; }
.pi-hd-row { display: flex; align-items: center; gap: 8px; }
.pi-hd-title { font-size: 16px; font-weight: 700; color: #1f2d3d; }
.pi-hd-sub { margin-top: 4px; font-size: 12.5px; line-height: 1.6; color: #5b7a99; }
.pi-hd-sub b { color: #1f2d3d; }

.pi-person { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; padding: 10px 12px; margin-bottom: 10px;
  background: linear-gradient(180deg, #f7fbff, #fbfdff); border: 1px solid #e2ecf6; border-radius: 8px; }
.pi-face { flex: 0 0 38px; width: 38px; height: 38px; border-radius: 50%; display: flex; align-items: center;
  justify-content: center; font-size: 16px; font-weight: 700; color: #fff;
  background: linear-gradient(135deg, #2f9e8f, #1f7fd1); }
.pi-fields { flex: 1 1 calc(100% - 50px); min-width: 0; }
.pi-name { font-size: 14px; color: #1f2d3d; }
.pi-name b { font-size: 15px; }
.pi-dot { margin: 0 4px; color: #b6c6d6; }
.pi-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 0; margin-top: 3px; font-size: 12px; color: #627d98; }
.pi-meta > span { white-space: nowrap; }
.pi-meta b { color: #1f2d3d; font-variant-numeric: tabular-nums; }
.pi-sep { width: 1px; height: 11px; margin: 0 6px; background: #d7e3ef; }
.pi-tools { flex: 1 1 100%; display: flex; align-items: center; gap: 8px; min-width: 0; }
.pi-tools :deep(.el-input) { flex: 1 1 auto; min-width: 0; }
.pi-tools :deep(.el-checkbox) { flex: 0 0 auto; margin-right: 0; }
.pi-tools :deep(.el-checkbox__label) { font-size: 12px; white-space: nowrap; }

.pi-alert { margin-bottom: 8px; }
.pi-combo { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
.pi-combo-name { font-weight: 600; color: #1f2d3d; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pi-tag { flex: 0 0 auto; }
.pi-code { flex: 0 0 auto; font-size: 11px; color: #9aabbb; font-family: ui-monospace, Menlo, Consolas, monospace; }
.pi-times { color: #2563b8; font-variant-numeric: tabular-nums; }
.pi-peno { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; color: #45596b; }

.pi-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.pi-sum { font-size: 13px; color: #45596b; }
.pi-sum b { color: #1f2d3d; }
.pi-amt { color: #d4380d !important; font-size: 15px; font-variant-numeric: tabular-nums; }
.pi-hint-txt { margin-left: 6px; font-size: 12px; color: #9aabbb; }
/* 窄屏（笔记本半屏 / 小窗口）时人员信息条与工具行改为两行，避免文字被挤成竖排 */
@media (max-width: 900px) {
  .pi-person { flex-wrap: wrap; align-items: flex-start; }
  .pi-fields { flex: 1 1 calc(100% - 50px); }
  .pi-tools { flex: 1 1 100%; }
}
</style>

<style>
/* 现场拍照弹窗 teleport 到 body，scoped 命中不到，这几条走全局 */
.camera-dlg { max-width: calc(100vw - 32px); }
.camera-dlg .el-dialog__header { padding: 16px 20px 10px; margin-right: 0; }
.camera-dlg .el-dialog__body { padding: 0 20px; }
.camera-dlg .el-dialog__footer { padding: 12px 20px 16px; border-top: 1px solid #eef3f7; margin-top: 12px; }
/* 「查询人员项目」弹窗：宽度随窗口收，表格与信息条一律不许溢出到框外 */
.el-dialog.person-items-dlg { max-width: calc(100vw - 16px); padding: 0; }
.person-items-dlg .el-dialog__body { padding: 10px 14px 0; overflow-x: hidden; max-height: calc(100vh - 190px); overflow-y: auto; }
.person-items-dlg .el-dialog__header { padding: 16px 20px 8px; margin-right: 0; }
.person-items-dlg .el-dialog__footer { padding: 10px 14px 14px; border-top: 1px solid #eef3f7; margin-top: 8px; }
.person-items-dlg .el-table { width: 100%; }
/* 行高收紧：名称与编码同一行，一屏能多显示五六行 */
.person-items-dlg .el-table td.el-table__cell { padding: 4px 0; }
.person-items-dlg .el-table .cell { line-height: 1.45; }
</style>


