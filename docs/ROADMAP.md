# Ten-week delivery roadmap

All items are planned, not completed. Calendar dates and individual names must be assigned at kickoff. Remaining time in the 2½-month window is contingency for defects and reviewer availability.

| Week | Deliverable | Acceptance checkpoint |
| --- | --- | --- |
| 1 | Scope/reviewers, initial contracts, hardware/runtime spike | Three pathways and network named; measured model compatibility or explicit blocker; API/event fixtures agreed |
| 2 | Local HTTPS/accounts, PWA shell, first persistence slice | Create/reopen synthetic encounter without WAN; restart preserves record/outbox |
| 3 | Observations, rule framework, TB order/specimen and sync skeleton | Atomic save/audit/outbox; invalid units and duplicate requests handled |
| 4 | Approved pathways/calculators and specimen quality | Every rule branch reviewed; missing inputs blocked; works with AI stopped |
| 5 | Dispatch/receipt/rejection/recollection and retrieval | New ID for recollection; illegal transitions blocked; retrieval benchmark captured |
| 6 | Results/corrections/acknowledgement and complete exchange | Duplicate-safe result; correction requires acknowledgement; linkage remains separate |
| 7 | Bounded AI, conflict UI, aggregates | Prohibited tools blocked; stale draft acceptance rejected; aggregate corrections do not double-count |
| 8 | Security, performance, fault/recovery hardening | 72-hour isolation, 10,000-event sync test, spare-node restore and FHIR validation evidence |
| 9 | Domain usability and release assessment | Critical defects closed or features withheld; clinical/governance approval gaps recorded |
| 10 | Installer, runbooks, evidence and demonstration | Another engineer reproduces installation and full offline-to-hub journey |

## Critical dependencies

- R3/R4 contract agreement enables R1/R2 integration.
- Clinical/lab review enables rule-pack activation, independently of AI work.
- R5 hardware gate enables generative assistance; failure must not block deterministic workflows.
- Partner endpoint and profile agreement enable interoperability claims.
- Institutional approvals enable patient-data use and clinical deployment.

If dependencies slip, reduce pathways/features or deliver a simulation-only release. Do not use contingency as a substitute for clinical approval. Review progress weekly against [testing gates](TESTING.md), not feature counts alone.
