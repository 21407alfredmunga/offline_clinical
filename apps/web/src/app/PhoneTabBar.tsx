import { Ellipsis, ListChecks, Search, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useNavigate } from 'react-router'
import { btn } from '@/lib/ui'
import type { Session } from '@/shared/session/session'
import { ModalDialog } from './ModalDialog'
import { LockButton, SoloShiftToggle } from './ShellControls'
import { canOpenPatients, navFor, type NavItem } from './workspaces'

const tab = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold leading-tight text-muted-foreground aria-[current=page]:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

const QUEUE_IDS: NavItem['id'][] = ['acuity-queue', 'prescription-queue']

type Props = { session: Session; solo: boolean; onToggleSolo: () => void; onSignOut: () => void }

export function PhoneTabBar({ session, solo, onToggleSolo, onSignOut }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [more, setMore] = useState(false)
  const items = navFor(session)
  const queue = items.find((i) => QUEUE_IDS.includes(i.id))
  const emergency = items.find((i) => i.id === 'emergency-checklists')
  const rest = items.filter((i) => i !== queue && i !== emergency)
  const linkTab = (item: typeof queue, Icon: LucideIcon, text: string) =>
    item && (
      <NavLink to={item.path} className={tab}>
        <Icon aria-hidden="true" className="size-5" />
        {text}
      </NavLink>
    )

  return (
    <>
      <nav aria-label={t('app.tabs.label')} className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-card">
        {canOpenPatients(session) && (
          <button type="button" className={tab} onClick={() => navigate('/', { state: { focusSearch: true } })}>
            <Search aria-hidden="true" className="size-5" />
            {t('app.tabs.patients')}
          </button>
        )}
        {linkTab(queue, ListChecks, t('app.tabs.queue'))}
        {linkTab(emergency, TriangleAlert, t('app.tabs.emergency'))}
        <button type="button" className={tab} aria-haspopup="dialog" onClick={() => setMore(true)}>
          <Ellipsis aria-hidden="true" className="size-5" />
          {t('app.tabs.more')}
        </button>
      </nav>
      {more && (
        <ModalDialog
          label={t('app.tabs.more')}
          onClose={() => setMore(false)}
          className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85vh] w-full max-w-none rounded-t-[20px]"
        >
          <ul className="grid gap-1">
            {rest.map((i) => (
              <li key={i.id}>
                <Link to={i.path} onClick={() => setMore(false)} className="flex min-h-12 items-center rounded-xl px-3 text-base font-semibold hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring">
                  {t(i.labelKey)}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid gap-2 border-t border-border pt-3">
            <SoloShiftToggle solo={solo} onToggle={onToggleSolo} />
            <LockButton />
            <button type="button" className={btn} onClick={() => { setMore(false); onSignOut() }}>{t('app.signOut')}</button>
          </div>
        </ModalDialog>
      )}
    </>
  )
}
