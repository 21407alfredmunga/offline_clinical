import { test } from '@playwright/test'
import { IDLE_URL, login, openPatient, setNodeDown } from './helpers'

const DIR = process.env.SCREENS_DIR ?? 'test-results/screens'

test('screenshots for visual review', async ({ page }, info) => {
  test.setTimeout(90_000)
  const shot = (n: string) => page.screenshot({ path: `${DIR}/${info.project.name}-${n}.png`, fullPage: true })
  await page.goto(IDLE_URL)
  await page.getByLabel('Username').waitFor()
  await shot('1-login')
  await login(page, 'nurse1', IDLE_URL)
  await page.getByRole('searchbox', { name: 'Find patient' }).fill('Achieng')
  await page.getByText('Similar name — check clinic ID').first().waitFor()
  await shot('2-landing-results')
  await openPatient(page, 'Achieng', 'Achieng Synthetic', 'CE-0001')
  await shot('3-patient')
  await page.getByRole('button', { name: /details/i }).click()
  await page.getByRole('dialog', { name: 'Patient details' }).waitFor()
  await shot('4-details')
  await page.getByRole('heading', { name: /^Locked — /  }).waitFor({ timeout: 10_000 })
  await shot('5-locked')
  // The node-down wait outlasts 2 s, so use the long-idle server for it.
  await login(page)
  await setNodeDown(page)
  await page.getByRole('button', { name: 'What to do' }).waitFor({ timeout: 25_000 })
  await shot('6-node-down')
  await page.getByRole('button', { name: 'What to do' }).click()
  await page.getByRole('dialog', { name: 'Downtime: clinic node unreachable' }).waitFor()
  await shot('7-downtime-dialog')
})
