import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800, // the engine is one lazy chunk loaded on first world mount; the shell itself is ~73 kB gzip
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'engine', test: /src[\\/]engine[\\/]/ }] } } },
  },
})
