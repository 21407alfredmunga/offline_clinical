import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { api } from '@/shared/api/client'
import { toUserMessage } from '@/shared/api/problem'
import { card } from '@/lib/ui'
import { useNodeHealth } from '@/shared/node/useNodeHealth'
import { PatientRow, similarPatientIds } from './PatientRow'
import { useRecentPatients } from './recentPatients'
import { registerReset } from '@/shared/context/patientContext'

const DEBOUNCE_MS = 300

// Search results carry only birth_date; whole years on the local calendar date. Null when unknown, unparseable or in the future.
function ageFrom(birth: string | null, precision: string): number | null {
  const m = birth && precision !== 'unknown' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth) : null
  if (!m) return null
  const now = new Date()
  const years = now.getFullYear() - +m[1] - (now.getMonth() + 1 < +m[2] || (now.getMonth() + 1 === +m[2] && now.getDate() < +m[3]) ? 1 : 0)
  return years < 0 ? null : years
}

export function PatientSearch() {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const health = useNodeHealth()
  const recents = useRecentPatients()
  const input = useRef<HTMLInputElement>(null)
  const location = useLocation()

  // Focus on mount, and again when the shell's Find patient re-navigates here (new location key, PHI-free).
  useEffect(() => { input.current?.focus() }, [location.key])

  useEffect(() => registerReset(() => { setText(''); setQuery('') }), [])
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [text])

  const results = useQuery({
    queryKey: ['patient-search', query],
    enabled: query.length >= 1,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.POST('/patients/search', { body: { query, limit: 20 }, signal })
      if (!data) throw Object.assign(new Error('Search failed'), { status: response.status, code: (error as { code?: string } | undefined)?.code })
      return data.items
    },
  })

  const items = query ? results.data : undefined
  const similarResults = similarPatientIds(items ?? [])
  const similarRecents = similarPatientIds(recents)
  const unreachable = health?.reachable === false

  return (
    <>
      <div className={`${card} mt-4`}>
        <h2 className="text-lg font-semibold"><label htmlFor="patient-search">{t('patient.findPatient')}</label></h2>
        <input
          id="patient-search"
          ref={input}
          type="search"
          autoComplete="off"
          maxLength={100}
          disabled={unreachable}
          placeholder={t('patient.searchPlaceholder')}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-2 min-h-12 w-full rounded-xl border border-input bg-card px-3 text-base focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
        />
        {unreachable && <p role="status" className="mt-2 font-medium">{t('patient.searchUnavailable')}</p>}
        {results.error && query && (
          <p role="alert" className="mt-2">{toUserMessage({ status: (results.error as { status?: number }).status ?? 503 })}</p>
        )}
        {items && items.length === 0 && <p className="mt-2">{t('patient.noMatches')}</p>}
        {items && items.length > 0 && (
          <ul className="mt-3 grid gap-2">
            {items.map((p) => (
              <li key={p.patient_id}>
                <PatientRow
                  patient={{ patient_id: p.patient_id, full_name: p.full_name, age_years: ageFrom(p.birth_date, p.birth_date_precision), birth_date_precision: p.birth_date_precision, sex: p.sex, local_clinic_id: p.local_clinic_id }}
                  similar={similarResults.has(p.patient_id)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {recents.length > 0 && !text && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">{t('app.recentPatients')}</h2>
          <ul className="mt-2 grid gap-2">
            {recents.map((p) => (
              <li key={p.patient_id}><PatientRow patient={p} similar={similarRecents.has(p.patient_id)} /></li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
