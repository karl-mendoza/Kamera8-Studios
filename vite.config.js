import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, normalizePath } from 'vite'
import { siteMeta } from './plugins/site-meta.js'
import { apiDevServer } from './server/devServer.js'

// Fiber's Canvas entry registers every Three.js export as a JSX element.
// Narrow only that catalogue. The renderer, controls and models still import Three.js directly.
const sceneElements = {
  name: 'scene-elements',
  apply: 'build',
  enforce: 'pre',
  resolveId(id, importer) {
    if (id === 'three' && importer && normalizePath(importer).endsWith('/@react-three/fiber/dist/react-three-fiber.esm.js')) {
      return fileURLToPath(new URL('./src/components/sketch/sceneElements.js', import.meta.url))
    }
  },
}

// https://vite.dev/config/
export default defineConfig({
  // Public path. "/" normally; set VITE_BASE_PATH (e.g. "/Kamera8-Studios/") for GitHub Pages project sites.
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss(), siteMeta(), apiDevServer(), sceneElements],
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
            // Shared by both lazy 3D scenes, cached independently of changes to the artwork.
            { name: 'three-core', test: /[\\/]node_modules[\\/]three[\\/]build[\\/]three\.core\.js$/ },
            { name: 'three-webgl', test: /[\\/]node_modules[\\/]three[\\/]build[\\/]three\.module\.js$/ },
            { name: 'react-three', test: /[\\/]node_modules[\\/]@react-three[\\/]fiber[\\/]/ },
          ],
        },
      },
    },
  },
})
