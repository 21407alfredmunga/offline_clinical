# Shared frontend and Patient Profile specification

Status: reference specification, not implemented UI. R1 owns the shared shell/profile; R2 integrates it across care coordination, referrals, laboratory and monitoring. Use the [contracts](CONTRACTS.md), [AI boundaries](AI.md) and [testing gates](TESTING.md); no disease-specific patient store or assistant route is permitted.

## Persistent patient context

Every patient-bound R1/R2 view uses one persistent Patient Profile header and context drawer. Keep identity, critical alerts, encounter/version and freshness visible while navigating; the drawer expands provenance/history without switching patients. On small screens use a compact header with accessible text indicators; do not communicate safety or sync only through color. Population/aggregate views have no implied patient selection: opening a patient performs the same context transition as an encounter view.

| Element | Required content and behavior |
| --- | --- |
| Identity & Alias Banner | Full name, age/sex/DOB with unknown/estimated precision, local clinic ID, `identity_alias` links and external referral IDs; active `encounter_id`, version and editability/lock. Alias conflicts remain visible and require authorized reconciliation; links never silently merge identities. |
| Critical Safety Strip | Current recorded weight in `kg` with measurement time; pregnancy/gestational status with as-of time; active allergy flags and alert count; active conditions/comorbidities across specialties; active red flags. Distinguish unknown/not assessed, stale, confirmed absent and active. Keep critical alerts visible rather than hiding them in the drawer. |
| Data Freshness & Sync Pill | `local_committed_at`, `last_hub_sync_at`, `outbox_pending_count`, `sync_conflict_count`; label local save, pending hub receipt, conflict and downstream publication separately. Show never/unknown and clock uncertainty. A recent sync cannot refresh an old observation. |
| Context drawer | Authorized demographics/coverage, longitudinal visits/SOAP/progress notes/treatment plans, observations/conditions, order/dispensing status, eMAR, follow-up/recall, diagnostic reports/attachment availability, tasks, alias/referral history and summaries with per-item status, signature/source/version and time. Show current care state/unit/bed and dose-timer references. Explain each safety alert and link to approved guidance. |

The encounter/version lock is an optimistic concurrency guard. Send `expected_version` and relevant `source_versions`; a stale response or `409` requires reload/reconciliation and explicit review. Do not silently combine two patients' facts, overwrite concurrent changes or reuse a prior calculation after weight, pregnancy, allergy, other required inputs or artifact versions change. Display approved input-freshness requirements and block unsupported calculations. Patient summaries are not diagnoses, and a missing condition record does not mean no comorbidity.

## Context isolation

Patient switch, sign-out, automatic idle lock and session/context expiry must:

1. Invalidate the authenticated session's `context_epoch` and emergency grant; cancel/expire interactive patient-bound AI jobs and checkpoints server-side. Separately authorized background cohort jobs have no UI session and cannot inject results into a new patient context. Idle lock immediately obscures PHI and requires local re-authentication; unlocking never restores an old emergency grant.
2. Hard-reset transient forms, generated drafts, assistant messages, retrieval results, selected evidence, camera frames, patient-specific countdown displays and in-memory patient queries. Warn about unsaved work before a voluntary switch; sign-out/expiry still clears it. Deliberately committed records and node-owned timers remain attributed to their original patient; switching views never resets a clinical timer.
3. Abort outstanding requests and reject late responses whose patient, encounter, epoch or version differs. Reset the view before rendering the next patient's profile; do not show the previous patient's safety strip while loading.
4. Re-authorize and fetch the next profile from the local node. Validate context again when accepting a draft or completing a task. Never reuse AI conversational state across patients.

No patient drafts or responses belong in service-worker caches, browser persistent storage or protocol indexes. Transient context TTL/idle expiry is a configurable release decision; mandatory switch/sign-out reset does not depend on that choice.

When signing out with the node unreachable, clear the client immediately; server expiry bounds residual jobs/context. Before rendering another patient's profile after reconnection, invalidate the prior session/epoch. The UI must not claim that a disconnected cancellation reached the server.

## Role access and emergency record access

