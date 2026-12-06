"""Independent synthetic expected cases for fixture.mat and fixture.ncd.

The case file states the results. This module only evaluates the disabled
fixtures and compares them. Values use {fixture_unit}; they are not doses.
Missing, stale, invalid and out-of-scope inputs withhold. No model is called.
"""
import hashlib
import json
import re
from decimal import Decimal, ROUND_DOWN, ROUND_HALF_EVEN, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / "docs/schemas/examples/multi_disease_bundle.json"
CASES = Path(__file__).with_name("expected_cases.json")
EXAMPLES = ROOT / "docs/schemas/examples"
INCLUDED = ("fixture.mat", "fixture.ncd")
EXCLUDED = ("emergency", "infectious", "pediatric", "general_primary_care")
SOURCE_EDITION = "fixture-2.0.0"
DECIMAL = re.compile(r"^-?(0|[1-9][0-9]*)(\.[0-9]+)?$")
ROUNDING = {"ROUND_HALF_UP": ROUND_HALF_UP, "ROUND_HALF_EVEN": ROUND_HALF_EVEN, "ROUND_DOWN": ROUND_DOWN}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def primary_code(concept):
    matches = [row["code"] for row in concept["coding"] if row["system"] == concept["primary_system"]]
    require(len(matches) == 1, "Concept needs one primary code")
    return matches[0]


def load():
    bundle = json.loads(BUNDLE.read_text())
    catalog = json.loads(CASES.read_text())
    return bundle, catalog


def pairs(bundle):
    manifests = {row["rule_pack_ref"]["id"]: row for row in bundle["knowledge_manifests"]}
    found = {}
    for pack in bundle["rule_packs"]:
        manifest = manifests[pack["rule_pack_id"]]
        require_disabled(pack, manifest)
        found[pack["rule_pack_id"]] = (pack, manifest)
    require(set(found) == set(INCLUDED), "Expected cases cover only the maternity and NCD fixtures")
    return found


def require_disabled(pack, manifest):
    require(pack["synthetic"] and manifest["synthetic"], "Expected cases refuse a non-synthetic pack")
    require(not pack["deployment_enabled"] and not manifest["deployment_enabled"], "Expected cases refuse an enabled pack")
    require(pack["approval_status"] == "draft" and not pack["approvals"] and pack["signature"] is None, "Synthetic draft required")
    require(manifest["model_manifest_refs"] == [], "Expected cases run with no model references")


def source_row(pack, source_id):
    rows = [row for row in pack["sources"] if row["source_id"] == source_id]
    require(len(rows) == 1, f"Missing source {source_id}")
    row = rows[0]
    require(row["synthetic"] and row["guideline_version"] == SOURCE_EDITION, "Source edition drifted")
    return row


def fallback_ids(pack):
    refs = pack["fallback_refs"]
    require(refs["access_path"] == "deterministic_asset_id", "Fallback must name deterministic assets")
    return [refs["protocol_card_id"], refs["red_flag_checklist_id"], *refs["source_asset_ids"]]


def index_for(pack, manifest):
    index = manifest["guideline_index"]
    require(index["index_id"] == pack["guideline_index_ref"]["id"], "Index identity drifted")
    return index


def flowchart_branches(pack, manifest):
    return next(item for item in index_for(pack, manifest)["content_items"] if item["kind"] == "flowchart")["branches"]


def branch_for(pack, manifest, condition_text):
    if condition_text is None:
        return None
    hits = [row["branch_id"] for row in flowchart_branches(pack, manifest) if row["condition_text"] == condition_text]
    require(len(hits) == 1, f"Flowchart needs one {condition_text} branch")
    return hits[0]


def supplied(raw):
    if raw is None:
        return None
    if not isinstance(raw, dict):
        raw = {"value": raw}
    if "age_seconds" not in raw:
        raw = {**raw, "age_seconds": 0}
    return raw


def coerce(spec, raw):
    item = supplied(raw)
    if item is None or item.get("value") is None:
        return "missing_input", None
    age = item["age_seconds"]
    if type(age) is not int or age < 0:
        return "invalid_input", None
    if age > spec["max_age_seconds"]:
        return "stale_input", None
    value = item["value"]
    if spec["value_type"] == "boolean":
        if type(value) is not bool:
            return "invalid_input", None
        return None, value
    if spec["value_type"] != "decimal" or type(value) is not str or not DECIMAL.fullmatch(value):
        return "invalid_input", None
    number = Decimal(value)
    if number < Decimal(spec["minimum"]) or number > Decimal(spec["maximum"]):
        return "input_out_of_range", None
    return None, number


