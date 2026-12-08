import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

// Vite = the dev server + bundler.
// - react(): lets Vite understand JSX
// - tailwindcss(): turns Tailwind classes into real CSS
// - VitePWA(): makes the app installable ("Add to Home Screen") and work offline-ish
export default defineConfig({
  // Put built files at the top level (no assets/ folder) so the site can also be
  // deployed by simple drag-and-drop upload.
  build: { assetsDir: '' },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate', // phones get new versions automatically
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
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
