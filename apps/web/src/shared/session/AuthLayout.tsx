import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useMediaQuery, WIDE } from '@/lib/useMediaQuery'
import { ClinicNetworkArt } from './ClinicNetworkArt'

const FACTS = ['offline', 'local', 'safety'] as const

function Brand({ onDark = false }: { onDark?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3 text-xl font-extrabold">
      <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-[10px] font-black ${onDark ? 'bg-white text-primary' : 'bg-primary text-primary-foreground'}`}>CE</span>
      {t('app.name')}
    </div>
  )
}

// Split layout from 1024px; below that, brand + headline sit above the card. `cardOnly` is just the card on the page blue.
export function AuthLayout({ headline = '', pitch = false, cardOnly = false, children }: { headline?: string; pitch?: boolean; cardOnly?: boolean; children: ReactNode }) {
  const { t } = useTranslation()
  const wide = useMediaQuery(WIDE)
  if (cardOnly)
    return (
      <main className="grid min-h-screen place-items-center bg-page p-4 sm:p-8">
        <div className="w-full max-w-sm rounded-[20px] bg-card p-6 shadow-sm sm:p-8">{children}</div>
      </main>
    )
  return (
    <main className="grid min-h-screen bg-page lg:grid-cols-[1.1fr_1fr]">
      {wide && (
        <section data-testid="auth-panel" className="flex min-w-0 flex-col gap-8 overflow-hidden bg-primary p-12 text-primary-foreground xl:p-16">
          <Brand onDark />
          <div className="flex flex-1 items-center justify-center"><ClinicNetworkArt /></div>
          <div>
            <p className="max-w-[520px] text-4xl leading-tight font-bold">{headline}</p>
            {pitch && (
              <>
                <p className="mt-4 max-w-[460px] text-lg">{t('auth.pitch')}</p>
                <dl className="mt-8 grid grid-cols-3 gap-x-4 text-sm xl:gap-x-8">
                  {FACTS.map((k) => (
                    <div key={k}><dt className="text-lg font-bold xl:text-xl">{t(`auth.facts.${k}.title`)}</dt><dd>{t(`auth.facts.${k}.text`)}</dd></div>
                  ))}
                </dl>
              </>
            )}
          </div>
        </section>
      )}
      <div className="flex min-w-0 flex-col items-center justify-center gap-6 p-4 sm:p-8">
        {!wide && (
          <header className="w-full max-w-sm">
            <Brand />
            <p className="mt-4 text-xl leading-snug font-bold">{headline}</p>
          </header>
        )}
        <div className="w-full max-w-sm rounded-[20px] bg-card p-6 shadow-sm sm:p-8">{children}</div>
      </div>
    </main>
  )
}
