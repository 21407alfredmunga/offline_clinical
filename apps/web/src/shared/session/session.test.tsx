import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { server } from '@/shared/api/mocks/server'
import { resetMockState, setNodeDown } from '@/shared/api/mocks/handlers'
import { getContext, switchPatient } from '@/shared/context/patientContext'
import { queryClient } from '@/app/queryClient'
import { PT_MATERNITY } from '@/shared/api/mocks/fixtures'
import { IDLE_LOCK_MS } from './useIdleLock'
import { SessionGate } from './SessionGate'
import { __resetSessionForTests, bootstrap, getSession, getSessionStatus, lock, setWorkspaceMode, signIn, signOut, unlock } from './session'

afterEach(() => vi.useRealTimers())

test('idle lock hides PHI', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await signIn('nurse1', 'demo')
  await switchPatient(PT_MATERNITY.patient_id)
  render(<SessionGate><p>{PT_MATERNITY.full_name}</p></SessionGate>)
  expect(screen.getByText(/Achieng/)).toBeInTheDocument()
  await act(async () => { await vi.advanceTimersByTimeAsync(IDLE_LOCK_MS + 10) })
  expect(screen.queryByText(/Achieng/)).toBeNull()
  expect(screen.getByRole('heading', { name: /^Locked — Nurse One/ })).toBeInTheDocument()
  expect(getContext().patientId).toBeNull()
})

test('signs out locally when node unreachable', async () => {
  await signIn('nurse1', 'demo')
  queryClient.setQueryData(['patient', 'PT-0001'], { x: 1 })
  setNodeDown(true)
  const r = await signOut()
  expect(r.serverConfirmed).toBe(false)
  expect(getSessionStatus()).toBe('signed_out')
  expect(getSession()).toBeNull()
  expect(queryClient.getQueryCache().findAll({ queryKey: ['patient'] })).toHaveLength(0)
})

test('sign-out reports server confirmation when reachable', async () => {
  await signIn('nurse1', 'demo')
  expect((await signOut()).serverConfirmed).toBe(true)
})

test('shows local-only message when signed out with node down', async () => {
  await signIn('nurse1', 'demo')
  setNodeDown(true)
  render(<SessionGate><p>app</p></SessionGate>)
  await signOutAct()
  expect(await screen.findByText('Signed out on this device. The clinic node could not be reached.')).toBeInTheDocument()
})

async function signOutAct() {
  await act(async () => { await signOut() })
}

test('unlock does not restore patient context', async () => {
  await signIn('nurse1', 'demo')
  await switchPatient(PT_MATERNITY.patient_id)
  setNodeDown(true)
  await act(async () => { await lock('manual') }) // lock must work with node down
  expect(getSessionStatus()).toBe('locked')
  expect(getContext().patientId).toBeNull()
  setNodeDown(false)
  // server still thinks it is unlocked; unlock must succeed
  await unlock('demo')
  expect(getSessionStatus()).toBe('active')
  expect(getContext().patientId).toBeNull()
})

