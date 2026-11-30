# Synthetic fixture source — not a clinical guideline

Version: fixture-1.0.0. Effective date for reproducible tests: 2026-11-30.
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
