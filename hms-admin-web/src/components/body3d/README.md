# 人体 3D 结构图组件（body3d）

体检系统用的可复用 3D 人体结构图：点击身体部位高亮，右侧展示该部位关联的诊断建议。

## 目录结构

```
src/components/body3d/
├── Body3DViewer.vue      # 3D 视图组件（Vue 3 <script setup>）
├── bodyModel.js          # 程序化人体模型构建 + 高亮逻辑（Three.js 无关的纯几何描述）
├── api.js                # 诊断建议数据接口封装（local / remote 双模式）
├── body-parts-map.json   # 部位主数据 + 诊断建议关联数据
├── index.js              # 统一导出
└── README.md             # 本文件
```

## 依赖

| 包 | 版本 | 说明 |
| --- | --- | --- |
| three | ^0.149.0 | 3D 渲染（MIT） |
| element-plus | 已在主工程 | 下拉框、输入框、标签、空状态 |

安装：`npm install three@0.149.0`

## 使用

```vue
<script setup>
import Body3DViewer from '@/components/body3d/Body3DViewer.vue'
</script>

<template>
  <Body3DViewer height="640px" source="local" @select="onSelect" @suggestion-click="onSuggest" />
</template>
```

Props：

| prop | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| mapData | object | null | 直接传入部位数据（优先于 source 拉取） |
| source | 'local' \| 'remote' | 'local' | 数据来源 |
| height | string | '560px' | 3D 舞台高度 |
| autoRotate | boolean | false | 自动旋转 |

Emits：`select`（选中部位）、`suggestion-click`（点击某条建议）、`ready`。

## 离线兜底

若目标机无法联网安装 three：把 `three.module.js` 放到 `src/vendor/`，并把 `Body3DViewer.vue` 中的
`import * as THREE from 'three'` 改为 `import * as THREE from '@/vendor/three.module.js'`。

## 数据接口

```js
import { body3dApi } from '@/components/body3d/api.js'

body3dApi.source = 'remote'   // 或给组件传 :source="'remote'"
```

后端只需提供两个接口（字段名与本地 JSON 一致，渲染层无需改动）：

| 接口 | 返回 |
| --- | --- |
| `GET /admin/body3d/parts` | `{ systems:[{code,name,color}], parts:[{id,name,nameEn,code,system,category,layer,description,geometry[]}] }` |
| `GET /admin/body3d/suggestions?partId=liver` | `{ suggestions:[{id,title,partIds[],severity,department,evidence,advice,category}] }` |

字段约定：

- `parts[].id`：部位 ID，全局唯一（例：`liver`、`lung_l`、`thyroid`）
- `parts[].system`：所属系统 code，对应 `systems[].code`
- `parts[].layer`：`organ`（器官，拾取时优先）/ `surface`（体表轮廓）
- `suggestions[].partIds[]`：一条建议可关联一个或多个部位
- `suggestions[].severity`：`critical` / `warning` / `notice` / `info`

## 模型与许可

人体模型为**程序化生成**：用 Three.js 的 Sphere / Capsule / Box / Torus / Cylinder 几何体按解剖比例拼装，
没有引入第三方模型文件，因此没有第三方版权风险。Three.js 运行时为 MIT License。
`body-parts-map.json` 中的诊断建议为示例数据，正式数据以后端为准。

## 性能与兼容

- 移动端自动降低像素比（≤1.5）、几何分段数减半、关闭抗锯齿，不使用阴影
- 触控：单指旋转、双指捏合缩放、双指拖动平移；桌面：拖动旋转、滚轮缩放
- 浏览器不支持 WebGL 时给出降级提示，部位与建议列表仍可正常使用

## 落地状态（已在 LEORINO / hms-admin-web 完成）

| 项 | 状态 |
| --- | --- |
| 依赖 | 已执行 `npm install three@0.149.0`，`package.json` 新增 `"three": "^0.149.0"` |
| 组件目录 | 已放入 `src/components/body3d/`（Body3DViewer.vue / bodyModel.js / api.js / body-parts-map.json / index.js / README.md） |
| 演示页 | 已放入 `src/views/Body3DDemo.vue` |
| 路由 | 已在 `src/router/index.js` 的 MainLayout 子路由中注册 `body3d`（原文件已备份为 `index.js.bak-body3d`），访问路径 `/body3d` |
| 构建 | `npm run build` 通过（exit 0），产物 `dist/assets/Body3DDemo-*.js` |
| 免登录验证页（可选） | `body3d-harness.html` + `src/body3d-harness.js`，Vite 直开 `http://127.0.0.1:5173/body3d-harness.html`，不经过登录与菜单权限；不需要时可删除这两个文件 |

### 验证记录（Chrome 128 headless + puppeteer-core，2026-12-11）

- 目录条目 54 个、系统分组 12 个；canvas 776×640，`webgl` 上下文可用，未触发降级面板
- 目录点击「肝脏 G02」→ 详情区显示名称「肝脏」、编码 G02、统计「3 关联建议 / 0 严重 / 1 异常 / 2 需关注 / 0 提示」，
  并列出 3 条建议（转氨酶升高提示肝功能异常 · 消化内科；脂肪肝 · 消化内科；肝功能与血脂合并异常的生活方式干预 · 健康管理科）
- 3D 画布点击拾取生效：点击人体中心命中「小肠」，投影标签同步显示
- 控制台无报错（仅 harness 页缺少 favicon.ico 的 404，与组件无关）

### 后续接入建议

1. 把示例建议数据换成后端真实数据：接口层 `api.js` 里 `body3dApi.source` 切到 `'remote'`，或给组件传 `:source="'remote'"`，渲染层无需改动。
2. 正式入口建议挂到某个已授权的菜单（目前 `/body3d` 只需登录即可访问，未加 `meta.perms`），可按医院角色加上权限码。
3. 离线部署时若目标机无法联网安装依赖，把 `three.module.js` 放到 `src/vendor/`，并把 `Body3DViewer.vue` 中的 `import * as THREE from 'three'` 改为 `'@/vendor/three.module.js'`。
