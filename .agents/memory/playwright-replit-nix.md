---
name: Playwright on Replit Nix
description: Runtime setup needed for Playwright Chromium browser tests in this workspace.
---

Playwright browser tests require both the Chromium download and explicit Nix shared-library packages. Include `libgbm` directly; installing `mesa` alone does not provide the `libgbm.so.1` path Chromium expects here.

**Why:** Playwright installed successfully but browser launch repeatedly failed on missing shared libraries until the Nix runtime packages and the separate `libgbm` package were present.

**How to apply:** Keep browser installation in the test setup and preserve the Playwright runtime packages in the Replit Nix configuration when changing test tooling or environment setup.