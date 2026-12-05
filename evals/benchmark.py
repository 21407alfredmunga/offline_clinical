"""Bounded, synthetic graph baseline; never a model-fit or clinical benchmark."""
import argparse
from collections import defaultdict
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import resource
import sqlite3
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / "docs/schemas/examples/multi_disease_bundle.json"
CASES = Path(__file__).with_name("graph_cases.json")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def hardware():
    memory = {}
    path = Path("/proc/meminfo")
    if path.exists():
        for line in path.read_text().splitlines():
            key, value = line.split(":", 1)
            if key in ("MemTotal", "MemAvailable"):
                memory[key] = int(value.split()[0]) * 1024
    cgroup = Path("/sys/fs/cgroup/memory.max")
    limit = cgroup.read_text().strip() if cgroup.exists() else "max"
    physical = memory.get("MemTotal")
    ceiling = int(limit) if limit.isdigit() else None
    capacities = [x for x in (physical, ceiling) if x is not None]
    return {"os": platform.system(), "kernel": platform.release(), "architecture": platform.machine(),
            "python": platform.python_version(), "sqlite": sqlite3.sqlite_version,
            "logical_cpus": os.cpu_count(),
            "affinity_cpus": len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else None,
            "physical_ram_bytes": physical, "available_ram_snapshot_bytes": memory.get("MemAvailable"),
            "cgroup_memory_limit_bytes": ceiling,
            "capacity_ceiling_bytes": min(capacities) if capacities else None}


def traverse(lookup, scope, start, max_hops):
    if type(max_hops) is not int or not 1 <= max_hops <= 4:
        raise ValueError("max_hops must be 1..4")
    frontier, visited, edges = {start}, set(), {}
    for _ in range(max_hops):
        following = set()
        for node in sorted(frontier - visited):
            visited.add(node)
            for edge in lookup(scope, node):
                edges[edge["edge_id"]] = edge
                following.add(edge["to_node_id"])
                if len(edges) > 128 or len(visited) > 128:
                    raise ValueError("Traversal budget exceeded")
        frontier = following
    return [edges[key] for key in sorted(edges)]


def run_backend(backend, iterations):
    bundle = json.loads(BUNDLE.read_text())
    cases = json.loads(CASES.read_text())["cases"]
    rows = []
    for manifest in bundle["knowledge_manifests"]:
        if not manifest["synthetic"] or manifest["deployment_enabled"]:
            raise ValueError("Synthetic disabled manifests required")
        index = manifest["guideline_index"]
        rows.extend((index["index_id"], edge["from_node_id"], json.dumps(edge, sort_keys=True)) for edge in index["edges"])
    started = time.perf_counter_ns()
    with tempfile.TemporaryDirectory(prefix="clinic-graph-") as directory:
        connection = None
        if backend == "sqlite":
            path = Path(directory) / "index.sqlite"
            with sqlite3.connect(path) as writer:
                writer.execute("CREATE TABLE edges (scope TEXT, source TEXT, payload TEXT)")
                writer.execute("CREATE INDEX edge_lookup ON edges(scope, source)")
                writer.executemany("INSERT INTO edges VALUES (?, ?, ?)", rows)
            writer.close()
            build_ms = (time.perf_counter_ns() - started) / 1e6
            started = time.perf_counter_ns()
            connection = sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)
            def lookup(scope, node):
                return [json.loads(row[0]) for row in connection.execute(
                    "SELECT payload FROM edges WHERE scope=? AND source=? LIMIT 129", (scope, node))]
            try:
                connection.execute("DELETE FROM edges")
            except sqlite3.OperationalError:
                read_only_enforced = True
            else:
                raise ValueError("SQLite accepted a write")
        else:
            grouped = defaultdict(list)
            for scope, source, payload in rows:
                grouped[scope, source].append(json.loads(payload))
            build_ms = (time.perf_counter_ns() - started) / 1e6
            started = time.perf_counter_ns()
            lookup = lambda scope, node: grouped.get((scope, node), ())
            read_only_enforced = False  # Prototype API only; no OS immutability claim.
        open_ms = (time.perf_counter_ns() - started) / 1e6
        samples, failures = [], []
        for _ in range(iterations):
            for case in cases:
                begin = time.perf_counter_ns()
                result = traverse(lookup, case["scope"], case["start"], case["max_hops"])
                samples.append((time.perf_counter_ns() - begin) / 1e6)
                if [edge["edge_id"] for edge in result] != case["expected_edges"]:
                    failures.append(case["id"])
        if connection:
            connection.close()
    ordered = sorted(samples)
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return {"backend": backend, "index_count": len(bundle["knowledge_manifests"]), "edge_count": len(rows),
            "query_count": len(samples), "build_ms": build_ms, "open_ms": open_ms,
            "latency_ms": {f"p{q}": ordered[math.ceil(q / 100 * len(ordered)) - 1] for q in (50, 95, 99)},
            "process_peak_rss_bytes": peak if sys.platform == "darwin" else peak * 1024,
            "sqlite_write_denied": read_only_enforced, "failed_case_ids": sorted(set(failures)),
            "fidelity_passed": not failures}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--iterations", type=int, default=100)
    parser.add_argument("--backend", choices=("in_process", "sqlite"), help=argparse.SUPPRESS)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if not 1 <= args.iterations <= 10000:
        parser.error("iterations must be 1..10000")
    if args.backend:
        print(json.dumps(run_backend(args.backend, args.iterations)))
        return
    results = []
    for backend in ("in_process", "sqlite"):
        process = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--backend", backend,
                                  "--iterations", str(args.iterations)], capture_output=True, text=True, timeout=60, check=True)
        results.append(json.loads(process.stdout))
    report = {"schema_version": "1.0.0", "recorded_at": datetime.now(timezone.utc).isoformat(),
              "evidence_class": "development_synthetic_graph_only", "hardware": hardware(),
              "base_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
              "working_tree_dirty": bool(subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT)),
              "input_sha256": {"bundle": digest(BUNDLE), "cases": digest(CASES), "harness": digest(Path(__file__))},
              "iterations_per_case": args.iterations, "results": results,
              "production_graph_selection": None,
              "not_exercised": ["Relate", "model/ASR/embedding inference", "full deployment corpus", "clinical API load",
                                "UPS/brownout recovery", "steady/copy/load memory peaks", "clinical/source approval"]}
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(report, indent=2) + "\n")
    for result in results:
        print(f"{result['backend']}: fidelity={result['fidelity_passed']}, queries={result['query_count']}, "
              f"p95={result['latency_ms']['p95']:.3f} ms, process peak={result['process_peak_rss_bytes']} bytes")
    print("Development synthetic graph evidence only; no production engine/model approval.")
    if not all(result["fidelity_passed"] for result in results):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
