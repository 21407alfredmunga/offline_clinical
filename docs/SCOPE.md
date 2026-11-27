# Scope and user journeys

## MVP boundary

Three approved emergency/maternity pathways and one TB referral network. The exact pathways, facilities and supported populations are week-one decisions. Delivery covers ten working weeks plus remaining calendar contingency.

| User | Required journey |
| --- | --- |
| Nurse/clinical officer | Local sign-in, encounter, protocol navigation, red flags, deterministic calculator and documentation |
| Clinic laboratory worker | Screening, approved test/specimen guidance, labeling, quality checks and dispatch |
| Coordinator | Custody milestones, overdue work, rejection/recollection and follow-up |
| Hub laboratory officer | Receipt, acceptance/rejection, result release and correction |
| Receiving clinician | Version-specific acknowledgement and separate linkage confirmation |
| Administrator | Local users, node health, sync failures, backups and recovery |
| County analyst | Authorized aggregates with coverage and freshness |

## Included

- Patient/encounter identity, structured observations and attributable amendments.
- Versioned approved rules, source display, missing-input and unit validation.
- Stable specimen IDs; recollection produces a new specimen linked to the original order.
- Manual transport events, lab-authored results, corrected reports and overdue queues.
- Durable local transactions, outbox/inbox exchange, audit and explicit conflicts.
- Approved-document retrieval and bounded clinician-reviewed AI drafts.
- Versioned county aggregates, encrypted backup/restore and deployment documentation.

## Deferred

Full EHR/billing, live GPS, instrument integration, national reporting integration without an agreed interface, autonomous clinical decisions, imaging interpretation, model fine-tuning, locally validated multilingual assistance and browser-level patient databases.

## Non-negotiable behavior

- Emergency guidance is accessible without first registering a patient.
- Dosing, emergency triage and TB test selection use approved deterministic rules.
- Missing required data is never guessed; unknown screening answers remain unknown.
- A screening flag is not a confirmed diagnosis; an acknowledged result is not treatment initiation.
- Patient-specific writes require a reachable clinic node and a successful database commit.
- AI is optional for core workflows and cannot sign orders or release results.
- Remote information displays its age during disconnection.

## Release boundary

The engineering demonstration uses synthetic records. Real clinical use requires approved content, representative evaluation, institutional/data-governance authorization, training and operational readiness. An incomplete external dependency reduces the release scope; it does not remove the gate.
