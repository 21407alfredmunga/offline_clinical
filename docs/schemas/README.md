# Clinical artifact reference schemas

Status: runnable structural/reference checks, not an implemented clinical engine, approved guideline bundle or deployment signer. The [clinical-content approval process](../CLINICAL_CONTENT.md) and [release gates](../TESTING.md) remain mandatory.

| File | Purpose |
| --- | --- |
| [rule_pack.schema.json](rule_pack.schema.json) | Six clinical domains; versioned scope, coding arrays, triage graphs, concurrent pathway stages, dose/fluid expressions and bounds, allergy rules, visual sources, stabilization and handoff templates |
| [knowledge_manifest.schema.json](knowledge_manifest.schema.json) | Matching scope, validity, terminology, source citations and indexed assets, with the compatible pack hash |
| [clinical_bundle.schema.json](clinical_bundle.schema.json) | A collection of paired packs/manifests |
| [multi_disease_bundle.json](examples/multi_disease_bundle.json) | One acute maternity/postpartum-haemorrhage scenario and one chronic NCD/hypertension scenario; both synthetic and disabled |
| [synthetic-guideline.md](examples/synthetic-guideline.md), [synthetic-flowchart.svg](examples/synthetic-flowchart.svg) | Local, checksummed test references with exact section, version and effective date; no clinical authority |
| [validate_examples.py](validate_examples.py) | Schema/meta-schema, cross-reference and negative-case validation |

## Validate locally

Python 3.10+ is required. Provision the pinned validator and its dependencies once; validation then uses local schemas/assets without network retrieval. This is separate from the unimplemented application runtime.

```bash
python3 -m pip install --target /tmp/offline-clinical-schema-deps -r docs/schemas/requirements.txt
PYTHONPATH=/tmp/offline-clinical-schema-deps python3 docs/schemas/validate_examples.py --self-test
```

The checker validates three [JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12/json-schema-core) schemas, two packs and two manifests. It checks paired scope/validity/terminology, unique IDs, hashes, local file/section references, asset checksums, primary coding identity, ordered decimal bounds, declared calculator inputs, condition types and acyclic/reachable graphs. Negative cases reject unknown domains/stages, missing bindings/citations/bounds/adjustments, unsafe alternatives, graph/reference errors and synthetic approval/activation. An optional ICD-11 slot is accepted structurally without changing the primary ICD-10 binding.

## Fixture boundaries

Both scenarios use fictional medicines and invented ingredient/class/cross-reactivity relationships. Calculator strings use dimensionless `{fixture_unit}` values, not clinical doses or fluid volumes. Weight, age, renal, hepatic and pregnancy slots demonstrate validation structure; they do not define a safe treatment. The repeated local test source is explicitly synthetic, including all guideline citations. ICD-10 and LOINC examples demonstrate coding shape only; RxNorm/SNOMED CT targets for fictional concepts are explicitly unmapped, never invented valid codes.

Concepts use `coding: [{system, code, display, version}]`, `primary_system`, mapping status/provenance and optional unmapped targets. The scope key uses the designated primary system/code/version; adding a secondary coding must not change identity. Versioned bindings for `icd-10`, `snomed_ct`, `rxnorm`, `loinc`, `local_formulary` and `ucum` are required in both artifacts. Terminology existence, equivalence, licenses and local coverage need independent review; a URI or a passing schema does not establish them.

`clinical_stage` has the four values in the [clinical-stage contract](../CONTRACTS.md#non-linear-clinical-stage-contract); ordering the JSON steps does not impose stage gates. Only explicit source-cited safety prerequisites constrain actions. The examples leave prerequisites empty to demonstrate parallel evaluation, investigation, stabilization/intervention and referral work; runtime actions still require their normal authorization and deterministic safety checks.

`synthetic: true` requires `deployment_enabled: false`, `approval_status: draft`, empty approvals and no signature. Production activation must reject synthetic content transitively, not merely trust a changed top-level flag. Real clinical releases require new approved sources, mappings, formulas, assets and independent expected cases through the normal approval process.

## Reference format and limits

Expressions are declarative decimal ASTs with whitelisted operators, not executable code. A clinical interpreter still needs dimensional analysis, zero-divisor handling, complexity/resource limits, input freshness, rounding and hard-bound validation before and after rounding. Neither this checker nor its negative cases execute dosing, allergy matching, clinical workflows or outcome benchmarks.

Reference artifact hashes are SHA-256 of UTF-8 JSON with sorted keys, compact separators and unescaped Unicode, excluding only the root `artifact_hash`. The pack references manifest ID/version; the manifest pins the pack hash to avoid circular hashes. This fixture convention is not a finalized interoperable signing/canonicalization envelope. Signatures, independent reviewer authority, current expiry/revocation and complete dependencies require a release verifier.

The core schema includes `supplemental_modules` as version/hash/source references for order sets, interaction rules, critical results, cohorts, workflow alerts and documentation. Their payload schemas, model-manifest references and built retrieval-index formats remain implementation work under the [contracts](../CONTRACTS.md#clinical-artifact-contracts). Empty modules/null retrieval indexes in these disabled examples do not satisfy real bundle completeness. No schema result proves clinical safety, all-disease coverage, brownout resilience or faster decisions; those need the separate [testing evidence](../TESTING.md#outcome-driven-decision-and-charting-benchmarks).
