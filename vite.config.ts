import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA({
    strategies: 'injectManifest', srcDir: 'pwa', filename: 'sw.js',
    manifest: false, injectRegister: false,
    injectManifest: { globPatterns: ['index.html', 'manifest.json', 'icons/*.png', 'assets/**/*.{js,css,svg,png,woff2}', 'guides/*.{mp3,webp}'] },
  })],
  base: process.env.VITE_BASE || '/',
})