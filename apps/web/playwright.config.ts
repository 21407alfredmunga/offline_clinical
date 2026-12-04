import { defineConfig, devices } from '@playwright/test'

const screens = process.env.SCREENS === '1'

export default defineConfig({
  testDir: 'e2e',
  testIgnore: screens ? 'foundation.spec.ts' : 'screens.spec.ts',
  outputDir: 'test-results',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  // Two dev servers: the main one never idle-locks mid-test (axe, 50x loop); the 4 s one is only for lock journeys.
  webServer: [
    { command: 'VITE_MOCK=1 VITE_IDLE_LOCK_MS=600000 corepack pnpm dev --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false, timeout: 60_000 },
    { command: 'VITE_MOCK=1 VITE_IDLE_LOCK_MS=4000 corepack pnpm dev --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false, timeout: 60_000 },
  ],
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: false } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 }, isMobile: false } },
  ],
})
