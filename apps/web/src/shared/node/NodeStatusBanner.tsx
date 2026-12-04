import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleAlert, Info } from 'lucide-react'
import { btn } from '@/lib/ui'
import { relativeTime } from '@/shared/profile/formatFact'
import { DowntimeNotice } from './DowntimeNotice'
import { useNodeHealth } from './useNodeHealth'

type Tone = 'info' | 'warning' | 'danger'
type Line = { text: string; Icon: typeof CircleAlert; alert: boolean; tone: Tone }

const TONE: Record<Tone, string> = {
  info: 'bg-accent-tint',
  warning: 'bg-warn-bg text-warn-text font-semibold',
  danger: 'bg-danger-bg text-base font-bold text-destructive',
}

export function NodeStatusBanner() {
  const { t } = useTranslation()
  const health = useNodeHealth()
  const [helpOpen, setHelpOpen] = useState(false)
  const reachable = health?.reachable === true
  // A dialog opened in one outage must not reopen by itself in the next.
  if (reachable && helpOpen) setHelpOpen(false)
  if (!health) return null

  const lines: Line[] = []
  if (!health.reachable) {
    lines.push({ text: t('node.unreachable'), Icon: CircleAlert, alert: true, tone: 'danger' })
  } else {
    if (health.readOnly) lines.push({ text: t('node.readOnly'), Icon: CircleAlert, alert: true, tone: 'warning' })
    if (health.degraded) lines.push({ text: t('node.degraded'), Icon: CircleAlert, alert: true, tone: 'warning' })
    if (!health.hubReachable) {
      const time = health.lastHubSyncAt ? relativeTime(health.lastHubSyncAt, new Date()) : t('node.never')
      lines.push({ text: t('node.hubDown', { time }), Icon: Info, alert: false, tone: 'info' })
    }
  }

  if (!lines.length) return null
  return (
    <div className="border-b border-border">
      {lines.map(({ text, Icon, alert, tone }) => (
        <div key={text} className={`flex flex-wrap items-center gap-2 px-4 py-2 text-sm ${TONE[tone]}`}>
          <p role={alert ? 'alert' : 'status'} className="flex items-center gap-2">
            <Icon aria-hidden="true" className="size-5 shrink-0" />
            <span>{text}</span>
          </p>
          {!health.reachable && (
            <button type="button" className={btn} onClick={() => setHelpOpen(true)}>{t('node.whatToDo')}</button>
          )}
        </div>
      ))}
      {helpOpen && !health.reachable && <DowntimeNotice onClose={() => setHelpOpen(false)} />}
    </div>
  )
}
