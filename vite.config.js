import { cpSync, createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'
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

// CesiumJS (the Contact page's map) loads its web workers, textures and third-party code at runtime from
// CESIUM_BASE_URL. Serve those files at <base>cesium/ in development and copy them there in the build, with
// CesiumJS's licence (Apache 2.0, and the licences of the third-party code it includes) as cesium/LICENSE.txt,
// which the map's credits link to.
const CESIUM_FILES = fileURLToPath(new URL('./node_modules/cesium/Build/Cesium/', import.meta.url))
const CESIUM_LICENSE = fileURLToPath(new URL('./node_modules/cesium/LICENSE.md', import.meta.url))
const CESIUM_FOLDERS = ['Workers', 'ThirdParty', 'Assets', 'Widgets']
// Pictures the map never asks for, left out: it draws its own sky (with three.js), so no NASA sky box or Moon.
const CESIUM_LEFT_OUT = ['Assets/Textures/SkyBox', 'Assets/Textures/moonSmall.jpg'].map((path) => normalize(join(CESIUM_FILES, path)))
const leftOut = (path) => CESIUM_LEFT_OUT.some((skipped) => path === skipped || path.startsWith(skipped + sep))
const CESIUM_TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' }
const cesiumAssets = () => {
  let outDir
  let base = '/'
  return {
    name: 'cesium-assets',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
      base = config.base
    },
    configureServer(server) {
      server.middlewares.use(`${base}cesium/`, (request, response, next) => {
        if ((request.url ?? '').split('?')[0] === '/LICENSE.txt') {
          response.setHeader('Content-Type', 'text/plain; charset=utf-8')
          return createReadStream(CESIUM_LICENSE).pipe(response)
        }
        const path = normalize(join(CESIUM_FILES, decodeURIComponent((request.url ?? '').split('?')[0])))
        if (!path.startsWith(CESIUM_FILES.replace(/[\\/]$/, '') + sep) || leftOut(path) || !existsSync(path) || !statSync(path).isFile()) return next()
        response.setHeader('Content-Type', CESIUM_TYPES[extname(path)] ?? 'application/octet-stream')
        createReadStream(path).pipe(response)
      })
    },
    closeBundle() {
      for (const folder of CESIUM_FOLDERS) cpSync(join(CESIUM_FILES, folder), join(outDir, 'cesium', folder), { recursive: true, filter: (path) => !leftOut(normalize(path)) })
      cpSync(CESIUM_LICENSE, join(outDir, 'cesium', 'LICENSE.txt'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Public path. "/" normally; set VITE_BASE_PATH (e.g. "/Kamera8-Studios/") for GitHub Pages project sites.
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss(), siteMeta(), apiDevServer(), sceneElements, cesiumAssets()],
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
            // The Contact map's engine: large, and loaded only when the map comes into view.
            { name: 'cesium', test: /[\\/]node_modules[\\/](cesium|@cesium)[\\/]/ },
          ],
        },
      },
    },
  },
})
