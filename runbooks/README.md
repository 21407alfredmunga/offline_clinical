# Operations readiness and runbook plan

**Status: planning checklist, not an executable deployment procedure.** No installer, Compose file or backup tooling exists yet. R4 must replace placeholders with tested commands and recovery evidence before deployment.

## Required runbooks

| Runbook | Must document |
| --- | --- |
| Provision/install | Supported device/OS, pinned artifacts, model permissions, local DNS/HTTPS, trust certificates, accounts and health checks |
| Daily operation | Data/WAL disk bytes/inodes and reserve, memory/headroom, sync/recall/recomputation backlog/conflicts, timer evaluator heartbeat/clock uncertainty, pack/fallback age, backups and node/router/UPS health |
| UPS/brownout and low disk | Tested battery reserve, stop optional workers, close write admission, drain/rollback transactions, clean PostgreSQL/OS shutdown; warning/critical disk thresholds before exhaustion, WAL replay and guarded resumption |
| Connectivity diagnosis | Browser-to-node versus node-to-hub checks, DNS/TLS failures, last success and escalation |
| Downtime | Approved paper appointment/attendance, movement/bed and eMAR records; actual versus entry time/performer, cached-protocol limits, unsaved warnings, unavailable timers and attributable duplicate-safe reconciliation after recovery |
| Shift/discharge/transfer handover | Current census/location, actual last doses/ongoing infusions, held/uncertain timers, pending tests/recall and staff responsibility; departure versus receipt, summary exceptions and review of recovered/late records |
| Order/pharmacy delivery | Signed order versions, offline queue age, hub versus destination receipts, lost-receipt retries, cancellation/rerouting races, partial fills and manual reconciliation; no inferred dispensing from transmission |
| Allergy safety/reconciliation | Local ingredient/class/cross-reactivity pack versions, `allergy_revision` freshness, hard blocks and scoped audited exceptions; late hub updates, affected prior offline orders/actual doses, bounded scan backlog and urgent review; no automatic substitution or silent history changes |
| Workload/solo-shift | Acuity-first role-authorized queues, lab/referral delay anchors and discharge-readiness evidence, operational snooze/deduplication, clock/sync uncertainty and restart recovery; readiness is not discharge authorization and a unified workspace grants no new privileges |
| Critical results/attachments | Local/`inbox` critical-review queue, accountable clinician/escalation, source/sync times and corrected reports; resumable compressed files, hash/MIME quarantine, disk limits and manifest/blob backup/restore |
| Documentation recovery | Atomic SOAP/progress/plan saves, unsigned versus signed versions, addenda and handoff/discharge source lineage; render/print/send failures remain separate from durable clinical save |
| Backup/restore | Encryption and key custody, independent destination, retention, spare-node restore, counts and pending-sync reconciliation |
| Update/rollback | Schema and complete semantic/signature verification of compatible `rule_pack`/`knowledge_manifest` pairs; ICD-10/SNOMED CT/RxNorm/local-formulary/LOINC/UCUM editions and reviewed mappings, dependency/source hashes, fallback coverage, migrations, atomic activation, rollback limits and rehearsal; reject synthetic content transitively, and do not treat reference fixture checks as clinical approval |
| AI governance and suspension | Per-task signed `model_manifest` approval/expiry, local/subgroup validation and bias/calibration evidence; input quality/missingness and drift/override monitoring; stop/revoke invalid artifacts, invalidate candidates/current tiers, retain evidence and raised priorities pending review, and require revalidation before reactivation |
| AI execution/review | One resident model and one active job across text/OCR/image/predictive workers, bounded preprocessing/batches and verified unload; separate hub caps, stale/unavailable forecasts and deterministic fallback; protected output/review audit, reasoned clinician overrides, context purge and no silent training or cloud fallback |
| Offline dictation | Explicit capture/notice/consent, supported languages/devices, bounded audio/ASR → unload → NLP, source/transcript review and clinical commit; audio/draft encryption/expiry, stop/purge on switch/lock, no cloud fallback and typed charting during failure |
| Access/incident | Six-role provisioning/credential checks, no admin self-escalation, local disabling, idle-lock/context purge, delayed central revocation and institutional contacts |
| Emergency access/audit | Local re-authentication/reason and patient-scoped expiry, no prior co-sign requirement, independent grant review, audit-capacity failure/downtime, append-only/hash/checkpoint verification and incident escalation |
| Encryption/keys | Database/WAL/media/temp/audit encryption, offline-backup verification, separate key custody/rotation/recovery, protected unlock and lost/stolen media response |
| Returned care summaries | Receiving/origin destination and alias validation, version-specific review/acknowledgement, late/corrected summaries, duplicate-safe follow-up and unresolved coordination gaps |
| Surveillance release | Approved measure/disclosure versions, coverage/late corrections, rare/small-cell and complementary suppression, separate aggregate-only county access and export review; no raw case data |

