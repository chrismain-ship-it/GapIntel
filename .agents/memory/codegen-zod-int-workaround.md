---
name: Codegen zod.int() workaround
description: Orval v8.23 generates zod.int() for numeric OpenAPI fields, but Zod v3 doesn't have this method. Must patch generated files after every codegen run.
---

# Orval v8.23 + Zod v3 integer field incompatibility

## The rule
After every `pnpm --filter @workspace/api-spec run codegen`, run this patch:
```bash
sed -i 's/zod\.int()/zod.number()/g' lib/api-zod/src/generated/api.ts lib/api-client-react/src/generated/api.ts lib/api-client-react/src/generated/api.schemas.ts
```

**Why:** Orval v8.23 emits `zod.int()` for `type: number` and `type: integer` OpenAPI fields. Zod v3.x does not have a `.int()` method on the zod namespace — it was added in Zod v4. The typecheck step after codegen fails with `Property 'int' does not exist on type 'typeof import(...zod/index)'`.

**How to apply:** Either run the sed command manually, or bake it into `lib/api-spec/package.json`'s codegen script. The project's codegen script is: `orval --config ./orval.config.ts && pnpm -w run typecheck:libs`. Add the sed step between orval and typecheck:libs.

**Scope:** Affects all numeric/integer fields in any schema added to openapi.yaml. The patch is safe to re-apply (replaces a pattern that won't exist if already patched).
