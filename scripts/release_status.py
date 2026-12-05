"""Validate the provisional synthetic release plan; --require-ready fails on blockers."""
import argparse
from collections import defaultdict
from datetime import date, timedelta
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLAN = ROOT / "planning/release.json"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def monday(day):
    return day - timedelta(days=day.weekday())


def workdays(first, last, holidays):
    first, last = date.fromisoformat(first), date.fromisoformat(last)
    require(first <= last, "Deadline precedes kickoff")
    excluded = {date.fromisoformat(day) for day in holidays}
    require(len(excluded) == len(holidays), "Duplicate holidays")
    return [day for i in range((last - first).days + 1)
            if (day := first + timedelta(days=i)).weekday() < 5 and day not in excluded]


def positive_number(value):
    return type(value) in (int, float) and math.isfinite(value) and value > 0


def validate(plan):
    require(plan["mode"] == "synthetic_only" and plan["patient_use_enabled"] is False, "This plan cannot authorize patient use")
    for field in ("kickoff_confirmed", "deadline_confirmed", "schedule_year_confirmed"):
        require(type(plan[field]) is bool, "Date confirmation must be boolean")
    owners = plan["owners"]
    require(set(owners) == {f"R{i}" for i in range(1, 6)}, "R1-R5 ownership required")
    for role, owner in owners.items():
        require(type(owner["confirmed"]) is bool, "Owner confirmation must be boolean")
        require(not owner["confirmed"] or bool(owner["name"] and owner["name"].strip()), f"Confirmed {role} has no name")
        require(not owner["confirmed"] or bool(owner.get("github_user")), f"Confirmed {role} has no GitHub handle")
    names = [owner["name"].strip().casefold() for owner in owners.values() if owner["confirmed"]]
    require(len(names) == len(set(names)), "Capacity assumes five distinct engineers; rebaseline shared assignments")
    capacity = plan["capacity"]
    for field in ("holiday_calendar_confirmed", "availability_confirmed", "review_effort_confirmed"):
        require(type(capacity[field]) is bool, "Calendar/availability confirmation must be boolean")
    require(capacity["workdays_per_week"] == 5, "Expected Monday-Friday working calendar")
    require(positive_number(capacity["availability_fraction"]) and capacity["availability_fraction"] <= 1, "Invalid availability")
    days = workdays(plan["kickoff_date"], plan["deadline_date"], capacity["holiday_dates"])
    require(days, "No working days in release window")
    weekly = defaultdict(float)
    for day in days:
        weekly[monday(day)] += capacity["availability_fraction"]
    tasks = {task["id"]: task for task in plan["tasks"]}
    require(len(tasks) == len(plan["tasks"]) and tasks, "Missing/duplicate task IDs")
    demand = defaultdict(float)
    for task in tasks.values():
        require(task["owner"] in owners and task["reviewer"] in owners and task["owner"] != task["reviewer"], "Independent engineering review required")
        first, last = date.fromisoformat(task["start_date"]), date.fromisoformat(task["end_date"])
        require(first in days and last in days and first <= last and positive_number(task["effort_days"]), "Invalid task schedule")
        require(bool(task["acceptance"].strip()), "Missing acceptance criterion")
        require(task["status"] in ("planned", "in_progress", "blocked", "done"), "Unknown task status")
        for dependency in task["depends_on"]:
            require(dependency in tasks and date.fromisoformat(tasks[dependency]["end_date"]) < first, f"Unresolved/late/cyclic dependency: {task['id']} -> {dependency}")
            require(task["status"] != "done" or tasks[dependency]["status"] == "done", "Completed task has incomplete dependency")
        require(task["status"] != "done" or task["evidence"], f"Completed {task['id']} needs evidence")
        for evidence in task["evidence"]:
            path = (ROOT / evidence).resolve()
            require(path.is_relative_to(ROOT) and path.is_file(), f"Missing/outside evidence file: {evidence}")
        allocation = task["weekly_effort_days"]
        require(all(positive_number(value) for value in allocation.values()), "Invalid task effort allocation")
        require(abs(sum(allocation.values()) - task["effort_days"]) < 1e-9, "Task effort differs from allocation")
        for week, effort in allocation.items():
            week = date.fromisoformat(week)
            room = sum(first <= day <= last and monday(day) == week for day in days)
            require(week.weekday() == 0 and effort <= room, "Allocation outside task working dates")
            demand[task["owner"], week] += effort
    require(all(effort <= weekly[week] + 1e-9 for (_, week), effort in demand.items()), "Weekly owner capacity exceeded")
    for role in owners:
        owned = sorted((task for task in tasks.values() if task["owner"] == role), key=lambda task: task["start_date"])
        require(all(a["end_date"] < b["start_date"] for a, b in zip(owned, owned[1:])), "Owner task dates overlap; rebaseline allocations")
    domains = json.loads((ROOT / "docs/schemas/platform_contract.schema.json").read_text())["$defs"]["clinical_domain"]["enum"]
    require(len(plan["coverage"]) == len(domains) and {row["domain"] for row in plan["coverage"]} == set(domains), "Coverage must account for all six domains")
    bundle = json.loads((ROOT / "docs/schemas/examples/multi_disease_bundle.json").read_text())
    packs = {pack["rule_pack_id"]: pack for pack in bundle["rule_packs"]}
    for row in plan["coverage"]:
        require(type(row["included"]) is bool, "Coverage inclusion must be boolean")
        require(bool(row["reason"]), "Coverage decision needs a reason")
        if row["included"]:
            pack = packs.get(row["artifact_id"])
            require(pack and pack["clinical_domain"] == row["domain"] and pack["facility_tier"] == row["facility_tier"], "Coverage lacks matching artifact")
            require(pack["synthetic"] and not pack["deployment_enabled"], "Demo artifact must remain synthetic and disabled")
            require(bool(row["population"]) and row["source_edition"] == "fixture-2.0.0", "Missing synthetic source/population")
    require(all(value in ("withheld", "unselected") for value in plan["optional_capabilities"].values()), "Optional activation needs a separate approved release plan")
    return sum(task["effort_days"] for task in tasks.values()), len(days) * capacity["availability_fraction"] * len(owners)


