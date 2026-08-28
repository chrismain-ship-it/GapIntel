# GapIntel

A PWA field data collection app for agricultural sales reps to rate corn hybrid varieties offline and sync to a central PostgreSQL database.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm --filter @workspace/gapintel run dev` — run the frontend PWA
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run validate:api-codegen` — regenerate API clients and schemas, fail on generated-file drift, then build library declarations before artifact typechecks
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `DEFAULT_OBJECT_STORAGE_BUCKET_ID`, `PUBLIC_OBJECT_SEARCH_PATHS`, `PRIVATE_OBJECT_DIR` — object storage for photos

## Merge validations

- The `Merge checks / API codegen drift and typecheck` GitHub Actions check runs for every pull request targeting `main` and every push to `main`.
- The `Merge checks / Full app test suite` GitHub Actions check also runs for every pull request targeting `main` and every push to `main`.
- Each check installs from `pnpm-lock.yaml` in a clean checkout. The API check runs `pnpm run validate:api-codegen`; the full app check runs `pnpm run test`.
- Require both checks in `main` branch protection so generated-file drift, declaration/typecheck failures, or app test failures block merges. The API failure output includes the codegen command needed to repair stale generated sources.
- Verify branch-protection changes with a pull request and confirm GitHub lists both checks as required before merge.
- To reproduce the merge checks locally, run `pnpm run validate:api-codegen` and `pnpm run test`.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite PWA (vite-plugin-pwa), IndexedDB via `idb`, wouter routing
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- File storage: Replit Object Storage (GCS-backed) for field photos
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/db/src/schema/cornEntries.ts` — corn entries table schema
- `artifacts/api-server/src/routes/corn.ts` — corn CRUD, sync, export/import routes
- `artifacts/api-server/src/routes/auth.ts` — PIN verification (admin PIN: 1432)
- `artifacts/api-server/src/routes/storage.ts` — photo upload/serve routes
- `artifacts/gapintel/src/lib/db.ts` — IndexedDB wrapper (offline-first)
- `artifacts/gapintel/src/pages/` — Dashboard, NewEntry, EntryDetail, Admin
- `attached_assets/ChatGPT_Image_Aug_15,_2026,_08_52_46_PM_1786849225034.png` — app logo

## Architecture decisions

- **Offline-first:** All entries write to IndexedDB first; server sync is manual (button-triggered) to work in no-signal field conditions.
- **PIN-based admin:** No user auth system; admin functions locked behind PIN 1432 entered in-app.
- **Sync by localId:** Each offline entry gets a `crypto.randomUUID()` localId; the sync endpoint upserts by localId to avoid duplicates.
- **Orval integer type workaround:** Orval v8.23 generates `zod.int()` for OpenAPI `integer` types, which doesn't exist in Zod v3. Codegen uses `type: number` in the spec and a post-processing `sed` step replaces any `zod.int()` → `zod.number()` in generated files.
- **Object storage for photos:** Photos go to Replit GCS-backed storage via presigned URLs; only the `objectPath` string is stored in the DB.

## Product

- Dashboard with crop tabs (Corn active; Soybean/Cotton coming soon), search, and Sync button
- Full corn hybrid rating form: 30+ fields covering agronomic traits, disease ratings, harvest/environment ratings, and photo capture
- Admin screen (PIN 1432): download/upload JSON database, clear local data
- Dark mode toggle persisted to localStorage
- PWA installable to home screen

## User preferences

- Color palette: #0063A6 (primary blue), #000000 (black), #FFFFFF (white)
- Admin PIN: 1432
- Soybean and cotton databases to be added later

## Gotchas

- After changing `lib/api-spec/openapi.yaml`, run `pnpm --filter @workspace/api-spec run codegen`; it applies the Zod compatibility fix and builds library declarations.
- Before merging API contract changes, run `pnpm run validate:api-codegen` from a clean generated-source checkout. It catches stale generated files and typechecks artifact packages after the declaration build.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See the `object-storage` skill for photo storage details
