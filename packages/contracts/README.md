# API and event contracts

**Status: week-one contract freeze, hand-authored. No endpoint, sync worker or migration is implemented.** The one runnable check here validates the event fixtures against their schema; it does not exercise any clinical behavior. Authoritative prose stays in [docs/CONTRACTS.md](../../docs/CONTRACTS.md) — where this directory disagrees with that document, the document wins and this directory is the defect.

Purpose: satisfy the week-one working agreement ("Freeze initial OpenAPI/event fixtures in week one; frontend teams can use fixtures while services mature") so R1/R2 can build against a stable shape before services exist.

| File | Contents |
| --- | --- |
| [openapi/clinic-api.v1.yaml](openapi/clinic-api.v1.yaml) | OpenAPI 3.1 for the week-one surface: session lock, Patient Profile, protocols, rule evaluation, tasks, workload. Response examples are inline and synthetic. |
| [events/sync-envelope.schema.json](events/sync-envelope.schema.json) | Draft 2020-12 schema for the sync envelope plus the push/pull/receipt/conflict message shapes. |
| [events/fixtures/](events/fixtures/) | Four synthetic exchange fixtures: a dependency-ordered push batch, its mixed receipt set, a pull page, and a duplicate-`event_id` payload conflict. |
| [events/check_fixtures.py](events/check_fixtures.py) | Schema conformance, payload-hash verification, dependency ordering and negative cases. |

## Scope of this freeze

Frozen: the seven routes matching the [roadmap](../../docs/ROADMAP.md) week-1 acceptance item "pack/profile/task contracts… API/event fixtures agreed", the request/response conventions (`Idempotency-Key`, `expected_version`, `403`/`409`/`422`/`503`, save receipts), and the event envelope.

Deliberately absent rather than sketched: encounters and documentation, CPOE and order sets, e-prescribing and dispensing, eMAR and dose timers, diagnostic reports and attachments, scheduling beyond the recall fixture, ADT, referrals and return summaries, emergency access, AI jobs, and county reporting. Those are weeks 2–7 and get their own freezes. A guessed contract is worse than an absent one.

## Verify locally

Python 3.10+ and the same pinned dependency as the [reference schemas](../../docs/schemas/README.md#validate-locally):

```bash
python3 -m pip install --target /tmp/offline-clinical-schema-deps -r docs/schemas/requirements.txt
PYTHONPATH=/tmp/offline-clinical-schema-deps python3 packages/contracts/events/check_fixtures.py --self-test
```

The OpenAPI document has **not** been run through an OpenAPI 3.1 validator — no such validator is pinned in this repository yet. It has been parsed as YAML and checked structurally (every `$ref` resolves, operation IDs are unique, no schema is orphaned, every mutation requires an `Idempotency-Key`). Adding a pinned spec validator is open work.

## Proposed, not yet agreed

Each of these is a design choice made to produce a usable fixture, and each needs its named owners' sign-off before it counts as frozen:

- **`payload_hash_algorithm`** — an added discriminator carrying the value `PROVISIONAL-sha256-sorted-keys-compact`. Event hash canonicalization is an open R3/R4 decision for weeks 1–2 ([decision register](../../docs/DECISIONS.md#unresolved-decisions)); the field exists so the gap is visible on the wire instead of assumed. The production canonicalization and signature envelope remains separate.
- **`FactState`** (`known` / `unknown` / `not_assessed` / `confirmed_absent`) — one enum enforcing the contract requirement that these four meanings stay distinct. Staleness is deliberately *not* a fifth state; it is derived from each fact's own as-of time against the approved freshness window, which is itself unresolved.
- **`aggregate_type` and `event_type` enums** — the week-one subset only. Later weeks extend these enums; renaming a member is a breaking change requiring joint R3/R4 review.
- **Decimals as strings** throughout, to avoid float drift in doses, weights and bounds.

## Review rule

Per [CONTRIBUTING.md](../../CONTRIBUTING.md), R3 and R4 jointly review every change to event identity, transaction boundaries and FHIR profiles, and a consuming module's owner reviews cross-module contract changes. Record breaking changes, compatibility strategy and migration implications before merge.

All fixture data is synthetic. The identifiers, the facility names and the clinical values are invented and carry no clinical meaning; they are not approved content and cannot be activated.