test('wrong password keeps lock and shows generic alert', async () => {
  const user = userEvent.setup()
  await signIn('nurse1', 'demo')
  await act(async () => { await lock('manual') })
  render(<SessionGate><p>app</p></SessionGate>)
  await user.type(screen.getByLabelText('Password'), 'nope')
  await user.click(screen.getByRole('button', { name: 'Unlock' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(getSessionStatus()).toBe('locked')
})

test('login form signs in; bad credentials show generic alert', async () => {
  const user = userEvent.setup()
  render(<SessionGate><p>app</p></SessionGate>)
  await user.type(screen.getByLabelText('Username'), 'nurse1')
  await user.type(screen.getByLabelText('Password'), 'bad')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  await user.clear(screen.getByLabelText('Password'))
  await user.type(screen.getByLabelText('Password'), 'demo')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByText('app')).toBeInTheDocument()
  expect(getSession()?.user_id).toBeTruthy()
})

test('patient queries get gcTime 0', () => {
  expect(queryClient.getQueryDefaults(['patient', 'x']).gcTime).toBe(0)
})

test('unlock 401 session_expired signs out with a notice', async () => {
  await signIn('nurse1', 'demo')
  await lock('manual')
  resetMockState() // server forgets the session
  const user = userEvent.setup()
  render(<SessionGate><p>app</p></SessionGate>)
  await user.type(screen.getByLabelText('Password'), 'demo')
  await user.click(screen.getByRole('button', { name: 'Unlock' }))
  const notice = await screen.findByText('Your session ended. Please sign in again.')
  expect(notice.parentElement).toHaveClass('bg-accent-tint')
  expect(notice.parentElement!.className).not.toMatch(/danger|destructive/)
  expect(getSessionStatus()).toBe('signed_out')
})

async function renderLocked() {
  await signIn('nurse1', 'demo')
  await lock('manual')
  render(<SessionGate><p>app</p></SessionGate>)
}

test('lock heading names the session user', async () => {
  await renderLocked()
  expect(screen.getByRole('heading', { name: 'Locked — Nurse One (Synthetic)' })).toBeInTheDocument()
  expect(screen.getByText('Enter your password to continue.')).toBeInTheDocument()
})

test('different-user sign out needs confirm, then ends the session', async () => {
  const user = userEvent.setup()
  await renderLocked()
  await user.click(screen.getByRole('button', { name: 'Different user? Sign out' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveTextContent("Sign out Nurse One (Synthetic)? This ends Nurse One (Synthetic)'s session on this tablet.")
  expect(getSessionStatus()).toBe('locked')
  await user.click(within(dialog).getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  expect(getSessionStatus()).toBe('signed_out')
})

test('cancelling the different-user confirm keeps the lock', async () => {
  const user = userEvent.setup()
  await renderLocked()
  await user.click(screen.getByRole('button', { name: 'Different user? Sign out' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(getSessionStatus()).toBe('locked')
})

test('node status shows on the lock screen (ok and unreachable)', async () => {
  await renderLocked()
  expect(await screen.findByText('Clinic node reachable · hub connected')).toBeInTheDocument()
})

test('node unreachable alert shows on the lock screen', async () => {
  await signIn('nurse1', 'demo')
  await lock('manual')
  setNodeDown(true)
  render(<SessionGate><p>app</p></SessionGate>)
  expect(await screen.findByText(/Clinic node unreachable/)).toBeInTheDocument()
})

test('login screen has labelled inputs and a primary Sign in button', () => {
  render(<SessionGate><p>app</p></SessionGate>)
  expect(screen.getByLabelText('Username')).toBeInTheDocument()
  expect(screen.getByLabelText('Password')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sign in' })).toHaveClass('bg-primary')
  expect(screen.getByText('Use your clinic account.')).toBeInTheDocument()
})

describe('bootstrap', () => {
  test('locked server session -> locked, no patient', async () => {
    await signIn('nurse1', 'demo')
    await lock('manual')
    __resetSessionForTests()
    await bootstrap()
    expect(getSessionStatus()).toBe('locked')
    expect(getSession()).not.toBeNull()
    expect(getContext().patientId).toBeNull()
  })
  test('unlocked server session -> active, context null', async () => {
    await signIn('nurse1', 'demo')
    __resetSessionForTests()
    await bootstrap()
    expect(getSessionStatus()).toBe('active')
    expect(getContext().contextEpoch).toBeNull()
  })
  test('401 or unreachable -> signed_out', async () => {
    await bootstrap()
    expect(getSessionStatus()).toBe('signed_out')
    await signIn('nurse1', 'demo')
    __resetSessionForTests()
    setNodeDown(true)
    await bootstrap()
    expect(getSessionStatus()).toBe('signed_out')
  })
})

test('unlock response arriving after signOut does not reactivate', async () => {
  await signIn('nurse1', 'demo')
  await lock('manual')
  const p = unlock('demo')
  await signOut()
  await p
  expect(getSessionStatus()).toBe('signed_out')
  expect(getSession()).toBeNull()
})

test('unlock waits for the lock POST so the node sees lock first', async () => {
  const seen: string[] = []
  server.use(
    http.post('*/api/v1/sessions/current/lock', async () => { await delay(50); seen.push('lock'); return new HttpResponse(null, { status: 204 }) }),
    http.post('*/api/v1/sessions/current/unlock', () => { seen.push('unlock'); return HttpResponse.json({ ...getSession()!, locked: false }) }),
  )
  await signIn('nurse1', 'demo')
  void lock('manual')
  await unlock('demo')
  expect(seen).toEqual(['lock', 'unlock'])
})

test('failed sign-in clears the password field but keeps username', async () => {
  const user = userEvent.setup()
  render(<SessionGate><p>app</p></SessionGate>)
  await user.type(screen.getByLabelText('Username'), 'nurse1')
  await user.type(screen.getByLabelText('Password'), 'bad')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('alert')
  expect(screen.getByLabelText('Password')).toHaveValue('')
  expect(screen.getByLabelText('Username')).toHaveValue('nurse1')
})

test('setWorkspaceMode updates the session', async () => {
  await signIn('nurse1', 'demo')
  await setWorkspaceMode('solo_shift')
  expect(getSession()?.workspace_mode).toBe('solo_shift')
})

test('user activity resets the idle timer', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await signIn('nurse1', 'demo')
  render(<SessionGate><p>app</p></SessionGate>)
  await act(async () => { await vi.advanceTimersByTimeAsync(IDLE_LOCK_MS - 1000) })
  window.dispatchEvent(new Event('keydown'))
  await act(async () => { await vi.advanceTimersByTimeAsync(IDLE_LOCK_MS - 1000) })
  expect(getSessionStatus()).toBe('active')
  await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
  expect(getSessionStatus()).toBe('locked')
})

test('login page shows node status', async () => {
  render(<SessionGate><p>app</p></SessionGate>)
  expect(await screen.findByText('Clinic node reachable · hub connected')).toBeInTheDocument()
})

describe('lock flag survives a failed lock POST', () => {
  test('flag set + server unlocked -> locked after reload', async () => {
    await signIn('nurse1', 'demo')
    setNodeDown(true)
    await lock('manual')
    expect(localStorage.getItem('ce.locked')).toBe('1')
    setNodeDown(false)
    __resetSessionForTests() // simulates reload: memory gone
    localStorage.setItem('ce.locked', '1')
    await bootstrap()
    expect(getSessionStatus()).toBe('locked')
  })
  test('flag cleared after unlock and on sign-out', async () => {
    await signIn('nurse1', 'demo')
    await lock('manual')
    expect(localStorage.getItem('ce.locked')).toBe('1')
    await unlock('demo')
    expect(localStorage.getItem('ce.locked')).toBeNull()
    await lock('manual')
    await signOut()
    expect(localStorage.getItem('ce.locked')).toBeNull()
  })
  test('no flag + server unlocked -> active', async () => {
    await signIn('nurse1', 'demo')
    __resetSessionForTests()
    await bootstrap()
    expect(getSessionStatus()).toBe('active')
  })
})

test('visibility return after a frozen idle window locks', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await signIn('nurse1', 'demo')
  render(<SessionGate><p>app</p></SessionGate>)
  // Simulate a sleeping tablet: the clock jumps without timers firing.
  vi.setSystemTime(Date.now() + IDLE_LOCK_MS + 1000)
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(getSessionStatus()).toBe('locked')
})

test('visibility return inside the idle window does not lock', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await signIn('nurse1', 'demo')
  render(<SessionGate><p>app</p></SessionGate>)
  vi.setSystemTime(Date.now() + 1000)
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(getSessionStatus()).toBe('active')
})

describe('lock retry and cross-tab flag', () => {
  const countLocks = (status: () => number) => {
    const n = { posts: 0 }
    server.use(http.post('*/api/v1/sessions/current/lock', () => { n.posts++; return new HttpResponse(null, { status: status() }) }))
    return n
  }
  const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

  test('failed lock POST is retried with backoff and stops after success', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await signIn('nurse1', 'demo')
    const n = countLocks(() => (n.posts <= 2 ? 503 : 204))
    await lock('manual')
    expect(n.posts).toBe(1)
    await advance(2500) // first backoff is 2s +-25%
    expect(n.posts).toBe(2)
    await advance(5000) // second backoff is 4s +-25%
    expect(n.posts).toBe(3)
    await advance(120000)
    expect(n.posts).toBe(3)
    expect(getSessionStatus()).toBe('locked')
  })

  test('unlock during retries is not blocked by backoff and stops the loop', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await signIn('nurse1', 'demo')
    const n = countLocks(() => 503)
    await lock('manual')
    await unlock('demo')
    expect(getSessionStatus()).toBe('active')
    await advance(120000)
    expect(n.posts).toBe(1)
  })

  test('new tab: flag set + server unlocked -> locked, and the lock is re-sent', async () => {
    await signIn('nurse1', 'demo')
    __resetSessionForTests() // fresh module state
    localStorage.setItem('ce.locked', '1') // set by another tab
    const n = countLocks(() => 204)
    await bootstrap()
    expect(getSessionStatus()).toBe('locked')
    await vi.waitFor(() => expect(n.posts).toBe(1))
  })

  test('storage event from another tab locks locally without POSTing', async () => {
    await signIn('nurse1', 'demo')
    await switchPatient(PT_MATERNITY.patient_id)
    const n = countLocks(() => 204)
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'ce.locked', newValue: '1' })) })
    expect(getSessionStatus()).toBe('locked')
    expect(getContext().patientId).toBeNull()
    await new Promise((r) => setTimeout(r, 50))
    expect(n.posts).toBe(0)
  })

  test('lock POST 401 session_expired ends the session and stops retries', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await signIn('nurse1', 'demo')
    const n = { posts: 0 }
    server.use(http.post('*/api/v1/sessions/current/lock', () => {
      n.posts++
      return HttpResponse.json({ status: 401, code: 'session_expired', title: 'x' }, { status: 401, headers: { 'Content-Type': 'application/problem+json' } })
    }))
    await lock('manual')
    expect(getSessionStatus()).toBe('signed_out')
    await advance(120000)
    expect(n.posts).toBe(1)
  })

  test.each([408, 429])('lock POST %i is retried', async (status) => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await signIn('nurse1', 'demo')
    const n = countLocks(() => (n.posts <= 1 ? status : 204))
    await lock('manual')
    await advance(2500)
    expect(n.posts).toBe(2)
  })

  test('wrong-password unlock resumes the retry loop with the original reason', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await signIn('nurse1', 'demo')
    const reasons: string[] = []
    server.use(http.post('*/api/v1/sessions/current/lock', async ({ request }) => {
      reasons.push(((await request.json()) as { reason: string }).reason)
      return new HttpResponse(null, { status: 503 })
    }))
    await lock('idle')
    await expect(unlock('bad')).rejects.toMatchObject({ status: 401 })
    await vi.waitFor(() => expect(reasons).toEqual(['idle', 'idle']))
    await advance(2500)
    expect(reasons.length).toBeGreaterThanOrEqual(3)
    expect(new Set(reasons)).toEqual(new Set(['idle']))
  })

  test('another tab removing the flag (unlock) stops this tab retrying', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await signIn('nurse1', 'demo')
    const n = countLocks(() => 503)
    await lock('manual')
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'ce.locked', newValue: null })) })
    await advance(120000)
    expect(n.posts).toBe(1)
  })

  test('sign-out marker in another tab signs this tab out locally', async () => {
    await signIn('nurse1', 'demo')
    await switchPatient(PT_MATERNITY.patient_id)
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'ce.signout', newValue: '1' })) })
    expect(getSessionStatus()).toBe('signed_out')
    expect(getContext().patientId).toBeNull()
  })

  test('failed lock + node down + sign-out + recovery + fresh bootstrap is never active', async () => {
    await signIn('nurse1', 'demo')
    setNodeDown(true)
    await lock('manual')
    const out = await signOut()
    expect(out.serverConfirmed).toBe(false)
    expect(localStorage.getItem('ce.signout')).toBe('1')
    setNodeDown(false)
    __resetSessionForTests() // fresh tab; keeps persistent storage in the test
    localStorage.setItem('ce.signout', '1')
    let deletes = 0
    server.use(http.delete('*/api/v1/sessions/current', () => { deletes++; return new HttpResponse(null, { status: 204 }) }))
    await bootstrap()
    expect(getSessionStatus()).toBe('signed_out')
    expect(deletes).toBe(1)
    expect(localStorage.getItem('ce.signout')).toBeNull()
  })

  test('bootstrap with the marker stays signed out even if the DELETE fails, and keeps the marker', async () => {
    await signIn('nurse1', 'demo')
    __resetSessionForTests()
    localStorage.setItem('ce.signout', '1')
    server.use(http.delete('*/api/v1/sessions/current', () => new HttpResponse(null, { status: 503 })))
    await bootstrap()
    expect(getSessionStatus()).toBe('signed_out')
    expect(localStorage.getItem('ce.signout')).toBe('1')
  })

  test('confirmed sign-out leaves no marker; fresh signIn clears a stale one', async () => {
    await signIn('nurse1', 'demo')
    await signOut()
    expect(localStorage.getItem('ce.signout')).toBeNull()
    localStorage.setItem('ce.signout', '1')
    await signIn('nurse1', 'demo')
    expect(localStorage.getItem('ce.signout')).toBeNull()
  })

  test('unrelated storage events are ignored', async () => {
    await signIn('nurse1', 'demo')
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: '1' })) })
    expect(getSessionStatus()).toBe('active')
  })
})

