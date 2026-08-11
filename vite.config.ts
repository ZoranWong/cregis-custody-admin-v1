import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath, URL } from "node:url";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendTarget = env.VITE_ADMIN_BACKEND || 'https://custody-sit.cregis.ae/CRM'

  const base = env.VITE_BASE ? `/${env.VITE_BASE.replace(/^\/+|\/+$/g, '')}/` : '/'

  return {
      base,
      plugins: [vue()],
      resolve: {
          alias: {
              '@': fileURLToPath(new URL('./src', import.meta.url))
          }
      },
      server: {
          host: '127.0.0.1',
          port: Number(env.VITE_PORT || 8766),
          proxy: {
              '/admin': {
                  target: backendTarget,
                  changeOrigin: true,
                  configure: (proxy) => {
                      proxy.on('proxyReq', (proxyReq) => {
                          proxyReq.removeHeader('origin')
                      })
                  },
                  rewrite: (path) => path.replace(/^\/admin/, '')
              }
          }
      },
      preview: {
          host: '127.0.0.1',
          port: Number(env.VITE_PREVIEW_PORT || 4173)
      }
  }
});
