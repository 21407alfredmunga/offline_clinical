# Contributing

This repository contains planning/reference documents, synthetic schema fixtures and a local validator. These conventions guide implementation; The [reference CI workflow](.github/workflows/reference-checks.yml) is configured in the repository and will run after push; remote branch protection has not been changed.

## Before starting

- Agree the issue's scope, owner, dependencies and observable acceptance criteria.
- Read the relevant [module ownership](docs/TEAM.md) and [contracts](docs/CONTRACTS.md).
- Use synthetic records only. Do not commit patient data, secrets, model weights, prompt logs containing patient information or unlicensed source material.
- Clinical behavior changes require the [clinical-content review process](docs/CLINICAL_CONTENT.md).

## Change workflow

1. Work on a focused branch, for example `feat/tb-specimen-quality` or `docs/sync-contract`.
2. Agree API/event changes with the producer and consuming owner before implementation.
3. Add tests appropriate to the behavior and update affected documentation.
4. Open a pull request describing the problem, resulting behavior, verification and limitations.
5. Obtain review from another engineer; use a consuming module's owner for cross-module changes. R3 and R4 jointly review persistence, sync and FHIR contract changes.
6. Record breaking changes, compatibility strategy and migration/rollback implications before merge.

Run `python scripts/check.py` in the [locked validation environment](docs/VERIFICATION.md). Do not claim a check passed unless it ran. Documentation changes need link and consistency checks. Changes to clinical artifact schemas/fixtures also run the [reference validator and negative cases](docs/schemas/README.md#validate-locally); these do not replace independent clinical or application tests.

## Definition of done

- Acceptance criteria met and evidence attached.
- Authorization, validation, errors and offline behavior covered where applicable.
- No false saved/synchronized indicators; no implicit clinical actions from AI.
- Relevant tests pass; known limitations and pending external approvals are explicit.
- Documentation and contracts match the resulting behavior.
- Migration, restore and compatibility effects considered for persistent changes.

## Pull request checklist

- [ ] Scope and owner are clear.
- [ ] Consumer reviewed contract changes, if any.
- [ ] Verification evidence and unrun checks are stated.
- [ ] Clinical/security reviewer requirements are identified.
- [ ] No sensitive data or restricted artifacts are included.
- [ ] Documentation, decision record and rollout implications are updated as needed.
