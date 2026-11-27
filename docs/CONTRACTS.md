# Proposed API, workflow, sync and FHIR contracts

**Status: design contracts, not implemented endpoints.** R3 and R4 must approve concrete schemas and fixtures before consumers depend on them. Generated OpenAPI clients and machine-readable schemas will live in `packages/contracts/`.

## Application API conventions

- Clinical prefix: `/api/v1`; authenticated local sessions with role and resource checks.
- Mutations carry `Idempotency-Key`; edits carry `expected_version`.
- Same idempotency key and payload returns the existing result; changed payload is rejected. Scope keys to the authorized caller/operation and document retention.
- Successful saves return stable ID, version, local commit time and sync state.
- Proposed errors: `403` denied, `409` stale version/conflict, `422` validation, `503` unavailable dependency. Use `OperationOutcome` on FHIR surfaces.
- AI jobs return `202` and a job ID; job acceptance is not a clinical save.
- Trace IDs and generic logs must not contain patient identifiers.

| Route under `/api/v1` | Main inputs | Main result |
| --- | --- | --- |
| `POST /encounters` | Patient, encounter type, observations | Encounter ID/version and local save receipt |
| `POST /rules/evaluate` | Encounter, pack version, inputs with units | Missing inputs or deterministic output, trace and sources |
| `POST /tb/orders` | Encounter, approved test, indication | Signed order identity and rule version |
| `POST /specimens` | Order, specimen type, collection details, quality answers | Specimen ID, label payload, dispatch eligibility |
| `POST /tasks/{id}/events` | Event, expected version, evidence | Task version or conflict |
| `POST /reports` | Order, specimen, observations, report status | Authorized lab report/version |
| `POST /reports/{id}/acknowledgements` | Exact report version | Attributable acknowledgement |
| `POST /assistant/jobs` | Encounter/version, intent/question | Job ID and state |
| `GET /assistant/jobs/{id}` | Authorized job reference | Draft, citations and manifest |
| `POST /assistant/jobs/{id}/accept` | Selected text, expected version | Staff-attributed amendment |

Derive the authenticated actor server-side; never trust a submitted clinician/issuer ID as authorization.

## TB state transitions

Order signed → collected → quality checked → dispatched → received → accepted or rejected → report released → report acknowledged. Track linkage as a separate task after the relevant clinical review. These are related resource/task states, not one overloaded status field.

- Rejection needs actor, coded reason and recollection task. A replacement specimen has a new ID linked to the original order.
- Cancellation, exceptions and corrections require reasons; do not delete the history.
- Corrected results retain older versions, trigger review and require a new version-specific acknowledgement.
- A result after cancellation is retained and flagged for joint review.
- Transport events identify specimen, handoff, actor and event time; arrival order is not clinical chronology.

## Sync envelope and delivery

Required envelope fields: `event_id`, `origin_node_id`, `origin_sequence`, `aggregate_id`, `aggregate_version`, `expected_remote_version`, `dependencies`, `schema_version`, `occurred_at`, `payload_hash`, and payload/FHIR bundle. The hub supplies `received_at` and an opaque monotonic cursor. The canonical payload hashing format remains to be agreed.

1. Read committed outbox entries in dependency order. Start with limits of 100 events or 256 KiB compressed per batch, then benchmark.
2. Send through `/sync/v1/push` using node credentials and mutual TLS; validate destination authorization, schema and content.
3. Enforce unique inbox identity `(origin_node_id, event_id)`. Same hash returns the prior durable receipt; different hash raises a conflict.
4. Apply incoming events and inbox receipt atomically. Mark sender delivery only after receipt.
5. Pull from `/sync/v1/pull` with cursor/limit. Commit downloaded changes and cursor together.
6. Retry transient failures with jittered exponential backoff capped initially at five minutes. Quarantine permanent failures visibly.
7. Track hub acceptance separately from downstream FHIR publication; the adapter needs durable, idempotent publication receipts.

Delivery is at least once with idempotent application, not exactly-once transport. Never prune unacknowledged events to reclaim space. Use sequence/dependencies/version checks instead of timestamp-based last-write-wins. Flag clock uncertainty.

| Conflict | Authority and behavior |
| --- | --- |
| Patient identity | Authorized reconciliation reviewer; preserve both identities |
| Concurrent encounter edits | Origin clinic; reject stale version and review amendment |
| Lab corrections | Issuing lab; preserve report history and renew acknowledgement |
| Reordered transport events | Hold dependencies; reject illegal regressions |
| Conflicting payload under one event ID | Quarantine and investigate; never silently replace |

## FHIR R4 4.0.1 mapping

| Concept | Resources |
| --- | --- |
| Identity/visit | `Patient`, `Encounter` |
| Findings/diagnoses | `Observation`, `Condition` |
| Screening | `Questionnaire`, `QuestionnaireResponse` |
| Test request/sample | `ServiceRequest`, `Specimen` |
| Results | `DiagnosticReport`, `Observation` |
| Transport, recollection, acknowledgement, linkage | Profiled `Task` resources with explicit references |
| People/facilities | `Practitioner`, `PractitionerRole`, `Organization`, `Location` |
| Access/lineage | `AuditEvent`, `Provenance` |
| Aggregates | `Measure`, `MeasureReport` |

Generate stable UUIDs offline. Preserve facility business identifiers and partner ID aliases. Use `urn:uuid` bundle references where appropriate; persist partner mappings. Dependent FHIR writes use transaction bundles; batch is for independent entries. Application deduplication remains necessary.

Define profiles, registered extensions, code systems, UCUM units and licensed terminology bindings. Do not label local codes as standard codes. Screening does not automatically create a confirmed diagnosis.

**Interoperability gate:** structure, invariants, terminology, references, actual CapabilityStatement, error behavior and partner round-trip tests must pass. The edge is R4-mapped, not a general-purpose FHIR server. See [HL7 validation](https://hl7.org/fhir/R4/validation.html) and [transaction semantics](https://hl7.org/fhir/R4/http.html).

## County reporting

Define measures, periods, numerator/denominator, facility coverage and suppression with the data owner. Publish versioned reports keyed by facility, period and measure version; corrections replace prior submissions rather than adding the same totals twice. Unsynced facilities are missing coverage, not zero activity. Keep identifiable care exchange separate from county analyst access.
