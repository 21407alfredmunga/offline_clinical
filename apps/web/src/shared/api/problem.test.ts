import { toUserMessage } from './problem'
import type { components } from './schema'

type Problem = components['schemas']['Problem']
const NA = 'Not available for your role, or not found.'
const CHANGED = 'This record changed. Reload to review the latest version.'

test.each([
  [403, NA],
  [404, NA],
  [409, CHANGED],
  [422, 'Some details need correcting.'],
  [503, 'A clinic service is unavailable. Use the downtime procedure if urgent.'],
  [500, 'Something went wrong. Your last saved data is unchanged.'],
  [401, 'Something went wrong. Your last saved data is unchanged.'],
])('toUserMessage %i', (status, msg) => expect(toUserMessage({ status })).toBe(msg))

test('409 stale_context problem asks to reload the patient', () => {
  const p: Problem = { status: 409, code: 'stale_context', title: 'Context changed' }
  expect(toUserMessage(p)).toBe('Patient changed. Reload this patient to continue.')
})

test('409 with another code keeps the record-changed message', () => {
  const p: Problem = { status: 409, code: 'version_conflict', title: 'Conflict' }
  expect(toUserMessage(p)).toBe(CHANGED)
})
