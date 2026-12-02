# Feature 001 implementation plan

## Architecture

Use a pnpm workspace. React calls the Fastify API through the Vite development proxy. Fastify owns I/O and delegates scheduling and money calculations to the engine. Shared types describe the transport and provider inputs.

## Engine

Supply a Pacific/Auckland interval calendar, indexed readings, appliance constraints, and scoring settings from API orchestration. Preserve deterministic ordering on ordinary and DST dates. Promote each expected failure to a normal assertion as its engine behavior is implemented.

## Providers

Use dependency injection for the price and weather providers. Use deterministic mock readings in development fixtures and tests. Keep EMI behind its adapter until credentials, market region, and tariff mapping are defined. Open-Meteo uses its hourly temperature and shortwave radiation forecast in UTC. Use the temperature at each hour’s start and the preceding-hour mean irradiance reported at its end for both half-hour blocks. Derive the date’s UTC bounds from Auckland time and persist normalized readings. Cache snapshots by requested local date and update each source atomically. Keep the existing snapshot when refresh fails. The free endpoint is keyless and limited to 10,000 daily calls for non-commercial use. See the [forecast docs](https://open-meteo.com/en/docs) and [pricing](https://open-meteo.com/en/pricing).

## DB

Use SQLite through the libSQL local SQLite driver and Drizzle. Commit generated migrations and seed fixtures with stable IDs and a fixed 48-block day. Cache readings by local date and interval index. Allow indices 48 and 49 only in the application’s Auckland fall-back calendar. Persist plans and slots as historical snapshots. Retain appliance records referenced by history using soft deletion. Record actual runs separately.

## API

Follow `apps/api/openapi.yaml`. Implement request validation, CRUD, planner orchestration, run recording, and savings incrementally behind the contract. Test each operation with Fastify injection and injected provider doubles. The setup exposes the health operation.

## GUI

Build appliance editing, a next-day planner timeline, actual-run entry, and monthly savings. Show stale data and per-appliance unschedulable reasons. The UI uses same-origin API requests through the dev proxy and displays Auckland local time.
