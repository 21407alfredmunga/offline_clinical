import { mkSession } from '@/test/factories'
import { navFor, NAV_ITEMS } from './workspaces'

const ids = (s: ReturnType<typeof mkSession>) => navFor(s).map((i) => i.id)

test('solo shift never adds ungranted capability', () => {
  const s = mkSession({ roles: ['nurse'], capabilities: ['patient.search', 'emar.administer'], workspace_mode: 'solo_shift' })
  expect(navFor(s).every((i) => s.capabilities.includes(i.requires))).toBe(true)
  expect(ids(s)).not.toContain('dispensing')
  expect(ids(s)).toContain('emar')
})

test('solo shift combines independently granted items across roles', () => {
  const s = mkSession({ roles: ['clinical_officer'], capabilities: ['patient.search', 'dispense'], workspace_mode: 'solo_shift' })
  expect(ids(s)).toContain('dispensing')
})

test('role mode limits to the role even if other capabilities are granted', () => {
  const s = mkSession({ roles: ['nurse'], capabilities: ['patient.search', 'emar.administer', 'dispense'] })
  expect(ids(s)).toContain('emar')
  expect(ids(s)).not.toContain('dispensing')
})

test('role mode requires the capability too', () => {
  expect(ids(mkSession({ roles: ['nurse'], capabilities: [] }))).toEqual([])
})

test('county_viewer has no patient search', () => {
  expect(ids(mkSession({ roles: ['county_viewer'], capabilities: ['county.reports'] }))).toEqual(['county-reports'])
})

test('nav ids are the agreed set', () => {
  expect(NAV_ITEMS.map((i) => i.id)).toEqual([
    'acuity-queue', 'triage', 'emergency-checklists', 'emar', 'assessment', 'order-review',
    'diagnostic-reports', 'prescription-queue', 'dispensing', 'specimens', 'pending-results',
    'node-health', 'county-reports',
  ])
})

test('clinical officer in role mode gets emergency checklists', () => {
  expect(ids(mkSession({ roles: ['clinical_officer'], capabilities: ['patient.search', 'triage.record'] }))).toContain('emergency-checklists')
})
