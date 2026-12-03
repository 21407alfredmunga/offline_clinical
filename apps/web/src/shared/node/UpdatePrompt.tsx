import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { btn } from '@/lib/ui'

// The plugin reloads every tab when any tab activates the new worker; only reload in the tab where Reload was clicked.
// A reload would drop the open patient and any unsaved form, so it must be an explicit choice per tab.
export function UpdatePrompt() {
  const { t } = useTranslation()
  const clicked = useRef(false)
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onNeedReload: () => { if (clicked.current) location.reload() },
    onRegisteredSW: (_url, r) => { registration.current = r },
  })
  if (!needRefresh) return null
  const reload = () => {
    clicked.current = true
    // Another tab already activated the new worker: no `controlling` event will come here.
    if (!registration.current?.waiting) return location.reload()
    void updateServiceWorker()
  }
  return (
    <div role="status" className="flex items-center gap-3 border-b border-border px-4 py-2 text-sm">
      <span>{t('node.updateAvailable')}</span>
      <button type="button" className={btn} onClick={reload}>{t('node.reload')}</button>
    </div>
  )
}
