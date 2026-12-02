# Feature 001 — Core Planner

Status: specified. Setup delivers the contract, offline skeleton, and engine acceptance tests.

## User stories

1. As a household member, I can add an appliance with its power, run duration, availability, and circuit constraint so the planner knows when it can run.
2. As a household member, I can see tomorrow’s timeline with recommended start and finish, estimated cost, savings against peak pricing, and why each slot was recommended. I can see a reason for each active appliance the planner could not schedule.
3. As a household member, I can mark a planned run as done with its actual start, end, and cost, or mark it as missed, while keeping the original recommendation.
4. As a household member, I can see the month’s savings from recorded actual runs against the same peak-price baseline.

## Out of scope

Authentication, multiple households, smart plug control, real-time automation, payments, and push notifications.

## EARS requirements

- **FR-001.** When an appliance is created or updated, the system shall reject power at or below zero, duration below 30 minutes or not a multiple of 30, or an earliest time equal to or later than latest.
- **FR-002.** When the system plans a local date, it shall return exactly one recommended slot or one explicit unschedulable reason for each active appliance.
- **FR-003.** When the engine evaluates a candidate, it shall calculate the cost as the sum of `price_cents_per_kwh × power_kw × 0.5` across its 30-minute blocks and round once to integer cents, with halves rounded away from zero. Energy is represented to three decimal places at boundaries. A nonzero tariff with a positive sub-cent total is displayed as at least 1 cent.
- **FR-004.** When solar irradiance exceeds 400 W/m², the engine shall apply the solar bonus to ranking. The bonus shall leave cost unchanged. A displayed zero cost requires a zero tariff in every block.
- **FR-005.** If an external source fails, the API shall use its last cached snapshot for the requested date when available and return `stale: true`. If there is no usable snapshot, the API shall still return a plan response and report missing inputs for affected appliances. It shall preserve fresh data supplied by the other source.
- **FR-006.** When a run is marked done, the API shall store actual start, actual end, and actual cost in the runs table and preserve the predicted plan. A missed run has no actual values.
- **FR-007.** When savings are requested for a month, the API shall sum the peak-baseline cost less actual cost across completed runs whose actual start falls in that Auckland month. Runs without a baseline are counted separately.
- **FR-008.** When a local date has a DST transition, the planner shall use elapsed 30-minute blocks. It shall represent skipped clock times as absent and distinguish repeated times by their UTC offsets.

## Calculation engine

The pure engine receives active appliances, a dated interval calendar, indexed price and weather points (irradiance and temperature), and scoring constraints. A standard day has 48 intervals. The Auckland spring-forward and fall-back days have 46 and 50 respectively. Each interval carries offset-bearing start and end timestamps supplied by the caller.

Evaluate contiguous candidates in this order:

1. Keep windows within the local availability range, including its earliest start and latest finish.
2. Apply the optional must-finish-by deadline.
3. Exclude overlaps between appliances marked `sameCircuit: true`. Process appliances in ascending ID order and reserve the winning interval of each scheduled same-circuit appliance.
4. Exclude candidates with missing price or weather, in that order. If no candidate survives, report the first stage that eliminated all remaining candidates as `no-window`, `price-missing`, or `weather-missing`.

Return ranked candidates for each appliance. The API uses the best candidate. Rank by lowest `cost - (solarBonus × solarScore) + flexibilityPenalty`, then earliest elapsed interval. Solar score is the fraction of run blocks above 400 W/m². Flexibility penalty is a caller-supplied integer-cent value by start interval and defaults to zero. Integer or fixed-point arithmetic preserves ties. Savings against peak uses the day’s highest available tariff for the same total energy. Keep negative savings when actual cost exceeds the baseline.

For an ambiguous availability boundary, use the first occurrence for earliest and the last occurrence for latest or a must-finish-by deadline. For a boundary in a skipped hour, use the DST transition instant. Represent the API timeline with explicit numeric UTC offsets.
