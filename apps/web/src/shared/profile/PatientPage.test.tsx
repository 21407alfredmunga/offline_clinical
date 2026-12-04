import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from '@/shared/api/mocks/server'
import { mkSession } from '@/test/factories'
import { queryClient } from '@/app/queryClient'
import { appRoutes } from '@/app/router'
import { signIn, signOut, lock, useSession } from '@/shared/session/session'
import { clearContext, getContext, switchPatient } from '@/shared/context/patientContext'
import { setProfileDelay, setNodeDown } from '@/shared/api/mocks/handlers'
import { PT_MATERNITY, PT_TB } from '@/shared/api/mocks/fixtures'

// Recents in the rail legitimately list opened patients; these checks are about the page content.
const pageText = () => within((document.querySelector('main') ?? document.body) as HTMLElement)

async function renderAs(user: string, path = '/') {
  await signIn(user, 'demo')
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] })
  function Harness() {
    useSession()
    return (
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    )
  }
  render(<Harness />)
  return router
}

const patientKeys = () => queryClient.getQueryCache().findAll({ queryKey: ['patient'] })
// An observer still mounted may re-create an empty, disabled query for the new context; what matters is that no data survives.
const withData = (key: string) => queryClient.getQueryCache().findAll({ queryKey: [key] }).filter((q) => q.state.data !== undefined)

test('nurse opens a patient and sees the identity line', async () => {
  await renderAs('nurse1', '/patients/PT-0001')
  expect(await pageText().findByText(/Achieng Synthetic/)).toBeInTheDocument()
  expect(screen.getByText('CE-0001')).toBeInTheDocument()
})

test('never shows previous patient while loading', async () => {
  setProfileDelay(PT_TB.patient_id, 500)
  const router = await renderAs('nurse1', '/patients/PT-0001')
  expect(await pageText().findByText(/Achieng/)).toBeInTheDocument()
  expect(await screen.findByText(/Penicillin/)).toBeInTheDocument() // positive control: the facts do render
  await act(() => router.navigate('/patients/PT-0002'))
  expect(pageText().queryByText(/Achieng/)).toBeNull()
  // Whole screen (rail included): the previous patient's safety facts must not linger anywhere.
  expect(screen.queryByText(/Penicillin/)).toBeNull()
  expect(screen.queryByText(/Postpartum haemorrhage/)).toBeNull()
  expect(screen.getByText('Loading patient…')).toBeInTheDocument()
  expect(await pageText().findByText(/Otieno/)).toBeInTheDocument()
  expect(screen.queryByText(/Penicillin/)).toBeNull()
  expect(screen.queryByText(/Postpartum haemorrhage/)).toBeNull()
})

test('stale_context for the current patient re-switches once then loads', async () => {
  await renderAs('nurse1', '/patients/PT-0001')
  await pageText().findByText(/Achieng/)
  // Another tab moves the server context behind the client's back.
  await act(async () => {
    await fetch(`${location.origin}/api/v1/sessions/current/context`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ patient_id: 'PT-0002', encounter_id: null }),
    })
  })
  const seq0 = getContext().seq
  await act(() => queryClient.invalidateQueries({ queryKey: ['patient'] }))
  await waitFor(() => expect(getContext().seq).toBe(seq0 + 1)) // exactly one re-switch
  expect(await pageText().findByText(/Achieng/)).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('repeated stale_context shows the message', async () => {
  server.use(
    http.get('*/api/v1/patients/:id/profile', () =>
      HttpResponse.json({ status: 409, code: 'stale_context', title: 'x' }, { status: 409, headers: { 'Content-Type': 'application/problem+json' } }),
    ),
  )
  let puts = 0
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'PUT' && request.url.endsWith('/sessions/current/context')) puts++
  })
  await renderAs('nurse1', '/patients/PT-0001')
  expect(await screen.findByRole('alert')).toHaveTextContent('Patient changed. Reload this patient to continue.')
  await new Promise((r) => setTimeout(r, 200)) // settle: a runaway retry loop would keep PUTting
  expect(puts).toBe(2) // initial open + exactly one silent re-switch
  server.events.removeAllListeners()
})

