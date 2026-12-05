# January–March synthetic demonstration roadmap

The project owner confirmed a **10 January kickoff and 15 March deadline**, the five [named engineers](TEAM.md) and synthetic maternity/NCD scope. **2027 is inferred and awaits confirmation.** January 10 is a Sunday; work begins January 11. The [task register](../planning/release.json) contains exact dates, weekly effort, dependencies and acceptance evidence for [synthetic-demo-0](RELEASE_PLAN.md). All application tasks remain planned.

| Week | Working dates (2027) | Deliverable/checkpoint |
| --- | --- | --- |
| Kickoff | 10 Jan (Sunday) | Scope, ownership and delivery review; no Sunday engineering capacity assumed |
| 1 | 11–15 Jan | Begin API contracts, persistence, PR #1 review, workflow queues and synthetic expected cases |
| 2 | 18–22 Jan | Finish contracts/PR review/queue foundations by 20 Jan; begin rules and both UI flows |
| 3 | 25–29 Jan | Expected cases by 25 Jan; persistence by 27 Jan; begin target-device evaluation and directed sync |
| 4 | 1–5 Feb | Continue synthetic rules, UI journeys, sync and workstation/source evidence |
| 5 | 8–12 Feb | Rule implementation by 9 Feb; begin atomic transaction slice on 10 Feb |
| 6 | 15–19 Feb | UI flows and evaluation findings/blockers by 15 Feb; sync by 17 Feb; begin acceptance, handoff and recovery |
| 7 | 22–26 Feb | Evaluation/artifact handoff by 24 Feb; continue UI acceptance, transactions and recovery |
| 8 | 1–5 Mar | UI/closed-loop acceptance by 1 Mar; transaction slice by 4 Mar |
| 9 | 8–12 Mar | Recovery by 9 Mar; contract regression by 10 Mar; packaging starts 11 Mar after all handoffs |
| Final day | 15 Mar (Monday) | Finish installation reproduction, packaging and synthetic-release gate |

Before holidays, 46 weekdays × five engineers × the approved 70% planning assumption = **161 engineer-days**. Planned effort is **137 days**, with **24 days** remaining across the team. Capacity is 3.5 days per full week per person, only 0.7 on the final Monday. Kemmy/R4 has just **0.2 day** spare across the window; Mark/R3 has 1.2. Spare capacity on another role is not automatic cover for that critical path. Confirm individual leave, holidays and reviewer capacity before treating dates as commitments.

## Critical dependencies

- The project owner approved 70% availability as the planning assumption. The calendar year, individual leave and holiday dates remain pending. External reviewers remain unassigned, so clinical deployment stays blocked.
- Review [frontend PR #1](https://github.com/21407alfredmunga/offline_clinical/pull/1) before duplicating its R1/R2 foundation. Biggie owns integration with Cynthia's review; Mark/Kemmy review contract changes.
- The two fixture packs stay disabled and synthetic. Four other clinical domains remain deferred; engineering expected cases do not establish approved treatment.
- Plan a workstation cluster with one institution-sized API/database server. Workstation selection, institution workload, exact server machine and model/runtime artifacts remain [evaluation blockers](../evals/README.md#remaining-evidence-and-responsible-roles); no models are installed. Alfred owns the [OpenMedReason protocol](../evals/OPENMEDREASON.md), with Kemmy reviewing placement and resource evidence.
- Combined text/retrieval, dictation and image work is an evaluation track. AI/ASR/image activation remains outside this deterministic demonstration. OpenMedReason addresses image/text research only.
- Full scheduling/ADT/eMAR, pharmacy connectors, diagnostic decoding, county reports and partner integrations remain later scope with their existing gates.
- `python scripts/release_status.py --require-ready` must pass before a synthetic release. A plan or passing reference CI cannot mark application tasks done.

If the constrained roles slip, reassign suitable work or reduce scope and revise the register. Preserve independent review and recovery testing. The full [scope](SCOPE.md), [contracts](CONTRACTS.md) and [test requirements](TESTING.md) remain the roadmap for later approved releases.
