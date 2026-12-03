import { TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Avatar } from './Avatar'
import { SEX_KEY } from './formatFact'
import type { RecentPatient } from './recentPatients'

// Accent- and punctuation-insensitive name key for the similar-name check.
const normName = (n: string) =>
  n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim()

// Rows whose normalised name occurs more than once in the list.
export function similarPatientIds(list: readonly { patient_id: string; full_name: string }[]): Set<string> {
  const counts = new Map<string, number>()
  for (const p of list) counts.set(normName(p.full_name), (counts.get(normName(p.full_name)) ?? 0) + 1)
  return new Set(list.filter((p) => (counts.get(normName(p.full_name)) ?? 0) > 1).map((p) => p.patient_id))
}

type AgeFields = Pick<RecentPatient, 'age_years' | 'birth_date_precision'>

// Estimated ages keep the "~" and are spoken as "about N years".
export function AgeShort({ patient: p }: { patient: AgeFields }) {
  const { t } = useTranslation()
  const estimated = p.birth_date_precision === 'estimated'
  return (
    p.age_years === null || p.birth_date_precision === 'unknown' ? (
      t('patient.ageUnknown')
    ) : estimated ? (
      <>
        <span aria-hidden="true">{t('app.ageShortEstimated', { count: p.age_years })}</span>
        <span className="sr-only">{t('app.ageEstimatedSpoken', { count: p.age_years })}</span>
      </>
    ) : (
      t('app.ageShort', { count: p.age_years })
    )
  )
}

export function PatientRow({ patient: p, similar = false }: { patient: RecentPatient; similar?: boolean }) {
  const { t } = useTranslation()
  return (
    <Link
      to={`/patients/${p.patient_id}`}
      className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Avatar id={p.patient_id} name={p.full_name} className="size-10 rounded-full text-sm" />
      <span className="min-w-0">
        <span className="block font-bold">{p.full_name}</span>
        <span className="block text-sm tabular-nums text-muted-foreground"><AgeShort patient={p} /> · {t(SEX_KEY[p.sex])} · {p.local_clinic_id}</span>
        {similar && (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-next/20 px-2 py-0.5 text-xs font-semibold text-foreground">
            <TriangleAlert aria-hidden="true" className="size-3.5" />
            {t('patient.similarName')}
          </span>
        )}
      </span>
    </Link>
  )
}
