import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ContextDrawer } from './ContextDrawer'
import { PT_MATERNITY, PT_NCD, PT_TB } from '@/shared/api/mocks/fixtures'
import { signIn } from '@/shared/session/session'
import { getContext, switchPatient } from '@/shared/context/patientContext'

beforeEach(() => signIn('nurse1', 'demo'))

const openDrawer = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Details' }))
  return screen.getByRole('dialog', { name: 'Patient details' })
}

test('opening keeps the same patient context', async () => {
  await switchPatient(PT_MATERNITY.patient_id)
  render(<ContextDrawer profile={PT_MATERNITY} />)
  expect(screen.queryByRole('dialog')).toBeNull()
  await openDrawer()
  expect(getContext().patientId).toBe('PT-0001')
})

test('each red flag shows its evidence', async () => {
  const flags = [
    { display: 'Seizure', evidence: 'Observed at triage' },
    { display: 'Seizure', evidence: 'Reported by carer' },
  ]
  render(<ContextDrawer profile={{ ...PT_MATERNITY, red_flags: flags }} />)
  const d = await openDrawer()
  expect(within(d).getAllByText('Seizure')).toHaveLength(2)
  expect(within(d).getByText('Evidence: Observed at triage')).toBeInTheDocument()
  expect(within(d).getByText('Evidence: Reported by carer')).toBeInTheDocument()
})

test('switching patient closes the drawer and removes its content', async () => {
  render(<ContextDrawer profile={PT_MATERNITY} />)
  await openDrawer()
  expect(screen.getByText('Penicillin (high criticality) — active')).toBeInTheDocument()
  await act(() => switchPatient('PT-0002'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByText(/Penicillin/)).toBeNull()
})

test('unregisters its reset on unmount', async () => {
  const { unmount } = render(<ContextDrawer profile={PT_MATERNITY} />)
  await openDrawer()
  unmount()
  await act(() => switchPatient('PT-0002')) // must not touch unmounted state
})

test('Close button closes and returns focus to Details', async () => {
  render(<ContextDrawer profile={PT_MATERNITY} />)
  await openDrawer()
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('button', { name: 'Details' })).toHaveFocus()
})

test('Esc (native close event) closes and returns focus', async () => {
  render(<ContextDrawer profile={PT_MATERNITY} />)
  const d = await openDrawer()
  act(() => { d.dispatchEvent(new Event('close')); d.removeAttribute('open') })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('button', { name: 'Details' })).toHaveFocus()
})

test('identity: aliases with reconciliation text and referral ids', async () => {
  const p = {
    ...PT_NCD,
    identity_aliases: [
      ...PT_NCD.identity_aliases,
      { system: 'KENYAEMR', value: 'K-1', reconciliation_status: 'linked' as const },
      { system: 'TIBU', value: 'T-1', reconciliation_status: 'pending' as const },
    ],
    external_referral_ids: ['REF-9'],
  }
  render(<ContextDrawer profile={p} />)
  const d = await openDrawer()
  expect(within(d).getByText('SYN-0003')).toBeInTheDocument()
  expect(within(d).getByText('Conflict — needs reconciliation')).toBeInTheDocument()
  expect(within(d).getByText('Linked')).toBeInTheDocument()
  expect(within(d).getByText('Pending review')).toBeInTheDocument()
  expect(within(d).getByText('REF-9')).toBeInTheDocument()
  expect(within(d).getByText('External referral IDs:', { exact: false }).textContent).toContain('REF-9')
})

test('empty and unknown values are written out', async () => {
  render(<ContextDrawer profile={PT_TB} />)
  const d = await openDrawer()
  expect(within(d).getByText('No external referral IDs')).toBeInTheDocument()
  expect(within(d).getByText('Allergy list: unknown')).toBeInTheDocument()
  expect(within(d).getByText('No red flags recorded')).toBeInTheDocument()
  expect(within(d).getByText('Presumptive TB — active')).toBeInTheDocument()
})

