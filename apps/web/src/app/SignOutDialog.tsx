import { useTranslation } from 'react-i18next'
import { btn, btnPrimary } from '@/lib/ui'
import { signOut } from '@/shared/session/session'
import { ModalDialog } from './ModalDialog'

export function SignOutDialog({ name, onClose, messageKey = 'app.signOutConfirm' }: { name: string; onClose: () => void; messageKey?: 'app.signOutConfirm' | 'auth.signOutOther' }) {
  const { t } = useTranslation()
  return (
    <ModalDialog label={t('app.signOut')} onClose={onClose} className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-[20px]">
      <p className="text-base font-semibold">{t(messageKey, { name })}</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={btn} onClick={onClose}>{t('app.cancel')}</button>
        <button type="button" className={btnPrimary} onClick={() => void signOut()}>{t('app.signOut')}</button>
      </div>
    </ModalDialog>
  )
}
