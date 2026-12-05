import copy
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "evals")]
import benchmark
import check_links
import release_status


class GraphTests(unittest.TestCase):
    def test_direction_scope_and_hop_limit(self):
        rows = {("one", "a"): [{"edge_id": "ab", "to_node_id": "b"}],
                ("one", "b"): [{"edge_id": "bc", "to_node_id": "c"}],
                ("two", "a"): [{"edge_id": "az", "to_node_id": "z"}]}
        lookup = lambda scope, node: rows.get((scope, node), [])
        self.assertEqual([e["edge_id"] for e in benchmark.traverse(lookup, "one", "a", 1)], ["ab"])
        self.assertEqual([e["edge_id"] for e in benchmark.traverse(lookup, "two", "a", 2)], ["az"])
        self.assertEqual(benchmark.traverse(lookup, "one", "c", 4), [])
        self.assertEqual(benchmark.traverse(lookup, "unknown", "a", 4), [])
        for hops in (0, 5, True):
            with self.assertRaises(ValueError):
                benchmark.traverse(lookup, "one", "a", hops)

    def test_traversal_budget(self):
        lookup = lambda scope, node: [{"edge_id": str(i), "to_node_id": str(i)} for i in range(129)]
        with self.assertRaisesRegex(ValueError, "budget exceeded"):
            benchmark.traverse(lookup, "one", "a", 1)

    def test_sqlite_is_read_only_and_matches_cases(self):
        result = benchmark.run_backend("sqlite", 1)
        self.assertTrue(result["sqlite_write_denied"])
        self.assertTrue(result["fidelity_passed"])
        self.assertEqual(result["query_count"], 6)


class ReleasePlanTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(release_status.PLAN.read_text())

    def test_valid_plan_is_not_ready(self):
        effort, capacity = release_status.validate(self.plan)
        self.assertEqual(effort, 137)
        self.assertAlmostEqual(capacity, 161)
        self.assertTrue(release_status.blockers(self.plan))
        result = subprocess.run([sys.executable, str(ROOT / "scripts/release_status.py"), "--require-ready"], capture_output=True)
        self.assertEqual(result.returncode, 1)

    def test_invalid_scope_capacity_dependency_and_evidence(self):
        mutations = [
            lambda p: p.update(patient_use_enabled=True),
            lambda p: p["tasks"][0].update(effort_days=50),
            lambda p: p["tasks"][0].update(depends_on=[p["tasks"][-1]["id"]]),
            lambda p: p["tasks"][0].update(status="done", evidence=[]),
            lambda p: p["owners"]["R1"].update(name=None, confirmed=True),
            lambda p: p.update(kickoff_confirmed="false"),
            lambda p: [owner.update(name="Same engineer", confirmed=True) for owner in p["owners"].values()],
            lambda p: p["coverage"].pop(),
            lambda p: p["coverage"][1].update(artifact_id="nonexistent"),
        ]
        for mutate in mutations:
            plan = copy.deepcopy(self.plan)
            mutate(plan)
            with self.assertRaises(ValueError):
                release_status.validate(plan)

    def test_sunday_kickoff_and_partial_final_week(self):
        self.plan.update(kickoff_date="2027-01-10", deadline_date="2027-03-15",
                         deadline_confirmed=True, schedule_year_confirmed=False)
        self.plan["capacity"].update(holiday_dates=[], availability_confirmed=False)
        task = self.plan["tasks"][0]
        task.update(start_date="2027-03-15", end_date="2027-03-15", effort_days=0.7,
                    weekly_effort_days={"2027-03-15": 0.7}, depends_on=[])
        self.plan["tasks"] = [task]
        effort, capacity = release_status.validate(self.plan)
        self.assertEqual(effort, 0.7)
        self.assertAlmostEqual(capacity, 161)
        task.update(effort_days=0.8, weekly_effort_days={"2027-03-15": 0.8})
        with self.assertRaisesRegex(ValueError, "capacity"):
            release_status.validate(self.plan)

    def test_calendar_and_task_allocation_guards(self):
        mutations = [
            lambda p: p.update(deadline_date="2027-01-09"),
            lambda p: p["tasks"][0].update(end_date="2027-03-16"),
            lambda p: p["tasks"][0].update(weekly_effort_days={"2027-01-10": 6}),
            lambda p: p["capacity"].update(holiday_dates=["2027-01-11"]),
            lambda p: p["capacity"].update(availability_confirmed="false"),
        ]
        for mutate in mutations:
            plan = copy.deepcopy(self.plan)
            mutate(plan)
            with self.subTest(mutation=mutate), self.assertRaises(ValueError):
                release_status.validate(plan)

    def test_calendar_counts_holidays_once(self):
        days = release_status.workdays("2027-01-10", "2027-03-15", [])
        self.assertEqual(len(days), 46)
        self.assertEqual(len(release_status.workdays("2027-01-10", "2027-03-15", ["2027-01-11"])), 45)


class LinkTests(unittest.TestCase):
    def test_missing_targets_and_duplicate_headings(self):
        self.assertEqual(check_links.anchors("# Same\n# Same\n"), {"same", "same-1"})
        with TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / "README.md"
            path.write_text("# Same\n# Same\n[valid](#same-1)\n")
            check_links.check(root)
            for ref in ("#missing", "missing.md", "../outside.md"):
                path.write_text(f"[broken]({ref})\n")
                with self.assertRaises(ValueError):
                    check_links.check(root)


if __name__ == "__main__":
    unittest.main()
