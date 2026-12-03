import { describe, expectTypeOf, it } from 'vitest'
import type { components, paths } from './schema'

type S = components['schemas']

describe('OpenAPI contract types', () => {
  it('Session.workspace_mode is role | solo_shift', () => {
    expectTypeOf<S['Session']['workspace_mode']>().toEqualTypeOf<'role' | 'solo_shift'>()
  })
  it('Role is the six role codes (no physician)', () => {
    expectTypeOf<S['Role']>().toEqualTypeOf<
      'nurse' | 'clinical_officer' | 'pharmacist' | 'lab_tech' | 'clinic_admin' | 'county_viewer'
    >()
  })
  it('pregnancy.phase is nullable pregnant | postpartum', () => {
    expectTypeOf<S['PatientProfile']['pregnancy']['phase']>().toEqualTypeOf<
      'pregnant' | 'postpartum' | null
    >()
  })
  it('Fact.status has the five safety states', () => {
    expectTypeOf<S['Fact']['status']>().toEqualTypeOf<
      'active' | 'confirmed_absent' | 'not_assessed' | 'unknown' | 'stale'
    >()
  })
  it('profile route has get', () => {
    expectTypeOf<paths['/patients/{id}/profile']>().toHaveProperty('get')
  })
  it('Session has boolean locked and nullable context_epoch', () => {
    expectTypeOf<S['Session']['locked']>().toEqualTypeOf<boolean>()
    expectTypeOf<S['Session']['context_epoch']>().toEqualTypeOf<string | null>()
  })
  it('profile route requires X-Context-Epoch and can return 409', () => {
    type Get = NonNullable<paths['/patients/{id}/profile']['get']>
    expectTypeOf<Get['parameters']['header']['X-Context-Epoch']>().toEqualTypeOf<string>()
    expectTypeOf<Get['responses']>().toHaveProperty(409)
  })
  it('Problem.detail is optional; PatientNotAvailable forbids detail', () => {
    expectTypeOf<S['Problem']>().toHaveProperty('detail')
    type NA = components['responses']['PatientNotAvailable']['content']['application/problem+json']
    expectTypeOf<NA['detail']>().toEqualTypeOf<undefined | never>()
  })
})
