---
name: Sync conflict autosave races
description: Durable rules for keeping optimistic-concurrency conflicts visible when browser saves overlap.
---

Treat server revision metadata in local storage as authoritative over revision values held by a form render, and keep a detected conflict attached to the newest local version of the record.

**Why:** An autosave can update the local record while an explicit save is awaiting a stale-write response. Discarding that response because the local timestamp changed hides the conflict, while copying stale form metadata back into storage can clear the revision and permit an overwrite.

**How to apply:** When merging form data into an existing local record, preserve the stored server revision fields. When an in-flight sync reports a conflict, retain it even if a newer local edit exists; conflict resolution should operate on the newest preserved local data. For upgraded records that predate revisions, compare a saved baseline per server entity before adopting current revisions. Never auto-revision a legacy location delete: its cascade includes resources the local baseline cannot fully represent, so require an explicit conflict choice.