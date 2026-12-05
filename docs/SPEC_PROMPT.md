# Fine-tuned clinic-edge specification prompt

Use this prompt instead of the 11-section megaprompt when updating `offline_clinical` docs, schemas or contracts. It was grounded on 4 December 2026 by reading MedGemma `cookbook/edge_care` and `python/data_accessors`, then aligning this repository. Do not reintroduce the rejected defaults listed at the end.

Status: specification aid. It does not approve clinical content, install models or claim faster care.

## Product objective

Build an **offline-first, disease-agnostic** clinic node for remote, low-resource clinics covering acute emergencies, maternity/obstetrics, infectious disease (TB/HIV/malaria), NCDs, pediatrics and undifferentiated presentations. Faster evidence-based decisions are an **acceptance objective** measured by [TESTING.md](TESTING.md#outcome-driven-decision-and-charting-benchmarks), not a claimed result.

Deterministic `rule_pack` logic is authoritative for allergy, dosing/fluids and red flags. Licensed clinicians make every diagnosis, order, dose and plan. AI drafts, structures and signals only.

## Canonical vocabulary (use once, everywhere)

Keep route enums, table names, terminology systems, accessor contracts and role deliverables identical across `ARCHITECTURE.md`, `AI.md`, `TEAM.md`, `CLINICAL_CONTENT.md`, `TESTING.md`, `CONTRACTS.md`, `DATA_ACCESS.md`, `UI.md` and `docs/schemas/`.

| Definition | Exact values |
| --- | --- |
| `clinical_domain` | `emergency`, `maternity`, `infectious`, `ncd`, `pediatric`, `general_primary_care` |
| Scope key | `(clinical_domain, presentation_code, facility_tier)` |
| `clinical_stage` | `clinical_evaluation`, `investigation`, `intervention`, `resolution_referral_reporting` (provenance, not a linear gate) |
| `assistant_intent` | `protocol_search`, `dosing_lookup_redirect`, `explain_evidence`, `summarize_encounter`, `condition_status`, `referral_handoff_draft`, `unsupported` |
| `ai_modality` | `nlp_structuring`, `image_recognition`, `assisted_cdss`, `predictive_analytics`, `risk_stratification` |
| `core_role` | `nurse`, `clinical_officer`, `pharmacist`, `lab_tech`, `clinic_admin`, `county_viewer` |
| `care_state` | `triage`, `observation/stabilization`, `maternity/ward`, `discharged`, `referred_out` |
| `prescription_state` | `draft`, `signed`, `queued_offline`, `transmitted`, `dispensed` |
| Persistence tables | `resource_current`, `resource_history`, `clinical_event`, `identity_alias`, `outbox`, `inbox`, `sync_cursor`, `sync_conflict`, `audit_event`, `rule_pack`, `knowledge_manifest`, `ai_job`, `local_user` |
| Terminology | ICD-10 primary (`icd-10`); SNOMED CT; RxNorm + `local_formulary`; LOINC; UCUM. Store `{system, code, display, version}` arrays |

`physician` is a credential label under `clinical_officer`. `workspace_mode` is `role` \| `solo_shift`.

## Architecture that must stay true

- One clinic node: FastAPI + PostgreSQL + deterministic rules + sync + isolated AI workers. Referral hub owns FHIR R4, SMART, lab, C-CDA and county aggregates.
- Packs bundle: triage/red flags/syndromic pathways; weight/age/renal/hepatic/pregnancy calculators with hard min/max; cited flowcharts/tables; pre-referral checklists/handoffs; order sets; allergy/cross-reactivity rules.
- UPS/brownout: `fsync=on`, `full_page_writes=on`, `synchronous_commit=on`; bounded fsync+atomic-rename caches; **no unjoined daemon writer threads**; drain WAL then shut down before battery exhaustion.
- Hardware-specific RAM budgets: protected clinical reservation, serialized AI budget, shared background budget and safety headroom; their sum must fit measured usable RAM. No fixed RAM capacity cap.
- **One generative/ASR/vision worker.** Memory-mapped EmbeddingGemma 2 270M (165 MB) **may co-reside** with MedGemma 2 E4B when measured combined peaks fit the deployment AI budget. **Serialize MedASR (`transformers`/`torch`) against LiteRT-LM.**
- Clinic tokens: 4,096 context, **2,048 output including thinking**. `thinking_budget` **512** for tool-calling `assisted_cdss`, **0** for extract/mdt/JSON. Job deadline **180 s** planning ceiling. Passage clip **1,300 / ±300 / 4,800** chars.
- Immediate deterministic fallback on missing/conflicting/out-of-pack evidence, timeout or abstention: protocol card + red-flag checklist + indexed flowchart/dosing table.
- GraphRAG + RAG-Anything are **off-node pack-build extensions**. edge_care is **flat SQLite dense RAG**. D41 (Relate vs in-process vs SQLite) stays open. PostgreSQL remains the clinical system of record.

## MedGemma code invariants (copy these, not the demo app)

From `cookbook/edge_care` and `python/data_accessors`:

| Invariant | Required clinic behavior |
| --- | --- |
| Bundles | `medgemma-2-e4b-it.litertlm` (4.69 GB) + `embeddinggemma-2-text-270m.litertlm` (165 MB, 768-d L2) |
| Prefixes | query `task: search result \| query: `; document `title: <title> \| text: `; chunker `task: sentence similarity \| query: ` |
| Abstain | Recalibrate per pack. `0.74` is ASHA HBYC-only |
| Tools | Typed Python; structured `dict` or `{"error": ...}`; pediatric/population exclusions fail closed; **application allowlist can deny**. Do not copy `approve_tool_call` → `True` |
| Prompt | Never recommend drug doses; never answer guidelines from memory; quote `(p.N)` or abstain |
| MedASR | No official LiteRT export; 16 kHz mono 16-bit PCM WAV; English only until local eval; HITL transcript before LLM |
| `mdt` | `max_workers=1`, `max_repair_turns=1`, compact schemas, DPI 300, max 10 pages, drafts only |
| Eval | `eval_guideline_rag.py`: artifact glyphs/chunk caps, page_recall@1/@5, OOS abstention, threshold sweep, false refusal. 60 ASHA items ≠ 200-question clinic gate |
| Accessors | `AbstractDataAccessor` → `process_files_with_handlers` inside `ExitStack`. Sources include `DICOM_EXTERNAL_CAMERA_IMAGES`. OpenSlide cap `10000×10000`. WSI `TILED_FULL`, 8.0X max downsample. CT windows `(0,2048),(175,80),(40,80)`. Redact credentials to `'PRESENT'` |
| Do not copy | Upstream `__len__()` consuming the iterator; `isinstance(RescaleSlope, int\|float)` skipping numeric strings; GraphRAG claims; 384 output tokens; 30 s CPU abort; loading torch + LiteRT-LM together |

Full `DataAccessorError` catalog: `INVALID_REQUEST_FIELD_ERROR`, `UNAPPROVED_DICOM_STORE_ERROR`, `DICOM_TILED_FULL_ERROR`, `DICOM_IMAGE_DOWNSAMPLING_TOO_LARGE_ERROR`, `PATCH_OUTSIDE_OF_IMAGE_DIMENSIONS_ERROR`, `INVALID_ICC_PROFILE_TRANSFORM_ERROR`, `INTERNAL_ERROR`, `INVALID_CREDENTIALS_ERROR`, `HTTP_ERROR`, `DICOM_PATH_ERROR`, `TOO_MANY_PATCHES_ERROR`, `LEVEL_NOT_FOUND_ERROR`, `EZ_WSI_STATE_ERROR`, `IMAGE_DIMENSION_ERROR`, `DICOM_ERROR`, `UNHANDLED_GCS_FILE_ERROR`, `UNHANDLED_HTTP_FILE_ERROR`, `UNHANDLED_GENERIC_BYTES_ERROR`, `PATCH_DIMENSIONS_DO_NOT_MATCH_ENDPOINT_INPUT_DIMENSIONS_ERROR`.

## Clinical / EHR contracts (keep)

Non-linear four-stage workflow; SOAP/plans/handoffs/discharge; offline CPOE/order sets/e-prescribing with **zero AI order authority**; synchronous allergy checks; eMAR + dose timers; `DiagnosticReport` + canonical data accessors; scheduling/recall; ADT `care_state`; persistent Patient Profile (identity, safety strip, sync pill, hard context reset); closed-loop registries → role queues; operational alerts distinct from red flags; acuity-first solo/role workspaces; directed `outbox`/`inbox` plus hub FHIR search; SMART at hub; RBAC + break-the-glass; encryption at rest/in transit; de-identified county surveillance.

## Roles

R1 Patient Profile / evaluation UI; R2 closed-loop, labs, referrals, monitoring; R3 rules, terminology, FHIR, accessor contracts; R4 sync, UPS/WAL, resource budgets, hub; R5 packs/indexes, MedGemma/MedASR, eval harness. External clinical/lab/pharmacy/privacy approvers are not a sixth engineer.

## Files to keep consistent

Update `docs/ARCHITECTURE.md`, `docs/AI.md`, `docs/TEAM.md`, `docs/CLINICAL_CONTENT.md`, `docs/TESTING.md`, `docs/CONTRACTS.md`, `docs/DATA_ACCESS.md`, `docs/schemas/*` (including `rule_pack.schema.json` and the maternity + NCD fixture). Deduplicate vocabulary tables. Do not claim schema passes as clinical or outcome evidence.

## Open questions (leave in the decision register)

1. Measured E4B LiteRT-LM RSS/KV with PostgreSQL + FastAPI on the actual deployment node.
2. E4B + EmbeddingGemma mmap co-residency versus per-query unload on that node.
3. D41 graph store: Relate by Neo4j vs in-process vs SQLite, with brownout recovery.
4. Per-pack abstain threshold and six-domain eval sets.
5. MedASR LiteRT (or other) conversion; language/accent coverage.
6. Named clinical/lab/pharmacy approvers and the first release matrix.

## Rejected defaults (do not restore)

- Single-disease or TB-only architecture.
- 384 clinic output tokens; 30 s CPU admission timeout.
- Mandatory embedder unload before every E4B turn.
- edge_care as GraphRAG/RAG-Anything or as a production EHR.
- LiteRT-LM auto-approved tools.
- Six-code-only `DataAccessorError` enum.
- Linear stage gates on emergency/maternity stabilization.
- AI order, allergy, dosing or red-flag authority.
- Unjoined daemon cache writers; swap/OOM as memory policy.
- Activating synthetic fixtures for patient use.
