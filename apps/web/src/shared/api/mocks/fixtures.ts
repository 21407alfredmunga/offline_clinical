import type { components } from '../schema'

type Schemas = components['schemas']
export type PatientProfile = Schemas['PatientProfile']
export type PatientSummary = Schemas['PatientSummary']
export type Session = Schemas['Session']

// Timestamps are computed from Date.now() when this module loads; "now" and "200 days ago" are relative to that.
const NOW = Date.now()
const iso = (offsetDays = 0) => new Date(NOW - offsetDays * 86_400_000).toISOString()

// Whole years between an ISO birth date and the fixture NOW, so age never drifts from DOB.
const ageYears = (dob: string) => {
  const b = new Date(dob)
  const n = new Date(NOW)
  return n.getUTCFullYear() - b.getUTCFullYear() - (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate()) ? 1 : 0)
}

const noFacts = { source_versions: {}, external_referral_ids: [], identity_aliases: [], encounter: null }

export const PT_MATERNITY: PatientProfile = {
  ...noFacts,
  patient_id: 'PT-0001',
  version: 3,
  full_name: 'Achieng Synthetic',
  birth_date: '1996-04-12',
  birth_date_precision: 'exact',
  age_years: ageYears('1996-04-12'),
  sex: 'female',
  local_clinic_id: 'CE-0001',
  allergy_revision: 1,
  weight: { status: 'active', recorded_at: iso(), value_kg: 62 },
  pregnancy: { status: 'active', recorded_at: iso(), phase: 'postpartum', gestational_weeks: null },
  allergies: {
    active_count: 1,
    list_status: 'active',
    flags: [{ substance: 'Penicillin', criticality: 'high', status: 'active' }],
  },
  conditions: [],
  red_flags: [{ display: 'Postpartum haemorrhage', evidence: 'Synthetic: estimated blood loss recorded at delivery' }],
  freshness: {
    local_committed_at: iso(),
    last_hub_sync_at: iso(),
    outbox_pending_count: 0,
    sync_conflict_count: 0,
    clock_uncertain: false,
  },
}

export const PT_TB: PatientProfile = {
  ...noFacts,
  patient_id: 'PT-0002',
  version: 1,
  full_name: 'Otieno Synthetic',
  birth_date: '1988-09-03',
  birth_date_precision: 'exact',
  age_years: ageYears('1988-09-03'),
  sex: 'male',
  local_clinic_id: 'CE-0002',
  allergy_revision: 0,
  weight: { status: 'not_assessed', recorded_at: null, value_kg: null },
  pregnancy: { status: 'not_assessed', recorded_at: null, phase: null, gestational_weeks: null },
  allergies: { active_count: 0, list_status: 'unknown', flags: [] },
  conditions: [{ display: 'Presumptive TB', status: 'active' }],
  red_flags: [],
  freshness: {
    local_committed_at: iso(),
    last_hub_sync_at: iso(),
    outbox_pending_count: 0,
    sync_conflict_count: 0,
    clock_uncertain: false,
  },
}

export const PT_NCD: PatientProfile = {
  ...noFacts,
  patient_id: 'PT-0003',
  version: 7,
  full_name: 'Wanjiru Synthetic',
  birth_date: '1971-01-20',
  birth_date_precision: 'estimated',
  age_years: ageYears('1971-01-20'),
  sex: 'female',
  local_clinic_id: 'CE-0003',
  identity_aliases: [{ system: 'SYNTH-ID', value: 'SYN-0003', reconciliation_status: 'conflict' }],
  allergy_revision: 2,
  weight: { status: 'stale', recorded_at: iso(200), value_kg: 78 },
  pregnancy: { status: 'confirmed_absent', recorded_at: iso(200), phase: null, gestational_weeks: null },
  allergies: { active_count: 0, list_status: 'confirmed_absent', flags: [] },
  conditions: [
    { display: 'Hypertension', status: 'active' },
    { display: 'Type 2 diabetes', status: 'active' },
  ],
  red_flags: [],
  freshness: {
    local_committed_at: iso(),
    last_hub_sync_at: null,
    outbox_pending_count: 2,
    sync_conflict_count: 1,
    clock_uncertain: true,
  },
}

// Same name as PT_MATERNITY, different person: exercises the similar-name flag.
export const PT_SIMILAR: PatientProfile = {
  ...PT_NCD,
  patient_id: 'PT-0004',
  version: 1,
  full_name: 'Achieng Synthetic',
  birth_date: '2009-07-30',
  birth_date_precision: 'estimated',
  age_years: ageYears('2009-07-30'),
  local_clinic_id: 'CE-0004',
  identity_aliases: [],
}

export const PATIENTS: readonly PatientProfile[] = [PT_MATERNITY, PT_TB, PT_NCD, PT_SIMILAR]

export const toSummary = (p: PatientProfile): PatientSummary => ({
  patient_id: p.patient_id,
  full_name: p.full_name,
  birth_date: p.birth_date,
  birth_date_precision: p.birth_date_precision,
  sex: p.sex,
  local_clinic_id: p.local_clinic_id,
})

type Base = Omit<Session, 'context_epoch' | 'locked'>
// Mock-only credentials: every password is "demo".
export const USERS: Record<string, Base> = {
  nurse1: {
    user_id: 'u-nurse1',
    display_name: 'Nurse One (Synthetic)',
    roles: ['nurse'],
    capabilities: ['patient.search', 'triage.record', 'emar.administer', 'emergency_access.request'],
    workspace_mode: 'role',
    physician_label: false,
  },
  co1: {
    user_id: 'u-co1',
    display_name: 'Clinical Officer One (Synthetic)',
    roles: ['clinical_officer'],
    capabilities: [
      'patient.search',
      'triage.record',
      'order.draft',
      'order.sign',
      'report.read',
      'emergency_access.request',
    ],
    workspace_mode: 'role',
    physician_label: true,
  },
  pharm1: {
    user_id: 'u-pharm1',
    display_name: 'Pharmacist One (Synthetic)',
    roles: ['pharmacist'],
    capabilities: ['patient.search', 'dispense', 'report.read'],
    workspace_mode: 'role',
    physician_label: false,
  },
}
export const MOCK_PASSWORD = 'demo'
