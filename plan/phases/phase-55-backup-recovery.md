# Phase 55: Backups and disaster recovery

**Part 9: Operations and compliance** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Recover from data loss within known time limits.

## Ready when (definition of ready)
- Phase 54 done

## Architecture delta (what this phase changes in the system)
- Adds backup and recovery procedures and a resumable vector rebuild.

## Features delivered
- Restore drills, RPO and RTO, backup age on health page.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: backup status within `GET /health/ready` details (admin).

## Entities and data (Mongo, Redis, Pinecone, files)
- None new.

## Folder structure (files created or changed in this phase)
```text
backend/scripts/rebuild-vectors.ts  backend/scripts/ops/backup-check.ts  docs/RECOVERY.md
```

## Task summary (each task ends with one commit)
1. Enable Mongo Atlas backups and do a real restore drill into a scratch cluster.
   - Commit: `ops: mongo backup and restore drill`
2. Script that rebuilds Pinecone vectors from Mongo plus stored images, and prove it on a copy.
   - Commit: `ops: pinecone rebuild script`
3. Define what is safe to lose (Redis sessions, frames), Kafka retention expectations and secret backup procedure.
   - Commit: `docs: loss tolerance and secrets backup`
4. Write RPO and RTO targets, a recovery runbook, and rehearse a full recovery on a clean machine.
   - Commit: `docs: recovery runbook and rehearsal`

## Detailed instructions (do these in order)
**Task 1: Mongo backup and drill**
1. Enable Atlas backups, restore into a scratch cluster, record the time. Commit.

**Task 2: Vector rebuild**
1. Make `rebuild-vectors` resumable and idempotent; prove on a copy that results match. Commit.

**Task 3: Loss tolerance**
1. Document what may be lost (sessions, frames) and the secret backup procedure. Commit.

**Task 4: Recovery runbook**
1. State RPO and RTO and rehearse a full recovery with someone who did not write the runbook. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IRebuildStep`. Base classes: `BaseRebuildStep`. Polymorphism: steps run in sequence uniformly.

## Database responsibility (which store and why)
MongoDB snapshots, Pinecone rebuild from Mongo plus Cloudinary, Redis as disposable.

## Frontend rendering and component boundaries
- Health card on the admin page showing backup age (client island).

## Implementation notes
- Restore drills happen in scratch environments only. Record who ran the drill, timings and findings.
- Pinecone rebuild reads references from Mongo, fetches images from Cloudinary, re-enrolls via the ML service; throttle to the service's capacity.

## Data schema
None.

## Types and contracts
```ts
export interface RecoveryTarget { system: 'mongo' | 'pinecone' | 'cloudinary' | 'redis' | 'kafka'; rpoMinutes: number; rtoMinutes: number; method: string }
```

## Server changes
- `scripts/rebuild-vectors.ts` (idempotent, resumable), `ops/backup-check.ts` verifying the newest Atlas snapshot age.

## Client changes
- Admin health page shows "Last backup: 2 hours ago" and "Last restore drill: date".

## UI specification
- Health card with status dot and relative time; a warning chip when the backup is older than the RPO.

## SOLID and design patterns
- Command (rebuild script as resumable command), Adapter (vendor snapshot APIs), SRP.

## Acceptance criteria (all must be shown with real output)
- a timed restore meets the stated RTO
- rebuilt vectors return the same top matches as the originals
- the runbook was followed by someone who did not write it

## Rollback
not applicable; drills use scratch environments

## Docs to update
RUNBOOK, SECURITY, DECISIONS, TESTING, PROGRESS, CHANGELOG

## Do NOT
test restores on production data

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
