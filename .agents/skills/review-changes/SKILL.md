---
name: review-changes
description: Review a When To Run It diff against its specification, contract, and test coverage.
---

1. Read AGENTS.md, the feature’s spec, plan, and tasks, then inspect the diff and its call sites.
2. Challenge the happy path with cache misses, partial provider failures, DST gaps and repeats, integer rounding, same-circuit conflicts, and migrations over existing data where relevant.
3. Map each affected requirement to a test. Run focused checks and report the evidence.
4. List actionable gaps in severity order with file and line, violated requirement, trigger, and observed impact. Record any verification that could not run.
