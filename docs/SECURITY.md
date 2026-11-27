# Security and data governance

These are implementation requirements, not a certification or completed security assessment. R3 owns authorization policy; R4 owns its runtime and infrastructure enforcement; every owner protects their module.

## Access and trust

- Provide distinct clinician, clinic-lab, hub-lab, coordinator, administrator and aggregate-analyst permissions.
- Administrator privileges do not imply unrestricted clinical access.
- Use offline-capable local accounts, secure password hashing, idle expiry and audited emergency access with reason.
- Support local account disabling and display last received central revocation state; offline revocation cannot be instantaneous.
- Authenticate nodes with unique credentials and mutual TLS. Check facility/destination authorization, not just possession of a valid certificate.
- Restrict model services to internal interfaces; give them no clinical database credentials.

## Data handling

- Encrypt disks and independent backups; document key custody and recovery.
- Use HTTPS over the clinic LAN and institution-controlled authenticated hub hosting.
- Keep patient data out of Git, test fixtures, service-worker caches, telemetry and routine logs.
- Treat prompts, checkpoints and AI drafts as sensitive; minimize retention and patient facts.
- Protect particularly sensitive fields with explicit role checks.
- Restrict audit modification, retain history and export integrity evidence; do not call ordinary application logs tamper-proof.
- Isolate the staff LAN and protect node/router access physically.

## Before real patient data

The responsible institution must document controller/processor roles, lawful processing basis, retention/deletion policy, sharing agreements, access review, incident response, hosting arrangements and applicable impact assessment. Confirm current digital-health/medical-device obligations with the institution; this repository does not resolve them. See [Kenya ODPC health-data guidance](https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-on-Processing-of-Health-Data.pdf).

Approve county aggregate definitions, small-cell suppression, geography and reporting frequency. Remove patient drilldown by default; removing names alone does not ensure anonymity.

## Incident preparation

Before pilot deployment, name an institutional incident contact and an engineering response contact, define escalation times, and approve evidence-preservation and recovery procedures. These contacts are currently unassigned. Do not post vulnerabilities containing secrets or patient data in public issues; use the institution-approved private channel once established.
