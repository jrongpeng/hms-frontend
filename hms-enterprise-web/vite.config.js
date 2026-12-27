import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5174,
    proxy: {
      '/admin': { target: 'http://127.0.0.1:8080', changeOrigin: true },
      '/enterprise': { target: 'http://127.0.0.1:8082', changeOrigin: true },
      // 只代理 /group/ 开头的后端接口，避免误伤前端路由 /group-contract
      '^/group/': { target: 'http://127.0.0.1:8082', changeOrigin: true },
      '/open': { target: 'http://127.0.0.1:8080', changeOrigin: true }
    }
  },
  build: { outDir: 'dist', sourcemap: false }
})
