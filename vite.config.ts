import { defineConfig, loadEnv, type Connect } from 'vite'
import { season } from './api/season.ts'
import { planner } from './api/planner.ts'
import { serveFerry } from './server/ferry-handler.ts'
function attach(server: { middlewares: Connect.Server }) {
  const env = loadEnv(serverMode(), process.cwd(), 'GEMINI_')
  server.middlewares.use('/api/season', (req, res) => void season(req, res, env.GEMINI_API_KEY))
  const groq = loadEnv(serverMode(), process.cwd(), ['GROQ_API_KEY','VITE_GROQ_API_KEY','GROQ_MODEL'])
  server.middlewares.use('/api/planner', (req,res) => void planner(req,res,groq.GROQ_API_KEY || groq.VITE_GROQ_API_KEY,groq.GROQ_MODEL))
  const cron = loadEnv(serverMode(),process.cwd(),'CRON_SECRET')
  const vision = loadEnv(serverMode(),process.cwd(),'VITE_GEMINI_API_KEY')
  server.middlewares.use('/api/ferry-schedule',(req,res)=>void serveFerry(req,res,{secret:cron.CRON_SECRET,groq:groq.GROQ_API_KEY||groq.VITE_GROQ_API_KEY,model:groq.GROQ_MODEL,gemini:env.GEMINI_API_KEY||vision.VITE_GEMINI_API_KEY}))
}
function serverMode() {
  return process.env.NODE_ENV === 'production' ? 'production' : 'development'
}
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  envPrefix: ['VITE_FIREBASE_', 'VITE_CLOUDINARY_', 'VITE_BANK_', 'VITE_MAPBOX_', 'VITE_BASE'],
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
