import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// L'hôte d'origine est conservé pour que Django renvoie des adresses de fichiers valides.
const backend = { target: 'http://127.0.0.1:8000', changeOrigin: false }

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  server: {
    proxy: {
      '/api': backend,
      '/media': backend,
    },
  },
})
