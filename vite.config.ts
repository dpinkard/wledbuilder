import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { resolve } from 'path'

export default defineConfig({
  base: './',
  devtools: {
    apply: 'serve',
  },
  // Single self-contained dist/index.html so the app opens straight from file://
  plugins: [vue(), viteSingleFile()],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
    },
  },
})
