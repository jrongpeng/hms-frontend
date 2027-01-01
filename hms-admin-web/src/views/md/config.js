/**
 * 体检知识库主数据四模块配置（列 / 检索 / 编辑表单 / 明细），
 * 严格对齐《体检知识库主数据管理前端提示词 v1.0》第三~六章。
 * 控件判定沿用全站口径 R1~R7。
 */
const col = (prop, label, width, render, sortable = false) => ({ prop, label, width, minWidth: width || 110, render, sortable })
const money = (prop, label, width = 110) => col(prop, label, width, 'money', true)
const status = () => col('statusFlag', '启停用', 90, 'status', true)
const dict = (prop, label, key, width = 100) => col(prop, label, width, 'dict:' + key)

const f = (prop, label, type = 'input', extra = {}) => ({ prop, label, type, ...extra })
const group = (title, fields) => ({ title, fields })

export const MODULES = {
  // ==================== 三、体检科室管理 ====================
  dept: {
    title: '体检科室', prefix: 'KS', codeKey: 'deptCode', nameKey: 'deptName',
    searchFields: [
      { prop: 'deptName', label: '科室名称', placeholder: '科室名称模糊' },
      { prop: 'deptCode', label: '科室编码', placeholder: '科室编码' },
      { prop: 'statusFlag', label: '启停用', type: 'select', options: 'statusFlag' }
    ],
    columns: [
      col('deptCode', '科室编码', 120, 'code', true), col('deptName', '科室名称', 140),
      col('sortNo', '排序号', 90, null, true), col('locationTip', '科室位置提示（导引单显示）', 220),
      col('auditDoctorName', '审核医生', 120), col('execDeptCode', '执行科室编码', 130),
      { ...col('execDeptName', '执行科室名称', 140), filterOptionsFrom: 'dept' }, status(),
      col('fingerprintFlag', '指纹识别', 100, 'flag'), col('faceFlag', '人脸识别', 100, 'flag')
    ],
    editor: {
      prefix: 'KS',
      groups: [
        group('基本信息', [
          f('deptCode', '科室编码', 'code', { required: true, hint: '自动 KS + 6 位流水，全局唯一' }),
          f('deptName', '科室名称', 'input', { required: true, maxlength: 50 }),
          f('sortNo', '排序号', 'number', { required: true, default: 10, hint: '升序，默认最大值+10' }),
          f('statusFlag', '启停用', 'switch', { required: true, default: 1 }),
          f('fingerprintFlag', '指纹识别', 'switch', { required: true, default: 1 }),
          f('faceFlag', '人脸识别', 'switch', { required: true, default: 1 }),
          f('auditDoctorId', '审核医生', 'remote', { hint: 'R2 远程按姓名/工号检索，选中存 ID' }),
          f('execDeptCode', '执行科室编码', 'input', { maxlength: 20 }),
          f('execDeptName', '执行科室名称', 'input', { maxlength: 50 }),
          f('locationTip', '科室位置提示', 'textarea', { span: 24, maxlength: 200, rows: 3, hint: 'R4 长文本，置于表单组底部整行' })
        ])
      ]
    }
  },

  // ==================== 四、体检项目（小项）管理 ====================
  item: {
    title: '体检项目', prefix: 'TJ', codeKey: 'itemCode', nameKey: 'itemName',
    searchFields: [
      { prop: 'keyword', label: '名称/简码/拼音码', placeholder: '一个输入框多字段模糊' },
      { prop: 'deptId', label: '所属科室', type: 'select', options: 'dept' },
      { prop: 'categoryFlag', label: '项目类别', type: 'select', options: 'categoryFlag' },
      { prop: 'statusFlag', label: '启停用', type: 'select', options: 'statusFlag' }
    ],
    columns: [
      col('itemCode', '项目编码', 120, 'code', true), col('itemName', '项目名称', 150),
      col('enName', '英文名称', 130), col('shortCode', '简码', 90), col('pinyinCode', '拼音码', 100),
      { ...col('deptName', '所属科室', 110), filterOptionsFrom: 'dept' }, dict('categoryFlag', '项目类别', 'categoryFlag'),
      dict('resultType', '结果类型', 'resultType'), col('unit', '单位', 80),
      col('refRange', '参考范围', 150), dict('specimenType', '标本类型', 'specimenType'),
      money('price', '价格', 100), { ...col('execDeptName', '执行科室', 110), filterOptionsFrom: 'dept' },
      dict('sexFlag', '性别限制', 'sexFlag', 100), col('sortNo', '排序号', 90, null, true), status()
    ],
    editor: {
      prefix: 'TJ',
      groups: [
        group('A 基本信息', [
          f('itemCode', '项目编码', 'code', { required: true, hint: '自动 TJ + 6 位流水' }),
          f('itemName', '项目名称', 'input', { required: true, maxlength: 100 }),
          f('enName', '英文名称', 'input', { maxlength: 100 }),
          f('shortCode', '简码', 'input', { required: true, maxlength: 20, autogen: 'shortCode', hint: '自动取名称首字' }),
          f('pinyinCode', '拼音码(简码)', 'input', { maxlength: 32, autogen: 'pinyinCode' }),
          f('deptId', '所属科室', 'select', { required: true, options: 'dept', filterable: true }),
          f('categoryFlag', '项目类别', 'select', { required: true, options: 'categoryFlag', default: '1' }),
          f('itemTypeFlag', '项目属性', 'select', { options: 'itemTypeFlag', default: '1' })
        ]),
        group('B 结果与参考', [
          f('resultType', '结果类型', 'select', { required: true, options: 'resultType', default: '2', hint: '切换后动态显示下方区域' }),
          f('unit', '单位', 'input', { maxlength: 20, showWhen: (fm) => String(fm.resultType) === '1' }),
          f('refLow', '参考下限', 'decimal', { showWhen: (fm) => String(fm.resultType) === '1' }),
          f('refHigh', '参考上限', 'decimal', { showWhen: (fm) => String(fm.resultType) === '1' }),
          f('refRange', '参考范围', 'textarea', { span: 24, maxlength: 200, rows: 2, showWhen: (fm) => String(fm.resultType) === '1' }),
          f('defaultResult', '默认结果', 'input', { maxlength: 50, showWhen: (fm) => ['2', '4'].includes(String(fm.resultType)) }),
          f('specimenType', '标本类型', 'select', { options: 'specimenType', showWhen: (fm) => String(fm.categoryFlag) === '1' }),
          f('containerName', '采样容器', 'input', { maxlength: 20, hint: '如 紫管 / 尿杯 / 便盒；留空则不提示', placeholder: '紫管 / 尿杯 / 便盒', showWhen: (fm) => String(fm.categoryFlag) === '1' }),
          f('clinicalSign', '临床意义', 'textarea', { span: 24, maxlength: 500, rows: 3, hint: 'R4 置于组底部整行' })
        ]),
        group('C 收费与执行', [
          f('price', '单价', 'decimal', { required: true, default: 0 }),
          f('execDeptId', '执行科室', 'select', { options: 'dept', filterable: true }),
          f('sexFlag', '性别限制', 'select', { required: true, options: 'sexFlag', default: '0' }),
          f('sortNo', '排序号', 'number', { required: true, default: 10 }),
          f('statusFlag', '启停用', 'switch', { required: true, default: 1 }),
          f('remark', '备注', 'textarea', { span: 24, maxlength: 500, rows: 3 })
        ])
      ]
    }
  },

  // ==================== 五、组合项目管理（明细即体检项目） ====================
  combo: {
    title: '组合项目', prefix: 'ZH', codeKey: 'comboCode', nameKey: 'comboName',
    searchFields: [
      { prop: 'keyword', label: '组合名称/简码/拼音码', placeholder: '多字段模糊' },
      { prop: 'execDeptId', label: '执行科室', type: 'select', options: 'dept' },
      { prop: 'statusFlag', label: '启停用', type: 'select', options: 'statusFlag' }
    ],
    columns: [
      // 序号：由后端按「科室 → 组合名称拼音简写」排序后连续编号（跨页接续），前端不参与排序
      col('seqNo', '序号', 56, null, false),
      col('comboCode', '组合编码', 120, 'code', true), col('comboName', '组合名称', 160),
      col('shortCode', '简码', 90), col('pinyinCode', '拼音码', 100),
      { ...col('execDeptName', '执行科室', 110), filterOptionsFrom: 'dept' }, col('itemCount', '包含项目数', 110, 'count', true),
      money('priceSum', '单价合计'), money('comboPrice', '组合价格'),
      dict('sexFlag', '性别限制', 'sexFlag', 100), dict('marriageFlag', '婚姻限制', 'marriageFlag', 100),
      col('sortNo', '排序号', 90, null, true), status()
    ],
    editor: {
      prefix: 'ZH',
      groups: [
        group('左侧：主信息', [
          f('comboCode', '组合编码', 'code', { required: true, hint: '自动 ZH + 6 位流水' }),
          f('comboName', '组合名称', 'input', { required: true, maxlength: 100 }),
          f('shortCode', '简码', 'input', { required: true, maxlength: 20, autogen: 'shortCode' }),
          f('pinyinCode', '拼音码(简码)', 'input', { maxlength: 32, autogen: 'pinyinCode' }),
          f('execDeptId', '执行科室', 'select', { required: true, options: 'dept', filterable: true }),
          f('sexFlag', '性别限制', 'select', { required: true, options: 'sexFlag', default: '0' }),
          f('marriageFlag', '婚姻限制', 'select', { options: 'marriageFlag', default: '0' }),
          f('priceMode', '价格方式', 'select', { required: true, options: 'priceMode', default: '1' }),
          f('comboPrice', '组合价格', 'decimal', { required: true, readonlyWhen: (fm) => String(fm.priceMode) === '1', hint: '汇总模式实时重算且只读' }),
          f('allowDiscount', '是否允许打折', 'switch', { required: true, default: 1 }),
          f('statusFlag', '启停用', 'switch', { required: true, default: 1 }),
          f('remark', '备注 / 定价说明', 'textarea', { span: 24, maxlength: 500, rows: 3 })
        ])
      ],
      details: { mode: 'item', codeProp: 'itemCode', nameProp: 'itemName' }
    }
  },

  // ==================== 六、体检套餐管理 ====================
  package: {
    title: '体检套餐', prefix: 'TC', codeKey: 'packageCode', nameKey: 'packageName', preview: true,
    searchFields: [
      { prop: 'keyword', label: '套餐名称/编码', placeholder: '名称或编码模糊' },
      { prop: 'physicalTypeFlag', label: '体检类别', type: 'select', options: 'physicalTypeFlag' },
      { prop: 'packageType', label: '套餐类型', type: 'select', options: 'packageType' },
      { prop: 'sexFlag', label: '适用性别', type: 'select', options: 'sexFlag' },
      { prop: 'statusFlag', label: '启停用', type: 'select', options: 'statusFlag' }
    ],
    columns: [
      col('packageCode', '套餐编码', 120, 'code', true), col('packageName', '套餐名称', 160),
      dict('packageType', '套餐类型', 'packageType'), dict('sexFlag', '适用性别', 'sexFlag', 100),
      dict('marriageFlag', '适用婚否', 'marriageFlag', 100), dict('physicalTypeFlag', '体检类别', 'physicalTypeFlag', 100),
      col('comboCount', '包含组合数', 110, 'count', true), money('originalPrice', '原价合计'),
      money('packagePrice', '套餐价'), col('discount', '折扣', 90, null, true),
      col('sortNo', '排序号', 90, null, true), status()
    ],
    editor: {
      prefix: 'TC',
      groups: [
        group('左侧：主信息', [
          f('packageCode', '套餐编码', 'code', { required: true, hint: '自动 TC + 6 位流水' }),
          f('packageName', '套餐名称', 'input', { required: true, maxlength: 100 }),
          f('physicalTypeFlag', '体检类别', 'select', { required: true, options: 'physicalTypeFlag', default: '1' }),
          f('packageType', '套餐类型', 'select', { required: true, options: 'packageType', default: '1' }),
          f('sexFlag', '适用性别', 'select', { required: true, options: 'sexFlag', default: '0' }),
          f('marriageFlag', '适用婚否', 'select', { options: 'marriageFlag', default: '0' }),
          f('originalPrice', '原价合计', 'decimal', { readonlyWhen: () => true, hint: '明细汇总，只读' }),
          f('packagePrice', '套餐价', 'decimal', { required: true, default: 0,
            onChange: (v, fm, sum) => { fm.discount = sum > 0 ? Number((Number(v || 0) / sum).toFixed(2)) : 1 } }),
          f('discount', '折扣', 'decimal', { required: true, default: 1,
            onChange: (v, fm, sum) => { fm.packagePrice = Number((Number(v || 0) * sum).toFixed(2)) } }),
          f('sortNo', '排序号', 'number', { required: true, default: 10 }),
          f('statusFlag', '启停用', 'switch', { required: true, default: 1 }),
          f('description', '套餐说明', 'textarea', { span: 24, maxlength: 500, rows: 3 })
        ])
      ],
      details: { mode: 'combo', codeProp: 'comboCode', nameProp: 'comboName' }
    }
  }
}

export const moduleOf = (key) => MODULES[key]
