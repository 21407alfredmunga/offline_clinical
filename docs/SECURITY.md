# Security and data governance

These are implementation requirements, not a certification or completed security assessment. R3 owns authorization policy; R4 owns its runtime and infrastructure enforcement; every owner protects their module.

## Access and trust

- Use the canonical RBAC matrix below with patient/facility/assignment, sensitive-data labels, purpose and credentialed privileges checked server-side on every read/write/export, attachment access and resumed job. Default deny; queue assignment, possession of an ID or a hidden UI control never grants permission.
- Administrator privileges do not imply unrestricted clinical access.
- Use offline-capable local accounts, secure password hashing, idle expiry and audited emergency access with reason.
- Support local account disabling and display last received central revocation state; offline revocation cannot be instantaneous.
- Authenticate nodes with unique credentials and mutual TLS. Check facility/destination authorization, not just possession of a valid certificate.
- Restrict model services to internal interfaces; give them no clinical database credentials.
- External apps/portals use least-privilege SMART on FHIR grants at the [hub boundary](ARCHITECTURE.md#interoperability-and-authorization-at-the-hub), with patient/facility/role checks, token validation, revocation and audit. Hub OAuth availability is not a dependency of offline local accounts.

## RBAC matrix

Canonical clinical/operational role codes are `nurse`, `clinical_officer`, `pharmacist`, `lab_tech`, `clinic_admin`, `county_viewer`. R1–R5 are engineering owners, not application roles. **Scoped** means only the assigned care relationship/facility and necessary fields; **Grant** requires an additional institution-approved, credential-appropriate privilege, never a self-assigned role. All permissions remain subject to sensitivity/purpose restrictions and current account status.

| Capability | `nurse` | `clinical_officer` | `pharmacist` | `lab_tech` | `clinic_admin` | `county_viewer` |
| --- | --- | --- | --- | --- | --- | --- |
| Read PHI | Scoped care record | Scoped care record | Prescription, allergy/medication and required safety facts | Assigned order/specimen, required identity/context and results | None by default | None |
| Enter/sign clinical documentation | Nursing observations/notes and actual eMAR within scope | Assessment, diagnoses, plans, notes, discharge/handoff within credentials | Dispensing/medication-review documentation | Assigned collection/test/results within credentials | No | No |
| Prepare order drafts | Scoped | Scoped | Medication-reconciliation proposals only | No | No | No |
| Record/reconcile allergies | Scoped history/observations; status reconciliation within credentials | Scoped clinical reconciliation | Medication/allergy reconciliation within credentials | No | No | No |
| Override reviewable medication warning | Explicit clinical policy/credential grant | Explicit clinical policy/credential grant | Explicit dispensing-scope grant; no prescription change/signing | No | No | No |
| Sign medication/test/procedure orders | Grant for explicitly approved protocol/credential only | Within credentials and active prescribing privileges | No | No | No | No |
| Dispense medication | Grant | Grant | Scoped dispensing with current credentials | No | No | No |
| Release diagnostic reports | Grant for approved point-of-care tests only | Grant for credentialed diagnostic scope | No | Assigned validated tests within lab credentials | No | No |
| Review/acknowledge results or returned summaries | Scoped nursing review; escalate decisions outside credentials | Scoped clinical review and follow-up | Medication-related review within scope | Technical/result corrections within scope | No | No |
| Review/adopt AI candidates | Scoped nursing facts; risk review only with matching clinical grant | Scoped assessment/risk review within credentials | Medication documentation within scope; no diagnostic/risk adoption by default | Assigned technical-result candidates only; no diagnostic/risk adoption by default | No | No |
| Export/share identifiable care documents | Grant for approved care handoff | Scoped approved care/referral destination | Grant for required prescription/supply exchange | Grant for required diagnostic exchange | No | No |
| Manage local accounts/node | No | No | No | No | Provision/disable within approved policy; no self-escalation | No |
| View/export county reports | Separate aggregate grant | Separate aggregate grant | Separate aggregate grant | Separate aggregate grant | Operational health only; aggregate grant separate | Approved de-identified aggregates only |
| Invoke emergency record access | Eligible care credential + policy grant | Eligible care credential + policy grant | No | No | No | No |

Clinic and hub laboratory staff both use `lab_tech` with different facility scopes, not interchangeable global access. Existing `care_manager` and `coordinator` queue assignments are restricted extensions: assigned follow-up/contact/logistics fields and task events only, no prescribing/dispensing/report-release privilege. A clinical worker doing those tasks retains their independently verified clinical role. Radiology/ultrasound report release requires a matching diagnostic credential; a generic `lab_tech` role cannot authorize it. `county_viewer` is confined to the hub/county aggregate service, never the clinic patient API.

Store role assignments, facility scopes, privilege/credential expiry, account state and signed `policy_version` in `local_user` as defined in [contracts](CONTRACTS.md#authorization-and-audit-contracts). An institutional authority approves privileged grants; `clinic_admin` may apply approved grants but cannot approve their own clinical role or bypass credential restrictions. Named dual-role accounts are permitted only through this process and retain accountable individual identity. Audit review is a separately assigned `audit_review` privilege with minimum necessary metadata; it is not blanket PHI access or a default administrator entitlement.

`physician` is a credential/display label under the canonical `clinical_officer` role; verified privileges remain specific to the individual. Role-adaptive layouts and `workspace_mode = role | solo_shift` cannot add grants. Filter workload counts, priority reasons and data before display; a solo clinician sees only independently authorized functions, with permitted escalation for the rest. Medication hard blocks are never overrideable; reviewable overrides require approved scope, reason and exact allergy/order/dose/input versions in `audit_event`. Emergency access cannot expand those permissions.

## Emergency break-the-glass

1. An authenticated, locally provisioned eligible `nurse` or `clinical_officer` re-authenticates and records the patient/encounter, emergency reason and short justification. The node checks the approved emergency policy locally; no WAN or second clinician's advance approval is required for a solo clinician.
2. Commit an immutable grant/audit event before releasing restricted PHI. Bind `emergency_access_id` to that user/session/`context_epoch`, patient, permitted record categories/actions, purpose, policy version and a short configured `expires_at`. Display an unmistakable emergency-access banner; never issue a reusable global bypass or shared emergency account.
3. Override only the approved record-access restriction. Ordinary signing/dispensing credentials, deterministic hard safety bounds, destination authorization, non-overridable legal restrictions and audit controls still apply. No bulk export, automatic sharing, role editing or model/tool access is gained; individual handoff export requires its separate authorized workflow.
4. Audit each granted/denied access under the grant. End access on expiry, explicit closure, idle lock, patient switch, sign-out or account disable. Re-authentication after lock does not restore a prior grant; clock rollback/uncertainty must not extend it. Node-unreachable clients clear their display immediately; server expiry bounds residual state.
5. Create a durable review `Task` for a designated independent clinical/privacy reviewer; notify through the approved local review queue and sync review evidence when connected. Record reviewer, time, outcome and action; the initiating user cannot close their own review. Delayed connectivity delays review visibility, not logging. Suspected misuse follows the incident procedure.

Grant issuance/closure/review is derived from append-only `audit_event` records, with a bounded session reference; it does not permanently modify `local_user` roles. If authentication or durable audit capture is unavailable, no unaudited digital override is allowed: use the approved emergency downtime process. Exact duration, eligible categories and review deadlines require institutional approval before activation.

## Encryption and session safeguards

- Require trusted HTTPS for every browser-to-node connection and WAN mutual TLS with node identity, certificate/destination checks and no plaintext downgrade. Continue protections through hub/partner interfaces and storage. TLS terminates at authorized clinic/hub services for care processing; this is encryption throughout the PHI lifecycle, not a claim that the authorized hub cannot decrypt data.
- Mandatory encryption at rest covers PostgreSQL data/WAL, replicas/snapshots/dumps, local attachments/media, AI checkpoints/drafts containing PHI, audit storage and any swap/temp/rendering workspace. Provision encrypted volumes before PHI entry; database/file permissions remain required after unlock. Do not rely solely on HTTPS or on a password-protected application.
- Encrypt offline/independent backups and exported backup media before writing them, including attachment manifests/blobs and audit evidence. Keep recovery keys separate from backup media/Git, restrict custodians, log use/rotation and test spare-node restore plus key-loss/revocation procedures. Device theft, unlocked-host compromise and delayed offline revocation are distinct risks.
- Enforce automatic idle screen lock and server-side session expiry with institution-configured limits. Hide PHI immediately on lock, clear transient patient/draft/assistant/viewer state, invalidate `context_epoch` and emergency access, and require local re-authentication. Clinical node timers and committed records continue under their original patient; lock is not a clinical cancellation. Apply the same purge on patient switch/sign-out and reject late cross-context responses.

## Immutable audit and review

`audit_event` is append-only and immutable to application, clinical and `clinic_admin` roles: no UPDATE/DELETE/TRUNCATE privileges or audit-edit API. Corrections, review and retention actions append linked events. Record PHI reads/searches, denied access, edits/corrections, signatures, print/download/export/sharing, failed/successful authentication, lock/unlock, policy/account changes, emergency grants/uses and cross-provider disclosures. Never put passwords/tokens, full record bodies or unnecessary clinical text into audit payloads.

For every AI modality, audit authorized input access, model/output/abstention hashes, source versions, clinician acceptance/amendment/rejection/override with reason and resulting resource versions, plus model activation/suspension/revocation. Keep output bodies/feature vectors/images in encrypted, access-controlled storage referenced from the audit record, with approved retention and integrity checks; do not copy them into general logs or retain hidden reasoning. Output disclosure and review fail closed if durable audit cannot commit.

Edits commit audit with clinical history/outbox. Authorized reads/exports durably log the access decision before returning PHI; log request/resource/version scope and outcome, not every streamed byte or an unverified claim that a human viewed it. Failed logins capture minimal account-attempt/device/time/outcome information even without an authenticated user. Reserved audit capacity and monitored durable capture prevent silent loss; if capture fails, do not release unaudited PHI or create an emergency grant, and invoke downtime/escalation.

Use per-node monotonic audit sequence/hash chaining and signed checkpoints; copy integrity evidence to independently controlled retention-locked storage when connected and protected encrypted offline backups. Verify chains/checkpoints after restore and flag gaps. Audit readers cannot alter records, and database maintenance/key custody require separately controlled institutional privileges. These controls provide append-only enforcement and tamper evidence; a local hash chain alone does not guarantee protection against a fully compromised privileged host. Retention/authorized disposal is governed separately, never a way for operators to remove inconvenient events. See [FHIR R4 AuditEvent](https://hl7.org/fhir/R4/auditevent.html).

## Data handling

- Encrypt disks and independent backups; document key custody and recovery.
- Use HTTPS over the clinic LAN and institution-controlled authenticated hub hosting.
- Keep patient data out of Git, test fixtures, service-worker caches, telemetry and routine logs.
- Treat prompts, checkpoints and AI drafts as sensitive; minimize retention and patient facts.
- Optional offline dictation requires explicit start/stop and approved notice/consent, visible microphone state and patient-bound capture. Stop and clear capture on switch/lock/sign-out; no always-on recording, cloud transcription or implicit training reuse. Raw audio is transient by default with bounded encrypted temporary storage when needed; transcript/candidate bodies remain protected drafts until clinician review. Retained text spans/output hashes follow approved provenance/retention, not browser caching. Benchmark exports contain pseudonymous participant/synthetic case IDs and timings, never raw PHI/audio.
- Invalidate `context_epoch` on patient switch/sign-out/expiry; clear transient drafts/assistant state and reject late or cross-patient results as specified in [UI](UI.md#context-isolation).
- Protect particularly sensitive fields with explicit role checks.
- Restrict coverage/member identifiers, recall contact details, unit/bed boards and eMAR by role/patient/facility. Preserve administering-clinician versus recorder attribution; on-behalf entry requires authorization and a reason. Apply contact preferences/consent to staff recall; no automatic external messages are included.
- Decode optional label barcodes locally; keep camera frames transient and out of caches/logs/cloud uploads. A label match is not identity, dose or administration authorization.
- Restrict prescription signing, dispensing, report release/critical acknowledgement and document/plan attestation to explicit roles; derive actors from authenticated sessions. Retain signed payload/source versions, destination authorization, actual-supply provenance and attributable addenda. AI services cannot invoke these mutations.
- Report attachments are patient data: authorize every metadata/byte read, encrypt local storage/backups, verify hashes/formats and bound decompression/rendering. Quarantine unsafe/mismatched content; disable active embedded content. Do not expose raw storage URLs, cache patient files in browsers, or submit attachments to MedGemma/text-assistant context or unapproved services/storage. Only explicitly approved image/OCR task workers may receive minimum necessary verified representations under a signed model/task policy and audited node/hub authorization. Authorized hub/partner exchange remains subject to institutional sharing policy. Keep report-critical metadata available independently of attachment checks.
- Treat feature snapshots, OCR text, image overlays, risk scores and candidate outputs as PHI under the source patient's restrictions. Scheduled cohort jobs require scoped service identities, purpose/destination approval and per-patient checks; neither emergency grants nor county credentials authorize them. Inference permission never grants training/fine-tuning rights. Dataset reuse, local validation and subgroup bias audits need separate approved purpose/access/retention; minimize sensitive attributes and never infer them to fill gaps. No automatic external model upload or online learning is allowed.
- Protect audit metadata as sensitive; county services receive no identifiable audit records. Keep routine operational logs separate from immutable `audit_event` evidence.
- Isolate the staff LAN and protect node/router access physically.

## Before real patient data

Use HIPAA-aligned administrative, physical and technical safeguards as an engineering baseline: named access/credential policy, workforce training, risk assessment, incident response, protected premises/devices, access/audit controls and tested encrypted recovery. HIPAA applicability depends on the participating entities/activities; this repository neither certifies compliance nor assumes HIPAA governs every Kenyan clinic. The institution must verify applicable requirements rather than treating a proposal or a checklist as law. [HHS Security Rule overview](https://www.hhs.gov/hipaa/for-professionals/security/laws-regulations/index.html).

The Kenya Data Protection Act, 2019 is the local data-protection baseline: the responsible institution must document controller/processor roles, lawful processing basis, purpose limitation/minimization, retention/deletion policy, sharing/cross-border safeguards, access review, incident response, hosting arrangements and applicable impact assessment. Confirm applicability and current digital-health/medical-device obligations with the institution; these reference controls do not establish legal compliance. See the [Kenya Data Protection Act](https://kenyalaw.org/akn/ke/act/2019/24/) and [Kenya ODPC health-data guidance](https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-on-Processing-of-Health-Data.pdf).

The institution must approve purpose/legal basis, minimum-necessary sharing, consent/restriction handling where applicable, data-subject request procedures, retention, incident/breach processes and any cross-border hosting/exchange before PHI use. Encryption and an emergency-access reason do not themselves authorize disclosure; emergency policies must specify restrictions that remain non-overridable.

## Surveillance and county privacy boundary

The hub's restricted care-processing service may compute approved notifiable-condition, maternal/neonatal/child, outbreak-trend and quality measures from authorized clinical data. Only disclosure-reviewed, de-identified aggregate outputs reach the separate county service/store and `county_viewer`. No patient IDs/aliases, linkable hashes, subject lists, raw dates/locations, notes, attachments or identifiable audit data cross that boundary; there is no patient drilldown or arbitrary query path back to the care store.

Apply approved age/time/geography coarsening, small-cell and complementary suppression, rare-event controls and restrictions on intersecting filters/repeated releases that could reveal individuals by differencing. Validate numerator/denominator and geographic/temporal combinations together; removing names or using pseudonyms is insufficient. Record disclosure-policy version and review evidence for every released report. HHS describes Safe Harbor and Expert Determination for HIPAA de-identification where applicable; aggregate counts alone do not establish either method. [HHS de-identification guidance](https://www.hhs.gov/hipaa/for-professionals/special-topics/de-identification/index.html).

Jurisdiction-specific identifiable statutory notifications, if required, need a separately authorized restricted workflow/interface; the de-identified county dashboard is not a substitute and must not expose case records. Applicable conditions, measures, thresholds and release policies remain institutional/public-health decisions in [the register](DECISIONS.md).

## Incident preparation

Before pilot deployment, name an institutional incident contact and an engineering response contact, define escalation times, and approve evidence-preservation and recovery procedures. These contacts are currently unassigned. Do not post vulnerabilities containing secrets or patient data in public issues; use the institution-approved private channel once established.
