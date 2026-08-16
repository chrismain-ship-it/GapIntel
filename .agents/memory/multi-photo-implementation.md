---
name: Multi-photo implementation
description: How photoPaths is stored, serialized, and wired across the stack
---

## Pattern

`photoPaths` is a `string[]` in the frontend (IndexedDB + API body) but stored as `TEXT` (JSON-encoded) in the `photo_paths` column in PostgreSQL.

Each route file (corn.ts, soybean.ts, cotton.ts) has two local helpers:
- `ser(data)` — extracts `photoPaths`, JSON-encodes non-empty arrays, nullifies empty ones
- `des(row)` — parses the JSON string back to `string[]`, falls back to `[]`

All DB writes go through `ser()`, all reads go through `des()` (including list, get-single, export).

## Frontend

- Forms (CornForm, SoybeanForm, CottonForm): `Controller name="photoPaths"` → `<MultiPhotoCapture value={field.value || []} onChange={field.onChange} />`
- Default form value: `photoPaths: []`
- onSubmit: `photoPaths: data.photoPaths || []`
- Sync payloads (Dashboard, SoybeanList, CottonList): `photoPaths: e.photoPaths?.length ? e.photoPaths : undefined`

## Detail pages (EntryDetail, SoybeanDetail, CottonDetail)

- SECTIONS entry: `{ key: "photoPaths", label: "Field Photos", type: "multi-camera" }`
- `FieldType` union includes `"multi-camera"`
- `DisplayValue` for "multi-camera": shows "{n} photo(s)" or "No photos"
- `EditControl` for "multi-camera": renders `<MultiPhotoCapture />`

**Why:** PostgreSQL text column avoids needing a separate photos join table for MVP; JSON parse/stringify is the bridge. The `photoPaths` column in the DB schema is `text("photo_paths")` (Drizzle).
