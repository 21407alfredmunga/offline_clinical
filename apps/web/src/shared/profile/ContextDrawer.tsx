import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { components } from '@/shared/api/schema'
import { registerReset } from '@/shared/context/patientContext'
import { btn } from '@/lib/ui'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { factLabel, formatStamp, isValidStamp } from './formatFact'

type PatientProfile = components['schemas']['PatientProfile']

const H = 'text-base font-semibold'
const SECTION = 'grid gap-1 border-b border-border p-4 last:border-b-0'
const DL = 'grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-[11rem_1fr] [&_dd]:tabular-nums'

function Stamp({ iso, empty, now }: { iso: string | null; empty: 'never' | 'timeUnknown'; now: Date }) {
  const { t } = useTranslation()
  if (iso === null) return <span>{t(`drawer.${empty}`)}</span>
  if (!isValidStamp(iso)) return <span>{t('time.unknown')}</span>
  return (
    <time dateTime={iso} title={iso} translate="no">{formatStamp(iso, now)}</time>
  )
}

function Details({ profile: p, now }: { profile: PatientProfile; now: Date }) {
  const { t } = useTranslation()
  const f = p.freshness
  return (
    <div className="overflow-hidden rounded-[8px] border border-border bg-card text-sm">
      <section className={SECTION}>
        <h3 className={H}>{t('drawer.identity')}</h3>
        {p.identity_aliases.length === 0 && <p>{t('drawer.noAliases')}</p>}
        <ul>
          {p.identity_aliases.map((a, i) => (
            <li key={i}>
              <span>{t('drawer.alias', { system: a.system })}</span>{' '}
              <span translate="no">{a.value}</span> — <span>{t(`drawer.reconciliation.${a.reconciliation_status}`)}</span>
            </li>
          ))}
        </ul>
        {p.external_referral_ids.length === 0 ? (
          <p>{t('drawer.noReferralIds')}</p>
        ) : (
          <p>
            {t('drawer.referralIds')}:{' '}
            {p.external_referral_ids.map((id, i) => (
              <span key={i} translate="no">{i > 0 && ', '}{id}</span>
            ))}
          </p>
        )}
      </section>

      <section className={SECTION}>
        <h3 className={H}>{t('drawer.allergies')}</h3>
        <p>{t('drawer.listStatus', { status: t(`drawer.status.${p.allergies.list_status}`) })}</p>
        {p.allergies.flags.length === 0 && <p>{t('drawer.noAllergyFlags')}</p>}
        <ul>
          {p.allergies.flags.map((a, i) => (
            <li key={i}>
              {t('drawer.withStatus', {
                item: t('fact.allergiesFlag', { substance: a.substance, criticality: t(`fact.criticality.${a.criticality}`) }),
                status: t(`drawer.status.${a.status}`),
              })}
            </li>
          ))}
        </ul>
      </section>

      <section className={SECTION}>
        <h3 className={H}>{t('drawer.pregnancyWeight')}</h3>
        <p>{factLabel('pregnancy', p.pregnancy, now)}</p>
        <p>{factLabel('weight', p.weight, now)}</p>
      </section>

      <section className={SECTION}>
        <h3 className={H}>{t('drawer.conditions')}</h3>
        {p.conditions.length === 0 && <p>{t('drawer.noConditions')}</p>}
        <ul>
          {p.conditions.map((c, i) => (
            <li key={i}>{t('drawer.withStatus', { item: c.display, status: t(`drawer.status.${c.status}`) })}</li>
          ))}
        </ul>
      </section>

      <section className={SECTION}>
        <h3 className={H}>{t('drawer.redFlags')}</h3>
        {p.red_flags.length === 0 && <p>{t('drawer.noRedFlags')}</p>}
        <ul>
          {p.red_flags.map((r, i) => (
            <li key={i}>
              <p className="font-bold">{r.display}</p>
              <p>{t('drawer.evidence', { text: r.evidence })}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={SECTION}>
        <h3 className={H}>{t('drawer.freshness')}</h3>
        <dl className={DL}>
          <dt>{t('drawer.localSaved')}</dt>
          <dd><Stamp iso={f.local_committed_at} empty="timeUnknown" now={now} /></dd>
          <dt>{t('drawer.hubSync')}</dt>
          <dd><Stamp iso={f.last_hub_sync_at} empty="never" now={now} /></dd>
        </dl>
        <p>{t('drawer.pendingCount', { count: f.outbox_pending_count })}</p>
        <p>{t('drawer.conflictCount', { count: f.sync_conflict_count })}</p>
        {f.clock_uncertain && (
          <p className="flex items-center gap-1 font-semibold">
            <AlertTriangle aria-hidden className="size-4" />
            {t('drawer.clockUncertain')}
          </p>
        )}
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer py-2 font-medium">{t('drawer.technical')}</summary>
          <p>{t('drawer.allergyRevision', { count: p.allergy_revision })}</p>
          <p>{p.encounter ? t('drawer.encounterLine', { id: p.encounter.encounter_id, version: p.encounter.version }) : t('patient.noEncounter')}</p>
        </details>
      </section>
    </div>
  )
}

// Native modal <dialog> as a right sheet (bottom sheet on small screens). Content mounts only while open.
export function ContextDrawer({ profile, now, label, triggerClassName = btn }: { profile: PatientProfile; now?: Date; label?: string; triggerClassName?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => registerReset(() => setOpen(false)), [])
  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <>
      <button ref={trigger} type="button" className={triggerClassName} onClick={() => setOpen(true)}>{label ?? t('drawer.open')}
        {label && <ChevronRight aria-hidden="true" className="size-4 shrink-0" />}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="context-drawer-title"
        onClose={() => {
          setOpen(false)
          trigger.current?.focus()
        }}
        className="fixed inset-y-0 left-auto right-0 m-0 h-full max-h-none w-[28rem] max-w-full overflow-y-auto bg-page p-4 text-foreground backdrop:bg-black/40 max-md:inset-x-0 max-md:bottom-0 max-md:top-auto max-md:h-auto max-md:max-h-[85vh] max-md:w-full max-md:rounded-t-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="context-drawer-title" className="text-lg font-semibold">{t('drawer.title')}</h2>
          <button type="button" className={btn} onClick={() => setOpen(false)}>{t('drawer.close')}</button>
        </div>
        {open && <Details profile={profile} now={now ?? new Date()} />}
      </dialog>
    </>
  )
}
