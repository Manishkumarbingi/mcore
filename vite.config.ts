import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string }
const [pkgMajor = '2', pkgMinor = '0'] = pkg.version.split('.')
process.env.VITE_APP_VERSION ||= `${pkgMajor}.${pkgMinor}`

const base = process.env.BASE_PATH || '/'

export default defineConfig({
  base,
  server: {
    proxy: {
      '/manish-ipo-pulse': {
        target: 'https://manishkumarbingi.github.io',
        changeOrigin: true,
      },
      '/registrar-mufg': {
        target: 'https://in.mpms.mufg.com',
        changeOrigin: true,
        cookieDomainRewrite: 'localhost',
        rewrite: (p) => p.replace(/^\/registrar-mufg/, ''),
      },
      '/registrar-skyline': {
        target: 'https://www.skylinerta.com',
        changeOrigin: true,
        cookieDomainRewrite: 'localhost',
        rewrite: (p) => p.replace(/^\/registrar-skyline/, ''),
      },
      '/portal-kfintech': {
        target: 'https://ipostatus.kfintech.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/portal-kfintech/, ''),
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
      },
      devOptions: {
        enabled: false,
        type: 'module',
      },
      includeAssets: ['favicon.svg', 'mcore-logo.svg', 'apple-touch-icon.png'],
      manifest: {
        name: "MCore — Manish's Personal Hub",
        short_name: 'MCore',
        description: 'Personal hub for bills, notifications, finance, and daily management',
        theme_color: '#082017',
        background_color: '#082017',
        display: 'standalone',
        orientation: 'portrait',
        start_url: `${base}?source=pwa`,
        scope: base,
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
})
