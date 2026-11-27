# Clinical content and deterministic rules

R3 owns rule implementation; R5 owns retrieval ingestion. Authorized clinical and laboratory reviewers approve content. Engineers cannot provide that approval on reviewers' behalf.

## Approval process

1. Select the three pathways, TB network, patient groups and applicable Kenya guideline editions with partner reviewers.
2. Record source authority, title, edition, effective date, section/page, checksum and redistribution permission.
3. Manually verify extracted tables, units, warnings and flowcharts; OCR output is not authoritative.
4. Translate approved guidance into explicit decision tables and formulas with prerequisites and exclusions.
5. Review every branch against independently prepared expected cases, including boundaries and unsupported populations.
6. Record reviewer identity, date, decision, open limitations and approved artifact hash.
7. Sign/version the rule pack and activate it atomically. Preserve older versions for audit.

## Required rule metadata

Rule ID/version, source references, population, indication, input names and units, valid ranges, missing-input behavior, formula/decision trace, rounding rules, exclusions, approval status, effective date and reviewer record.

Do not include actual dosing values until approved source content and review are available. Reject missing weights, incompatible units, invalid concentrations and unsupported populations rather than guessing. Overrides require authorized staff action and a reason; they do not alter the approved rule definition.

## Runtime behavior

- Pin the rule version for an evaluation and show it with the formula trace and source.
- A model cannot change a rule, triage category, test choice or dose.
- Missing, revoked or inapplicable packs withhold patient-specific calculations and expose approved downtime guidance.
- Updates visibly identify a version change; do not silently reinterpret prior evaluations.
- Offline revocation is delayed by connectivity. Display pack/update age and document the residual risk.

## Retrieval pack requirements

Each passage retains source page/heading, edition, jurisdiction, population, approval status and checksum. Keep warnings, table labels and units together. Activate the corpus, embeddings and manifest as one compatible version. Exclude revoked packs from new retrieval. Keep patient charts outside the protocol index.

Applicable guidance and clinical approval must be confirmed with the partner institution. Existing source listings are discovery references, not authority to deploy a rule.
