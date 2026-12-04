import { http, HttpResponse, delay } from 'msw'
import type { components } from '../schema'
import { MOCK_PASSWORD, PATIENTS, USERS, toSummary } from './fixtures'

type Session = components['schemas']['Session']
type Problem = components['schemas']['Problem']

// In-memory session; the real cookie is not modelled.
let session: Session | null = null
let contextPatient: string | null = null
let epochCounter = 0
let nodeDown = false
let profileDelays: Record<string, number> = {}

export const setNodeDown = (down: boolean) => {
  nodeDown = down
}
export const setProfileDelay = (patientId: string, ms: number) => {
  profileDelays = { ...profileDelays, [patientId]: ms }
}
export const resetMockState = () => {
  session = null
  contextPatient = null
  epochCounter = 0
  nodeDown = false
  profileDelays = {}
}

const problem = (status: number, code: string, title: string, detail?: string) =>
  HttpResponse.json<Problem>(
    { status, code, title, ...(detail ? { detail } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
const notAvailable = () => problem(404, 'not_available', 'Not available')
const noKey = (req: Request) =>
  req.headers.get('Idempotency-Key') ? null : problem(422, 'validation_failed', 'Validation failed', 'Idempotency-Key header is required')
const unauth = () => problem(401, 'session_expired', 'Session expired')
const invalid = () => problem(422, 'validation_failed', 'Validation failed')
const readBody = async (r: Request): Promise<Record<string, unknown> | null> => {
  const b: unknown = await r.json().catch(() => null)
  return b && typeof b === 'object' && !Array.isArray(b) ? (b as Record<string, unknown>) : null
}
const newEpoch = () => `ep-${++epochCounter}`

const signIn = (username: string): Session => {
  contextPatient = null
  return { ...USERS[username], context_epoch: null, locked: false }
}
const badLogin = () => problem(401, 'invalid_credentials', 'Sign-in failed', 'Check your username and password.')

// Wraps a handler: node down => network error; mutations need Idempotency-Key.
const route =
  (mutation: boolean, fn: (a: { request: Request; params: Record<string, string | readonly string[] | undefined> }) => Response | Promise<Response>) =>
  async (a: { request: Request; params: Record<string, string | readonly string[] | undefined> }) => {
    if (nodeDown) return HttpResponse.error()
    if (mutation) {
      const missing = noKey(a.request)
      if (missing) return missing
    }
    return fn(a)
  }

// Auth guard for session routes (locked sessions are 401 session_locked except where a route says otherwise).
const guard = (patientRoute: boolean): Response | null => {
  if (!session) return unauth()
  if (session.locked && patientRoute) return problem(401, 'session_locked', 'Session locked')
  return null
}

export const handlers = [
  http.get('*/api/v1/health', route(false, () => HttpResponse.json({ node: 'ok', hub_reachable: true, last_hub_sync_at: new Date().toISOString(), read_only: false }))),

  http.post('*/api/v1/sessions', route(true, async ({ request }) => {
    const b = await readBody(request)
    if (!b || typeof b.username !== 'string' || typeof b.password !== 'string') return invalid()
    const { username, password } = b
    if (!Object.hasOwn(USERS, username) || password !== MOCK_PASSWORD) return badLogin()
    session = signIn(username)
    return HttpResponse.json(session)
  })),

  http.get('*/api/v1/sessions/current', route(false, () => guard(false) ?? HttpResponse.json(session)))
  ,
  http.delete('*/api/v1/sessions/current', route(true, () => {
    const denied = guard(false)
    if (denied) return denied
    session = null
    contextPatient = null
    return new HttpResponse(null, { status: 204 })
  })),

  http.patch('*/api/v1/sessions/current', route(true, async ({ request }) => {
    const denied = guard(true)
    if (denied) return denied
    const b = await readBody(request)
    const workspace_mode = b?.workspace_mode
    if (workspace_mode !== 'role' && workspace_mode !== 'solo_shift') return invalid()
    session = { ...session!, workspace_mode }
    return HttpResponse.json(session)
  })),

  http.put('*/api/v1/sessions/current/context', route(true, async ({ request }) => {
    const denied = guard(true)
    if (denied) return denied
    const b = await readBody(request)
    const patient_id = b?.patient_id
    const encounter = b?.encounter_id
    if (!b || !('encounter_id' in b) || !(typeof patient_id === 'string' || patient_id === null) || !(typeof encounter === 'string' || encounter === null)) return invalid()
    if (patient_id !== null && !PATIENTS.some((p) => p.patient_id === patient_id)) return notAvailable()
    contextPatient = patient_id
    session = { ...session!, context_epoch: newEpoch() }
    return HttpResponse.json({ context_epoch: session.context_epoch })
  })),

  http.post('*/api/v1/sessions/current/lock', route(true, async ({ request }) => {
    const denied = guard(false)
    if (denied) return denied
    const reason = (await readBody(request))?.reason
    if (reason !== 'idle' && reason !== 'manual') return invalid()
    session = { ...session!, locked: true, context_epoch: null }
    contextPatient = null
    return new HttpResponse(null, { status: 204 })
  })),

  http.post('*/api/v1/sessions/current/unlock', route(true, async ({ request }) => {
    const denied = guard(false)
    if (denied) return denied
    const password = (await readBody(request))?.password
    if (typeof password !== 'string') return invalid()
    if (password !== MOCK_PASSWORD) return badLogin()
    session = { ...session!, locked: false, context_epoch: null }
    return HttpResponse.json(session)
  })),

  http.post('*/api/v1/patients/search', route(false, async ({ request }) => {
    const denied = guard(true)
    if (denied) return denied
    if (!session!.capabilities.includes('patient.search')) return problem(403, 'forbidden', 'Forbidden')
    const b = await readBody(request)
    const q = typeof b?.query === 'string' ? b.query.trim().toLowerCase() : ''
    const limit = b?.limit === undefined ? 20 : b.limit
    if (!q || q.length > 100 || typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 50) return invalid()
    const items = PATIENTS.filter((p) => p.full_name.toLowerCase().includes(q) || p.local_clinic_id.toLowerCase().includes(q))
      .slice(0, limit)
      .map(toSummary)
    return HttpResponse.json({ items })
  })),

  http.get('*/api/v1/patients/:id/profile', route(false, async ({ request, params }) => {
    const denied = guard(true)
    if (denied) return denied
    const id = String(params.id)
    // Epoch/context first: a real non-context patient and an unknown id must be indistinguishable.
    const epoch = request.headers.get('X-Context-Epoch')
    if (!epoch || epoch !== session!.context_epoch || contextPatient !== id) {
      return problem(409, 'stale_context', 'Context changed', 'Re-select the patient.')
    }
    const patient = PATIENTS.find((p) => p.patient_id === id)
    if (!patient) return notAvailable()
    const ms = profileDelays[id]
    if (ms) await delay(ms)
    return HttpResponse.json(patient)
  })),
]
