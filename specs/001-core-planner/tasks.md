# Feature 001 tasks

## A — Skeleton and contract

- [x] **A1.** Write the constitution, spec, plan, checklist, and initial OpenAPI operations. Accept when the contract validates and health matches its response schema. Verify with `pnpm exec vitest run apps/api/src/health.test.ts`.
- [x] **A2.** Set up the workspace, web and API shells, migration, fixtures, and CI. Accept when dev starts offline, seeding is repeatable, both builds pass, and browser health checks pass. Verify with `pnpm db:seed && pnpm db:seed && pnpm build && pnpm test:e2e`.
- [x] **A3.** Update OpenAPI before implementing the feature routes (FR-001, FR-002, FR-005, FR-006, FR-007, FR-008, FR-011). Specify calendar validation and offset semantics for plan and run fields, appliance lifecycle and validation, per-source fallback, retry and conflict responses, and savings baseline and counts. Accept when the revised contract validates, its tests assert the existing payload shapes and documented statuses, and health still passes. Verify with `pnpm exec vitest run apps/api/src/health.test.ts apps/api/src/contract.test.ts`.

## B — Engine

- [x] **B1.** Write failing Auckland calendar tests before implementation (FR-008, AC-10). Accept when ordinary, spring-forward, and fall-back fixtures produce 48, 46, and 50 elapsed intervals, with the specified skipped and repeated boundaries, offsets, and end-of-day behavior. Verify with `pnpm exec vitest run packages/engine/src/calendar.test.ts`.
- [x] **B2.** Implement pure ranking from the nine existing red cases. Add failing coverage for exact boundaries, touching slots, zero readings, missing-weather precedence, signed rounding and tariff cancellation, peak savings, solar fraction, flexibility penalty, and recommendation reasons (FR-002, FR-003, FR-004, FR-009, FR-010, AC-04–AC-08). Accept when slot and reason outputs follow the constraint order and ranking formula. Promote all expected failures to ordinary assertions. Verify with `pnpm exec vitest run packages/engine/src/planner.test.ts`.

## C — Providers, persistence, and API

- [x] **C1.** After A3 and B1, write migration tests and add lifecycle, cache and history storage (FR-005, FR-006, FR-007, FR-008, FR-011). Add the deletion timestamp, per-source attempt metadata, indexed canonical slot start, and unique canonical run key. Verify with populated fixtures that old appliance and history rows survive, slot timestamps are backfilled across DST, and colliding legacy run keys fail without data loss. Accept when the migration tests pass and the offline seed is still repeatable. Verify with `pnpm exec vitest run packages/db/src/migrations.test.ts && pnpm db:seed && pnpm db:seed`.
- [x] **C2.** After A3, B1, B2 and C1, test and implement provider and plan orchestration (FR-002, FR-005, FR-008, AC-04, AC-09). Verify Open-Meteo normalization, deterministic offline inputs, independent atomic cache updates, ordinary GET versus refresh, same-date complete fallback, cold-cache behavior, retention of usable partial readings after a failed refresh, recovery, and immutable plan snapshots. Accept when invalid dates return validation errors and valid dates return exactly one outcome per current active appliance, including explicit missing-input reasons. Verify with `pnpm exec vitest run apps/api/src/providers apps/api/src/plan.test.ts`.
- [x] **C3.** After A3 and C1, test and implement appliance CRUD (FR-001, FR-002, FR-011, AC-01–AC-04). Accept when valid writes persist with creation defaults, invalid writes leave data intact, inactivity stays visible in the list, and deletion removes the appliance from listing and planning while preserving existing history. Missing and deleted IDs return `404` on update and delete. Verify with `pnpm exec vitest run apps/api/src/appliances.test.ts apps/api/src/plan.test.ts` after C2 and C3 are both complete.
- [x] **C4.** After A3 and C1, test and implement run intake against temporary SQLite (FR-006, FR-008, FR-011, AC-11). Cover done and missed payloads, invalid and unknown IDs, retained appliance IDs, elapsed-time ordering, both occurrences of an Auckland repeated half-hour, equivalent timestamp representations, and concurrent submissions. Accept when identical retries return `201` with the same ID and stored result, differing outcomes return `400` with `RUN_OUTCOME_CONFLICT`, and there is one stored row per run key with predictions preserved. Verify with `pnpm exec vitest run apps/api/src/runs.test.ts`.
- [x] **C5.** After C2 and C4, test and implement monthly savings (FR-007, AC-12). Accept when the earliest generation instant and lowest plan ID select the baseline, later refreshes and appliance edits preserve it, only completed runs within the Auckland month are counted, unmatched runs are reported separately, and empty month totals are zero. Verify with `pnpm exec vitest run apps/api/src/savings.test.ts`.

## D — GUI

- [x] **D1.** After C2–C5, write browser tests before building the feature UI (FR-001, FR-002, FR-004, FR-005, FR-006, FR-007, FR-011, FR-012, AC-13–AC-14). Accept when users can submit appliance and run forms through the app API, with confirmation and rejection states. Verify the Auckland tomorrow date around midnight, complete timeline fields and cost explanations, stale status, empty plan, all-unschedulable plan, API failure, and signed savings with the unmatched-run count. Verify with `pnpm test:e2e`.

## E — Verification

- [x] **E1.** After D1, trace every spec scenario to a passing test, check contract and migrations against implementation, and manually exercise one successful and one failed browser path. Accept when lint, typecheck, unit and integration tests, both builds, and browser tests pass. Write a converge report listing any remaining gaps. Verify with `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`.
  - [x] Confirm each requirement against passing tests during converge.

  Requires evidence from E1 — blocks converge, not implement start. [Verification evidence](converge.md).
