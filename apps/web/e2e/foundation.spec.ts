import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { IDLE_URL, login, openMoreOnPhone, openPatient, setNodeDown, signOutViaUi } from './helpers'

test('a: patient switching never shows the previous patient', async ({ page }) => {
  test.setTimeout(120_000)
  await login(page)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  // Every critical fact must be visible as text at every viewport (alerts strip on phone, patient column otherwise).
  const safety = page.getByRole('region', { name: 'Safety' })
  for (const text of [/Penicillin/, /Postpartum haemorrhage/]) await expect(safety.getByText(text)).toBeVisible()
  // Pins both layouts: facts list on phone, Safety region at 768px and up.
  const home = page.viewportSize()!.width < 768 ? page.getByRole('list', { name: 'Patient facts' }) : safety
  for (const text of [/postpartum/i, /62 kg/]) await expect(home.getByText(text).first()).toBeVisible()
  await expect(page.getByRole('main').getByText(/none recorded/i).last()).toBeVisible()
  // Switches go through search; the slow-response race is covered by unit tests, not here.
  // The rail's recent list intentionally names earlier patients; the page itself must not.
  const body = page.getByRole('main')
  let prev = 'Achieng'
  for (let i = 0; i < 50; i++) {
    const next = prev === 'Achieng' ? 'Otieno' : 'Achieng'
    await page.goBack()
    await openPatient(page, next, `${next} Synthetic`)
    await expect(body).not.toContainText(prev)
    await expect(body).toContainText(next)
    if (next === 'Otieno') await expect(page.locator('body')).not.toContainText(/Penicillin|Postpartum haemorrhage/)
    prev = next
  }
})

test('b: idle lock hides PHI and unlock opens no patient', async ({ page }) => {
  await login(page, 'nurse1', IDLE_URL)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  await expect(page.getByRole('heading', { name: /^Locked — /  })).toBeVisible({ timeout: 10_000 })
  await expect(page.locator('body')).not.toContainText('Achieng')
  await page.getByLabel('Password').fill('demo')
  await page.getByRole('button', { name: 'Unlock' }).click()
  await expect(page.getByRole('heading', { name: /^Locked — /  })).toBeHidden()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('searchbox', { name: 'Find patient' })).toBeVisible()
  await page.waitForTimeout(1000) // settle window: a wrongly reopened patient would load by now
  await expect(page.locator('body')).not.toContainText('Achieng')
  await expect(page.getByRole('region', { name: 'Patient identity' })).toHaveCount(0)
})

