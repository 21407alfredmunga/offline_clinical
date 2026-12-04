import { QueryClient } from '@tanstack/react-query'
import { registerReset } from '@/shared/context/patientContext'

// Memory only, no persister.
export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })

// Patient data must not outlive its observers.
queryClient.setQueryDefaults(['patient'], { gcTime: 0 })

registerReset(() => queryClient.removeQueries({ queryKey: ['patient'] }))
registerReset(() => queryClient.removeQueries({ queryKey: ['patient-search'] }))
