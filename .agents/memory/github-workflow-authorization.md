---
name: GitHub workflow authorization
description: Authorization constraint for publishing or changing GitHub Actions workflow files from this Replit.
---

The Replit GitHub connector's repository access cannot create, update, or restore files under `.github/workflows/`.

**Why:** GitHub requires the separate `workflow` OAuth scope. Connector REST writes, low-level ref updates, and deploy keys created through that OAuth app are all rejected for workflow-changing commits.

**How to apply:** For future GitHub Actions changes, use a user-approved GitHub CLI device authorization that includes `repo,workflow`; do not retry connector write variants or ask the user to paste a token.

Branch protection stores each GitHub Actions job name as the required status context; the pull request interface displays it as `<workflow name> / <job name>`.

**Why:** Requiring the combined display label creates a permanently missing status even when the underlying job succeeds.

**How to apply:** Configure protection with the job names returned by the commit check-runs API, then verify the pull request interface shows the expected workflow-prefixed labels and a clean merge state.