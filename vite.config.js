import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
// `npm run dev:phone` (mode "phone"): HTTPS with a self-signed certificate on
// the local WiFi, so a real phone can test GPS, camera and install (browsers
// only allow those on HTTPS). The phone shows a "Not secure" warning once.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    ...(mode === 'phone' ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'],
      // Keep the Inter font (Filipino/English letters) for offline use too.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}', 'assets/inter-latin-*.woff2'],
      },
      manifest: {
        // Full name: install screen and app list. Short name: under the icon
        // on the home screen (about 12 letters fit on an iPhone).
        name: 'Kapit Emergency App',
        short_name: 'Kapit',
        description: 'Emergency app ng Barangay NBBS Dagat-Dagatan',
        lang: 'tl',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f5f3',
        theme_color: '#c62828',
        // PNG icons are made from public/icon.svg; Android needs PNGs to offer
        // "Install app". Remake them if the logo changes.
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
}))
