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
        '/open': { target, changeOrigin: true },
        '/api': { target, changeOrigin: true },
        '/jmreport': { target, changeOrigin: true },
        '/drag': { target, changeOrigin: true }
      }
    })()
  },
  build: { outDir: 'dist', sourcemap: false }
})
