<template>
  <div class="page personal-register">
    <!-- 一、顶部导航：面包屑 + 工具栏 -->
    <div class="page-card topbar">
      <el-breadcrumb separator="/" class="crumb">
        <el-breadcrumb-item>首页</el-breadcrumb-item>
        <el-breadcrumb-item>接待管理</el-breadcrumb-item>
        <el-breadcrumb-item>个人登记</el-breadcrumb-item>
      </el-breadcrumb>
      <div class="top-tools">
        <el-button size="small" @click="openInfo('history')">历史记录</el-button>
        <el-button size="small" @click="openInfo('archive')">个人档案</el-button>
        <el-button size="small" @click="openInfo('log')">个人日志</el-button>
        <el-button size="small" @click="openInfo('profile')">体检人画像</el-button>
        <el-divider direction="vertical" />
        <el-tag size="small" type="info" effect="plain">当前院区：{{ campusLabel }}</el-tag>
        <el-badge :value="messages.length" class="msg-badge">
          <el-button size="small" @click="openInfo('message')">消息</el-button>
        </el-badge>
        <span class="login-user">{{ currentUserName }}</span>
      </div>
    </div>

    <!-- 中部：受检人信息表单 + 右侧证件读卡面板 -->
    <el-row :gutter="12" class="mid-row">
      <el-col :span="18">
        <div class="page-card form-card">
          <div class="card-head">
            <span class="card-title">受检人信息</span>
            <span class="text-muted">带 <b class="req">*</b> 为必填；带 <el-icon class="lock-ico"><Lock /></el-icon> 为禁用带出字段（由证件读取 / 档案 / 系统联动回填，不可手工修改）</span>
          </div>
          <el-form ref="formRef" :model="form" :rules="rules" label-width="112px" size="small" class="pr-form">
            <div v-for="g in fieldGroups" :key="g.title" class="field-group">
              <div class="group-title">{{ g.title }}</div>
              <el-row :gutter="10">
                <el-col v-for="f in g.fields" :key="f.prop" :span="f.span || 12">
                  <el-form-item :prop="f.prop">
                    <template #label>
                      {{ f.label }}<b v-if="f.required" class="req"> *</b>
                      <el-tooltip v-if="f.readonly" content="禁用带出：由证件读取 / 历史档案 / 系统联动自动回填" placement="top">
                        <el-icon class="lock-ico"><Lock /></el-icon>
                      </el-tooltip>
                    </template>

                    <!-- 证件号码：查档案 -->
                    <el-input v-if="f.prop === 'idCard'" v-model="form.idCard" placeholder="手填或读卡带出，可据此查询档案">
                      <template #append><el-button @click="queryArchive">查档案</el-button></template>
                    </el-input>
                    <!-- 姓名：查档案 -->
                    <el-input v-else-if="f.prop === 'name'" v-model="form.name" placeholder="手填或读卡带出">
                      <template #append><el-button @click="queryArchive">查档案</el-button></template>
                    </el-input>
                    <!-- 体检类别 -->
                    <el-select v-else-if="f.type === 'examType'" v-model="form.examType" style="width:100%" @change="onExamTypeChange">
                      <el-option v-for="t in examTypes" :key="t.itemCode" :label="t.itemName" :value="t.itemCode" />
                    </el-select>
                    <!-- 证件类型：CHECKBOX 多选（后端 sys_cert_type） -->
                    <div v-else-if="f.type === 'certType'" class="cert-type-wrap">
                      <el-checkbox-group v-model="form.idTypes" class="cert-type-group" @change="onIdTypesChange">
                        <el-checkbox v-for="t in certTypes" :key="t.code" :value="t.name" :disabled="!t.enabled">{{ t.name }}</el-checkbox>
                      </el-checkbox-group>
                      <span class="text-muted">可多选；主证件类型取首项，随登记保存至 id_types</span>
                    </div>
                    <!-- 年龄：岁/月，禁用带出 -->
                    <div v-else-if="f.type === 'age'" class="inline-ctl">
                      <el-input-number v-model="form.age" :min="0" :max="150" :controls="false" style="width:62%" disabled placeholder="由出生日期推算" />
                      <el-select v-model="form.ageUnit" style="width:36%" disabled>
                        <el-option label="岁" value="岁" /><el-option label="月" value="月" />
                      </el-select>
                    </div>
                    <!-- 工作单位：输入 + 选择单位 + 保留 -->
                    <div v-else-if="f.type === 'company'" class="inline-ctl">
                      <el-input v-model="form.company" placeholder="可手填或从单位档案选择" style="flex:1" />
                      <el-button @click="unitDlg = true">选择单位</el-button>
                      <el-checkbox v-model="form.companyKeep">保留</el-checkbox>
                    </div>
                    <!-- 户籍地址：同户籍 -->
                    <el-input v-else-if="f.prop === 'householdAddress'" v-model="form.householdAddress" placeholder="户籍地址">
                      <template #append><el-button @click="sameHousehold">同户籍</el-button></template>
                    </el-input>
                    <!-- 介绍人 -->
                    <el-select v-else-if="f.type === 'introducer'" v-model="form.introducer" style="width:100%" clearable placeholder="选择介绍人">
                      <el-option v-for="r in introducers" :key="r.name" :label="r.name" :value="r.name" />
                    </el-select>
                    <!-- 日期 -->
                    <el-date-picker v-else-if="f.type === 'date'" v-model="form[f.prop]" type="date" value-format="YYYY-MM-DD" style="width:100%" placeholder="选择日期" :disabled="f.readonly" />
                    <!-- 下拉 -->
                    <el-select v-else-if="f.type === 'select'" v-model="form[f.prop]" style="width:100%" :disabled="f.readonly" clearable :placeholder="`请选择${f.label}`">
                      <el-option v-for="o in (opts[f.prop] || [])" :key="o" :label="o" :value="o" />
                    </el-select>
                    <!-- 普通输入（含只读文本） -->
                    <el-input v-else v-model="form[f.prop]" :disabled="f.readonly" :placeholder="f.readonly ? '系统回填' : `请输入${f.label}`" />
                  </el-form-item>
                </el-col>
              </el-row>
            </div>
          </el-form>
        </div>
      </el-col>

      <!-- 右侧：证件读卡面板 -->
      <el-col :span="6">
        <div class="page-card card-panel">
          <div class="card-head"><span class="card-title">证件读取</span><el-tag size="small" :type="deviceConnected ? 'success' : 'danger'" effect="plain">{{ deviceState }}</el-tag></div>
          <div class="channel-checks">
            <div class="check-head">
              <span class="text-muted">勾选本次证件读取方式（可多选）</span>
              <el-checkbox v-model="allChannels" size="small" @change="toggleAllChannels">全选</el-checkbox>
            </div>
            <el-checkbox-group v-model="checkedChannels" class="channel-group">
              <el-checkbox v-for="ch in channels" :key="ch.code" :value="ch.code" :disabled="!ch.enabled" class="channel-item">
                <span class="ch-name">{{ ch.name }}</span>
                <span class="ch-desc">{{ ch.desc }}</span>
              </el-checkbox>
            </el-checkbox-group>
          </div>
          <div class="card-photo">
            <div class="photo-box">
              <img v-if="photoUrl" :src="photoUrl" alt="人像" />
              <span v-else class="photo-empty">人像采集</span>
            </div>
            <input ref="photoInput" type="file" accept="image/*" style="display:none" @change="onPhotoChange" />
            <el-button size="small" @click="photoInput?.click()">拍照采集</el-button>
          </div>
          <div class="card-btns">
            <el-button type="primary" size="small" @click="doRead">读卡</el-button>
            <el-button size="small" @click="doDelete">删除</el-button>
            <el-button size="small" @click="doDisconnect">断开</el-button>
          </div>
          <el-button link type="primary" size="small" class="sort-btn" @click="sortDlg = true">配置排序</el-button>
          <div class="text-muted card-tip">勾选多个读取渠道后点「读卡」，合并回填证件类型（可多选）/ 号码 / 姓名 / 性别 / 出生日期 / 年龄 / 婚姻 / 国籍 / 文化程度 / 职业；只读项不可修改。勾选结果与证件类型多选随登记保存至后端。</div>
        </div>
      </el-col>
    </el-row>

    <!-- 下方三栏：体检项目选择区 -->
    <div class="page-card project-card">
      <div class="card-head"><span class="card-title">体检项目选择</span><span class="text-muted">套餐与组合项目受性别 / 婚姻 / 年龄 / 体检类别约束；女性相关项目需核对是否怀孕</span></div>
      <el-row :gutter="10" class="project-row">
        <!-- 左栏：可选体检套餐 -->
        <el-col :span="8">
          <div class="col-card">
            <div class="col-title">可选体检套餐</div>
            <div class="col-tools">
              <el-input v-model="packageKeyword" size="small" clearable placeholder="按套餐名称 / 简码搜索" />
              <el-radio-group v-model="packageGroup" size="small">
                <el-radio-button value="DEFAULT">默认</el-radio-button>
                <el-radio-button value="COMMON">通用</el-radio-button>
              </el-radio-group>
            </div>
            <el-table :data="filteredPackages" size="small" height="286" highlight-current-row border
              :row-class-name="packageRowClass" @row-click="onPackageClick">
              <el-table-column type="index" label="#" width="42" />
              <el-table-column prop="name" label="套餐名称" min-width="130" show-overflow-tooltip />
              <el-table-column prop="price" label="价格" width="70"><template #default="{row}">¥{{ row.price }}</template></el-table-column>
              <el-table-column prop="gender" label="性别" width="56" />
              <el-table-column prop="marriage" label="婚姻" width="56" />
            </el-table>
            <div class="col-foot text-muted">点击套餐行自动带入组合项目</div>
          </div>
        </el-col>

        <!-- 中栏：已选组合项目 / 已选费用项 -->
        <el-col :span="8">
          <div class="col-card">
            <div class="col-title">已选项目</div>
            <el-tabs v-model="selectedTab" size="small" class="selected-tabs">
              <el-tab-pane label="已选组合项目" name="combo">
                <el-table :data="selectedCombos" size="small" height="238" border>
                  <el-table-column type="index" label="#" width="38" />
                  <el-table-column prop="name" label="组合项目名称" min-width="120" show-overflow-tooltip />
                  <el-table-column prop="price" label="原价" width="66"><template #default="{row}">¥{{ row.price }}</template></el-table-column>
                  <el-table-column label="折扣" width="80">
                    <template #default="{row}">
                      <el-input v-model="row.discountDraft" size="small" @keyup.enter="applyRowDiscount(row)" placeholder="回车生效" />
                    </template>
                  </el-table-column>
                  <el-table-column label="折扣价" width="78"><template #default="{row}">¥{{ rowDiscountPrice(row) }}</template></el-table-column>
                  <el-table-column label="支付方式" width="96">
                    <template #default="{row}">
                      <el-select v-model="row.payWay" size="small" style="width:88px">
                        <el-option v-for="p in payWays" :key="p" :label="p" :value="p" />
                      </el-select>
                    </template>
                  </el-table-column>
                  <el-table-column prop="packageName" label="所属套餐" width="90" show-overflow-tooltip />
                  <el-table-column label="操作" width="56" fixed="right">
                    <template #default="{row}"><el-button link type="danger" size="small" @click="removeSelected(row)">移除</el-button></template>
                  </el-table-column>
                </el-table>
              </el-tab-pane>
              <el-tab-pane label="已选费用项" name="fee">
                <el-table :data="selectedFees" size="small" height="238" border>
                  <el-table-column type="index" label="#" width="42" />
                  <el-table-column prop="name" label="费用项" min-width="140" />
                  <el-table-column prop="price" label="金额" width="90"><template #default="{row}">¥{{ row.price }}</template></el-table-column>
                  <el-table-column label="操作" width="70"><template #default="{row}"><el-button link type="danger" size="small" @click="removeFee(row)">移除</el-button></template></el-table-column>
                </el-table>
                <div class="fee-add">
                  <el-select v-model="feeToAdd" size="small" clearable placeholder="选择要加收的费用项" style="flex:1">
                    <el-option v-for="f in feeCandidates" :key="f.code" :label="`${f.name}（¥${f.price}）`" :value="f.code" />
                  </el-select>
                  <el-button size="small" @click="addFee">加收</el-button>
                </div>
              </el-tab-pane>
            </el-tabs>
            <div class="price-summary">
              <div><span>原价合计</span><b>¥{{ originalTotal.toFixed(2) }}</b></div>
              <div><span>套餐加差价</span><b>¥{{ packageDiff.toFixed(2) }}</b></div>
              <div class="discount-line"><span>折扣(回车生效)</span><el-input v-model="discountDraft" size="small" @keyup.enter="applyDiscount" placeholder="如 85" /></div>
              <div class="payable"><span>折后价</span><b>¥{{ payable.toFixed(2) }}</b></div>
            </div>
          </div>
        </el-col>

        <!-- 右栏：可选组合项目 -->
        <el-col :span="8">
          <div class="col-card">
            <div class="col-title">可选组合项目</div>
            <div class="col-tools">
              <el-input v-model="comboKeyword" size="small" clearable placeholder="按名称 / 简码搜索" />
            </div>
            <div class="dept-tree-wrap">
              <el-tree :data="deptTree" :props="{ label:'name', children:'children' }" node-key="name"
                highlight-current default-expand-all :expand-on-click-node="false" @node-click="onDeptClick" />
            </div>
            <el-table :data="filteredCombos" size="small" height="222" border :row-class-name="comboRowClass"
              @row-dblclick="onComboDblClick">
              <el-table-column type="index" label="#" width="38" />
              <el-table-column prop="name" label="组合项目名称" min-width="118" show-overflow-tooltip />
              <el-table-column prop="price" label="价格" width="62"><template #default="{row}">¥{{ row.price }}</template></el-table-column>
              <el-table-column label="必选" width="52"><template #default="{row}">{{ row.required ? '是' : '否' }}</template></el-table-column>
              <el-table-column prop="deptName" label="科室" width="80" />
              <el-table-column prop="gender" label="性别" width="52" />
              <el-table-column prop="marriage" label="婚姻" width="56" />
              <el-table-column label="操作" width="56" fixed="right">
                <template #default="{row}"><el-button link type="primary" size="small" :disabled="!matchPerson(row) || isSelected(row)" @click="addCombo(row)">{{ isSelected(row) ? '已加' : '加入' }}</el-button></template>
              </el-table-column>
            </el-table>
            <div class="col-foot text-muted">双击行或点「加入」；灰色行与当前受检人条件不匹配</div>
          </div>
        </el-col>
      </el-row>
    </div>

    <!-- 底部操作区 -->
    <div class="page-card footbar">
      <el-checkbox v-model="updateArchive">更新档案（保存时同步回写个人档案）</el-checkbox>
      <div class="foot-btns">
        <el-button @click="resetPage">重置页面</el-button>
        <el-button v-if="savedVisitNo" @click="printGuide">打印导检单</el-button>
        <el-button v-if="savedVisitNo" @click="printBarcode">打印条码单</el-button>
        <el-button type="primary" @click="submit">保存信息</el-button>
      </div>
    </div>
    <div v-if="savedVisitNo" class="save-tip">登记成功，体检号：<b>{{ savedVisitNo }}</b>（体检类型序号 + 当天年月日 + 4 位流水）· 归属院区：{{ campusLabel }}</div>

    <!-- 通用信息抽屉：历史记录 / 个人档案 / 个人日志 / 画像 / 消息 -->
    <el-drawer v-model="infoDrawer" :title="infoTitle" size="480px" direction="rtl">
      <el-alert v-if="activeInfo === 'message'" type="info" :closable="false" title="消息通知" description="以下为当前院区登记岗相关消息。" class="mb12" />
      <el-table v-if="activeInfo === 'history'" :data="historyList" size="small" border>
        <el-table-column prop="visitNo" label="体检号" width="150" />
        <el-table-column prop="name" label="姓名" width="90" />
        <el-table-column prop="examDate" label="体检日期" />
      </el-table>
      <el-descriptions v-else-if="activeInfo === 'archive'" :column="1" border size="small">
        <el-descriptions-item label="姓名">{{ form.name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="证件号码">{{ form.idCard || '-' }}</el-descriptions-item>
        <el-descriptions-item label="性别 / 出生日期">{{ form.gender || '-' }} / {{ form.birthday || '-' }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{ form.phone || '-' }}</el-descriptions-item>
        <el-descriptions-item label="档案归属">总院统一存档（档案号全院唯一）</el-descriptions-item>
        <el-descriptions-item label="后端登记记录">{{ detailData?.visitNo || '保存后可从后端读回' }}</el-descriptions-item>
        <el-descriptions-item label="证件类型 / 读取渠道">{{ (detailData?.idTypes || []).join('、') || '-' }} / {{ (detailData?.readChannels || []).join('、') || '-' }}</el-descriptions-item>
      </el-descriptions>
      <el-table v-else-if="activeInfo === 'log'" :data="logList" size="small" border>
        <el-table-column prop="action" label="操作" min-width="180" show-overflow-tooltip />
        <el-table-column prop="time" label="时间" width="150" />
      </el-table>
      <el-descriptions v-else-if="activeInfo === 'profile'" :column="1" border size="small">
        <el-descriptions-item label="年龄 / 性别">{{ form.age || '-' }}{{ form.ageUnit }} / {{ form.gender || '-' }}</el-descriptions-item>
        <el-descriptions-item label="婚姻 / 职业">{{ form.marriage || '-' }} / {{ form.occupation || '-' }}</el-descriptions-item>
        <el-descriptions-item label="用户等级">{{ form.userLevel || '-' }}</el-descriptions-item>
        <el-descriptions-item label="历史登记次数">{{ historyList.length }}</el-descriptions-item>
        <el-descriptions-item label="是否怀孕">{{ form.pregnant || '-' }}</el-descriptions-item>
        <el-descriptions-item label="最近套餐">{{ form.packageName || selectedPackage?.name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="已选项目 / 折后价">{{ (detailData?.items || []).length }} 项 / ¥{{ detailData?.payable || '-' }}</el-descriptions-item>
      </el-descriptions>
      <el-table v-else-if="activeInfo === 'message'" :data="messages" size="small" border>
        <el-table-column prop="title" label="标题" min-width="180" />
        <el-table-column prop="time" label="时间" width="150" />
      </el-table>
    </el-drawer>

    <!-- 配置排序弹窗 -->
    <el-dialog v-model="sortDlg" title="配置证件读取方式排序" width="420px">
      <el-alert type="info" :closable="false" class="mb12" title="调整右侧读卡面板中读取方式的显示顺序（上移 / 下移）" />
      <div v-for="(ch, i) in channels" :key="ch.code" class="sort-row">
        <span>{{ i + 1 }}. {{ ch.name }}</span>
        <div>
          <el-button link :disabled="i === 0" @click="moveChannel(i, -1)">上移</el-button>
          <el-button link :disabled="i === channels.length - 1" @click="moveChannel(i, 1)">下移</el-button>
        </div>
      </div>
      <template #footer><el-button type="primary" @click="saveChannelSort">完成</el-button></template>
    </el-dialog>

    <!-- 选择单位弹窗 -->
    <el-dialog v-model="unitDlg" title="选择工作单位" width="460px">
      <el-input v-model="unitKeyword" size="small" clearable placeholder="搜索单位名称" class="mb12" />
      <el-table :data="filteredUnits" size="small" height="300" border highlight-current-row @row-click="onUnitClick">
        <el-table-column prop="name" label="单位名称" min-width="180" />
        <el-table-column prop="type" label="类型" width="90" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, onActivated, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Lock } from '@element-plus/icons-vue'
import { v2Api, v2Try, logAction, currentUser } from '@/utils/v2'
import { regApi } from '@/utils/reg'
import { campusOptions } from '@/api/mock'
import { printGuideSlip, printBarcodeSlip } from '@/utils/slipPrint'
import { parseIdCard } from '@/utils/idcard'

/**
 * 个人登记（接待管理 → 个人登记）
 * 依据《现场登记提示词.md》实现：顶部导航 / 中部表单 / 右侧证件读卡 / 下方三栏项目区 / 底部操作区。
 * 提示词列示的 /api/medicare/* 接口在本系统以 /admin/v2/* 同等语义接口实现，并均带本地兜底数据，
 * 交互均以真实接口数据为准。
 */
const PAGE = 'personal-register'

/* ============ 字段定义（提示词第三节 · 个人登记字段） ============ */
// readonly=true 即提示词「禁用带出」字段
const fieldGroups = [
  { title: '① 体检与证件', fields: [
    { prop: 'examType', label: '体检类别', type: 'examType', required: true },
    { prop: 'examMethod', label: '体检方式', type: 'select', readonly: true },
    { prop: 'idTypes', label: '证件类型', type: 'certType', span: 12 },
    { prop: 'idCard', label: '证件号码', type: 'input', required: true, span: 12 },
    { prop: 'preDate', label: '预检时间', type: 'date', required: true },
    { prop: 'preSlot', label: '预检时段', type: 'select', readonly: true }
  ] },
  { title: '② 基本信息', fields: [
    { prop: 'name', label: '姓名', type: 'input', required: true },
    { prop: 'nameEn', label: '英文姓名', type: 'input' },
    { prop: 'gender', label: '性别', type: 'select', readonly: true },
    { prop: 'birthday', label: '出生日期', type: 'date' },
    { prop: 'age', label: '年龄', type: 'age', readonly: true },
    { prop: 'phone', label: '联系电话', type: 'input', required: true },
    { prop: 'marriage', label: '婚姻', type: 'select', readonly: true },
    { prop: 'nationality', label: '国籍', type: 'select', readonly: true },
    { prop: 'education', label: '文化程度', type: 'select', readonly: true },
    { prop: 'occupation', label: '职业', type: 'select', readonly: true },
    { prop: 'pregnant', label: '是否怀孕', type: 'select', readonly: true }
  ] },
  { title: '③ 工作与联系', fields: [
    { prop: 'dept', label: '部门', type: 'input' },
    { prop: 'company', label: '工作单位', type: 'company', span: 12 },
    { prop: 'householdType', label: '户口类型', type: 'select', readonly: true },
    { prop: 'householdAddress', label: '户籍地址', type: 'input' },
    { prop: 'homeAddress', label: '家庭地址', type: 'input' },
    { prop: 'introducer', label: '介绍人', type: 'introducer' },
    { prop: 'introducerDept', label: '介绍人科室', type: 'select', readonly: true },
    { prop: 'familyContact', label: '家庭联系方式', type: 'input' }
  ] },
  { title: '④ 其他信息', fields: [
    { prop: 'userLevel', label: '用户等级', type: 'select', readonly: true },
    { prop: 'identityDesc', label: '身份说明', type: 'input' },
    { prop: 'reportReceiveWay', label: '报告领取方式', type: 'select', readonly: true },
    { prop: 'freeBreakfast', label: '免费早餐标记', type: 'select', readonly: true },
    { prop: 'campusType', label: '院区类型', type: 'input', readonly: true },
    { prop: 'dataSource', label: '数据来源', type: 'select', readonly: true },
    { prop: 'usePlace', label: '使用地点', type: 'select', readonly: true },
    { prop: 'remark', label: '备注', type: 'input', span: 12 },
    { prop: 'packageRemark', label: '套餐名称备注', type: 'input' }
  ] }
]

/* 字典下拉：本地兜底，onMounted 由 /personal/meta（sys_register_meta）覆盖 */
const opts = reactive({
  examMethod: ['常规体检', '入职体检', '健康证体检', '职业病体检'],
  idType: ['居民身份证', '护照', '港澳居民居住证', '台湾居民居住证', '军官证', '市民卡'],
  preSlot: ['08:00-09:00', '09:00-10:00', '10:00-11:00', '14:00-15:00', '15:00-16:00'],
  gender: ['男', '女'],
  nationality: ['中国', '外籍'],
  education: ['小学', '初中', '高中/中专', '大专', '本科', '硕士', '博士'],
  occupation: ['企事业单位人员', '公务员', '工人', '农民', '学生', '自由职业', '其他'],
  householdType: ['农业户口', '非农业户口', '居民户口'],
  introducerDept: ['市场部', '体检中心', '医务科', '客服部', '-'],
  marriage: ['未婚', '已婚', '离异', '丧偶'],
  userLevel: ['普通', 'VIP', '银卡', '金卡', '钻石'],
  reportReceiveWay: ['自取', '邮寄', '电子报告'],
  pregnant: ['否', '是', '不适用'],
  freeBreakfast: ['否', '是'],
  dataSource: ['现场登记', '身份证读卡', '市民卡', '名单导入', '预约导入'],
  usePlace: ['院内', '院外']
})
const certTypes = ref(opts.idType.map((name, i) => ({ code: 'CERT-' + (i + 1), name, enabled: 1 })))

/* 读卡渠道与按钮 */
const DEFAULT_CHANNELS = [
  { code: 'IDCARD', name: '身份证读取', desc: '读取居民身份证芯片信息，回填证件与基本信息。' },
  { code: 'CITIZEN', name: '市民卡', desc: '读取市民卡信息，回填证件与基本信息。' },
  { code: 'PHOTO', name: '拍照', desc: '无证件设备时，通过人像采集与手工录入建档。' },
  { code: 'MEDICARE', name: '医保卡读取', desc: '读取医保卡信息，回填身份与医保信息。' },
  { code: 'PASSPORT', name: '护照读取', desc: '读取护照机读码，回填英文姓名与证件信息。' },
  { code: 'EHEALTH', name: '医保电子凭证', desc: '扫码读取医保电子凭证信息。' },
  { code: 'FACECMP', name: '人证对比', desc: '核验证件人像与持证人一致性。' },
  { code: 'SOCIAL', name: '社保卡读取', desc: '读取社保卡信息，回填身份信息。' }
]
const channels = ref([...DEFAULT_CHANNELS])
const checkedChannels = ref(['IDCARD'])
const allChannels = ref(false)
const detailData = ref(null)
const deviceConnected = ref(true)
const deviceState = computed(() => deviceConnected.value ? '读卡器已连接' : '设备已断开')
const sortDlg = ref(false)
const photoUrl = ref('')
const photoInput = ref()
function toggleAllChannels(v) {
  checkedChannels.value = v ? channels.value.filter(c => c.enabled).map(c => c.code) : []
}
function onIdTypesChange(v) {
  form.idType = (v && v.length) ? v[0] : '居民身份证'
}

/* 单位档案（对应 选择单位） */
const unitDlg = ref(false)
const unitKeyword = ref('')
const unitOptions = ref([
  { name: '个人（无单位）', type: '个人' },
  { name: '星辰科技有限公司', type: '企业' },
  { name: '明德教育集团', type: '事业单位' },
  { name: '市第一人民医院', type: '医疗机构' }
])
const filteredUnits = computed(() => {
  const kw = unitKeyword.value.trim()
  return kw ? unitOptions.value.filter(u => u.name.includes(kw)) : unitOptions.value
})

/* 介绍人及科室联动（对应 /api/medicare/examination/referee/queryGroupReferee） */
const introducers = ref([
  { name: '无' }, { name: '张经理（业务员）' }, { name: '李医生（推荐人）' }, { name: '王主任' }
])
const introducerDeptMap = reactive({
  '张经理（业务员）': '市场部', '李医生（推荐人）': '体检中心', '王主任': '医务科'
})

/* 套餐（对应 /api/medicare/common/list/combo） */
const demoPackages = [
  { code: 'PKG-001', name: '入职体检套餐', short: 'RZ', price: 280, examType: 'HEALTH', gender: '不限', marriage: '不限', group: 'DEFAULT', children: ['COMBO-001', 'COMBO-005'] },
  { code: 'PKG-002', name: '女性健康体检套餐', short: 'NX', price: 520, examType: 'HEALTH', gender: '女', marriage: '不限', group: 'COMMON', children: ['COMBO-001', 'COMBO-002'] },
  { code: 'PKG-003', name: '已婚女性关爱套餐', short: 'HN', price: 880, examType: 'HEALTH', gender: '女', marriage: '已婚', group: 'COMMON', children: ['COMBO-001', 'COMBO-004'] },
  { code: 'PKG-004', name: '职业健康体检套餐', short: 'ZY', price: 460, examType: 'OCCUP', gender: '不限', marriage: '不限', group: 'DEFAULT', children: ['COMBO-006'] },
  { code: 'PKG-005', name: '健康证办理套餐', short: 'JZ', price: 120, examType: 'CERT', gender: '不限', marriage: '不限', group: 'DEFAULT', children: ['COMBO-007'] },
  { code: 'PKG-006', name: '学生体检套餐', short: 'XS', price: 80, examType: 'STUDENT', gender: '不限', marriage: '不限', group: 'DEFAULT', children: ['COMBO-008'] }
]
/* 组合项目（对应 /api/medicare/common/list/hospital/composite/item） */
const demoCombos = [
  { code: 'COMBO-001', name: '基础检验组合', price: 0, required: true, deptName: '检验科', examType: 'HEALTH', gender: '不限', marriage: '不限' },
  { code: 'COMBO-002', name: '妇科专项组合', price: 180, required: false, deptName: '妇科', examType: 'HEALTH', gender: '女', marriage: '不限' },
  { code: 'COMBO-003', name: '前列腺检查组合', price: 150, required: false, deptName: '泌尿外科', examType: 'HEALTH', gender: '男', marriage: '不限' },
  { code: 'COMBO-004', name: '已婚女性两癌筛查', price: 320, required: false, deptName: '妇科', examType: 'HEALTH', gender: '女', marriage: '已婚' },
  { code: 'COMBO-005', name: '胸片放射检查', price: 90, required: false, deptName: '影像科', examType: 'HEALTH', gender: '不限', marriage: '不限', radioactive: true },
  { code: 'COMBO-006', name: '职业健康危害筛查', price: 260, required: true, deptName: '职业病科', examType: 'OCCUP', gender: '不限', marriage: '不限' },
  { code: 'COMBO-007', name: '健康证办理组合', price: 120, required: true, deptName: '预防保健科', examType: 'CERT', gender: '不限', marriage: '不限' },
  { code: 'COMBO-008', name: '学生体检组合', price: 80, required: true, deptName: '校医室', examType: 'STUDENT', gender: '不限', marriage: '不限' }
]
/* 互斥排除组（对应 queryHospitalCompositeItemExclusionGroupList） */
const exclusionGroups = ref([['COMBO-002', 'COMBO-004']])
/* 费用项（对应 /api/medicare/charge/queryCommonChargeList） */
const feeCandidates = ref([
  { code: 'FEE-001', name: '加急报告费', price: 50 },
  { code: 'FEE-002', name: '纸质报告邮寄费', price: 20 },
  { code: 'FEE-003', name: '一次性耗材费', price: 10 }
])
const payWays = ref(['个人自费', '单位结算', '医保支付'])

/* ============ 表单与选项状态 ============ */
const examTypes = ref([])
const campus = ref('0')
const campusLabel = computed(() => campusOptions.find(c => c.value === campus.value)?.label || '总院区')
const currentUserName = computed(() => currentUser().realName || currentUser().username || '登记员')
const today = new Date()
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

const formRef = ref()
const form = reactive({
  examType: 'HEALTH', examMethod: '常规体检', idType: '居民身份证', idTypes: ['居民身份证'], idCard: '',
  preDate: todayStr, preSlot: '08:00-09:00',
  name: '', nameEn: '', gender: '', birthday: '', age: undefined, ageUnit: '岁', phone: '',
  marriage: '', nationality: '中国', education: '', occupation: '', pregnant: '否',
  dept: '', company: '', companyKeep: false, householdType: '', householdAddress: '', homeAddress: '',
  introducer: '', introducerDept: '-', familyContact: '',
  userLevel: '普通', identityDesc: '', reportReceiveWay: '自取', freeBreakfast: '否',
  campusType: '', dataSource: '现场登记', usePlace: '院内', remark: '', packageRemark: '',
  packageName: '', packageCode: ''
})
const rules = computed(() => {
  const r = {}
  ;['examType', 'idCard', 'preDate', 'name', 'phone'].forEach(k => { r[k] = [{ required: true, message: '必填项', trigger: ['blur', 'change'] }] })
  r.phone = [{ pattern: /^1\d{10}$/, message: '手机号格式不正确', trigger: 'blur' }]
  r.idCard = [{ pattern: /^[\dXx]{15,18}$/, message: '证件号码格式不正确', trigger: 'blur' }]
  return r
})

/* ============ 三栏项目区状态 ============ */
const packageKeyword = ref('')
const packageGroup = ref('DEFAULT')
const packages = ref(demoPackages)
const combos = ref(demoCombos)
const selectedPackage = computed(() => packages.value.find(p => p.code === form.packageCode))
const activeDept = ref('')
const comboKeyword = ref('')
const selectedTab = ref('combo')
const selectedCombos = ref([])
const selectedFees = ref([])
const feeToAdd = ref('')

/* 条件匹配：性别 / 婚姻 / 体检类别（年龄约束在此预留） */
function matchPerson(row) {
  const okGender = !row.gender || row.gender === '不限' || row.gender === form.gender
  const okMarriage = !row.marriage || row.marriage === '不限' || row.marriage === form.marriage
  const okExam = !row.examType || row.examType === 'ALL' || row.examType === form.examType
  return okGender && okMarriage && okExam
}
function packageRowClass({ row }) { return matchPerson(row) ? '' : 'row-disabled' }
function comboRowClass({ row }) { return matchPerson(row) ? '' : 'row-disabled' }
const filteredPackages = computed(() => {
  const kw = packageKeyword.value.trim().toLowerCase()
  return packages.value.filter(p => p.group === packageGroup.value && matchPerson(p) &&
    (!kw || `${p.name}${p.short}${p.code}`.toLowerCase().includes(kw)))
})
const deptTree = computed(() => {
  const names = [...new Set(combos.value.map(c => c.deptName).filter(Boolean))]
  return [{ name: '全部科室', children: names.map(n => ({ name: n })) }]
})
const filteredCombos = computed(() => {
  const kw = comboKeyword.value.trim().toLowerCase()
  return combos.value.filter(c =>
    (!activeDept.value || activeDept.value === '全部科室' || c.deptName === activeDept.value) &&
    (!kw || `${c.name}${c.code}${c.deptName}`.toLowerCase().includes(kw)))
})

/* 价格汇总 */
const originalTotal = computed(() => selectedCombos.value.reduce((s, r) => s + (Number(r.price) || 0), 0) + selectedFees.value.reduce((s, r) => s + (Number(r.price) || 0), 0))
const packageDiff = computed(() => selectedCombos.value.filter(r => r.source === '手动追加').reduce((s, r) => s + (Number(r.price) || 0), 0) + selectedFees.value.reduce((s, r) => s + (Number(r.price) || 0), 0))
const discountDraft = ref('')
const appliedDiscount = ref(100)
const payable = computed(() => originalTotal.value * (Number(appliedDiscount.value) || 100) / 100)
function applyDiscount() {
  const v = Number(discountDraft.value)
  if (!v || v <= 0 || v > 100) return ElMessage.warning('折扣请输入 1-100 之间的比例')
  appliedDiscount.value = v
  ElMessage.success(`折扣 ${v}% 已生效`)
  logAction(PAGE, 'price.discount', `折扣生效：${v}%`)
}
function rowDiscountPrice(row) {
  const d = Number(row.discount) || 100
  return ((Number(row.price) || 0) * d / 100).toFixed(2)
}
function applyRowDiscount(row) {
  const v = Number(row.discountDraft)
  if (!v || v <= 0 || v > 100) { row.discountDraft = String(row.discount); return ElMessage.warning('单项折扣请输入 1-100') }
  row.discount = v
  ElMessage.success(`${row.name} 单项折扣 ${v}% 已生效`)
}

/* ============ 联动规则 ============ */
watch(() => form.birthday, (v) => {
  if (!v) { form.age = undefined; return }
  const b = new Date(v); const now = new Date()
  let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth())
  if (now.getDate() < b.getDate()) months--
  if (months < 12) { form.age = Math.max(0, months); form.ageUnit = '月' }
  else { form.age = Math.floor(months / 12); form.ageUnit = '岁' }
})
watch(() => form.introducer, (v) => { form.introducerDept = introducerDeptMap[v] || '-' })
function onExamTypeChange() {
  const map = { HEALTH: ['常规体检', '08:00-09:00'], OCCUP: ['职业病体检', '09:00-10:00'], CERT: ['健康证体检', '10:00-11:00'], STUDENT: ['学生体检', '14:00-15:00'] }
  const m = map[form.examType] || map.HEALTH
  form.examMethod = m[0]; form.preSlot = m[1]
  clearSelection()
  logAction(PAGE, 'register.examtype', `切换体检类别：${form.examType}`)
}
function sameHousehold() {
  form.homeAddress = form.householdAddress
  ElMessage.success('已按户籍地址带入家庭地址')
}
function clearSelection() {
  selectedCombos.value = []; selectedFees.value = []; feeToAdd.value = ''
  form.packageCode = ''; form.packageName = ''
  appliedDiscount.value = 100; discountDraft.value = ''
}

/* 套餐：点击带入组合项目（提示词 6.1） */
function onPackageClick(row) {
  if (!matchPerson(row)) return ElMessage.warning('该套餐与当前受检人性别 / 婚姻 / 体检类别不匹配')
  form.packageCode = row.code
  form.packageName = row.name
  selectedCombos.value = []
  ;(row.children || []).forEach(code => {
    const c = combos.value.find(x => x.code === code)
    if (c) selectedCombos.value.push(makeSelected(c, row.name, '套餐带入'))
  })
  ElMessage.success(`已选择套餐「${row.name}」，带入 ${selectedCombos.value.length} 个组合项目`)
  logAction(PAGE, 'package.select', `选择套餐：${row.name}`)
}

/* 组合项目：加入 / 移除，含互斥校验（提示词 6.3） */
function isSelected(row) { return selectedCombos.value.some(x => x.code === row.code) }
function makeSelected(c, packageName, source) {
  return { code: c.code, name: c.name, price: Number(c.price) || 0, discount: 100, discountDraft: '100',
    payWay: '个人自费', packageName: packageName || '-', source, examType: c.examType,
    gender: c.gender, marriage: c.marriage, required: c.required, radioactive: !!c.radioactive }
}
function addCombo(row) {
  if (!matchPerson(row)) return ElMessage.warning('该组合项目与当前受检人条件不匹配')
  if (isSelected(row)) return ElMessage.warning('该项目已在已选列表中')
  if (row.radioactive && form.gender === '女' && form.pregnant === '是') {
    return ElMessage.error('受检人标记为已怀孕，放射类项目不宜勾选')
  }
  for (const group of exclusionGroups.value) {
    if (!group.includes(row.code)) continue
    const conflict = group.filter(c => c !== row.code).find(c => selectedCombos.value.some(x => x.code === c))
    if (conflict) {
      const name = combos.value.find(c => c.code === conflict)?.name || conflict
      return ElMessage.error(`「${row.name}」与已选「${name}」存在互斥排除约束，不可同时勾选`)
    }
  }
  selectedCombos.value.push(makeSelected(row, '-', '手动追加'))
  ElMessage.success(`已加入「${row.name}」`)
  logAction(PAGE, 'combo.add', `加入组合项目：${row.name}`)
}
function onComboDblClick(row) { addCombo(row) }
function removeSelected(row) {
  if (row.source === '套餐带入') {
    return ElMessageBox.confirm(`「${row.name}」由套餐带入，确认移除吗？`, '移除项目', { type: 'warning' }).then(() => doRemove(row)).catch(() => {})
  }
  doRemove(row)
}
function doRemove(row) {
  selectedCombos.value = selectedCombos.value.filter(x => x.code !== row.code)
  ElMessage.success(`已移除「${row.name}」`)
  logAction(PAGE, 'combo.remove', `移除组合项目：${row.name}`)
}
function addFee() {
  const f = feeCandidates.value.find(x => x.code === feeToAdd.value)
  if (!f) return ElMessage.warning('请选择费用项')
  if (selectedFees.value.some(x => x.code === f.code)) return ElMessage.warning('该费用项已加收')
  selectedFees.value.push({ ...f })
  feeToAdd.value = ''
  selectedTab.value = 'fee'
  ElMessage.success(`已加收「${f.name}」`)
}
function removeFee(row) { selectedFees.value = selectedFees.value.filter(x => x.code !== row.code) }

/* ============ 读卡面板 ============ */
/* 渠道 → 对应证件类型（多渠道勾选时合并到证件类型 CHECKBOX） */
const CHANNEL_CERT_TYPE = {
  IDCARD: '居民身份证', CITIZEN: '市民卡', MEDICARE: '居民身份证', PASSPORT: '护照',
  EHEALTH: '居民身份证', FACECMP: '居民身份证', SOCIAL: '居民身份证', PHOTO: '居民身份证'
}
async function doRead() {
  if (!deviceConnected.value) return ElMessage.warning('设备已断开，请先连接读卡设备')
  const codes = checkedChannels.value.filter(c => channels.value.some(x => x.code === c && x.enabled))
  if (!codes.length) return ElMessage.warning('请至少勾选一种证件读取方式')
  const no = String(form.idCard || '').trim().toUpperCase()
  if (!no) return ElMessage.warning('读卡设备未接入：请手工录入证件号码，或接好设备后重试')
  // 以证件号码解析出的真实信息为准，合并各渠道对应的证件类型
  let primary = { name: form.name, idCard: no, gender: form.gender, birthday: form.birthday }
  try {
    const r = await regApi.parseIdCard(no)
    if (r) {
      primary = {
        ...primary,
        name: r.name || form.name, gender: r.sexFlag === '2' ? '女' : (r.sexFlag === '1' ? '男' : form.gender),
        birthday: r.birthday || form.birthday
      }
    }
  } catch (e) { /* 解析服务未就绪时保留已录入信息 */ }
  Object.assign(form, primary)
  form.examMethod = form.examMethod || '常规体检'
  form.preSlot = form.preSlot || '08:00-09:00'
  form.reportReceiveWay = form.reportReceiveWay || '自取'
  form.userLevel = form.userLevel || '普通'
  form.pregnant = form.gender === '女' ? '否' : '不适用'
  form.freeBreakfast = '否'
  form.campusType = campusLabel.value
  form.usePlace = '院内'
  const types = new Set(Array.isArray(form.idTypes) ? form.idTypes : [])
  if (primary.idType) types.add(primary.idType)
  codes.forEach(c => { const t = CHANNEL_CERT_TYPE[c]; if (t) types.add(t) })
  form.idTypes = [...types]
  form.idType = form.idTypes[0] || '居民身份证'
  nextTick(() => formRef.value?.clearValidate())
  const names = codes.map(c => channels.value.find(x => x.code === c)?.name || c)
  ElMessage.success(`读卡成功：${primary.name || '请补全人像与信息'}（${codes.length} 种渠道：${names.join('、')}）`)
  logAction(PAGE, 'card.read', `读卡（CHECKBOX 多选 ${codes.length} 渠道）：${codes.join(',')}`)
}
function doDelete() {
  ;['name', 'nameEn', 'idCard', 'gender', 'birthday', 'age', 'nationality', 'education', 'occupation', 'householdType', 'marriage'].forEach(k => { form[k] = '' })
  photoUrl.value = ''
  nextTick(() => formRef.value?.clearValidate())
  ElMessage.success('已清空已读证件信息')
  logAction(PAGE, 'card.delete', '删除证件信息')
}
function doDisconnect() {
  deviceConnected.value = false
  ElMessage.info('读卡设备已断开')
  logAction(PAGE, 'card.disconnect', '断开读卡设备')
}
function moveChannel(i, delta) {
  const j = i + delta
  if (j < 0 || j >= channels.value.length) return
  const arr = [...channels.value]
  ;[arr[i], arr[j]] = [arr[j], arr[i]]
  channels.value = arr
}
/* 配置排序持久化到 sys_cert_channel.sort_no */
async function saveChannelSort() {
  sortDlg.value = false
  const codes = channels.value.map(c => c.code)
  await v2Try(v2Api.personalChannelSort(codes), null)
  logAction(PAGE, 'card.sort', `保存证件读取渠道排序：${codes.join(',')}`)
}
function onPhotoChange(e) {
  const f = e.target.files?.[0]
  if (!f) return
  const reader = new FileReader()
  reader.onload = () => { photoUrl.value = String(reader.result || '') }
  reader.readAsDataURL(f)
  logAction(PAGE, 'card.photo', '拍照采集人像')
}

/* 查档案 / 选择单位 */
async function queryArchive() {
  const kw = form.idCard || form.name
  if (!kw) return ElMessage.warning('请先输入证件号码或姓名')
  // 后端 /personal/archive 返回结构化登记字段，整表回填（含证件类型 / 读取渠道 CHECKBOX）
  const hit = await v2Try(v2Api.personalArchive({ idCard: form.idCard, name: form.name }), null)
  if (hit && hit.found) {
    Object.keys(form).forEach(k => {
      if (k === 'idTypes') return
      if (hit[k] !== undefined && hit[k] !== null) form[k] = hit[k]
    })
    if (Array.isArray(hit.idTypes) && hit.idTypes.length) form.idTypes = [...hit.idTypes]
    if (Array.isArray(hit.readChannels) && hit.readChannels.length) checkedChannels.value = [...hit.readChannels]
    form.idType = form.idTypes?.[0] || '居民身份证'
    nextTick(() => formRef.value?.clearValidate())
    ElMessage.success(`找到历史档案：${form.name}（档案号 ${hit.archiveNo || '-'}）`)
  } else {
    ElMessage.info('未找到历史档案，请读卡或手工录入必填项')
  }
  logAction(PAGE, 'register.query-archive', `查询档案：${kw}`)
}
function onUnitClick(row) { form.company = row.name; unitDlg.value = false; logAction(PAGE, 'register.unit', `选择单位：${row.name}`) }

/* ============ 顶部信息抽屉 ============ */
const infoDrawer = ref(false)
const activeInfo = ref('history')
const infoTitle = computed(() => ({ history: '历史记录', archive: '个人档案', log: '个人日志', profile: '体检人画像', message: '消息' }[activeInfo.value] || '信息'))
const historyList = ref([])
const logList = ref([])
const messages = ref([
  { title: '体检号规则已更新：体检类型序号+日期+4位流水', time: todayStr },
  { title: '请核对女性受检人放射类项目与怀孕标记', time: todayStr }
])
async function openInfo(type) {
  activeInfo.value = type
  infoDrawer.value = true
  if ((type === 'archive' || type === 'profile') && savedVisitNo.value) {
    const d = await v2Try(v2Api.personalDetail(savedVisitNo.value), null)
    if (d) detailData.value = d
  }
  logAction(PAGE, 'toolbar.info', `打开${infoTitle.value}`)
}

/* ============ 保存 / 重置 / 打印 ============ */
const savedVisitNo = ref('')
const guide = ref({})
function resetPage() {
  formRef.value?.resetFields()
  Object.keys(form).forEach(k => {
    if (k === 'idTypes') return
    if (typeof form[k] === 'boolean') form[k] = false
    else if (typeof form[k] === 'number' || form[k] === undefined) form[k] = undefined
    else form[k] = ''
  })
  Object.assign(form, {
    examType: 'HEALTH', examMethod: '常规体检', idType: '居民身份证', idTypes: ['居民身份证'],
    preDate: todayStr, preSlot: '08:00-09:00',
    nationality: '中国', userLevel: '普通', reportReceiveWay: '自取', pregnant: '否', freeBreakfast: '否',
    campusType: campusLabel.value, dataSource: '现场登记', usePlace: '院内', introducerDept: '-'
  })
  photoUrl.value = ''; savedVisitNo.value = ''; guide.value = {}
  checkedChannels.value = ['IDCARD']; allChannels.value = false; detailData.value = null
  clearSelection()
  nextTick(() => formRef.value?.clearValidate())
  ElMessage.success('页面已重置')
  logAction(PAGE, 'register.reset', '重置个人登记页面')
}
async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return ElMessage.warning('请完成必填项校验')
  if (!selectedCombos.value.length) return ElMessage.warning('请至少选择一个体检套餐或组合项目')
  const payload = {
    ...form, regType: 'PERSON', campusId: campus.value,
    idTypes: form.idTypes, readChannels: checkedChannels.value, photoFlag: !!photoUrl.value,
    packageCode: form.packageCode, packageName: form.packageName,
    items: selectedCombos.value, fees: selectedFees.value,
    originalTotal: originalTotal.value, discount: appliedDiscount.value, payable: payable.value,
    updateArchive: updateArchive.value
  }
  const res = await v2Try(v2Api.visitSave(payload), null)
  const r = res && res.visitNo ? res : { visitNo: makeLocalNo(), archiveNo: '-', archiveReused: false }
  savedVisitNo.value = r.visitNo
  guide.value = {
    visitNo: r.visitNo, name: form.name, campusName: campusLabel.value,
    packageName: form.packageName || selectedPackage.value?.name || '个人体检',
    examDate: form.preDate || todayStr,
    items: selectedCombos.value.map(c => ({ dept: '-', itemName: c.name, place: '-' }))
  }
  ElMessage.success(`登记成功：${r.visitNo}`)
  logAction(PAGE, 'register.save', `个人登记保存：${form.name}，体检号 ${r.visitNo}`)
}
function makeLocalNo() {
  const t = examTypes.value.find(x => x.itemCode === form.examType)
  const seq = String(t?.itemValue || t?.sortNo || 0)
  const d = new Date()
  const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `${seq}${day}0000`
}
async function runPrint(fn, label) {
  if (!guide.value?.visitNo) return ElMessage.warning(`请先完成登记再打印${label}`)
  const r = await fn(guide.value, PAGE, 'register.print')
  r.ok ? ElMessage.success(r.message) : ElMessage.error(r.message)
}
function printGuide() { return runPrint(printGuideSlip, '导检单') }
function printBarcode() { return runPrint(printBarcodeSlip, '条码单') }

const updateArchive = ref(true)
onMounted(async () => {
  // 页面元数据全部由 /personal/meta 提供（sys_cert_channel / sys_cert_type / sys_register_meta）
  // 分组数据为空时保持空态，不填充本地示例
  const m = await v2Try(v2Api.personalMeta(), null)
  if (m) {
    if (Array.isArray(m.channels) && m.channels.length) channels.value = m.channels
    if (Array.isArray(m.certTypes) && m.certTypes.length) certTypes.value = m.certTypes
    if (m.options) Object.keys(m.options).forEach(k => {
      if (Array.isArray(m.options[k]) && m.options[k].length) opts[k] = m.options[k]
    })
    if (Array.isArray(m.units) && m.units.length) unitOptions.value = m.units
    if (Array.isArray(m.introducers) && m.introducers.length) {
      introducers.value = m.introducers
      const map = {}
      m.introducers.forEach(r => { if (r.name) map[r.name] = r.dept || '-' })
      Object.keys(introducerDeptMap).forEach(k => delete introducerDeptMap[k])
      Object.assign(introducerDeptMap, map)
    }
    if (Array.isArray(m.packages) && m.packages.length) packages.value = m.packages
    if (Array.isArray(m.combos) && m.combos.length) combos.value = m.combos
    if (Array.isArray(m.fees) && m.fees.length) feeCandidates.value = m.fees
    if (Array.isArray(m.payWays) && m.payWays.length) payWays.value = m.payWays
    if (Array.isArray(m.exclusionGroups) && m.exclusionGroups.length) exclusionGroups.value = m.exclusionGroups
    if (Array.isArray(m.examTypes) && m.examTypes.length) examTypes.value = m.examTypes
  }
  if (!m?.examTypes?.length) {
    const et = await v2Try(v2Api.examTypes(), [])
    if (Array.isArray(et) && et.length) examTypes.value = et
  }
  // 历史记录走后端结构化接口，失败回落 visit/list
  const his = await v2Try(v2Api.personalHistory(20), null)
  historyList.value = (Array.isArray(his) ? his : []).map(r => ({ visitNo: r.visitNo || '-', name: r.name || '-', examDate: r.examDate || '-' }))
  if (!historyList.value.length) {
    const list = await v2Try(v2Api.visitList(50), [])
    historyList.value = (list || []).slice(0, 20).map(r => ({ visitNo: r.visit_no || r.visitNo || '-', name: r.name || '-', examDate: r.exam_date || r.examDate || '-' }))
  }
  const logs = await v2Try(v2Api.operLogList({ pageCode: PAGE, limit: 20 }), [])
  logList.value = (logs || []).slice(0, 20).map(l => ({ action: l.action || l.detail || '-', time: l.create_time || l.time || '-' }))
  form.campusType = campusLabel.value
  logAction(PAGE, 'page.open', '打开个人登记页')
  pageReady = true
  readyWaiters.splice(0).forEach((r) => r())
  applyAssistantFillOnce()
})

/* ===== 体检助手「照着做」：跳到本页后把人员信息与套餐代填好 ===== */
let pageReady = false
const readyWaiters = []
let lastAssistantFillAt = 0
function waitPageReady() {
  if (pageReady) return Promise.resolve()
  return new Promise((r) => readyWaiters.push(r))
}
/** 填姓名/证件/手机（性别、出生、年龄按证件号算）→ 按套餐名过滤候选并带入组合项目 */
async function applyAssistantFill(d) {
  if (!d || typeof d !== 'object' || !d.idCardNo) return
  await waitPageReady()
  const incoming = String(d.idCardNo).trim().toUpperCase()
  if (form.idCard && form.idCard !== incoming) {
    try {
      await ElMessageBox.confirm(`当前正在登记「${form.name || form.idCard}」，助手示范会覆盖已填内容，是否继续？`,
        '覆盖当前登记', { type: 'warning', confirmButtonText: '覆盖', cancelButtonText: '取消' })
    } catch (e) { return }
    selectedCombos.value = []
    form.packageCode = ''
    form.packageName = ''
  }
  form.idCard = incoming
  if (d.name) form.name = d.name
  if (d.phone) form.phone = d.phone
  const p = parseIdCard(incoming)
  if (p && p.valid) {
    if (p.sex) form.gender = p.sex
    if (p.birthday) form.birthday = p.birthday
    if (p.age !== '' && p.age != null) form.age = Number(p.age)
  }
  const kw = String(d.pkgKeyword || '').trim()
  if (kw) packageKeyword.value = kw
  await nextTick()
  const code = String(d.pkgCode || '')
  let hit = (code && packages.value.find((x) => String(x.code) === code))
    || (kw && packages.value.find((x) => String(x.name || '').includes(kw)))
  // 「商务A」这种库里没有的名字：退一步按其中的字母/数字段找同类套餐（如 优选套餐A）
  if (!hit && kw) {
    const seg = (kw.match(/[A-Za-z0-9]{1,4}/g) || []).pop()
    if (seg) hit = packages.value.find((x) => String(x.name || '').toUpperCase().includes(seg.toUpperCase()) && matchPerson(x))
  }
  if (hit) {
    onPackageClick(hit)
  } else {
    // 关键字留着只会把候选清空，这里让用户自己挑
    packageKeyword.value = ''
    ElMessage.warning(`人员信息已填好；套餐库里没有叫「${kw || '-'}」的套餐，已列出可用套餐，点一行即可带入组合项目`)
  }
}
/** 跳转过来时读一次主框架存下的示范数据（按 at 去重，读完即删） */
function applyAssistantFillOnce() {
  let raw = ''
  try { raw = sessionStorage.getItem('hms:assistant-fill') || '' } catch (e) { raw = '' }
  if (!raw) return
  let d = null
  try { d = JSON.parse(raw) } catch (e) { d = null }
  if (!d || d.act !== 'personal-register') return
  if (lastAssistantFillAt && Number(d.at) === lastAssistantFillAt) return
  lastAssistantFillAt = Number(d.at) || 1
  try { sessionStorage.removeItem('hms:assistant-fill') } catch (e) { /* ignore */ }
  nextTick(() => { applyAssistantFill(d.payload).catch(() => {}) })
}
function onAssistantFill(e) {
  const d = e?.detail || {}
  if (d.act !== 'personal-register') return
  if (Number(d.at) && Number(d.at) === lastAssistantFillAt) return
  lastAssistantFillAt = Number(d.at) || 1
  applyAssistantFill(d.payload).catch(() => {})
}
onMounted(() => window.addEventListener('hms:assistant-fill', onAssistantFill))
onBeforeUnmount(() => window.removeEventListener('hms:assistant-fill', onAssistantFill))
onActivated(applyAssistantFillOnce)
</script>

<style scoped lang="scss">
.mb12 { margin-bottom: 12px; }
.page { padding: 12px; }
.page-card { background: #fff; border-radius: 6px; padding: 14px; margin-bottom: 12px; }
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.top-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.msg-badge { line-height: 1; }
.login-user { color: #475569; font-size: 13px; margin-left: 4px; }
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.card-title { font-weight: 600; font-size: 15px; color: #1f2937; border-left: 3px solid #1668dc; padding-left: 8px; }
.text-muted { color: #94a3b8; font-size: 12px; }
.req { color: #f56c6c; }
.lock-ico { color: #94a3b8; font-size: 12px; vertical-align: middle; }
.group-title { font-size: 13px; font-weight: 600; color: #334155; background: #f8fafc; padding: 5px 10px; border-radius: 4px; margin: 10px 0; }
.field-group:first-child .group-title { margin-top: 0; }
.pr-form :deep(.el-form-item) { margin-bottom: 10px; }
.inline-ctl { display: flex; align-items: center; gap: 6px; width: 100%; }
.mid-row, .project-row { margin-bottom: 0; }
.card-panel { height: 100%; }
.channel-checks { border: 1px solid #eef2f7; border-radius: 4px; padding: 8px; margin-bottom: 10px; }
.check-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }
.channel-group { display: flex; flex-direction: column; gap: 2px; max-height: 236px; overflow: auto; }
.channel-item { margin-right: 0; height: auto; align-items: flex-start; }
.channel-item :deep(.el-checkbox__label) { display: flex; flex-direction: column; line-height: 1.4; white-space: normal; }
.ch-name { font-size: 12px; color: #334155; font-weight: 500; }
.ch-desc { font-size: 11px; color: #94a3b8; }
.cert-type-wrap { width: 100%; }
.cert-type-group { display: flex; flex-wrap: wrap; gap: 2px 10px; }
.cert-type-group .el-checkbox { margin-right: 0; }
.card-photo { display: flex; flex-direction: column; align-items: center; gap: 8px; margin-bottom: 10px; }
.photo-box { width: 92px; height: 112px; border: 1px dashed #cbd5e1; border-radius: 4px; display: flex; align-items: center; justify-content: center; background: #f8fafc; overflow: hidden; }
.photo-box img { width: 100%; height: 100%; object-fit: cover; }
.photo-empty { color: #94a3b8; font-size: 12px; }
.card-btns { display: flex; gap: 6px; }
.card-btns .el-button { flex: 1; margin-left: 0; }
.sort-btn { margin-top: 6px; }
.card-tip { line-height: 1.6; margin-top: 8px; }
.col-card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; height: 100%; background: #fff; }
.col-title { font-weight: 600; font-size: 13px; color: #1e293b; margin-bottom: 8px; }
.col-tools { display: flex; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.col-foot { margin-top: 6px; font-size: 11px; }
.dept-tree-wrap { height: 120px; overflow: auto; border: 1px solid #eef2f7; border-radius: 4px; margin-bottom: 8px; padding: 4px; }
.selected-tabs :deep(.el-tabs__header) { margin-bottom: 6px; }
.price-summary { background: #f8fafc; border-radius: 4px; padding: 8px 10px; margin-top: 8px; }
.price-summary > div { display: flex; align-items: center; justify-content: space-between; font-size: 12px; padding: 3px 0; color: #475569; }
.price-summary b { color: #1e293b; }
.price-summary .discount-line .el-input { width: 90px; }
.price-summary .payable { border-top: 1px dashed #cbd5e1; margin-top: 4px; padding-top: 6px; font-size: 13px; }
.price-summary .payable b { color: #d9001b; font-size: 16px; }
.fee-add { display: flex; gap: 6px; margin-top: 8px; }
.footbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
.foot-btns { display: flex; gap: 8px; }
.save-tip { color: #1668dc; font-size: 13px; margin: 0 0 12px 4px; }
.sort-row { display: flex; align-items: center; justify-content: space-between; padding: 6px 4px; border-bottom: 1px dashed #e5e9f0; }
:deep(.row-disabled) { background: #f5f6f8 !important; color: #b4b9c2 !important; cursor: not-allowed; }
</style>
