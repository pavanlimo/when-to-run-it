# Requirements testability checklist — Core Planner

Purpose: Review testability, acceptance criteria, and edge-case coverage for Feature 001.

Created: 2026-12-02

Feature: [Core Planner spec](../spec.md)

Check each item after reviewing the cited requirements and scenarios. A checked item records approval of the written requirements. Implementation verification is tracked in [tasks.md](../tasks.md).

## Testability and acceptance criteria

- [x] CHK001 Is every numbered requirement mapped to a scenario with observable inputs and outcomes? [FR-001–FR-012, AC-01–AC-14]
  AC-01–AC-14 cover all 12 requirements. A3, B1–B2, C1–C5, and D1 cover implementation. E1 checks the final requirement-to-test mapping.
- [x] CHK002 Do the appliance criteria define valid values, defaults, invalid edits, and what stays visible after inactivation or deletion? [FR-001, FR-011, AC-01–AC-03]
  AC-01–AC-03 specify validation, defaults, and visibility. A3 and C3 cover the contract and the API.
- [x] CHK003 Do the planner criteria define slot fields, one outcome per active appliance, the default Auckland date, and distinct empty, stale, unschedulable, and API error states? [FR-002, FR-012, AC-04, AC-13]
  AC-04 and AC-13 specify response fields, per-appliance outcomes, and distinct UI states. C2 and D1 cover the API and browser.
- [x] CHK004 Are the run and savings criteria explicit about timestamp order, repeat submissions, historical baseline selection, month boundaries, and excluded amounts? [FR-006, FR-007, AC-11–AC-12]
  AC-11 and AC-12 cover elapsed time, retries, baseline selection, month boundaries, and exclusions. C4 and C5 cover persistence and savings.
- [x] CHK005 Are confirmation and failure outcomes specified for household members submitting appliances and run outcomes? [FR-012, AC-14]
  AC-14 defines confirmation and error outcomes for both forms. D1 covers them in the browser.

## Boundary and failure coverage

- [x] CHK006 Are exact fit, impossible deadlines, adjacent shared-circuit windows, and deterministic ordering defined? [FR-009, FR-010, AC-05]
  AC-05 defines exact fit, impossible deadlines, touching windows, and reservation order. B2 covers ranking and scheduling.
- [x] CHK007 Are missing price and weather reasons ordered, with zero readings distinguished from absent readings? [FR-009, AC-06]
  AC-06 defines missing-price precedence, missing weather, and zero-valued readings. B2 and C2 cover engine and plan outcomes.
- [x] CHK008 Are signed rounding, sub-cent amounts, zero-priced blocks, tariff cancellation, the solar threshold, and score ties specified? [FR-003, FR-004, FR-010, AC-07–AC-08]
  AC-07 and AC-08 define signed rounding, zero and offsetting tariffs, solar thresholds, penalties, and ties. B2 covers the calculations and D1 covers how they are shown.
- [x] CHK009 Are same-date cache fallback, partial data, cold-cache failure, one or both providers failing, and stale status recovery specified? [FR-005, AC-09]
  AC-09 requires same-date fallback, retaining usable partial data after a failed refresh, and clearing stale status on recovery. C2 covers those paths.
- [x] CHK010 Do the requirements distinguish spring-forward, fall-back, skipped and repeated boundaries, and midnight? [FR-008, AC-10]
  AC-10 specifies 46-, 48-, and 50-block days, skipped and repeated boundaries, and midnight. B1 covers the calendar and C2 covers its use in plans.

## Consistency checks for analysis

- [x] CHK011 Can the contract and storage design represent a deleted appliance separately from one that is temporarily inactive? [FR-011]
  AC-03 defines the visible distinction and retained history. The plan uses a separate deletion timestamp. A3, C1, and C3 cover the contract, migration, and API behavior.
- [x] CHK012 Do the contract and persistence plan specify the run retry key, the behavior of conflicting submissions, and baseline lookup across saved plans? [FR-006, FR-007]
  AC-11 and AC-12 define retries, conflicts, and historical savings. The plan specifies the unique run key and earliest-slot lookup. A3, C1, C4, and C5 cover contract and persistence changes.
