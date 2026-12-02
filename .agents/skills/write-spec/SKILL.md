---
name: write-spec
description: Author or update a When To Run It feature spec before changing implementation.
---

1. Read AGENTS.md and the existing feature documents. Use specs/NNN-feature/ for spec.md, plan.md, tasks.md, and checklists/.
2. Write independent user stories, observable outcomes, explicit exclusions, and numbered EARS requirements. Make Auckland time, DST, cents, and failure behavior explicit where relevant.
3. Resolve ambiguities during clarify. Add architecture and I/O boundaries to plan.md, review requirement quality with the checklist, and write ordered TDD tasks with acceptance criteria and verification commands.
4. Analyze consistency across spec, plan, tasks, OpenAPI, and migrations before implementation. Update the relevant artifacts when behavior changes.