async function expectNoSevere(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  const severe = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(severe.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
}

test('c: node unreachable shows banner', async ({ page }) => {
  await login(page)
  await expect(page.getByRole('status', { name: 'Clinic node and hub connected' })).toBeVisible()
  // Dev-only: setOffline/page.route cannot reach MSW, so this flips the mock module the dev server serves.
  await setNodeDown(page)
  await expect(page.getByText('Clinic node unreachable. Nothing new can be saved.')).toBeVisible({ timeout: 25_000 })
  await page.getByRole('button', { name: 'What to do' }).click()
  await expect(page.getByRole('dialog', { name: 'Downtime: clinic node unreachable' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await expectNoSevere(page)
})

test('e: solo shift toggles the mode and never grants Dispensing', async ({ page }) => {
  for (const user of ['nurse1', 'co1']) {
    await login(page, user)
    await openMoreOnPhone(page)
    const toggle = page.getByRole('button', { name: 'Solo shift' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('link', { name: 'Dispensing' })).toHaveCount(0)
    await toggle.click()
    // The label and aria-pressed prove the mode changed; capabilities, not mode, gate nav.
    const back = page.getByRole('button', { name: 'Solo shift' })
    await expect(back).toHaveAttribute('aria-pressed', 'true')
    if (page.viewportSize()!.width !== 768) await expect(back).toContainText('Solo shift on') // the icon rail shows state via aria-pressed only
    await expect(page.getByRole('link', { name: 'Dispensing' })).toHaveCount(0)
    await back.click()
    await expect(page.getByRole('button', { name: 'Solo shift' })).toHaveAttribute('aria-pressed', 'false')
    await signOutViaUi(page)
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  }
})

test('d: axe has no serious or critical violations', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await expectNoSevere(page)
  await login(page)
  await expectNoSevere(page)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  await expect(page.getByLabel('Sync status')).toBeVisible()
  await expectNoSevere(page)
  await page.getByRole('button', { name: /details/i }).click()
  await expect(page.getByRole('dialog', { name: 'Patient details' })).toBeVisible()
  await expectNoSevere(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Patient details' })).toBeHidden()
  await expect(page.getByRole('button', { name: /details/i })).toBeFocused()
})

const SIMILAR = 'Similar name — check clinic ID'

test('f: recents list opened patients and are cleared for the next user', async ({ page }) => {
  await login(page)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  await page.goBack()
  await openPatient(page, 'Otieno', 'Otieno Synthetic')
  const phoneTab = page.getByRole('button', { name: 'Patients', exact: true })
  if (await phoneTab.isVisible()) {
    await phoneTab.click()
    await expect(page.getByRole('heading', { name: 'Recent patients' })).toBeVisible()
    await expect(page.getByRole('main')).toContainText('Achieng Synthetic')
    await expect(page.getByRole('main')).toContainText('Otieno Synthetic')
  } else {
    const rail = page.locator('aside')
    if (page.viewportSize()!.width === 768) {
      await expect(rail.getByRole('link', { name: 'Achieng Synthetic' })).toBeVisible()
      await expect(rail.getByRole('link', { name: 'Otieno Synthetic' })).toBeVisible()
    } else {
      await expect(rail.getByRole('heading', { name: 'Recent' })).toBeVisible()
      await expect(rail).toContainText('Achieng Synthetic')
      await expect(rail).toContainText('Otieno Synthetic')
    }
  }
  await signOutViaUi(page)
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await login(page, 'co1')
  await expect(page.locator('body')).not.toContainText(/Achieng|Otieno/)
})

test('g: similar names are flagged and estimated age shows ~', async ({ page }) => {
  await login(page)
  await page.getByRole('searchbox', { name: 'Find patient' }).fill('Achieng')
  const rows = page.getByRole('link', { name: /Achieng/ })
  await expect(rows).toHaveCount(2)
  await expect(page.getByText(SIMILAR)).toHaveCount(2)
  await expect(rows.filter({ hasText: 'CE-0004' }).getByText(/~\d/)).toBeVisible()
  await expect(rows.filter({ hasText: 'CE-0001' }).getByText(/~\d/)).toHaveCount(0)
})

test('h: next step shows for Achieng only', async ({ page }) => {
  await login(page)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  const next = page.getByRole('region', { name: 'Next step' })
  await expect(next).toBeVisible()
  await expect(next.getByRole('link', { name: 'Open checklist' })).toBeVisible()
  await page.goBack()
  await openPatient(page, 'Otieno', 'Otieno Synthetic')
  await expect(page.getByRole('region', { name: 'Next step' })).toHaveCount(0)
})

test('i: downtime keeps the patient visible, dialog lists steps, recovery clears notice', async ({ page }) => {
  test.setTimeout(90_000)
  await login(page)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  await setNodeDown(page)
  await page.getByRole('button', { name: 'What to do' }).click({ timeout: 25_000 })
  const dialog = page.getByRole('dialog', { name: 'Downtime: clinic node unreachable' })
  await expect(dialog.getByRole('listitem')).toHaveCount(4)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  const notice = page.getByText(/Last loaded .* read only while the clinic node is unreachable/)
  await expect(page.getByRole('region', { name: 'Patient identity' })).toContainText('Achieng Synthetic')
  await expect(notice).toBeVisible()
  await page.evaluate(async () => {
    const url = '/src/shared/api/mocks/handlers.ts'
    ;(await import(/* @vite-ignore */ url)).setNodeDown(false)
  })
  await expect(notice).toBeHidden({ timeout: 30_000 })
})

test('j: axe on landing results, next step, downtime dialog, lock screen', async ({ page }) => {
  test.setTimeout(90_000)
  await login(page)
  await page.getByRole('searchbox', { name: 'Find patient' }).fill('Achieng')
  await expect(page.getByText(SIMILAR)).toHaveCount(2)
  await expectNoSevere(page)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  await expect(page.getByRole('region', { name: 'Next step' })).toBeVisible()
  await expectNoSevere(page)
  await setNodeDown(page)
  await page.getByRole('button', { name: 'What to do' }).click({ timeout: 25_000 })
  await expect(page.getByRole('dialog', { name: 'Downtime: clinic node unreachable' })).toBeVisible()
  await expectNoSevere(page)
  await page.keyboard.press('Escape')
  await login(page, 'nurse1', IDLE_URL)
  await expect(page.getByRole('heading', { name: /^Locked — / })).toBeVisible({ timeout: 10_000 })
  await expectNoSevere(page)
})

test('k: tablet keeps column and chart side by side with Next step above the fold', async ({ page }) => {
  test.skip(page.viewportSize()!.width !== 768, 'tablet only')
  await login(page)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  const rail = await page.locator('aside').boundingBox()
  const column = await page.getByRole('group', { name: 'Patient summary' }).boundingBox()
  const next = await page.getByRole('region', { name: 'Next step' }).boundingBox()
  expect(rail!.width).toBeLessThanOrEqual(80)
  expect(next!.x).toBeGreaterThanOrEqual(column!.x + column!.width - 1)
  expect(next!.y + next!.height).toBeLessThan(1024)
  await expect(page.locator('aside').getByRole('link', { name: 'Emergency checklists' })).toBeVisible()
})

test('l: patient page does not scroll the page at 1280x720', async ({ page }) => {
  test.skip(page.viewportSize()!.width !== 1280, 'desktop only')
  await login(page)
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  const over = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  expect(over).toBeLessThanOrEqual(0)
})
