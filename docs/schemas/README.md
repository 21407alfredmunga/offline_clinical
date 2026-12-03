# Clinical artifact reference schemas

Status: runnable structural/reference checks, not an implemented clinical engine, approved guideline bundle or deployment signer. The [clinical-content approval process](../CLINICAL_CONTENT.md) and [release gates](../TESTING.md) remain mandatory.

| File | Purpose |
| --- | --- |
| [platform_contract.schema.json](platform_contract.schema.json) | Shared enum definitions for domains/stages, intents, modalities, roles, states, tables/resources and guideline content/node/relationship kinds; checked against normative documentation |
| [rule_pack.schema.json](rule_pack.schema.json) | Six clinical domains; versioned scope, coding arrays, triage graphs, concurrent stages, bounded dose/fluid expressions, allergy rules, visual sources, stabilization/handoff templates, pinned dependencies and guideline-index links |
| [knowledge_manifest.schema.json](knowledge_manifest.schema.json) | Matching scope, validity, terminology, citations/assets, compatible pack hash, optional model references, embedded guideline index and backend-neutral read-only storage contract |
| [guideline_index.schema.json](guideline_index.schema.json) | Off-node build lineage, parent sections, structured tables, captions/visuals/flowchart branches, cited directed relationships and bounded lookup limits |
| [rag_policy.schema.json](rag_policy.schema.json) | Manifest-bound evidence grounding, consistency and transparency requirements; pinned configuration, abstention/fallback, visible evidence confidence/freshness and clinician/audit obligations |
| [model_manifest.schema.json](model_manifest.schema.json) | Task/scope/model/runtime, E4B/LiteRT-LM and GPU-only 26B placement, serialized resource ceilings, clinician review/audit and validation/monitoring references |
| [clinical_bundle.schema.json](clinical_bundle.schema.json) | Paired packs/manifests with optional resolved model payloads |
| [multi_disease_bundle.json](examples/multi_disease_bundle.json) | One acute maternity/postpartum-haemorrhage scenario and one chronic NCD/hypertension scenario; both synthetic and disabled |
| [synthetic-guideline.md](examples/synthetic-guideline.md), [synthetic-flowchart.svg](examples/synthetic-flowchart.svg), [synthetic-relationships.svg](examples/synthetic-relationships.svg) | Local, checksummed references with exact section/version/effective date, visual branches and captioned relationship diagram; no clinical authority |
| [model_manifest.json](examples/model_manifest.json) | Disabled synthetic E4B/LiteRT-LM task; placeholder weights/evidence, no installed model or benchmark result |
| [validate_examples.py](validate_examples.py) | Schema/meta-schema, cross-reference and negative-case validation |

## Validate locally

Python 3.10+ is required. Provision the pinned validator and its dependencies once; validation then uses local schemas/assets without network retrieval. This is separate from the unimplemented application runtime.

```bash
python3 -m pip install --target /tmp/offline-clinical-schema-deps -r docs/schemas/requirements.txt
PYTHONPATH=/tmp/offline-clinical-schema-deps python3 docs/schemas/validate_examples.py --self-test
```

The checker validates seven [JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12/json-schema-core) schemas and two pack/manifest/index sets. It checks the canonical vocabulary table, AI intent/modality tables, architecture table names, local resource list and UI/RBAC roles for drift. Artifact checks cover scope/validity/terminology, IDs/hashes/source sections, bounds/adjustment bindings, decision graphs, pinned dependencies and index/parent/content/caption/graph/rule links. It compares synthetic Markdown table cells and SVG branch labels with their originals. Negative cases reject unknown enums, missing safety/citation metadata, altered cells/branches, detached captions, unresolved/uncited edges, bedside parsing, excessive traversal and synthetic activation. RAG policy checks reject missing pillars, weakened grounding/fallback/review/audit, invented confidence and inconsistent content under one policy ID/version. Optional ICD-11 slots remain structurally extensible.

