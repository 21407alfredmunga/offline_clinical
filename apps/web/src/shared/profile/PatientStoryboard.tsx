import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { components } from '@/shared/api/schema'
import { allergyCount, capitalize, FactParts, hidesPregnancy, isPresent, pregnancyParts, timeLabel, weightParts } from './formatFact'
import { IdentityBanner } from './IdentityBanner'
import { StatusBadge } from './StatusBadge'
import { allergyRows, badge, factBadge, Heading, redFlagRows, Row, SyncList } from './chartRows'
import { useNow } from './useNow'

type PatientProfile = components['schemas']['PatientProfile']

// Label muted, value bold, time muted: the same shape as the phone facts list.
function FactRow({ label, parts, now, badge: b }: { label: string; parts: FactParts; now: Date; badge?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1 text-right tabular-nums">
        <span className="min-w-0 break-words">
          <b>{capitalize(parts.text)}</b>
          {parts.unit && <span className="text-sm"> {parts.unit}</span>}
        </span>
        {parts.timed && <span className="text-sm text-muted-foreground">{timeLabel(parts.at, parts.stale, now)}</span>}
        {b}
      </span>
    </div>
  )
}

const SECTION = 'border-b border-border px-5 py-3'

export function PatientStoryboard({ profile: p, drawer, notice }: { profile: PatientProfile; drawer: ReactNode; notice?: ReactNode }) {
  const { t } = useTranslation()
  const now = useNow()
  const conditions = p.conditions.filter((c) => isPresent(c.status))
  const stale = badge('warning', t('chart.badge.stale'))
  return (
    <div role="group" aria-label={t('chart.columnLabel')} className="border-b border-border bg-card text-base md:border-b-0 md:border-r md:overflow-y-auto">
      {notice && <div className="border-b border-border px-5 py-3">{notice}</div>}
      <div className={SECTION}>
        <IdentityBanner profile={p} now={now} />
      </div>
      <section role="region" aria-label={t('patient.regionSafety')}>
        <div className={SECTION}>
          <Heading count={allergyCount(p)}>{t('chart.allergies')}</Heading>
          {allergyRows(p.allergies, t)}
        </div>
        <div className={SECTION}>
          <Heading count={p.red_flags.length}>{t('chart.redFlags')}</Heading>
          {p.red_flags.length === 0 && <Row badge={badge('muted', t('chart.badge.notRecorded'))}>{t('chart.noneRecorded')}</Row>}
          {redFlagRows(p.red_flags, t)}
        </div>
        <div className={SECTION}>
          <Heading>{t('chart.pregnancyWeight')}</Heading>
          {!hidesPregnancy(p) && <FactRow label={t('phone.pregnancy')} parts={pregnancyParts(p.pregnancy)} now={now} badge={factBadge(p.pregnancy.status, t)} />}
          <FactRow label={t('phone.weight')} parts={weightParts(p.weight)} now={now} badge={factBadge(p.weight.status, t)} />
        </div>
        <div className={SECTION}>
          <Heading count={conditions.length}>{t('chart.problems')}</Heading>
          {conditions.length === 0 && (
            <Row badge={badge('muted', t('chart.badge.notRecorded'))}>{t('chart.noneRecorded')}</Row>
          )}
          {conditions.map((c, i) => (
            <Row key={`${c.display}-${i}`} badge={c.status === 'stale' ? stale : <StatusBadge tone="neutral">{t('chart.badge.active')}</StatusBadge>}>
              {c.display}
            </Row>
          ))}
        </div>
      </section>
      <div className="px-5 py-3">
        <Heading>{t('chart.record')}</Heading>
        <SyncList freshness={p.freshness} now={now} />
        <div className="mt-2">{drawer}</div>
      </div>
    </div>
  )
}
