import unittest
from pathlib import Path

from services.api.auth.rbac import AuthorizationContext, PolicyDecision, RbacPolicy


class RbacFoundationTest(unittest.TestCase):
    def test_role_matrix_allows_and_denies_patient_actions(self):
        policy = RbacPolicy()

        nurse = AuthorizationContext("nurse", "clinic-a", "patient-1", "care")
        admin = AuthorizationContext("clinic_admin", "clinic-a", "patient-1", "care")
        county = AuthorizationContext("county_viewer", "county-a", "patient-1", "care")

        self.assertEqual(policy.evaluate(nurse, "patient_profile:read"), PolicyDecision.ALLOW)
        self.assertEqual(policy.evaluate(nurse, "clinical_order:sign"), PolicyDecision.DENY)
        self.assertEqual(policy.evaluate(admin, "patient_profile:read"), PolicyDecision.DENY)
        self.assertEqual(policy.evaluate(county, "patient_profile:read"), PolicyDecision.DENY)

    def test_role_and_facility_must_match(self):
        policy = RbacPolicy()
        context = AuthorizationContext("clinical_officer", "clinic-b", "patient-1", "care")
        self.assertEqual(policy.evaluate(context, "clinical_order:sign", facility_id="clinic-a"), PolicyDecision.DENY)

    def test_migration_contains_canonical_r3_tables(self):
        migration = Path("database/migrations/001_r3_week2_foundations.sql").read_text()
        for table in (
            "resource_current",
            "resource_history",
            "clinical_event",
            "audit_event",
            "local_user",
            "outbox",
        ):
            self.assertIn(f"CREATE TABLE IF NOT EXISTS {table}", migration)


if __name__ == "__main__":
    unittest.main()
