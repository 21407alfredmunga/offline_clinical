import { t } from 'i18next'
import { useSyncExternalStore } from 'react'
import { api, newIdempotencyKey, setAuthFailureHandler } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'
import { toUserMessage } from '@/shared/api/problem'
import { clearContext } from '@/shared/context/patientContext'
import { clearRecents } from '@/shared/profile/recentPatients'

// Memory only: never persist credentials or session data to any storage API.
// The one exception is a boolean lock flag (no PHI) so a failed lock POST cannot be bypassed by reload.
const LOCK_FLAG = 'ce.locked'
const setLockFlag = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(LOCK_FLAG, '1')
    else sessionStorage.removeItem(LOCK_FLAG)
  } catch { /* storage unavailable: lock still holds in memory */ }
}
const hasLockFlag = () => {
  try { return sessionStorage.getItem(LOCK_FLAG) === '1' } catch { return false }
}

export type Session = components['schemas']['Session']
export type SessionStatus = 'loading' | 'signed_out' | 'active' | 'locked'
type State = { session: Session | null; status: SessionStatus; notice: string | null }


let state: State = { session: null, status: 'loading', notice: null }
const listeners = new Set<() => void>()
// Bounded waits: a hung node must never block the next sign-in (pendingLock is awaited).
const CHAIN_TIMEOUT_MS = 5000
const LOGIN_TIMEOUT_MS = 10000
// Bumped by signIn, unlock, signOut and lock; responses started before a bump are dropped.
let generation = 0
// Lock POST / sign-out DELETE in flight; later session calls wait so the node sees them in order.
let pendingLock: Promise<unknown> = Promise.resolve()

function set(next: State) {
  state = next
  for (const fn of [...listeners]) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export const getSession = (): Session | null => state.session
export const getSessionStatus = (): SessionStatus => state.status
export const useSession = (): State => useSyncExternalStore(subscribe, () => state)

const idem = () => ({ 'Idempotency-Key': newIdempotencyKey() })

function failure(status: number, code?: string): Error {
  return Object.assign(new Error('Request failed'), { status, code })
}
const codeOf = (error: unknown): string | undefined => (error as { code?: string } | undefined)?.code

// Network failure (fetch throws) maps to 503 node_unavailable, like the context client.
async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch {
    throw failure(503, 'node_unavailable')
  }
}

// Generic on purpose: never say which of username/password was wrong.
export function authMessage(e: unknown): string {
  const status = (e as { status?: number }).status ?? 0
  return status === 401 ? t('auth.failed') : toUserMessage({ status })
}

export async function signIn(username: string, password: string): Promise<void> {
  const gen = ++generation // new session = new generation; also cancels a queued sign-out DELETE
  const { data, error, response } = await call(async () => {
    await pendingLock
    return api.POST('/sessions', { params: { header: idem() }, body: { username, password }, signal: AbortSignal.timeout(LOGIN_TIMEOUT_MS) })
  })
  if (gen !== generation) return
  if (!data) throw failure(response.status, codeOf(error))
  generation++ // 401s from requests started mid-login must not end the fresh session
  setLockFlag(false)
  set({ session: data, status: 'active', notice: null })
}

function endLocally(notice: string | null, reason: 'sign_out' | 'expiry' = 'sign_out') {
  generation++
  setLockFlag(false)
  clearContext(reason)
  clearRecents()
  set({ session: null, status: 'signed_out', notice })
}

export async function signOut(): Promise<{ serverConfirmed: boolean }> {
  endLocally(null)
  const run = (async () => {
    await pendingLock
    const { response } = await api.DELETE('/sessions/current', { params: { header: idem() }, signal: AbortSignal.timeout(CHAIN_TIMEOUT_MS) })
    return response.ok
  })()
  pendingLock = run.catch(() => undefined)
  let serverConfirmed: boolean
  try {
    serverConfirmed = await run
  } catch {
    serverConfirmed = false
  }
  if (!serverConfirmed && state.status === 'signed_out') set({ ...state, notice: t('auth.nodeUnreached') })
  return { serverConfirmed }
}

function lockLocally(): boolean {
  if (state.status !== 'active') return false
  clearContext('idle_lock')
  clearRecents()
  generation++
  setLockFlag(true)
  set({ ...state, status: 'locked' })
  return true
}

export async function lock(reason: 'idle' | 'manual'): Promise<void> {
  if (!lockLocally()) return
  const post = api
    .POST('/sessions/current/lock', { params: { header: idem() }, body: { reason }, signal: AbortSignal.timeout(CHAIN_TIMEOUT_MS) })
    .catch(() => undefined) // locking is local-first; a server failure must never keep the screen open
  pendingLock = post
  await post
}

// Mid-session 401 from any other call: the node already ended or locked the session, so mirror it locally (no POST).
setAuthFailureHandler((code) => {
  if (code === 'session_locked') lockLocally()
  else if (state.status === 'active' || state.status === 'locked') endLocally(t('auth.sessionEnded'), 'expiry')
}, () => generation)

export async function unlock(password: string): Promise<void> {
  const gen = ++generation
  const { data, error, response } = await call(async () => {
    await pendingLock
    return api.POST('/sessions/current/unlock', { params: { header: idem() }, body: { password }, signal: AbortSignal.timeout(LOGIN_TIMEOUT_MS) })
  })
  if (gen !== generation) return
  if (!data) {
    // Server no longer has this session: do not trap the user on the lock screen.
    if (response.status === 401 && codeOf(error) === 'session_expired') endLocally(t('auth.sessionEnded'), 'expiry')
    throw failure(response.status, codeOf(error))
  }
  generation++ // see signIn
  setLockFlag(false)
  set({ session: data, status: 'active', notice: null })
}

export async function setWorkspaceMode(mode: Session['workspace_mode']): Promise<void> {
  const gen = generation
  const { data, response, error } = await call(() =>
    api.PATCH('/sessions/current', { params: { header: idem() }, body: { workspace_mode: mode } }),
  )
  if (gen !== generation) return
  if (!data) throw failure(response.status, codeOf(error))
  set({ ...state, session: data })
}

// Call once on app start. A reload loses memory state, so ask the node.
export async function bootstrap(): Promise<void> {
  const gen = generation
  let next: State = { session: null, status: 'signed_out', notice: null }
  try {
    const { data } = await api.GET('/sessions/current')
    if (data) {
      const forceLock = !data.locked && hasLockFlag() // an earlier lock POST never reached the node
      next = { session: data, status: data.locked || forceLock ? 'locked' : 'active', notice: null }
      if (forceLock) {
        pendingLock = api
          .POST('/sessions/current/lock', { params: { header: idem() }, body: { reason: 'manual' }, signal: AbortSignal.timeout(CHAIN_TIMEOUT_MS) })
          .catch(() => undefined)
      }
    }
  } catch { /* unreachable node: start signed out */ }
  if (gen !== generation) return
  set(next)
}

export function __resetSessionForTests(): void {
  if (import.meta.env.MODE !== 'test') return
  state = { session: null, status: 'signed_out', notice: null }
  generation = 0
  setLockFlag(false)
  pendingLock = Promise.resolve()
  listeners.clear()
}
