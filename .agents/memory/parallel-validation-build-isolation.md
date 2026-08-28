---
name: Parallel validation build isolation
description: Why tests that execute generated worker files need a package-local build snapshot.
---

Tests that execute generated worker files must run from an isolated snapshot of a completed build rather than the shared output directory.

**Why:** Managed completion validations can run test, typecheck, and review activity concurrently in one workspace. A concurrent rebuild may remove the shared output directory after the test server starts, causing later worker processes to fail even though the initial build succeeded.

**How to apply:** Keep the snapshot under the package directory so Node can resolve workspace dependencies, and clean it up after the test. Stress changes with concurrent test runs, not only a single sequential run.