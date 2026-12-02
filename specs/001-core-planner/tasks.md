# Feature 001 tasks

## A — Skeleton and contract

- [x] **A1.** Write the constitution, spec, plan, checklist, and OpenAPI operations. Acceptance requires a valid contract and a health response matching it. Verify with `pnpm exec vitest run apps/api/src/health.test.ts`.
- [x] **A2.** Set up the workspace, web and API shells, migration, fixtures, and CI. Acceptance requires an offline start, repeatable seeding, and health in the browser. Verify with `pnpm db:seed && pnpm db:seed && pnpm build && pnpm test:e2e`.

## B — Engine

- [ ] **B1.** Start from the nine failing acceptance cases. Implement interval selection, constraints, solar ranking, tie-break, DST, missing data, and integer cents. Remove each expected-failure wrapper as its assertion turns green. Acceptance requires all tests to pass as ordinary tests. Verify with `pnpm exec vitest run packages/engine/src/planner.test.ts`.

## C — Providers and API

- [ ] **C1.** First test provider normalization, transactional cache updates, staleness, and cold-cache failure with injected doubles. Acceptance requires a usable or explicitly unschedulable plan if either source fails. Verify with `pnpm exec vitest run apps/api/src/providers apps/api/src/plan.test.ts`.
- [ ] **C2.** First test CRUD, plan persistence and refresh, run history, and savings against the contract. Acceptance requires correct validation, successful responses for all operations, and unchanged predicted plans after actuals are stored. Verify with `pnpm exec vitest run apps/api`.

## D — GUI

- [ ] **D1.** First write browser tests for appliance entry, tomorrow’s timeline, run completion, month savings, and stale/error states. Acceptance requires all journeys to work through the API. Verify with `pnpm test:e2e`.

## E — Verification

- [ ] **E1.** Verify DST and missing data end to end, run quality gates, and manually exercise a successful and a failed browser path. Acceptance requires a converge report mapping spec to tests and listing gaps. Verify with `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`.
