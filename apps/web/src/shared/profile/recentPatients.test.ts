import { act } from '@testing-library/react'
import { addRecent, clearRecents, getRecents } from './recentPatients'
import { lock, signIn, signOut } from '@/shared/session/session'

const p = (n: number) => ({ patient_id: `PT-${n}`, full_name: `Name ${n}`, age_years: 30, birth_date_precision: 'exact' as const, sex: 'female' as const, local_clinic_id: `CE-${n}` })

afterEach(() => clearRecents())

test('newest first, de-duplicated, max 5', () => {
  for (const n of [1, 2, 3, 4, 5, 6]) addRecent(p(n))
  addRecent(p(4))
  expect(getRecents().map((r) => r.patient_id)).toEqual(['PT-4', 'PT-6', 'PT-5', 'PT-3', 'PT-2'])
})

test('stores only the five display fields', () => {
  addRecent({ ...p(1), extra: 'secret' } as ReturnType<typeof p>)
  expect(Object.keys(getRecents()[0]).sort()).toEqual(['age_years', 'birth_date_precision', 'full_name', 'local_clinic_id', 'patient_id', 'sex'])
})

test('cleared by lock()', async () => {
  await signIn('nurse1', 'demo')
  addRecent(p(1))
  await act(() => lock('manual'))
  expect(getRecents()).toEqual([])
})

test('cleared by signOut()', async () => {
  await signIn('nurse1', 'demo')
  addRecent(p(1))
  await act(async () => void (await signOut()))
  expect(getRecents()).toEqual([])
})

test('never written to web storage', () => {
  const local = vi.spyOn(Storage.prototype, 'setItem')
  addRecent(p(1))
  expect(local).not.toHaveBeenCalled()
  local.mockRestore()
})
