# Synthetic multi-disease build card

Status: reference fixture only; no model, retrieval/E2E, device or clinical evaluation has run.
This card covers the acute maternity/emergency and chronic NCD pack/manifest pair.
Source edition: fixture-2.0.0; effective date: 2026-12-01. Sources and clinical content
are invented, internally authored test material, not patient-care guidelines.

## Source inventory (SHA-256)

- `synthetic-guideline.md`: `5376f870abc28b2b5cdc0abdd07a342dba8dac01864765eb3478f8ddda877331`
- `synthetic-flowchart.svg`: `2c735b63c1423d1b17b901b91364f3494211301a0fca83af2a2c7b6c45f62fc0`
- `synthetic-relationships.svg`: `0d249fd2630972129a2d689ef4dd05a85b5edf99749795e4ed21ab5fe2cf0ea2`

## Rebuild and provenance

Pipeline: manual-fixture-1.0.0. Parser: manual-transcription-1.0.0.
Graph builder: manual-fixture-1.0.0; no automated document parser or model executed.
Preserve M1/N1 scenario → C1 calculator → A1 allergy → R1 reference → F1 fallback → G1 graph order.
UTF-8; reject replacement/control glyphs and review every symbol against the source.
Fixture-only tokenizer: fixture-whitespace-v1 (count nonempty whitespace-separated spans
in text, caption, table labels/cells/units/footnotes and flowchart condition/target text).
Maximum chunk: 512 fixture tokens; this counter is not a clinical model tokenizer.
Index and query embedders: null; no vectors produced. Clinical builds must record exact
EmbeddingGemma 2 model/revision/hash/runtime/tokenizer/dimensions/pooling/prefixes/normalization.

To rebuild after an intentional reviewed source change: transcribe/verify source content,
update source and asset SHA-256 values, section ordinals and chunk counts, then this card's
inventory. Rehash this card and copy its reference into both packs and manifests. Hash the
index, each pack, any model payload referring to that pack, then the matching manifest.
Use the canonical JSON hash algorithm in ../README.md; never rehash unreviewed content
merely to make a failing check pass. Run `python3 docs/schemas/validate_examples.py --self-test`
from the repository root in the provisioned validator environment and attach its output.
No rebuild script, signature or external clinical approval is asserted by this card.

## Evaluation and approval

Reference validation: runnable separately; this card does not assert a result.
Retrieval/E2E harness (`eval_guideline_rag.py` pattern), threshold calibration,
source entailment, independent allergy/dose cases, subgroup/fairness, hardware and
faster-decision evaluations: not run. Deployment remains disabled. Real releases
require independently approved sources/formulas and evidence, never a synthetic flag flip.
