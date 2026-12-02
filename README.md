# When To Run It

Household appliance scheduler for New Zealand. Feature 001 specifies appliance entry, a tomorrow timeline with estimated costs and reasons, actual run recording, and monthly savings.

## Run locally

Use Node 24 or newer and the pnpm version in `package.json`. No Docker or API keys are needed.

```sh
pnpm install
pnpm dev
```

Open http://127.0.0.1:5173. Fastify listens at http://127.0.0.1:3000 and exposes `GET /api/health`. The web shell checks that endpoint through the Vite proxy. Dev startup migrates `packages/db/local.sqlite` and seeds three appliances and 48 simulated price and weather readings for 2026-01-15. Rerunning the seed preserves existing rows.

## Verify

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The nine engine acceptance tests are expected failures while the ranking stub is in place. To see the red TDD baseline, run `ENGINE_RED=1 pnpm exec vitest run packages/engine/src/planner.test.ts`. Convert each case to an ordinary test when implementing its behavior.

## Stage 4 workflow

Read [AGENTS.md](AGENTS.md), then use the [Feature 001 spec](specs/001-core-planner/spec.md), [plan](specs/001-core-planner/plan.md), and [tasks](specs/001-core-planner/tasks.md). Begin API changes in the [OpenAPI contract](apps/api/openapi.yaml). For schema changes, generate and commit a migration with `pnpm db:generate` and apply it with `pnpm db:migrate`.

Follow constitution → specify → clarify → plan → checklist → tasks → analyze → implement → converge. Use the checklist and analysis steps before implementation, take one TDD task at a time, and finish with a converge report that maps requirements to tests and lists gaps.

The `specify` CLI was unavailable during setup, so Feature 001 uses the manual layout. Run `/speckit.checklist` then `/speckit.analyze` in a client that has the Spec Kit integration. The [Codex integration](https://github.com/github/spec-kit/blob/main/docs/integrations/codex.md) uses `$speckit-checklist` and `$speckit-analyze`. The engine, provider caching and planner routes, and feature UI are implementation tasks.