test('signIn clears a stale lock flag', async () => {
  localStorage.setItem('ce.locked', '1')
  await signIn('nurse1', 'demo')
  expect(localStorage.getItem('ce.locked')).toBeNull()
})

describe('mid-session 401', () => {
  const profile401 = (code: string) =>
    server.use(
      http.get('*/api/v1/patients/:id/profile', () =>
        HttpResponse.json({ status: 401, code, title: 'x' }, { status: 401, headers: { 'Content-Type': 'application/problem+json' } }),
      ),
    )
  const fetchProfile = async () => {
    await switchPatient(PT_MATERNITY.patient_id)
    const { api } = await import('@/shared/api/client')
    await api.GET('/patients/{id}/profile', { params: { path: { id: PT_MATERNITY.patient_id }, header: { 'X-Context-Epoch': '' } } })
  }

  test('session_expired signs out locally with a notice', async () => {
    await signIn('nurse1', 'demo')
    profile401('session_expired')
    await fetchProfile()
    expect(getSessionStatus()).toBe('signed_out')
    expect(getContext().patientId).toBeNull()
    render(<SessionGate><p>app</p></SessionGate>)
    expect(await screen.findByText('Your session ended. Please sign in again.')).toBeInTheDocument()
  })

  test('session_locked locks locally without sending POST lock', async () => {
    await signIn('nurse1', 'demo')
    let lockPosts = 0
    server.use(http.post('*/api/v1/sessions/current/lock', () => { lockPosts++; return new HttpResponse(null, { status: 204 }) }))
    profile401('session_locked')
    await fetchProfile()
    expect(getSessionStatus()).toBe('locked')
    expect(localStorage.getItem('ce.locked')).toBe('1')
    await new Promise((r) => setTimeout(r, 50))
    expect(lockPosts).toBe(0)
  })

  // A request that starts now and answers 401 only when `release()` is called.
  const heldRequest = async (code: string) => {
    let release!: () => void
    const gate = new Promise<void>((r) => { release = r })
    let started!: () => void
    const startedP = new Promise<void>((r) => { started = r })
    server.use(
      http.get('*/api/v1/patients/:id/profile', async () => {
        started()
        await gate
        return HttpResponse.json({ status: 401, code, title: 'x' }, { status: 401, headers: { 'Content-Type': 'application/problem+json' } })
      }),
    )
    const { api } = await import('@/shared/api/client')
    const done = api.GET('/patients/{id}/profile', { params: { path: { id: PT_MATERNITY.patient_id }, header: { 'X-Context-Epoch': '' } } })
    await startedP
    return { release, done }
  }

  test('stale session_expired from an old session does not end the next session', async () => {
    await signIn('nurse1', 'demo')
    const held = await heldRequest('session_expired')
    await signOut()
    await signIn('co1', 'demo')
    held.release()
    await held.done
    expect(getSessionStatus()).toBe('active')
    expect(getSession()?.user_id).toBe('u-co1')
    render(<SessionGate><p>app</p></SessionGate>)
    expect(screen.queryByText('Your session ended. Please sign in again.')).toBeNull()
  })

  test('stale session_locked from before lock does not re-lock after unlock', async () => {
    await signIn('nurse1', 'demo')
    const held = await heldRequest('session_locked')
    await lock('manual')
    await unlock('demo')
    held.release()
    await held.done
    expect(getSessionStatus()).toBe('active')
  })

  test('401 for a request started in the current session still ends it', async () => {
    await signIn('nurse1', 'demo')
    const held = await heldRequest('session_expired')
    held.release()
    await held.done
    expect(getSessionStatus()).toBe('signed_out')
  })

  test('slow lock then signOut then immediate signIn: DELETE never goes after POST /sessions', async () => {
    await signIn('nurse1', 'demo')
    server.use(http.post('*/api/v1/sessions/current/lock', async () => { await delay(150); return new HttpResponse(null, { status: 204 }) }))
    const order: string[] = []
    const onStart = ({ request }: { request: Request }) => {
      const path = new URL(request.url).pathname
      if (request.method === 'DELETE' && path.endsWith('/sessions/current')) order.push('DELETE')
      if (request.method === 'POST' && path.endsWith('/sessions')) order.push('POST')
    }
    server.events.on('request:start', onStart)
    try {
      void lock('manual')
      const out = signOut()
      await signIn('co1', 'demo')
      await out
    } finally {
      server.events.removeListener('request:start', onStart)
    }
    const d = order.indexOf('DELETE')
    expect(d === -1 || d < order.indexOf('POST')).toBe(true)
    expect(getSessionStatus()).toBe('active')
    expect(getSession()?.user_id).toBe('u-co1')
  })

  test('slow lock then signOut then signIn with WRONG password: DELETE is still sent', async () => {
    await signIn('nurse1', 'demo')
    server.use(http.post('*/api/v1/sessions/current/lock', async () => { await delay(100); return new HttpResponse(null, { status: 204 }) }))
    let deletes = 0
    const onStart = ({ request }: { request: Request }) => {
      if (request.method === 'DELETE') deletes++
    }
    server.events.on('request:start', onStart)
    try {
      void lock('manual')
      const out = signOut()
      await expect(signIn('co1', 'bad')).rejects.toMatchObject({ status: 401 })
      await out
    } finally {
      server.events.removeListener('request:start', onStart)
    }
    expect(deletes).toBe(1)
    expect(getSessionStatus()).toBe('signed_out')
  })

  test('a lock POST that never settles does not block signIn past the timeout', async () => {
    const original = AbortSignal.timeout.bind(AbortSignal)
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => original(100)) // real 5s/10s waits are too slow
    try {
      await signIn('nurse1', 'demo')
      server.use(http.post('*/api/v1/sessions/current/lock', async () => { await delay('infinite') }))
      void lock('manual')
      await signOut()
      await signIn('co1', 'demo')
      expect(getSessionStatus()).toBe('active')
      expect(getSession()?.user_id).toBe('u-co1')
    } finally {
      vi.restoreAllMocks()
    }
  })

  test('invalid_credentials on login does not trigger the handler', async () => {
    await expect(signIn('nurse1', 'bad')).rejects.toMatchObject({ status: 401, code: 'invalid_credentials' })
    expect(getSessionStatus()).toBe('signed_out')
    expect(getSession()).toBeNull()
  })
})

