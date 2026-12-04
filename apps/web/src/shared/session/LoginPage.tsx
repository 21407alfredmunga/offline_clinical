import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/app/queryClient'
import { StatusIndicator } from '@/shared/node/StatusIndicator'
import { useTranslation } from 'react-i18next'
import { Info } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { alertBox, input, label } from './authStyles'
import { AuthLayout } from './AuthLayout'
import { btnPrimary } from '@/lib/ui'
import { authMessage, signIn, useSession } from './session'

export function LoginPage() {
  const { t } = useTranslation()
  const { notice } = useSession()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formEl = e.currentTarget
    const form = new FormData(formEl)
    setBusy(true)
    setError(null)
    try {
      await signIn(String(form.get('username') ?? ''), String(form.get('password') ?? ''))
    } catch (err) {
      setError(authMessage(err))
      ;(formEl.elements.namedItem('password') as HTMLInputElement).value = ''
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout headline={t('auth.headline')} pitch>
        <h1 className="text-2xl font-semibold">{t('auth.signIn')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('auth.loginSubtitle')}</p>
        {notice && (
          <p role="status" className="mt-3 flex items-center gap-2 rounded-xl bg-accent-tint px-3 py-2 text-sm font-medium">
            <Info aria-hidden="true" className="size-5 shrink-0" />
            <span>{notice}</span>
          </p>
        )}
        <div className="mt-3"><QueryClientProvider client={queryClient}><StatusIndicator detailed /></QueryClientProvider></div>
        <form onSubmit={onSubmit} className="mt-4 grid gap-4">
          <div>
            <label className={label} htmlFor="login-username">{t('auth.username')}</label>
            <input className={input} id="login-username" name="username" autoComplete="username" required />
          </div>
          <div>
            <label className={label} htmlFor="login-password">{t('auth.password')}</label>
            <input className={input} id="login-password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {error && <p role="alert" className={alertBox}>{error}</p>}
          <button type="submit" className={`${btnPrimary} w-full disabled:opacity-50`} disabled={busy}>{t('auth.signIn')}</button>
        </form>
        <p className="mt-4 text-sm text-muted-foreground">{t('auth.loginHelp')}</p>
    </AuthLayout>
  )
}
