import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/app/queryClient'
import { NodeStatusBanner } from '@/shared/node/NodeStatusBanner'
import { LockScreen } from './LockScreen'
import { LoginPage } from './LoginPage'
import { useSession } from './session'
import { useIdleLock } from './useIdleLock'

// Children are unmounted (not hidden) unless the session is active, so PHI leaves the DOM.
export function SessionGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { status } = useSession()
  useIdleLock()
  if (status === 'loading') return <main><p role="status">{t('app.starting')}</p></main>
  if (status === 'signed_out') return (
      <>
        <QueryClientProvider client={queryClient}><NodeStatusBanner /></QueryClientProvider>
        <LoginPage />
      </>
    )
  if (status === 'locked') return (
      <>
        <QueryClientProvider client={queryClient}><NodeStatusBanner /></QueryClientProvider>
        <LockScreen />
      </>
    )
  return <>{children}</>
}