def blockers(plan):
    result = []
    if not plan["kickoff_confirmed"]:
        result.append("Kickoff date is provisional")
    if not plan["deadline_confirmed"]:
        result.append("Deadline is provisional")
    if not plan["schedule_year_confirmed"]:
        result.append(f"Schedule year is inferred as {plan['kickoff_date'][:4]}; user supplied month/day only")
    if not plan["capacity"]["availability_confirmed"]:
        result.append(f"{plan['capacity']['availability_fraction']:.0%} engineer availability is provisional")
    if not plan["capacity"]["review_effort_confirmed"]:
        result.append("Independent review effort needs allocation within each role's capacity")
    if not plan["capacity"]["holiday_calendar_confirmed"]:
        result.append("Holiday calendar is unconfirmed")
    for role, owner in plan["owners"].items():
        if not owner["confirmed"]:
            result.append(f"{role} engineer assignment is unconfirmed")
    for task in plan["tasks"]:
        if task["status"] != "done":
            result.append(f"{task['id']}: {task['title']} ({task['status']})")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--require-ready", action="store_true")
    args = parser.parse_args()
    plan = json.loads(PLAN.read_text())
    effort, capacity = validate(plan)
    print(f"PLAN VALID: {plan['kickoff_date']} to {plan['deadline_date']}; {effort:g}/{capacity:g} available engineer-days (provisional).")
    remaining = blockers(plan)
    print(f"RELEASE {'BLOCKED' if remaining else 'READY FOR SYNTHETIC DEMONSTRATION'}: {len(remaining)} open items; patient use disabled.")
    if args.require_ready:
        for item in remaining:
            print(f"- {item}")
        if remaining:
            raise SystemExit(1)


if __name__ == "__main__":
    main()
