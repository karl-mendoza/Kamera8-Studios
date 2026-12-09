import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { siteMeta } from './plugins/site-meta.js'
import { apiDevServer } from './server/devServer.js'

// https://vite.dev/config/
export default defineConfig({
  // Public path. "/" normally; set VITE_BASE_PATH (e.g. "/Kamera8-Studios/") for GitHub Pages project sites.
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss(), siteMeta(), apiDevServer()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    rolldownOptions: {
      output: {
        // Framework code changes rarely: separate chunks stay cached across deploys.
        // (Motion is left alone — it lazy-loads its own layout/drag features.)
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /[\\/]node_modules[\\/](react-router|cookie|set-cookie-parser)[\\/]/ },
          ],
        },
      },
    },
  },
})
