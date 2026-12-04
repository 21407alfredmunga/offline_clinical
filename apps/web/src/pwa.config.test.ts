import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pwaOptions } from '../pwa.options'

test('service worker never caches api', () => {
  expect(pwaOptions.workbox?.runtimeCaching).toBeUndefined()
  expect(pwaOptions.registerType).toBe('prompt')
  expect(pwaOptions.devOptions?.enabled).toBeFalsy()
  expect(pwaOptions.workbox?.navigateFallbackDenylist?.some((r) => r.test('/api/v1/patients'))).toBe(true)
  expect(pwaOptions.workbox?.globIgnores).toContain('**/mockServiceWorker.js')
})

test('production build ships no MSW worker and precaches no api', { timeout: 120_000 }, () => {
  const root = join(__dirname, '..')
  const out = mkdtempSync(join(tmpdir(), 'ce-build-'))
  try {
    execFileSync(join(root, 'node_modules/.bin/vite'), ['build', '--outDir', out, '--emptyOutDir'], { cwd: root, stdio: 'pipe' })
    expect(existsSync(join(out, 'mockServiceWorker.js'))).toBe(false)
    const sw = readFileSync(join(out, 'sw.js'), 'utf8')
    expect(sw).not.toMatch(/mockServiceWorker|\/api\//)
    expect(readdirSync(out)).toContain('manifest.webmanifest')
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})
