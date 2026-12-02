# When To Run It

Household appliance scheduler for New Zealand. Feature 001 specifies appliance entry, a tomorrow timeline with estimated costs and reasons, actual run recording, and monthly savings.

## Run locally

Use Node 24 or newer and the pnpm version in `package.json`. No Docker or API keys are needed.

```sh
pnpm install
pnpm dev
```

Open http://127.0.0.1:5173. Add or edit an appliance, view the next Auckland day’s timeline, and record a done or missed run. The savings panel uses completed runs with a historical peak baseline and counts unmatched runs separately.

Fastify listens at http://127.0.0.1:3000. The web app calls it through the Vite proxy. Dev startup migrates `packages/db/local.sqlite` and seeds three appliances and 48 simulated price and weather readings for 2026-01-15. Rerunning the seed preserves existing rows.

Development uses deterministic electricity and weather providers by default. To use live Open-Meteo weather, set `WEATHER_LATITUDE` and `WEATHER_LONGITUDE` before starting dev. The EMI price adapter remains a stub, so electricity prices are simulated.

## Verify

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The engine, migration, and API tests use fixed dates and provider doubles. Playwright uses a separate temporary SQLite file and starts both apps on test-only ports.

## Stage 4 workflow

Read [AGENTS.md](AGENTS.md), then use the [Feature 001 spec](specs/001-core-planner/spec.md), [plan](specs/001-core-planner/plan.md), and [tasks](specs/001-core-planner/tasks.md). Begin API changes in the [OpenAPI contract](apps/api/openapi.yaml). For schema changes, generate and commit a migration with `pnpm db:generate` and apply it with `pnpm db:migrate`.

Follow constitution → specify → clarify → plan → checklist → tasks → analyze → implement → converge. Use the checklist and analysis steps before implementation, take one TDD task at a time, and finish with a converge report that maps requirements to tests and lists gaps.

The Codex skills and Spec Kit runtime are versioned in this repo. Set `SPECIFY_FEATURE_DIRECTORY=specs/001-core-planner` for the session. Run `$speckit-checklist` and `$speckit-analyze` before `$speckit-implement`. Use `$speckit-converge` to check implementation evidence.
