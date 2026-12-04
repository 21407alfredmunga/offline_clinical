import { useCallback, useSyncExternalStore } from 'react'

// jsdom has no matchMedia; treat as "no match".
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const m = window.matchMedia?.(query)
      m?.addEventListener('change', cb)
      return () => m?.removeEventListener('change', cb)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false)
}

export const PHONE = '(max-width: 767px)'
export const TABLET = '(min-width: 768px) and (max-width: 1023px)'
export const WIDE = '(min-width: 1024px)'
