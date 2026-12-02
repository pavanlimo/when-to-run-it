# ADR-001 — SQLite and price adapter

Accepted for Feature 001.

A single-household app on a MacBook Air can keep its records in one SQLite file. Use Drizzle migrations and the libSQL local SQLite driver so local setup needs no database server. Keep foreign keys enabled and persist historical plans and actual runs independently.

Expose electricity prices through an injected PriceProvider. The deterministic mock supports offline development. An EMI adapter can later translate market region, timezone, and tariff units into the same contract without changing the engine. Provider cache rows retain source and fetch time. A blocked refresh leaves the prior snapshot available for that date.

A standard local date contains interval indices 0–47. The calendar also supports 46 or 50 intervals on Auckland DST transition dates, so the schema permits indices up to 49 and the calendar enforces each date’s actual limit.
