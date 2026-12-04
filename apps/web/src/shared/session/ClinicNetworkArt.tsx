import { useTranslation } from 'react-i18next'

// Decorative: tablets linked to the clinic node, a dashed line to the far-away hub.
export function ClinicNetworkArt() {
  const { t } = useTranslation()
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 520 360" className="h-auto w-full max-w-[520px]" fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="2">
      <circle cx="260" cy="190" r="50" fill="currentColor" fillOpacity=".14" />
      <text x="260" y="194" fill="currentColor" stroke="none" fontSize="12" fontWeight="700" textAnchor="middle">{t('auth.art.node')}</text>
      <rect x="40" y="70" width="58" height="80" rx="8" />
      <rect x="40" y="235" width="58" height="80" rx="8" />
      <rect x="400" y="250" width="58" height="80" rx="8" />
      <path d="M98 110 L216 170 M98 275 L216 215 M400 285 L300 220" />
      <path d="M300 150 Q390 60 440 40" strokeDasharray="6 8" />
      <circle cx="456" cy="36" r="10" fill="currentColor" stroke="none" />
      <text x="476" y="18" fill="currentColor" fillOpacity=".85" stroke="none" fontSize="12" textAnchor="end">{t('auth.art.hub')}</text>
    </svg>
  )
}
