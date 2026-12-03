import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from '@/shared/api/mocks/server'
import { setNodeDown } from '@/shared/api/mocks/handlers'
import { mkSession } from '@/test/factories'
import { lock, signOut, signIn, getSession, getSessionStatus, useSession } from '@/shared/session/session'
import { QueryClientProvider } from '@tanstack/react-query'
import { addRecent, getRecents } from '@/shared/profile/recentPatients'
import { queryClient } from './queryClient'
import { appRoutes } from './router'

async function renderAs(user: string, path = '/') {
  await signIn(user, 'demo')
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] })
  function Harness() {
    useSession() // rerender on session change, as the real gate does
    return (
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    )
  }
  render(<Harness />)
  return router
}

test('physician is a label not a role', async () => {
  await renderAs('co1')
  expect(within(screen.getByRole('complementary')).getByText('Clinical officer (physician)')).toBeInTheDocument()
})

test('nurse sees role label and only nurse nav', async () => {
  await renderAs('nurse1')
  expect(within(screen.getByRole('complementary')).getByText('Nurse')).toBeInTheDocument()
  const nav = screen.getByRole('navigation', { name: 'Workspace' })
  expect(within(nav).getByRole('link', { name: 'eMAR' })).toBeInTheDocument()
  expect(within(nav).queryByRole('link', { name: 'Dispensing' })).toBeNull()
})

test('toggle switches between My role and Solo shift', async () => {
  await renderAs('nurse1')
  const btn = screen.getByRole('button', { name: 'Solo shift' })
  expect(btn).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(btn)
  await waitFor(() => expect(getSession()?.workspace_mode).toBe('solo_shift'))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Solo shift' })).toHaveAttribute('aria-pressed', 'true'))
  const on = screen.getByRole('button', { name: 'Solo shift' })
  expect(on).toHaveTextContent('Solo shift on')
  expect(on).toHaveClass('bg-accent-tint')
})

test('Lock button locks the session', async () => {
  await renderAs('nurse1')
  await userEvent.click(screen.getByRole('button', { name: 'Lock' }))
  expect(getSessionStatus()).toBe('locked')
})

test.each([
  ['county_viewer', ['county.reports']],
  ['clinic_admin', ['admin.node', 'patient.search']],
] as const)('%s gets no patient route content', async (role, capabilities) => {
  server.use(
    http.post('*/api/v1/sessions', () =>
      HttpResponse.json(mkSession({ roles: [role], capabilities: [...capabilities] })),
    ),
  )
  await renderAs('x', '/patients/PT-0001')
  expect(screen.getByText('Not available for your role.')).toBeInTheDocument()
  expect(screen.queryByText(/PT-0001/)).toBeNull()
})

test('Sign out goes through the user menu and a confirm step', async () => {
  await renderAs('nurse1')
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: /Nurse One/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveTextContent('Sign out Nurse One (Synthetic)? Unsaved work will be cleared.')
  expect(getSession()).not.toBeNull()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(getSession()).not.toBeNull()
  await userEvent.click(screen.getByRole('button', { name: /Nurse One/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }))
  expect(getSession()).toBeNull()
})

test('nav item path renders heading and phase placeholder', async () => {
  await renderAs('nurse1', '/emar')
  expect(screen.getByRole('heading', { level: 1, name: 'eMAR' })).toBeInTheDocument()
  expect(screen.getByText(/Coming in Phase/)).toBeInTheDocument()
})

test('ungranted path shows no content', async () => {
  await renderAs('nurse1', '/dispensing')
  expect(screen.getByText('Not available for your role.')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { level: 1, name: 'Dispensing' })).toBeNull()
})