test('silent re-switch is available again after reopening a patient', async () => {
  let puts = 0
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'PUT' && request.url.endsWith('/sessions/current/context')) puts++
  })
  const forceStale = async () => {
    await act(async () => {
      await fetch(`${location.origin}/api/v1/sessions/current/context`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ patient_id: 'PT-0003', encounter_id: null }),
      })
    })
    const base = puts
    await act(() => queryClient.invalidateQueries({ queryKey: ['patient'] }))
    await waitFor(() => expect(puts).toBe(base + 1)) // the silent re-switch
    expect(await pageText().findByText(/Achieng/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  }
  const router = await renderAs('nurse1', '/patients/PT-0001')
  await pageText().findByText(/Achieng/)
  await forceStale() // uses A's silent retry
  await act(() => router.navigate('/patients/PT-0002'))
  await pageText().findByText(/Otieno/)
  await act(() => router.navigate('/patients/PT-0001'))
  await pageText().findByText(/Achieng/)
  await forceStale() // fresh open: available again
  server.events.removeAllListeners()
})

test('unknown patient shows non-revealing error with Try again', async () => {
  await renderAs('nurse1', '/patients/PT-9999')
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Not available for your role, or not found.')
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
})

test('node down while switching shows unavailable message', async () => {
  await signIn('nurse1', 'demo')
  setNodeDown(true)
  const router = createMemoryRouter(appRoutes, { initialEntries: ['/patients/PT-0001'] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const alerts = await screen.findAllByRole('alert')
  expect(alerts.some((a) => /A clinic service is unavailable/.test(a.textContent ?? ''))).toBe(true)
})

describe('reset clears an observed profile', () => {
  async function open() {
    const router = await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng/)
    expect(patientKeys()).toHaveLength(1)
    return router
  }
  test('lock', async () => {
    await open()
    const oldKey = patientKeys()[0].queryKey
    await act(() => lock('manual'))
    expect(queryClient.getQueryCache().find({ queryKey: oldKey })).toBeUndefined()
    expect(withData('patient')).toHaveLength(0)
    expect(pageText().queryByText(/Achieng/)).toBeNull()
  })
  test('sign out', async () => {
    await open()
    await act(async () => void (await signOut()))
    expect(withData('patient')).toHaveLength(0)
    expect(pageText().queryByText(/Achieng/)).toBeNull()
  })
  test('switching patient removes the old key', async () => {
    await open()
    const oldKey = patientKeys()[0].queryKey
    // Synchronous: must hold before any gcTime timer could run.
    act(() => {
      switchPatient('PT-0002').catch(() => undefined)
    })
    expect(queryClient.getQueryCache().find({ queryKey: oldKey })).toBeUndefined()
    expect(withData('patient')).toHaveLength(0)
    expect(pageText().queryByText(/Achieng/)).toBeNull()
  })
})

test('a cleared context is not restored by the mounted page', async () => {
  let puts = 0
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'PUT' && request.url.endsWith('/sessions/current/context')) puts++
  })
  await renderAs('nurse1', '/patients/PT-0001')
  await pageText().findByText(/Achieng/)
  const before = puts
  act(() => clearContext('idle_lock'))
  await new Promise((r) => setTimeout(r, 200))
  expect(getContext().patientId).toBeNull()
  expect(puts).toBe(before)
  server.events.removeAllListeners()
})

