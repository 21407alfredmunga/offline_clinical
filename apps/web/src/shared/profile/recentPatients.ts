import { useSyncExternalStore } from 'react'
import type { components } from '@/shared/api/schema'

// Memory only: never persist patient identifiers to any storage API or URL.
// Cleared by session.ts on lock, sign-out and expiry (not on patient switch).
export type RecentPatient = {
  patient_id: string
  full_name: string
  age_years: number | null
  birth_date_precision: components['schemas']['PatientSummary']['birth_date_precision']
  sex: components['schemas']['Sex']
  local_clinic_id: string
}

const MAX_RECENTS = 5
const NONE: readonly RecentPatient[] = []
let recents: readonly RecentPatient[] = NONE
const listeners = new Set<() => void>()

const set = (next: readonly RecentPatient[]) => {
  recents = next
  for (const fn of [...listeners]) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export const getRecents = (): readonly RecentPatient[] => recents
export const useRecentPatients = (): readonly RecentPatient[] => useSyncExternalStore(subscribe, getRecents)

export function addRecent(p: RecentPatient): void {
  const { patient_id, full_name, age_years, birth_date_precision, sex, local_clinic_id } = p // copy only the display fields
  set([{ patient_id, full_name, age_years, birth_date_precision, sex, local_clinic_id }, ...recents.filter((r) => r.patient_id !== patient_id)].slice(0, MAX_RECENTS))
}

export function clearRecents(): void {
  if (recents !== NONE) set(NONE)
}
