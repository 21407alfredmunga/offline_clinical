import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import type { components } from '@/shared/api/schema'
import type { Session } from '@/shared/session/session'
import { navFor } from '@/app/workspaces'

type PatientProfile = components['schemas']['PatientProfile']

// Advisory navigation only: shown for a real red flag and only when the role can open the checklist.
export const nextStepTarget = (profile: PatientProfile, session: Session) =>
  profile.red_flags.length === 0 ? undefined : navFor(session).find((i) => i.id === 'emergency-checklists')

export function NextStep({ profile, session, className = '', bar = false }: { profile: PatientProfile; session: Session; className?: string; bar?: boolean }) {
  const { t } = useTranslation()
  const target = nextStepTarget(profile, session)
  if (!target) return null
  const link = 'inline-flex min-h-12 items-center justify-center rounded-xl bg-foreground px-5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
  const arrow = <ArrowRight aria-hidden="true" className="ml-2 size-5" />
  const heading = t('chart.nextStepBar', { display: profile.red_flags[0].display })
  if (bar)
    return (
      <section role="region" aria-label={t('patient.nextStepRegion')} className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-next px-4 py-3 text-foreground ${className}`}>
        <h2 className="min-w-0 flex-1 basis-56 text-base font-bold">{heading}</h2>
        <Link to={target.path} className={link}>
          {t('patient.nextStepAction')}
          {arrow}
        </Link>
      </section>
    )
  return (
    <section role="region" aria-label={t('patient.nextStepRegion')} className={`rounded-[20px] bg-next p-5 text-foreground ${className}`}>
      <h2 className="text-xl font-bold">{heading}</h2>
      <Link to={target.path} className={`mt-4 ${link}`}>
        {t('patient.nextStepAction')}
        {arrow}
      </Link>
    </section>
  )
}
