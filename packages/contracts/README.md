# Clinic Edge API contract (OpenAPI 3.1, v0)

Source of truth for `/api/v1`. `x-status: documented` = in docs/CONTRACTS.md; `proposed` = needs R3/R4 sign-off.
Lint: `corepack pnpm -C apps/web contract:lint`
Generate types: `corepack pnpm -C apps/web contract:types` (writes `apps/web/src/shared/api/schema.d.ts`; commit it)
