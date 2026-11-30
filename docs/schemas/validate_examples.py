#!/usr/bin/env python3
"""Offline reference-schema/fixture checks. Not a clinical engine or release signer."""
import argparse
import copy
import hashlib
import json
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker, ValidationError
from referencing import Registry, Resource

HERE = Path(__file__).resolve().parent
EXAMPLES = HERE / "examples"


def artifact_hash(value):
    payload = {k: v for k, v in value.items() if k != "artifact_hash"}
    return hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":"),
                                     ensure_ascii=False).encode("utf-8")).hexdigest()


def walk(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk(child)


def indexed(rows, key):
    result = {row[key]: row for row in rows}
    require(len(result) == len(rows), f"Duplicate {key}")
    return result


def require(condition, message):
    if not condition:
        raise ValueError(message)


def acyclic(edges, roots):
    active, visited = set(), set()

    def visit(node):
        require(node in edges, f"Unresolved graph node: {node}")
        require(node not in active, f"Cyclic graph at {node}")
        if node in visited:
            return
        active.add(node)
        for child in edges[node]:
            visit(child)
        active.remove(node)
        visited.add(node)

    for root in roots:
        visit(root)
    return visited


def validators():
    schemas = [json.loads(p.read_text()) for p in sorted(HERE.glob("*.schema.json"))]
    for schema in schemas:
        Draft202012Validator.check_schema(schema)
    registry = Registry().with_resources((s["$id"], Resource.from_contents(s)) for s in schemas)
    # The registry only contains local schemas. No remote $ref retrieval is configured.
    return {s["$id"].rsplit("/", 1)[-1]: Draft202012Validator(
        s, registry=registry, format_checker=FormatChecker()) for s in schemas}


def validate(bundle, checks):
    checks["clinical_bundle.schema.json"].validate(bundle)
    packs = indexed(bundle["rule_packs"], "rule_pack_id")
    manifests = indexed(bundle["knowledge_manifests"], "knowledge_manifest_id")
    require(len(packs) == len(manifests), "Pack/manifest cardinality mismatch")
    used_manifests = set()
    for pack in packs.values():
        manifest = manifests.get(pack["knowledge_manifest_ref"]["id"])
        require(manifest is not None, "Missing knowledge_manifest")
        used_manifests.add(manifest["knowledge_manifest_id"])
        require(manifest["knowledge_manifest_version"] == pack["knowledge_manifest_ref"]["version"], "Manifest version mismatch")
        for field in ("clinical_domain", "presentation_code", "facility_tier", "terminology_bindings", "sources", "synthetic", "approval_status", "deployment_enabled", "effective_date", "expires_at"):
            require(pack[field] == manifest[field], f"Incompatible pair: {field}")
        require(manifest["rule_pack_ref"] == {"id": pack["rule_pack_id"], "version": pack["rule_pack_version"], "artifact_hash": pack["artifact_hash"]}, "Pack reference mismatch")
        require(manifest["indexed_assets"] == pack["source_assets"], "Missing/changed indexed asset")
        for artifact in (pack, manifest):
            require(artifact["artifact_hash"] == artifact_hash(artifact), "Artifact digest mismatch")
            require(date.fromisoformat(artifact["effective_date"]) < datetime.fromisoformat(artifact["expires_at"].replace("Z", "+00:00")).date(), "Invalid validity interval")

        sources = indexed(pack["sources"], "source_id")
        assets = indexed(pack["source_assets"], "asset_id")
        inputs = indexed(pack["inputs"], "input_id")
        indexed(pack["calculators"], "calculator_id")
        indexed(pack["red_flags"], "rule_id")
        indexed(pack["allergy_rules"], "rule_id")
        indexed(pack["syndromic_pathways"], "pathway_id")
        indexed(pack["stabilization_checklists"] + pack["handoff_templates"], "template_id")
        require(pack["synthetic"] or not any(s["synthetic"] for s in sources.values()), "Synthetic source in non-synthetic pack")
        for item in [*sources.values(), *assets.values()]:
            path = (EXAMPLES / item["local_path"]).resolve()
            require(path.is_relative_to(EXAMPLES) and path.is_file(), "Missing/out-of-bundle local asset")
            require(hashlib.sha256(path.read_bytes()).hexdigest() == item["checksum"], "Source/asset checksum mismatch")
        for source in sources.values():
            if "section" in source and source["local_path"].endswith(".md"):
                require(f"## {source['section']}\n" in (EXAMPLES / source["local_path"]).read_text(), "Unresolved source section")

        for node in walk(pack):
            if "source_refs" in node:
                require(set(node["source_refs"]) <= sources.keys(), "Unresolved source reference")
            if "primary_system" in node:
                require(sum(c["system"] == node["primary_system"] for c in node["coding"]) == 1, "Ambiguous/missing primary coding")
                keys = {(c["system"], c["code"], c["version"]) for c in node["coding"]}
                require(len(keys) == len(node["coding"]), "Duplicate coding identity")
            if "minimum" in node and "maximum" in node:
                require(Decimal(node["minimum"]) <= Decimal(node["maximum"]), "Reversed numeric bounds")
            if "input_id" in node:
                require(node["input_id"] in inputs, "Unresolved input reference")
                if "value" in node:
                    kind = inputs[node["input_id"]]["value_type"]
                    if kind == "boolean":
                        require(isinstance(node["value"], bool) and node["operator"] in ("eq", "ne"), "Invalid boolean condition")
                    elif kind == "decimal":
                        checks["rule_pack.schema.json"].evolve(schema={"$ref": "#/$defs/decimal"}).validate(node["value"])
                    else:
                        require(isinstance(node["value"], str) and node["operator"] in ("eq", "ne"), "Invalid coded condition")
            if "protocol_card_id" in node:
                require(node["protocol_card_id"] in assets and assets[node["protocol_card_id"]]["kind"] == "protocol_card", "Invalid protocol-card reference")
            if "red_flag_checklist_id" in node:
                require(node["red_flag_checklist_id"] in assets and assets[node["red_flag_checklist_id"]]["kind"] == "red_flag_checklist", "Invalid red-flag reference")
                require(set(node["source_asset_ids"]) <= assets.keys(), "Unresolved fallback source asset")
                kinds = {assets[i]["kind"] for i in node["source_asset_ids"]}
                require({"flowchart", "dosing_table"} <= kinds, "Incomplete visual fallback")

        tree = pack["triage_decision_tree"]
        nodes = indexed(tree["nodes"], "node_id")
        edges = {key: [n[k] for k in ("on_true", "on_false", "on_unknown")] if "condition" in n else [] for key, n in nodes.items()}
        require(acyclic(edges, [tree["entry_node_id"]]) == nodes.keys(), "Unreachable triage node")
        for pathway in pack["syndromic_pathways"]:
            steps = indexed(pathway["steps"], "step_id")
            acyclic({key: [p["step_id"] for p in n["prerequisites"]] for key, n in steps.items()}, steps)
        for calc in pack["calculators"]:
            if not calc["supported"]:
                continue
            needed = set(calc["required_inputs"])
            require(needed <= inputs.keys(), "Unknown required calculator input")
            used = {n["input_id"] for n in walk([calc["formula"], calc["eligibility"]]) if "input_id" in n}
            for adjustment in calc["adjustments"].values():
                used.update(adjustment["input_ids"])
                require(adjustment["mode"] != "unsupported", "Supported calculator has unsupported adjustment")
            require(used <= needed, "Calculator dependency absent from required_inputs")
            require(Decimal(calc["output_bounds"]["minimum"]) >= 0, "Negative dose/fluid bound")
            for n in walk(calc["formula"]):
                if "input_id" in n:
                    require(inputs[n["input_id"]]["value_type"] == "decimal", "Non-numeric formula input")
    require(used_manifests == manifests.keys(), "Unpaired manifest")


def refresh_hashes(bundle):
    """Keep negative tests from passing solely because their digest was stale."""
    for pack in bundle["rule_packs"]:
        pack["artifact_hash"] = artifact_hash(pack)
    for manifest in bundle["knowledge_manifests"]:
        pack = next(p for p in bundle["rule_packs"] if p["rule_pack_id"] == manifest["rule_pack_ref"]["id"])
        manifest["rule_pack_ref"]["artifact_hash"] = pack["artifact_hash"]
        manifest["artifact_hash"] = artifact_hash(manifest)


def self_test(bundle, checks):
    mutations = [
        ("unknown domain", lambda p: p.update(clinical_domain="tb_only")),
        ("missing RxNorm binding", lambda p: p["terminology_bindings"].pop("rxnorm")),
        ("legacy primary ICD system", lambda p: p["terminology_bindings"]["icd-10"].update(system="http://hl7.org/fhir/sid/icd-10-cm")),
        ("string instead of coding array", lambda p: p["presentation_code"].update(coding="O72")),
        ("missing coding version", lambda p: p["presentation_code"]["coding"][0].pop("version")),
        ("synthetic activation", lambda p: p.update(deployment_enabled=True)),
        ("synthetic approval", lambda p: p.update(approval_status="approved")),
        ("missing citation locator", lambda p: p["sources"][0].pop("section")),
        ("missing source version", lambda p: p["sources"][0].pop("guideline_version")),
        ("missing source effective date", lambda p: p["sources"][0].pop("effective_date")),
        ("unknown source", lambda p: p["allergy_rules"][0].update(source_refs=["missing"])),
        ("unsafe alternative", lambda p: p["allergy_rules"][0]["candidate_alternatives"][0].update(requires_revalidation=False)),
        ("missing dosing minimum", lambda p: p["calculators"][0]["output_bounds"].pop("minimum")),
        ("reversed bounds", lambda p: p["calculators"][0]["output_bounds"].update(minimum="11", maximum="10")),
        ("missing pregnancy adjustment", lambda p: p["calculators"][0]["adjustments"].pop("pregnancy")),
        ("untracked calculator input", lambda p: p["calculators"][0]["required_inputs"].remove("renal_factor")),
        ("unknown expression operator", lambda p: p["calculators"][0]["formula"].update(operator="eval")),
        ("cycle in triage", lambda p: p["triage_decision_tree"]["nodes"][0].update(on_unknown="entry")),
        ("missing fallback asset", lambda p: p["fallback_refs"].update(source_asset_ids=["missing"])),
        ("unknown clinical stage", lambda p: p["syndromic_pathways"][0]["steps"][0].update(clinical_stage="billing_gate")),
        ("invalid boolean condition", lambda p: p["triage_decision_tree"]["nodes"][0]["condition"].update(value="true")),
        ("invalid validity interval", lambda p: p.update(expires_at="2020-01-01T00:00:00Z")),
    ]
    for label, mutate in mutations:
        bad = copy.deepcopy(bundle)
        mutate(bad["rule_packs"][0])
        # Mirror shared fields so pair mismatches cannot mask their intended tests.
        for key in ("clinical_domain", "presentation_code", "terminology_bindings", "sources", "effective_date", "expires_at"):
            bad["knowledge_manifests"][0][key] = copy.deepcopy(bad["rule_packs"][0][key])
        refresh_hashes(bad)
        try:
            validate(bad, checks)
        except (ValueError, ValidationError):
            pass
        else:
            raise AssertionError(f"Negative case unexpectedly accepted: {label}")
    concept = copy.deepcopy(bundle["rule_packs"][0]["presentation_code"])
    # Structural extensibility only: deliberately synthetic, not an ICD-11 mapping.
    concept["coding"].append({"system": "http://id.who.int/icd/release/11/mms", "code": "SYNTHETIC-NOT-A-VALID-CODE", "display": "Future slot shape only", "version": "unprovisioned-fixture"})
    schema = {"$ref": "https://offline-clinical.invalid/schemas/rule_pack.schema.json#/$defs/concept"}
    checks["rule_pack.schema.json"].evolve(schema=schema).validate(concept)
    print(f"PASS: {len(mutations)} invalid mutations rejected; optional coding slot accepted.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    checks = validators()
    bundle = json.loads((EXAMPLES / "multi_disease_bundle.json").read_text())
    validate(bundle, checks)
    print("PASS: 3 Draft 2020-12 schemas; 2 synthetic packs and 2 manifests; hashes, citations, assets, bounds and graph references.")
    if args.self_test:
        self_test(bundle, checks)
    print("Reference verification only: no clinical approval, executable clinical engine or outcome benchmark is established.")


if __name__ == "__main__":
    main()
