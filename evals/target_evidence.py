"""T11 device and retrieval evidence for the synthetic demonstration.

Records the planned workstation cluster, source hashes, development graph
parity, and the OpenMedReason protocol limits. It does not select hardware,
install a model, choose a graph engine, or copy research answers into the
clinical index.
"""
import json
import math
from pathlib import Path

import benchmark
import expected_cases

ROOT = expected_cases.ROOT
RECORD = Path(__file__).with_name("target_evidence.json")
BLOCKERS = (
    "target_hardware", "e4b_litert_fit", "embedder_coexistence", "medasr",
    "graph_engine", "retrieval_thresholds", "openmedreason_run", "clinical_subgroup",
)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load():
    record = json.loads(RECORD.read_text())
    deployment = json.loads((ROOT / record["deployment_register"]).read_text())
    research = json.loads((ROOT / record["openmedreason_register"]).read_text())
    baseline = json.loads((ROOT / record["development_baseline"]).read_text())
    plan = json.loads((ROOT / record["release_plan"]).read_text())
    return record, deployment, research, baseline, plan


def source_paths(record):
    paths = {}
    for relative in record["source_files"]:
        path = (ROOT / relative).resolve()
        require(path.is_relative_to(ROOT) and path.is_file(), f"Missing source file {relative}")
        paths[relative] = path
    return paths


def source_hashes(record):
    return {relative: benchmark.digest(path) for relative, path in source_paths(record).items()}


def exclude_research_text(text, markers):
    for marker in markers:
        require(bool(marker) and marker not in text, f"Clinical source contains research marker {marker}")


def check_clinical_sources(record):
    for relative, path in source_paths(record).items():
        exclude_research_text(path.read_text(encoding="utf-8", errors="replace"), record["forbidden_clinical_markers"])
        require(relative.startswith(("docs/schemas/examples/", "evals/graph_cases.json")), "Source file is outside the clinical fixtures")


def check_deployment(deployment, record):
    confirmed = deployment["confirmed_by_user"]
    require(deployment["status"] == "evaluation_planning_only", "Deployment register is no longer planning-only")
    require(confirmed["models_installed"] is False, "Models are recorded as installed")
    require(confirmed["workstation_selection_status"] == "undecided", "Workstation selection was recorded without an inventory")
    require(confirmed["topology"] == "planned_workstation_cluster_with_one_designated_server", "Topology drifted")
    require(deployment["workstations"] == [] and deployment["workstation_count"] is None, "Workstation inventory was invented")
    require(deployment["clinical_api_database_host"] is None, "API/database server was named without a selection")
    require(deployment["institution_size_description"] is None and deployment["expected_concurrent_users"] is None, "Institution workload was invented")
    require(deployment["inference_placement_selected"] is False, "Inference placement was selected")
    require(deployment["model_artifacts"] == [] and deployment["runtime_results"] == [], "Runtime results were recorded without a target machine")
    require(deployment["development_baseline_is_target_hardware"] is not True, "Development host was treated as target hardware")
    require(set(record["inventory_fields"]) <= set(deployment["inventory_fields_required_per_machine"]), "Inventory field list shrank")
    require(deployment["evaluation_owner"] == "R5" and deployment["infrastructure_owner"] == "R4", "Evidence ownership drifted")


def check_research(research):
    dataset = research["dataset"]
    require(dataset["downloaded"] is False and dataset["local_checksum_verified"] is False, "OpenMedReason bytes were marked verified")
    require(dataset["training_requested"] is False, "OpenMedReason training was requested")
    require(dataset["actual_rows_verified"] is None and dataset["actual_missing_images_verified"] is None, "Unverified dataset counts were filled in")
    require(research["upstream_code"]["installed_or_executed"] is False, "OpenMedReason code was marked executed")
    require(research["model_evaluation_results"] == [], "OpenMedReason model results were recorded")
    require(research["aggregate_pkr_score"] == "withheld_pending_upstream_formula_reconciliation", "Aggregate score was published")
    require(research["clinical_acceptance_threshold"] is None, "Clinical acceptance threshold was invented")
    inputs = set(research["model_input_fields"])
    scoring = set(research["scoring_only_fields"])
    require(inputs == {"image", "question"} and inputs.isdisjoint(scoring), "Research labels are not isolated from model inputs")
    require({"answer", "reasoning", "perception", "knowledge", "rationale"} <= scoring, "Scoring fields drifted")
    require(research["primary_metric"] == "exact_final_option_accuracy_with_missing_predictions_counted_as_failures", "Primary metric drifted")


