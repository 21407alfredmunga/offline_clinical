# Clinic Edge

Offline-first clinical decision support and closed-loop care for all diseases and clinical presentations in remote clinics, including Kenyan counties such as Turkana, Wajir and Tana River.

**Status: repository scaffold, reference specifications, automated reference checks and development graph benchmarks.** There is no runnable clinical application, application dependency lockfile, database migration, model bundle or deployment configuration yet. The [reference schemas and synthetic fixtures](docs/schemas/README.md) can be validated locally; no clinical validation, target-device model-fit or care-outcome benchmark has been completed. The [development graph baseline](evals/README.md) is recorded separately. Do not use this repository for patient care.

## What we are building

- Modular, versioned `rule_pack`/`knowledge_manifest` bundles for acute emergencies, maternity/obstetrics, infectious diseases including TB/HIV/malaria, NCDs, pediatrics and undifferentiated presentations.
- Approved deterministic triage, syndromic pathways, bounded dosing/fluid calculations and indexed source flowcharts/tables.
- Non-linear Clinical Evaluation, Investigation, Intervention and Resolution / Referral / Reporting, allowing emergency stabilization and referral concurrently with investigation. Versioned ICD-10, SNOMED CT, RxNorm/local-formulary and LOINC coding arrays preserve interoperability and clinical certainty.
- A persistent Patient Profile, configurable population registries/care gaps and role-routed action queues that update longitudinal records without duplicate entry.
- Offline follow-up scheduling/missed-visit recall, demographics/coverage metadata and longitudinal visit history across ambulatory cohorts.
- Observation/ward movement and bed/unit tracking, discharge summaries, and point-of-care eMAR with deterministic repeat-dose review timers and optional local camera/barcode checks.
- Offline CPOE and approved order sets, clinician-signed e-prescriptions, on-site/hub pharmacy queues and actual dispensing records with deterministic safety/interaction checks.
- Immediate ingredient/class/cross-reactivity allergy checks through ordering and planned administration, with audited reviewable exceptions and late-hub-update reconciliation.
- Rapid tests, laboratory panels and radiology/obstetric ultrasound/dermatology/pathology reports with compressed attachments and a typed, bounded local-handler/hub-accessor pipeline, critical-result review and source/sync provenance.
- Structured SOAP/progress notes, longitudinal treatment plans, handoffs and discharge summaries committed atomically on the clinic node.
- Pre-referral stabilization/handoff exports, specimen transport, laboratory results, acknowledgement and closed-loop follow-up.
- Durable local records with asynchronous exchange, hub-boundary FHIR R4/SMART interoperability and offline-aware monitoring/aggregate reporting.
- Formal role permissions and audited emergency record access, automatic idle lock, immutable PHI-access audit and mandatory database/media/backup encryption.
- Returned referral consultation/discharge summaries for coordinated follow-up, plus de-identified surveillance/quality reports behind a separate county privacy boundary.
- Five separately approved advisory AI modalities: NLP structuring, image screening aids, explanatory CDSS, calibrated forecasts and clinician-reviewed risk tiers for follow-up. Source/feature explanations, local/subgroup validation, bias controls and immutable output/override audit are required; deterministic rules retain dosing, triage and test-selection authority, with MedGemma 2 E4B text, 2D image and audio tasks each requiring local validation.
- Typed and optional offline dictated notes become editable source-linked SOAP/observation/problem-code/plan/handoff drafts before clinician review and clinical commit; local ASR shares the generative-worker budget and cannot remain resident with LiteRT-LM.
- Acuity-first role-adaptive and solo-shift workspaces, with non-intrusive lab/discharge/referral workflow alerts and unchanged RBAC boundaries.

