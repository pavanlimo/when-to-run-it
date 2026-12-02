# Feature 001 implementation plan

## Architecture

Use a pnpm workspace. React calls Fastify through same-origin API requests and the Vite development proxy. Fastify owns I/O and delegates scheduling, calendar rules, and money calculations to pure engine functions. Inject current time and provider implementations at the API boundary. Shared types describe transport and provider inputs. Start each API change in OpenAPI and add failing tests before writing its implementation.

## Engine

**FR-002, FR-003, FR-004, FR-008, FR-009, FR-010**

Derive the calendar from consecutive Pacific/Auckland midnights and enumerate elapsed 30-minute blocks. Supply offset-bearing boundaries for 46-, 48-, and 50-block days. Resolve repeated and skipped wall-time boundaries and `24:00` as specified. Test the calendar with explicit dates and the engine with fixed calendars and readings.

Build contiguous candidates and apply availability, deadline, shared-circuit reservation, price coverage, and weather coverage in that order. Accept exact boundaries, touching slots, and zero readings. Reserve each winning shared-circuit slot in appliance ID order. Rank candidates by the exact score, then elapsed start. Return the applicable rejection reason for an empty ranking.

Use fixed-point arithmetic for cost and peak estimates. Apply signed cent rounding after summation, including the minimum signed cent for nonzero totals that would round to zero. Preserve exact cancellation and keep energy display precision separate. Compute solar eligibility from the share of blocks strictly above 400 W/m². Apply the solar bonus and start-specific flexibility penalty only to ranking. Provide a recommendation reason including offsetting tariffs when applicable. Promote each expected failure to an ordinary assertion as its behavior passes. Engine logic uses explicit inputs and performs no I/O.

## Providers

**FR-005**

