# Synthetic fixture source — not a clinical guideline

Version: fixture-2.0.0. Effective date for reproducible tests: 2026-12-01.
Authority: repository fixture authors; no clinical approval or deployment permission.

All medication names, allergy relationships, multipliers, ranges, freshness limits and
thresholds below are invented software-test data. They are not treatment instructions.
`{fixture_unit}` is a dimensionless UCUM annotation, never a therapeutic dose or volume.
The two scenarios exercise the same schema, not the clinical validity of any protocol.

## M1

Acute maternity/emergency scenario: suspected postpartum haemorrhage.
Clinical evaluation, investigation, stabilization and referral preparation can be
represented concurrently. The synthetic instability flag selects an urgent test card;
unknown input selects review, not reassurance. No actual stabilization instructions,
test selection or therapeutic regimen is supplied here.

## N1

Chronic NCD scenario: hypertension follow-up.
Assessment, investigation, medication review and follow-up documentation are revisitable.
A synthetic instability flag still selects urgent review; a chronic cohort label never
downgrades acute danger. ICD-10 I10 is a classification example, not a patient diagnosis.

## C1

Synthetic dose expression: weight_kg × 0.1 × renal_factor × hepatic_factor.
Synthetic fluid expression: weight_kg × 0.2 × renal_factor × hepatic_factor.
Both require age_eligible and pregnancy_eligible to be true, fresh inputs and a
supported synthetic population. Round to two decimal places using ROUND_HALF_UP;
check unrounded and rounded values against hard bounds. Withhold outside bounds;
never clamp a result silently. Missing/invalid inputs select the fallback card.

| Calculator | Minimum | Maximum | Unit |
| --- | --- | --- | --- |
| Synthetic dose | 1 | 10 | `{fixture_unit}` |
| Synthetic fluid | 1 | 20 | `{fixture_unit}` |

## A1

Synthetic ingredient A matches synthetic product A. Synthetic class A is declared
cross-reactive toward synthetic class B only for this fixture, in that direction.
Both yield a hard block; an unmapped ingredient cannot hide that block. Synthetic
product C is only a candidate alternative: all normal checks and clinician selection
would still be required. No real-drug cross-reactivity assertion is made.

## R1

| Required field | Missing/uncertain behavior |
| --- | --- |
| Patient identity and current encounter | Stop patient-specific use and reconcile |
| Safety inputs and allergy history | Withhold calculation; show uncertainty and source |
| Actual care, pending work and destination | Retain unknowns in reviewed handoff |

## F1

The local card, red-flag checklist and flowchart are synthetic read-only fixtures.
They prove reference resolution only and cannot serve as deployment fallback content.
Clinical deployments require separately approved emergency/undifferentiated cards.

## G1

Synthetic retrieval relationships, for both scenario fixtures only:

- Fixture finding raises fixture red flag; that flag meets the fixture referral criterion.
- Fixture condition is associated with fixture product A; product A belongs to fixture class A.
- Fixture product A requires fixture adjustment review and has fixture contraindication review.
- Fixture condition is investigated by a fixture lab concept. No actual test is recommended.
- Fixture adjustment review is supported by the C1 table; fixture referral review is supported by the F1 flowchart.

Each relationship is directed and limited to invented test entities. The graph conveys no
clinical causality, dose, actual referral threshold or authority to act. The relationship
diagram depicts product A → adjustment review → C1 source table. Its caption is
“Synthetic product → adjustment → table; retrieval only.” Captions, parent sections,
table cells and flowchart branches must stay linked to the original assets. Manual
fixture transcription supplies extraction-review evidence for software checks only;
no RAG framework, clinical reviewer or model validation is claimed to have run.
