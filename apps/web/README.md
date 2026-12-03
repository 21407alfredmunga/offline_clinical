# Clinic Edge web (Phase 1 foundation)

React 19 + Vite 7 + TypeScript (strict), react-router 7, TanStack Query 5, typed react-i18next, MSW mocks.

## Prerequisites

- Node >= 20.19
- pnpm via Corepack: run `corepack enable`, or prefix commands with `corepack pnpm`

## Run

```sh
corepack pnpm install
VITE_MOCK=1 corepack pnpm -C apps/web dev
```

Demo users (synthetic data only): `nurse1`, `co1`, `pharm1`, password `demo`.

## Scripts (run with `corepack pnpm -C apps/web <script>`)

| Script | Purpose |
|---|---|
| `check` | typecheck, eslint, unit tests (includes the PWA production-build test) |
| `build` | typecheck and production build |
| `e2e` | Playwright journeys on desktop, phone and tablet projects |
| `e2e:screens` | screenshot capture; set `SCREENS_DIR` for the output folder |
| `contract:lint` | lint `packages/contracts/openapi.yaml` |
| `contract:types` | regenerate `src/shared/api/schema.d.ts` from the contract |

## Notes

- `msw` is pinned to 2.x (msw 3 needs Node 22). After any msw bump, run `msw init public` manually.
- `VITE_MOCK` production builds are unsupported; mocks are dev-only.
- No patient data goes to browser storage. The only stored value is the `ce.locked` flag (sessionStorage).
- After sign-in, unlock or reload the app always starts at `/`; patient context is never restored.

## Layout and status

- Breakpoints: under 768px is the phone layout with a bottom tab bar; 768 to 1023px uses the icon rail; 1024px and up uses the full rail.
- Node status is quiet when healthy (a small always-on indicator). The full banner appears only for problems (node unreachable, read-only, degraded, hub down).
- The recent-patients list lives in memory only and is cleared on lock and sign-out.
- Design direction and product context: [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md).