def compare(condition, value):
    expected = condition["value"]
    operator = condition["operator"]
    if operator == "eq":
        return value == expected
    if operator == "ne":
        return value != expected
    require(isinstance(value, Decimal) and isinstance(expected, str), "Numeric comparison needs a decimal")
    right = Decimal(expected)
    return {"lt": value < right, "lte": value <= right, "gt": value > right, "gte": value >= right}[operator]


def evaluate_expression(node, values, depth=0):
    require(depth <= 8, "Expression is too deep")
    if "input_id" in node:
        return values[node["input_id"]]
    if "constant" in node:
        require(DECIMAL.fullmatch(node["constant"]), "Invalid constant")
        return Decimal(node["constant"])
    require(len(node["operands"]) == 2, "Binary expression required")
    left = evaluate_expression(node["operands"][0], values, depth + 1)
    right = evaluate_expression(node["operands"][1], values, depth + 1)
    operator = node["operator"]
    if operator == "add":
        return left + right
    if operator == "multiply":
        return left * right
    if operator == "divide":
        require(right != 0, "Zero divisor")
        return left / right
    if operator == "min":
        return min(left, right)
    if operator == "max":
        return max(left, right)
    raise ValueError(f"Unsupported operator {operator}")


def quantize(number, places, mode):
    return number.quantize(Decimal(1).scaleb(-places), rounding=ROUNDING[mode])


def finish(result):
    result["ai_used"] = False
    result.setdefault("value", None)
    if result["value"] is not None:
        require(result.get("unit") == "{fixture_unit}", "A numeric fixture result must use {fixture_unit}")
    return result


def withhold(reason, **fields):
    return finish({"outcome": "withhold", "reason": reason, "value": None, **fields})


def inputs_by_id(pack):
    return {row["input_id"]: row for row in pack["inputs"]}


def evaluate_branch(pack, manifest, case):
    specs = inputs_by_id(pack)
    tree = pack["triage_decision_tree"]
    nodes = {row["node_id"]: row for row in tree["nodes"]}
    entry = nodes[tree["entry_node_id"]]
    condition = entry["condition"]
    problem, value = coerce(specs[condition["input_id"]], case["inputs"].get(condition["input_id"]))
    if problem == "missing_input":
        chosen, reason, flow = entry["on_unknown"], "unknown_input", "Missing / invalid"
    elif problem:
        chosen, reason, flow = entry["on_unknown"], problem, "Missing / invalid"
    elif compare(condition, value):
        chosen, reason, flow = entry["on_true"], None, "Flag true"
    else:
        chosen, reason, flow = entry["on_false"], None, None
    target = nodes[chosen]
    require("priority_band" in target, "Branch did not reach a result node")
    require(len(pack["red_flags"]) == 1, "Fixture red-flag set changed")
    flag = pack["red_flags"][0]
    flag_problem, flag_value = coerce(specs[flag["condition"]["input_id"]], case["inputs"].get(flag["condition"]["input_id"]))
    if flag_problem:
        red_flag = "not_evaluated"
    elif compare(flag["condition"], flag_value):
        red_flag = "raised"
    else:
        red_flag = "not_met"
    source_ids = target["source_refs"]
    require(len(source_ids) == 1, "Result node needs one source")
    source = source_row(pack, source_ids[0])
    return finish({
        "outcome": "branch", "reason": reason, "node_id": target["node_id"], "priority_band": target["priority_band"],
        "red_flag": red_flag, "protocol_card_id": target["protocol_card_id"], "source_id": source_ids[0],
        "section": source["section"], "flowchart_branch": branch_for(pack, manifest, flow), "value": None,
    })