Render actions from the [RBAC matrix](SECURITY.md#rbac-matrix) and effective patient/facility/credential policy; server checks remain authoritative. Use role codes `nurse`, `clinical_officer`, `pharmacist`, `lab_tech`, `clinic_admin`, `county_viewer`. Administrative screens expose account/node health without patient charts; county views have no patient links. Restricted care-manager/coordinator tasks cannot grant signing or dispensing privileges. Unauthorized requests must not leak patient existence or sensitive record titles through error messages.

For an eligible solo clinician, an explicit **Emergency record access** action offers local re-authentication, patient-specific reason/justification and the scope/expiry. Do not require another clinician's prior approval or WAN. Only show restricted PHI after the durable grant succeeds; retain a visible emergency-access banner and close control. Signing, dispensing and individual handoff exports still require their separate permissions. There is no bulk-export or model-access shortcut. Show audit/service failures truthfully and provide the approved downtime route.

On patient switch/idle lock/sign-out/expiry, remove restricted content, invalidate the grant and reject delayed responses. A designated independent reviewer has an audited queue of grant scope/reason/use and review outcomes, not unrestricted chart access; the initiator cannot approve their own review. See [authorization contract](CONTRACTS.md#authorization-and-audit-contracts).

## Adaptive role workspaces and solo-shift

Default layouts and shortcuts depend on verified role/capability, while the shared Patient Profile, safety strip and context lifecycle remain identical. `physician` is a credential/display label within `clinical_officer`, not an additional RBAC role. Users may personalize permitted shortcuts without hiding mandatory safety context.

| Role workspace | Default landing content and shortcuts |
| --- | --- |
| `nurse` | Acuity queue, triage/vitals and observation tracking, emergency/maternity checklists, allergies, eMAR/dose timers, ward movement and assigned follow-up/discharge tasks |
| `clinical_officer` / physician label | Acuity queue, assessment/SOAP and problem list, allergy/dose checks, CPOE review/sign, diagnostic reports, treatment plan, discharge/pre-referral handoff review |
| `pharmacist` | Signed-prescription queue, allergen/interaction/dose verification, actual dispensing/partial fills, medication reconciliation and adherence/counseling tasks |
| `lab_tech` | Assigned orders/specimens, pending/overdue results, authorized report release/corrections and critical-result coordination |

Provide one-click **Solo shift** (`workspace_mode = solo_shift`) and return to **My role** (`role`). The unified view combines only independently granted capabilities/queues and retains actionable acuity order across functions. Switching layouts does not change roles, patient context, signatures or data access. Show unavailable required services as permitted escalation/handoff options without exposing restricted details; never grant dispensing, laboratory release or prescribing merely because one clinician is alone. Server-side checks apply to every shortcut/action and filter counts/reasons before display.

Clinical Evaluation, Investigation, Intervention and Resolution / Referral / Reporting are connected workspaces using the [four `clinical_stage` values](CONTRACTS.md#non-linear-clinical-stage-contract), not a mandatory wizard. Permit direct navigation and concurrent stabilization/referral while investigations are pending; preserve individual allergy/dose/signature checks. Coverage/billing fields never gate acute care. Shared facts and the same Patient Profile persist across every stage.

## Returned referral summaries and county views

At the receiving facility, review/sign the consultation/discharge summary and its origin referral/destination before queueing return. At the originating clinic, show returned documents with receiving provider, source version, clinical/effective and hub/node/commit timestamps, attachment availability and unmatched/corrected flags. Provide separate delivery, clinical-review and follow-up states. A clinician explicitly reconciles recommendations into the longitudinal plan and signs any new orders; imported documents never silently replace local plans or complete care gaps. Ambiguous identities enter reconciliation, not a guessed patient profile.

The `county_viewer` interface shows only approved de-identified surveillance/quality reports: notifiable-condition counts, maternal/neonatal/child indicators and outbreak trends, with measure/disclosure-policy version, coarse period/geography, coverage/freshness and correction history. Label suppressed cells as suppressed, missing facilities as unknown coverage, and never use zero for either. Fixed views/exports have no patient drilldown, subject IDs, raw notes/attachments or arbitrary intersecting filters. The same disclosure checks apply to downloads, charts and tables; a graph must not reveal a suppressed cell through a tooltip or total.

## Protocols, calculations and acute fallback

Offer emergency protocol access without patient registration. Browse by domain, syndrome/condition and facility tier; show supported populations, approved artifact versions, exact guideline version/page/section/effective date and limitations. A patient-bound calculation requires a reachable node and validated inputs. Read-only browsing cannot imply a completed assessment or signed clinical action.

Display deterministic protocol cards, red-flag checklists and indexed source flowcharts/dosing tables before starting optional AI. Missing/conflicting/out-of-pack evidence, timeout or abstention leaves these controls immediately usable through `fallback_refs`. Where no specific approved match exists, label the general emergency/undifferentiated fallback and coverage gap; withhold unsupported calculations. If the node is unreachable, show only provisioned cached approved read-only references, with version/age and an unsaved/downtime warning.

`dosing_lookup_redirect` opens the authoritative calculator/source table. Render doses, fluids, triage and test selections from typed deterministic outputs with trace and sources, separately from generated prose. AI text stays labeled draft until staff accept it as an attributed amendment; it cannot complete a task, sign an order or change a decision field. Invalid output must not displace the protocol card.

## Advisory AI review

Use explicit task controls for `nlp_structuring`, `image_recognition`, `predictive_analytics` and `risk_stratification`; `assisted_cdss` retains the seven text intents. Show candidate/advisory status, task/model/pack version, source timestamp/version, quality/missingness, limitations, expiry and evidence or feature-level explanation. Keep the Patient Profile and deterministic safety strip visible. Unavailable, abstained, unsupported and `unscored` are distinct from negative/normal findings; show fallback references without waiting for a model.

- NLP/OCR presents candidate fields beside original spans/pages, including units, negation, temporality and uncertainty. Staff select and confirm/correct fields; accepting a summary alone cannot populate structured findings.
- Image aids display approved flagged regions/scores beside the exact verified report asset, with acquisition/quality/compression limitations. Label **Advisory — clinician review required**; no flag or negative score becomes a final report, triage decision or diagnostic exclusion. Unsupported or pending images keep the original report and manual review available.
- Forecasts show outcome, time horizon, feature cutoff, calibrated estimate/uncertainty, missing data and contributing feature values/times. Risk tiers `low`, `moderate`, `high`, `unscored` have separate labels from acute triage, with proposed versus clinician-reviewed state and reason for queue priority. Model explanations are associations, not proof of cause.

Provide explicit accept/amend/reject/override with current source/version checks and reason for changes/rejection/override. Show the resulting attributable record only after the normal atomic clinical save; order/report/administration authorization stays in its dedicated workflow. Audit output and review even if rejected; restrict historical output access rather than retaining it in browser storage. Patient switching clears candidate fields, image overlays, feature panels and transient review forms, and rejects late responses. See [AI job/review contract](CONTRACTS.md#multi-modal-ai-jobs-and-review).

## Typed and dictated charting

Offer **Type note** and optional **Dictate locally** in the same patient-bound composer for SOAP, observations/vitals, candidate problem/diagnosis codes, treatment-plan proposals and pre-referral handoff text. Recording has explicit start/pause/stop/discard, notice/consent confirmation under approved policy, a visible microphone/timer and bounded duration; no always-on capture. If local ASR is unavailable or unsupported, explain why and keep typed entry available on the reachable node without a cloud fallback.

Show editable source text/transcript next to proposed structured fields, with exact highlighted spans, transcript version and uncertain/unintelligible segments. Numeric/unit/medication/allergy and negation uncertainty needs explicit review; never silently fill blanks or promote a suspected diagnosis. Transcript edits invalidate affected proposals. Distinguish unreviewed draft, clinician-selected fields, saved unsigned note and signed documentation. **Review and save** displays success only after validated atomic clinical commit; no spoken command or NLP acceptance signs an order, attests a dose, activates a plan or sends a handoff. Preserve source/reviewer lineage.

Switch/idle lock/sign-out stops the microphone, clears transcript/candidate/audio buffers and rejects late results; recording must not resume automatically. Raw audio is transient by default, and no note/audio belongs in persistent browser storage. The UI shows ASR/NLP queue or timeout status without blocking manual charting. Measure complete charting time including capture, waits, edits, field review and local save, plus extraction accuracy; measure role navigation time/clicks separately. See [draft contract](CONTRACTS.md#typed-and-dictated-note-to-structure-drafts).

## Closed-loop Value-Based Care

Configurable population registries span acute follow-up, maternity, infection, NCD, pediatric and general care cohorts. Show cohort/rule version, membership criteria, care-gap evidence, evaluation time and local/remote coverage. Unknown, not yet evaluated and unsynced data must not appear as a completed gap or a healthy outcome.

1. Committed clinical events and locally scheduled due checks generate care-gap flags and deduplicated action queues, routed to `nurse`, `clinical_officer`, `pharmacist` or `care_manager` under authorization policy.
2. A queue item opens the same Patient Profile and a structured action form populated from committed facts. Staff complete the clinical action once; the transaction updates longitudinal resources, task state, audit and `outbox`. Declined/unavailable actions retain a reason and escalation instead of falsely closing the gap.
3. Exception-first dashboards prioritize red flags, overdue/unacknowledged work, failed referrals, missing measurements, conflicts and sync/recomputation backlog. Include denominators and freshness; separate clinical priority from technical failures. Re-evaluation/corrections can reopen work and must retain its history.
4. Pre-referral stabilization and handoff exports reuse the same observations, actions, medications, pending results and tasks. Staff review unknown/stale facts and sign a versioned snapshot; source changes require regeneration/review. Printable offline exports and structured exchange share that snapshot. Exported, dispatched, received, acknowledged and follow-up completed are distinct statuses.

Approved urgent-referral exceptions may record missing checklist items/data with a reason; the interface must not fabricate completion or impose an unapproved administrative delay. R2 shows receipt/follow-up exceptions locally until confirmed hub events arrive. Care-gap completion and clinical outcomes remain separately defined and measured.

Current clinician-reviewed risk tiers may raise follow-up priority beside deterministic care-gap flags; expose the policy/assessment version and priority reason. They cannot hide overdue work, remove gaps or lower urgent/red-flag priorities. Stale/revoked/unavailable estimates display `unscored`, with prior assessment as history and any already-raised priority awaiting reconciliation. Staff overrides are reasoned/audited and cannot bypass safety floors. Show hub cutoff/receipt age and local pending review; offline queues remain usable with AI disabled.

WAN loss alone does not invalidate a still-current locally stored reviewed assessment. Show its validity/source age; once freshness/expiry checks fail or clock uncertainty prevents them, mark it stale/`unscored` and retain any raised priority pending reconciliation.

## Acuity-first workload and operational alerts

Role and solo-shift dashboards use the same node-ranked `priority_band` order: `clinical_critical`, `clinical_time_sensitive`, `operational`, `routine`. Critical red flags/unstable observations and overdue repeat-dose reassessment appear before operational bottlenecks and routine recall; each item shows an authorized priority reason, due time, responsible role, evaluation/source version, `local_committed_at` and `last_hub_sync_at`. Show stale/unknown assessments and recomputation backlog explicitly. A patient row links all permitted tasks without collapsing distinct actions; filters cannot silently hide a permitted urgent queue without a visible count/return control.

`lab_result_delay`, `discharge_readiness` and `referral_delay` use an operational notification tray/list with distinct labels/icons and no blocking modal/sound by default. Keep clinical red-flag and medication-allergy alerts visually separate, with appropriate interruption for hard safety conflicts; distinguish a non-blocking allergy banner from an actionable conflict. Deduplicate repeated reminders and allow only approved, reasoned operational snooze. Clinical alerts/timers cannot be snoozed by dismissing workflow notifications, and acknowledging any alert does not establish treatment or resolution.

Pending labs show expected window, last stage and unsynced uncertainty; overdue alerts follow approved anchors. Discharge shows `ready_for_review`, `not_ready` or `unknown`, with stabilization, required eMAR actions and follow-up-plan evidence/remaining blockers. It never marks a dose given, authorizes discharge or releases a bed. Referral-delay rows distinguish transfer preparation/dispatch from `referred_out` receiving acknowledgement; receipt is not clinical acceptance. A new unstable observation triggers clinical priority immediately regardless of the operational notification state. [Workload contract](CONTRACTS.md#operational-alerts-and-acuity-first-workload).

## Scheduling, recall and visit history

R2 provides a local follow-up calendar/list and missed-visit recall queue for ANC, TB/HIV/malaria, NCD reviews and post-referral checks, using the [scheduling contract](CONTRACTS.md#ambulatory-scheduling-and-recall). Show requested window versus confirmed booking, local date/time/timezone, responsible role/provider, attendance evidence, recall attempts and sync uncertainty. Rescheduling preserves prior appointments/actions; arrival or rebooking alone cannot mark care complete. Staff can print follow-up instructions offline; no automatic external messaging is implied.

The profile drawer exposes editable authorized demographics/contact preferences, payer/plan/member details with validity and verification time, and longitudinal actual visits linked to appointments, summaries and pending actions. Label reported/unknown coverage and unconfirmed remote availability explicitly. Coverage fields never obstruct acute care; financial claims/payment processing remains outside scope.

## CPOE, prescriptions and dispensing

Use a shared structured order composer for prescriptions, lab tests, imaging and clinical procedures. **Add order set** expands an approved, versioned guideline set into drafts in one click; show item selection, indication, units/dose/timing, prerequisites and exact source citations. Display synchronous allergy/duplicate/interaction and weight/age/renal/hepatic/pregnancy safety findings per item and across the set. Unknown/stale inputs or unavailable interaction coverage show not evaluated, never green/safe. Hard blocks disable signing; approved reviewable warnings require the authorized clinician's reason.

Review/sign is explicit and rechecks current patient, encounter, inputs, order and pack versions. Show `execution_route` (`on_site` or `referral_hub`) and actual destination before signing. Label medication destinations `on_site_dispensary`, `hub_pharmacy` or `external_pharmacy`; remote delivery uses the hub. A changed draft invalidates its prior review. The complete selected set signs atomically or remains unsigned; AI suggestions and note acceptance cannot trigger signing, placement or routing.

Use the same synchronous allergy panel at CPOE/order-set selection, e-prescribing, dispensing and planned eMAR administration. Show allergen, documented reaction/criticality with unknowns, matched ingredient/class/cross-reactivity rule, exact source, current `allergy_revision` and `allergy_check_state` (`conflict`, `no_known_conflict`, `not_evaluated`). Missing/unmapped or unassessed allergies cannot render green/safe. Present approved alternative options only with current contraindication/dose/interaction checks and explicit clinician selection; no automatic substitution. Hard blocks stop authorization; only reviewable warnings offer a credential-checked reasoned override, recorded in immutable audit. A late hub allergy update highlights affected prior offline orders/actual doses for clinical review and preserves what was known at each time. Actual care already given remains recordable with a variance/urgent review, even if planned administration would be blocked. See [allergy contract](CONTRACTS.md#deterministic-allergy-medication-conflict-checking).

The pharmacist/authorized dispenser sees a local queue of signed prescriptions with allergy/safety exceptions and remaining quantities. Display `draft`, `signed`, `queued_offline`, `transmitted`, `dispensed` milestones with separate hub/destination receipts, partial fills, cancellation/hold/rejection and stale-sync flags. Local supply can complete without transmission. Record actual product/quantity/dispenser/handover in `MedicationDispense`; never mark supply from a receipt or generate eMAR from a dispense. See [order/dispensing contracts](CONTRACTS.md#e-prescribing-and-dispensing).

## Diagnostic reports and critical review

One report viewer covers point-of-care rapid tests, hub lab panels, radiology and obstetric ultrasound, including structured values/units/reference ranges and issuer-authored narrative/attachments. Show preliminary/final/corrected state, examination time (`effective_at`), `issued_at`, `hub_received_at`, `node_received_at`, `local_committed_at` and `last_hub_sync_at` separately. Unknown/invalid rapid results and unassessed narratives never appear negative/normal. Preserve previous versions and new-review requirements for corrections.

Critical flags from approved deterministic rules or authenticated issuers appear in the patient safety strip and role worklist immediately after local ingestion, even while images/PDFs download. The clinician acknowledges the exact report version and documents action separately; opening a report does neither. Show responsible staff, escalation deadline, outstanding review and connectivity/clock uncertainty. Closed-browser/background notification delivery is not guaranteed.

Each attachment is clearly pending, available, unavailable or quarantined, with source/version, size, compression/derivation and limits. Render only verified local files through an authorized viewer; show missing images alongside the usable report text, never an empty success state. Compressed previews cannot replace an authoritative diagnostic image without the required approval. Patient switching clears viewer content and transient downloads; patient files never enter persistent browser caches or MedGemma/text-assistant context. Explicit approved image-aid jobs can access only authorized verified representations with separate review; model overlays never overwrite issuer findings. See [diagnostic contract](CONTRACTS.md#diagnostic-reports-critical-results-and-attachments).

## Complete clinical documentation

Provide structured SOAP/progress-note entry, longitudinal treatment-plan editing, pre-referral handoff review and discharge-summary signing across all domains. Reuse committed findings, orders, reports and eMAR references without retyping or silently carrying forward stale/negative findings. Treatment plans show problems/goals, interventions, responsible clinician, review dates, status and linked orders/follow-up tasks across visits. A plan proposal is not an executable prescription or completed action.

Distinguish transient text, deliberately saved unsigned drafts, signed documents and subsequent addenda. Save/sign shows success only after the atomic node transaction for the document/plan and selected typed updates; conflicts require reconciliation and failures leave no partial plan/save indicator. Document signing cannot sign referenced order drafts. Keep author/time/source lineage and original signed versions; exports/printing/transmission have separate states. `summarize_encounter` may supply reviewed narrative only; staff own assessment, treatment-plan changes and signatures. See [documentation contract](CONTRACTS.md#structured-clinical-notes-and-longitudinal-treatment-plans).

## Observation and inpatient movement

R1/R2 share an authorized unit/bed board and patient movement panel using `care_state`: `triage`, `observation/stabilization`, `maternity/ward`, `discharged`, `referred_out`. Keep care state separate from clinical triage severity and bed availability. Show unit/bed or unassigned, responsible team, effective movement time, continuous overnight history and local commit/sync state. Stale occupancy or concurrent assignment returns a visible conflict; never silently move a second patient into an occupied bed.

Movement confirmation records actual location/departure. A prepared referral or discharge summary does not release a bed. Staff review/sign a discharge summary from committed findings, course, eMAR, medication plan, pending tests and follow-up/recall; source corrections mark previous exports stale. Urgent departure exceptions expose the outstanding summary/handoff task without fabricating completion. External referral departure and receiving-site acknowledgement stay separate. See [ADT contract](CONTRACTS.md#encounter-movement-and-observation-adt).

## Point-of-care eMAR and dose timers

R1 provides an eMAR alongside the deterministic calculator and active orders, with exact actual medication/formulation/strength, dose/units, route, timestamp or infusion period, administering clinician and recording attribution. Staff explicitly record given, partial, held/stopped or not-given with reasons; planned values, a scan and an alert acknowledgement never pre-fill a completed dose. Display actual versus prescribed differences without erasing them; truthful late/corrected entries retain history and trigger review/recalculation.

Show the last actual administration, relevant cumulative-dose history, source order/pack versions, repeat-dose countdown and due-for-review/overdue/held/stopped/uncertain state. Countdown expiry requests reassessment; it does not mean a dose is safe or has been given. Display prior-dose/history uncertainty and required current safety inputs before repeating a dose. The [timer contract](CONTRACTS.md#point-of-care-emar-and-dose-timers) governs restart, clock changes, corrections and discharge/transfer reconciliation.

Optional camera/barcode label checks use local decoding and a provisioned product mapping; provide an equally usable approved manual label/identity check for unavailable cameras, unreadable labels or absent barcodes. Show matched/mismatch/unreadable/not-performed explicitly; a mismatch needs resolution and a product match does not verify administration. No dedicated scanner or AI image interpretation is required; camera frames are transient.

On node loss, freeze and mark the countdown stale/unavailable rather than continuing an apparently reliable medication alert. Open local views show alerts while connected; closed/suspended-browser delivery is not guaranteed. Never show an unsaved administration as given. Provide the approved paper eMAR/downtime route and reconcile actual administrations after recovery without duplicate doses. Patient switches clear the display while leaving the original patient's node timer intact.
