import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

// Tests cover plain TypeScript and Pinia stores, so they don't need the Vue
// plugin or the single-file build plugin that vite.config.ts uses.
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
