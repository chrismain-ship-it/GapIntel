---
name: Offline local mutations
description: Why IndexedDB-only TanStack mutations must opt out of online gating.
---

Any TanStack Query mutation whose immediate operation is entirely local must set `networkMode: "always"`.

**Why:** TanStack Query pauses mutations by default when the browser reports offline, before the mutation function runs. An IndexedDB save then appears stuck even though IndexedDB itself is healthy.

**How to apply:** Use this for local save, delete, import, and status-update mutations. Keep network synchronization in the separate background queue, where online checks and retry behavior belong.