test('allergies: every flag with its status, even absent ones', async () => {
  const allergies = {
    active_count: 1,
    list_status: 'active' as const,
    flags: [
      { substance: 'Penicillin', criticality: 'high' as const, status: 'active' as const },
      { substance: 'Latex', criticality: 'low' as const, status: 'confirmed_absent' as const },
      { substance: 'Peanut', criticality: 'unknown' as const, status: 'not_assessed' as const },
    ],
  }
  render(<ContextDrawer profile={{ ...PT_MATERNITY, allergies }} />)
  const d = await openDrawer()
  expect(within(d).getByText('Allergy list: active')).toBeInTheDocument()
  expect(within(d).getByText('Penicillin (high criticality) — active')).toBeInTheDocument()
  expect(within(d).getByText('Latex (low criticality) — confirmed absent')).toBeInTheDocument()
  expect(within(d).getByText('Peanut (criticality unknown) — not assessed')).toBeInTheDocument()
})

const NOW = new Date(2026, 11, 1, 3, 49, 30)
const local = (...a: [number, number, number, number, number]) => new Date(...a).toISOString()
const fresh = (over: Partial<typeof PT_NCD.freshness>) => ({ ...PT_NCD, freshness: { ...PT_NCD.freshness, ...over } })

describe('freshness', () => {
  beforeEach(() => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB')
  })
  afterEach(() => vi.restoreAllMocks())

  test('same day, yesterday and older formats, ISO only in attributes', async () => {
    const today = local(2026, 11, 1, 3, 47)
    render(<ContextDrawer profile={fresh({ local_committed_at: today, last_hub_sync_at: local(2026, 10, 30, 21, 10) })} now={NOW} />)
    const d = await openDrawer()
    const t = within(d).getByText('03:47 today · 2 minutes ago')
    expect(t.tagName).toBe('TIME')
    expect(t).toHaveAttribute('datetime', today)
    expect(t).toHaveAttribute('title', today)
    expect(within(d).getByText('21:10 yesterday · 6 hours ago')).toBeInTheDocument()
    expect(d.textContent).not.toContain(today)
  })

  test('older date, never and unknown', async () => {
    const { unmount } = render(<ContextDrawer profile={fresh({ local_committed_at: local(2026, 10, 28, 14, 2), last_hub_sync_at: null })} now={NOW} />)
    const d = await openDrawer()
    expect(within(d).getByText('28 Nov 2026, 14:02 · 3 days ago')).toBeInTheDocument()
    expect(within(d).getByText('never')).toBeInTheDocument()
    unmount()
    render(<ContextDrawer profile={fresh({ local_committed_at: null })} now={NOW} />)
    expect(within(await openDrawer()).getByText('unknown')).toBeInTheDocument()
  })

  test('invalid timestamp reads time unknown with no time element or raw title', async () => {
    render(<ContextDrawer profile={fresh({ local_committed_at: 'garbage' })} now={NOW} />)
    const d = await openDrawer()
    const el = within(d).getByText('time unknown')
    expect(el.tagName).toBe('SPAN')
    expect(el).not.toHaveAttribute('title')
    expect(d.querySelector('time[datetime="garbage"]')).toBeNull()
  })

  test('malformed browser locale does not crash', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('not_a_locale!!')
    render(<ContextDrawer profile={fresh({ local_committed_at: local(2026, 11, 1, 3, 47) })} now={NOW} />)
    expect(within(await openDrawer()).getByText('03:47 today · 2 minutes ago')).toBeInTheDocument()
  })

  test('midnight boundary: 23:50 yesterday is yesterday at 00:10', async () => {
    const at = new Date(2026, 11, 1, 0, 10)
    render(<ContextDrawer profile={fresh({ local_committed_at: local(2026, 10, 30, 23, 50) })} now={at} />)
    expect(within(await openDrawer()).getByText('23:50 yesterday · 20 minutes ago')).toBeInTheDocument()
  })

  test('00:05 today at 00:10 is today', async () => {
    const at = new Date(2026, 11, 1, 0, 10)
    render(<ContextDrawer profile={fresh({ local_committed_at: local(2026, 11, 1, 0, 5) })} now={at} />)
    expect(within(await openDrawer()).getByText('00:05 today · 5 minutes ago')).toBeInTheDocument()
  })

  test('future timestamp shows the date and time without a relative age', async () => {
    render(<ContextDrawer profile={fresh({ local_committed_at: local(2026, 11, 2, 9, 0) })} now={NOW} />)
    expect(within(await openDrawer()).getByText('2 Dec 2026, 09:00')).toBeInTheDocument()
  })

  test('older age counts calendar days', async () => {
    render(<ContextDrawer profile={fresh({ local_committed_at: local(2026, 10, 28, 23, 0) })} now={NOW} />)
    expect(within(await openDrawer()).getByText('28 Nov 2026, 23:00 · 3 days ago')).toBeInTheDocument()
  })

  test('counts shown; clock line only when uncertain', async () => {
    const { unmount } = render(<ContextDrawer profile={fresh({ clock_uncertain: false })} now={NOW} />)
    let d = await openDrawer()
    expect(within(d).getByText('Waiting to send: 2')).toBeInTheDocument()
    expect(within(d).getByText('Conflicts: 1')).toBeInTheDocument()
    expect(within(d).queryByText(/Clock uncertain/)).toBeNull()
    unmount()
    render(<ContextDrawer profile={fresh({ clock_uncertain: true })} now={NOW} />)
    d = await openDrawer()
    expect(within(d).getByText('Clock uncertain — check device time')).toBeInTheDocument()
  })

  test('technical details collapsed with allergy revision and record versions', async () => {
    const p = { ...PT_NCD, encounter: { encounter_id: 'ENC-7', version: 3, editable: true } }
    render(<ContextDrawer profile={p} now={NOW} />)
    const d = await openDrawer()
    const det = within(d).getByText('Technical details').closest('details')!
    expect(det).not.toHaveAttribute('open')
    expect(within(det).getByText('Allergy revision: 2')).toBeInTheDocument()
    expect(within(det).getByText('ENC-7 v3')).toBeInTheDocument()
  })
})