describe('auth layout', () => {
  const HEADLINE = "Safe care keeps going, even when the internet doesn't."
  const wide = (matches: boolean) =>
    vi.stubGlobal('matchMedia', () => ({ matches, addEventListener: () => undefined, removeEventListener: () => undefined }))
  afterEach(() => vi.unstubAllGlobals())

  test('>=1024px shows the left panel with headline and decorative art', () => {
    wide(true)
    render(<SessionGate><p>app</p></SessionGate>)
    const panel = screen.getByTestId('auth-panel')
    expect(within(panel).getByText(HEADLINE)).toBeInTheDocument()
    expect(within(panel).getByText('Offline')).toBeInTheDocument()
    expect(panel.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  test('<1024px has no left panel but keeps the headline', () => {
    wide(false)
    render(<SessionGate><p>app</p></SessionGate>)
    expect(screen.queryByTestId('auth-panel')).toBeNull()
    expect(screen.getByText(HEADLINE)).toBeInTheDocument()
  })

  test.each([true, false])('login has exactly one h1 (wide=%s)', (isWide) => {
    wide(isWide)
    render(<SessionGate><p>app</p></SessionGate>)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  test('lock screen has exactly one h1', async () => {
    wide(true)
    await renderLocked()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  test('card shows node status and help text', async () => {
    render(<SessionGate><p>app</p></SessionGate>)
    expect(await screen.findByText('Clinic node reachable · hub connected')).toBeInTheDocument()
    expect(screen.getByText(/Trouble signing in\? Ask the clinic admin\./)).toBeInTheDocument()
  })

  test('lock screen is the card alone on the page blue, even on a wide layout', async () => {
    wide(true)
    await renderLocked()
    expect(screen.queryByTestId('auth-panel')).toBeNull()
    expect(document.querySelector('main svg')).toBeNull()
    expect(screen.getByRole('main')).toHaveClass('bg-page')
    expect(screen.getByRole('heading', { name: 'Locked — Nurse One (Synthetic)' })).toBeInTheDocument()
  })
})
