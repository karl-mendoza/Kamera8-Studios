import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

export default mergeConfig(
  viteConfig,
  defineConfig({
    // Tests run against the built-in defaults, not the developer's local .env.
    envDir: './src/test',
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      css: false,
      testTimeout: 15000,
      maxWorkers: 2,
    },
  }),
)
