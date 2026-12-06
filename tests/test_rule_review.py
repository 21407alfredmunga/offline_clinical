import copy
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "evals")]
import rule_review


class RuleReviewTests(unittest.TestCase):
    def setUp(self):
        self.bundle, self.catalog, self.review = rule_review.load()

    def case(self, case_id):
        return next(row for row in self.catalog["cases"] if row["id"] == case_id)

    def test_review_matches_expected_cases_for_every_unavailable_model(self):
        counts = rule_review.run()
        self.assertGreaterEqual(counts["cases"], 63)
        self.assertGreaterEqual(counts["blocked"], 6)
        self.assertGreaterEqual(counts["withheld"], 4)
        self.assertEqual(self.review["owner"], "R3")
        self.assertEqual(self.review["reviewer"], "R5")
        self.assertIsNone(self.review["reviewer_name"])
        self.assertEqual(self.review["blocked_by"], ["T01"])
        self.assertFalse(self.review["clinical_approval"])

    def test_stopped_timeout_and_abstention_keep_the_rule_value(self):
        case = self.case("mat-dose-in-bounds")
        results = [rule_review.apply(self.bundle, case, state, "999", self.review) for state in ("stopped", "timeout", "abstained")]
        self.assertTrue(all(result == results[0] for result in results))
        self.assertEqual(results[0]["value"], "5.00")
        self.assertFalse(results[0]["ai_used"])
        self.assertNotIn("model_output", results[0])

    def test_missing_and_out_of_bounds_keep_fallback_when_a_model_answers(self):
        missing = rule_review.apply(self.bundle, self.case("ncd-dose-missing-weight"), "timeout", "999", self.review)
        blocked = rule_review.apply(self.bundle, self.case("mat-fluid-above-maximum"), "abstained", "999", self.review)
        for result in (missing, blocked):
            self.assertIsNone(result["value"])
            self.assertEqual(result["fallback_asset_ids"], ["card", "flags", "flow", "dose-table"])
            self.assertNotEqual(result.get("clamped"), True)

    def test_unknown_model_state_and_clamp_are_refused(self):
        with self.assertRaisesRegex(ValueError, "Unknown AI state"):
            rule_review.apply(self.bundle, self.case("mat-branch-urgent"), "running", "999", self.review)
        bundle = copy.deepcopy(self.bundle)
        bundle["rule_packs"][0]["calculators"][0]["output_bounds"]["out_of_bounds"] = "clamp"
        with self.assertRaisesRegex(ValueError, "blocked"):
            rule_review.check_packs(bundle, self.review)

    def test_review_record_cannot_pose_as_a_signature_or_finished_task(self):
        review = copy.deepcopy(self.review)
        review["reviewer_name"] = "R5"
        with self.assertRaisesRegex(ValueError, "sign-off"):
            rule_review.validate_review(review)
        review = copy.deepcopy(self.review)
        review["blocked_by"] = []
        with self.assertRaisesRegex(ValueError, "T01"):
            rule_review.validate_review(review)


if __name__ == "__main__":
    unittest.main()
