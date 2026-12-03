import { ChevronUp, Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useNavigate } from 'react-router'
import { btn } from '@/lib/ui'
import { StatusIndicator } from '@/shared/node/StatusIndicator'
import { AgeShort } from '@/shared/profile/PatientRow'
import { useRecentPatients } from '@/shared/profile/recentPatients'
import type { Session } from '@/shared/session/session'
import { LockButton, SoloShiftToggle, initials } from './ShellControls'
import { canOpenPatients, navFor, roleLabel } from './workspaces'

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const label = 'mt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground'

export type RailProps = { session: Session; solo: boolean; onToggleSolo: () => void; onSignOut: () => void }

function Recents() {
  const { t } = useTranslation()
  const recents = useRecentPatients()
  if (recents.length === 0) return null
  return (
    <>
      <h2 className={label}>{t('app.recent')}</h2>
      <ul className="grid gap-1">
        {recents.map((p) => (
          <li key={p.patient_id}>
            <NavLink
              to={`/patients/${p.patient_id}`}
              className={`flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-1.5 aria-[current=page]:bg-accent-tint aria-[current=page]:outline-2 aria-[current=page]:-outline-offset-2 aria-[current=page]:outline-primary hover:bg-accent-tint ${focus}`}
            >
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-tint text-sm font-extrabold text-primary">{initials(p.full_name)}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{p.full_name}</span>
                <span className="block text-xs tabular-nums text-muted-foreground">
                  <AgeShort patient={p} /> · {t(`app.sexShort.${p.sex}`)} · {p.local_clinic_id}
                </span>
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </>
  )
}

export function Rail({ session, solo, onToggleSolo, onSignOut }: RailProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null) // focus anchor: the dialog hands focus back here
  return (
    <aside className="sticky min-w-0 [&>*]:w-full [&>*]:min-w-0 top-0 flex h-screen flex-col gap-3 overflow-x-hidden overflow-y-auto border-r border-border bg-rail p-4">
      <Link to="/" className={`flex items-center gap-2.5 rounded-xl text-lg font-extrabold ${focus}`}>
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-[10px] bg-primary font-black text-primary-foreground">CE</span>
        {t('app.name')}
      </Link>
      {canOpenPatients(session) && (
        <button type="button" className={`${btn} w-full min-w-0 justify-start gap-2 bg-page`} onClick={() => navigate('/', { state: { focusSearch: true } })}>
          <Search aria-hidden="true" className="size-4" />
          {t('patient.findPatient')}
        </button>
      )}
      {canOpenPatients(session) && <Recents />}
      <h2 className={label}>{t('app.workspace')}</h2>
      <nav aria-label={t('app.workspace')} className="grid gap-1">
        {navFor(session).map((i) => (
          <NavLink
            key={i.id}
            to={i.path}
            className={`flex min-h-11 items-center rounded-xl px-2.5 text-sm font-semibold hover:bg-accent-tint aria-[current=page]:bg-accent-tint aria-[current=page]:text-primary ${focus}`}
          >
            {t(i.labelKey)}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto grid w-full min-w-0 gap-2" onKeyDown={(e) => { if (e.key === 'Escape') setMenu(false) }}>
        <div className="px-2"><StatusIndicator /></div>
        <SoloShiftToggle solo={solo} onToggle={onToggleSolo} />
        <LockButton />
        {menu && (
          <div id="user-menu" className="w-full">
            <button type="button" className={`${btn} w-full`} onClick={() => { toggle.current?.focus(); setMenu(false); onSignOut() }}>{t('app.signOut')}</button>
          </div>
        )}
        <button
          ref={toggle}
          type="button"
          aria-expanded={menu}
          aria-controls="user-menu"
          onClick={() => setMenu((m) => !m)}
          className={`flex min-h-12 w-full min-w-0 items-center gap-3 rounded-xl px-2 text-left hover:bg-accent-tint ${focus}`}
        >
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground">{initials(session.display_name)}</span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-sm font-bold leading-tight">{session.display_name}</span>
            <span className="block break-words text-xs text-muted-foreground">{roleLabel(session)}</span>
          </span>
          <ChevronUp aria-hidden="true" className="size-4 shrink-0" />
        </button>
      </div>
    </aside>
  )
}
