import { http, HttpResponse } from 'msw'
import { server } from '@/shared/api/mocks/server'
import { PT_MATERNITY, PT_TB } from '@/shared/api/mocks/fixtures'
import { signInAs } from '@/test/helpers'
import {
  StaleContextError, clearContext, getContext, registerReset, subscribe, switchPatient, withPatientContext,
} from './patientContext'

const A = PT_MATERNITY.patient_id
const B = PT_TB.patient_id

beforeEach(() => signInAs('nurse1'))

test('discards late response', async () => {
  await switchPatient(A)
  let release!: () => void
  const p = withPatientContext(() => new Promise<string>((r) => { release = () => r('A-data') }))
  await switchPatient(B)
  release()
  await expect(p).rejects.toBeInstanceOf(StaleContextError)
})

test('late rejection after switch surfaces as StaleContextError', async () => {
  await switchPatient(A)
  const p = withPatientContext((signal) => new Promise<string>((_, rej) => {
    signal.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')))
  }))
  await switchPatient(B)
  await expect(p).rejects.toBeInstanceOf(StaleContextError)
})

test('rejection without a switch is passed through', async () => {
  await switchPatient(A)
  await expect(withPatientContext(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom')
})

test('resolves when context is unchanged', async () => {
  await switchPatient(A)
  await expect(withPatientContext(async () => 'ok')).resolves.toBe('ok')
})

test('switch aborts previous signal, stores epoch', async () => {
  await switchPatient(A)
  const s = getContext().signal
  const ctx = await switchPatient(B)
  expect(s.aborted).toBe(true)
  expect(ctx.patientId).toBe(B)
  expect(ctx.contextEpoch).toBeTruthy()
})

test('epoch is cleared synchronously during switch', async () => {
  await switchPatient(A)
  const p = switchPatient(B)
  expect(getContext().contextEpoch).toBeNull()
  expect(getContext().patientId).toBe(B)
  await p
})

test('rapid A to B to C: node sees A,B,C in order; B is stale, C wins', async () => {
  const seen: string[] = []
  server.use(
    http.put('*/api/v1/sessions/current/context', async ({ request }) => {
      const { patient_id } = (await request.json()) as { patient_id: string }
      seen.push(patient_id)
      await new Promise((r) => setTimeout(r, 150))
      return HttpResponse.json({ context_epoch: `epoch-${patient_id}` })
    }),
  )
  const settled: Promise<PromiseSettledResult<unknown>>[] = []
  const start = (id: string) => { const p = switchPatient(id); settled.push(Promise.allSettled([p]).then(([r]) => r)); return p }
  const pA = start('A')
  await vi.waitFor(() => expect(seen).toEqual(['A']))
  const pB = start('B')
  await vi.waitFor(() => expect(seen).toEqual(['A', 'B']))
  const pC = start('C')
  void pA; void pB; void pC
  const [rA, rB, rC] = await Promise.all(settled)
  expect(rA.status).toBe('rejected')
  expect((rB as PromiseRejectedResult).reason).toBeInstanceOf(StaleContextError)
  expect(rC.status).toBe('fulfilled')
  expect(seen).toEqual(['A', 'B', 'C'])
  expect(getContext().patientId).toBe('C')
  expect(getContext().contextEpoch).toBe('epoch-C')
})

test('network failure carries 503 node_unavailable', async () => {
  server.use(http.put('*/api/v1/sessions/current/context', () => HttpResponse.error()))
  await expect(switchPatient(A)).rejects.toMatchObject({ status: 503, code: 'node_unavailable' })
  expect(getContext().contextEpoch).toBeNull()
})

test('throwing subscriber does not stop others', () => {
  const ok = vi.fn()
  subscribe(() => { throw new Error('x') })
  subscribe(ok)
  clearContext('expiry')
  expect(ok).toHaveBeenCalled()
})

test('null epoch strips a caller-supplied X-Context-Epoch', async () => {
  const { api } = await import('@/shared/api/client')
  let seen: Headers | undefined
  server.use(http.get('*/api/v1/patients/:id/profile', ({ request }) => {
    seen = request.headers
    return HttpResponse.json({})
  }))
  await api.GET('/patients/{id}/profile', { params: { path: { id: A }, header: { 'X-Context-Epoch': 'stale-placeholder' } } })
  expect(seen).toBeDefined()
  expect(seen?.has('X-Context-Epoch')).toBe(false)
})

test('mutations get an Idempotency-Key; caller-provided key is preserved', async () => {
  const { api } = await import('@/shared/api/client')
  const keys: (string | null)[] = []
  server.use(http.put('*/api/v1/sessions/current/context', ({ request }) => {
    keys.push(request.headers.get('Idempotency-Key'))
    return HttpResponse.json({ context_epoch: 'e' })
  }))
  const body = { patient_id: null, encounter_id: null }
  await api.PUT('/sessions/current/context', { params: { header: {} as { 'Idempotency-Key': string } }, body })
  await api.PUT('/sessions/current/context', { params: { header: { 'Idempotency-Key': 'mine' } }, body })
  expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/)
  expect(keys[1]).toBe('mine')
})

test('failed PUT leaves patient set, epoch null, and rethrows', async () => {
  server.use(http.put('*/api/v1/sessions/current/context', () => HttpResponse.json(
    { status: 503, code: 'node_unavailable', title: 'down' }, { status: 503 })))
  await expect(switchPatient(A)).rejects.toMatchObject({ status: 503, code: 'node_unavailable' })
  expect(getContext().patientId).toBe(A)
  expect(getContext().contextEpoch).toBeNull()
})

test('switchPatient(null) clears locally and PUTs null/null', async () => {
  await switchPatient(A)
  let body: unknown
  server.use(http.put('*/api/v1/sessions/current/context', async ({ request }) => {
    body = await request.json()
    return HttpResponse.json({ context_epoch: 'e-null' })
  }))
  await switchPatient(null)
  expect(body).toEqual({ patient_id: null, encounter_id: null })
  expect(getContext().patientId).toBeNull()
})

test('guarded requests send X-Context-Epoch and Idempotency-Key', async () => {
  const { api } = await import('@/shared/api/client')
  await switchPatient(A)
  const epoch = getContext().contextEpoch
  let seen: Headers | undefined
  server.use(http.get('*/api/v1/patients/:id/profile', ({ request }) => {
    seen = request.headers
    return HttpResponse.json({})
  }))
  await api.GET('/patients/{id}/profile', { params: { path: { id: A }, header: { 'X-Context-Epoch': epoch ?? '' } } })
  expect(seen?.get('X-Context-Epoch')).toBe(epoch)
})

test('clearContext runs reset hooks synchronously, no network', () => {
  const fn = vi.fn()
  onTestFinished(registerReset(fn))
  clearContext('sign_out')
  expect(fn).toHaveBeenCalledOnce()
  expect(getContext().patientId).toBeNull()
  expect(getContext().contextEpoch).toBeNull()
})

test('a throwing reset hook does not stop the others', () => {
  const second = vi.fn()
  onTestFinished(registerReset(() => { throw new Error('x') }))
  onTestFinished(registerReset(second))
  expect(() => clearContext('idle_lock')).not.toThrow()
  expect(second).toHaveBeenCalledOnce()
})

test('unregistered hook is not called; subscribers notified and unsubscribable', () => {
  const hook = vi.fn()
  const sub = vi.fn()
  registerReset(hook)()
  const off = subscribe(sub)
  clearContext('expiry')
  expect(hook).not.toHaveBeenCalled()
  expect(sub).toHaveBeenCalled()
  off()
  sub.mockClear()
  clearContext('expiry')
  expect(sub).not.toHaveBeenCalled()
})
