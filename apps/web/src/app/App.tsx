import { useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { SessionGate } from '@/shared/session/SessionGate'
import { queryClient } from './queryClient'
import { createAppRouter } from './router'

// Every mount (sign-in, unlock, reload) starts at "/": reset the URL first, or the browser router would reopen the previous patient.
function ActiveApp() {
  const [router] = useState(() => {
    window.history.replaceState(null, '', '/')
    return createAppRouter()
  })
  return <RouterProvider router={router} />
}

export function App() {
  return (
    <SessionGate>
      <QueryClientProvider client={queryClient}>
        <ActiveApp />
      </QueryClientProvider>
    </SessionGate>
  )
}
