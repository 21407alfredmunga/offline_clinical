import { useEffect } from 'react'
import { lock, useSession } from './session'

// shortcut: the 5-minute default is a placeholder; replace it when DECISIONS.md sets the release value.
export const IDLE_LOCK_MS = Number(import.meta.env.VITE_IDLE_LOCK_MS ?? 300000)

const ACTIVITY = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const

export function useIdleLock(): void {
  const { status } = useSession()
  useEffect(() => {
    if (status !== 'active') return
    let lastActivity = Date.now()
    let timer = setTimeout(() => void lock('idle'), IDLE_LOCK_MS)
    const reset = () => {
      lastActivity = Date.now()
      clearTimeout(timer)
      timer = setTimeout(() => void lock('idle'), IDLE_LOCK_MS)
    }
    // A sleeping tablet freezes timers; on wake, lock if the idle window already passed.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastActivity >= IDLE_LOCK_MS) void lock('idle')
    }
    for (const e of ACTIVITY) window.addEventListener(e, reset, { passive: true })
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      for (const e of ACTIVITY) window.removeEventListener(e, reset)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [status])
}
