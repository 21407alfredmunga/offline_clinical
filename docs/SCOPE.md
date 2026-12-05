# Scope and user journeys

## MVP boundary

The platform covers all diseases and clinical presentations in remote clinics through modular `rule_pack`/`knowledge_manifest` bundles: `emergency`, `maternity`, `infectious`, `ncd`, `pediatric` and `general_primary_care`. This includes acute emergencies, obstetrics, TB/HIV/malaria, chronic conditions and undifferentiated presentations. Activation is bounded by approved syndrome/condition codes, populations, facility tiers and capabilities; unsupported coverage remains explicit.

The [first synthetic demonstration matrix](RELEASE_PLAN.md#coverage-and-source-editions) includes the existing maternity and NCD fixtures and explicitly defers the other four domains. Facilities and approved clinical-release coverage remain external decisions. Ten working weeks plus remaining calendar contingency is a planning window, not a promise of clinical validation for every condition. The historical three-pathway/TB-network boundary is superseded in [decisions](DECISIONS.md).

| User | Required journey |
| --- | --- |
| Nurse/clinical officer | Local sign-in, encounter, protocol navigation, red flags, deterministic calculator and documentation |
| Pharmacist/care manager | Authorized role queue, medication review or follow-up action, care-gap evidence and longitudinal updates |
| Prescribing clinician / dispenser | Structured prescription/test/procedure order sets, deterministic safety review, explicit signature/destination and attributable dispensing/partial fills |
| Diagnostic reviewer | Rapid tests, lab panels and radiology/obstetric ultrasound reports/attachments with critical-value review, provenance and correction acknowledgement |
| Ambulatory staff | Demographics/coverage metadata, visit history, offline follow-up scheduling and missed-visit recall |
| Observation/ward nurse or clinician | Unit/bed movement, overnight observations, actual eMAR, repeat-dose review alerts and discharge/transfer summaries |
| Clinic laboratory worker | Screening, approved test/specimen guidance, labeling, quality checks and dispatch |
| Coordinator | Custody milestones, overdue work, rejection/recollection and follow-up |
| Hub laboratory officer | Receipt, acceptance/rejection, result release and correction |
| Receiving clinician | Version-specific acknowledgement and separate linkage confirmation |
| `clinic_admin` | Approved local account operations, node health, sync failures, encrypted backups and recovery; no default PHI or clinical privilege |
| `county_viewer` | De-identified surveillance/quality aggregates with coverage, freshness and suppression; no patient drilldown |

## Included

The list below is the full reference scope across releases. [Synthetic-demo-0](RELEASE_PLAN.md) selects a smaller engineering slice; inclusion here does not schedule or activate every capability in its January–March window.

- Non-linear Clinical Evaluation (SNOMED CT/ICD-10), Investigation (LOINC), Intervention (RxNorm/local formulary) and Resolution / Referral / Reporting (ICD-10/quality indicators). Emergency/maternity stabilization and referral may overlap with investigation; each action retains its safety checks. Structured versioned coding arrays allow optional reviewed ICD-11 mappings without changing the primary ICD-10 default.
- Persistent shared Patient Profile with identity/aliases, encounter/version lock, safety strip, local commit/hub sync/conflict state and strict patient-context isolation.
- Patient/encounter identity, structured observations and attributable amendments across specialties.
- Offline CPOE (`MedicationRequest`, `ServiceRequest`) for prescriptions, labs/imaging and procedures; one-click guideline draft sets, synchronous safety/interaction checks and explicit clinician signing/routing (`on_site`, `referral_hub`).
- Immediate local `AllergyIntolerance`/documented-allergy matching by exact ingredient, approved class and cross-reactivity rules during ordering/selection/signing/dispensing and planned eMAR; source-linked alerts/alternatives, scoped audited reviewable overrides and reconciliation of late hub updates against prior offline care.
- E-prescribing to local dispensary or hub/external pharmacy, durable `outbox` delivery when connected, separate signature/destination receipts and actual `MedicationDispense`/partial-fill tracking.
- Point-of-care rapid tests, hub panels, radiology/obstetric ultrasound report access and compressed attachments; deterministic critical alerts on local release/`inbox` ingestion and exact sync/source timestamps.
- Structured SOAP/progress notes, longitudinal treatment plans, pre-referral handoffs and discharge summaries saved/signed atomically with attributable revisions on the clinic node.
- Lightweight offline follow-up scheduling/recall for ANC, TB/HIV/malaria, NCD reviews and post-referral checks; demographics, payer/coverage metadata and longitudinal actual visit history.
- Observation/inpatient ADT with `triage`, `observation/stabilization`, `maternity/ward`, `discharged`, `referred_out`; unit/bed occupancy, continuous overnight encounters and signed discharge summaries linked to referral handoffs.
- Point-of-care eMAR (`MedicationAdministration`) with actual drug/dose/route/time/administering clinician, attribution/corrections and deterministic repeat-dose review countdowns; optional local camera/barcode label checks with a manual path and no dedicated hardware requirement.
- Versioned approved deterministic triage/pathways, bounded adjusted dosing/fluid calculators, indexed source flowcharts/tables, terminology bindings and missing-input/unit validation.
- GraphRAG relationships and RAG-Anything guideline indexing link findings/red flags, conditions, medication/classes, contraindications/adjustments, labs and referral criteria to exact source passages, table cells, captions, flowcharts and diagrams. Heavy parsing/embedding/graph construction is off-node; clinic lookup uses compact pre-indexed artifacts with bounded traversal and immediate deterministic fallback.
- Evaluate Relate by Neo4j against in-process/SQLite graph indexing only for read-only approved guideline retrieval. Selection requires deployment-specific shared RAM budgets, latency and UPS/brownout evidence; PostgreSQL clinical records and deterministic safety remain independent. See [D41](DECISIONS.md#embedded-graph-storage-decision--2026-12-03).
- Configurable population registries/care gaps, role-routed action queues and exception-first, offline-aware dashboards fed by structured clinical actions.
- Deterministic pending/overdue-result, discharge-readiness and referral-delay notifications, visibly separate from clinical alerts; acuity-first queues put red flags, unstable observations and overdue-dose review before bottlenecks/recall. Role-adaptive defaults and one-click solo-shift mode retain the shared profile and existing permissions.
- Pre-referral stabilization checklists and staff-reviewed structured/printable handoffs from committed records without duplicate entry.
- Stable specimen IDs; recollection produces a new specimen linked to the original order.
- Manual transport events, lab-authored results, corrected reports and overdue queues.
- Durable local transactions, outbox/inbox exchange, audit and explicit conflicts.
- Formal six-role RBAC with restricted care-management/logistics extensions, patient-scoped audited emergency reads for eligible solo clinicians, automatic idle lock/context purge and immutable read/edit/export/failed-login audit.
- Mandatory HTTPS/mTLS and encryption at rest for clinic databases/WAL, local attachments/media, sensitive temporary state and offline backups, with separated key custody and tested recovery.
- Bidirectional directed handoffs/return summaries through `outbox`/`inbox`, plus authorized query-based FHIR R4 search/pull at the hub/sync boundary including urgent/EMS lookup; provenance-preserving aggregation/unified records and explicit originating-clinic follow-up without blocking offline care. Optional C-CDA/CCD conversion stays at the hub adapter. Consumer-mediated exchange remains deferred/lightweight at the hub.
- Hub/county de-identified notifiable-condition, maternal/neonatal/child, outbreak-trend and quality reporting with versioned disclosure controls and no raw PHI access.
- Approved-document retrieval plus five separately gated advisory modalities: NLP structuring from typed notes/optional offline dictation/OCR, medical-image screening aids, explanatory CDSS, calibrated longitudinal forecasts and reviewed risk stratification alongside care gaps. SOAP, observations, problem/diagnosis codes, plans and handoffs remain editable source-linked drafts until clinician review/clinical commit. Model approval, data quality, source/feature explanation, local/subgroup validation, bias monitoring and immutable output/override audit are mandatory; ASR shares the serialized AI budget.
- Versioned county aggregates, encrypted backup/restore and deployment documentation.
- Finite application-controlled component plans coordinate intake, image/report review, deterministic follow-up and risk/progress monitoring through existing structured state, with one serialized AI job/model and no autonomous clinical mutations. Versioned quality/stewardship policies cover completeness, accuracy, consistency, timeliness, representativeness, clinician feedback, data/clinical drift and periodic subgroup/fairness/clinical audits.

## Deferred

Advanced hospital management beyond the workflows above, billing/claims and live payer eligibility, automated external recall messaging, live GPS, instrument integration, full PACS/primary-image diagnostic workstations, autonomous image diagnosis, national reporting integration without an agreed interface, autonomous clinical decisions, model fine-tuning/online learning, locally validated multilingual assistance and browser-level patient databases. Radiology/ultrasound report/attachment access and separately approved advisory image aids are included in reference scope; unapproved modalities remain disabled. MedGemma 2 E4B targets text and separately approved 2D image/audio jobs, including quantized LiteRT-LM deployments; MedGemma 2 26B MoE remains GPU hub/server/VPC-only. Text-assistant routes remain text-only; no task is activated by model capability alone.

## Non-negotiable behavior

- Emergency guidance is accessible without first registering a patient.
- Dosing/fluids, triage and test selection across all conditions use approved deterministic rules; AI has zero authority over them.
- Missing/conflicting/out-of-pack evidence or AI timeout/abstention immediately exposes the applicable deterministic protocol card, red-flag checklist and indexed source flowchart/dosing table. If necessary, use approved general emergency/undifferentiated fallback and block unsupported calculations.
- Missing required data is never guessed; unknown screening answers remain unknown.
- A screening flag is not a confirmed diagnosis; an acknowledged result is not treatment initiation.
- A booking is not a completed visit; a prepared referral is not departure; an order, label scan or timer acknowledgement is not administration. Coverage metadata never blocks acute care.
- One-click sets and note/plan acceptance cannot sign/place orders; missing interaction coverage is not an all-clear. Transmission, actual supply and administration require separate evidence; critical alerts cannot wait for attachment downloads.
- Dose timers request reassessment from approved rules and committed actual-dose history; uncertain clocks/history or node loss must not produce a falsely reliable countdown. Actual medication errors remain attributable records, not silently corrected values.
- Patient-specific writes require a reachable clinic node and a successful database commit.
- AI is optional for core workflows and cannot sign orders or release results.
- Reviewed risk tiers may raise follow-up priority but cannot lower urgent/red-flag floors, delay deadlines, remove care gaps or complete tasks. Missing/stale/unapproved predictions are `unscored`, never low risk. All AI workers share serialized node budgets; hub-only models add no offline dependency.
- Remote information displays its age during disconnection.
- Operational readiness/acknowledgement never authorizes discharge, a dose or bed release; solo-shift mode never grants a role. Missing allergy coverage is not clearance, and actual care remains truthfully recordable despite a planned-action block.
- Break-the-glass grants restricted-record read access only, never new signing/dispensing credentials or safety-rule bypass; no unaudited PHI release. County aggregate access never grants clinical-record access.

## Release boundary

The engineering demonstration uses synthetic records. Real clinical use requires approved content, representative evaluation, institutional/data-governance authorization, training and operational readiness. An incomplete external dependency reduces the release scope; it does not remove the gate.

Faster evidence-based decisions and reduced charting/navigation time require passing [comparative outcome benchmarks](TESTING.md#outcome-driven-decision-and-charting-benchmarks), including time-to-protocol-selection/verified-dose, allergy/dosing accuracy, citation/entity fidelity and airplane-mode trials. Proposed targets are unmeasured; speed cannot compensate for clinical or privacy failures.
