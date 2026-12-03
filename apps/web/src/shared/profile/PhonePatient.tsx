import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import type { components } from '@/shared/api/schema'
import type { Session } from '@/shared/session/session'
import { allergyCount, capitalize, hidesPregnancy, isPresent, pregnancyValue, SEX_KEY, weightValue } from './formatFact'
import { Avatar } from './Avatar'
import { EncounterLine } from './IdentityBanner'
import { AgeShort } from './PatientRow'
import { ChartTabs } from './ChartOverview'
import { NextStep } from './NextStep'
import { StatusBadge } from './StatusBadge'
import { allergyRows, badge, factBadge, Heading, redFlagRows, Row, SyncList } from './chartRows'
import { useNow } from './useNow'

type PatientProfile = components['schemas']['PatientProfile']

function Alerts({ profile: p }: { profile: PatientProfile }) {
  const { t } = useTranslation()
  return (
    <section role="region" aria-label={t('patient.regionSafety')} className="grid gap-2 border-b border-border bg-card px-4 py-3 text-sm">
      <div>
        <Heading count={allergyCount(p)}>{t('chart.allergies')}</Heading>
        {allergyRows(p.allergies, t)}
      </div>
      <div>
        <Heading count={p.red_flags.length}>{t('chart.redFlags')}</Heading>
        {p.red_flags.length === 0 && <Row badge={badge('muted', t('chart.badge.notRecorded'))}>{t('chart.noneRecorded')}</Row>}
        {redFlagRows(p.red_flags, t)}
      </div>
    </section>
  )
}

const ROW = 'flex items-start justify-between gap-3 border-b border-border px-4 py-3 text-sm last:border-b-0'
const LABEL = 'shrink-0 text-muted-foreground'

function Fact({ label, badge: b, children }: { label: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <li className={ROW}>
      <span className={LABEL}>{label}</span>
      <span className="flex min-w-0 flex-wrap items-center justify-end gap-2 text-right tabular-nums">
        <span className="min-w-0 break-words">{children}</span>
        {b}
      </span>
    </li>
  )
}

function Problems({ profile: p }: { profile: PatientProfile }) {
  const { t } = useTranslation()
  const conditions = p.conditions.filter((c) => isPresent(c.status))
  if (conditions.length === 0) return <Fact label={t('phone.problems')} badge={badge('muted', t('chart.badge.notRecorded'))}>{t('chart.noneRecorded')}</Fact>
  return (
    <li className={`${ROW} flex-col`}>
      <span className={LABEL}>{t('phone.problems')}</span>
      <ul className="grid w-full gap-1">
        {conditions.map((c, i) => (
          <li key={`${c.display}-${i}`} className="flex items-center justify-between gap-2">
            <span className="min-w-0 break-words">{c.display}</span>
            {c.status === 'stale' ? badge('warning', t('chart.badge.stale')) : <StatusBadge tone="neutral">{t('chart.badge.active')}</StatusBadge>}
          </li>
        ))}
      </ul>
    </li>
  )
}

function Record({ profile: p, now }: { profile: PatientProfile; now: Date }) {
  const { t } = useTranslation()
  return (
    <li className={`${ROW} flex-wrap`}>
      <span className={LABEL}>{t('phone.record')}</span>
      <SyncList freshness={p.freshness} now={now} end />
    </li>
  )
}

// Phone (<768px): compact header, alerts always visible, tabs, then one divided facts list.
export function PhonePatient({ profile: p, session, notice, drawer }: { profile: PatientProfile; session: Session | null; notice?: ReactNode; drawer: ReactNode }) {
  const { t } = useTranslation()
  const now = useNow()
  const conflict = p.identity_aliases.some((x) => x.reconciliation_status === 'conflict')
  return (
    <div className="-mx-4 -mt-4 grid grid-cols-[minmax(0,1fr)] items-start bg-card">
      <header>
        <section role="region" aria-label={t('patient.regionIdentity')} className="flex items-center gap-3 border-b border-border px-3 py-3">
          <Link to="/" aria-label={t('phone.back')} className="grid size-11 shrink-0 place-items-center rounded-xl text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
          <Avatar id={p.patient_id} name={p.full_name} className="size-11 rounded-xl text-base" />
          <div className="min-w-0">
            <h1 className="break-words text-lg font-semibold leading-tight">{p.full_name}</h1>
            <p className="text-sm tabular-nums text-muted-foreground">
              <AgeShort patient={p} /> · {t(SEX_KEY[p.sex])} · <span translate="no">{p.local_clinic_id}</span>
            </p>
            <p className="flex flex-wrap gap-x-3 text-sm tabular-nums text-muted-foreground"><EncounterLine encounter={p.encounter} /></p>
            {conflict && <p className="text-sm font-semibold text-destructive">{t('patient.idConflict')}</p>}
          </div>
        </section>
      </header>
      <Alerts profile={p} />
      {notice && <div className="border-b border-border px-4 py-2">{notice}</div>}
      <div className="px-2"><ChartTabs tall /></div>
      <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" className="grid gap-3 bg-page px-4 py-4">
        {session && <NextStep profile={p} session={session} />}
        <ul aria-label={t('phone.factsLabel')} className="overflow-hidden rounded-lg border border-border bg-card">
          {!hidesPregnancy(p) && <Fact label={t('phone.pregnancy')} badge={factBadge(p.pregnancy.status, t)}>{capitalize(pregnancyValue(p.pregnancy, now))}</Fact>}
          <Fact label={t('phone.weight')} badge={factBadge(p.weight.status, t)}>{capitalize(weightValue(p.weight, now))}</Fact>
          <Problems profile={p} />
          <Record profile={p} now={now} />
          <li className="border-b border-border last:border-b-0">{drawer}</li>
        </ul>
        <p className="px-1 text-sm text-muted-foreground">{t('phone.phase2Line')}</p>
      </div>
    </div>
  )
}
