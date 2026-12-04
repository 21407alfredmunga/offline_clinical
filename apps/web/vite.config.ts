/// <reference types="vitest/config" />
import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { pwaOptions } from './pwa.options'

export { pwaOptions }

// The MSW worker is dev-only; public/ would otherwise copy it into dist.
const dropMockWorker = (): Plugin => {
  let outDir = ''
  return {
    name: 'drop-mock-worker',
    apply: 'build',
    configResolved: (c) => { outDir = resolve(c.root, c.build.outDir) },
    closeBundle: { order: 'pre', handler: () => rmSync(resolve(outDir, 'mockServiceWorker.js'), { force: true }) },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA(pwaOptions), dropMockWorker()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    globals: true,
    restoreMocks: true,
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: 'src/test/setup.ts',
  },
})