test('aliases list system, value and status; empty state', async () => {
  const { unmount } = render(<ContextDrawer profile={PT_NCD} />)
  let d = await openDrawer()
  expect(within(d).getByText('Conflict — needs reconciliation')).toBeInTheDocument()
  const li = within(d).getByText('SYN-0003').closest('li')!
  expect(li.textContent).toMatch(/^[A-Za-z_ -]+: SYN-0003 — Conflict — needs reconciliation$/)
  unmount()
  render(<ContextDrawer profile={{ ...PT_NCD, identity_aliases: [] }} />)
  d = await openDrawer()
  expect(within(d).getByText('No other IDs linked')).toBeInTheDocument()
})

test('red flag evidence sits under its flag', async () => {
  render(<ContextDrawer profile={PT_MATERNITY} />)
  const d = await openDrawer()
  const li = within(d).getByText('Postpartum haemorrhage').closest('li')!
  expect(within(li).getByText(/^Evidence: Synthetic/)).toBeInTheDocument()
})

test('drawer always shows pregnancy, even for male + not_assessed', async () => {
  render(<ContextDrawer profile={{ ...PT_TB, sex: 'male' }} />)
  const d = await openDrawer()
  expect(within(d).getByText('Pregnancy: not assessed')).toBeInTheDocument()
})

test('pregnancy and weight sit in their own section, not under Allergies', async () => {
  render(<ContextDrawer profile={PT_MATERNITY} />)
  const d = await openDrawer()
  const section = (name: string) => within(d).getByRole('heading', { name }).closest('section')!
  expect(within(section('Allergies')).queryByText(/Pregnancy/)).toBeNull()
  expect(within(section('Pregnancy and weight')).getByText(/^Pregnancy:/)).toBeInTheDocument()
  expect(within(section('Pregnancy and weight')).getByText(/^Weight:/)).toBeInTheDocument()
})
