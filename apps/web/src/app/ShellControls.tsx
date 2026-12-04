import { Check, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { btn } from '@/lib/ui'
import { lock } from '@/shared/session/session'

export function SoloShiftToggle({ solo, onToggle }: { solo: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" className={`${btn} gap-1.5 ${solo ? 'bg-accent-tint font-semibold text-primary' : ''}`} aria-pressed={solo} onClick={onToggle}>
      {solo && <Check aria-hidden="true" className="size-4" />}
      {t('app.soloShift')}
      {solo && <span aria-hidden="true">{' '}{t('app.on')}</span>}
    </button>
  )
}

export function LockButton() {
  const { t } = useTranslation()
  return (
    <button type="button" className={`${btn} gap-2`} onClick={() => void lock('manual')}>
      <Lock aria-hidden="true" className="size-4" />
      {t('app.lock')}
    </button>
  )
}

export const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('')
