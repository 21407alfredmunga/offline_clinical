import copy
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "evals")]
import target_evidence


class TargetEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.record, self.deployment, self.research, self.baseline, self.plan = target_evidence.load()

    def test_record_keeps_measurements_and_blockers_apart(self):
        report = target_evidence.run()
        self.assertEqual(report["activation"], "withheld")
        self.assertIsNone(report["production_graph_selection"])
        self.assertFalse(report["development_host_is_target"])
        self.assertEqual(report["graph_fidelity"], {"in_process": True, "sqlite": True})
        self.assertEqual(report["open_blockers"], list(target_evidence.BLOCKERS))
        self.assertEqual(len(report["source_sha256"]), len(self.record["source_files"]))
        self.assertEqual(self.deployment["workstations"], [])
        self.assertFalse(self.deployment["confirmed_by_user"]["models_installed"])
        self.assertIsNone(self.record["reviewer_name"])

    def test_source_hash_changes_when_bytes_change(self):
        self.assertEqual(target_evidence.source_hashes(self.record), target_evidence.source_hashes(self.record))
        with TemporaryDirectory() as directory:
            path = Path(directory) / "source.txt"
            path.write_text("fixture")
            first = target_evidence.benchmark.digest(path)
            path.write_text("fixture-changed")
            self.assertNotEqual(first, target_evidence.benchmark.digest(path))

    def test_research_answers_cannot_enter_the_clinical_bundle(self):
        target_evidence.check_clinical_sources(self.record)
        leaked = self.record["source_files"][0]
        text = (ROOT / leaked).read_text(encoding="utf-8") + "\nOpenMedReason"
        with self.assertRaisesRegex(ValueError, "research marker"):
            target_evidence.exclude_research_text(text, self.record["forbidden_clinical_markers"])

    def test_inventory_and_activation_stay_unfilled(self):
        deployment = copy.deepcopy(self.deployment)
        deployment["confirmed_by_user"]["models_installed"] = True
        with self.assertRaisesRegex(ValueError, "installed"):
            target_evidence.check_deployment(deployment, self.record)
        deployment = copy.deepcopy(self.deployment)
        deployment["workstations"] = [{"anonymous_device_id": "dev-host"}]
        with self.assertRaisesRegex(ValueError, "invented"):
            target_evidence.check_deployment(deployment, self.record)
        research = copy.deepcopy(self.research)
        research["aggregate_pkr_score"] = 0.5
        with self.assertRaisesRegex(ValueError, "Aggregate"):
            target_evidence.check_research(research)
        research = copy.deepcopy(self.research)
        research["model_input_fields"] = ["image", "question", "answer"]
        with self.assertRaisesRegex(ValueError, "isolated"):
            target_evidence.check_research(research)

    def test_open_blocker_cannot_be_passed_and_t11_waits_for_t06(self):
        record = copy.deepcopy(self.record)
        record["blockers"][0]["status"] = "passed"
        with self.assertRaisesRegex(ValueError, "passed"):
            target_evidence.check_blockers(record)
        plan = copy.deepcopy(self.plan)
        next(task for task in plan["tasks"] if task["id"] == "T11")["status"] = "done"
        with self.assertRaisesRegex(ValueError, "T06"):
            target_evidence.check_plan(plan, self.record)


if __name__ == "__main__":
    unittest.main()
