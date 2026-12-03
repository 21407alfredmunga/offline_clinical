import { useTranslation } from 'react-i18next'
import { ModalDialog } from '@/app/ModalDialog'
import { btnPrimary } from '@/lib/ui'

export function DowntimeNotice({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const steps = t('node.downtimeSteps', { returnObjects: true }) as string[]
  return (
    <ModalDialog label={t('node.downtimeTitle')} onClose={onClose} className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-[20px]">
      <h2 className="text-lg font-semibold">{t('node.downtimeTitle')}</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        {steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className="mt-3 text-sm text-muted-foreground">{t('node.downtimeAuto')}</p>
      <div className="mt-4 flex justify-end">
        <button type="button" className={btnPrimary} onClick={onClose}>{t('node.close')}</button>
      </div>
    </ModalDialog>
  )
}
