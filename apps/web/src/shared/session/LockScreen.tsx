import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/app/queryClient'
import { StatusIndicator } from '@/shared/node/StatusIndicator'
import { useTranslation } from 'react-i18next'
import { useState, type FormEvent } from 'react'
import { alertBox, input, label } from './authStyles'
import { AuthLayout } from './AuthLayout'
import { btnGhost, btnPrimary } from '@/lib/ui'
import { SignOutDialog } from '@/app/SignOutDialog'
import { authMessage, unlock, useSession } from './session'

// Renders no patient data.
export function LockScreen() {
  const { t } = useTranslation()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const name = useSession().session?.display_name

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const password = String(new FormData(form).get('password') ?? '')
    setBusy(true)
    setError(null)
    try {
      await unlock(password)
    } catch (err) {
      setError(authMessage(err))
      form.reset()
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout cardOnly>
        <h1 className="text-2xl font-semibold">{name ? t('auth.lockedAs', { name }) : t('auth.screenLocked')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('auth.lockedHint')}</p>
        <div className="mt-3"><QueryClientProvider client={queryClient}><StatusIndicator detailed /></QueryClientProvider></div>
        <form onSubmit={onSubmit} className="mt-4 grid gap-4">
          <div>
            <label className={label} htmlFor="unlock-password">{t('auth.password')}</label>
            <input className={input} id="unlock-password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {error && <p role="alert" className={alertBox}>{error}</p>}
          <button type="submit" className={`${btnPrimary} w-full disabled:opacity-50`} disabled={busy}>{t('auth.unlock')}</button>
        </form>
        {name && <button type="button" className={`${btnGhost} mt-3 w-full`} onClick={() => setConfirming(true)}>{t('auth.differentUser')}</button>}
        {confirming && name && <SignOutDialog name={name} messageKey="auth.signOutOther" onClose={() => setConfirming(false)} />}
    </AuthLayout>
  )
}
