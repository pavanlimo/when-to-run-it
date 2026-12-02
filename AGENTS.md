# AGENTS.md — When To Run It
## What this is
Decision engine for when to run household appliances in NZ. GUI -> API -> Engine + DB. GUI never calls external APIs directly.
## Stack
pnpm, Vite + React + TS, Fastify + TS, SQLite + Drizzle, Vitest + Playwright.
## Hard rules
- Every API change starts from OpenAPI contract. No endpoint without contract + test.
- Business logic lives in packages/engine, never in UI, never in route handlers.
- Every feature starts from specs/ — Spec Kit flow: constitution -> specify -> clarify -> plan -> checklist -> tasks -> analyze -> implement -> converge.
- TDD: failing test first, then implementation. No task is done without tests passing.
- Time is always Pacific/Auckland, 30-min intervals. No naive Date.
- Money in cents (integer). Never float for money. kWh to 3 decimals.
- No real external API call in unit tests. Use providers + mocks.
- Migrations only, never manual DB edits. Seed is deterministic.
- Never commit .env, never log API keys.
## Definition of done
- spec.md + plan.md + tasks.md updated
- `pnpm test` green, `pnpm lint` green, `pnpm typecheck` green
- OpenAPI + DB migration if contract changed
- Manual check in browser: happy path + one unhappy path
- Converge report: code matches spec, gaps listed
