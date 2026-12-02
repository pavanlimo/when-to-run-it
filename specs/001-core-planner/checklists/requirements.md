# Core Planner requirements checklist

- [x] Each user story has an observable outcome.
- [x] Appliance validation, scoring, constraints, cache fallback, and run history are specified.
- [x] The contract distinguishes predicted slots, actual runs, and missing data.
- [x] Time, energy precision, and money rounding have explicit rules.
- [x] Generate the [testability checklist](testability.md) and address gaps in the spec.
- [x] Run `$speckit-analyze` before implementation. The installed skill found the partial-cache gap, now addressed in FR-005 and AC-09. All 12 requirements and 14 acceptance scenarios trace to the task plan.
