import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './schema'
import { getContext } from '@/shared/context/patientContext'

export const newIdempotencyKey = (): string => crypto.randomUUID()

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// Session generation each request started in; a 401 from an older generation is stale.
const requestGen = new WeakMap<Request, number>()
let currentGen: () => number = () => 0

const guard: Middleware = {
  onRequest({ request }) {
    requestGen.set(request, currentGen())
    if (MUTATING.has(request.method) && !request.headers.has('Idempotency-Key')) {
      request.headers.set('Idempotency-Key', newIdempotencyKey())
    }
    const { contextEpoch } = getContext()
    // Always overwrite: never forward a caller placeholder or stale epoch.
    // /health is unauthenticated and patient-independent: never leak the patient context to it.
    if (contextEpoch && !new URL(request.url).pathname.endsWith('/health')) request.headers.set('X-Context-Epoch', contextEpoch)
    else request.headers.delete('X-Context-Epoch')
    return request
  },
}

// Registered by session.ts (avoids an import cycle) to react to mid-session 401s.
type AuthFailure = 'session_expired' | 'session_locked'
let onAuthFailure: (code: AuthFailure) => void = () => {}
export const setAuthFailureHandler = (fn: (code: AuthFailure) => void, getGeneration: () => number) => {
  onAuthFailure = fn
  currentGen = getGeneration
}

// Login and unlock own their 401 handling (invalid_credentials, and session_expired on unlock).
const OWN_401 = /\/sessions$|\/sessions\/current\/unlock$/

const authWatch: Middleware = {
  async onResponse({ request, response }) {
    if (response.status !== 401 || OWN_401.test(new URL(request.url).pathname)) return undefined
    // Missing entry (request rebuilt by the client) defaults to current: fail closed, honour the 401.
    if ((requestGen.get(request) ?? currentGen()) !== currentGen()) return undefined
    const body: unknown = await response.clone().json().catch(() => null)
    const code = (body as { code?: string } | null)?.code
    if (code === 'session_expired' || code === 'session_locked') onAuthFailure(code)
    return undefined
  },
}

export function createApi(baseUrl: string) {
  // late-bound fetch so MSW (patched after import) is honoured
  const client = createClient<paths>({ baseUrl, fetch: (r) => globalThis.fetch(r) })
  client.use(guard)
  client.use(authWatch)
  return client
}

// location.origin keeps URLs absolute in both browser and jsdom.
export const api = createApi(`${location.origin}/api/v1`)
