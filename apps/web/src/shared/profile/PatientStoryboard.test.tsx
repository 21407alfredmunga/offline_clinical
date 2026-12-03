import { render, screen, within } from '@testing-library/react'
import { PatientStoryboard } from './PatientStoryboard'
import { PT_MATERNITY, PT_NCD, PT_TB } from '@/shared/api/mocks/fixtures'
import type { PatientProfile } from '@/shared/api/mocks/fixtures'

const show = (p: PatientProfile, notice?: string) => {
  render(<PatientStoryboard profile={p} drawer={<button>drawer</button>} notice={notice ? <p role="status">{notice}</p> : undefined} />)
  return within(screen.getByRole('region', { name: 'Safety' }))
}
const allergies = (list_status: PatientProfile['allergies']['list_status'], flags: PatientProfile['allergies']['flags'], active_count = flags.length) => ({
  ...PT_MATERNITY,
  allergies: { list_status, flags, active_count },
})
const pen = { substance: 'Penicillin', criticality: 'high' as const, status: 'active' as const }

test('counts appear only for present items, never 0', () => {
  const safety = show({ ...PT_TB, red_flags: [] })
  for (const h of safety.getAllByRole('heading')) expect(h).not.toHaveTextContent(/\b0\b/)
  expect(safety.getByRole('heading', { name: /Problems/ })).toHaveTextContent('1')
})

test('stale allergy list: no bare ACTIVE; every row carries a STALE marker', () => {
  const safety = show(allergies('stale', [pen]))
  expect(safety.getByText('Active · high · stale')).toBeInTheDocument()
  expect(safety.queryByText('Active · high')).toBeNull()
})

test('active_count above the listed flags is stated', () => {
  expect(show(allergies('active', [pen], 2)).getByText('2 active — 1 listed')).toBeInTheDocument()
})

test('unknown criticality is spelled out', () => {
  const safety = show(allergies('active', [{ ...pen, criticality: 'unknown' }]))
  expect(safety.getByText('Active · criticality unknown')).toBeInTheDocument()
})

test('confirmed absent allergies read Confirmed absent', () => {
  expect(show(PT_NCD).getByText('Confirmed absent')).toBeInTheDocument()
})

test('red flags none is muted Not recorded; unassessed facts are badged; Record shows SAVED', () => {
  const safety = show({ ...PT_TB, sex: 'female', conditions: [] })
  const badges = (text: string) => safety.getAllByText(text).filter((el) => el.className.includes('uppercase')) // badges only, not the same words in values
  expect(badges('Not recorded').length).toBe(2) // red flags + problems
  expect(badges('Not assessed').length).toBe(2) // pregnancy + weight
  expect(within(screen.getByRole('region', { name: 'Sync status' })).getByText('Saved')).toBeInTheDocument()
})

test('the last-loaded notice sits above identity inside the column', () => {
  show(PT_MATERNITY, 'Last loaded now')
  const notice = screen.getByRole('status')
  expect(notice.compareDocumentPosition(screen.getByRole('region', { name: 'Patient identity' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('identity lines are separate with no dangling separator', () => {
  show(PT_MATERNITY)
  const id = within(screen.getByRole('region', { name: 'Patient identity' }))
  expect(id.getByText(/^\d+ years · Female$/)).toBeInTheDocument()
  expect(id.getByText('DOB 1996-04-12')).toBeInTheDocument()
})

test('only active or stale conditions are listed', () => {
  const conditions = [
    { display: 'Asthma', status: 'active' as const },
    { display: 'Epilepsy', status: 'stale' as const },
    { display: 'Diabetes', status: 'confirmed_absent' as const },
    { display: 'HIV', status: 'unknown' as const },
  ]
  const safety = show({ ...PT_TB, conditions })
  expect(safety.getByText('Asthma')).toBeInTheDocument()
  expect(safety.getByText('Epilepsy')).toBeInTheDocument()
  expect(safety.queryByText('Diabetes')).toBeNull()
  expect(safety.queryByText('HIV')).toBeNull()
  expect(safety.getByRole('heading', { name: /Problems/ })).toHaveTextContent('2')
})

test('identical red flags both render', () => {
  const rf = { display: 'Seizure', evidence: 'x' }
  expect(show({ ...PT_MATERNITY, red_flags: [rf, { ...rf, evidence: 'y' }] }).getAllByText('Seizure')).toHaveLength(2)
})

test('a stale allergy list with no flags never reads "0 active"', () => {
  const safety = show(allergies('stale', [], 0))
  expect(safety.getByText('Recorded — details unavailable')).toBeInTheDocument()
  expect(safety.queryByText(/0 active/)).toBeNull()
  expect(safety.getByRole('heading', { name: /Allergies/ })).not.toHaveTextContent(/\b0\b/)
})

describe('unrecorded pregnancy for male patients', () => {
  const male = (status: 'not_assessed' | 'unknown') => ({ ...PT_TB, sex: 'male' as const, pregnancy: { status, recorded_at: null } as PatientProfile['pregnancy'] })

  test.each(['not_assessed', 'unknown'] as const)('male + %s hides the pregnancy line', (s) => {
    expect(show(male(s)).queryByText('Pregnancy')).toBeNull()
  })

  test('switch off: male + not_assessed shows the pregnancy line again', async () => {
    vi.resetModules()
    vi.doMock('./displayRules', () => ({ HIDE_UNRECORDED_PREGNANCY_FOR_MALE: false }))
    const { PatientStoryboard: Board } = await import('./PatientStoryboard')
    render(<Board profile={male('not_assessed')} drawer={null} />)
    expect(within(screen.getByRole('region', { name: 'Safety' })).getByText('Pregnancy')).toBeInTheDocument()
    vi.doUnmock('./displayRules')
  })
})
