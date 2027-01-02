/**
 * ECharts 按需引入（S2-P1-2 首屏瘦身）。
 *
 * 三个用图页面（Dashboard / Stats / OpsCenter）只用到 line / bar / pie 三种图，
 * 之前统一 `import * as echarts from 'echarts'` 会把整包（含地图、3D、treemap 等）打进首屏。
 * 这里只注册实际用到的图与组件，页面统一 `import echarts from '@/utils/echarts'`。
 */
import * as echarts from 'echarts/core'
import { LineChart, BarChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent, TitleComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  CanvasRenderer
])

export default echarts
