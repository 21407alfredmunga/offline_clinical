import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UpdatePrompt } from './UpdatePrompt'

type Opts = { onNeedReload?: () => void; onRegisteredSW?: (url: string, r?: unknown) => void }
const h = vi.hoisted(() => ({ opts: {} as Opts, update: vi.fn(), needRefresh: true }))
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (o: Opts) => {
    h.opts = o
    return { needRefresh: [h.needRefresh, vi.fn()], offlineReady: [false, vi.fn()], updateServiceWorker: h.update }
  },
}))

const reload = vi.fn()
beforeEach(() => {
  h.needRefresh = true
  h.update.mockReset()
  reload.mockReset()
  vi.stubGlobal('location', { ...window.location, reload })
})
afterEach(() => vi.unstubAllGlobals())

test('no reload when another tab activates the update', () => {
  render(<UpdatePrompt />)
  h.opts.onNeedReload?.()
  expect(reload).not.toHaveBeenCalled()
})

test('click asks the waiting worker to take over, then reloads on controlling', async () => {
  render(<UpdatePrompt />)
  h.opts.onRegisteredSW?.('/sw.js', { waiting: {} })
  await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
  expect(h.update).toHaveBeenCalledTimes(1)
  expect(reload).not.toHaveBeenCalled()
  h.opts.onNeedReload?.()
  expect(reload).toHaveBeenCalledTimes(1)
})

test('click reloads directly when nothing is waiting any more', async () => {
  render(<UpdatePrompt />)
  h.opts.onRegisteredSW?.('/sw.js', { waiting: null })
  await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
  expect(reload).toHaveBeenCalledTimes(1)
  expect(h.update).not.toHaveBeenCalled()
})

test('renders nothing without an update', () => {
  h.needRefresh = false
  render(<UpdatePrompt />)
  expect(screen.queryByRole('button')).toBeNull()
})
