import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

// Vite = the dev server + bundler.
// - react(): lets Vite understand JSX
// - tailwindcss(): turns Tailwind classes into real CSS
// - VitePWA(): makes the app installable ("Add to Home Screen") and work offline-ish
//
// NOTE: keep the default build.assetsDir ('assets'). The PWA plugin uses it to decide
// which files are "fingerprinted" and never need re-checking. Setting it to '' made
// index.html count as fingerprinted too, so phones/laptops kept an old copy forever.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate', // new versions install and take over automatically
      injectRegister: false, // we register it ourselves in src/main.jsx (with update checks)
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: {
        cleanupOutdatedCaches: true, // delete old offline copies after an update
        clientsClaim: true,
        skipWaiting: true,
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        globIgnores: ['index-*.js'], // rescue files for old cached pages (in public/), not part of the app
      },
      manifest: {
        name: 'Secret Santa',
        short_name: 'Santa',
        description: 'Our family & friends Secret Santa',
        theme_color: '#B3362F',
        background_color: '#FBF4EA',
        display: 'standalone', // opens full-screen like a real app, no browser bar
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
