import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { AlertOctagon, Lock } from 'lucide-react'
import type { components } from '@/shared/api/schema'
import { SEX_KEY } from './formatFact'
import { Avatar } from './Avatar'

type PatientProfile = components['schemas']['PatientProfile']

const MONTHS_ONLY_BELOW_YEARS = 2

function ageText(p: PatientProfile, now: Date, t: TFunction): string {
  if (p.age_years === null) return t('patient.ageUnknown')
  if (p.age_years < MONTHS_ONLY_BELOW_YEARS && p.birth_date) {
    const b = new Date(p.birth_date)
    const months = (now.getFullYear() - b.getFullYear()) * 12 + now.getMonth() - b.getMonth() - (now.getDate() < b.getDate() ? 1 : 0)
    if (months >= 0) return t('patient.months', { count: months })
  }
  return t('patient.years', { count: p.age_years })
}

function dobText(p: PatientProfile, t: TFunction): string {
  if (p.birth_date_precision === 'unknown') return t('patient.dobUnknown')
  if (p.birth_date_precision === 'estimated' && !p.birth_date) return t('patient.dobEstimatedNoDate')
  if (!p.birth_date) return t('patient.dobUnknown')
  if (p.birth_date_precision === 'estimated') return t('patient.dobEstimated', { date: p.birth_date })
  return t('patient.dobExact', { date: p.birth_date })
}

// Encounter id/version and the read-only lock: same text on the chart column and the phone header.
export function EncounterLine({ encounter }: { encounter: PatientProfile['encounter'] }) {
  const { t } = useTranslation()
  return (
    <>
      {encounter ? (
        <span>
          {t('patient.encounter')} <span translate="no">{encounter.encounter_id}</span> {t('patient.encounterVersion', { version: encounter.version })}
        </span>
      ) : (
        <span>{t('patient.noEncounter')}</span>
      )}
      {encounter && !encounter.editable && (
        <span className="inline-flex items-center gap-1 font-medium">
          <Lock aria-hidden className="size-4" />
          <span>{t('patient.readOnly')}</span>
        </span>
      )}
    </>
  )
}

export function IdentityBanner({ profile: p, now }: { profile: PatientProfile; now: Date }) {
  const { t } = useTranslation()
  const conflict = p.identity_aliases.some((a) => a.reconciliation_status === 'conflict')
  return (
    <section role="region" aria-label={t('patient.regionIdentity')} className="flex items-start gap-4">
      {/* photo slot: no photo field in the contract yet */}
      <Avatar id={p.patient_id} name={p.full_name} className="size-16 rounded-xl text-2xl" />
      <div className="min-w-0 flex-1">
        <h1 className="break-words text-xl font-semibold">{p.full_name}</h1>
        <p className="tabular-nums">{ageText(p, now, t)} · {t(SEX_KEY[p.sex])}</p>
        <p className="tabular-nums">{dobText(p, t)}</p>
        <p className="flex flex-col gap-x-4 gap-y-1 tabular-nums">
          <span>
            <span className="text-muted-foreground">{t('patient.clinicIdLabel')} </span>
            <span translate="no" className="font-medium">{p.local_clinic_id}</span>
          </span>
          <EncounterLine encounter={p.encounter} />
          {conflict && (
            <span className="inline-flex items-center gap-1 font-semibold text-destructive">
              <AlertOctagon aria-hidden className="size-4" />
              <span>{t('patient.idConflict')}</span>
            </span>
          )}
        </p>
      </div>
    </section>
  )
}
