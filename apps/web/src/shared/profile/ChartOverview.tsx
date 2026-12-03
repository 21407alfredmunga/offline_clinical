import { TABLET, useMediaQuery } from '@/lib/useMediaQuery'
import { useTranslation } from 'react-i18next'
import type { components } from '@/shared/api/schema'
import type { Session } from '@/shared/session/session'
import { StatusIndicator } from '@/shared/node/StatusIndicator'
import { NextStep } from './NextStep'
import { StatusBadge } from './StatusBadge'

type PatientProfile = components['schemas']['PatientProfile']

const TABS = ['vitals', 'medicines', 'labs', 'referrals'] as const
// Label over tag keeps all five tabs on one row at 768px and up.
const TAB = 'flex shrink-0 snap-start flex-col items-start justify-center gap-0.5 whitespace-nowrap border-b-2 px-2 py-1 text-sm font-semibold'

export function ChartTabs({ tall = false, status = false }: { tall?: boolean; status?: boolean }) {
  const { t } = useTranslation()
  // 768-1023px: the column leaves ~350px, so Phase 2 tabs drop their badges for one note and the row fades at its edge.
  const narrow = useMediaQuery(TABLET)
  return (
    <>
    <div className="flex items-center gap-3 border-b border-border">
      <div role="tablist" aria-label={t('chart.tabs')} className={`flex min-w-0 flex-1 flex-nowrap gap-1 overflow-x-auto ${narrow ? 'snap-x [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]' : ''}`}>
        <button type="button" role="tab" id="tab-overview" aria-selected="true" aria-controls="panel-overview" className={`${TAB} ${tall || narrow ? 'min-h-11' : ''} border-primary text-primary`}>
          {t('chart.overview')}
        </button>
        {TABS.map((k) => (
          <button key={k} type="button" role="tab" aria-selected="false" aria-disabled="true" tabIndex={-1} className={`${TAB} ${tall || narrow ? 'min-h-11' : ''} border-transparent text-muted-foreground`}>
            {t(`chart.${k}`)}
            {!narrow && <StatusBadge tone="neutral">{t('chart.phase2Tag')}</StatusBadge>}
          </button>
        ))}
      </div>
      {status && <div className="shrink-0 pr-1"><StatusIndicator short={!narrow} silent /></div>}
    </div>
    {narrow && <p className="text-xs text-muted-foreground">{t('chart.phase2Note')}</p>}
    </>
  )
}

// Only Overview exists in Phase 1; the other tabs are honest placeholders, not routes.
export function ChartOverview({ profile, session }: { profile: PatientProfile; session: Session | null }) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <ChartTabs status />
      <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {session && <NextStep profile={profile} session={session} bar />}
        <section role="region" aria-label={t('chart.today')} className="rounded-lg border border-border bg-card">
          <h2 className="border-b border-border px-4 py-3 font-bold">{t('chart.today')}</h2>
          <p className="px-4 py-6 text-muted-foreground">{t('chart.todayEmpty')}</p>
        </section>
      </div>
    </div>
  )
}