## Deployment acceptance checklist

- [ ] Actual deployment device benchmarked with realistic client load; serialized model loading/unloading and memory reclamation verified against [protected budgets](../docs/ARCHITECTURE.md#resource-assumptions--not-benchmark-results).
- [ ] Clinic LAN HTTPS and enrolled-client trust work without internet.
- [ ] Dependencies and model/content artifacts are pre-provisioned and verified.
- [ ] Patient API responses and credentials are absent from browser caches.
- [ ] Node/router UPS protection, repeated brownouts, shutdown reserve, checkpoint interruption/WAL replay and safe restart tested with durable clinical commit settings.
- [ ] Warning/critical disk thresholds suspend optional work, then new mutations, before WAL/shutdown reserve is exhausted; no deletion of unacknowledged events.
- [ ] Models cannot exhaust clinical-service resources or reach clinical storage directly.
- [ ] Every enabled modality has approved task/population/device coverage, quality/missingness gates, local/subgroup bias and calibration evidence where applicable, named reviewers and immutable output/override audit; unapproved models remain disabled. Artifact drift/revocation, stale hub results and clinical review are rehearsed without lowering urgent queue floors or blocking offline care.
- [ ] Independent encrypted backup restored on a spare node.
- [ ] Recovery objectives and residual data-loss window approved.
- [ ] Sync backlog, conflict and downstream FHIR publication status are visible.
- [ ] Update rollback and incompatible-pack rejection rehearsed.
- [ ] Multi-disease WAN-off/airplane-mode drills, immediate deterministic fallback and offline pre-referral handoff exports verified; clinical APIs remain usable with AI disabled.
- [ ] Offline schedule/recall, overnight ADT, eMAR, discharge and timer recovery/clock-change drills passed; no false background-alert guarantee or dose inferred from an order/scan; manual label checks work without cameras/scanners.
- [ ] Offline CPOE/safety/signing and actual dispensing verified; authorized hub/external pharmacy connector, destination receipts, partial fills and cancellation/retry reconciliation tested before remote delivery claims.
- [ ] Synchronous allergy checks and late-update reconciliation pass with AI/WAN off, including concurrent allergy additions, audited reviewable overrides and truthful actual-dose recording. Operational readiness/delay alerts and role/solo-shift queues preserve acuity order, permissions and clinical alert visibility.
- [ ] Optional dictation passes ASR/NLP local language/device/accuracy, context/audio purge, encrypted draft and single-model memory gates. Any speed/charting/navigation claim links approved comparative benchmark evidence including correction/review time, failures and clinical quality; no unmeasured benefit is advertised.
- [ ] Critical rapid/panel/imaging reports create review tasks before attachments finish; compressed bytes survive interrupted transfer/restore with truthful availability and provenance; signed notes/plans recover without partial updates.
- [ ] Core RBAC/credential/facility boundaries, solo-clinician offline emergency grant/expiry and independent review tested; idle lock/patient switch clears PHI and ends emergency access.
- [ ] PHI reads/edits/exports and failed logins have immutable audit evidence; tamper/gap detection, audit failure and independent retained copies verified.
- [ ] Database/WAL, media/attachments, sensitive temp/audit and offline backups are encrypted; separate recovery keys and locked-media spare-node restore verified.
- [ ] Receiving-facility summaries return to the correct origin without duplicate follow-up; county surveillance/quality outputs pass suppression/differencing tests with no patient references or care-store access.
- [ ] Institutional support/incident contacts and trained operators assigned.
- [ ] Required clinical/data-governance approvals recorded before real use.

## Recovery principles

Do not delete an outbox, overwrite conflicting clinical records or reset a sync cursor to hide failures. Preserve events and receipts for diagnosis. A restored node must reconcile with hub receipts before resending pending work; duplicate-safe application must be verified. Restore procedures must address node identity and prevent two active nodes from accidentally sharing a writable origin identity.

Daily independent encrypted backups are the starting proposal. Backup interval, retention and acceptable data-loss/recovery time remain institutional decisions. Local WAL is not an independent backup.
