---
name: engine-test
description: Write deterministic Vitest acceptance tests for the pure scheduling engine.
---

1. Select the relevant EARS requirement and write a failing Vitest assertion before implementation.
2. Pass explicit appliances, constraints, date, offset-bearing dated intervals, price and weather readings. Never call Date.now(), the network, or a database.
3. Use integer cents and assert exact result values. Exercise ordering, missing blocks, circuit conflicts, or Auckland DST transition intervals where relevant.
4. Run the focused test in ordinary assertion mode. Convert an existing expected failure to an ordinary test once its behavior passes. Run pnpm test after the focused check.
