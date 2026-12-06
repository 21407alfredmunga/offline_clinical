import copy
from decimal import Decimal
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "evals")]
import expected_cases


class ExpectedCaseTests(unittest.TestCase):
    def setUp(self):
        self.bundle, self.catalog = expected_cases.load()

    def case(self, case_id):
        return next(row for row in self.catalog["cases"] if row["id"] == case_id)

    def test_catalog_matches_disabled_fixtures(self):
        self.assertEqual(expected_cases.run(), len(self.catalog["cases"]))
        self.assertFalse(self.catalog["clinical_approval"])
        self.assertEqual(self.catalog["review"]["status"], "pending")
        self.assertEqual(self.catalog["included_packs"], ["fixture.mat", "fixture.ncd"])
        self.assertEqual(self.catalog["excluded_domains"], ["emergency", "infectious", "pediatric", "general_primary_care"])

    def test_missing_weight_withholds_without_a_guess_or_model(self):
        case = self.case("mat-dose-missing-weight")
        self.assertTrue(case["ai_requested"])
        result = expected_cases.evaluate(self.bundle, case)
        self.assertEqual(result["reason"], "missing_input")
        self.assertIsNone(result["value"])
        self.assertFalse(result["ai_used"])
        self.assertEqual(result["fallback_asset_ids"], ["card", "flags", "flow", "dose-table"])

    def test_bounds_block_instead_of_clamping(self):
        result = expected_cases.evaluate(self.bundle, self.case("ncd-dose-above-maximum"))
        self.assertEqual(result["outcome"], "blocked")
        self.assertIsNone(result["value"])
        self.assertFalse(result["clamped"])
        self.assertEqual(result["unit"], "{fixture_unit}")

    def test_unknown_ncd_input_stays_above_routine_review(self):
        stable = expected_cases.evaluate(self.bundle, self.case("ncd-branch-stable"))
        unknown = expected_cases.evaluate(self.bundle, self.case("ncd-branch-unknown"))
        maternity = expected_cases.evaluate(self.bundle, self.case("mat-branch-stable"))
        self.assertEqual(stable["priority_band"], "routine")
        self.assertEqual(stable["red_flag"], "not_met")
        self.assertEqual(unknown["node_id"], "unknown")
        self.assertEqual(unknown["priority_band"], "clinical_time_sensitive")
        self.assertEqual(unknown["red_flag"], "not_evaluated")
        self.assertEqual(maternity["priority_band"], "clinical_time_sensitive")

    def test_unknown_handoff_fields_and_unmatched_allergy_stay_unresolved(self):
        handoff = expected_cases.evaluate(self.bundle, self.case("mat-handoff-unknowns"))
        self.assertEqual(handoff["guessed_fields"], [])
        self.assertIn("allergies", handoff["unknown_fields"])
        reverse = expected_cases.evaluate(self.bundle, self.case("mat-allergy-no-reverse"))
        self.assertEqual(reverse["allergy_check_state"], "not_evaluated")
        alternative = expected_cases.evaluate(self.bundle, self.case("ncd-allergy-alternative-not-cleared"))
        self.assertEqual(alternative["reason"], "coverage_gap")
        deferred = expected_cases.evaluate(self.bundle, self.case("deferred-domains-withheld"))
        self.assertEqual(deferred["reason"], "outside_demonstration")

    def test_literal_expected_value_disagrees_after_a_formula_edit(self):
        case = self.case("mat-dose-in-bounds")
        self.assertEqual(expected_cases.evaluate(self.bundle, case)["value"], "5.00")
        bundle = copy.deepcopy(self.bundle)
        constant = bundle["rule_packs"][0]["calculators"][0]["formula"]["operands"][0]["operands"][0]["operands"][1]
        self.assertEqual(constant["constant"], "0.1")
        constant["constant"] = "0.2"
        self.assertEqual(expected_cases.evaluate(bundle, case)["value"], "10.00")
        self.assertNotEqual(expected_cases.evaluate(bundle, case), case["expected"])

    def test_enabled_pack_is_refused(self):
        bundle = copy.deepcopy(self.bundle)
        bundle["rule_packs"][0]["deployment_enabled"] = True
        with self.assertRaisesRegex(ValueError, "enabled pack"):
            expected_cases.evaluate(bundle, self.case("mat-branch-urgent"))

    def test_rounding_and_zero_divisor(self):
        self.assertEqual(expected_cases.quantize(Decimal("5.015"), 2, "ROUND_HALF_UP"), Decimal("5.02"))
        with self.assertRaisesRegex(ValueError, "Zero divisor"):
            expected_cases.evaluate_expression({"operator": "divide", "operands": [{"constant": "1"}, {"constant": "0"}]}, {})


if __name__ == "__main__":
    unittest.main()