Faster evidence-based decision-making is a measured acceptance objective: [benchmark gates](docs/TESTING.md#outcome-driven-decision-and-charting-benchmarks) compare protocol/dose decisions, reviewed charting and navigation time with current workflows while checking accuracy and source fidelity. No speed improvement has been demonstrated yet.

The platform is disease-agnostic; each release activates only approved domain/presentation/population/facility-tier combinations. The [first demonstration plan](docs/RELEASE_PLAN.md) runs January 10–March 15 (2027 assumed), with five named engineers, synthetic maternity/NCD scenarios and four deferred domains. The project owner approved a 70% availability assumption; leave and holidays remain pending. [Workstation-cluster and OpenMedReason evaluation planning](evals/README.md) records one designated API/database server sized for the institution and the requested combined modalities. Hardware is undecided and no models are installed. The first release demonstrates engineering behavior; external reviewers remain unallocated for later clinical deployment.

## Start here

1. Read [onboarding](docs/ONBOARDING.md) and [scope](docs/SCOPE.md).
2. Find your deliverables in [team ownership](docs/TEAM.md) and [roadmap](docs/ROADMAP.md).
3. Review [architecture](docs/ARCHITECTURE.md) and [proposed contracts](docs/CONTRACTS.md) before implementation.
4. Use [contributing guidance](CONTRIBUTING.md) and [test/release gates](docs/TESTING.md) for each change.

The [documentation index](docs/README.md) links clinical-content, AI, security, decisions and operational guidance. Run the [locked reference checks](docs/VERIFICATION.md) with `python scripts/check.py`; the application itself is not implemented in this checkout.

## Proposed stack

| Layer | Selection |
| --- | --- |
| Browser/PWA | React, TypeScript, Vite |
| API and persistence | FastAPI, PostgreSQL |
| Local advisory AI | MedGemma 2 E4B, including quantized LiteRT-LM candidates; optional MedASR or native E4B audio |
| Hub advisory AI | MedGemma 2 26B MoE on approved GPU-equipped hub/server or VPC infrastructure only |
| Embeddings | EmbeddingGemma 2 270M text-only query/index target; pinned metadata and local validation required |
| Intent routing | Explicit UI/deterministic routing first; optional bounded model proposals under the same serialized budget |
| Model activation | Exact runtime/quantization, NLP/OCR/image/predictive tasks and local populations remain unapproved until validation; all share governed resource and review contracts |
| Orchestration | Local LangGraph with restricted typed tools |
| Retrieval | GraphRAG over approved document packs, with SQLite FTS5 and vector similarity; embedded graph store unselected pending [Relate/in-process/relational comparison](docs/AI.md#embedded-graph-storage-evaluation) |
| Packaging/interoperability | Planned Docker Compose, sync gateway and HL7 FHIR R4 hub adapter for interoperability |

Hardware RAM capacity has no fixed cap; deployment-specific clinical, AI, background and headroom budgets must fit measured usable memory. Exact versions, model artifacts and runtime compatibility must be frozen after the week-one benchmark. See [AI design](docs/AI.md).

## Connectivity contract

With internet unavailable but the clinic LAN and node healthy, core workflows operate locally. If a browser cannot reach the node, only previously cached approved read-only protocols are available; patient writes, calculators and AI are not guaranteed. A local save and a hub acknowledgement are separate states.

## Repository map

```text
apps/web/src/             Shared Patient Profile, clinical, care queues, referral and lab UI
services/api/            Clinical APIs, rules, FHIR, authorization and audit
services/sync/           Outbox, inbox and conflicts
services/hub/            Laboratory, referrals, reporting and FHIR adapter
services/ai/             Models, retrieval, routing, graphs and restricted tools
packages/contracts/     API and event schemas; generated types when implemented
database/migrations/    Reviewed schema migrations
clinical/rule-packs/     Approved rules and review evidence
knowledge/manifests/    Approved corpus metadata and artifact references
interoperability/       FHIR profiles, terminology and partner fixtures
tests/                  Application and fault-injection tests
evals/                  AI evaluation cases and reports
infra/                  Deployment configuration when implemented
runbooks/               Operational procedures and readiness checklist
docs/                   Team documentation and decisions
docs/schemas/           Reference JSON schemas, synthetic bundle and offline validator
```

The existing [Clinic Edge System Design](Clinic_Edge_System_Design.docx), dated 24 November 2026, is the historical baseline. The current documentation supersedes its narrow pathway/network scope as recorded in [decisions](docs/DECISIONS.md). Keep patient data, credentials, model weights and private clinical documents out of Git. Redistribution permissions and repository licensing remain unresolved.
