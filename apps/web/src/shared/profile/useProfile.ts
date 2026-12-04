import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { usePatientContext, withPatientContext } from '@/shared/context/patientContext'

export function useProfile(patientId: string) {
  const { patientId: ctxPatient, contextEpoch, seq } = usePatientContext()
  return useQuery({
    queryKey: ['patient', patientId, seq, 'profile'],
    // Never fetch until the server context points at this patient.
    enabled: ctxPatient === patientId && contextEpoch !== null,
    retry: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false, // each read is an audited PHI read
    queryFn: () =>
      withPatientContext(async (signal) => {
        const { data, error, response } = await api.GET('/patients/{id}/profile', {
          params: { path: { id: patientId }, header: { 'X-Context-Epoch': '' } }, // middleware overrides the placeholder
          signal,
        })
        if (error || !data) throw Object.assign(new Error('Profile request failed'), { status: response.status, code: (error as { code?: string } | undefined)?.code })
        return data
      }),
  })
}
