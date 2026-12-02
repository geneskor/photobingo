import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { offlineWorker } from './scripts/offline.ts'

export default defineConfig({
  base: './',
  plugins: [react(), offlineWorker()],
  build: {
    target: ['es2020', 'safari15.4', 'chrome100', 'firefox100'],
  },
})
