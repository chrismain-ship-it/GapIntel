---
name: Binary parser isolation
description: Durable safety and bundling constraints for server-side PDF, OCR, and spreadsheet extraction.
---

Run worker-backed or decompression-heavy binary parsers in a separate, killable process with bounded memory, time, concurrency, input expansion, and output size. Keep runtime-resolved parser packages external to the server bundle, and direct generated OCR caches outside the workspace.

**Why:** Bundling worker-backed libraries can rewrite their runtime paths and crash extraction. A same-process thread timeout does not isolate native or decompression memory pressure, while parser-level row/page limits often apply only after expansion has already occurred.

**How to apply:** Use this rule for uploaded PDFs, images requiring OCR, spreadsheets, archives, and similar untrusted binary formats. Validate signatures and archive metadata before parsing, then enforce limits again inside the isolated process.