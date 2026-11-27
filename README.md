# Clinic Edge

Offline-first clinical decision support and TB diagnostic referral workflows for low-resource clinics in Kenyan counties such as Turkana, Wajir and Tana River.

**Status: repository scaffold and planning documentation only.** There is no runnable application, dependency lockfile, database migration, model bundle or deployment configuration yet. No clinical validation or hardware benchmark has been completed. Do not use this repository for patient care.

## What we are building

- Emergency and maternity protocol navigation, red-flag checklists and validated dosing calculations.
- TB screening, approved test/specimen guidance, quality checks and rejection/recollection.
- Specimen referral and transport milestones, laboratory results, acknowledgement and linkage-to-care follow-up.
- Local records with asynchronous exchange and county aggregate reporting.
- Cited AI drafts for clinician review, with deterministic rules retaining authority over dosing, triage and test selection.

The MVP covers **three clinician-selected clinical pathways and one TB referral network**, delivered by five engineers over ten working weeks plus remaining calendar contingency. The first release uses synthetic data and demonstrates engineering behavior; clinical deployment has additional approval gates.

## Start here

1. Read [onboarding](docs/ONBOARDING.md) and [scope](docs/SCOPE.md).
2. Find your deliverables in [team ownership](docs/TEAM.md) and [roadmap](docs/ROADMAP.md).
3. Review [architecture](docs/ARCHITECTURE.md) and [proposed contracts](docs/CONTRACTS.md) before implementation.
4. Use [contributing guidance](CONTRIBUTING.md) and [test/release gates](docs/TESTING.md) for each change.

The [documentation index](docs/README.md) links clinical-content, AI, security, decisions and operational guidance.

## Proposed stack

| Layer | Selection |
| --- | --- |
| Browser/PWA | React, TypeScript, Vite |
| API and persistence | FastAPI, PostgreSQL |
| Medical text drafts | MedGemma 1.5 4B |
| Embeddings | Qwen3-Embedding-0.6B |
| Intent routing | Qwen3-1.7B |
| Orchestration | Local LangGraph with restricted typed tools |
| Retrieval | Approved document packs, SQLite FTS5 and vector similarity |
| Packaging/exchange | Planned Docker Compose, sync gateway and FHIR R4 hub adapter |

Exact versions, model artifacts and runtime compatibility must be frozen after the week-one benchmark. See [AI design](docs/AI.md).

## Connectivity contract

With internet unavailable but the clinic LAN and node healthy, core workflows operate locally. If a browser cannot reach the node, only previously cached approved read-only protocols are available; patient writes, calculators and AI are not guaranteed. A local save and a hub acknowledgement are separate states.

## Repository map

```text
apps/web/src/             Shared, clinical, TB, laboratory and administration UI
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
```

The existing [Clinic Edge System Design](Clinic_Edge_System_Design.docx), dated 24 November 2026, is the baseline. Changes and clarifications are recorded in [decisions](docs/DECISIONS.md). Keep patient data, credentials, model weights and private clinical documents out of Git. Redistribution permissions and repository licensing remain unresolved.
