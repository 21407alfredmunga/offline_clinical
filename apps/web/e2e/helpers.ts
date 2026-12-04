import { expect, type Page } from '@playwright/test'

export const IDLE_URL = 'http://localhost:4174' // 4 s idle-lock build

export async function login(page: Page, user = 'nurse1', url = '/') {
  await page.goto(url)
  await page.getByLabel('Username').fill(user)
  await page.getByLabel('Password').fill('demo')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('searchbox', { name: 'Find patient' })).toBeVisible()
}

export async function openPatient(page: Page, query: string, name: string, clinicId?: string) {
  const search = page.getByRole('searchbox', { name: 'Find patient' })
  await search.click()
  await search.fill(query)
  await page.getByRole('link', { name: new RegExp(clinicId ? `${name}.*${clinicId}` : name) }).first().click()
  await expect(page.getByRole('region', { name: 'Patient identity' })).toContainText(name)
}

// Dev-server only: setOffline and page.route cannot reach MSW's worker, so flip the same module instance the app uses.
export async function setNodeDown(page: Page) {
  await page.evaluate(async () => {
    const url = '/src/shared/api/mocks/handlers.ts'
    const m = await import(/* @vite-ignore */ url)
    m.setNodeDown(true)
  })
}

// Phone: Solo shift, Lock and Sign out live in the More sheet; desktop: Solo shift/Lock are in the rail.
export async function openMoreOnPhone(page: Page) {
  const more = page.getByRole('button', { name: 'More' })
  if (await more.isVisible()) await more.click()
}

// Sign out is behind a menu (desktop) or the More sheet (phone), then a confirm dialog.
export async function signOutViaUi(page: Page) {
  const signOut = page.getByRole('button', { name: 'Sign out', exact: true })
  if (!(await signOut.isVisible())) {
    const more = page.getByRole('button', { name: 'More' })
    if (await more.isVisible()) await more.click()
    else await page.locator('[aria-controls="user-menu"]').click()
  }
  await signOut.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out', exact: true }).click()
}
