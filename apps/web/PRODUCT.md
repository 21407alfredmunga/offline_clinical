# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: nurses and clinical officers (also pharmacists and lab technicians) in low-resource Kenyan primary-care clinics and health centres. They work under time pressure (maternity emergencies such as postpartum haemorrhage, TB screening, busy outpatient queues of 15+ patients), often alone on night shifts (`solo_shift`), on shared devices. Secondary: clinic admins (node health) and county viewers (aggregate reports only, never patient data).

## Product Purpose
Clinic Edge lets a clinic keep delivering safe, protocol-guided care with no internet: a clinic node on the local network serves this browser app, records care durably, and syncs to the hub (and on to KenyaEMR, DHIS2 and national systems) when connectivity returns. Success means a clinician reaches the right patient, the right safety facts and the right protocol faster and with fewer errors than paper, online or offline.

## Positioning
Offline-first by construction: the clinic node, not the internet, is the system of record during care. Deterministic safety rules (allergy, dosing, red flags) always work even when the optional AI is off. The UI is honest about state: it distinguishes "not recorded", "not assessed", "confirmed absent" and "stale", and separates "saved on clinic node" from "synced to hub".

## Operating Context
- Devices: cheap mid/low-end Android tablets (8–10 inch, Chrome) at the bedside and clinic PCs at the nurses' station — some underpowered, some powerful. Must stay fast on weak hardware.
- Environments: bright wards and dim night rooms; shared tablets that idle-lock; intermittent or absent WAN; the clinic node itself may become unreachable (then paper downtime forms apply).
- Workflow stages (non-linear): clinical evaluation, investigation, intervention, resolution/referral/reporting. Roles: `nurse`, `clinical_officer` (with physician display label), `pharmacist`, `lab_tech`, `clinic_admin`, `county_viewer`.
- Neighbouring systems staff also use: KenyaEMR (OpenMRS 3), TIBU, ISRS, DHIS2/KHIS.

## Capabilities and Constraints
- Phase 1 built: sign-in, idle lock, role workspaces + solo shift, patient search/open with context isolation, Patient Profile header (identity, safety strip, sync), details drawer, node status banner, PWA with static-only cache.
- No patient data in browser storage or service-worker cache; patient switch/lock/sign-out wipes transient state.
- English first (clinical terms stay English); i18n-ready for Kiswahili later.
- Spec authority: docs/UI.md, docs/CONTRACTS.md, docs/ARCHITECTURE.md in the repo.
- Undecided: patient photos (needs backend capture), clinic/facility branding per deployment.

## Brand Commitments
None yet — no logo, colours or organisational co-branding are required. The name "Clinic Edge" is the only fixed element.

## Evidence on Hand
Only synthetic demo patients (Achieng, Otieno, Wanjiru — all labelled "Synthetic"). No real users, testimonials, metrics or clinical validation exist; never fabricate them.

## Product Principles
1. Safety facts first: identity and critical safety information are always visible and never ambiguous.
2. Honest state: never imply saved, synced, absent or normal when it is unknown.
3. Fewer, better interruptions: hard stops only for severe risk; everything else is calm and glanceable.
4. Works on the weakest device in the clinic.
5. Built for nurses first: the first demo must earn clinicians' trust.

## Accessibility & Inclusion
WCAG 2.1 AA (axe clean on desktop, tablet and phone). Text + icon for every state, never colour alone. Touch targets ≥ 44 px (48 px for primary actions); usable with gloved or wet hands. Readable at arm's length on a 10-inch tablet.
