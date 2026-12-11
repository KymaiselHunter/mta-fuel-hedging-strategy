import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run dev` proxies /api to the notebook's FastAPI server (Run All first).
// VITE_STATIC=1 builds the public GitHub Pages copy: relative paths and a bundled payload.json (see src/api.js).
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_STATIC === '1' ? './' : '/',
  // public/payload.json (written by the notebook) goes only into the website build.
  publicDir: process.env.VITE_STATIC === '1' ? 'public' : false,
  server: { proxy: { '/api': 'http://127.0.0.1:8765' } },
  build: { chunkSizeWarningLimit: 2000 },
})
