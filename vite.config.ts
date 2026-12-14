import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the site works on GitHub Pages sub-paths and domain roots alike
  base: './',
  plugins: [react(), tailwindcss()],
})