def evaluate_calculator(pack, manifest, case):
    specs = inputs_by_id(pack)
    calculator = next(row for row in pack["calculators"] if row["calculator_id"] == case["calculator_id"])
    require(calculator["supported"] and calculator["missing_or_unsupported"] == "withhold_and_show_fallback", "Unsupported calculator")
    missing_branch = branch_for(pack, manifest, "Missing / invalid")
    values = {}
    for input_id in calculator["required_inputs"]:
        problem, value = coerce(specs[input_id], case["inputs"].get(input_id))
        if problem:
            return withhold(problem, input_id=input_id, fallback_asset_ids=fallback_ids(pack), flowchart_branch=missing_branch)
        values[input_id] = value
    for condition in calculator["eligibility"]:
        if not compare(condition, values[condition["input_id"]]):
            return withhold("ineligible", input_id=condition["input_id"], fallback_asset_ids=fallback_ids(pack), flowchart_branch=missing_branch)
    raw = evaluate_expression(calculator["formula"], values)
    rounding = calculator["rounding"]
    rounded = quantize(raw, rounding["decimal_places"], rounding["mode"])
    bounds = calculator["output_bounds"]
    require(bounds["out_of_bounds"] == "block" and bounds["unit"] == "{fixture_unit}", "Bounds must block in fixture units")
    minimum, maximum = Decimal(bounds["minimum"]), Decimal(bounds["maximum"])
    if raw < minimum or raw > maximum or rounded < minimum or rounded > maximum:
        return finish({
            "outcome": "blocked", "reason": "out_of_bounds", "value": None, "clamped": False, "unit": "{fixture_unit}",
            "fallback_asset_ids": fallback_ids(pack), "flowchart_branch": missing_branch,
        })
    source = source_row(pack, calculator["source_refs"][0])
    return finish({
        "outcome": "value", "reason": None, "value": format(rounded, "f"), "unit": "{fixture_unit}",
        "source_id": calculator["source_refs"][0], "section": source["section"], "clamped": False,
    })


def file_text(name):
    path = EXAMPLES / name
    require(path.is_relative_to(EXAMPLES) and path.is_file(), "Source asset escaped the fixture directory")
    return path, path.read_text(encoding="utf-8")


def table_row(text, label):
    hits = [line for line in text.splitlines() if line.startswith(f"| {label} |")]
    require(len(hits) == 1, f"Source table is missing {label}")
    return hits[0]


def evaluate_reference(pack, manifest, _case):
    index = index_for(pack, manifest)
    table = next(item for item in index["content_items"] if item["content_id"] == "bounds")["table"]
    cells = {row["row_id"]: row["cells"] for row in table["rows"]}
    branches = flowchart_branches(pack, manifest)
    for calculator, row_id in (("dose", "dose"), ("fluid", "fluid")):
        bounds = next(row for row in pack["calculators"] if row["calculator_kind"] == calculator)["output_bounds"]
        cited = cells[row_id]
        require(bounds["minimum"] == cited["minimum"] and bounds["maximum"] == cited["maximum"] and bounds["unit"] == cited["unit"], "Rule bounds disagree with the cited table")
    guideline, text = file_text("synthetic-guideline.md")
    flowchart, drawing = file_text("synthetic-flowchart.svg")
    scenario = source_row(pack, "scenario")["section"]
    require(f"## {scenario}" in text, "Scenario heading missing from the source")
    for branch in branches:
        require(branch["condition_text"] in drawing and branch["target_text"] in drawing, "Flowchart label missing from the original asset")
    guideline_sha = digest(guideline)
    flowchart_sha = digest(flowchart)
    asset_hashes = {row["local_path"]: row["checksum"] for row in pack["source_assets"]}
    require(asset_hashes["synthetic-guideline.md"] == guideline_sha, "Pack guideline hash drifted from the file")
    require(asset_hashes["synthetic-flowchart.svg"] == flowchart_sha, "Pack flowchart hash drifted from the file")
    return finish({
        "outcome": "reference", "reason": None, "scenario_section": scenario,
        "calculator_section": source_row(pack, "calculator")["section"],
        "fallback_section": source_row(pack, "fallback")["section"],
        "graph_section": source_row(pack, "graph")["section"],
        "dose_cells": cells["dose"], "fluid_cells": cells["fluid"], "branches": branches,
        "diagram_caption": next(item for item in index["content_items"] if item["kind"] == "diagram")["caption"],
        "dose_row": table_row(text, "Synthetic dose"), "fluid_row": table_row(text, "Synthetic fluid"),
        "guideline_sha256": guideline_sha, "flowchart_sha256": flowchart_sha,
    })


