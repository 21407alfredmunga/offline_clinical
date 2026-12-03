import { t } from 'i18next'
import type { components } from '@/shared/api/schema'
import type en from '@/shared/i18n/en.json'
import type { Session } from '@/shared/session/session'

type Role = components['schemas']['Role']
type Capability = components['schemas']['Capability']

type NavId = keyof typeof en.nav
export type NavItem = { id: NavId; labelKey: `nav.${NavId}`; path: string; requires: Capability; roles: Role[]; phase: 2 | 3 | 4 }

const item = (id: NavId, requires: Capability, roles: Role[], phase: 2 | 3 | 4): NavItem => ({
  id, labelKey: `nav.${id}`, path: `/${id}`, requires, roles, phase,
})

// Order follows UI.md "Role workspace" table.
export const NAV_ITEMS: NavItem[] = [
  item('acuity-queue', 'patient.search', ['nurse', 'clinical_officer'], 2),
  item('triage', 'triage.record', ['nurse'], 2),
  item('emergency-checklists', 'triage.record', ['nurse', 'clinical_officer'], 2),
  item('emar', 'emar.administer', ['nurse'], 2),
  item('assessment', 'order.draft', ['clinical_officer'], 2),
  item('order-review', 'order.sign', ['clinical_officer'], 2),
  item('diagnostic-reports', 'report.read', ['clinical_officer'], 2),
  item('prescription-queue', 'dispense', ['pharmacist'], 3),
  item('dispensing', 'dispense', ['pharmacist'], 3),
  item('specimens', 'specimen.manage', ['lab_tech'], 3),
  item('pending-results', 'lab.result.release', ['lab_tech'], 3),
  item('node-health', 'admin.node', ['clinic_admin'], 4),
  item('county-reports', 'county.reports', ['county_viewer'], 4),
]

// Solo shift only changes layout: the capability check always applies.
export function navFor(session: Session): NavItem[] {
  const solo = session.workspace_mode === 'solo_shift'
  return NAV_ITEMS.filter(
    (i) => session.capabilities.includes(i.requires) && (solo || i.roles.some((r) => session.roles.includes(r))),
  )
}

export function roleLabel(session: Session): string {
  return session.roles
    .map((r) => (r === 'clinical_officer' && session.physician_label ? t('role.physicianSuffix', { role: t(`role.${r}`) }) : t(`role.${r}`)))
    .join(', ')
}

const CLINICAL_ROLES: Role[] = ['nurse', 'clinical_officer', 'pharmacist', 'lab_tech']

export function canOpenPatients(session: Session): boolean {
  return session.capabilities.includes('patient.search') && session.roles.some((r) => CLINICAL_ROLES.includes(r))
}