describe('search', () => {
  test('finds a patient, opens it, and leaves no trace in URL', async () => {
    const router = await renderAs('nurse1')
    await userEvent.type(screen.getByLabelText('Find patient'), 'otieno')
    const result = await screen.findByRole('link', { name: /Otieno Synthetic/ })
    expect(result).toHaveTextContent('CE-0002')
    expect(result).toHaveTextContent('Male')
    await userEvent.click(result)
    expect(router.state.location.pathname).toBe('/patients/PT-0002')
    expect(router.state.location.search).toBe('')
    expect(await pageText().findByText(/Otieno/)).toBeInTheDocument()
    expect(getContext().patientId).toBe('PT-0002')
  })

  test('input and results clear on reset and search cache is removed', async () => {
    await renderAs('nurse1')
    const box = screen.getByLabelText('Find patient')
    await userEvent.type(box, 'ach')
    await screen.findAllByRole('link', { name: /Achieng/ })
    expect(queryClient.getQueryCache().findAll({ queryKey: ['patient-search'] }).length).toBeGreaterThan(0)
    await act(() => lock('manual'))
    await waitFor(() => expect(withData('patient-search')).toHaveLength(0))
    expect(box).toHaveValue('')
    expect(screen.queryByRole('link', { name: /Achieng/ })).toBeNull()
  })

  test('not shown for roles that cannot open patients', async () => {
    server.use(
      http.post('*/api/v1/sessions', () =>
        HttpResponse.json(mkSession({ roles: ['clinic_admin'], capabilities: ['admin.node', 'patient.search'] })),
      ),
    )
    await renderAs('x')
    expect(screen.queryByLabelText('Find patient')).toBeNull()
  })
})

