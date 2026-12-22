import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  root: 'ui',
  base: './',
  plugins: [react()],
  server: { fs: { allow: ['.'] } },
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
})
