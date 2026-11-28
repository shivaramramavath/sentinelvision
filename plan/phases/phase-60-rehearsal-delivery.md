# Phase 60: Full rehearsal, demo and delivery

**Part 10: Evaluation and delivery** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Prove the whole flow end to end and package everything for the report, paper and handover.

## Ready when (definition of ready)
- Phases 57 and 59 done

## Architecture delta (what this phase changes in the system)
- Adds the rehearsal and delivery tooling.

## Features delivered
- Scripted end-to-end run, demo plan, paper tables generated from results.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- CLI: `scripts/rehearsal/run.ts`, `scripts/export-paper-tables.ts`.

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
scripts/rehearsal/{run,steps}.ts  scripts/export-paper-tables.ts  docs/DEMO.md
```

## Task summary (each task ends with one commit)
1. Scripted end-to-end rehearsal on staging: register, approve a phone, stream, create a case with real photos, walk past cameras, receive alerts, review, confirm, view the journey, export a report, verify the ledger; record each step with timings.
   - Commit: `test(e2e): full rehearsal`
2. Demo script and a short screen recording plan covering the best path and one failure case.
   - Commit: `docs: demo plan`
3. Export measured tables and figures from TESTING.md for the final report and conference paper (fill only measured values; keep the [TBD] marker for anything unmeasured).
   - Commit: `docs: report and paper artifacts`
4. Limitations and ethics section written from what was actually observed.
   - Commit: `docs: limitations from evidence`
5. Final docs audit: compare CODEMAP, API, DATA_MODEL, EVENTS and FEATURES against the code and fix drift; tick all of PROGRESS.
   - Commit: `docs: final audit`
6. Handover pack: runbook, credentials checklist, how to add a camera, a case and a user.
   - Commit: `docs: handover pack`

## Detailed instructions (do these in order)
**Task 1: Rehearsal**
1. Script every step with expected and actual timing and run it on staging. Commit.

**Task 2: Demo**
1. Prepare the demo script and capture plan. Commit.

**Task 3: Paper artifacts**
1. Generate tables from TESTING.md results by script; leave `[TBD]` where unmeasured. Commit.

**Task 4: Limitations**
1. Write them from observed behaviour. Commit.

**Task 5: Final audit**
1. Compare docs with code and fix drift; tick PROGRESS. Commit.

**Task 6: Handover**
1. Write the handover pack and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `RehearsalStep`. Base classes: `BaseRehearsalStep`. Polymorphism: runner executes steps uniformly.

## Database responsibility (which store and why)
No new data.

## Implementation notes
- The rehearsal is a script plus a checklist with timestamps; failures are recorded, not hidden.
- Paper tables are generated from `TESTING.md` results (script), so numbers cannot be typed by hand.

## Data schema
None.

## Types and contracts
```ts
export interface RehearsalStep { id: string; action: string; expected: string; actualMs?: number; ok?: boolean; evidence?: string }
```

## Server changes
- `scripts/rehearsal/{run.ts,steps.ts}` (Playwright plus API calls), `scripts/export-paper-tables.ts`.

## Client changes
None.

## UI specification
Demo flow screens to capture (list in `docs/DEMO.md`): Command Center, add camera on map, phone stream, case with enrolled references, new sighting alert, review confirm, journey, report, audit verify.

## SOLID and design patterns
- Command (each step is an object), Template Method (runner), SRP.

## Acceptance criteria (all must be shown with real output)
- the rehearsal passes unattended
- docs match the code
- every number in the report traces to a recorded run

## Rollback
not applicable

## Docs to update
all docs

## Do NOT
invent results to fill tables

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
