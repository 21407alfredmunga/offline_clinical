#!/usr/bin/env python3
"""Offline reference-schema/fixture checks. Not a clinical engine or release signer."""
import argparse
import copy
import hashlib
import json
import re
import xml.etree.ElementTree as ET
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


def validate_vocabulary():
    definitions = json.loads((HERE / "platform_contract.schema.json").read_text())["$defs"]
    docs = HERE.parent
    contracts = (docs / "CONTRACTS.md").read_text()
    table = contracts.split("<!-- BEGIN CHECKED VOCABULARY -->", 1)[1].split("<!-- END CHECKED VOCABULARY -->", 1)[0]
    rows = {}
    for line in table.splitlines():
        values = re.findall(r"`([^`]+)`", line)
        if values:
            require(values[0] not in rows, "Duplicate vocabulary definition")
            rows[values[0]] = values[1:]
    require(rows == {k: v["enum"] for k, v in definitions.items()}, "Contract/schema vocabulary drift")
    ai = (docs / "AI.md").read_text()
    for heading, key in (("Restricted graph", "assistant_intent"), ("Five advisory modalities", "ai_modality")):
        section = ai.split(f"## {heading}\n", 1)[1].split("\n## ", 1)[0]
        values = [v for v in re.findall(r"^\| `([^`]+)` \|", section, re.M) if v != key]
        require(values == definitions[key]["enum"], f"AI {key} drift")
    architecture = (docs / "ARCHITECTURE.md").read_text()
    tables = architecture.split("Planned logical tables: ", 1)[1].split("\n", 1)[0]
    require(re.findall(r"`([^`]+)`", tables) == definitions["persistence_table"]["enum"], "Persistence table drift")
    resources = contracts.split("Use typed projections including ", 1)[1].split(";", 1)[0]
    require(re.findall(r"`([^`]+)`", resources) == definitions["local_resource_type"]["enum"], "Resource type drift")
    security = (docs / "SECURITY.md").read_text()
    roles = next(line for line in security.splitlines() if line.startswith("| Capability |"))
    require(re.findall(r"`([^`]+)`", roles) == definitions["core_role"]["enum"], "RBAC role drift")
    ui = (docs / "UI.md").read_text().split("## Adaptive role workspaces and solo-shift\n", 1)[1].split("\n## ", 1)[0]
    require(re.findall(r"^\| `([^`]+)`", ui, re.M) == definitions["core_role"]["enum"][:4], "UI clinical workspace role drift")
    access = (docs / "DATA_ACCESS.md").read_text()
    for heading, key in (("Deterministic modality preprocessing", "accessor_data_source"),
                         ("Typed streams, errors and resource isolation", "data_accessor_error_code")):
        section = access.split(f"## {heading}\n", 1)[1].split("\n## ", 1)[0]
        found = [v for v in re.findall(r"^\| `([^`]+)` \|", section, re.M) if v in definitions[key]["enum"]]
        require(found == definitions[key]["enum"], f"Data access {key} drift")
    report_kinds = contracts.split("`report_kind = ", 1)[1].split("`", 1)[0].split(" | ")
    require(report_kinds == definitions["report_kind"]["enum"], "Report kind drift")


def chunk_text(item):
    """Fixture token-count input; production builds must use their pinned tokenizer."""
    values = [item.get("text", ""), item["caption"]]
    if "table" in item:
        table = item["table"]
        values.extend(c["label"] for c in table["columns"])
        values.extend(v for row in table["rows"] for v in row["cells"].values())
        values.extend([table["units"], *table["footnotes"]])
    values.extend(v for b in item.get("branches", []) for k, v in b.items()
                  if k in ("condition_text", "target_text"))
    return "\n".join(values)


