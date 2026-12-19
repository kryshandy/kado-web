import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Seul le code livré avec l'application s'exécute. Absente en développement, où Vite injecte ses propres scripts.
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'"
const protection = { name: 'kado-csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }] }

const proxy = { '/api': 'http://127.0.0.1:8000' }

export default defineConfig({
  plugins: [
    react(),
    protection,
    VitePWA({
      registerType: 'prompt', // une caisse en pleine vente ne doit jamais se recharger toute seule
      manifest: {
        id: '/', name: 'Kado, cartes de fidélité', short_name: 'Kado', lang: 'fr', start_url: '/ouvrir', scope: '/',
        description: 'Toutes vos cartes de fidélité, même sans réseau.',
        display: 'standalone', background_color: '#016146', theme_color: '#016146', categories: ['shopping', 'business'],
        icons: [
          { src: '/web-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/web-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icone-masquable.png', sizes: '1024x1024', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Mon code client', url: '/app/code' },
          { name: 'Scanner un ticket', url: '/app/scanner' },
          { name: 'Ouvrir la caisse', url: '/caisse' },
        ],
      },
      workbox: {
        importScripts: ['notifications.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['**/icone-masquable.png', 'notifications.js'],
        // Les réponses de l'API ne sont jamais mises en cache ici : elles contiennent des données personnelles.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: { proxy },
  preview: { proxy },
  test: { environment: 'node' },
})
