# R3 delivery plan — clinical APIs, deterministic rules, terminology, FHIR

**Status: R3's own work plan, not an agreed commitment.** It sequences this role's share of the [ten-week roadmap](ROADMAP.md) and must be re-estimated with the other four owners before anyone treats it as a schedule. Nothing here is implemented beyond the [reference schemas](schemas/README.md) and the [week-one contract freeze](../packages/contracts/README.md). Clinical and institutional approvals are prerequisites this role cannot grant.

Ownership and reviewer requirements come from [team ownership](TEAM.md); behaviour comes from [contracts](CONTRACTS.md). Where this plan and those documents disagree, they win and this plan is the defect.

## Standing rules this role holds to

1. **Contract before implementation.** Every endpoint lands as a reviewed contract plus negative cases first; R1/R2 integrate against the frozen shape while the service matures.
2. **One transaction primitive, reused.** Event, projection, history, audit and outbox commit together, everywhere, with no second mechanism for "simple" saves.
3. **The deterministic path never depends on AI or WAN.** If a change makes rules, allergy checks, critical ingestion or dose timers need a model or the network, the change is wrong.
4. **Terminology bindings land before any coded rule** that uses them. A rule with an unmapped target blocks itself; it does not guess.
5. **Negative cases ship with the contract**, not after. A fixture that only proves the happy path is not evidence.
6. **Unresolved means blocked, visibly.** An open decision is surfaced in the contract (as the `payload_hash_algorithm` placeholder does), never resolved by assumption.
7. **Withhold rather than narrow.** Where an external dependency is incomplete, reduce activated packs or features and record it; do not quietly shrink the platform contract.

## Phase 0 — what exists now

Reference `rule_pack`/`knowledge_manifest`/bundle schemas with a passing structural and negative-case checker; two synthetic, permanently disabled fixture packs; and the week-one API/event freeze under [`packages/contracts/`](../packages/contracts/README.md). No application code, migration, runtime terminology, signature verifier or clinical engine.

## Weeks 1–10

| Week | R3 ships | R3 needs | Gate R3 must pass |
| --- | --- | --- | --- |
| 1 | Week-one OpenAPI/event freeze (done); release-matrix proposal with R5; backend runtime/version selection with R4; `model_manifest` and feature/candidate/review contract outlines with R5; benchmark endpoint definitions frozen before any measurement | Named clinical/lab/medication approvers; R4 device and OS decisions; R5 model candidates | All six domains represented in planned drills; coverage gaps explicit; API/event fixtures agreed by R1/R2/R4 |
| 2 | `resource_current`/`resource_history`/`clinical_event`/`audit_event` schema and the single clinical transaction; `local_user` role, credential and policy model; RBAC policy evaluation; Patient Profile read path | R4 encrypted storage, local HTTPS and audit runtime; R1 profile consumer review | Offline access obeys the six-role matrix; restart preserves record and outbox; patient switch purges context; unknown coverage never blocks care |
| 3 | `Observation` and `Condition` writes; CPOE draft contracts; `Composition`/`CarePlan`/`Goal` documentation contracts; `Appointment`/`Coverage`/`Task` due rules; `Encounter`/`Location` occupancy; `MedicationAdministration` skeleton; `clinical_stage` provenance | External clinical review of concurrent-stage prerequisites; R2 queue consumer review | Atomic save, audit and outbox; no partial document or plan update; signed orders distinct from drafts and from actual doses |
| 4 | Declarative decimal expression interpreter with dimensional analysis, rounding and hard bounds checked before *and* after rounding; approved order sets; allergy ingredient/class/cross-reactivity matching with `allergy_revision`; repeat-dose policy and `dose_timer` projection | Approved formulary, interaction and cross-reactivity sources with licences; nursing/medication approval of repeat anchors | Synchronous hard bounds and cross-item safety reviewed; one-click drafts require explicit atomic signing; verified with AI stopped |
| 5 | `MedicationDispense` and fulfilment contracts; execution and recall queues; cohort/care-gap evaluation with the deduplication key; overnight ADT transitions | Pharmacy destinations and connector agreements from R4; approved cohort definitions and windows | On-site supply works offline; remote destinations keep separate receipts and partial fills; reschedule and late arrival reconcile recall |
| 6 | `DiagnosticReport` and observation contracts; deterministic critical-value rules evaluated on local release *and* inbox ingestion; attachment manifest contract; atomic note, plan, handoff and discharge saves | Lab/radiology/obstetric approval of critical thresholds, issuer flags and escalation deadlines; R4 inbox and blob verification | Critical review precedes blob download; provenance, corrections and partial files truthful; documentation atomic with handoff lineage |
| 7 | `ai_job` typed input, feature and missingness validation; clinician-review transaction; reviewed `RiskAssessment` mapping and deterministic tier-to-priority policy with safety floors; referral/identity adoption rules; coded surveillance measure definitions | R5 model manifests and validation evidence; care-management approval of tier thresholds; public-health approval of measure definitions | No AI authority escalation; deterministic queue floors hold; returned summaries reviewed before local adoption; duplicate or corrected events do not double-count |
| 8 | SMART scope and resource authorisation at the hub boundary; FHIR R4 round-trip mapping and `CapabilityStatement`; emergency-grant contract; audit hash chain and checkpoint format with R4; p95 rule and save latency on the actual node | Partner SMART versions and registration; institutional emergency policy; R4 resource enforcement and 16 GB measurements | Solo-clinician offline grant, expiry and independent review; immutable audit; FHIR/SMART and performance evidence on the real device |
| 9 | Deterministic correctness evidence per pack, population and tier; allergy/dose/source-fidelity results; priority traces for the outcome benchmark | External reviewers to adjudicate independently approved clinical cases | 100% deterministic allergy and dosing accuracy on approved held-out cases; critical defects closed or the feature withheld |
| 10 | Migration and rollback procedures; pack activation and revocation verification; contract documentation matching shipped behaviour | R4 installer and release coordination | Another engineer reproduces installation and the full offline-to-hub journey |

