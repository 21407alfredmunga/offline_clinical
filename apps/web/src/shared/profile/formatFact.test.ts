import { factLabel, syncLabels } from './formatFact'

const NOW = '2026-06-01T12:00:00.000Z'
const ago = (ms: number) => new Date(Date.parse(NOW) - ms).toISOString()
const MIN = 60_000
const DAY = 86_400_000
const now = new Date(NOW)

test.each([
  ['weight', { status: 'not_assessed', value_kg: null, recorded_at: null }, 'Weight: not recorded'],
  ['weight', { status: 'unknown', value_kg: null, recorded_at: null }, 'Weight: unknown'],
  ['weight', { status: 'active', value_kg: 62, recorded_at: NOW }, 'Weight: 62 kg (just now)'],
  ['weight', { status: 'active', value_kg: 62.5, recorded_at: ago(5 * MIN) }, 'Weight: 62.5 kg (5 minutes ago)'],
  ['weight', { status: 'active', value_kg: 62.46, recorded_at: ago(MIN) }, 'Weight: 62.5 kg (1 minute ago)'],
  ['weight', { status: 'active', value_kg: 62, recorded_at: ago(3 * 60 * MIN) }, 'Weight: 62 kg (3 hours ago)'],
  ['weight', { status: 'stale', value_kg: 70, recorded_at: ago(200 * DAY) }, 'Weight: 70 kg (200 days ago — stale)'],
  ['pregnancy', { status: 'not_assessed', phase: null, gestational_weeks: null, recorded_at: null }, 'Pregnancy: not assessed'],
  ['pregnancy', { status: 'unknown', phase: null, gestational_weeks: null, recorded_at: null }, 'Pregnancy: unknown'],
  ['pregnancy', { status: 'confirmed_absent', phase: null, gestational_weeks: null, recorded_at: NOW }, 'Pregnancy: not pregnant (just now)'],
  ['pregnancy', { status: 'active', phase: 'postpartum', gestational_weeks: null, recorded_at: NOW }, 'Pregnancy: postpartum (just now)'],
  ['pregnancy', { status: 'active', phase: null, gestational_weeks: 32, recorded_at: NOW }, 'Pregnancy: pregnant, 32 weeks (just now)'],
  ['pregnancy', { status: 'active', phase: 'pregnant', gestational_weeks: 32, recorded_at: NOW }, 'Pregnancy: pregnant, 32 weeks (just now)'],
  ['pregnancy', { status: 'stale', phase: 'pregnant', gestational_weeks: 20, recorded_at: ago(30 * DAY) }, 'Pregnancy: pregnant, 20 weeks (30 days ago — stale)'],
  ['allergies', { list_status: 'unknown', active_count: 0, flags: [] }, 'Allergies: unknown — ask patient'],
  ['allergies', { list_status: 'not_assessed', active_count: 0, flags: [] }, 'Allergies: not assessed'],
  ['allergies', { list_status: 'confirmed_absent', active_count: 0, flags: [] }, 'Allergies: none known'],
  [
    'allergies',
    { list_status: 'active', active_count: 2, flags: [{ substance: 'penicillin', criticality: 'high', status: 'active' }, { substance: 'latex', criticality: 'low', status: 'active' }] },
    'Allergies: Penicillin (high criticality), Latex (low criticality) — 2 active',
  ],
  ['allergies', { list_status: 'active', active_count: 0, flags: [] }, 'Allergies: recorded — details unavailable'],
  ['allergies', { list_status: 'active', active_count: 2, flags: [] }, 'Allergies: recorded — details unavailable — 2 active'],
  [
    'allergies',
    { list_status: 'active', active_count: 1, flags: [{ substance: 'sulfa', criticality: 'unknown', status: 'stale' }, { substance: 'latex', criticality: 'low', status: 'not_assessed' }, { substance: 'nuts', criticality: 'high', status: 'confirmed_absent' }] },
    'Allergies: Sulfa (criticality unknown) — stale — 1 active',
  ],
  ['allergies', { list_status: 'stale', active_count: 0, flags: [] }, 'Allergies: recorded — details unavailable — stale'],
  ['weight', { status: 'active', value_kg: 62, recorded_at: null }, 'Weight: 62 kg (time unknown)'],
  ['weight', { status: 'active', value_kg: 62, recorded_at: 'garbage' }, 'Weight: 62 kg (time unknown)'],
])('%s %#', (k, f, out) => expect(factLabel(k as never, f as never, now)).toBe(out))

test('sync labels', () => {
  expect(
    syncLabels({ local_committed_at: NOW, last_hub_sync_at: null, outbox_pending_count: 3, sync_conflict_count: 1, clock_uncertain: true }, now),
  ).toEqual(['Saved on clinic node', 'Never synced to hub', '3 waiting to send', '1 conflict', 'Clock uncertain'])
})

test('sync labels omit zero counts, pluralize, show unsaved and hub time', () => {
  expect(
    syncLabels({ local_committed_at: null, last_hub_sync_at: ago(2 * 60 * MIN), outbox_pending_count: 0, sync_conflict_count: 2, clock_uncertain: false }, now),
  ).toEqual(['Not saved on clinic node', 'Hub synced 2 hours ago', '2 conflicts'])
})
