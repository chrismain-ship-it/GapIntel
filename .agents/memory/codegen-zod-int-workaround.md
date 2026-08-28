---
name: Codegen Zod integer normalization
description: Orval v8.23 generates zod.int() for integer OpenAPI fields, so the codegen command normalizes it for Zod v3 before declaration emit.
---

# Orval v8.23 + Zod v3 integer field incompatibility

## The rule
Use the standard `pnpm --filter @workspace/api-spec run codegen` command. It must keep the idempotent `zod.int()` to `zod.number()` normalization between Orval generation and the library declaration build.

**Why:** Orval v8.23 emits `zod.int()` for `type: number` and `type: integer` OpenAPI fields. Zod v3.x does not have a `.int()` method on the zod namespace — it was added in Zod v4. The typecheck step after codegen fails with `Property 'int' does not exist on type 'typeof import(...zod/index)'`.

**How to apply:** Keep the normalization inside the codegen script rather than applying manual edits after generation. If Orval or Zod is upgraded, verify whether the compatibility step is still needed before removing it.

**Scope:** Affects all numeric/integer fields in any schema added to openapi.yaml. The patch is safe to re-apply (replaces a pattern that won't exist if already patched).
