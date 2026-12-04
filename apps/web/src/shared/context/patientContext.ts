import { useSyncExternalStore } from 'react'
import { api, newIdempotencyKey } from '@/shared/api/client'

// Memory only: never persist patient identifiers to any storage API.
export type PatientContext = {
  patientId: string | null
  encounterId: string | null
  contextEpoch: string | null
  seq: number
  signal: AbortSignal
}

export class StaleContextError extends Error {
  constructor() {
    super('Patient context changed')
    this.name = 'StaleContextError'
  }
}

let controller = new AbortController()
let ctx: PatientContext = { patientId: null, encounterId: null, contextEpoch: null, seq: 0, signal: controller.signal }
const listeners = new Set<() => void>()
const resets = new Set<() => void>()

export const getContext = (): PatientContext => ctx

export function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export const usePatientContext = (): PatientContext => useSyncExternalStore(subscribe, getContext)

export function registerReset(fn: () => void): () => void {
  resets.add(fn)
  return () => void resets.delete(fn)
}

function notify() {
  for (const fn of [...listeners]) {
    try { fn() } catch { /* a failing subscriber must not block the others */ }
  }
}

// Context PUTs go out one at a time, in call order. Note: `problem` attached to
// thrown errors is for programmatic use only; never log or render it.
let pending: Promise<unknown> = Promise.resolve()

// Synchronously invalidates everything bound to the old context.
function begin(patientId: string | null, encounterId: string | null) {
  controller.abort()
  controller = new AbortController()
  ctx = { patientId, encounterId, contextEpoch: null, seq: ctx.seq + 1, signal: controller.signal }
  for (const fn of [...resets]) {
    try { fn() } catch { /* one failing hook must not block the others */ }
  }
  notify()
}

// reason is part of the API for callers/auditing; behaviour is identical.
export function clearContext(reason: 'sign_out' | 'idle_lock' | 'expiry'): void {
  void reason
  begin(null, null)
}

export async function switchPatient(patientId: string | null, encounterId: string | null = null): Promise<PatientContext> {
  begin(patientId, encounterId)
  const { seq, signal } = ctx
  const put = () =>
    api.PUT('/sessions/current/context', {
      params: { header: { 'Idempotency-Key': newIdempotencyKey() } },
      body: { patient_id: patientId, encounter_id: encounterId },
      signal,
    })
  const turn = pending.then(put, put)
  pending = turn.catch(() => undefined)
  let result: Awaited<ReturnType<typeof put>>
  try {
    result = await turn
  } catch (e) {
    if (seq !== ctx.seq) throw new StaleContextError()
    // Network failure: no status. Surface as node unavailable.
    throw Object.assign(new Error('Context switch failed', { cause: e }), { status: 503, code: 'node_unavailable' })
  }
  if (seq !== ctx.seq) throw new StaleContextError() // superseded: never store this epoch
  const { data, error, response } = result
  if (!data) {
    const code = (error as { code?: string } | undefined)?.code
    throw Object.assign(new Error('Context switch failed'), { status: response.status, code, problem: error })
  }
  ctx = { ...ctx, contextEpoch: data.context_epoch }
  notify()
  return ctx
}

export async function withPatientContext<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const { seq, signal } = ctx
  let result: T
  try {
    result = await run(signal)
  } catch (e) {
    if (seq !== ctx.seq) throw new StaleContextError()
    throw e
  }
  if (seq !== ctx.seq) throw new StaleContextError()
  return result
}

export function __resetForTests(): void {
  if (import.meta.env.MODE !== 'test') return
  controller.abort()
  controller = new AbortController()
  ctx = { patientId: null, encounterId: null, contextEpoch: null, seq: 0, signal: controller.signal }
  listeners.clear() // resets are module-level registrations (queryClient); tests unregister their own
}
