# Team documentation

These documents translate the baseline design into implementation guidance. They describe planned behavior unless explicitly marked as implemented with evidence.

| Document | Read when |
| --- | --- |
| [Onboarding](ONBOARDING.md) | Joining the team or preparing a workstation |
| [Scope](SCOPE.md) | Choosing MVP work and interpreting user journeys |
| [Team](TEAM.md) | Assigning work or locating reviewers |
| [Architecture](ARCHITECTURE.md) | Understanding deployment, persistence and failure boundaries |
| [Contracts](CONTRACTS.md) | Designing API/sync/FHIR, CPOE/prescribing, diagnostic reports, attachments or clinical-documentation interfaces |
| [Frontend/Patient Profile](UI.md) | Building shared patient context, adaptive role/solo workspaces, acuity/operational alerts, allergy checks, typed/dictated review and core EHR views |
| [Clinical content](CLINICAL_CONTENT.md) | Curating/approving multi-disease `rule_pack` and `knowledge_manifest` bundles |
| [Reference schemas](schemas/README.md) | Validating versioned packs/manifests, ICD-10/RxNorm coding slots, parallel stages and disabled maternity/NCD fixtures |
| [AI](AI.md) | Implementing the five advisory modalities, retrieval/routing, clinician review, model governance, calibration or local/subgroup bias evaluation |
| [Security](SECURITY.md) | Applying the RBAC matrix, emergency access, immutable audit, PHI encryption, idle lock and county disclosure controls |
| [Testing](TESTING.md) | Planning verification, comparative decision/charting/navigation benchmarks and release acceptance |
| [Specification prompt](SPEC_PROMPT.md) | Fine-tuned all-disease clinic-edge specification prompt grounded in MedGemma `edge_care` and `data_accessors` |
| [Roadmap](ROADMAP.md) | January 10–March 15 synthetic demonstration schedule and dependencies |
| [First release plan](RELEASE_PLAN.md) | Reviewing scope, capacity, assignments, dependencies and readiness blockers |
| [Verification](VERIFICATION.md) | Installing locked tooling and running local/CI checks |
| [Development benchmarks](../evals/README.md) | Reproducing graph measurements and locating hardware/model evidence gaps |
| [Decisions](DECISIONS.md) | Checking assumptions, changes and unresolved dependencies |
| [Operations readiness](../runbooks/README.md) | Preparing installation, downtime, restore and handoff |
| [Contributing](../CONTRIBUTING.md) | Preparing and reviewing changes |

Historical baseline: [Clinic Edge System Design](../Clinic_Edge_System_Design.docx); the [decision register](DECISIONS.md) records superseded scope and current reference contracts. Source links support design decisions; they are not evidence of project-specific validation.
