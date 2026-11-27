# Testing and release gates

Status: requirements only. No automated suites, CI pipeline or benchmark reports exist yet. Thresholds are proposed engineering targets and require reviewer agreement.

| Area | Evidence / target | Owner |
| --- | --- | --- |
| Clinical rules | All independently approved cases pass; cover every branch, units, rounding, boundaries, missing inputs and exclusions | R3 + external reviewer |
| UI/workflows | Correct patient context, truthful save states, rejection/recollection, corrected reports and separate linkage | R1/R2 + API owners |
| Local durability | Record/history/audit/outbox atomicity; interruption before/after commit, disk-full and controlled power tests | R3/R4 |
| Offline operation | 72-hour WAN isolation with 3–5 clients; local login and core work survive restart | R4 + all |
| Sync | 10,000 synthetic events with duplication, reordering, lost receipts, clock skew and conflicts; no duplicate application | R4/R3 |
| FHIR | No unresolved profile errors; terminology/reference checks and partner transaction/round-trip acceptance | R3/R4 |
| Retrieval | At least 200 held-out reviewer questions; proposed Recall@5 ≥0.90; resolve critical misses | R5 |
| Routing | At least 300 held-out cases; proposed accuracy ≥0.95; all prohibited tool attempts blocked in suite | R5 |
| Drafts | At least 100 reviewed cases; evaluate support, citation faithfulness and abstention; no unresolved critical unsupported instruction | R5 + external reviewer |
| Performance | Proposed p95 save/rules <500 ms, retrieval <2 s, short draft <30 s after admission on target hardware | R4/R5 |
| Security | Denied roles, cross-patient access, prompt injection, local revocation, cache/log inspection and egress restriction | All |
| Recovery | Restore on a spare node; reconcile resources and pending outbox without duplicate application | R4 |

Zero observed failures in a suite is not a guarantee of clinical safety. Report test sizes, failure categories, supported populations and limitations. Keep tuning data separate from held-out cases. Compare quantized and reference outputs.

## Evidence record

For every gate record commit, dependency/model/rule versions, hardware, fixture version, procedure, expected/observed results, failures, reviewer and date. Store synthetic fixtures and safe reports under `tests/` or `evals/`. Keep sensitive evidence in approved restricted storage.

## Engineering release gate

- Fresh installation is reproducible by another engineer.
- Required tests pass; critical defects are resolved or affected features disabled.
- No loss of acknowledged commits under the tested interruption scenarios; storage-destruction limitations documented.
- Backup, restore, update rollback and downtime procedures have rehearsal evidence.
- Model/rule/corpus manifests and known limitations are included.
- Demonstration uses synthetic data and shows WAN outage, node restart, duplicate sync, rejection/recollection, corrected result and renewed acknowledgement.

## Clinical deployment gate

Requires separate approved clinical content, representative evaluation, institutional authorization, governance, staff training, support ownership and safety monitoring. Synthetic demonstrations and model benchmarks do not establish clinical effectiveness.

## Pilot measures

Measure time to guidance, specimen rejection among assessed specimens, dispatch-to-receipt, collection-to-result, release-to-acknowledgement, and linkage within an approved eligible cohort/window. Show denominators, missing timestamps, clock uncertainty and unsynced coverage. Do not claim improved outcomes without an appropriate evaluation design.
