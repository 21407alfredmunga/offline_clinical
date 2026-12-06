# Development benchmark evidence

The project owner plans a **workstation cluster with one designated API/database server**, sized for the institution, with **no installed models** and combined **text/retrieval, dictation and image evaluation**. [deployment.json](../planning/deployment.json) captures this setup; workstation selection, institution workload and the exact server machine remain undecided. The supplied paper, project page and dataset are incorporated in the [OpenMedReason evaluation protocol](OPENMEDREASON.md) and [pinned source register](openmedreason.json). Alfred/R5 owns evaluation and Kemmy/R4 owns infrastructure. This is preparation, not a model evaluation result.

`benchmark.py` runs two isolated worker processes against the existing synthetic guideline graphs: an in-process adjacency map and a read-only SQLite database. Six independently listed cases test directed paths, hop limits, unknown nodes and scope isolation. Every result retains the full edge record, including source/content references. SQLite must reject a write. The harness records input/code hashes, hardware inventory, graph build/open time, query p50/p95/p99 and per-worker process peak RSS.

```bash
python evals/benchmark.py --iterations 100 --output evals/results/graph.json
```

The output is always labelled **development synthetic graph evidence**. The sample is two tiny indexes (18 total edges), not a deployment corpus, embedding search or clinical workload. Peak RSS includes the Python worker and build; it is not steady model memory, GPU memory or whole-node capacity. Available RAM is a snapshot, and cgroup limits may further constrain the host. No hostname, user identity, patient data or model output is collected. Runtime reports are ignored by Git; selected reviewed baselines may be retained under `baselines/`.

The [5 December baseline](baselines/development-2026-12-05.json) records an actual run on this development workstation. Neither engine is selected for production. Exact-source fallback remains the first demo's dependency-free baseline; full D41 selection still requires the [graph-store gates](../docs/TESTING.md#embedded-graph-store-selection-gate).

## Synthetic expected cases

[expected_cases.json](expected_cases.json) records independent results for the disabled `fixture.mat` and `fixture.ncd` packs at source edition `fixture-2.0.0`. `expected_cases.py` evaluates those fixtures and compares every branch, citation, unknown, bound and negative case with the literal result. Missing, stale, invalid and out-of-range inputs withhold and name the deterministic fallback assets. Numbers use `{fixture_unit}` and are not doses. Emergency, infectious, pediatric and general primary care stay withheld. The harness calls no model. R3 review is pending, so a passing run does not approve clinical content or finish T06.

```bash
python evals/expected_cases.py
```

## Synthetic rule review

[rule_review.json](rule_review.json) is the R5 check of the R3 rules in the same two disabled fixtures. `rule_review.py` reruns every expected case with a model stopped, timed out, or abstaining, and discards a sentinel model output. The rule result stays the expected result. Out-of-bounds calculations stay blocked and missing inputs still name the protocol card, red-flag checklist, flowchart and dosing table. The check leaves the formulas unchanged. T01 is still open, so T05 is not complete, and the check is not a named sign-off or a clinical approval.

```bash
python evals/rule_review.py
```

## Target-device and retrieval evidence

[target_evidence.json](target_evidence.json) records the T11 inventory limits, source files, development graph comparison and open blockers. `target_evidence.py` hashes the maternity/NCD sources, checks in-process and SQLite parity on the six synthetic graph cases, and keeps the OpenMedReason protocol outside the clinical index. Workstation count, the API/database server and installed models stay empty. The 5 December graph baseline remains development evidence. A passing run does not select an engine, publish a combined score, or finish T11 while T06 is open. R4 review is still unsigned.

```bash
python evals/target_evidence.py
```

## Remaining evidence and responsible roles

| Gate | Current state | Required input/evidence | Owner |
| --- | --- | --- | --- |
| Target clinic hardware and memory budget | Workstation cluster with one server planned; hardware undecided | Record institution size/concurrent users; select devices and server, usable/cgroup RAM, CPU/GPU/storage/UPS and per-host budgets; reproduce under actual API/client load and LAN failure | R4 / Kemmy |
| E4B/LiteRT-LM fit | Not run; user confirms no models installed | Exact licensed weights/runtime/tokenizer hashes; cold/warm/load/copy/KV peaks, deadline/output fidelity and concurrent clinical latency | R4/R5 |
| E4B + embedder coexistence | Not run | Compare together versus unload on the target node under the same budget, including mapped pages and load peaks | R4/R5 |
| Native audio / MedASR | Withheld | Provisioned runtime/weights, language/device validation, reviewed transcript cases and verified serialized unloading | R5 |
| Relate / full graph-store selection | Unselected | Pinned licensed candidate adapter, full proposed corpus, equivalent source tests, cancellation, corruption and brownout evidence | R4/R5 |
| Per-pack retrieval thresholds | Not calibrated | Independently labelled tuning/held-out question sets and out-of-scope cases; score/recall/refusal and source-fidelity results | R5 + independent reviewers |
| OpenMedReason image/text evaluation | Sources/revisions/procedure recorded; dataset/model run pending | Verify staged test bytes/rows, isolate gold labels, log exclusions and score final answers; independent rubric review and aggregate-formula reconciliation | R5 / Alfred + R4 |
| Clinical and subgroup acceptance | Not run | Named approvers, permitted datasets, independent expected results and exact artifact sign-off | External reviewers + R3/R5 |

These cells are blockers, not passing results. Do not derive a threshold from the six structural graph cases or infer model fit from file sizes or free RAM. Provisioning weights and running runtime-specific benchmarks is the next step once the target machine and artifacts are supplied; the CI smoke run deliberately does not download models or certify deployment readiness.
