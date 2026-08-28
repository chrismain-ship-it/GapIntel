---
name: Rating-status sync invariants
description: How intentional measurement skips must interact with normalized rating synchronization.
---

When skip statuses are stored in a map, a change to that map must be expanded to the affected normalized metric names before filtering incremental rating sync. A skipped numeric metric is authoritative and must produce exactly one normalized row with a null value, even if stale or malformed local state still contains a number.

**Why:** Top-level local change tracking sees only the status-map property, while normalized rating sync filters by individual metric names. Without expansion and deduplication, existing numeric values can remain on the server or new records can submit both numeric and null rows.

**How to apply:** Whenever the skip-map representation or rating-row builder changes, test an existing rated metric changing to skipped and a skipped metric that still has a local numeric/zero value.