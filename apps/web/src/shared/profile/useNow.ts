import { useEffect, useState } from 'react'

const TICK_MS = 30_000

// Relative times ("5 minutes ago") must keep ageing while the screen stays open.
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), TICK_MS)
    return () => clearInterval(id)
  }, [])
  return now
}
