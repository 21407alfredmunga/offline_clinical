import { useTranslation } from 'react-i18next'
import { useNodeHealth } from './useNodeHealth'

// Quiet always-on status; the full banner only speaks up for problems. Nothing until the first answer.
// `silent` hides it from assistive tech: the rail copy is the one live region on desktop.
// `short` words the healthy state as "Clinic node OK"; `rail` is the stacked one-word form for the 72px icon rail.
export function StatusIndicator({ detailed = false, short = false, rail = false, silent = false }: { detailed?: boolean; short?: boolean; rail?: boolean; silent?: boolean }) {
  const { t } = useTranslation()
  const health = useNodeHealth()
  if (!health) return null
  const state = !health.reachable ? 'unreachable' : health.readOnly || health.degraded ? 'attention' : !health.hubReachable ? 'offline' : 'online'
  const dot = { unreachable: 'bg-destructive', attention: 'bg-warn-text', offline: 'bg-warn-text', online: 'bg-ok' }[state]
  const full = { unreachable: t('node.unreachableShort'), attention: t('node.attentionShort'), offline: t('node.offlineShort'), online: t(short ? 'node.okShort' : detailed ? 'node.onlineDetail' : 'node.online') }[state]
  const label = state === 'online' ? t('node.onlineLabel') : rail ? full : undefined
  return (
    <p {...(silent ? { 'aria-hidden': true } : { role: 'status', 'aria-label': label })} className={`flex items-center gap-2 font-semibold text-muted-foreground ${rail ? 'flex-col gap-1 text-center text-xs leading-tight' : 'text-xs'}`}>
      <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${dot}`} />
      {rail ? <span aria-hidden="true">{t(`node.rail.${state}`)}</span> : full}
    </p>
  )
}
