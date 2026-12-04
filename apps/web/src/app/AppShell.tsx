import { useState } from 'react'
import { Outlet } from 'react-router'
import { setWorkspaceMode, useSession } from '@/shared/session/session'
import { toUserMessage } from '@/shared/api/problem'
import { NodeStatusBanner } from '@/shared/node/NodeStatusBanner'
import { StatusIndicator } from '@/shared/node/StatusIndicator'
import { PHONE, TABLET, useMediaQuery } from '@/lib/useMediaQuery'
import { PhoneTabBar } from './PhoneTabBar'
import { IconRail } from './IconRail'
import { Rail } from './Rail'
import { SignOutDialog } from './SignOutDialog'

export function AppShell() {
  const { session } = useSession()
  const compact = useMediaQuery(PHONE)
  const icons = useMediaQuery(TABLET)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  if (!session) return null
  const solo = session.workspace_mode === 'solo_shift'

  const toggle = () =>
    setWorkspaceMode(solo ? 'role' : 'solo_shift').then(
      () => setError(null),
      (e: { status?: number }) => setError(toUserMessage({ status: e.status ?? 0 })),
    )
  const props = { session, solo, onToggleSolo: toggle, onSignOut: () => setConfirming(true) }

  return (
    <div className={compact ? 'min-h-screen' : `grid min-h-screen ${icons ? 'grid-cols-[4.5rem_1fr]' : 'grid-cols-[15.5rem_1fr]'}`}>
      {icons ? <IconRail {...props} /> : !compact && <Rail {...props} />}
      <div className="min-w-0">
        <NodeStatusBanner />
        {compact && <div className="flex justify-end px-4 pt-2"><StatusIndicator /></div>}
        <main className={`p-4 ${compact ? 'pb-[calc(4rem+env(safe-area-inset-bottom))]' : ''}`}>
          {error && <p role="alert" className="mb-3 text-sm">{error}</p>}
          <Outlet />
        </main>
      </div>
      {compact && <PhoneTabBar {...props} />}
      {confirming && <SignOutDialog name={session.display_name} onClose={() => setConfirming(false)} />}
    </div>
  )
}
