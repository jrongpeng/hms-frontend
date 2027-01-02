import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: 5172,
    proxy: (() => {
      // 后端地址可用环境变量覆盖，便于后端换端口时无需改代码
      const target = process.env.VITE_BACKEND || 'http://127.0.0.1:8079'
      return {
        '/admin': { target, changeOrigin: true },
        '/c/report': { target, changeOrigin: true },
        // C 端闭环：自助预约 / 报告解读 / 扫码评价（同样只代理接口前缀，避免吃掉 /c-portal.html 等静态页）
        '/c/appoint': { target, changeOrigin: true },
        '/c/interpret': { target, changeOrigin: true },
        '/c/feedback': { target, changeOrigin: true },
        // C 端增强（问卷推荐套餐 / 电子会员卡 / 检前须知），统一挂在 /c/portal 前缀下
        '/c/portal': { target, changeOrigin: true },
        // C 端微信授权（公众号网页授权 / 小程序登录 / 绑定）：注意只代理接口前缀，
        // 不能写成 '/c'，否则 /c-report.html 等静态页也会被转发到后端
        '/c/wx': { target, changeOrigin: true },
        '/open': { target, changeOrigin: true },
        '/api': { target, changeOrigin: true },
        '/jmreport': { target, changeOrigin: true },
        '/drag': { target, changeOrigin: true }
      }
    })()
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        // S2-P1-2：大依赖单独成块，首屏只加载 vue 运行时 + 业务代码，其余走缓存
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('echarts') || id.includes('zrender')) return 'echarts'
          if (id.includes('element-plus') || id.includes('@element-plus')) return 'element-plus'
          if (id.includes('xlsx')) return 'xlsx'
          if (id.includes('/three/')) return 'three'
          if (id.includes('pinyin-pro')) return 'pinyin'
          if (id.includes('vue-router') || id.includes('pinia') || id.includes('/vue/') || id.includes('@vue/')) return 'vue'
          return 'vendor'
        }
      }
    },
    chunkSizeWarningLimit: 800
  }
})
