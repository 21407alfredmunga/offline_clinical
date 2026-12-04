import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CheckCircle2, Clock, CloudOff, Upload } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { components } from '@/shared/api/schema'
import { capitalize, isPresent, syncItems, type SyncItem } from './formatFact'
import { StatusBadge, type BadgeTone } from './StatusBadge'

type PatientProfile = components['schemas']['PatientProfile']

export const Row = ({ children, badge }: { children: ReactNode; badge?: ReactNode }) => (
  <div className="flex items-center justify-between gap-2 py-1">
    <span className="min-w-0 break-words">{children}</span>
    {badge}
  </div>
)

export function Heading({ children, count }: { children: ReactNode; count?: number }) {
  const { t } = useTranslation()
  return (
    <h2 className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
      {children}
      {count !== undefined && count > 0 && (
        <span className="font-medium tabular-nums text-muted-foreground">
          <span className="sr-only">{t('chart.countLabel')} </span>
          {count}
        </span>
      )}
    </h2>
  )
}

type Tr = ReturnType<typeof useTranslation>['t']

export const badge = (tone: BadgeTone, label: string) => <StatusBadge tone={tone}>{label}</StatusBadge>

export function flagBadge(f: PatientProfile['allergies']['flags'][number], listStale: boolean, t: Tr) {
  if (f.status === 'stale') return badge('warning', t('chart.badge.stale'))
  const base = f.criticality === 'high' ? t('chart.badge.activeHigh') : f.criticality === 'low' ? t('chart.badge.activeLow') : t('chart.badge.activeUnknown')
  return listStale ? badge('warning', t('chart.badge.withStale', { label: base })) : badge('danger', base)
}

export function allergyRows(a: PatientProfile['allergies'], t: Tr) {
  const quiet = (text: string, tone: BadgeTone, label: string) => [<Row key="q" badge={badge(tone, label)}>{text}</Row>]
  switch (a.list_status) {
    case 'unknown':
      return quiet(t('chart.allergiesUnknown'), 'muted', t('chart.badge.unknown'))
    case 'confirmed_absent':
      return quiet(t('chart.allergiesNone'), 'neutral', t('chart.badge.confirmedAbsent'))
    case 'not_assessed':
      return quiet(t('chart.allergiesNotAssessed'), 'muted', t('chart.badge.notAssessed'))
    default: {
      const stale = a.list_status === 'stale'
      const present = a.flags.filter((f) => isPresent(f.status))
      if (present.length === 0) return quiet(t('chart.allergiesRecorded'), stale ? 'warning' : 'danger', t(stale ? 'chart.badge.stale' : 'chart.badge.active'))
      const rows = present.map((f, i) => (
        <Row key={`${f.substance}-${i}`} badge={flagBadge(f, stale, t)}>
          <b className={f.status === 'active' && !stale ? 'text-destructive' : ''}>{capitalize(f.substance)}</b>
        </Row>
      ))
      if (a.active_count > present.length)
        rows.push(<p key="more" className="text-sm font-semibold">{t('chart.activeVsListed', { count: a.active_count, listed: present.length })}</p>)
      return rows
    }
  }
}

export function redFlagRows(flags: PatientProfile['red_flags'], t: Tr) {
  return flags.map((r, i) => (
    <div key={`${r.display}-${i}`}>
      <Row badge={<StatusBadge tone="danger">{t('chart.badge.active')}</StatusBadge>}>
        <b className="text-destructive">{r.display}</b>
      </Row>
      <p className="text-sm text-muted-foreground">{t('chart.evidence', { text: r.evidence })}</p>
    </div>
  ))
}

// Unassessed/unknown facts get an explicit muted badge; stale gets amber.
export function factBadge(status: PatientProfile['weight']['status'], t: Tr) {
  if (status === 'stale') return badge('warning', t('chart.badge.stale'))
  if (status === 'not_assessed') return badge('muted', t('chart.badge.notAssessed'))
  if (status === 'unknown') return badge('muted', t('chart.badge.unknown'))
  return undefined
}

const ICONS: Record<SyncItem['id'], [LucideIcon, LucideIcon]> = {
  local: [CheckCircle2, AlertTriangle],
  hub: [CheckCircle2, CloudOff],
  pending: [Upload, Upload],
  conflict: [AlertTriangle, AlertTriangle],
  clock: [Clock, Clock],
}

// `end` right-aligns the list for the phone facts row; the default spreads label and SAVED badge across the column.
export function SyncList({ freshness, now, end = false }: { freshness: PatientProfile['freshness']; now: Date; end?: boolean }) {
  const { t } = useTranslation()
  return (
    <section role="region" aria-label={t('patient.regionSync')} className="min-w-0">
      <ul className={`grid gap-1 text-sm ${end ? 'justify-items-end text-right' : ''}`}>
        {syncItems(freshness, now).map((i) => {
          const Icon = ICONS[i.id][i.warn ? 1 : 0]
          return (
            <li key={i.id} className={`flex items-center gap-2 ${end ? '' : 'justify-between'} ${i.warn ? 'font-semibold' : ''}`}>
              <span className="flex items-center gap-2">
                <Icon aria-hidden className="size-4 shrink-0" />
                <span className="break-words">{i.label}</span>
              </span>
              {i.id === 'local' && !i.warn && badge('ok', t('chart.badge.saved'))}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
