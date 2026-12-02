---
name: fix-ci
description: Diagnose and fix a failing When To Run It CI step and rerun verification.
---

1. Read the failed GitHub Actions step and log. Use the committed workflow and lockfile to identify the command, tool versions, and environment.
2. Reproduce the failure locally with the same command and investigate the first actionable error.
3. Make the smallest fix consistent with the feature spec. Keep external providers mocked in unit tests and preserve test coverage.
4. Rerun the failed command, then run lint, typecheck, tests, and any affected build or E2E check. Report the root cause and results.