test('landing has no duplicate nav cards; unknown patient shows non-revealing error', async () => {
  const router = await renderAs('pharm1')
  const main = screen.getByRole('main')
  expect(within(main).queryByRole('link', { name: 'Dispensing' })).toBeNull()
  await act(() => router.navigate('/patients/PT-1'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Not available for your role, or not found.')
})

describe('rail (desktop)', () => {
  const rail = () => within(screen.getByRole('complementary'))

  test('logo is a home link and Find patient is visible on every signed-in route', async () => {
    const router = await renderAs('nurse1', '/emar')
    expect(rail().getByRole('link', { name: /Clinic Edge/ })).toHaveAttribute('href', '/')
    for (const path of ['/emar', '/triage', '/', '/nope']) {
      await act(() => router.navigate(path))
      expect(rail().getByRole('button', { name: 'Find patient' })).toBeVisible()
    }
  })

  test('Find patient goes home and focuses the search without a query string', async () => {
    const router = await renderAs('nurse1', '/emar')
    await userEvent.click(rail().getByRole('button', { name: 'Find patient' }))
    expect(router.state.location.pathname).toBe('/')
    expect(router.state.location.search).toBe('')
    await waitFor(() => expect(document.getElementById('patient-search')).toHaveFocus())
  })

  test('Find patient is hidden for roles that cannot search patients', async () => {
    server.use(http.post('*/api/v1/sessions', () => HttpResponse.json(mkSession({ roles: ['county_viewer'], capabilities: ['county.reports'] }))))
    await renderAs('x')
    expect(rail().queryByRole('button', { name: 'Find patient' })).toBeNull()
  })

  test('recents list age, sex, clinic ID and mark the open patient', async () => {
    const router = await renderAs('nurse1', '/patients/PT-0001')
    await screen.findByRole('region', { name: 'Patient identity' })
    const item = await rail().findByRole('link', { name: /Achieng Synthetic/ })
    expect(item).toHaveTextContent(/\d+ y · F · CE-0001/)
    expect(item).toHaveAttribute('aria-current', 'page')
    await act(() => router.navigate('/patients/PT-0002'))
    await waitFor(() => expect(screen.getByRole('region', { name: 'Patient identity' })).toHaveTextContent('Otieno Synthetic'))
    const links = await rail().findAllByRole('link', { name: /Synthetic/ })
    expect(links.map((l) => l.textContent)).toEqual([expect.stringContaining('Otieno'), expect.stringContaining('Achieng')])
    expect(links[0]).toHaveAttribute('aria-current', 'page')
    expect(links[1]).not.toHaveAttribute('aria-current')
  })

  test('a recent with an estimated age keeps the ~ and is spoken as "about"', async () => {
    await renderAs('nurse1', '/emar')
    act(() => addRecent({ patient_id: 'PT-8', full_name: 'Estimated Age', age_years: 40, birth_date_precision: 'estimated', sex: 'female', local_clinic_id: 'CE-8' }))
    const item = await rail().findByRole('link', { name: /Estimated Age/ })
    expect(item).toHaveTextContent('~40 y')
    expect(item).toHaveTextContent('about 40 years')
  })

  test('a recent with unknown age reads Age unknown', async () => {
    await renderAs('nurse1', '/emar')
    act(() => addRecent({ patient_id: 'PT-7', full_name: 'No Age', age_years: null, birth_date_precision: 'unknown', sex: 'male', local_clinic_id: 'CE-7' }))
    expect(await rail().findByRole('link', { name: /No Age/ })).toHaveTextContent('Age unknown')
  })

  test('recents survive a patient switch but not lock or sign-out', async () => {
    const router = await renderAs('nurse1', '/patients/PT-0001')
    await rail().findByRole('link', { name: /Achieng/ })
    await act(() => router.navigate('/patients/PT-0002'))
    await waitFor(() => expect(rail().getAllByRole('link', { name: /Synthetic/ })).toHaveLength(2))
    await act(() => lock('manual'))
    expect(rail().queryByRole('link', { name: /Synthetic/ })).toBeNull()
  })

  test('a different user signing in sees no recents', async () => {
    const router = await renderAs('nurse1', '/patients/PT-0001')
    await rail().findByRole('link', { name: /Achieng/ })
    await act(() => router.navigate('/'))
    await act(async () => void (await signOut()))
    await act(async () => { await signIn('co1', 'demo') })
    expect(await screen.findByRole('navigation', { name: 'Workspace' })).toBeInTheDocument() // the co1 rail rendered
    expect(getRecents()).toEqual([])
    expect(rail().queryByRole('link', { name: /Synthetic/ })).toBeNull()
  })

  test('recents rail never carries safety facts', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    const item = await rail().findByRole('link', { name: /Achieng/ })
    expect(screen.getByRole('complementary')).not.toHaveTextContent(/Penicillin|Postpartum|Red flag/)
    expect(item).not.toHaveTextContent(/Penicillin|Postpartum|Red flag/)
  })

  test('Escape on the user menu closes it; focus returns to the toggle after Cancel', async () => {
    await renderAs('nurse1')
    const toggle = screen.getByRole('button', { name: /Nurse One/ })
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
    await userEvent.click(toggle)
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(toggle).toHaveFocus()
  })

  test('recents hidden for roles that cannot open patients', async () => {
    server.use(http.post('*/api/v1/sessions', () => HttpResponse.json(mkSession({ roles: ['county_viewer'], capabilities: ['county.reports'] }))))
    await renderAs('x')
    act(() => addRecent({ patient_id: 'PT-9', full_name: 'Leak Test', age_years: 1, birth_date_precision: 'exact', sex: 'male', local_clinic_id: 'CE-9' }))
    expect(screen.queryByText(/Leak Test/)).toBeNull()
  })

  test('recents never touch web storage', async () => {
    const local = vi.spyOn(Storage.prototype, 'setItem')
    await renderAs('nurse1', '/patients/PT-0001')
    await rail().findByRole('link', { name: /Achieng/ })
    expect(local.mock.calls.flat().join('|')).not.toMatch(/Achieng|PT-0001|CE-0001/)
    local.mockRestore()
  })
})

describe('quiet status (desktop)', () => {
  test('healthy: Online in the rail, no banner; before the first answer neither', async () => {
    await renderAs('nurse1', '/emar')
    expect(screen.queryByRole('status')).toBeNull()
    expect(await within(screen.getByRole('complementary')).findByRole('status', { name: 'Clinic node and hub connected' })).toHaveTextContent('Online')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  test('unreachable: danger banner and indicator', async () => {
    await renderAs('nurse1', '/emar')
    setNodeDown(true)
    await act(() => queryClient.invalidateQueries({ queryKey: ['node-health'] }))
    expect(await screen.findByText('Clinic node unreachable. Nothing new can be saved.')).toBeInTheDocument()
    expect(within(screen.getByRole('complementary')).getByText('Node unreachable')).toBeInTheDocument()
  })
})

describe('phone tab bar (390px)', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width: 767px'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  test('shows Patients, Queue, Emergency, More; no rail', async () => {
    await renderAs('nurse1', '/emar')
    expect(screen.queryByRole('complementary')).toBeNull()
    const bar = within(screen.getByRole('navigation', { name: 'Main' }))
    for (const name of ['Patients', 'More']) expect(bar.getByRole('button', { name })).toBeInTheDocument()
    for (const name of ['Queue', 'Emergency']) expect(bar.getByRole('link', { name })).toBeInTheDocument()
  })

  test('healthy: Online indicator on the phone, no banner', async () => {
    await renderAs('nurse1', '/emar')
    expect(await screen.findByRole('status', { name: 'Clinic node and hub connected' })).toHaveTextContent('Online')
    expect(screen.queryByText(/Hub last synced|unreachable/)).toBeNull()
  })

  test('Queue and Emergency are hidden when the role has neither', async () => {
    await renderAs('pharm1', '/')
    const bar = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(bar.queryByText('Emergency')).toBeNull()
    expect(bar.getByText('Queue')).toBeInTheDocument()
    expect(bar.getByText('Patients')).toBeInTheDocument()
    expect(bar.getByText('More')).toBeInTheDocument()
  })

  test('More lists remaining nav, Solo shift, Lock and Sign out', async () => {
    await renderAs('nurse1', '/')
    await userEvent.click(screen.getByRole('button', { name: 'More' }))
    const sheet = within(screen.getByRole('dialog'))
    expect(sheet.getByRole('link', { name: 'eMAR' })).toBeInTheDocument()
    expect(sheet.getByRole('button', { name: 'Solo shift' })).toBeInTheDocument()
    expect(sheet.getByRole('button', { name: 'Lock' })).toBeInTheDocument()
    await userEvent.click(sheet.getByRole('button', { name: 'Sign out' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Unsaved work will be cleared.')
    expect(getSession()).not.toBeNull()
  })

  test('focus returns to the More tab after the sheet closes (Esc) and after confirm Cancel', async () => {
    await renderAs('nurse1', '/')
    const more = screen.getByRole('button', { name: 'More' })
    await userEvent.click(more)
    await userEvent.keyboard('{Escape}') // jsdom does not synthesise Esc on dialogs
    act(() => void screen.getByRole('dialog').dispatchEvent(new Event('close')))
    expect(more).toHaveFocus()
    await userEvent.click(more)
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(more).toHaveFocus()
  })

  test('Patients goes home and focuses search', async () => {
    const router = await renderAs('nurse1', '/emar')
    await userEvent.click(screen.getByRole('button', { name: 'Patients' }))
    expect(router.state.location.pathname).toBe('/')
    await waitFor(() => expect(document.getElementById('patient-search')).toHaveFocus())
  })
})

describe('icon rail (768-1023px)', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width: 1023px'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
  })
  afterEach(() => vi.unstubAllGlobals())
  const rail = () => within(screen.getByRole('complementary'))

  test('every rail function is reachable by accessible name, with no visible labels', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    await rail().findByRole('link', { name: 'Achieng Synthetic, CE-0001' })
    expect(rail().getByRole('link', { name: 'Clinic Edge' })).toHaveAttribute('href', '/')
    expect(rail().getByRole('button', { name: 'Find patient' })).toBeInTheDocument()
    expect(rail().getByRole('link', { name: 'Achieng Synthetic, CE-0001' })).toHaveAttribute('aria-current', 'page')
    expect(rail().getByRole('link', { name: 'Achieng Synthetic, CE-0001' })).toHaveAttribute('title', 'Achieng Synthetic, CE-0001')
    const nav = within(screen.getByRole('navigation', { name: 'Workspace' }))
    expect(nav.getByRole('link', { name: 'eMAR' })).toHaveAttribute('href', '/emar')
    expect(nav.getByRole('link', { name: 'Emergency checklists' })).toBeInTheDocument()
    expect(rail().getByRole('button', { name: 'Solo shift' })).toHaveAttribute('aria-pressed', 'false')
    expect(rail().getByRole('button', { name: 'Lock' })).toBeInTheDocument()
    expect(rail().getByRole('button', { name: /Nurse One \(Synthetic\)/ })).toHaveAccessibleName(/Nurse/)
    expect(await rail().findByRole('status', { name: 'Clinic node and hub connected' })).toBeInTheDocument()
    expect(screen.getByRole('complementary')).not.toHaveTextContent('Emergency checklists')
  })

  test('recent tiles show the last 4 characters of the clinic ID', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    const tile = await rail().findByRole('link', { name: 'Achieng Synthetic, CE-0001' })
    expect(tile).toHaveTextContent('0001')
    expect(tile).not.toHaveTextContent('CE-')
  })

  test('Find patient, Lock and the user menu still work', async () => {
    const router = await renderAs('nurse1', '/emar')
    await userEvent.click(rail().getByRole('button', { name: 'Find patient' }))
    expect(router.state.location.pathname).toBe('/')
    await userEvent.click(rail().getByRole('button', { name: /Nurse One/ }))
    await userEvent.click(rail().getByRole('button', { name: 'Sign out' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Sign out Nurse One (Synthetic)?')
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    await userEvent.click(rail().getByRole('button', { name: 'Lock' }))
    expect(getSessionStatus()).toBe('locked')
  })

  test('patient column and chart sit side by side, column first; no phone layout', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    const column = await screen.findByRole('group', { name: 'Patient summary' })
    const panel = screen.getByRole('tabpanel')
    expect(column.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(column.nextElementSibling).toContainElement(panel)
    expect(column.parentElement).toHaveClass('md:grid-cols-[20rem_minmax(0,1fr)]')
    expect(screen.queryByRole('list', { name: 'Patient facts' })).toBeNull()
    expect(within(panel).getByRole('region', { name: 'Next step' })).toBeInTheDocument()
  })

  test('visible short labels, quiet status text, Solo state and Synthetic marker are all text at 768', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    await rail().findByRole('link', { name: 'Achieng Synthetic, CE-0001' })
    for (const text of ['Find', 'Recent', 'Queue', 'Triage', 'Emerg.', 'eMAR', 'Solo', 'Lock', 'Synthetic']) expect(rail().getByText(text)).toBeVisible()
    expect(await rail().findByText('Online')).toBeInTheDocument()
    expect(rail().queryByText('On')).toBeNull()
    await userEvent.click(rail().getByRole('button', { name: 'Solo shift' }))
    expect(await rail().findByText('On')).toBeInTheDocument()
    expect(rail().getByRole('button', { name: 'Solo shift' })).toHaveClass('bg-accent-tint')
  })

  test('tab row: status text beside the dot (never a bare dot); Phase 2 tabs are compact with one note', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    const tablist = await screen.findByRole('tablist')
    expect(await within(tablist.parentElement!).findByText('Online')).toBeInTheDocument()
    expect(tablist).not.toHaveTextContent('Phase 2')
    expect(within(tablist).getByRole('tab', { name: 'Referrals' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('Vitals, medicines, labs and referrals: Phase 2')).toBeInTheDocument()
  })

  test('problem state shows a short word in the rail', async () => {
    await renderAs('nurse1', '/emar')
    await rail().findByText('Online')
    setNodeDown(true)
    await act(() => queryClient.invalidateQueries({ queryKey: ['node-health'] }))
    expect(await rail().findByText('Down')).toBeInTheDocument()
  })
})
