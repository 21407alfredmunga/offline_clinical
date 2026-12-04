import { ChevronRight } from 'lucide-react'
import { Link, createBrowserRouter, useParams, type RouteObject } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/shared/session/session'
import { PatientPage } from '@/shared/profile/PatientPage'
import { PatientSearch } from '@/shared/profile/PatientSearch'
import { AppShell } from './AppShell'
import { NAV_ITEMS, canOpenPatients, navFor, roleLabel, type NavItem } from './workspaces'

function NotAvailable() {
  const { t } = useTranslation()
  return <p>{t('app.notAvailableRole')}</p>
}

function Landing() {
  const { t } = useTranslation()
  const { session } = useSession()
  const items = session ? navFor(session) : []
  const patients = !!session && canOpenPatients(session)
  return (
    <section>
      <h1 className="text-2xl font-semibold">{session ? t('app.landingTitle', { role: roleLabel(session) }) : t('app.workspace')}</h1>
      {patients ? (
        <PatientSearch />
      ) : items.length === 0 ? (
        <p>{t('app.notAvailableRole')}</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {items.map((i) => (
            <li key={i.id}>
              <Link to={i.path} className="flex min-h-14 items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 text-base font-medium shadow-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                <span>{t(i.labelKey)}</span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// Route-level guard: ungranted paths render nothing but the generic message.
function NavPage({ item }: { item: NavItem }) {
  const { t } = useTranslation()
  const { session } = useSession()
  if (!session || !navFor(session).some((i) => i.id === item.id)) return <p>{t('app.notAvailableRole')}</p>
  return (
    <section>
      <h1 className="text-xl font-semibold">{t(item.labelKey)}</h1>
      <p>{t('app.comingPhase', { phase: item.phase })}</p>
    </section>
  )
}

function PatientRoute() {
  const { t } = useTranslation()
  const { session } = useSession()
  const { patientId } = useParams()
  if (!session || !canOpenPatients(session)) return <p>{t('app.notAvailableRole')}</p>
  return <PatientPage key={patientId} /> // fresh state per open
}

export const appRoutes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { index: true, element: <Landing /> },
      { path: 'patients/:patientId', element: <PatientRoute /> },
      ...NAV_ITEMS.map((item) => ({ path: item.path.slice(1), element: <NavPage item={item} /> })),
      { path: '*', element: <NotAvailable /> },
    ],
  },
]

export const createAppRouter = () => createBrowserRouter(appRoutes)
