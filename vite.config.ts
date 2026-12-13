import { defineConfig, loadEnv, type Connect } from 'vite'
import { season } from './api/season.ts'
function attach(server: { middlewares: Connect.Server }) {
  const env = loadEnv(serverMode(), process.cwd(), 'GEMINI_')
  server.middlewares.use('/api/season', (req, res) => void season(req, res, env.GEMINI_API_KEY))
}
function serverMode() {
  return process.env.NODE_ENV === 'production' ? 'production' : 'development'
}
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    { name: 'season-api', configureServer: attach, configurePreviewServer: attach },
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'pwa',
      filename: 'sw.js',
      manifest: false,
      injectRegister: false,
      injectManifest: {
        globPatterns: [
          'index.html',
          'manifest.json',
          'icons/*.png',
          'assets/**/*.{js,css,svg,png,woff2}',
          'guides/*.{mp3,webp}',
        ],
      },
    }),
  ],
  base: process.env.VITE_BASE || '/',
})