def check_plan(plan, record):
    require(all(value in ("withheld", "unselected") for value in plan["optional_capabilities"].values()), "Optional capability was activated")
    tasks = {task["id"]: task for task in plan["tasks"]}
    task = tasks["T11"]
    require(task["owner"] == record["owner"] and task["reviewer"] == record["reviewer"], "T11 ownership drifted")
    require(task["depends_on"] == record["blocked_by"], "T11 dependency drifted")
    if tasks["T06"]["status"] != "done":
        require(task["status"] != "done", "T11 cannot finish before T06")


def check_blockers(record):
    rows = record["blockers"]
    require([row["id"] for row in rows] == list(BLOCKERS), "Blocker list drifted")
    require(all(row["status"] == "open" and row["detail"].strip() for row in rows), "A blocker was marked passed or left blank")


def validate_record(record):
    require(record["task_id"] == "T11" and record["owner"] == "R5" and record["reviewer"] == "R4", "T11 ownership drifted")
    require(record["status"] == "recorded" and record["reviewer_name"] is None and record["reviewed_on"] is None, "A recorded check is not an R4 sign-off")
    require(record["clinical_approval"] is False and record["patient_use"] is False and record["activation"] == "withheld", "Evidence record must stay withheld")
    require(record["blocked_by"] == ["T06"], "T11 stays blocked until the expected cases are finished")
    require(record["graph_backends"] == ["in_process", "sqlite"] and record["graph_iterations"] == 1, "Graph comparison drifted")
    require(record["production_graph_selection"] is None, "A production graph engine was selected")
    check_blockers(record)


def check_baseline(baseline, hashes):
    require(baseline["evidence_class"] == "development_synthetic_graph_only", "Baseline class drifted")
    require(baseline["production_graph_selection"] is None, "Baseline selects a production engine")
    require("Relate" in baseline["not_exercised"] and "model/ASR/embedding inference" in baseline["not_exercised"], "Baseline omits an unmeasured item")
    current = {
        "bundle": hashes["docs/schemas/examples/multi_disease_bundle.json"],
        "cases": hashes["evals/graph_cases.json"],
        "harness": benchmark.digest(Path(__file__).with_name("benchmark.py")),
    }
    return current == baseline["input_sha256"]


def graph_parity(record):
    results = [benchmark.run_backend(backend, record["graph_iterations"]) for backend in record["graph_backends"]]
    require(len(results) == 2 and [row["backend"] for row in results] == ["in_process", "sqlite"], "Graph backends drifted")
    for result in results:
        require(result["fidelity_passed"] and result["failed_case_ids"] == [], f"{result['backend']} missed a graph case")
        require(all(math.isfinite(result["latency_ms"][name]) and result["latency_ms"][name] >= 0 for name in ("p50", "p95", "p99")), "Latency was not numeric")
        require(result["index_count"] == 2 and result["edge_count"] == 18, "Graph sample is no longer the two synthetic indexes")
    require(results[0]["query_count"] == results[1]["query_count"] > 0, "Backends answered different queries")
    require(results[1]["sqlite_write_denied"] is True, "SQLite accepted a write")
    return results


def run():
    record, deployment, research, baseline, plan = load()
    validate_record(record)
    check_deployment(deployment, record)
    check_research(research)
    check_plan(plan, record)
    check_clinical_sources(record)
    hashes = source_hashes(record)
    results = graph_parity(record)
    host = benchmark.hardware()
    report = {
        "activation": "withheld",
        "production_graph_selection": None,
        "development_host_is_target": False,
        "development_baseline_matches_current_inputs": check_baseline(baseline, hashes),
        "source_sha256": hashes,
        "graph_fidelity": {row["backend"]: row["fidelity_passed"] for row in results},
        "open_blockers": [row["id"] for row in record["blockers"]],
        "development_host": host,
    }
    require(report["development_host_is_target"] is False and deployment["workstations"] == [], "Development host entered the workstation inventory")
    print(
        f"PASS: development graph parity on {', '.join(record['graph_backends'])}; "
        f"{len(hashes)} source hashes recorded; OpenMedReason stays out of the clinical index; "
        f"{len(report['open_blockers'])} blockers open; "
        f"5 December baseline matches current inputs: {str(report['development_baseline_matches_current_inputs']).lower()}; "
        "no model activation and no target-device claim."
    )
    return report


if __name__ == "__main__":
    run()