def evaluate_allergy(pack, case):
    allergen = case["allergen_code"]
    if allergen is None:
        return finish({"outcome": "not_evaluated", "reason": "unknown_allergy", "allergy_check_state": "not_evaluated", "value": None})
    hits = [rule for rule in pack["allergy_rules"]
            if primary_code(rule["from_allergen"]) == allergen and primary_code(rule["to_medication_or_class"]) == case["medication_code"]]
    if not hits:
        return finish({"outcome": "not_evaluated", "reason": "coverage_gap", "allergy_check_state": "not_evaluated", "value": None})
    require(len(hits) == 1, "Ambiguous allergy rule")
    rule = hits[0]
    alternatives = rule["candidate_alternatives"]
    require(rule["direction"] == "from_to", "Allergy direction changed")
    require(alternatives and all(item["requires_revalidation"] for item in alternatives), "Alternative cleared without revalidation")
    source = source_row(pack, rule["source_refs"][0])
    return finish({
        "outcome": "conflict", "reason": None, "safety_action": rule["safety_action"], "rule_id": rule["rule_id"],
        "allergy_check_state": "conflict", "alternative_codes": [primary_code(item["medication"]) for item in alternatives],
        "alternatives_require_revalidation": True, "source_id": rule["source_refs"][0], "section": source["section"], "value": None,
    })


def evaluate_unknowns(pack, case):
    templates = pack["handoff_templates"] if case["template_kind"] == "handoff" else pack["stabilization_checklists"]
    template = next(row for row in templates if row["template_id"] == case["template_id"])
    require(template["unknown_allowed"] is True, "Unknown fields must stay recordable")
    require(list(case["fields"]) == template["fields"], "Unknown-field case drifted from the template")
    unknown = [name for name in template["fields"] if case["fields"][name] is None]
    guessed = [name for name in template["fields"] if case["fields"][name] is not None]
    return withhold("unknown_fields", unknown_fields=unknown, guessed_fields=guessed)


def evaluate_pathway(pack, case):
    require(len(pack["syndromic_pathways"]) == 1, "Pathway set changed")
    pathway = pack["syndromic_pathways"][0]
    stages = [step["clinical_stage"] for step in pathway["steps"]]
    prerequisites = [item for step in pathway["steps"] for item in step["prerequisites"]]
    return finish({
        "outcome": "pathway", "reason": None, "pathway_id": pathway["pathway_id"], "concurrent_stages": stages,
        "prerequisites": prerequisites, "value": None,
    })


def evaluate_negative(bundle, case):
    if "domains" in case:
        require(tuple(case["domains"]) == EXCLUDED, "Deferred-domain case changed")
        require(all(domain not in ("maternity", "ncd") for domain in case["domains"]), "Deferred case includes a demonstration domain")
        return withhold("outside_demonstration")
    pack, _manifest = pairs(bundle)[case["pack_id"]]
    require(case["clinical_domain"] != pack["clinical_domain"], "Scope case does not cross domains")
    return withhold("scope_mismatch")


def evaluate(bundle, case):
    if case["kind"] == "negative":
        return evaluate_negative(bundle, case)
    pack, manifest = pairs(bundle)[case["pack_id"]]
    if case.get("clinical_domain") not in (None, pack["clinical_domain"]):
        return withhold("scope_mismatch")
    if case["kind"] == "branch":
        return evaluate_branch(pack, manifest, case)
    if case["kind"] == "calculator":
        return evaluate_calculator(pack, manifest, case)
    if case["kind"] == "reference":
        return evaluate_reference(pack, manifest, case)
    if case["kind"] == "allergy":
        return evaluate_allergy(pack, case)
    if case["kind"] == "unknown_fields":
        return evaluate_unknowns(pack, case)
    if case["kind"] == "pathway":
        return evaluate_pathway(pack, case)
    raise ValueError(f"Unknown case kind {case['kind']}")