The same pack/manifest structure is checked with all six domain values; this proves schema reuse, not clinical applicability. Both scenarios reject weakened storage constraints: patient memory, clinical authority, graph writes, model-generated queries, extra graph RAM, blocking recovery and missing exact lookup. Fallback checks reject graph-dependent access, missing/duplicate assets and incomplete flowchart/dosing-table coverage.

## Version 3 reference format

The bundle, packs and manifests use unreleased `schema_version: 3.0.0`. V3 retains explicit `dependencies` and `model_manifest_refs` arrays and requires pack `guideline_index_ref`/`guideline_links` plus manifest `guideline_index` and `rag_policy`. The nested index and policy each have their own format version `1.0.0`. V1/v2 fixtures need deliberate migration, versioning, rehashing and review; earlier draft v3 fixtures without the policy also require explicit update/rehashing. Changing a version label cannot supply missing evidence. Both examples remain self-contained (`dependencies: []`) with AI disabled (`model_manifest_refs: []`). Synthetic source edition `fixture-2.0.0` is versioned independently of artifacts.

The 3 December draft adds mandatory `retrieval.storage_contract` and `fallback_refs.access_path = deterministic_asset_id`; older draft v3 bundles also require explicit update/rehashing/review for these fields. Both synthetic pairs demonstrate the storage boundary without selecting or instantiating an engine. The 1 GiB constant is the existing node-wide shared background limit, never a per-pack allocation. Relate by Neo4j, in-process adjacency and SQLite remain candidates under [D41](../DECISIONS.md#embedded-graph-storage-decision--2026-12-03). Schemas reject unsafe declarations; runtime read-only enforcement, absence of patient data, RAM fit, fallback availability and brownout recovery require separate measured evidence.

Both manifests embed the same synthetic `rag_policy` ID/version and identical content. Its configuration versions are deliberately unprovisioned placeholders, not runtime/model artifacts or evaluation results. A release must resolve immutable reviewed configuration and pass the [three pillar gates](../TESTING.md#rag-fairness-pillar-gates); schema validity cannot prove semantic consistency, clinical grounding or population fairness. Policy changes require versioning and dependent manifest rehash/review, with unchanged clinician and deterministic authority.

The manual fixtures demonstrate the GraphRAG/RAG-Anything pattern: scenario/relationship passages, source-linked table rows/cells, flowchart branches and a captioned diagram. For example, `condition-product` → `product-adjust` → `adjust-table` is a cited three-edge path to the C1 table; it authorizes no clinical action. Graph records inherit their pack's scope/approval/source versions and retain direction, polarity and applicability. The reference index is populated, but no RAG framework/model or compiled lexical/vector search has run. Actual runtime traversal/filtering, semantic entailment and off-node build provenance need separate evidence.

Dependencies use `{id, version, artifact_hash}` and resolve to paired packs/manifests in the same offline bundle, one version per ID. Hash dependencies from leaves upward; reject cycles and missing/version-mismatched artifacts. Clinical applicability, precedence and approvals must also hold throughout that graph before activation. Model references use `{id, version, artifact_hash, ai_modality}` and now resolve to optional bundle `model_manifests` payloads under the standalone `1.0.0` model schema. Every payload must be referenced and match the referencing pack scope/hash; unreferenced, missing, changed or incompatible payloads are rejected. Empty references require no models. Model signatures, evidence authentication, weights/runtime identity, clinical approval and measured memory admission remain separate release checks. Absence of a model never disables deterministic guidance.

## Model payload checks — 4 December draft

The draft v3 bundle adds optional `model_manifests`; bundles with empty model references remain unchanged. Earlier drafts with nonempty references must supply the exact payloads and rehash/review affected artifacts. There is no new table, assistant intent or AI modality. Shared enums now also cover model families, execution tiers, runtimes and input formats; `physician` remains a credential label under `clinical_officer`.

`--self-test` links the disabled E4B fixture to the acute pack, derives workstation/native-audio/MedASR/2D-image/GPU-hub/VPC variants and rejects unsafe placement, excess local limits, missing audio/image bounds, missing transcript/clinician review, worker writes/tools, missing governance and broken payload/scope/hash links. All 35 new negative cases rehash deliberately changed payloads where appropriate so stale hashes cannot mask structural failures. No model is downloaded or executed. The fixture's 6 GiB and timeout values are declared ceilings, not measurements; placeholder evidence cannot pass clinical activation.

One model manifest authorizes at most one reviewed task/scope/placement. The same weights need separately approved manifests for text, 2D-image and native-audio uses. MedASR transcripts and native E4B audio retain editable source review; 26B is GPU hub/server/VPC-only and cannot receive audio. Model/encoder load peaks and preprocessing share the existing 16 GB node allocation, never a per-model allowance. See the [deployment contract](../CONTRACTS.md#model-deployment-contract) and [runtime gates](../TESTING.md#model-tier-and-modality-gates).

## Fixture boundaries

Both scenarios use fictional medicines and invented ingredient/class/cross-reactivity relationships. Calculator strings use dimensionless `{fixture_unit}` values, not clinical doses or fluid volumes. Weight, age, renal, hepatic and pregnancy slots demonstrate validation structure; they do not define a safe treatment. The repeated local test source is explicitly synthetic, including all guideline citations. ICD-10 and LOINC examples demonstrate coding shape only; RxNorm/SNOMED CT targets for fictional concepts are explicitly unmapped, never invented valid codes.

Concepts use `coding: [{system, code, display, version}]`, `primary_system`, mapping status/provenance and optional unmapped targets. The scope key uses the designated primary system/code/version; adding a secondary coding must not change identity. Versioned bindings for `icd-10`, `snomed_ct`, `rxnorm`, `loinc`, `local_formulary` and `ucum` are required in both artifacts. Terminology existence, equivalence, licenses and local coverage need independent review; a URI or a passing schema does not establish them.

`clinical_stage` has the four values in the [clinical-stage contract](../CONTRACTS.md#non-linear-clinical-stage-contract); ordering the JSON steps does not impose stage gates. Only explicit source-cited safety prerequisites constrain actions. The examples leave prerequisites empty to demonstrate parallel evaluation, investigation, stabilization/intervention and referral work; runtime actions still require their normal authorization and deterministic safety checks.

`synthetic: true` requires `deployment_enabled: false`, `approval_status: draft`, empty approvals and no signature. Production activation must reject synthetic content transitively, not merely trust a changed top-level flag. Real clinical releases require new approved sources, mappings, formulas, assets and independent expected cases through the normal approval process.

## Reference format and limits

Expressions are declarative decimal ASTs with whitelisted operators, not executable code. A clinical interpreter still needs dimensional analysis, zero-divisor handling, complexity/resource limits, input freshness, rounding and hard-bound validation before and after rounding. Neither this checker nor its negative cases execute dosing, allergy matching, clinical workflows or outcome benchmarks.

Reference artifact hashes are SHA-256 of UTF-8 JSON with sorted keys, compact separators and unescaped Unicode, excluding only the root `artifact_hash`. The index hashes its content; the pack references manifest/index IDs and versions; the manifest pins the pack hash and includes the hashed index, avoiding circular hashes. This is not a finalized interoperable signing envelope. Signatures, independent reviewer authority, current expiry/revocation, dependency applicability and full runtime payload integrity require a release verifier.

The core schema includes `supplemental_modules` as version/hash/source references for order sets, interaction rules, critical results, cohorts, workflow alerts and documentation. Supplemental module, dataset/monitoring-policy evidence payloads and compiled retrieval-engine formats remain implementation work under the [contracts](../CONTRACTS.md#clinical-artifact-contracts). Empty modules/null lexical/vector indexes in these disabled examples do not satisfy real bundle completeness. These checks neither evaluate clinical graph entailment nor execute AI coordination, monitoring policies, allergy/dose logic, power recovery or outcome benchmarks. Those need separate [testing evidence](../TESTING.md#outcome-driven-decision-and-charting-benchmarks).
