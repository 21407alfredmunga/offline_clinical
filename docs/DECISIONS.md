# Decisions, assumptions and open questions

Baseline: [Clinic Edge System Design](../Clinic_Edge_System_Design.docx), 24 November 2026. This register captures planning direction; implementation and external approvals remain pending.

## Baseline decisions retained

| ID | Decision | Reason |
| --- | --- | --- |
| D01 | Three clinical pathways, one TB referral network | Bounded ten-week delivery |
| D02 | Clinic-node authority; no browser clinical database | Clear durability and conflict boundary |
| D03 | Deterministic clinical logic; AI drafts only | Keep critical decisions reviewable and source-backed |
| D04 | Separate embedding, routing and orchestration responsibilities | Avoid treating models as interchangeable capabilities |
| D05 | Atomic records/audit/outbox; idempotent inbox | Recover safely from disconnected/repeated exchange |
| D06 | R4-mapped edge with hub adapter/server | Avoid a full FHIR server footprint on the clinic device |
| D07 | Five engineers; external domain approvers | Preserve team scope and independent clinical authority |

## Clarifications since the baseline

- County reports are versioned replacements per facility/period/measure, preventing duplicate totals during retries or corrections.
- A browser reports “clinic node unreachable”; determining LAN versus node failure requires operational diagnosis.
- Official runtime documentation is distinct from a successful exact-artifact benchmark.
- This repository uses the existing workspace root rather than an extra nested `clinic-edge/` directory.

## Unresolved decisions

| Question | Owner / dependency | Needed by |
| --- | --- | --- |
| Exact pathways, populations, guideline editions and approval owners | R3 + clinical/lab stakeholders | Week 1 |
| Pilot facilities, laboratory network and partner interfaces | R4 + institution | Week 1 |
| Device CPU/SSD/OS, UPS and spare-node access | R4 | Week 1 |
| Dependency versions, model artifacts and runtime compatibility | R1–R5 by layer | Week 1 |
| Event hash canonicalization, schema evolution and receipt retention | R3/R4 | Weeks 1–2 |
| Identity reconciliation authority and terminology/profile packages | R3 + partners | Weeks 1–2 |
| Recovery time/data-loss objectives and backup/key custody | R4 + institution | Before recovery acceptance |
| Lab turnaround/overdue thresholds and linkage cohort/window | R2/R4 + reviewers | Before week 6 |
| Reporting definitions and suppression thresholds | R4 + county data owner | Before week 7 |
| Retention, lawful basis, approvals, hosting and incident contacts | Institution + R4 | Before patient data |
| Repository license and content/model redistribution permissions | Project owner + artifact owners | Before distribution |

## Recording a new decision

Include ID, date, status, accountable owner, context, chosen behavior, alternatives considered, consequences, affected contracts, required approvals and verification. Link the implementing issue/PR when one exists. Mark superseded decisions explicitly rather than erasing their history.