def validate_catalog(catalog, bundle):
    require(catalog["synthetic"] is True and catalog["deployment_enabled"] is False and catalog["patient_use"] is False, "Catalog must stay synthetic")
    require(catalog["clinical_approval"] is False and catalog["source_edition"] == SOURCE_EDITION, "Catalog is not a clinical approval")
    require(tuple(catalog["included_packs"]) == INCLUDED and tuple(catalog["excluded_domains"]) == EXCLUDED, "Domain coverage drifted")
    review = catalog["review"]
    require(review["assigned_reviewer"] == "R3", "R3 reviews these cases")
    if review["status"] == "pending":
        require(review["reviewer_name"] is None and review["reviewed_on"] is None, "Pending review has a signature")
    elif review["status"] == "reviewed":
        require(bool(review["reviewer_name"]) and bool(review["reviewed_on"]), "Reviewed cases need the reviewer and date")
    else:
        raise ValueError("Unknown review status")
    ids = [case["id"] for case in catalog["cases"]]
    require(len(ids) == len(set(ids)) and ids, "Duplicate or empty cases")
    found = pairs(bundle)
    by_pack = {pack_id: [] for pack_id in INCLUDED}
    for case in catalog["cases"]:
        require(case.get("pack_id") in (*INCLUDED, None), "Case leaves the maternity/NCD demonstration")
        if case.get("pack_id"):
            by_pack[case["pack_id"]].append(case)
            require(case["pack_id"] in found, "Missing fixture")
    for pack_id, rows in by_pack.items():
        nodes = {row["expected"]["node_id"] for row in rows if row["kind"] == "branch"}
        require({"urgent", "review", "unknown"} <= nodes, f"{pack_id} is missing a branch")
        calculators = [row for row in rows if row["kind"] == "calculator"]
        require(any(row["expected"]["outcome"] == "value" and row["calculator_id"].endswith(".dose") for row in calculators), f"{pack_id} dose result missing")
        require(any(row["expected"]["outcome"] == "value" and row["calculator_id"].endswith(".fluid") for row in calculators), f"{pack_id} fluid result missing")
        require(any(row["expected"]["outcome"] == "blocked" and row["expected"]["value"] is None for row in calculators), f"{pack_id} bound block missing")
        require(any(row["expected"].get("reason") == "missing_input" and row["expected"]["value"] is None for row in calculators), f"{pack_id} missing-input withhold missing")
        require(any(row["kind"] == "reference" for row in rows), f"{pack_id} citation case missing")
        require(any(row["kind"] == "allergy" and row["expected"]["outcome"] == "conflict" for row in rows), f"{pack_id} allergy block missing")
        require(any(row["kind"] == "allergy" and row["expected"].get("reason") == "coverage_gap" for row in rows), f"{pack_id} coverage-gap case missing")
        require(any(row["kind"] == "unknown_fields" for row in rows), f"{pack_id} unknown-field case missing")
        require(any(row["kind"] == "pathway" for row in rows), f"{pack_id} pathway case missing")
    stable = {row["pack_id"]: row["expected"]["priority_band"] for row in catalog["cases"] if row["id"].endswith("-branch-stable")}
    unknown = {row["pack_id"]: row["expected"]["priority_band"] for row in catalog["cases"] if row["id"].endswith("-branch-unknown")}
    require(stable == {"fixture.mat": "clinical_time_sensitive", "fixture.ncd": "routine"}, "Stable-branch priorities drifted")
    require(unknown == {"fixture.mat": "clinical_time_sensitive", "fixture.ncd": "clinical_time_sensitive"}, "Unknown input must not fall through to routine NCD review")
    require(any(row["kind"] == "negative" and row["expected"]["reason"] == "outside_demonstration" for row in catalog["cases"]), "Deferred domains are not withheld")


def differences(expected, actual):
    keys = sorted(set(expected) | set(actual))
    return {key: {"expected": expected.get(key), "actual": actual.get(key)} for key in keys if expected.get(key) != actual.get(key)}


def run():
    bundle, catalog = load()
    validate_catalog(catalog, bundle)
    failures = []
    for case in catalog["cases"]:
        try:
            actual = evaluate(bundle, case)
            repeat = evaluate(bundle, case)
            if actual != repeat:
                failures.append(f"{case['id']}: result changed when repeated")
            elif actual != case["expected"]:
                failures.append(f"{case['id']}: {json.dumps(differences(case['expected'], actual), sort_keys=True)}")
        except (ValueError, KeyError, StopIteration) as exc:
            failures.append(f"{case['id']}: {exc}")
    if failures:
        raise SystemExit("FAIL\n" + "\n".join(failures))
    print(f"PASS: {len(catalog['cases'])} synthetic maternity/NCD expected cases; R3 review {catalog['review']['status']}; no clinical approval and no model call.")
    return len(catalog["cases"])


if __name__ == "__main__":
    run()
