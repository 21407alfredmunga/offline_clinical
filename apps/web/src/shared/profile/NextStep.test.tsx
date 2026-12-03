import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { NextStep } from './NextStep'
import { PT_MATERNITY, PT_TB } from '@/shared/api/mocks/fixtures'
import { USERS } from '@/shared/api/mocks/fixtures'
import { navFor } from '@/app/workspaces'
import type { Session } from '@/shared/session/session'

const asSession = (u: keyof typeof USERS): Session => ({ ...USERS[u], context_epoch: null, locked: false })
const show = (profile: typeof PT_MATERNITY, session: Session) =>
  render(
    <MemoryRouter>
      <NextStep profile={profile} session={session} />
    </MemoryRouter>,
  )

test('nurse with a red flag sees the sign with the first flag and a link to the checklist', () => {
  show(PT_MATERNITY, asSession('nurse1'))
  const region = screen.getByRole('region', { name: 'Next step' })
  expect(within(region).getByRole('heading')).toHaveTextContent('Next step: open emergency checklist — Postpartum haemorrhage')
  expect(region).not.toHaveTextContent('NEXT STEP')
  expect(region).not.toHaveTextContent('→')
  expect(region.querySelector('a svg')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.getByRole('link', { name: 'Open checklist' })).toHaveAttribute('href', '/emergency-checklists')
})

test('no red flags: absent', () => {
  show(PT_TB, asSession('nurse1'))
  expect(screen.queryByRole('region', { name: 'Next step' })).toBeNull()
})

test('role without emergency-checklists in its nav: absent', () => {
  expect(navFor(asSession('pharm1')).some((i) => i.id === 'emergency-checklists')).toBe(false)
  show(PT_MATERNITY, asSession('pharm1'))
  expect(screen.queryByRole('region', { name: 'Next step' })).toBeNull()
})

test('clinical officer in role mode gets it', () => {
  show(PT_MATERNITY, asSession('co1'))
  expect(screen.getByRole('region', { name: 'Next step' })).toBeInTheDocument()
})
