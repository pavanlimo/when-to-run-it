# Feature 001 converge report

All 12 requirements and 14 acceptance scenarios have passing evidence. A3 updated and validated the OpenAPI contract before route implementation. The subsequent tasks followed the TDD order in [tasks.md](tasks.md).

| Scenario | Requirement | Passing evidence |
| --- | --- | --- |
| AC-01 | FR-001, FR-011 | [Appliance API](../../apps/api/src/appliances.test.ts) validates creation defaults, updates, and listing. |
| AC-02 | FR-001 | [Appliance API](../../apps/api/src/appliances.test.ts) rejects invalid values without modifying records. |
| AC-03 | FR-002, FR-011 | [Appliance API](../../apps/api/src/appliances.test.ts) verifies inactivity, deletion, planning exclusions, and retained slots and runs. |
| AC-04 | FR-002 | [Plan API](../../apps/api/src/plan.test.ts) verifies date validation and coverage for active, inactive, and unschedulable appliances. |
| AC-05 | FR-009, FR-010 | [Engine ranking](../../packages/engine/src/planner.test.ts) checks windows, deadlines, shared-circuit reservations, and ordering. |
| AC-06 | FR-002, FR-009 | [Engine ranking](../../packages/engine/src/planner.test.ts) checks missing-input precedence, zero readings, and covered candidates. |
| AC-07 | FR-003, FR-004 | [Engine ranking](../../packages/engine/src/planner.test.ts) checks integer cents, signed rounding, peak savings, and offsetting tariffs. |
| AC-08 | FR-004, FR-010 | [Engine ranking](../../packages/engine/src/planner.test.ts) checks the solar threshold, fractions, penalties, and exact ties. |
| AC-09 | FR-005, FR-009 | [Plan API](../../apps/api/src/plan.test.ts) verifies cache misses, partial retention, complete fallback, date isolation, and recovery. [Migration and seed tests](../../packages/db/src/migrations.test.ts) verify that reseeding preserves partial readings. |
| AC-10 | FR-008, FR-009 | [Auckland calendar](../../packages/engine/src/calendar.test.ts) verifies 46-, 48-, and 50-block days, offsets, skipped and repeated boundaries, and midnight. [Engine ranking](../../packages/engine/src/planner.test.ts) verifies scheduling across a repeated hour. |
| AC-11 | FR-006 | [Run API](../../apps/api/src/runs.test.ts) checks done and missed records, concurrent retries, conflicts, elapsed-time ordering, and historical predictions. |
| AC-12 | FR-007 | [Savings API](../../apps/api/src/savings.test.ts) checks Auckland month boundaries, immutable baseline selection, unmatched runs, signed savings, and empty totals. |
| AC-13 | FR-002, FR-012 | [Planner browser tests](../../apps/web/e2e/planner.spec.ts) distinguish stale, empty, unschedulable, and failed plans and verify date defaults and signed savings. |
| AC-14 | FR-001, FR-006, FR-011, FR-012 | [Planner browser tests](../../apps/web/e2e/planner.spec.ts) exercise valid and rejected appliance and run submissions through Fastify. |

## Verification

- Lint, TypeScript checking, both builds, and the Git whitespace check passed.
- Vitest passed 32 tests across 10 files. Playwright passed four Chromium tests.
- In a separate browser smoke check at a mobile viewport, the healthy planner showed an Auckland slot, its price, savings, and explanation. Blocking the plan request displayed the API error state and the layout fit the viewport.
- The migration tests verified legacy slot backfill, canonical run keys, and rollback of conflicting legacy records.

## Remaining integration limits

The EMI adapter is intentionally stubbed. Development defaults to deterministic prices and weather. The optional live Open-Meteo path was checked with an injected HTTP fixture. A live request was outside this verification.
