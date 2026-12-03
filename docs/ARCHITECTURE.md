# Architecture

## Deployment boundary

The platform supports all diseases and clinical presentations in remote clinics: acute emergencies, maternity/obstetrics, infectious diseases (including TB, HIV and malaria), noncommunicable diseases (NCDs), pediatrics and undifferentiated presentations. Patient-specific support is limited to active, approved content for the population and facility; broad platform scope is not a claim of validated coverage.

Faster evidence-based decisions are an acceptance objective, not an achieved result. Keep deterministic guidance and allergy/dose checks on the point-of-care path, reuse patient context, prioritize acuity and avoid duplicate charting. [Outcome-driven benchmarks](TESTING.md#outcome-driven-decision-and-charting-benchmarks) compare time-to-protocol-selection, time-to-verified-dose, navigation and reviewed charting time against the current workflow, with accuracy/citation gates; API speed alone cannot establish clinical benefit.

One clinic node serves provisioned browser/PWA clients over local HTTPS. It hosts FastAPI, PostgreSQL, deterministic rules, sync and isolated AI workers. The referral hub hosts exchange, laboratory services, a separate database and an HL7 FHIR R4 adapter/server for interoperability with partner systems. The county view exposes approved aggregates.

```mermaid
flowchart LR
    UI[Browser / PWA] <-->|Clinic LAN / HTTPS| API[FastAPI]
    subgraph Clinic node
        API --> Rules[Deterministic rules]
        API <--> DB[(Records / audit / outbox / inbox)]
        API --> AI[Restricted local LangGraph]
        AI --> Router[Qwen routing]
        AI --> Retrieval[Bounded GraphRAG + pre-indexed multimodal evidence]
        AI --> Draft[MedGemma drafts]
        API --> Advisory[Approved NLP / image / forecast / tier jobs]
        Advisory --> Workers[Same isolated serialized AI worker budget]
        Packs[Approved packs] --> Retrieval
        Packs --> Rules
        DB <--> Sync[Sync worker]
    end
    Build[Off-node guideline parsing / RAG-Anything pattern / graph build] --> Review[Source / clinical review and signed compact bundle]
    Review --> Packs
    Sync <-->|Intermittent WAN / mTLS| Hub[Hub gateway / lab services]
    Hub <--> HDB[(Hub database)]
    Hub --> HubAI[Optional approved models / separate capped workers]
    HDB <--> FHIR[FHIR R4 adapter / server]
    FHIR <--> Providers[Receiving referral facilities]
    HDB --> Disclosure[Approved aggregation / disclosure checks]
    Disclosure --> County[De-identified county store / views]
```

Use a modular application rather than many microservices. Separate AI process limits prevent a model crash or memory spike from stopping the clinical API. Inference endpoints remain internal and have no direct clinical database credentials.

## Advisory AI boundary

The five `ai_modality` values are `nlp_structuring`, `image_recognition`, `assisted_cdss`, `predictive_analytics` and `risk_stratification`. NLP extracts candidate entities/summaries from notes or verified OCR; approved image aids flag screening/triage concerns on `DiagnosticReport` assets for human review; explanatory CDSS stays paired with deterministic rules; versioned predictors estimate calibrated longitudinal risks; reviewed risk tiers help prioritize cohort follow-up. These are separately gated capabilities, not activated models. MedGemma 2 E4B, `google/medgemma-2-E4B-it`, targets local text/clinical reasoning drafts and tool-assisted evidence retrieval, including quantized LiteRT-LM builds on clinic nodes/workstations. Separately approved 2D image and native audio jobs retain clinician review and zero allergy, dosing, red-flag or order authority. MedGemma 2 26B MoE is reserved for GPU-equipped Referral Hub / server or VPC deployments with separate budgets; its active parameter count does not establish clinic-node fit. [AI scope and governance](AI.md#five-advisory-modalities).

An explicit application job authorizes/version-pins minimum inputs, checks quality/missingness and artifact scope, resolves deterministic fallback first, then admits an isolated worker. Signed `model_manifest` artifacts referenced by `knowledge_manifest` pin model, preprocessing/features/calibration, explanations, node/hub placement and clinical/local subgroup validation. They introduce no new table and cannot change approved `rule_pack` behavior. Models return protected candidate outputs to the application service's `ai_job` record; clinician review and normal typed API validation are required before any clinical save. Immutable `audit_event` links output/abstention and acceptance/amendment/rejection/override to input/output hashes, model versions, reviewer and reason.

Clinical safety alerts, contraindications, dosing bounds, CPOE checks and critical-result ingestion remain synchronous deterministic services. A reviewed `RiskAssessment` may raise registry/task priority under an approved deterministic policy; it cannot remove a care gap, lower urgent priorities or delay deadlines. Missing/stale/unapproved forecasts remain `unscored`, with existing raised priority retained until reconciliation. Clinical decisions and queue replay remain deterministic for identical committed inputs, policy versions and evaluation time; AI inference itself is not claimed to be deterministic or required for core care.

Bounded multi-component/multi-agent coordination uses an application-owned finite plan and shared versioned `ai_job`/resource/`Task` references for intake/NLP, image/report review, evidence assistance, scheduling/follow-up and risk/progress monitoring. Scheduling and queue maintenance remain deterministic services, not a new AI modality. A node-wide lease serializes every model and verifies unloading between steps; no recursive delegation or agent-to-agent free-text authority is permitted. Licensed clinicians confirm diagnoses, approve plans and resolve edge cases; candidate review cannot bypass dedicated signing/allergy/dosing/red-flag gates. [Coordination and authority](AI.md#bounded-component-coordination-and-clinical-authority).

Completeness, accuracy, consistency, timeliness and representativeness apply to clinical features, extracted evidence, datasets and models. Versioned monitoring policies define bounded local metrics, data/clinical drift and subgroup checks, clinician-feedback review, periodic fairness/clinical audits, stop rules and independent revalidation. Missing outcomes or unsynced data remain unknown. Local advisory suspension preserves deterministic care; monitoring cannot silently retrain models or modify rules. Named data stewards and clinical/ethical/privacy reviewers own those decisions. [Ongoing monitoring](AI.md#data-quality-and-ongoing-monitoring).

Local inference must fit the shared node cap and survive WAN loss; hub inference is optional, explicitly budgeted and unavailable while disconnected. Authorized candidate exchange uses `outbox`/`inbox` with source cutoff/receipt times, identity/version checks and local review, never automatic adoption or a county PHI interface. Quality failure, bias/drift suspension, timeout or abstention preserves protocol cards, red-flag checklists and indexed sources immediately. Per-modality approval, subgroup/bias evaluation and revocation/revalidation are [release gates](TESTING.md), not a blanket multimodal deployment permission.

## Authorization, PHI protection and audit

`local_user` carries approved role/facility assignments, credentialed privileges, account state and policy version. Enforce the [RBAC matrix](SECURITY.md#rbac-matrix) for `nurse`, `clinical_officer`, `pharmacist`, `lab_tech`, `clinic_admin`, `county_viewer`; care-management/logistics extensions remain restricted task roles. Check patient/care relationship, sensitive categories and purpose for every request, not only UI navigation. `clinic_admin` has no default PHI or self-escalation privilege; `county_viewer` can reach only the separate de-identified aggregate service.

Eligible solo clinicians can invoke patient-scoped emergency record access using local re-authentication, reason, short expiry and durable audit without waiting for WAN or another clinician. Append grant/use/closure and independent review evidence; never broaden signing/dispensing credentials, clinical hard bounds or bulk-export rights. Idle lock, patient switch, sign-out and expiry revoke the grant and purge transient context. See [break-the-glass](SECURITY.md#emergency-break-the-glass).

PHI is encrypted throughout transit (local HTTPS and WAN `mTLS`) and at rest, including database/WAL, local media/attachments, sensitive temporary files, audit and offline backups. Authorized clinic/hub services decrypt for care processing; no promise of hub-opaque encryption is implied. Separate key custody, protected recovery and automatic client idle lock/server expiry are deployment requirements. Clinical records and node timers survive lock; transient patient/AI context does not.

`audit_event` is append-only/immutable to application and ordinary administrator roles, covering PHI reads/edits/exports and authentication outcomes, including failed logins. Clinical mutations couple audit atomically; reads/exports durably record access before disclosure. Hash chains/signed checkpoints and independently controlled retained copies provide tamper evidence; a compromised host is not made invulnerable by a local log. Audit failure blocks unaudited PHI disclosure/new emergency grants and invokes downtime, while screen locking remains available. These are [HIPAA-aligned and local safeguards](SECURITY.md#before-real-patient-data), not certification claims.

## Modular clinical content

`rule_pack` and `knowledge_manifest` use the same scope key: `(clinical_domain, presentation_code, facility_tier)`. `clinical_domain` is one of `emergency`, `maternity`, `infectious`, `ncd`, `pediatric`, `general_primary_care`; `presentation_code` is a versioned syndrome/condition coding. Facility tier and capability requirements constrain eligibility. Cross-domain presentations use explicitly approved dependencies and precedence, never an AI-selected blend of rules. See the canonical [artifact contracts](CONTRACTS.md#clinical-artifact-contracts).

Every `rule_pack`, with its compatible `knowledge_manifest`, bundles:

- Deterministic triage decision trees, red-flag triggers and syndromic pathways, including undifferentiated presentations.
- Deterministic dosing/fluid calculators with weight, age, renal/hepatic function and pregnancy adjustments as applicable; explicit prerequisites, contraindications, units, rounding and hard minimum/maximum bounds. Unsupported adjustments block calculation.
- Indexed visual flowcharts and reference/dosing tables with exact guideline version, page/section citation and effective date. Original visual assets and verified structured representations remain linked.
- Pre-referral stabilization checklists and structured handoff templates appropriate to population and facility capability.
- Versioned protocol order sets, synchronous ingredient/class/cross-reactivity allergy and interaction safety rules, critical-result triggers, structured note/treatment-plan templates and operational threshold/acuity-priority policies, with applicable clinical/pharmacy/diagnostic approval.

Shared modules may be bundled as immutable, hash-pinned dependencies; required content cannot be silently omitted. R3/R5 and external approvers validate the complete bundle. Stage, verify and atomically activate a compatible `rule_pack`/`knowledge_manifest` pair; retain old versions for audit. Pin versions and input snapshots for each evaluation. Conflicting, expired, revoked or inapplicable content cannot drive new patient-specific decisions. An encounter version change or pack change invalidates pending evaluations for acceptance and requires explicit review/re-evaluation.

The executable [reference schemas and synthetic bundle](schemas/README.md) define pack/manifest structure, multi-coding, declarative rules, bounded calculators, allergy rules and source assets. The shared [vocabulary](CONTRACTS.md#canonical-vocabulary) fixes domains, stages, intents, roles, states, tables and local resources. Schema v3 adds `guideline_index_ref`/`guideline_links` in each pack and a hashed `guideline_index` in its manifest, alongside explicit `dependencies` and `model_manifest_refs`. Resolve the complete acyclic pack dependency graph offline; empty model references retain rules and read-only indexed evidence without AI. Nonempty references require exact scoped payloads in optional bundle `model_manifests`, validated against [the model deployment contract](CONTRACTS.md#model-deployment-contract), without adding a clinical table or authorizing inference. They validate reference structure only; clinical activation additionally needs approved terminology/formulary mappings, independent expected cases, authenticated signatures and deployment evidence. Synthetic fixtures are permanently excluded from patient use.

GraphRAG links reviewed findings/red flags, syndromes/conditions, medications/classes, contraindications/adjustments, labs, referral criteria and citations, preserving qualified multi-hop evidence for `protocol_search` and `explain_evidence`. The RAG-Anything pack-indexing pattern connects prose with structured tables/dosing charts, captions, flowcharts and diagrams under original guideline sections. Heavy parsing/OCR/vision captioning, embedding and graph construction occur off-node before source verification/signing. Ship compact immutable indexes and original assets; clinic lookup filters every hop, enforces bounded traversal and renders cited visuals beside grounded text. No resident guideline-parser or additional vision-language model competes with MedGemma 2 E4B, ASR or clinical services; optional E4B image jobs share the same serialized AI allocation. Graph relationships never execute safety rules or imply an uncited therapeutic conclusion. [Build/retrieval boundary](AI.md#graphrag-and-rag-anything-pack-build).

Embedded graph storage remains an open, benchmark-gated choice: compare **Relate by Neo4j**, an in-process adjacency index and a read-only SQLite relational index using the same reviewed graph and queries. All candidates are confined to guideline/retrieval indexing in a separately bounded worker; none replaces PostgreSQL, executes deterministic rules or stores patient records. The manifest's `retrieval.storage_contract` fixes this boundary and the existing shared 1 GiB background budget. Pin the selected adapter/runtime and compiled artifact hashes in deployment evidence; model-generated SQL/Cypher, graph mutations and unrestricted agent-memory tools are prohibited. [Candidate evaluation](AI.md#embedded-graph-storage-evaluation) and [RAM/latency/brownout gates](TESTING.md#embedded-graph-store-selection-gate) precede selection.

Each deployment must include separately approved general emergency/undifferentiated fallback content for its supported populations and tier. Missing/conflicting evidence or AI failure immediately exposes the matching deterministic protocol card, red-flag checklist and indexed source flowchart/dosing table. If no specific pack applies, use this approved general fallback and show the coverage gap; never fabricate a disease-specific dose or pathway. [Clinical content](CLINICAL_CONTENT.md) defines activation and fallback safety gates.

Retrieval and MedGemma share the manifest's versioned `rag_policy`: **evidence grounding** restricts claims to approved scoped evidence with immediate abstention/fallback; **consistency** pins protocol/terminology and retrieval/generation configuration across shifts and conditions; **transparency** exposes exact passage/graph/table/flowchart citations, evidence confidence status, freshness/missingness and clinician-review audit lineage. Confidence describes evidence support, never an uncalibrated probability of clinical correctness. [Pillar gates](TESTING.md#rag-fairness-pillar-gates) require diverse-population and edge-case evaluation, repeated/paraphrased cases and independent adjudication; source approval alone does not demonstrate fairness. This policy changes neither deterministic authority nor the serialized memory budget.

## Persistence

Planned logical tables: `resource_current`, `resource_history`, `clinical_event`, `identity_alias`, `outbox`, `inbox`, `sync_cursor`, `sync_conflict`, `audit_event`, `rule_pack`, `knowledge_manifest`, `ai_job`, `local_user`.

A clinical save commits its event, projection, history, audit and outbox in one PostgreSQL transaction. Return success only after commit. Use optimistic concurrency for drafts and append-only corrections for signed clinical events. Snapshots are projections of attributable changes.

`resource_current` holds typed, versioned clinical projections; `resource_history` retains prior versions; `clinical_event` records the attributable changes that produced them. Their payloads preserve FHIR R4 meaning, units, codings, status and references without requiring FHIR serialization or an online terminology service on each clinic write. The [logical schema](CONTRACTS.md#local-persistence-and-patient-context) maps identity to `Patient`, allergies to `AllergyIntolerance`, measurements to `Observation`, diagnoses/problems to `Condition`, medication orders/actual doses to `MedicationRequest`/`MedicationAdministration`, results to `DiagnosticReport` and diagnostic/referral requests to `ServiceRequest`.

Configurable population registries and care-gap rules evaluate committed longitudinal state locally. They create deduplicated, role-routed `Task` projections in the same tables for nurses, clinical officers, pharmacists and care managers. Structured action completion updates clinical state, task status, audit and `outbox` atomically; merely checking a box cannot establish treatment or resolution. Rebuildable registry/dashboard projections consume committed events, show their evaluation version/time and expose backlog. Exception-first monitoring and pre-referral exports reuse these records without duplicate entry. Remote receipt, result acknowledgement and completed follow-up remain separate states.

PostgreSQL recovery does not replace independent backups. The node remains a single point of failure; device destruction may lose changes since the last independent backup.

## Non-linear four-stage clinical workflow

Clinical data links four coordinated stages; `clinical_stage` is descriptive provenance, not an encounter status or a sequential workflow lock:

| `clinical_stage` | Clinical work / resources | Primary terminology |
| --- | --- | --- |
| `clinical_evaluation` | Assessment, SOAP, problem/allergy history, observations and `Condition` candidates with certainty | SNOMED CT findings/syndromes/allergies; ICD-10 diagnoses |
| `investigation` | Authorized `ServiceRequest`, specimens, `Observation` and `DiagnosticReport` review | LOINC labs/vitals; SNOMED CT procedures/findings |
| `intervention` | Stabilization, `MedicationRequest`, actual dispensing/eMAR and `Procedure` | RxNorm plus local formulary for products/ingredients/dose forms; SNOMED CT procedures |
| `resolution_referral_reporting` | Reviewed plans, discharge/handoff/referral, follow-up and approved quality/surveillance measures; optional coverage/billing metadata | ICD-10 diagnoses/cohorts/reporting plus versioned measure definitions |

Stages may repeat and overlap within one encounter. Acute emergency/maternity stabilization and referral preparation can proceed concurrently with evaluation/investigation, without waiting for a confirmed diagnosis, completed lab panel or administrative coverage. Each actual order/dose still requires its own identity, allergy, dosing, credential and idempotent transaction checks. Record performed versus pending work and unknowns; an urgent-referral exception never fabricates a prior stage's completion. Discharge/movement/signature authority remains explicit. Structured actions update longitudinal state once and feed the other stages without duplicate charting; billing metadata never gates care and claims processing remains out of scope.

## Core EHR operations

Lightweight ambulatory and observation/inpatient functions share the existing persistence, audit and `outbox` boundary; no browser clinical database or condition-specific tables are added. The [operational contracts](CONTRACTS.md#ambulatory-scheduling-and-recall) define:

- Demographics/contact details, versioned `Coverage` metadata and longitudinal `Encounter` history. Offline `Appointment` booking/rescheduling and locally evaluated missed-visit recall `Task` queues support ANC, TB/HIV/malaria, NCD reviews and post-referral checks. Coverage is administrative metadata, not verified eligibility or a gate to stabilization. Booking/arrival does not establish completed care; uncertain attendance remains distinct from confirmed no-show.
- Local observation ADT with `care_state` values `triage`, `observation/stabilization`, `maternity/ward`, `discharged`, `referred_out`. `Encounter`/`Location` projections track unit/bed occupancy and movement periods, including overnight stays. Atomic version-checked moves prevent double occupancy. Signed discharge summaries and external handoffs reuse committed facts; transfer preparation is separate from actual departure and receiving-site acknowledgement.
- Point-of-care eMAR as explicit `MedicationAdministration` events linked to `MedicationRequest` and deterministic evaluations: actual drug/dose/route/time/performer, infusion periods, not-given events and corrections. Rebuildable `dose_timer` projections use approved repeat policies and committed administration history; alerts request reassessment and never authorize/administer a dose. Optional locally decoded camera/barcode checks have a manual path and no dedicated scanner, cloud or AI dependency.
- Offline CPOE for `MedicationRequest` prescriptions and `ServiceRequest` labs/imaging/procedures, with one-click approved order-set drafts and separate explicit clinician signing. Synchronous local checks cover allergies, duplicates, weight/age/renal/hepatic/pregnancy bounds and drug interactions, including cross-item checks before atomic set signing. `execution_route` is `on_site` or `referral_hub`; signed send-outs enter `outbox`, with no WAN/AI dependency for local signing.
- E-prescribing/dispensing queues target an on-site dispensary or hub/external pharmacy through the hub connector. Track `draft`, `signed`, `queued_offline`, `transmitted`, `dispensed` milestones separately from authorization, destination receipts and actual/partial supply in `MedicationDispense`. A hub receipt is not external-pharmacy acknowledgement, and dispensing is not administration.
- `DiagnosticReport` access includes point-of-care rapid tests, hub panels, radiology and obstetric ultrasound narrative/measurements plus compressed attachments. Local release and `inbox` ingestion atomically create report/observation and deterministic critical-review tasks; metadata/alerts never wait for attachment downloads. Display examination/issue/hub/node/commit times, exact report version and per-attachment availability. Verified encrypted blobs are staged before availability publication, transferred in bounded resumable chunks and included in backup/restore.
- Structured SOAP/progress notes, longitudinal `CarePlan`/`Goal` references, pre-referral handoffs and discharge summaries commit content, selected typed clinical updates, history, audit and `outbox` atomically. Signed `Composition` snapshots are corrected through addenda/new versions; text acceptance cannot create or sign an order. See [CPOE, reports and documentation contracts](CONTRACTS.md#offline-cpoe-and-protocol-order-sets).

Scheduling/recall and dose-timer evaluation run on the clinic node; timer processing has clinical-service priority and reserved memory, independently of AI workers. Persist source events/versions and recompute after restart; clock changes, missing history and node loss produce explicit uncertainty, never a fabricated countdown. Browser alerts have no closed/suspended-client delivery guarantee. Downtime uses approved paper eMAR/visit/movement records with attributable reconciliation; ordering, scanning or acknowledging an alert cannot stand in for actual administration.

Allergy checks are synchronous during CPOE/order-set selection, e-prescribing/signing, dispensing and planned eMAR administration. Match active/documented allergies to exact ingredients, approved classes and pack cross-reactivity rules; show allergen, reaction, source and rechecked alternative options. `allergy_check_state` is `conflict`, `no_known_conflict` or `not_evaluated`; unknown coverage is never an all-clear. A local `allergy_revision` guard prevents concurrent additions from bypassing signing/administration checks. Hard blocks remain non-overridable; authorized reviewable warnings require reasoned `audit_event`. Late hub updates invalidate evaluations and create clinical-priority review of affected prior offline orders/actual doses without rewriting them. [Allergy contract](CONTRACTS.md#deterministic-allergy-medication-conflict-checking).

Typed text and optional offline dictation feed `nlp_structuring` drafts for SOAP, observations, candidate diagnosis/problem codes, plan proposals and handoff text. MedASR → verified unload → E4B NLP, or native MedGemma 2 E4B audio → editable transcript → source-linked structure, runs under the existing single-model AI cap. The text-assistant interface receives text only; explicit image/audio jobs have separate manifests and bounded inputs. Preserve editable transcript/text spans and uncertainty, keep recording explicit and audio transient, and commit clinical fields only after clinician review through normal atomic APIs. Job/audit metadata is not a chart entry. [Charting contract](CONTRACTS.md#typed-and-dictated-note-to-structure-drafts).

## Workflow alerts and adaptive workspaces

The node evaluates `lab_result_delay`, `discharge_readiness` and `referral_delay` thresholds from committed evidence and approved time anchors. `workflow_alert` is a view over existing `Task` records, not a new table. Operational reminders are deduplicated, non-modal and separate from urgent clinical/red-flag/allergy alerts. Discharge readiness checks stabilization, required eMAR action reconciliation and follow-up plans; `ready_for_review` is not discharge authorization. Pending/unsynced data or clock uncertainty cannot imply completion. [Workflow contract](CONTRACTS.md#operational-alerts-and-acuity-first-workload).

One deterministic workload projection ranks `clinical_critical`, `clinical_time_sensitive`, `operational`, `routine`, in that order. Red flags, unstable observations and overdue repeat-dose review precede bottlenecks/recall, with versioned deadline/tie-break rules and visible reasons/freshness. Node evaluation continues without AI/WAN; bounded operational work cannot starve synchronous clinical checks or timers. Source corrections/restart recompute priorities and expose backlog. Reviewed predictive tiers may adjust follow-up ordering only within approved safety floors.

R1/R2 share the Patient Profile across role-adaptive defaults for `nurse`, `clinical_officer` (including verified physician display labels), `pharmacist` and `lab_tech`. `workspace_mode = role | solo_shift` enables a one-click all-in-one shift view over independently granted capabilities, never a new role or permission bypass. Server filtering protects task details/counts and every action. Role defaults and shortcuts reduce navigation while retaining the same patient/context isolation and clinical review gates. [Workspace UI](UI.md#adaptive-role-workspaces-and-solo-shift).

## Interoperability and authorization at the hub

The Referral Hub translates versioned local resources/events into canonical FHIR R4 4.0.1 resources through approved profiles and mappings. Preserve original codes, clinical certainty, authorship, stable IDs, corrections and source versions. Validate and quarantine exchange failures without blocking unrelated local saves. Hub acceptance and downstream FHIR publication have separate durable receipts. The clinic remains R4-mapped, not a general-purpose FHIR server.

HIE provides data aggregation, a provenance-preserving unified record and care-transition continuity through two exchange patterns. Directed exchange sends stabilization handoffs, referrals and return summaries through `outbox`/`inbox`. Query-based exchange performs authorized FHIR R4 search/pull at the hub/sync boundary, including urgent/EMS lookup; it never blocks local evaluation, stabilization, ordering or referral. Partial, unavailable and no-match responses are distinct. Pulled records follow the same identity, validation, critical-alert, late-allergy and conflict processing as pushed records; a unified view does not destructively auto-overwrite local facts. The [exchange contract](CONTRACTS.md#directed-and-query-based-exchange) defines bounded queries and provenance. FHIR specifies search at the resource endpoint and paged search results. [FHIR R4 search](https://hl7.org/fhir/R4/search.html).

Optional C-CDA/CCD summary transformation belongs solely in the hub/adapter layer with source/version lineage and partner validation. Consumer-mediated exchange remains lightweight/deferred to a separately authorized hub portal; neither capability adds a clinic-node dependency or a county PHI interface.

Exchange is bidirectional: receiving facilities return signed consultation/discharge `Composition` document bundles through their `outbox`, the hub and the origin clinic's `inbox`. Correlate referral IDs and verified patient aliases, retain receiving-provider authorship/source versions, and atomically create review/follow-up tasks at the origin. Ambiguous identities are quarantined; imports never overwrite local signed notes, activate local plans or place orders. Delivery, clinical acknowledgement and completed follow-up remain distinct. [Return-summary contract](CONTRACTS.md#returned-consultation-and-discharge-summaries).

The hub computes approved notifiable-condition, maternal/neonatal/child, outbreak-trend and quality measures in its restricted care-processing boundary. Apply versioned coarsening, suppression and disclosure checks before writing to the separate county aggregate store. County views/exports contain no raw PHI, patient/subject references, attachments or identifiable audit; no drilldown or direct care-store access exists. Report coverage, lag, corrections and suppressed cells explicitly; unsynced clinics are not zero activity. [County reporting](CONTRACTS.md#county-reporting) and [privacy safeguards](SECURITY.md#surveillance-and-county-privacy-boundary) govern release.

Operational exchange additionally maps `Appointment`, `Coverage`, `MedicationDispense`, `MedicationAdministration`, `Procedure`, `Location`, `Task`, `CarePlan`, `Goal`, clinician-reviewed `RiskAssessment`, `DocumentReference` and clinical `Composition` documents. Local care states, risk tiers and prescription milestones map through reviewed profiles; they are not standard FHIR status codes. Dose timers are derived operational views, not medication orders or autonomous instructions. See the [FHIR mapping](CONTRACTS.md#fhir-r4-401-mapping).

Both `rule_pack` and `knowledge_manifest` use the canonical bindings below, pinned to approved editions/value sets and reviewed mappings. ICD-10 (`icd-10`) is the primary operational diagnosis, cohort and hub/county reporting standard. Local writes validate against bundled terminology, without a WAN terminology call. [FHIR R4 identifiers](https://hl7.org/fhir/R4/terminologies-systems.html), [ICD variants](https://hl7.org/fhir/R4/icd.html).

| Binding key | System URI | Use |
| --- | --- | --- |
| `icd-10` | `http://hl7.org/fhir/sid/icd-10` | Primary diagnoses, cohort grouping and reporting |
| `snomed_ct` | `http://snomed.info/sct` | Findings, syndromes, allergies and procedures |
| `rxnorm` | `http://www.nlm.nih.gov/research/umls/rxnorm` | Medication concepts, active ingredients and dose forms |
| `local_formulary` | Institution-controlled, versioned URI | Local products/availability and reviewed ingredient/form mappings |
| `loinc` | `http://loinc.org` | Laboratory tests and vital signs |
| `ucum` | `http://unitsofmeasure.org` | Units |

Store concepts as `coding` arrays of `{system, code, display, version}` plus explicit `primary_system` and mapping status/provenance. Array order is not clinical precedence; the scope key selects the designated primary coding, preserving identity when secondary mappings are added. Optional ICD-11 codings use their own versioned URI and reviewed mapping; the schema leaves coding systems extensible without changing the ICD-10 operational default. Preserve original/unmapped codes and diagnostic certainty: a syndrome, suspected condition or screening flag is not a confirmed diagnosis, and cross-system mappings need not be one-to-one. Historical ICD-10-CM/other variants retain their own system and require reviewed mapping, never relabeling as ICD-10. RxNorm is a normalized medication terminology, not proof of local formulary coverage or a drug-class/cross-reactivity policy; those require separate approved mappings. [RxNorm overview](https://www.nlm.nih.gov/research/umls/rxnorm/overview.html).

External apps/portals use SMART on FHIR at the hub, separately from offline local accounts and node-to-hub mutual TLS. The `patient/*`, `user/*` and `system/*` scope families identify authorization context; request specific resources/actions rather than default wildcard grants:

- Interactive apps use authorization code with PKCE, registered redirect URIs, validated issuer/audience/state and authorized launch context. Request only required resource permissions, for example `patient/Observation.rs` or `user/DiagnosticReport.rs`; `openid fhirUser` is for user identity when needed. Patient context and scopes never replace server-side patient/facility/role checks. [SMART launch](https://hl7.org/fhir/smart-app-launch/STU2.2/app-launch.html), [SMART scopes](https://hl7.org/fhir/smart-app-launch/STU2.2/scopes-and-launch-context.html).
- Pre-authorized backend integrations use asymmetric client authentication and narrowly granted `system/` scopes, for example `system/Observation.rs`. Avoid wildcard/write permissions by default; separately approve writes and audit provenance. [SMART Backend Services](https://hl7.org/fhir/smart-app-launch/STU2.2/backend-services.html).
- Validate token expiry and granted permissions on every request; audit access, restrict refresh/offline grants and support revocation. A hub outage must not prevent local care. Partner SMART versions, capabilities and grants require verification before release.

## Failure behavior

| Condition | Behavior |
| --- | --- |
| WAN down; node/LAN healthy | Local accounts, records, rules, specimen workflows and provisioned AI remain available; remote state is timestamped |
| Browser cannot reach node | Previously cached approved read-only protocols only; no confirmed patient writes, calculators or AI guarantee |
| Node failure | Downtime process and spare-node restore |
| Model failure, timeout or abstention | Records/rules continue; immediately show deterministic protocol card, red-flag checklist and indexed source assets; lexical search remains available |
| Sync validation failure | Visible quarantine/conflict queue; unrelated records continue |
| Audit capture or emergency authorization unavailable | No unaudited PHI disclosure/new emergency grant; approved downtime/static guidance; screen lock/context purge still work |
| Disk full/failed commit | No saved indicator; preserve existing clinical data and enter downtime procedure |
| Low disk or UPS battery | Stop optional work first; close write admission before reserves are exhausted; preserve committed records and use the downtime workflow |

Use browser-to-node and node-to-hub checks separately. Browser `online` status is not proof of either. The browser cannot reliably distinguish LAN failure from node failure; display “clinic node unreachable” until investigated.

## UPS, brownouts and storage safety

- Protect node and LAN/router with a monitored UPS. On sustained power loss/low battery, stop model loading, generation, downloads and indexing; warn clients, stop accepting new writes, drain or roll back in-flight transactions, then shut PostgreSQL and the OS down cleanly before battery exhaustion. Measure the shutdown reserve on the actual device; rehearse repeated brownouts and interrupted shutdown.
- Require `fsync=on`, `full_page_writes=on` and `synchronous_commit=on` for clinical transactions, with storage that honors flushes. Do not make commit depend on a remote synchronous standby. WAL replay restores consistency after an abrupt interruption; a saved receipt follows durable local commit, not the next checkpoint. [PostgreSQL WAL settings](https://www.postgresql.org/docs/18/runtime-config-wal.html).
- Benchmark checkpoint interval/completion behavior against recovery time and clinical latency. Monitor data/WAL volumes, WAL retention, free bytes/inodes and `outbox` growth; `max_wal_size` is not a hard disk cap. [PostgreSQL checkpoints](https://www.postgresql.org/docs/18/wal-configuration.html).
- R4 must configure warning/critical thresholds and a protected WAL/shutdown reserve before deployment. At warning, suspend downloads, pack staging, AI and rebuilds; preserve clinical capacity. At critical reserve, reject new mutations before opening transactions and expose read-only guidance plus downtime instructions. Never delete WAL, history, audit or unacknowledged `outbox` entries to reclaim space. Resume writes only after storage health and reserve checks pass.

Graph-store recovery is independent of clinical WAL recovery. Stage immutable pre-built indexes on the same filesystem as their activation target, verify hashes/compatibility, durably flush files and activation metadata, then publish one verified bundle generation. On interrupted activation, reconcile to a complete verified generation; never combine new rules with an old index. Missing/corrupt indexes disable optional retrieval and retain exact `fallback_refs.access_path = deterministic_asset_id` lookup from independently verified source assets. Restore indexes by copying an approved artifact, not parsing guidelines or rebuilding graphs bedside. Graph startup/replay must have bounded time and memory and cannot delay clinical-service startup; any store-specific WAL/checkpoint claims still require actual-device fault tests.

## PWA boundary

Use stable local DNS and trusted HTTPS. Provision clients before offline use. Cache only approved static content; do not cache patient responses, credentials or reports in the service worker. Do not introduce IndexedDB clinical records in the MVP. Unsaved forms are transient and must not appear durable.

R1/R2 use one persistent [Patient Profile](UI.md) header/context drawer for identity, safety facts, encounter/version lock and separate local commit/hub sync/conflict indicators. Patient switch, idle lock or sign-out clears transient forms, drafts, retrieval context and AI state and revokes emergency access; late responses cannot enter the next patient's view. Re-authentication uses locally provisioned accounts while WAN is unavailable.

## Resource assumptions — not benchmark results

Baseline: 16 GB RAM (about 14.9 GiB before hardware reservations), four-core-or-better CPU, SSD, local router and UPS. Proposed admission budget, to be validated on measured usable RAM:

| Allocation | Planning budget |
| --- | --- |
| OS, PostgreSQL, clinical API, deterministic safety/critical-result/dose-timer evaluation and static protocol service | 4 GiB protected from AI allocation |
| All AI workers combined, including weights, KV cache and runtime overhead | At most 6 GiB, only one loaded model at a time |
| Sync, lexical/graph indexes and bounded background work | 1 GiB |
| Unallocated safety headroom | At least 3 GiB |

Enforce separate process/cgroup limits and clinical reservations; AI admission must leave the clinical budget and headroom intact. Serialize routing → query embedding → generation, unloading each model and confirming memory reclamation before loading the next. ASR, OCR, image, predictive and stratification workers share this same one-model/one-job cap; audio buffers, preprocessing, image tensors, feature extraction, calibration and explanation buffers count toward the AI allocation. Dictation uses MedASR → unload/verify reclamation → E4B NLP, or native E4B audio/transcript/structure under one lease, with bounded recording/chunk sizes and no simultaneous resident speech/text models. Count native image/audio encoders and load peaks inside the same 6 GiB cap; unsupported LiteRT-LM modality builds are rejected. A provisioned workstation follows the same limits and node-owned authorization/context lifecycle; no clinical database or browser patient cache moves to it. Reuse precomputed evidence references, not resident model state. If a model or its load peak cannot fit, decline the AI job and use deterministic/lexical or typed-entry fallback. Stop/unload AI first under pressure; do not rely on swap, overcommit or an OOM kill of the clinical API to balance memory.

Start with one active AI job, a queue of at most three, 4,096 context tokens and 384 generated tokens for text jobs. Non-text manifests additionally bound image dimensions/batches, longitudinal feature windows and execution time; no unbounded batch runs on a clinic node. Enforce bounded queue/admission deadlines and immediate acute-care fallback. Benchmark load/unload peaks, sustained memory, swap, thermal behavior, power and clinical API latency under concurrent clients. Hub models require their own approved CPU/RAM/accelerator/storage/concurrency limits and admission tests; no hub sizing is assumed here. R4 owns resource enforcement; R5 proves worker compliance. These are admission limits, not measured model-fit claims.

Bound attachment transfer/decompression and rendering memory within background allocations; suspend them before clinical safety checks, critical-result ingestion or timers lose capacity. Attachment downloads cannot consume the protected disk/WAL reserve or delay small clinical sync events.

The 1 GiB background allocation includes the aggregate working set of graph/lexical/vector lookup, visual-asset decoding and quality counters across all installed packs; it is not a per-pack allowance. Keep inactive indexes on disk, bound caches/query expansions and account for memory-mapped pages. Index validation/staging pauses under pressure. Heavy guideline parsing, graph builds and vision-language captioning are prohibited on the bedside node, including during idle periods; off-node builders have separately recorded resource limits. A graph/index failure removes optional retrieval, while exact approved fallback cards/tables remain available independently. The eight-step coordination cap, one active AI lease and three-job queue in [AI](AI.md#bounded-component-coordination-and-clinical-authority) fit inside existing allocations rather than creating a new worker budget.
