import { t } from 'i18next'
import type { components } from './schema'

type ProblemLike = Pick<components['schemas']['Problem'], 'status'> & { code?: string }

export function toUserMessage(p: ProblemLike): string {
  if (p.code === 'stale_context') return t('problem.staleContext')
  switch (p.status) {
    case 403:
    case 404:
      return t('problem.notAvailable')
    case 409:
      return t('problem.conflict')
    case 422:
      return t('problem.invalid')
    case 503:
      return t('problem.unavailable')
    default:
      return t('problem.default')
  }
}
