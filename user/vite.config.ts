import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const appDirectory = path.dirname(fileURLToPath(import.meta.url))
const appModules = path.join(appDirectory, 'node_modules')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: [
      { find: /^react\/jsx-runtime$/, replacement: path.join(appModules, 'react/jsx-runtime.js') },
      { find: /^react$/, replacement: path.join(appModules, 'react/index.js') },
    ],
  },
  server: {
    fs: {
      allow: [appDirectory, path.resolve(appDirectory, '..')],
    },
  },
})

