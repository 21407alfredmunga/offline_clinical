import { t } from 'i18next'
import type { components } from '@/shared/api/schema'
import { HIDE_UNRECORDED_PREGNANCY_FOR_MALE } from './displayRules'

type Schemas = components['schemas']
type Profile = Schemas['PatientProfile']
type Freshness = Schemas['Freshness']
type FactKind = 'weight' | 'pregnancy' | 'allergies'
type FactFor<K extends FactKind> = Profile[K]

export const SEX_KEY = {
  female: 'patient.sex.female',
  male: 'patient.sex.male',
  other: 'patient.sex.other',
  unknown: 'patient.sex.unknown',
} as const

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function relativeTime(iso: string | null, now: Date): string {
  const then = iso === null ? NaN : Date.parse(iso)
  if (Number.isNaN(then)) return t('time.unknown')
  const ms = Math.max(0, now.getTime() - then) // clock skew never reads as the future
  if (ms < MIN) return t('time.justNow')
  if (ms < HOUR) return t('time.minutes', { count: Math.floor(ms / MIN) })
  if (ms < DAY) return t('time.hours', { count: Math.floor(ms / HOUR) })
  return t('time.days', { count: Math.floor(ms / DAY) })
}

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

export const isValidStamp = (iso: string) => !Number.isNaN(Date.parse(iso))

function makeFormat(): (d: Date, o: Intl.DateTimeFormatOptions) => string {
  const browser = typeof navigator === 'undefined' ? '' : navigator.language
  const build = (locale: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { hourCycle: 'h23', ...o })
  return (d, o) => {
    try {
      return build(browser || 'en-GB', o).format(d)
    } catch {
      return build('en-GB', o).format(d) // malformed browser tag
    }
  }
}

// Local 24-hour time plus relative age (calendar days when older); locale from the browser, en-GB fallback.
export function formatStamp(iso: string, now: Date): string {
  if (!isValidStamp(iso)) return t('time.unknown')
  const then = new Date(iso)
  const format = makeFormat()
  const time = format(then, { hour: '2-digit', minute: '2-digit' })
  const date = format(then, { day: 'numeric', month: 'short', year: 'numeric' })
  const days = Math.round((dayStart(now) - dayStart(then)) / DAY)
  if (days < 0) return t('drawer.stampFuture', { date, time })
  const ago = relativeTime(iso, now)
  if (days === 0) return t('drawer.stampToday', { time, ago })
  if (days === 1) return t('drawer.stampYesterday', { time, ago })
  return t('drawer.stampOlder', { date, time, ago: t('time.days', { count: days }) })
}

const staleMarker = (value: string) => t('fact.staleMarker', { value })

export const timeLabel = (recordedAt: string | null, stale: boolean, now: Date) => {
  const time = relativeTime(recordedAt, now)
  return stale ? staleMarker(time) : time
}

const withTime = (value: string, recordedAt: string | null, stale: boolean, now: Date) =>
  t('fact.withTime', { value, time: timeLabel(recordedAt, stale, now) })

type Flag = Profile['allergies']['flags'][number]
// Only active/stale items count; confirmed_absent/not_assessed/unknown items are never shown as present.
export const isPresent = (status: Schemas['FactStatus']) => status === 'active' || status === 'stale'

// Present allergy entries only; an absent/unknown list counts 0 (callers show no count).
export function allergyCount(p: Profile): number {
  const { list_status, flags, active_count } = p.allergies
  if (list_status !== 'active' && list_status !== 'stale') return 0
  return Math.max(flags.filter((x) => isPresent(x.status)).length, active_count)
}

export const hidesPregnancy = (p: Profile) =>
  HIDE_UNRECORDED_PREGNANCY_FOR_MALE && p.sex === 'male' && (p.pregnancy.status === 'not_assessed' || p.pregnancy.status === 'unknown')

export const flagLabel = (f: Flag) => {
  const text = t('fact.allergiesFlag', { substance: capitalize(f.substance), criticality: t(`fact.criticality.${f.criticality}`) })
  return f.status === 'stale' ? staleMarker(text) : text
}

// Value split from its time, so the chart column can style them apart; `at` is set when a time belongs to the value.
export type FactParts = { text: string; unit?: string; timed: boolean; at: string | null; stale: boolean }

