import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      // Keep the Inter font (Filipino/English letters) for offline use too.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}', 'assets/inter-latin-*.woff2'],
      },
      manifest: {
        name: 'Kapit Dagat-Dagatan',
        short_name: 'Kapit',
        description: 'Emergency app ng Barangay NBBS Dagat-Dagatan',
        lang: 'tl',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f5f3',
        theme_color: '#c62828',
        // TODO: add 192x192 and 512x512 PNG icons once the final logo is designed
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        ],
      },
    }),
  ],
})
