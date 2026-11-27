# Five-role ownership

| ID | Role | Deliverables | Dependencies/reviewers |
| --- | --- | --- | --- |
| R1 | Frontend engineer — clinical, emergency and maternity | Shared shell, encounter screens, pathways, red flags, calculator UI, citations and draft review | R3 clinical/rule contracts; R5 assistant contract; R2 shared UI review |
| R2 | Frontend engineer — TB, referral, laboratory and dashboards | Screening, labels, quality forms, transport timeline, lab screens, acknowledgement, linkage, admin and county views | R3 order/specimen APIs; R4 hub/sync/reporting APIs |
| R3 | Backend engineer — clinical APIs, rules and FHIR | Clinical persistence contracts, clinical APIs, deterministic logic, profiles/mappers, terminology and authorization policy | External clinical/lab approval; R4 persistence/exchange review |
| R4 | Backend engineer — sync, infrastructure, security and hub | Outbox/inbox, conflicts, hub/lab APIs, local identity runtime, backups, deployments, aggregates and release coordination | R3 event/profile contracts; partner interfaces; all module release evidence |
| R5 | AI engineer — models, retrieval, orchestration and evaluation | Runtime benchmarks, document ingestion, embeddings, routing, graphs, tool restrictions and evaluation | Approved corpus; R3 read-only tools; R4 resource isolation |

Exactly five engineering roles are planned. Clinical, laboratory and institutional approvers are external stakeholders, not additional developer roles. Their names and availability remain to be confirmed. Each engineer owns tests for their module; another engineer verifies integration.

## Working agreements

- Freeze initial OpenAPI/event fixtures in week one; frontend teams can use fixtures while services mature.
- R3 and R4 review all changes to event identity, transaction boundaries and FHIR profiles together.
- R1 owns shared UI conventions with R2 review.
- Integrate a working vertical slice weekly. Hold two short technical reviews and one domain review per week when reviewers are available.
- R4 coordinates the release; each owner supplies evidence for their area. R4 cannot replace clinical approval.
- Record contract changes and blockers in issues and the decision register; do not leave critical decisions only in chat.