def validate_build_integrity(pack, manifest):
    card = pack["build_card_ref"]
    require(card == manifest["build_card_ref"], "Pack/manifest build-card mismatch")
    path = (EXAMPLES / card["local_path"]).resolve()
    require(path.is_relative_to(EXAMPLES) and path.is_file(), "Missing/outside build card")
    require(hashlib.sha256(path.read_bytes()).hexdigest() == card["sha256"], "Build-card SHA-256 mismatch")
    index = manifest["guideline_index"]
    integrity = index["build"]["integrity"]
    require(integrity["index_embedder"] == integrity["query_embedder"], "Index/query embedder metadata mismatch")
    embedded = integrity["index_embedder"] is not None
    require(embedded == (manifest["retrieval"]["vector_index_version"] is not None), "Vector/index metadata mismatch")
    require(embedded == (index["build"]["embedding_version"] is not None), "Build/embedder metadata mismatch")
    if pack["synthetic"]:
        require(integrity["evaluation_status"] in ("not_run", "reference_only"), "Synthetic clinical evaluation claim")
    sources = indexed(pack["sources"], "source_id")
    sections = index["sections"]
    require([s["ordinal"] for s in sections] == list(range(len(sections))), "Invalid section ordering")
    # For the local Markdown fixture, prove recorded sections follow original order.
    last_position = {}
    for section in sections:
        for ref in section["source_refs"]:
            source = sources[ref]
            source_path = (EXAMPLES / source["local_path"]).resolve()
            require(source_path.is_relative_to(EXAMPLES) and source_path.is_file(), "Invalid build source path")
            if source_path.suffix == ".md":
                source_text = source_path.read_text(encoding="utf-8", errors="strict")
                position = source_text.find(f"## {source['section']}\n")
                require(position >= 0 and position >= last_position.get(source_path, -1), "Source page/section order mismatch")
                last_position[source_path] = position
    section_order = {s["section_id"]: s["ordinal"] for s in sections}
    positions = [section_order[c["parent_section_id"]] for c in index["content_items"]]
    require(positions == sorted(positions), "Content reading order mismatch")
    for item in index["content_items"]:
        text = chunk_text(item)
        require("\ufffd" not in text and not re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", text), "Corrupt/control glyph in chunk")
        require(item["chunk_tokens"] <= integrity["max_chunk_tokens"], "Oversized guideline chunk")
        if integrity["tokenizer_id"] == "fixture-whitespace-v1":
            require(pack["synthetic"], "Fixture tokenizer in clinical artifact")
            require(item["chunk_tokens"] == len(re.findall(r"\S+", text)), "Incorrect fixture chunk count")


def validate_guideline_index(pack, manifest):
    index = manifest["guideline_index"]
    require(pack["guideline_index_ref"] == {"id": index["index_id"], "version": index["index_version"]}, "Guideline index reference mismatch")
    require(index["synthetic"] == pack["synthetic"], "Guideline index synthetic mismatch")
    require(index["artifact_hash"] == artifact_hash(index), "Guideline index digest mismatch")
    require(manifest["retrieval"]["graph_version"] == index["index_version"], "Graph version mismatch")
    sources = indexed(pack["sources"], "source_id")
    assets = indexed(pack["source_assets"], "asset_id")
    sections = indexed(index["sections"], "section_id")
    contents = indexed(index["content_items"], "content_id")
    nodes = indexed(index["nodes"], "node_id")
    edges = indexed(index["edges"], "edge_id")
    for item in walk(index):
        if "source_refs" in item:
            require(set(item["source_refs"]) <= sources.keys(), "Unresolved index source")
        if "primary_system" in item:
            require(sum(c["system"] == item["primary_system"] for c in item["coding"]) == 1, "Ambiguous graph concept primary coding")
    asset_kinds = {"passage": {"protocol_card", "text_excerpt"}, "table": {"dosing_table", "reference_table"}, "flowchart": {"flowchart"}, "diagram": {"diagram"}}
    for item in contents.values():
        require(item["parent_section_id"] in sections, "Unresolved parent section")
        require(item["asset_id"] in assets, "Unresolved indexed asset")
        asset = assets[item["asset_id"]]
        require(set(item["source_refs"]) <= set(sections[item["parent_section_id"]]["source_refs"]) & set(asset["source_refs"]), "Content/parent/asset citation mismatch")
        if item["kind"] == "caption":
            target = contents.get(item["caption_of"])
            require(target is not None and target["kind"] in ("table", "flowchart", "diagram"), "Invalid caption target")
            require(target["asset_id"] == item["asset_id"] and target["parent_section_id"] == item["parent_section_id"], "Detached caption")
        else:
            require(asset["kind"] in asset_kinds[item["kind"]], "Content/asset kind mismatch")
        path = (EXAMPLES / asset["local_path"]).resolve()
        require(path.is_relative_to(EXAMPLES) and path.is_file(), "Index asset outside bundle")
        if "table" in item:
            table = item["table"]
            columns = indexed(table["columns"], "column_id")
            indexed(table["rows"], "row_id")
            for row in table["rows"]:
                require(row["cells"].keys() == columns.keys(), "Missing/extra table cell")
                if path.suffix == ".md":
                    source_row = "| " + " | ".join(row["cells"][c] for c in columns) + " |"
                    require(source_row in path.read_text().replace("`", ""), "Table cells differ from fixture source")
        if "branches" in item:
            indexed(item["branches"], "branch_id")
            if path.suffix == ".svg":
                labels = {el.text for el in ET.fromstring(path.read_text()).iter() if el.tag.endswith("}text")}
                for branch in item["branches"]:
                    require(branch["condition_text"] in labels and branch["target_text"] in labels, "Flowchart branch differs from fixture source")
    validate_build_integrity(pack, manifest)
    for item in [*nodes.values(), *edges.values()]:
        require(set(item["content_ids"]) <= contents.keys(), "Unresolved graph content")
        cited = {s for cid in item["content_ids"] for s in contents[cid]["source_refs"]}
        require(set(item["source_refs"]) <= cited, "Graph citation not supported by linked content")
    for edge in edges.values():
        require(edge["from_node_id"] in nodes and edge["to_node_id"] in nodes, "Unresolved graph endpoint")
    rule_ids = {x[k] for x in walk(pack) for k in ("rule_id", "calculator_id", "pathway_id", "node_id", "step_id") if k in x and "content_ids" not in x}
    indexed(pack["guideline_links"], "rule_id")
    for link in pack["guideline_links"]:
        require(link["rule_id"] in rule_ids, "Unresolved guideline rule link")
        require(set(link["content_ids"]) <= contents.keys(), "Unresolved rule content link")
        require(set(link["graph_node_ids"]) <= nodes.keys() and set(link["graph_edge_ids"]) <= edges.keys(), "Unresolved rule graph link")
        for eid in link["graph_edge_ids"]:
            require({edges[eid]["from_node_id"], edges[eid]["to_node_id"]} <= set(link["graph_node_ids"]), "Rule link omits graph endpoint")


def validate(bundle, checks):
    checks["clinical_bundle.schema.json"].validate(bundle)
    packs = indexed(bundle["rule_packs"], "rule_pack_id")
    manifests = indexed(bundle["knowledge_manifests"], "knowledge_manifest_id")
    require(len(packs) == len(manifests), "Pack/manifest cardinality mismatch")
    validate_models(bundle, checks, packs)
    policies = {}
    for manifest in manifests.values():
        policy = manifest["rag_policy"]
        identity = (policy["policy_id"], policy["policy_version"])
        require(policies.setdefault(identity, policy) == policy, "RAG policy identity reused for different content")
    dependencies = {key: [d["id"] for d in p["dependencies"]] for key, p in packs.items()}
    acyclic(dependencies, packs)
    used_manifests = set()
    for pack in packs.values():
        indexed(pack["dependencies"], "id")
        for dependency in pack["dependencies"]:
            target = packs[dependency["id"]]
            require(dependency == {"id": target["rule_pack_id"], "version": target["rule_pack_version"], "artifact_hash": target["artifact_hash"]}, "Dependency version/hash mismatch")
            require(pack["synthetic"] or not target["synthetic"], "Synthetic dependency in non-synthetic pack")
            require(not pack["deployment_enabled"] or target["deployment_enabled"], "Disabled dependency in enabled pack")
        manifest = manifests.get(pack["knowledge_manifest_ref"]["id"])
        require(manifest is not None, "Missing knowledge_manifest")
        used_manifests.add(manifest["knowledge_manifest_id"])
        require(manifest["knowledge_manifest_version"] == pack["knowledge_manifest_ref"]["version"], "Manifest version mismatch")
        for field in ("clinical_domain", "presentation_code", "facility_tier", "terminology_bindings", "sources", "synthetic", "approval_status", "deployment_enabled", "effective_date", "expires_at"):
            require(pack[field] == manifest[field], f"Incompatible pair: {field}")
        require(manifest["rule_pack_ref"] == {"id": pack["rule_pack_id"], "version": pack["rule_pack_version"], "artifact_hash": pack["artifact_hash"]}, "Pack reference mismatch")
        require(manifest["indexed_assets"] == pack["source_assets"], "Missing/changed indexed asset")
        validate_guideline_index(pack, manifest)
        model_refs = manifest["model_manifest_refs"]
        require(len({(m["id"], m["ai_modality"]) for m in model_refs}) == len(model_refs), "Ambiguous model reference")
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
        for item in [*sources.values(), *assets.values()]:
            if "section" in item and item["local_path"].endswith(".md"):
                require(f"## {item['section']}\n" in (EXAMPLES / item["local_path"]).read_text(), "Unresolved source/asset section")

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
            formula_inputs = {n["input_id"] for n in walk(calc["formula"]) if "input_id" in n}
            eligibility_inputs = {n["input_id"] for n in walk(calc["eligibility"]) if "input_id" in n}
            used = formula_inputs | eligibility_inputs
            for adjustment in calc["adjustments"].values():
                adjustment_inputs = set(adjustment["input_ids"])
                used.update(adjustment_inputs)
                require(adjustment["mode"] != "unsupported", "Supported calculator has unsupported adjustment")
                if adjustment["mode"] in ("formula_input", "eligibility"):
                    bound_inputs = formula_inputs if adjustment["mode"] == "formula_input" else eligibility_inputs
                    require(adjustment_inputs and adjustment_inputs <= bound_inputs, "Adjustment not bound to its formula/eligibility inputs")
                else:
                    require(not adjustment_inputs, "Inapplicable adjustment declares inputs")
            require(used <= needed, "Calculator dependency absent from required_inputs")
            require(Decimal(calc["output_bounds"]["minimum"]) >= 0, "Negative dose/fluid bound")
            for n in walk(calc["formula"]):
                if "input_id" in n:
                    require(inputs[n["input_id"]]["value_type"] == "decimal", "Non-numeric formula input")
    require(used_manifests == manifests.keys(), "Unpaired manifest")


def validate_models(bundle, checks, packs):
    models = indexed(bundle.get("model_manifests", []), "model_manifest_id")
    used = set()
    for model in models.values():
        checks["model_manifest.schema.json"].validate(model)
        require(model["artifact_hash"] == artifact_hash(model), "Model digest mismatch")
        thinking = model["deployment"].get("thinking_budget", 0)
        require(thinking <= model["deployment"]["max_output_tokens"], "thinking_budget exceeds max_output_tokens")
        require(date.fromisoformat(model["effective_date"]) < datetime.fromisoformat(model["expires_at"].replace("Z", "+00:00")).date(), "Invalid model validity interval")
        indexed(model["rule_pack_refs"], "id")
        for ref in model["rule_pack_refs"]:
            pack = packs.get(ref["id"])
            require(pack is not None, "Unresolved model pack")
            require(ref == {"id": pack["rule_pack_id"], "version": pack["rule_pack_version"], "artifact_hash": pack["artifact_hash"]}, "Model pack version/hash mismatch")
            require(all(model["scope"][k] == pack[k] for k in ("clinical_domain", "presentation_code", "facility_tier")), "Model pack scope mismatch")
            require(model["synthetic"] or not pack["synthetic"], "Synthetic pack in non-synthetic model")
            require(not model["deployment_enabled"] or pack["deployment_enabled"], "Enabled model with disabled pack")
    for manifest in bundle["knowledge_manifests"]:
        for ref in manifest["model_manifest_refs"]:
            model = models.get(ref["id"])
            require(model is not None, "Unresolved model payload")
            require(ref == {"id": model["model_manifest_id"], "version": model["model_manifest_version"], "artifact_hash": model["artifact_hash"], "ai_modality": model["ai_modality"]}, "Model reference version/hash/modality mismatch")
            require(manifest["rule_pack_ref"] in model["rule_pack_refs"], "Model not compatible with referencing pack")
            require(manifest["synthetic"] or not model["synthetic"], "Synthetic model in non-synthetic manifest")
            require(not model["deployment_enabled"] or manifest["deployment_enabled"], "Enabled model with disabled manifest")
            used.add(ref["id"])
    require(used == models.keys(), "Unreferenced model payload")


def refresh_hashes(bundle):
    """Keep negative tests from passing solely because their digest was stale."""
    for pack in bundle["rule_packs"]:
        pack["artifact_hash"] = artifact_hash(pack)
    for manifest in bundle["knowledge_manifests"]:
        if "guideline_index" in manifest:
            manifest["guideline_index"]["artifact_hash"] = artifact_hash(manifest["guideline_index"])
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
        ("formula adjustment without inputs", lambda p: p["calculators"][0]["adjustments"]["weight"].update(input_ids=[])),
        ("non-formula adjustment input", lambda p: p["calculators"][0]["adjustments"]["weight"].update(input_ids=["age_eligible"])),
        ("unresolved visual section", lambda p: p["source_assets"][0].update(section="Missing section")),
        ("untracked calculator input", lambda p: p["calculators"][0]["required_inputs"].remove("renal_factor")),
        ("unknown expression operator", lambda p: p["calculators"][0]["formula"].update(operator="eval")),
        ("cycle in triage", lambda p: p["triage_decision_tree"]["nodes"][0].update(on_unknown="entry")),
        ("missing fallback asset", lambda p: p["fallback_refs"].update(source_asset_ids=["missing"])),
        ("graph-dependent fallback", lambda p: p["fallback_refs"].update(access_path="graph_query")),
        ("missing fallback access path", lambda p: p["fallback_refs"].pop("access_path")),
        ("incomplete visual fallback", lambda p: p["fallback_refs"].update(source_asset_ids=p["fallback_refs"]["source_asset_ids"][:1])),
        ("duplicate fallback asset", lambda p: p["fallback_refs"].update(source_asset_ids=[p["fallback_refs"]["source_asset_ids"][0]] * 2)),
        ("unknown clinical stage", lambda p: p["syndromic_pathways"][0]["steps"][0].update(clinical_stage="billing_gate")),
        ("invalid boolean condition", lambda p: p["triage_decision_tree"]["nodes"][0]["condition"].update(value="true")),
        ("invalid validity interval", lambda p: p.update(expires_at="2020-01-01T00:00:00Z")),
        ("unresolved dependency", lambda p: p["dependencies"].append({"id": "missing", "version": "3.0.0", "artifact_hash": "0" * 64})),
        ("self dependency", lambda p: p["dependencies"].append({"id": p["rule_pack_id"], "version": p["rule_pack_version"], "artifact_hash": "0" * 64})),
        ("unpinned dependency", lambda p: p["dependencies"].append({"id": "fixture.ncd", "version": "3.0.0"})),
        ("wrong dependency hash", lambda p: p["dependencies"].append({"id": "fixture.ncd", "version": "3.0.0", "artifact_hash": "0" * 64})),
        ("unresolved guideline rule", lambda p: p["guideline_links"][0].update(rule_id="missing")),
        ("unresolved guideline content", lambda p: p["guideline_links"][0].update(content_ids=["missing"])),
        ("wrong index version", lambda p: p["guideline_index_ref"].update(version="9.0.0")),
    ]
    for label, mutate in mutations:
        bad = copy.deepcopy(bundle)
        mutate(bad["rule_packs"][0])
        # Mirror shared fields so pair mismatches cannot mask their intended tests.
        for key in ("clinical_domain", "presentation_code", "terminology_bindings", "sources", "effective_date", "expires_at"):
            bad["knowledge_manifests"][0][key] = copy.deepcopy(bad["rule_packs"][0][key])
        bad["knowledge_manifests"][0]["indexed_assets"] = copy.deepcopy(bad["rule_packs"][0]["source_assets"])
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
    linked = copy.deepcopy(bundle)
    target = linked["rule_packs"][1]
    linked["rule_packs"][0]["dependencies"] = [{"id": target["rule_pack_id"], "version": target["rule_pack_version"], "artifact_hash": target["artifact_hash"]}]
    refresh_hashes(linked)
    validate(linked, checks)  # Shape only; this is not approved cross-domain clinical composition.
    vocabulary = json.loads((HERE / "platform_contract.schema.json").read_text())
    for domain in vocabulary["$defs"]["clinical_domain"]["enum"]:
        scoped = copy.deepcopy(bundle)
        scoped["rule_packs"][0]["clinical_domain"] = domain
        scoped["knowledge_manifests"][0]["clinical_domain"] = domain
        refresh_hashes(scoped)
        validate(scoped, checks)  # Schema reuse, not clinical applicability of this synthetic scenario.
    print("PASS: all six domains use the same pack/manifest contract; no clinical coverage is implied.")
    for key, definition in vocabulary["$defs"].items():
        checker = checks["platform_contract.schema.json"].evolve(schema=definition)
        for value in definition["enum"]:
            checker.validate(value)
        require(not checker.is_valid("undeclared_value"), f"Open enum: {key}")
    for bad_ref in (
        {"id": "fixture.model", "version": "1.0.0", "artifact_hash": "0" * 64, "ai_modality": "autonomous_diagnosis"},
        {"id": "fixture.model", "version": "1.0.0", "ai_modality": "nlp_structuring"},
    ):
        bad = copy.deepcopy(bundle)
        bad["knowledge_manifests"][0]["model_manifest_refs"] = [bad_ref]
        refresh_hashes(bad)
        require(not checks["clinical_bundle.schema.json"].is_valid(bad), "Invalid model reference accepted")
    print(f"PASS: {len(vocabulary['$defs'])} closed vocabularies; pinned dependency accepted; unknown modality and unpinned model reference rejected.")
    graph_mutations = [
        ("bedside parsing", lambda i: i["build"].update(execution_location="clinic_node")),
        ("missing extraction review", lambda i: i["build"].pop("extraction_review_ref")),
        ("unbounded traversal", lambda i: i["lookup_limits"].update(max_hops=100)),
        ("missing parent", lambda i: i["content_items"][0].update(parent_section_id="missing")),
        ("wrong parent citation", lambda i: i["content_items"][1].update(parent_section_id="scenario")),
        ("missing table cell", lambda i: i["content_items"][1]["table"]["rows"][0]["cells"].pop("maximum")),
        ("changed table value", lambda i: i["content_items"][1]["table"]["rows"][0]["cells"].update(maximum="999")),
        ("changed flowchart branch", lambda i: i["content_items"][2]["branches"][0].update(target_text="Safe to discharge")),
        ("detached caption", lambda i: i["content_items"][5].update(caption_of="bounds")),
        ("uncited relationship", lambda i: i["edges"][0].update(source_refs=[])),
        ("unknown relationship", lambda i: i["edges"][0].update(relation="automatically_prescribe")),
        ("unresolved graph endpoint", lambda i: i["edges"][0].update(to_node_id="missing")),
        ("duplicate graph ID", lambda i: i["nodes"].append(copy.deepcopy(i["nodes"][0]))),
        ("wrong graph content citation", lambda i: i["edges"][0].update(content_ids=["bounds"])),
    ]
    for label, mutate in graph_mutations:
        bad = copy.deepcopy(bundle)
        mutate(bad["knowledge_manifests"][0]["guideline_index"])
        refresh_hashes(bad)
        try:
            validate(bad, checks)
        except (ValueError, ValidationError):
            pass
        else:
            raise AssertionError(f"Invalid guideline index accepted: {label}")
    print(f"PASS: {len(graph_mutations)} invalid multimodal/graph mutations rejected; source table cells and flowchart labels checked.")
    storage_mutations = [
        ("missing storage contract", lambda r: r.pop("storage_contract")),
        ("clinical graph storage", lambda r: r["storage_contract"].update(scope="clinical_records")),
        ("mutable bedside graph", lambda r: r["storage_contract"].update(access_mode="read_write")),
        ("patient memory graph", lambda r: r["storage_contract"].update(patient_data_allowed=True)),
        ("graph safety authority", lambda r: r["storage_contract"].update(clinical_authority=True)),
        ("generated query", lambda r: r["storage_contract"].update(model_generated_queries_allowed=True)),
        ("zero background budget", lambda r: r["storage_contract"].update(shared_background_budget_bytes=0)),
        ("blocking store recovery", lambda r: r["storage_contract"].update(failure_behavior="wait_for_rebuild")),
        ("missing exact lookup", lambda r: r.update(exact_asset_lookup=False)),
    ]
    for index in range(len(bundle["knowledge_manifests"])):
        for label, mutate in storage_mutations:
            bad = copy.deepcopy(bundle)
            mutate(bad["knowledge_manifests"][index]["retrieval"])
            refresh_hashes(bad)
            try:
                validate(bad, checks)
            except (ValueError, ValidationError):
                pass
            else:
                raise AssertionError(f"Invalid retrieval storage contract accepted: {label}")
    print(f"PASS: {len(storage_mutations) * len(bundle['knowledge_manifests'])} invalid storage mutations rejected across both scenarios; runtime isolation/recovery remains untested.")
    policy_mutations = [
        ("missing RAG policy", lambda m: m.pop("rag_policy")),
        ("missing pillar", lambda m: m["rag_policy"].pop("transparency")),
        ("unapproved evidence", lambda m: m["rag_policy"]["evidence_grounding"].update(approved_pair_only=False)),
        ("uncited claims", lambda m: m["rag_policy"]["evidence_grounding"].update(claim_citations_required=False)),
        ("unsupported intermediate hops", lambda m: m["rag_policy"]["evidence_grounding"].update(all_hops_supported=False)),
        ("no abstention", lambda m: m["rag_policy"]["evidence_grounding"].update(abstain_on_gap_or_conflict=False)),
        ("no fallback", lambda m: m["rag_policy"]["evidence_grounding"].update(deterministic_fallback_required=False)),
        ("missing prompt version", lambda m: m["rag_policy"]["consistency"]["configuration"].pop("prompt_template_version")),
        ("AI safety authority", lambda m: m["rag_policy"]["consistency"].update(safety_fields_source="model")),
        ("invented confidence", lambda m: m["rag_policy"]["transparency"].update(confidence_mode="model_probability")),
        ("no human review", lambda m: m["rag_policy"]["transparency"].update(clinician_review_required=False)),
        ("mutable audit", lambda m: m["rag_policy"]["transparency"].update(immutable_audit_required=False)),
        ("changed content under same policy identity", lambda m: m["rag_policy"]["consistency"]["configuration"].update(ranking_version="different-unprovisioned-fixture")),
    ]
    for label, mutate in policy_mutations:
        bad = copy.deepcopy(bundle)
        mutate(bad["knowledge_manifests"][0])
        refresh_hashes(bad)
        try:
            validate(bad, checks)
        except (ValueError, ValidationError):
            pass
        else:
            raise AssertionError(f"Invalid RAG policy accepted: {label}")
    print(f"PASS: {len(policy_mutations)} invalid RAG policy mutations rejected; no runtime fairness claim is established.")


