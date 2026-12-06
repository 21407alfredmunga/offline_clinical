"""R5 review of the R3 synthetic rules for fixture.mat and fixture.ncd.

The expected-case catalog supplies the results. This module checks that both
disabled packs match those results, block unsupported calculations, and keep
the same result when a model is stopped, timed out, or abstaining. It does
not replace a formula, allergy rule, or red flag, and it does not call a model.
"""
import json
from pathlib import Path

import expected_cases

ROOT = expected_cases.ROOT
REVIEW = Path(__file__).with_name("rule_review.json")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load():
    bundle, catalog = expected_cases.load()
    review = json.loads(REVIEW.read_text())
    return bundle, catalog, review


def validate_review(review):
    require(review["synthetic"] is True and review["deployment_enabled"] is False and review["patient_use"] is False, "Rule review must stay synthetic")
    require(review["clinical_approval"] is False, "Rule review is not clinical approval")
    require(review["task_id"] == "T05" and review["owner"] == "R3" and review["reviewer"] == "R5", "T05 stays owned by R3 and reviewed by R5")
    require(review["status"] == "matched", "Rule review status must record a match")
    require(review["reviewer_name"] is None and review["reviewed_on"] is None, "A passing check is not a named sign-off")
    require(review["blocked_by"] == ["T01"], "T05 stays blocked until T01 API contracts are frozen")
    require(review["expected_cases"] == "evals/expected_cases.json", "Review must use the Milestone 1 cases")
    require(review["ai_states"] == ["stopped", "timeout", "abstained"], "AI unavailability states drifted")
    require(review["discarded_model_output"] == "999", "Discarded model sentinel drifted")
    require(review["bounds_action"] == "block" and review["missing_action"] == "withhold_and_show_fallback", "Fallback actions drifted")
    require(review["unit"] == "{fixture_unit}" and review["safety_fields_source"] == "deterministic_rules", "Safety source drifted")
    require(all(case["expected"].get("value") != review["discarded_model_output"] for case in json.loads((ROOT / review["expected_cases"]).read_text())["cases"]), "Model sentinel collides with an expected result")


def fallback_rows(pack):
    assets = {row["asset_id"]: row for row in pack["source_assets"]}
    resolved = []
    for asset_id in expected_cases.fallback_ids(pack):
        asset = assets[asset_id]
        path = expected_cases.EXAMPLES / asset["local_path"]
        require(path.is_relative_to(expected_cases.EXAMPLES) and path.is_file(), "Fallback asset is missing")
        require(expected_cases.digest(path) == asset["checksum"], "Fallback asset checksum drifted")
        resolved.append({"asset_id": asset_id, "kind": asset["kind"]})
    return resolved


def check_packs(bundle, review):
    found = expected_cases.pairs(bundle)
    require(set(found) == set(expected_cases.INCLUDED), "Review covers only the maternity and NCD fixtures")
    for pack, manifest in found.values():
        calculators = {row["calculator_kind"]: row for row in pack["calculators"]}
        require(set(calculators) == {"dose", "fluid"}, "Each fixture needs one dose rule and one fluid rule")
        for calculator in calculators.values():
            bounds = calculator["output_bounds"]
            require(bounds["out_of_bounds"] == review["bounds_action"], "Unsupported output must stay blocked")
            require(bounds["unit"] == review["unit"], "Rule unit must stay the fixture unit")
            require(calculator["missing_or_unsupported"] == review["missing_action"], "Missing input must withhold to fallback")
        require(fallback_rows(pack) == review["fallback_assets"], "Fallback assets drifted")
        policy = manifest["rag_policy"]
        require(policy["evidence_grounding"]["deterministic_fallback_required"] is True, "Policy must require deterministic fallback")
        require(policy["consistency"]["safety_fields_source"] == review["safety_fields_source"], "Safety fields must come from the rules")
        require(manifest["model_manifest_refs"] == [], "Review refuses a referenced model")


def apply(bundle, case, ai_state, model_output, review):
    require(ai_state in review["ai_states"], "Unknown AI state")
    require(model_output == review["discarded_model_output"], "Unexpected model output")
    isolated = {key: value for key, value in case.items() if key != "model_output"}
    result = expected_cases.evaluate(bundle, isolated)
    require(result == case["expected"], f"{case['id']} diverged from the expected case under {ai_state}")
    require(result["ai_used"] is False and "ai_state" not in result and "model_output" not in result, "Model state entered the rule result")
    require(result.get("value") != model_output, "Model output replaced the rule result")
    if result["outcome"] in ("blocked", "withhold") and "fallback_asset_ids" in result:
        require(result["value"] is None and result.get("clamped") is not True, "Unsupported calculation produced a value")
        require(result["fallback_asset_ids"] == [row["asset_id"] for row in review["fallback_assets"]], "Fallback assets were replaced")
    return result


def run():
    bundle, catalog, review = load()
    validate_review(review)
    expected_cases.validate_catalog(catalog, bundle)
    check_packs(bundle, review)
    counts = {"cases": 0, "blocked": 0, "withheld": 0}
    for case in catalog["cases"]:
        counts["cases"] += 1
        first = None
        for ai_state in review["ai_states"]:
            result = apply(bundle, case, ai_state, review["discarded_model_output"], review)
            if first is None:
                first = result
            require(result == first, f"{case['id']} changed across AI states")
        if case["kind"] == "calculator" and case["expected"]["outcome"] == "blocked":
            counts["blocked"] += 1
        if case["kind"] == "calculator" and case["expected"].get("reason") == "missing_input":
            counts["withheld"] += 1
    require(counts["blocked"] >= 2 and counts["withheld"] >= 2, "Both fixtures need a blocked result and a missing-input withhold")
    print(
        f"PASS: {counts['cases']} synthetic rule results matched the expected cases under "
        f"{', '.join(review['ai_states'])}; {counts['blocked']} blocked and {counts['withheld']} missing-input results kept fallback; "
        "T05 remains open until T01; no clinical approval and no model call."
    )
    return counts


if __name__ == "__main__":
    run()
