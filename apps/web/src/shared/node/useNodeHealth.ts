import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'

export type NodeHealthState =
  | { reachable: false }
  | { reachable: true; degraded: boolean; hubReachable: boolean; lastHubSyncAt: string | null; readOnly: boolean }

// Not patient-bound: outside ['patient'], so a patient switch never clears it.
// null until the first answer, so the banner never flashes "unreachable" on load.
export function useNodeHealth(): NodeHealthState | null {
  const { data, isError } = useQuery({
    queryKey: ['node-health'],
    refetchInterval: 15_000,
    retry: false,
    networkMode: 'always', // device-offline must error, not pause, or downtime would never show
    queryFn: async () => {
      const { data } = await api.GET('/health')
      if (!data) throw new Error('node health unavailable')
      return data
    },
  })
  // A failed refetch keeps the last data, so isError must win.
  if (isError) return { reachable: false }
  return data
    ? { reachable: true, degraded: data.node === 'degraded', hubReachable: data.hub_reachable, lastHubSyncAt: data.last_hub_sync_at, readOnly: data.read_only }
    : null
}

// True only once the node has been seen failing; null/unknown health is not downtime.
export const useDowntime = () => useNodeHealth()?.reachable === false