def model_bundle(bundle, model):
    sample = copy.deepcopy(bundle)
    sample["model_manifests"] = [copy.deepcopy(model)]
    sample["knowledge_manifests"][0]["model_manifest_refs"] = [{
        "id": model["model_manifest_id"], "version": model["model_manifest_version"],
        "artifact_hash": model["artifact_hash"], "ai_modality": model["ai_modality"]}]
    refresh_hashes(sample)
    return sample


def model_self_test(bundle, checks):
    example = json.loads((EXAMPLES / "model_manifest.json").read_text())
    def linked(model):
        return model_bundle(bundle, model)

    validate(linked(example), checks)
    variants = [copy.deepcopy(example) for _ in range(6)]
    variants[0]["deployment"]["execution_tier"] = "clinic_workstation"
    for model in variants[1:3]:
        model["model"]["input_formats"] = ["audio"]
        model["deployment"].update(max_audio_seconds=30, max_input_bytes=1048576)
        model["authority"]["reviewable_transcript_required"] = True
    variants[2]["model"].update(family="medasr", runtime="transformers", artifact_id="fixture.unprovisioned-medasr")
    variants[3]["ai_modality"] = "image_recognition"
    variants[3]["model"]["input_formats"] = ["text", "image_2d"]
    variants[3]["deployment"].update(max_image_pixels=1048576, max_input_bytes=4194304)
    variants[3]["governance"]["explanation"] = "image_regions_and_source"
    for model, tier in zip(variants[4:], ("referral_hub", "server_vpc")):
        model["model"].update(family="medgemma_2_26b_moe", runtime="transformers", artifact_id="fixture.unprovisioned-26b")
        model["deployment"].update(execution_tier=tier, accelerator="gpu", peak_memory_bytes=34359738368, peak_vram_bytes=34359738368)
    for model in variants:
        model["artifact_hash"] = artifact_hash(model)
        validate(linked(model), checks)
    mutations = [
        (example, "26B clinic placement", lambda m: m["model"].update(family="medgemma_2_26b_moe")),
        (variants[0], "26B workstation placement", lambda m: m["model"].update(family="medgemma_2_26b_moe")),
        (variants[4], "CPU-only 26B", lambda m: m["deployment"].update(accelerator="cpu")),
        (variants[1], "26B native audio", lambda m: (m["model"].update(family="medgemma_2_26b_moe"), m["deployment"].update(execution_tier="referral_hub", accelerator="gpu", peak_vram_bytes=34359738368))),
        (variants[1], "no audio duration bound", lambda m: m["deployment"].pop("max_audio_seconds")),
        (variants[1], "no transcript review", lambda m: m["authority"].update(reviewable_transcript_required=False)),
        (variants[3], "no image pixel bound", lambda m: m["deployment"].pop("max_image_pixels")),
        (variants[3], "images through text assistant", lambda m: m.update(ai_modality="assisted_cdss")),
        (example, "zero local memory budget", lambda m: m["deployment"].update(peak_memory_bytes=0)),
        (example, "parallel local models", lambda m: m["deployment"].update(max_resident_models=2)),
        (example, "extra waiting jobs", lambda m: m["deployment"].update(max_queued_jobs=4)),
        (example, "unbounded context", lambda m: m["deployment"].update(max_context_tokens=128000)),
        (example, "short CPU deadline", lambda m: m["deployment"].update(max_job_ms=30000)),
        (example, "excess CPU deadline", lambda m: m["deployment"].update(max_job_ms=86400000)),
        (example, "undersized output budget", lambda m: m["deployment"].update(max_output_tokens=384)),
        (example, "missing thinking budget", lambda m: m["deployment"].pop("thinking_budget")),
        (example, "thinking in extraction", lambda m: m["deployment"].update(thinking_budget=512)),
        (example, "excess output tokens", lambda m: m["deployment"].update(max_output_tokens=2049)),
        (example, "thinking exceeds clinic cap", lambda m: m["deployment"].update(thinking_budget=513)),
        (example, "thinking exceeds output", lambda m: m["deployment"].update(max_output_tokens=256, thinking_budget=512)),
        (example, "no unload verification", lambda m: m["deployment"].update(verify_unload=False)),
        (example, "WAN-dependent local job", lambda m: m["deployment"].update(network_required=True)),
        (example, "automatic remote fallback", lambda m: m["deployment"].update(automatic_remote_fallback=True)),
        (example, "worker database credentials", lambda m: m["authority"].update(database_credentials=True)),
        (example, "autonomous clinical writes", lambda m: m["authority"].update(clinical_writes=True)),
        (example, "AI orders", lambda m: m["authority"].update(order_authority=True)),
        (example, "AI safety decisions", lambda m: m["authority"].update(deterministic_safety_authority=True)),
        (example, "no clinician review", lambda m: m["authority"].update(clinician_review_required=False)),
        (example, "no immutable audit", lambda m: m["authority"].update(immutable_audit_required=False)),
        (example, "arbitrary tool execution", lambda m: m["authority"].update(tool_access="execute_sql")),
        (example, "missing subgroup validation", lambda m: m["governance"].pop("subgroup_validation_ref")),
        (example, "no monitoring policy", lambda m: m["governance"].pop("monitoring_policy_ref")),
        (example, "synthetic model activation", lambda m: m.update(deployment_enabled=True)),
        (example, "wrong pack scope", lambda m: m["scope"].update(clinical_domain="ncd")),
        (example, "wrong pack hash", lambda m: m["rule_pack_refs"][0].update(artifact_hash="0" * 64)),
        (example, "reversed validity", lambda m: m.update(expires_at="2020-01-01T00:00:00Z")),
        (example, "LLM prediction without feature/calibration evidence", lambda m: m.update(ai_modality="predictive_analytics")),
    ]
    for original, label, mutate in mutations:
        model = copy.deepcopy(original)
        mutate(model)
        model["artifact_hash"] = artifact_hash(model)
        try:
            validate(linked(model), checks)
        except (ValueError, ValidationError):
            pass
        else:
            raise AssertionError(f"Unsafe model contract accepted: {label}")
    link_mutations = [
        ("unresolved payload", lambda b: b.pop("model_manifests")),
        ("unreferenced payload", lambda b: b["knowledge_manifests"][0].update(model_manifest_refs=[])),
        ("wrong modality", lambda b: b["knowledge_manifests"][0]["model_manifest_refs"][0].update(ai_modality="image_recognition")),
        ("wrong payload hash", lambda b: b["knowledge_manifests"][0]["model_manifest_refs"][0].update(artifact_hash="0" * 64)),
        ("changed unhashed payload", lambda b: b["model_manifests"][0].update(task="Changed task")),
        ("wrong referencing pack", lambda b: b["knowledge_manifests"][1].update(model_manifest_refs=copy.deepcopy(b["knowledge_manifests"][0]["model_manifest_refs"]))),
    ]
    for label, mutate in link_mutations:
        bad = linked(example)
        mutate(bad)
        refresh_hashes(bad)
        try:
            validate(bad, checks)
        except (ValueError, ValidationError):
            pass
        else:
            raise AssertionError(f"Invalid model linkage accepted: {label}")
    print(f"PASS: E4B/LiteRT-LM text, workstation, native audio, MedASR, 2D image and GPU hub/VPC fixture variants; {len(mutations) + len(link_mutations)} unsafe model/linkage cases rejected.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    checks = validators()
    validate_vocabulary()
    bundle = json.loads((EXAMPLES / "multi_disease_bundle.json").read_text())
    validate(bundle, checks)
    model = json.loads((EXAMPLES / "model_manifest.json").read_text())
    validate(model_bundle(bundle, model), checks)
    from validate_data_access import self_test as data_access_self_test, validate_fixtures
    accessor = validate_fixtures(checks, EXAMPLES)
    print(f"PASS: {len(checks)} Draft 2020-12 schemas; shared documentation vocabulary; 2 synthetic pack/manifest/index sets and linked model fixture; hashes, citations, assets, bounds, dependencies and graph references.")
    print("PASS: combined accessor, standalone policy and full stream fixtures; schema, CT windows/channels and fixture parity.")
    if args.self_test:
        self_test(bundle, checks)
        model_self_test(bundle, checks)
        data_access_self_test(accessor, checks)
    print("Reference verification only: no clinical approval, executable clinical engine or outcome benchmark is established.")


if __name__ == "__main__":
    main()
