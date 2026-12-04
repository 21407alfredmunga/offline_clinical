import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { CircleAlert } from 'lucide-react'
import { StaleContextError, switchPatient, usePatientContext } from '@/shared/context/patientContext'
import { toUserMessage } from '@/shared/api/problem'
import { btn } from '@/lib/ui'
import { useDowntime } from '@/shared/node/useNodeHealth'
import { useSession } from '@/shared/session/session'
import { useTranslation } from 'react-i18next'
import { useProfile } from './useProfile'
import { formatStamp } from './formatFact'
import { PHONE, useMediaQuery } from '@/lib/useMediaQuery'
import { ContextDrawer } from './ContextDrawer'
import { PhonePatient } from './PhonePatient'
import { PatientStoryboard } from './PatientStoryboard'
import { ChartOverview } from './ChartOverview'
import { addRecent } from './recentPatients'

type Failure = { status: number; code?: string }
// Errors without a status are network failures.
const asFailure = (e: unknown): Failure => {
  const f = (e ?? {}) as Partial<Failure>
  return { status: f.status ?? 503, code: f.code }
}

export function PatientPage() {
  const { patientId = '' } = useParams()
  const [switchError, setSwitchError] = useState<Failure | null>(null)
  const [retriedFor, setRetriedFor] = useState<string | null>(null)
  const retrying = useRef<string | null>(null)
  const profile = useProfile(patientId)
  const { t } = useTranslation()
  const { session } = useSession()
  const compact = useMediaQuery(PHONE)
  const down = useDowntime()

  const open = useCallback(
    () =>
      switchPatient(patientId)
        .then(() => setSwitchError(null))
        .catch((e: unknown) => {
          if (!(e instanceof StaleContextError)) setSwitchError(asFailure(e))
        }),
    [patientId],
  )
  const { patientId: ctxPatient } = usePatientContext()
  useEffect(() => void open(), [open])
  // Drift to a different patient re-opens the URL's; a null context is a deliberate clear and stays cleared.
  useEffect(() => {
    if (ctxPatient !== null && ctxPatient !== patientId) void open()
  }, [open, ctxPatient, patientId])

  // A network failure on refetch (no HTTP status) never replaces details that are already loaded.
  const failure = switchError ?? (profile.error && !(profile.data && asFailure(profile.error).status === 503) && !(profile.error instanceof StaleContextError) ? asFailure(profile.error) : null)
  const stale = failure?.code === 'stale_context'
  // On stale_context, re-switch once for the current patient; the new seq makes a fresh query.
  useEffect(() => {
    if (!stale || retrying.current === patientId) return
    retrying.current = patientId
    void open().finally(() => setRetriedFor(patientId))
  }, [stale, patientId, open])

  // Retry once when the node comes back; a failed refetch while it was down would otherwise stay failed.
  const { isError, refetch } = profile
  const wasDown = useRef(false)
  useEffect(() => {
    if (wasDown.current && !down && isError) void refetch()
    wasDown.current = down
  }, [down, isError, refetch])

  const loaded = profile.data
  useEffect(() => {
    if (loaded) addRecent(loaded)
  }, [loaded])

  // Already-loaded details stay visible during downtime; only a missing profile shows the error.
  if (failure && !(down && profile.data) && !(stale && retriedFor !== patientId)) {
    return (
      <div role="alert">
        <p>{toUserMessage(failure)}</p>
        <button
          type="button"
          onClick={() => {
            setSwitchError(null)
            void open()
          }}
          className={`mt-2 ${btn}`}
        >
          {t('patient.tryAgain')}
        </button>
      </div>
    )
  }
  if (!profile.data) return <p role="status">{t('patient.loading')}</p>
  const lastLoaded = formatStamp(new Date(profile.dataUpdatedAt).toISOString(), new Date())
  const notice = (down || profile.isRefetchError) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-accent-tint px-3 py-2 text-sm font-semibold tabular-nums">
          <p role="status" className="flex items-center gap-2">
            <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
            <span>{t(down ? 'node.lastLoaded' : 'node.refreshFailed', { time: lastLoaded })}</span>
          </p>
          {!down && <button type="button" className={btn} onClick={() => void profile.refetch()}>{t('patient.tryAgain')}</button>}
        </div>
  )
  if (!compact)
    return (
      <div className="grid overflow-hidden rounded-lg border border-border md:h-[calc(100dvh-2rem)] md:grid-cols-[20rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] lg:grid-cols-[21.25rem_minmax(0,1fr)]">
        <PatientStoryboard
          profile={profile.data}
          notice={notice}
          drawer={<ContextDrawer profile={profile.data} label={t('chart.recordDetails')} triggerClassName={`${btn} w-full justify-between`} />}
        />
        <div className="min-w-0 overflow-y-auto bg-page p-4">
          <ChartOverview profile={profile.data} session={session} />
        </div>
      </div>
    )
  return (
    <PhonePatient
      profile={profile.data}
      session={session}
      notice={notice}
      drawer={
        <ContextDrawer
          profile={profile.data}
          label={t('chart.recordDetails')}
          triggerClassName="flex min-h-12 w-full items-center justify-between px-4 text-left text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        />
      }
    />
  )
}