Weeks 1–8 each close with the [weekly multi-disease drill](TESTING.md#weekly-multi-disease-drills) evidence this role owns: pinned packs, adjustment boundaries, exact source fidelity and immediate deterministic fallback with AI stopped, timed out or abstaining.

## Decision debt, by the week it blocks

Thirty-five unresolved register items name R3 — more than any other role. Most need an external approver this role cannot substitute for, so the deliverable each week is a *prepared proposal with named reviewers*, not a resolution.

| Blocks | R3-owned or co-owned decisions |
| --- | --- |
| Week 1 | Release matrix, guideline editions and general-fallback coverage; dependency and runtime versions |
| Weeks 1–2 | Event hash canonicalisation, schema evolution and receipt retention; ICD-10 edition, Kenya/partner reporting alignment, historical variant mappings, terminology licences and FHIR/handoff profiles; identity reconciliation authority |
| Week 2 | Audit minimisation, capture capacity, sequence/hash/signing format and audit-review permissions; role/credential grants, care relationships and sensitive-record categories; shared profile precision, freshness and transient context TTL |
| Week 3 | Scheduling precision, timezone, attendance/grace and recall escalation; unit/bed vocabulary, permitted ADT transitions and overnight boundary; SOAP/plan templates and signing policy; emergency/maternity action prerequisites and concurrent-stage reconciliation |
| Week 4 | Facility-tier vocabulary, cross-domain precedence and calculator input freshness; order-set catalogue, formulary/interaction licensing and hard-block policy; product/ingredient/class and cross-reactivity sources; RxNorm/local-formulary coverage; repeat-dose anchors and cumulative bounds; clock-integrity thresholds; barcode mappings |
| Week 5 | Pharmacy destinations, signature requirements, substitution and receipt reconciliation; cohort definitions, care-gap windows and deduplication across rule upgrades |
| Week 6 | Report profiles, critical thresholds and escalation deadlines; lab turnaround thresholds; late allergy-update lookback and scan budget |
| Week 7 | Per-modality tasks and populations; calibration, abstention and subgroup-bias tolerances; `RiskAssessment` profiles and tier thresholds; return-summary agreements and author version authority; notifiable definitions and disclosure thresholds; delay anchors and readiness criteria; role-default layouts and solo-shift grants |
| Week 8 | Partner SMART versions, scopes and token policy; pack review/expiry/revocation and signing-key custody; production artifact canonicalisation and signature envelope; emergency eligibility, TTL and review deadlines |
| Week 9 | Held-out per-pack case counts, critical fidelity criteria and fallback latency targets |

## Exit criteria for this role

- Every endpoint shipped has its contract, negative cases and authorisation evidence, and matches shipped behaviour.
- Deterministic evaluation reproduces identical traces and outputs for identical inputs, artifacts and `evaluation_time`, with AI and WAN disabled.
- Allergy and dosing accuracy is 100% on independently approved held-out cases, including correct negatives, unknowns and abstentions.
- No clinical save can partially commit; no save indicator appears without durable commit.
- The six-role matrix, emergency grant and audit immutability pass their deny/allow and tamper cases with R4.
- FHIR round-trip preserves coding arrays, mapping provenance, clinical certainty and actual dose/time/performer, with no local code placed in a standard FHIR status field.
- Every withheld pack, feature or unmet approval is recorded in the [decision register](DECISIONS.md) and the release evidence.

## What this plan does not promise

It does not promise clinical validation of any pack, that all five AI modalities can be activated, that ten weeks is sufficient for this scope, or that any speed benefit exists. It assumes external approvers become available; if they do not, the correct outcome is a reduced activated set or a simulation-only release, recorded as such. A passing schema or fixture check is engineering evidence only and never clinical acceptance.
