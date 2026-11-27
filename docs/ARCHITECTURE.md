# Architecture

## Deployment boundary

One clinic node serves provisioned browser/PWA clients over local HTTPS. It hosts FastAPI, PostgreSQL, deterministic rules, sync and isolated AI workers. The referral hub hosts exchange, laboratory services, a separate database and an R4 adapter/server. The county view exposes approved aggregates.

```mermaid
flowchart LR
    UI[Browser / PWA] <-->|Clinic LAN / HTTPS| API[FastAPI]
    subgraph Clinic node
        API --> Rules[Deterministic rules]
        API <--> DB[(Records / audit / outbox / inbox)]
        API --> AI[Restricted local LangGraph]
        AI --> Router[Qwen routing]
        AI --> Retrieval[Lexical + embedding retrieval]
        AI --> Draft[MedGemma drafts]
        Packs[Approved packs] --> Retrieval
        DB <--> Sync[Sync worker]
    end
    Sync <-->|Intermittent WAN / mTLS| Hub[Hub gateway / lab services]
    Hub <--> HDB[(Hub database)]
    HDB --> FHIR[FHIR R4 adapter / server]
    HDB --> County[County aggregates]
```

Use a modular application rather than many microservices. Separate AI process limits prevent a model crash or memory spike from stopping the clinical API. Inference endpoints remain internal and have no direct clinical database credentials.

## Persistence

Planned logical tables: `resource_current`, `resource_history`, `clinical_event`, `identity_alias`, `outbox`, `inbox`, `sync_cursor`, `sync_conflict`, `audit_event`, `rule_pack`, `knowledge_manifest`, `ai_job`, `local_user`.

A clinical save commits its event, projection, history, audit and outbox in one PostgreSQL transaction. Return success only after commit. Use optimistic concurrency for drafts and append-only corrections for signed clinical events. Snapshots are projections of attributable changes.

PostgreSQL recovery does not replace independent backups. The node remains a single point of failure; device destruction may lose changes since the last independent backup.

## Failure behavior

| Condition | Behavior |
| --- | --- |
| WAN down; node/LAN healthy | Local accounts, records, rules, specimen workflows and provisioned AI remain available; remote state is timestamped |
| Browser cannot reach node | Previously cached approved read-only protocols only; no confirmed patient writes, calculators or AI guarantee |
| Node failure | Downtime process and spare-node restore |
| Model failure | Records, deterministic rules and lexical search continue |
| Sync validation failure | Visible quarantine/conflict queue; unrelated records continue |
| Disk full/failed commit | No saved indicator; preserve existing clinical data and enter downtime procedure |

Use browser-to-node and node-to-hub checks separately. Browser `online` status is not proof of either. The browser cannot reliably distinguish LAN failure from node failure; display “clinic node unreachable” until investigated.

## PWA boundary

Use stable local DNS and trusted HTTPS. Provision clients before offline use. Cache only approved static content; do not cache patient responses, credentials or reports in the service worker. Do not introduce IndexedDB clinical records in the MVP. Unsaved forms are transient and must not appear durable.

## Resource assumptions — not benchmark results

Baseline: 16 GB RAM. Proposed additional hardware: four-core-or-better CPU, SSD, local router and UPS. Approximate RAM planning: OS/API/database 3 GiB; MedGemma 4–6 GiB; router 1.5–2 GiB; embeddings/retrieval 1–1.5 GiB. Unload or serialize models to retain at least 3 GiB headroom; these allocations are not a simultaneous-residency guarantee.

Start with one generation job, a queue of at most three, 4,096 context tokens and 384 generated tokens. Benchmark actual memory, swap, thermal behavior, power and API responsiveness. Give clinical requests priority over AI, sync and downloads.
