import type { ReactNode } from 'react'

export type BadgeTone = 'danger' | 'warning' | 'neutral' | 'muted' | 'ok'

const TONES: Record<BadgeTone, string> = {
  danger: 'bg-danger-bg text-destructive',
  warning: 'bg-warn-bg text-warn-text',
  neutral: 'bg-neutral-bg text-foreground',
  muted: 'border border-input bg-card text-muted-foreground',
  ok: 'border border-ok bg-card text-ok',
}

// Always carries text, so state never relies on colour alone.
export function StatusBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-[4px] px-2 py-1 text-xs font-extrabold uppercase tracking-wide ${TONES[tone]}`}>
      {children}
    </span>
  )
}