Inject deterministic mock providers for development and tests. Keep the EMI adapter stubbed until credentials, market region, and tariff mapping are defined. Open-Meteo uses its hourly temperature and shortwave radiation forecast in UTC. For both half-hour blocks, use temperature at the hour’s start and the preceding-hour mean irradiance reported at its end. Derive UTC bounds from the requested Auckland day. The keyless endpoint’s use limits are documented in the [forecast docs](https://open-meteo.com/en/docs) and [pricing](https://open-meteo.com/en/pricing).

Track the selected snapshot and latest attempt outcome independently for each date and provider kind. A complete snapshot covers every valid calendar index with usable readings. An ordinary plan request fetches a source only when that date has no cached readings for it. An explicit refresh attempts both. Replace each complete snapshot and its metadata atomically. On partial or failed fetch, preserve the last complete snapshot for that source and date. With no complete snapshot, retain usable partial readings and leave the other indices absent. A response remains stale while either source uses fallback, partial data, or no readings after a failed attempt. Recover each source independently. The plan is fresh once both sources have complete data and neither is using fallback. Never borrow another date’s readings.

## DB

**FR-002, FR-005, FR-006, FR-007, FR-008, FR-011**

Use SQLite through libSQL and Drizzle. Commit forward migrations and keep the seed deterministic. Cache normalized readings by Auckland date and interval index and store per-source attempt metadata by date. Only a fall-back calendar supplies indices 48 and 49.

**Appliance lifecycle.** Add nullable `appliances.deleted_at`. A null value identifies a current appliance, with `is_active` controlling whether it is scheduled. List rows with `deleted_at IS NULL`, including inactive rows. Plan only current rows with `is_active = true`. Delete by atomically setting `deleted_at` on a current row and preserve its ID and foreign keys. Update and delete target current rows only. Historical reads and run recording can still refer to the retained row. Existing appliances start with `deleted_at = NULL`.

**Plan and run history.** Append plan snapshots and their slots in one transaction. Persist each slot’s canonical offset-bearing Auckland start as `plan_slots.start_instant`, alongside its interval indices and estimated cost and savings. Index lookup by appliance and start instant. Preserve these snapshots when refreshing a plan, editing an appliance, or recording a run.

**Run retries.** Canonicalize `runs.planned_start` as an Auckland timestamp for the represented instant, using one serialization for equivalent inputs and preserving accepted fractional precision. Apply a unique constraint to `(appliance_id, planned_start)`. Store actual start and end canonically and compare their instants. In one transaction, insert under the unique key or read the existing row on conflict. Compare status, actual start/end instants and actual cost for a done run. A missed run has no actual values to compare. A retry with the same outcome returns the existing ID and payload. A differing outcome leaves the first row intact. The database constraint arbitrates concurrent submissions.

**Historical baseline.** Match a completed run to immutable plan slots by appliance ID and canonical planned start. Select the earliest plan by generation instant, then lowest plan ID. Recover its estimated peak baseline by adding stored `cost_cents` and `saving_cents`. Select completed runs by the Auckland month of actual start. Sum actual and baseline cents for matched runs only, retain signed savings, and report total completed runs and the count without a match.

For an existing DB, derive stored slot starts from the saved date and interval before requiring the field. Canonicalize existing run keys before enforcing uniqueness. If historical values are invalid or existing retries would collide, fail the migration without discarding records. Verify migration over populated fixtures and seed repeatability.

## API

**FR-001, FR-002, FR-005, FR-006, FR-007, FR-008, FR-011**

Update `apps/api/openapi.yaml` first to spell out these behaviors using existing request and response shapes. The health endpoint and response remain the setup baseline.

- **Appliances.** Enforce half-hour fields and the position of `24:00`, exact power increments, duration, ordered availability, and defaults on creation. Document which rows are listed and which rows can be edited or deleted. Return `404` for unknown and deleted IDs on edit and delete. Keep `deleted_at` internal.
- **Plan.** Validate the calendar date for GET and refresh. Build with current active appliances and selected source snapshots. Return exactly one result per active appliance using the engine’s winner or rejection reason. Document refresh, fallback and stale semantics. Save dated predictions as immutable snapshots before returning recommendations.
- **Runs.** Use `applianceId` and the instant represented by `plannedStart` as the request key. Validate Auckland offsets against the timestamp’s represented instant and check actual end by elapsed time. Return `201` and the original Run body for a matching retry, `400` with code `RUN_OUTCOME_CONFLICT` for a different outcome on the same key, and `404` for an unknown appliance ID. Accept retained historical appliance IDs. Use the existing Error shape.
- **Savings.** Document the earliest-slot rule, matched-run totals, unmatched count, and zero-month behavior. Reject invalid months. Calculate using saved prices as reflected in the original slot’s cost and savings, so refreshes and later appliance edits preserve prior baselines.

Test each operation through Fastify injection and provider doubles. Exercise the two distinct instants of an Auckland repeated wall time and concurrent retries against a real temporary SQLite database.

## GUI

**FR-004, FR-011, FR-012**

Build appliance editing, tomorrow’s Auckland timeline, done/missed entry, and month savings. Show slot start/end, signed amounts, and the API’s recommendation explanation, including net zero due to offsetting tariffs when applicable. Show stale status, unschedulable reasons, a distinct no-active-appliances state, and a distinct API error state. Show confirmations and validation or request errors for appliance and run forms. Display signed monthly savings and the number of completed runs without a baseline. Verify using Playwright on the same-origin API path.

## Requirement coverage

| Requirement | Plan sections | Implementation tasks |
| --- | --- | --- |
| FR-001 Appliance validation | API | A3, C3, D1 |
| FR-002 Plan coverage | Engine, DB, API | A3, B2, C2, C3, D1 |
| FR-003 Cost and estimated savings | Engine | B2 |
| FR-004 Solar ranking and explanation | Engine, GUI | B2, D1 |
| FR-005 Refresh and fallback | Providers, DB, API | A3, C1, C2, D1 |
| FR-006 Run recording | DB, API | A3, C1, C4, D1 |
| FR-007 Monthly savings | DB, API, GUI | A3, C1, C5, D1 |
| FR-008 Auckland calendar | Engine, DB, API | A3, B1, C1, C2, C4 |
| FR-009 Constraints and missing inputs | Engine | B2 |
| FR-010 Deterministic ranking | Engine | B2 |
| FR-011 Appliance lifecycle | DB, API, GUI | A3, C1, C3, C4, D1 |
| FR-012 User-visible states | GUI | D1 |

A1–A2 provide the verified workspace, health route, and offline seed. E1 verifies all rows during converge.
