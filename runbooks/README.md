# Operations readiness and runbook plan

**Status: planning checklist, not an executable deployment procedure.** No installer, Compose file or backup tooling exists yet. R4 must replace placeholders with tested commands and recovery evidence before deployment.

## Required runbooks

| Runbook | Must document |
| --- | --- |
| Provision/install | Supported device/OS, pinned artifacts, model permissions, local DNS/HTTPS, trust certificates, accounts and health checks |
| Daily operation | Disk/headroom, sync backlog/conflicts, pack age, backup completion and node/router health |
| Connectivity diagnosis | Browser-to-node versus node-to-hub checks, DNS/TLS failures, last success and escalation |
| Downtime | Approved paper process, cached-protocol limits, unsaved-form warning and reconciliation after recovery |
| Backup/restore | Encryption and key custody, independent destination, retention, spare-node restore, counts and pending-sync reconciliation |
| Update/rollback | Signed manifests, compatible versions, migrations, atomic pack activation, rollback limits and rehearsal |
| Access/incident | Local disabling, break-glass review, delayed revocation, institutional contacts and evidence handling |

## Deployment acceptance checklist

- [ ] Actual 16 GB device benchmarked with realistic client load.
- [ ] Clinic LAN HTTPS and enrolled-client trust work without internet.
- [ ] Dependencies and model/content artifacts are pre-provisioned and verified.
- [ ] Patient API responses and credentials are absent from browser caches.
- [ ] Node/router power protection and safe restart tested.
- [ ] Models cannot exhaust clinical-service resources or reach clinical storage directly.
- [ ] Independent encrypted backup restored on a spare node.
- [ ] Recovery objectives and residual data-loss window approved.
- [ ] Sync backlog, conflict and downstream FHIR publication status are visible.
- [ ] Update rollback and incompatible-pack rejection rehearsed.
- [ ] Institutional support/incident contacts and trained operators assigned.
- [ ] Required clinical/data-governance approvals recorded before real use.

## Recovery principles

Do not delete an outbox, overwrite conflicting clinical records or reset a sync cursor to hide failures. Preserve events and receipts for diagnosis. A restored node must reconcile with hub receipts before resending pending work; duplicate-safe application must be verified. Restore procedures must address node identity and prevent two active nodes from accidentally sharing a writable origin identity.

Daily independent encrypted backups are the starting proposal. Backup interval, retention and acceptable data-loss/recovery time remain institutional decisions. Local WAL is not an independent backup.
