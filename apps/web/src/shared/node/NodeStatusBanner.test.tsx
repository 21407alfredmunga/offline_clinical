import { act, render, waitFor, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/shared/api/mocks/server'
import { setNodeDown } from '@/shared/api/mocks/handlers'
import { queryClient } from '@/app/queryClient'
import { getContext, switchPatient } from '@/shared/context/patientContext'
import { signIn } from '@/shared/session/session'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { appRoutes } from '@/app/router'
import { NodeStatusBanner } from './NodeStatusBanner'

// Recents in the rail legitimately list opened patients; these checks are about the page content.
const pageText = () => within((document.querySelector('main') ?? document.body) as HTMLElement)

const health = (body: object) => server.use(http.get('*/api/v1/health', () => HttpResponse.json(body)))
const ok = { node: 'ok', hub_reachable: true, last_hub_sync_at: null, read_only: false }
const renderBanner = () =>
  render(<QueryClientProvider client={queryClient}><NodeStatusBanner /></QueryClientProvider>)

test('node down banner', async () => {
  setNodeDown(true)
  renderBanner()
  expect(await pageText().findByText('Clinic node unreachable. Nothing new can be saved.')).toBeInTheDocument()
  const alert = screen.getByRole('alert')
  expect(alert.parentElement).toHaveClass('bg-danger-bg', 'text-destructive', 'font-bold')
})

test('What to do opens the downtime steps and returns focus on close', async () => {
  setNodeDown(true)
  renderBanner()
  const user = userEvent.setup()
  const opener = await screen.findByRole('button', { name: 'What to do' })
  await user.click(opener)
  const dialog = screen.getByRole('dialog', { name: 'Downtime: clinic node unreachable' })
  expect(within(dialog).getByRole('heading', { name: 'Downtime: clinic node unreachable' })).toBeInTheDocument()
  expect(within(dialog).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    "Use the clinic's paper downtime forms.",
    'Write the date and time on every entry.',
    'Keep this tab open if a patient is open — the last loaded details stay visible until the screen locks.',
    'When the node is back, enter the paper records into Clinic Edge.',
  ])
  expect(within(dialog).getByText('This screen updates automatically when the node is reachable again.')).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(opener).toHaveFocus()
})

test('recovery removes the unreachable banner and button', async () => {
  setNodeDown(true)
  renderBanner()
  await screen.findByRole('button', { name: 'What to do' })
  setNodeDown(false)
  await act(() => queryClient.invalidateQueries({ queryKey: ['node-health'] }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'What to do' })).toBeNull())
})

test('downtime writes nothing to web storage', async () => {
  const set = vi.spyOn(Storage.prototype, 'setItem')
  setNodeDown(true)
  renderBanner()
  await user_open()
  expect(set).not.toHaveBeenCalled()
})
async function user_open() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'What to do' }))
}

test('degraded node is an alert', async () => {
  health({ ...ok, node: 'degraded' })
  renderBanner()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Clinic node degraded. Some actions may fail.')
  expect(alert.parentElement).toHaveClass('bg-warn-bg', 'text-warn-text')
})

test('read-only and hub down show both lines', async () => {
  health({ ...ok, read_only: true, hub_reachable: false })
  renderBanner()
  expect(await screen.findByText('Clinic node storage protected: read-only.')).toBeInTheDocument()
  expect(screen.getByText(/Working offline/)).toBeInTheDocument()
})

test('all fine renders no banner at all', async () => {
  const { container } = renderBanner()
  await waitFor(() => expect(queryClient.getQueryState(['node-health'])?.status).toBe('success'))
  expect(container).toBeEmptyDOMElement()
})

test('hub down shows offline copy with never', async () => {
  health({ ...ok, hub_reachable: false })
  renderBanner()
  expect(await screen.findByText('Working offline — your work is saved on the clinic node. Hub last synced: never.')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()
  const line = screen.getByRole('status')
  expect(line.parentElement).toHaveClass('bg-accent-tint')
  expect(line.parentElement).not.toHaveClass('text-destructive')
})

test('hub down shows relative sync time', async () => {
  health({ ...ok, hub_reachable: false, last_hub_sync_at: new Date(Date.now() - 3 * 3_600_000).toISOString() })
  renderBanner()
  expect(await screen.findByText('Working offline — your work is saved on the clinic node. Hub last synced: 3 hours ago.')).toBeInTheDocument()
})

test('read only banner', async () => {
  health({ ...ok, read_only: true })
  renderBanner()
  expect(await screen.findByText('Clinic node storage protected: read-only.')).toBeInTheDocument()
  expect(screen.getByRole('alert')).toBeInTheDocument()
})

test('shown in the signed-in shell', async () => {
  await signIn('nurse1', 'demo')
  render(<QueryClientProvider client={queryClient}><RouterProvider router={createMemoryRouter(appRoutes)} /></QueryClientProvider>)
  expect(await screen.findByRole('status', { name: 'Clinic node and hub connected' })).toHaveTextContent('Online')
  expect(screen.queryByText(/Clinic node OK/)).toBeNull()
})

test('no patient data in web storage after opening a patient', async () => {
  await signIn('nurse1', 'demo')
  const router = createMemoryRouter(appRoutes, { initialEntries: ['/patients/PT-0001'] })
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>)
  expect(await pageText().findByText(/Achieng/)).toBeInTheDocument()
  // The only allowed key is the boolean lock flag, and only with value '1'.
  const allowed = (s: Storage) => Object.entries({ ...s }).every(([k, v]) => k === 'ce.locked' && v === '1')
  expect(allowed(localStorage) && allowed(sessionStorage)).toBe(true)
  expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).not.toMatch(/Achieng|PT-/)
  // jsdom has no indexedDB, so there is nothing to assert for IndexedDB here.
  if ('indexedDB' in globalThis) expect(await indexedDB.databases()).toEqual([])
})

test('health request never carries the patient context epoch', async () => {
  let epoch: string | null = 'unset'
  server.use(http.get('*/api/v1/health', ({ request }) => {
    epoch = request.headers.get('X-Context-Epoch')
    return HttpResponse.json(ok)
  }))
  await signIn('nurse1', 'demo')
  await switchPatient('PT-0001')
  expect(getContext().contextEpoch).not.toBeNull()
  renderBanner()
  await waitFor(() => expect(epoch).not.toBe('unset'))
  expect(epoch).toBeNull()
})

test('device offline plus node down still shows the danger banner', async () => {
  renderBanner()
  await waitFor(() => expect(queryClient.getQueryState(['node-health'])?.status).toBe('success'))
  act(() => onlineManager.setOnline(false))
  try {
    setNodeDown(true)
    await act(() => queryClient.invalidateQueries({ queryKey: ['node-health'] }))
    expect(await screen.findByText('Clinic node unreachable. Nothing new can be saved.')).toBeInTheDocument()
  } finally {
    act(() => onlineManager.setOnline(true))
  }
})

test('help dialog does not reopen by itself on the next downtime', async () => {
  setNodeDown(true)
  renderBanner()
  await userEvent.setup().click(await screen.findByRole('button', { name: 'What to do' }))
  setNodeDown(false)
  await act(() => queryClient.invalidateQueries({ queryKey: ['node-health'] }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'What to do' })).toBeNull())
  setNodeDown(true)
  await act(() => queryClient.invalidateQueries({ queryKey: ['node-health'] }))
  await screen.findByRole('button', { name: 'What to do' })
  expect(screen.queryByRole('dialog')).toBeNull()
})