export function weightParts(f: FactFor<'weight'>): FactParts {
  if (f.status === 'unknown') return { text: t('fact.unknown'), timed: false, at: null, stale: false }
  if (!isPresent(f.status) || f.value_kg === null) return { text: t('fact.weightNotRecorded'), timed: false, at: null, stale: false }
  return { text: String(Math.round(f.value_kg * 10) / 10), unit: t('fact.kg'), timed: true, at: f.recorded_at, stale: f.status === 'stale' }
}

export function pregnancyParts(f: FactFor<'pregnancy'>): FactParts {
  const plain = (text: string): FactParts => ({ text, timed: false, at: null, stale: false })
  switch (f.status) {
    case 'unknown':
      return plain(t('fact.unknown'))
    case 'not_assessed':
      return plain(t('fact.pregnancyNotAssessed'))
    case 'confirmed_absent':
      return { text: t('fact.pregnancyAbsent'), timed: true, at: f.recorded_at, stale: false }
    default: {
      const phase = f.phase === 'postpartum' ? t('fact.pregnancyPostpartum') : t('fact.pregnancyPregnant')
      const weeks = f.phase !== 'postpartum' && f.gestational_weeks !== null
      const text = weeks ? t('fact.pregnancyWeeks', { phase, count: f.gestational_weeks! }) : phase
      return { text, timed: true, at: f.recorded_at, stale: f.status === 'stale' }
    }
  }
}

export function weightValue(f: FactFor<'weight'>, now: Date): string {
  const p = weightParts(f)
  if (!p.timed) return p.text
  return withTime(t('fact.weightValue', { value: p.text }), p.at, p.stale, now)
}

export function pregnancyValue(f: FactFor<'pregnancy'>, now: Date): string {
  const p = pregnancyParts(f)
  return p.timed ? withTime(p.text, p.at, p.stale, now) : p.text
}

function allergiesValue(f: FactFor<'allergies'>): string {
  switch (f.list_status) {
    case 'unknown':
      return t('fact.allergiesUnknown')
    case 'not_assessed':
      return t('fact.allergiesNotAssessed')
    case 'confirmed_absent':
      return t('fact.allergiesNone')
    default: {
      const present = f.flags.filter((x) => isPresent(x.status))
      const list = present.length ? present.map(flagLabel).join(', ') : t('fact.allergiesDetailsUnavailable')
      const counted = f.active_count > 0 ? t('fact.allergiesActiveCount', { value: list, count: f.active_count }) : list
      return f.list_status === 'stale' ? staleMarker(counted) : counted
    }
  }
}

export function factLabel<K extends FactKind>(kind: K, fact: FactFor<K>, now: Date): string {
  switch (kind) {
    case 'weight':
      return t('fact.weight', { value: weightValue(fact as FactFor<'weight'>, now) })
    case 'pregnancy':
      return t('fact.pregnancy', { value: pregnancyValue(fact as FactFor<'pregnancy'>, now) })
    default:
      return t('fact.allergies', { value: allergiesValue(fact as FactFor<'allergies'>) })
  }
}

export type SyncItem = { id: 'local' | 'hub' | 'pending' | 'conflict' | 'clock'; label: string; warn: boolean }

export function syncItems(f: Freshness, now: Date): SyncItem[] {
  const items: SyncItem[] = [
    f.local_committed_at
      ? { id: 'local', label: t('sync.saved'), warn: false }
      : { id: 'local', label: t('sync.notSaved'), warn: true },
    f.last_hub_sync_at
      ? { id: 'hub', label: t('sync.hubSynced', { time: relativeTime(f.last_hub_sync_at, now) }), warn: false }
      : { id: 'hub', label: t('sync.neverSynced'), warn: true },
  ]
  if (f.outbox_pending_count > 0) items.push({ id: 'pending', label: t('sync.pending', { count: f.outbox_pending_count }), warn: false })
  if (f.sync_conflict_count > 0) items.push({ id: 'conflict', label: t('sync.conflict', { count: f.sync_conflict_count }), warn: true })
  if (f.clock_uncertain) items.push({ id: 'clock', label: t('sync.clockUncertain'), warn: true })
  return items
}

export const syncLabels = (f: Freshness, now: Date): string[] => syncItems(f, now).map((i) => i.label)
