import type { VitePWAOptions } from 'vite-plugin-pwa'

// Static build files only: no runtimeCaching, so API responses never enter a service-worker cache.
export const pwaOptions: Partial<VitePWAOptions> = {
  registerType: 'prompt',
  devOptions: { enabled: false },
  manifest: {
    name: 'Clinic Edge',
    short_name: 'Clinic Edge',
    display: 'standalone',
    theme_color: '#171717',
    background_color: '#ffffff',
    icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
    globIgnores: ['**/mockServiceWorker.js'],
    navigateFallbackDenylist: [/^\/api\//],
  },
}
