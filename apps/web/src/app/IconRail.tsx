import { Activity, ChartColumn, Lock, ClipboardList, FileSignature, FileText, Hourglass, ListOrdered, LogOut, PackageCheck, Pill, ScrollText, Search, Server, Siren, TestTube, UserCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useNavigate } from 'react-router'
import { StatusIndicator } from '@/shared/node/StatusIndicator'
import { useRecentPatients } from '@/shared/profile/recentPatients'
import { lock } from '@/shared/session/session'
import { initials } from './ShellControls'
import { canOpenPatients, navFor, roleLabel } from './workspaces'
import type { RailProps } from './Rail'

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const tile = `flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-center text-xs font-semibold leading-tight hover:bg-accent-tint ${focus}`
const active = 'bg-accent-tint text-primary'
const NAV_ICONS: Record<string, LucideIcon> = {
  'acuity-queue': ListOrdered,
  triage: Activity,
  'emergency-checklists': Siren,
  emar: Pill,
  assessment: ClipboardList,
  'order-review': FileSignature,
  'diagnostic-reports': FileText,
  'prescription-queue': ScrollText,
  dispensing: PackageCheck,
  specimens: TestTube,
  'pending-results': Hourglass,
  'node-health': Server,
  'county-reports': ChartColumn,
}
const current = 'aria-[current=page]:bg-accent-tint aria-[current=page]:text-primary aria-[current=page]:outline-2 aria-[current=page]:-outline-offset-2 aria-[current=page]:outline-primary'

// 768–1023px: every rail function stays, as icon + short visible label (names and tooltips stay full).
// shortcut: Session has no synthetic flag, so this reads the display-name suffix; switch to a session field when the contract adds one.
const SYNTHETIC = /\s*\(synthetic\)\s*$/i

export function IconRail({ session, solo, onToggleSolo, onSignOut }: RailProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const recents = useRecentPatients()
  const [menu, setMenu] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const name = `${session.display_name} — ${roleLabel(session)}`
  const synthetic = SYNTHETIC.test(session.display_name)
  return (
    <aside className="sticky top-0 flex h-screen flex-col items-center gap-2 overflow-y-auto overflow-x-hidden border-r border-border bg-rail px-1 py-3">
      <Link to="/" aria-label={t('app.name')} title={t('app.name')} className={`grid size-11 place-items-center rounded-xl ${focus}`}>
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-[10px] bg-primary font-black text-primary-foreground">CE</span>
      </Link>
      {canOpenPatients(session) && (
        <button type="button" aria-label={t('patient.findPatient')} title={t('patient.findPatient')} className={`${tile} bg-page`} onClick={() => navigate('/', { state: { focusSearch: true } })}>
          <Search aria-hidden="true" className="size-5" />
          <span aria-hidden="true">{t('rail.find')}</span>
        </button>
      )}
      {canOpenPatients(session) && recents.length > 0 && (
        <div className="grid w-full gap-1 border-t border-border pt-2">
          <h2 className="text-center text-xs font-bold uppercase tracking-wider text-muted-foreground">{t('rail.recent')}</h2>
          <ul aria-label={t('app.recentPatients')} className="grid gap-1">
            {recents.map((p) => (
              <li key={p.patient_id}>
                <NavLink to={`/patients/${p.patient_id}`} aria-label={`${p.full_name}, ${p.local_clinic_id}`} title={`${p.full_name}, ${p.local_clinic_id}`} className={`${tile} ${current}`}>
                  <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-accent-tint text-sm font-extrabold text-primary">{initials(p.full_name)}</span>
                  <span aria-hidden="true" translate="no" className="tabular-nums">{p.local_clinic_id.slice(-4)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
      <nav aria-label={t('app.workspace')} className="grid w-full gap-1 border-t border-border pt-2">
        {navFor(session).map((i) => {
          const Icon = NAV_ICONS[i.id] ?? ClipboardList
          return (
            <NavLink key={i.id} to={i.path} aria-label={t(i.labelKey)} title={t(i.labelKey)} className={`${tile} ${current}`}>
              <Icon aria-hidden="true" className="size-5" />
              <span aria-hidden="true">{t(`rail.nav.${i.id}`)}</span>
            </NavLink>
          )
        })}
      </nav>
      <div className="mt-auto grid w-full justify-items-center gap-1" onKeyDown={(e) => { if (e.key === 'Escape') setMenu(false) }}>
        <StatusIndicator rail />
        <button type="button" aria-pressed={solo} aria-label={t('app.soloShift')} title={t('app.soloShift')} className={`${tile} ${solo ? `${active} outline-2 -outline-offset-2 outline-primary` : ''}`} onClick={onToggleSolo}>
          <UserCheck aria-hidden="true" className="size-5" />
          <span aria-hidden="true">{t('rail.solo')}</span>
          {solo && <span aria-hidden="true" className="rounded-full bg-primary px-1.5 text-primary-foreground">{t('rail.on')}</span>}
        </button>
        <button type="button" aria-label={t('app.lock')} title={t('app.lock')} className={tile} onClick={() => void lock('manual')}>
          <Lock aria-hidden="true" className="size-5" />
          <span aria-hidden="true">{t('rail.lock')}</span>
        </button>
        {menu && (
          <button type="button" id="user-menu" aria-label={t('app.signOut')} title={t('app.signOut')} className={`${tile} border border-border bg-card`} onClick={() => { toggle.current?.focus(); setMenu(false); onSignOut() }}>
            <LogOut aria-hidden="true" className="size-5" />
            <span aria-hidden="true">{t('app.signOut')}</span>
          </button>
        )}
        <button ref={toggle} type="button" aria-label={name} title={name} aria-expanded={menu} aria-controls="user-menu" onClick={() => setMenu((m) => !m)} className={tile}>
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground">{initials(session.display_name)}</span>
          {synthetic && <span aria-hidden="true">{t('rail.synthetic')}</span>}
        </button>
      </div>
    </aside>
  )
}