describe('phone patient page (<768px)', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width: 767px'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
  })
  afterEach(() => vi.unstubAllGlobals())
  const safety = () => within(screen.getByRole('region', { name: 'Safety' }))

  test('compact header: back link, avatar, name, one-line summary', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng/)
    const identity = screen.getByRole('region', { name: 'Patient identity' })
    expect(within(identity).getByRole('link', { name: 'Back to patient search' })).toHaveAttribute('href', '/')
    expect(within(identity).getByText('AS')).toBeInTheDocument()
    expect(within(identity).getByRole('heading', { level: 1 })).toHaveTextContent('Achieng Synthetic')
    expect(within(identity).getByText(/Female/).closest('p')).toHaveTextContent('30 y · Female · CE-0001')
  })

  test('PT-0001 alerts strip comes before the tabs with allergy and red flag rows', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng/)
    const strip = screen.getByRole('region', { name: 'Safety' })
    expect(safety().getByText('Penicillin')).toBeInTheDocument()
    expect(safety().getByText('Active · high')).toBeInTheDocument()
    expect(safety().getByText('Postpartum haemorrhage')).toBeInTheDocument()
    expect(safety().getByText('Active')).toBeInTheDocument()
    expect(safety().getByText(/estimated blood loss recorded at delivery/)).toBeInTheDocument()
    expect(strip.compareDocumentPosition(screen.getByRole('tablist')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  test('hides the pregnancy line for a male patient with none assessed', async () => {
    server.use(http.get('*/api/v1/patients/:id/profile', () =>
      HttpResponse.json({ ...PT_TB, sex: 'male', pregnancy: { status: 'not_assessed', recorded_at: null } })))
    await renderAs('nurse1', '/patients/PT-0001')
    const facts = within(await screen.findByRole('list', { name: 'Patient facts' }))
    expect(facts.getByText('Weight')).toBeInTheDocument()
    expect(facts.queryByText('Pregnancy')).toBeNull()
  })

  test('header shows the encounter line and Read only when not editable', async () => {
    server.use(http.get('*/api/v1/patients/:id/profile', () =>
      HttpResponse.json({ ...PT_MATERNITY, encounter: { encounter_id: 'ENC-9', version: 4, editable: false } })))
    await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng/)
    const identity = within(screen.getByRole('region', { name: 'Patient identity' }))
    expect(identity.getByText(/ENC-9/)).toBeInTheDocument()
    expect(identity.getByText('Read only')).toBeInTheDocument()
  })

  test('PT-0002 unknown allergies are muted, never red', async () => {
    await renderAs('nurse1', '/patients/PT-0002')
    await pageText().findByText(/Otieno/)
    expect(safety().getByText('Allergies')).toBeInTheDocument()
    expect(safety().getByText('Unknown — ask patient')).toBeInTheDocument()
    expect(safety().getByText('Unknown')).toHaveClass('text-muted-foreground')
    expect(safety().getByText('Unknown')).not.toHaveClass('text-destructive')
    expect(safety().getByText('None recorded')).toBeInTheDocument()
    expect(safety().queryByText(/None known/)).toBeNull()
  })

  test('active count above the listed flags is shown', async () => {
    server.use(http.get('*/api/v1/patients/:id/profile', () =>
      HttpResponse.json({ ...PT_MATERNITY, allergies: { ...PT_MATERNITY.allergies, active_count: 3 } })))
    await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng/)
    expect(safety().getByText('3 active — 1 listed')).toBeInTheDocument()
  })

  test('confirmed-absent allergies say so; unknown never implies absence', async () => {
    await renderAs('nurse1', '/patients/PT-0003')
    await pageText().findByText(/Wanjiru/)
    expect(safety().getByText('Confirmed absent')).toBeInTheDocument()
    const sync = within(screen.getByRole('region', { name: 'Sync status' }))
    for (const t of ['1 conflict', 'Never synced to hub']) expect(sync.getByText(t)).toBeInTheDocument()
        expect(within(screen.getByRole('region', { name: 'Patient identity' })).getByText('ID conflict — needs reconciliation')).toBeInTheDocument()
  })

  test('facts list, Next step before it, tabs, and the Phase 2 line without a separate card', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng/)
    const tabs = within(screen.getByRole('tablist'))
    expect(tabs.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true')
    expect(tabs.getByRole('tab', { name: 'Overview' })).toHaveClass('min-h-11')
    expect(tabs.getByRole('tab', { name: /^Vitals/ })).toHaveAttribute('tabindex', '-1')
    const next = screen.getByRole('region', { name: 'Next step' })
    expect(next).toHaveTextContent('Next step: open emergency checklist — Postpartum haemorrhage')
    const facts = screen.getByRole('list', { name: 'Patient facts' })
    expect(next.compareDocumentPosition(facts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    for (const l of ['Pregnancy', 'Weight', 'Problems', 'Record']) expect(within(facts).getByText(l)).toBeInTheDocument()
    expect(within(facts).getByText(/^62 kg/)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Sync status' })).getByText('Saved on clinic node')).toBeInTheDocument()
    expect(screen.getByText('Vitals, medicines and labs arrive in Phase 2.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: "Vitals, today's plan and pending items" })).toBeNull()
  })

  test('Record details row opens the drawer; no standalone Details button', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng/)
    expect(screen.queryByRole('button', { name: 'Details' })).toBeNull()
    const user = userEvent.setup()
    const trigger = screen.getByRole('button', { name: 'Record details' })
    await user.click(trigger)
    expect(await screen.findByRole('dialog', { name: 'Patient details' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(trigger).toHaveFocus()
  })

  test('no next step for a patient without red flags', async () => {
    await renderAs('nurse1', '/patients/PT-0002')
    await pageText().findByText(/Otieno/)
    expect(screen.queryByRole('region', { name: 'Next step' })).toBeNull()
  })
})

describe('chart layout (>=768px)', () => {
  const column = () => screen.getByRole('group', { name: 'Patient summary' })
  const sec = (name: string) => within(screen.getByRole('region', { name }))
  const open = async (id: string, who: RegExp, user = 'nurse1') => {
    await renderAs(user, `/patients/${id}`)
    await pageText().findByText(who)
  }

  test('PT-0001: allergy and red flag with badges and evidence; regions keep their names', async () => {
    await open('PT-0001', /Achieng/)
    expect(within(screen.getByRole('region', { name: 'Patient identity' })).getByText('AS')).toBeInTheDocument()
    const safety = sec('Safety')
    expect(safety.getByRole('heading', { name: /Allergies/ })).toHaveTextContent('1')
    expect(safety.getByText('Penicillin')).toBeInTheDocument()
    expect(safety.getByText('Active · high')).toBeInTheDocument()
    expect(safety.getByText('Postpartum haemorrhage')).toBeInTheDocument()
    expect(safety.getByText('Active')).toBeInTheDocument()
    expect(safety.getByText(/estimated blood loss recorded at delivery/)).toBeInTheDocument()
    const weight = safety.getByText('Weight').parentElement!
    expect(weight).toHaveTextContent('Weight62 kgjust now')
    expect(within(weight).getByText('62').tagName).toBe('B')
    expect(within(weight).getByText('Weight')).toHaveClass('text-muted-foreground')
    expect(within(weight).getByText('just now')).toHaveClass('text-muted-foreground')
    expect(safety.getByText('Pregnancy').parentElement).toHaveTextContent('PregnancyPostpartumjust now')
    expect(safety.getByText('Postpartum', { selector: 'b' })).toBeInTheDocument()
    expect(safety.getByText('None recorded')).toBeInTheDocument()
    expect(safety.getByText('Not recorded')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Sync status' })).toBeInTheDocument()
    expect(within(column()).getByRole('region', { name: 'Safety' })).toBeInTheDocument()
  })

  test('PT-0002: unknown allergies, unrecorded weight, active problem; no pregnancy line for male', async () => {
    await open('PT-0002', /Otieno/)
    const safety = sec('Safety')
    expect(safety.getByText('Unknown — ask patient')).toBeInTheDocument()
    expect(safety.getByText('Unknown')).toBeInTheDocument()
    expect(safety.getByText('Weight').parentElement).toHaveTextContent('WeightNot recorded')
    expect(safety.queryByText('Pregnancy')).toBeNull()
    expect(safety.getByText('Presumptive TB')).toBeInTheDocument()
    expect(safety.getByText('None recorded')).toBeInTheDocument() // red flags
  })

  test('PT-0003: stale weight is badged; conflict and never-synced show in Record', async () => {
    await open('PT-0003', /Wanjiru/)
    expect(sec('Safety').getByText('Stale')).toBeInTheDocument()
    expect(sec('Safety').getByText('Confirmed absent')).toBeInTheDocument()
    const sync = sec('Sync status')
    for (const t of ['1 conflict', 'Never synced to hub']) expect(sync.getByText(t)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Patient identity' })).getByText('ID conflict — needs reconciliation')).toBeInTheDocument()
  })

  test('chart tabs: Overview selected, four disabled Phase 2 tabs', async () => {
    await open('PT-0001', /Achieng/)
    const tabs = within(screen.getByRole('tablist'))
    expect(tabs.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true')
    for (const n of ['Vitals', 'Medicines', 'Labs', 'Referrals']) {
      const tab = tabs.getByRole('tab', { name: new RegExp(`^${n}`) })
      expect(tab).toHaveAttribute('aria-disabled', 'true')
      expect(tab).toHaveTextContent('Phase 2')
    }
  })

  test('quiet node status sits at the right end of the tab row, outside the tablist', async () => {
    await open('PT-0001', /Achieng/)
    const tablist = screen.getByRole('tablist')
    const label = await within(tablist.parentElement!).findByText('Clinic node OK')
    expect(tablist).not.toContainElement(label)
    expect(label.closest('[role="status"]')).toBeNull() // the rail copy is the one live region on desktop
    expect(label.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(tablist.parentElement!.lastElementChild).toContainElement(label)
  })

  test('next step slim bar for PT-0001 only; Today panel is honest and has no digits', async () => {
    await open('PT-0001', /Achieng/)
    const next = screen.getByRole('region', { name: 'Next step' })
    expect(next).toHaveTextContent('Next step: open emergency checklist — Postpartum haemorrhage')
    expect(next).not.toHaveTextContent('NEXT STEP')
    expect(next).not.toHaveTextContent('→')
    expect(within(next).getByRole('link', { name: 'Open checklist' })).toHaveAttribute('href', '/emergency-checklists')
    const today = screen.getByRole('region', { name: 'Today' })
    expect(today).toHaveTextContent('Nothing recorded for today yet. Vitals, medicines and tasks will appear here in Phase 2.')
    expect(today.textContent?.replace('Phase 2', '')).not.toMatch(/\d/)
    expect(screen.queryByRole('region', { name: "Vitals, today's plan and pending items" })).toBeNull()
  })

  test('no next step for a patient without red flags', async () => {
    await open('PT-0002', /Otieno/)
    expect(screen.queryByRole('region', { name: 'Next step' })).toBeNull()
    expect(sec('Safety').getByText('None recorded')).toBeInTheDocument()
  })

  test('Record details opens the drawer and focus returns on close', async () => {
    await open('PT-0001', /Achieng/)
    const user = userEvent.setup()
    const trigger = screen.getByRole('button', { name: 'Record details' })
    await user.click(trigger)
    expect(await screen.findByRole('dialog', { name: 'Patient details' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(trigger).toHaveFocus()
  })
})

describe('downtime with a loaded patient', () => {
  const goDown = async (down: boolean) => {
    setNodeDown(down)
    await act(() => queryClient.invalidateQueries({ queryKey: ['node-health'] }))
  }

  test('keeps the header visible, marked last loaded and read only; recovery clears it', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    expect(await pageText().findByText(/Achieng Synthetic/)).toBeInTheDocument()
    const set = vi.spyOn(Storage.prototype, 'setItem')
    await goDown(true)
    await act(() => queryClient.invalidateQueries({ queryKey: ['patient'] })) // the refetch fails while down
    const notice = await pageText().findByText(/Last loaded .* — read only while the clinic node is unreachable\./)
    expect(notice.closest('[role=status]')).not.toBeNull()
    expect(pageText().getByText(/Achieng Synthetic/)).toBeInTheDocument()
    expect(pageText().getByText('CE-0001')).toBeInTheDocument()
    expect(pageText().queryByText(/A clinic service is unavailable/)).toBeNull()
    expect(notice.closest('[role=status]')!.parentElement).toHaveClass('bg-accent-tint')
    expect(set).not.toHaveBeenCalled()
    await goDown(false)
    await waitFor(() => expect(pageText().queryByText(/read only while/)).toBeNull())
    expect(pageText().getByText(/Achieng Synthetic/)).toBeInTheDocument()
    expect(pageText().queryByText(/A clinic service is unavailable/)).toBeNull()
    expect(document.querySelector('main [role=alert]')).toBeNull()
  })

  test('node reachable but refetch fails: marked could not refresh, Try again clears it', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng Synthetic/)
    let gets = 0
    server.events.on('request:start', ({ request }) => {
      if (/\/patients\/PT-0001\/profile/.test(request.url)) gets++
    })
    server.use(http.get('*/api/v1/patients/:id/profile', () =>
      HttpResponse.json({ status: 503, code: 'node_unavailable', title: 'x' }, { status: 503, headers: { 'Content-Type': 'application/problem+json' } })))
    await act(() => queryClient.invalidateQueries({ queryKey: ['patient'] }))
    expect(await pageText().findByText(/Last loaded .* — could not refresh\. Check before acting\./)).toBeInTheDocument()
    expect(pageText().getByText(/Achieng Synthetic/)).toBeInTheDocument()
    expect(pageText().queryByText(/read only while/)).toBeNull()
    const before = gets
    server.resetHandlers()
    await userEvent.setup().click(pageText().getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(pageText().queryByText(/could not refresh/)).toBeNull())
    expect(gets).toBeGreaterThan(before)
    expect(pageText().getByText(/Achieng Synthetic/)).toBeInTheDocument()
  })

  test('recovery after downtime refetches a failed profile', async () => {
    await renderAs('nurse1', '/patients/PT-0001')
    await pageText().findByText(/Achieng Synthetic/)
    await goDown(true)
    await act(() => queryClient.invalidateQueries({ queryKey: ['patient'] }))
    await pageText().findByText(/read only while/)
    let gets = 0
    server.events.on('request:start', ({ request }) => {
      if (/\/patients\/PT-0001\/profile/.test(request.url)) gets++
    })
    await goDown(false)
    await waitFor(() => expect(gets).toBeGreaterThan(0))
    await waitFor(() => expect(pageText().queryByText(/Last loaded/)).toBeNull())
  })
})
