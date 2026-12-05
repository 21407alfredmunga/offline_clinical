# First synthetic demonstration

The first release is `synthetic-demo-0`: two existing disabled scenarios, maternity and NCD, exercised through one shared profile → deterministic source/rule review → atomic local record/audit/outbox → referral/result/follow-up journey. This is an engineering demonstration, not clinical deployment. The disease-agnostic architecture remains the long-term scope.

[release.json](../planning/release.json) is the authoritative task, ownership, capacity and coverage register. The [dated roadmap](ROADMAP.md) is its milestone summary. The project owner supplied **10 January kickoff → 15 March deadline** and confirmed the two-scenario scope and five assignments. **2027 is an explicit year assumption** pending confirmation. Kickoff falls on Sunday; scheduled engineering work starts Monday 11 January. The project owner approved 70% availability for planning; individual leave and holidays remain pending.

## Coverage and source editions

| Domain | First demonstration | Population/tier and source |
| --- | --- | --- |
| Maternity | Included: `fixture.mat`, acute stabilization/referral workflow | Synthetic cases only; `fixture.remote-clinic`; internally authored `fixture-2.0.0` |
| NCD | Included: `fixture.ncd`, longitudinal review/follow-up workflow | Synthetic cases only; `fixture.remote-clinic`; internally authored `fixture-2.0.0` |
| Emergency | Deferred as a separate approved scenario | Maternity overlap and enum reuse do not establish emergency coverage |
| Infectious | Deferred | No independently reviewed TB/HIV/malaria scenario is in this release |
| Pediatric | Deferred | No pediatric clinical fixture or source approval is claimed |
| General primary care | Deferred | No independently reviewed undifferentiated-care scenario is claimed |

Both included artifacts stay `synthetic: true`, `deployment_enabled: false`; the demonstration must use an explicitly synthetic execution mode that cannot activate patient-care packs. Source hashes and citations remain checked by the reference suite. Production guideline editions, populations, terminology licensing and clinical approvers are prerequisites for a later clinical release.

Full scheduling/ADT/eMAR, pharmacy connectors, diagnostic decoding, county reports, partner SMART integration and five-modality AI activation are outside this first demonstration. Their contracts remain in scope for later delivery. Typed entry, exact source navigation and deterministic rules are the baseline; generative AI, dictation, image aids and predictive/risk jobs remain withheld. Graph benchmarks inform a later decision and do not select a production engine.

## Capacity and ownership

The window contains **46 Monday–Friday workdays**, including the final Monday, before holidays. Five distinct engineers at the project-owner-approved **70% planning availability** provide **161 engineer-days**. The 17 tasks allocate **137 days**, leaving **24 days** across the team. Each role has 32.2 days: at most 3.5 per full week and 0.7 on the final Monday. Rebaseline when leave and holidays are supplied or availability changes. One person covering two roles cannot count as two engineers.

| Role | Assignment / GitHub | Planned days | Remaining days |
| --- | --- | --- | --- |
| R1 | Biggie / [Gerri254](https://github.com/Gerri254) | 25 | 7.2 |
| R2 | Cynthia / [cheptoo-codes](https://github.com/cheptoo-codes) | 25 | 7.2 |
| R3 | Mark / [Jay-long2](https://github.com/Jay-long2) | 31 | 1.2 |
| R4 | Kemmy / [mac-phy](https://github.com/mac-phy) | 32 | 0.2 |
| R5 | Alfred / [21407alfredmunga](https://github.com/21407alfredmunga) | 24 | 8.2 |

**R4 is the schedule constraint:** packaging finishes on 15 March with only 0.2 day spare. The team's 24-day balance cannot automatically cover R4's work. A holiday, reduced availability or defect on that path requires reassignment, a smaller scope or revised estimates. Effort is an initial implementation/testing estimate; independent reviewer time still needs allocation within each role's capacity before committing these dates. The readiness gate retains that open item.

Known contribution: [frontend PR #1](https://github.com/21407alfredmunga/offline_clinical/pull/1), authored by `Gerri254`, covers R1/R2 foundation work and is open/unmerged as inspected on 5 December. T03 reviews its proposed contracts and integrates accepted work; do not rebuild that contribution without first reviewing it. Its reported frontend tests have not been rerun in this checkout. Authorship does not confirm both role assignments or two-person capacity.

Names and GitHub handles are confirmed from the project owner's message; repository access and reviewer acceptance have not been verified or changed. Clinical/maternity, NCD, pharmacy, diagnostic and institutional privacy/security approvers remain unallocated, as the project owner confirmed. These appointments block clinical deployment; the synthetic engineering plan can proceed. The [network workstation/evaluation register](../planning/deployment.json) records a planned workstation cluster with one machine serving as the API/database server, selected and sized for the institution. Workstations remain undecided. Combined text/retrieval, dictation and image research is planned, with no models installed; this evaluation work does not activate optional features in the demonstration.

## Execution and release gates

Each task records its owner, a different reviewing role, exact start/end dates, effort allocated by calendar week, dependencies, acceptance criterion and evidence paths. The validator checks working dates, weekly owner capacity, sequential work per owner and dependency order. Final packaging depends on UI, workflow, backend, recovery and evaluation handoffs. A task cannot be `done` without an existing evidence file and completed dependencies. No application task has been marked complete by adding this plan.

```bash
python scripts/release_status.py
python scripts/release_status.py --require-ready
```

The first command validates plan consistency and reports readiness separately; CI uses it. The second intentionally exits nonzero until the year, availability/holiday calendar, reviewer capacity and all 17 deliverables are confirmed or complete. It is the final synthetic-release gate, not an ordinary pull-request check. Independent engineering review and complete offline/restart/replay evidence are required before marking deliverables done; approvals and evidence must come from the responsible people.

The release must show both journeys with AI and WAN off, correct source/unknown-state display, atomic saves and rollback, patient-switch/late-response isolation, duplicate/corrected-event replay, and separate delivery/review/follow-up states. Another engineer must reproduce installation. Any withheld feature remains visibly unavailable. Clinical release requires a new approved plan and the existing [clinical](CLINICAL_CONTENT.md), [security](SECURITY.md) and [testing](TESTING.md) gates.
