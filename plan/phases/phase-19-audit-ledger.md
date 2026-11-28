# Phase 19: Audit ledger (hash chain)

**Part 3: Auth and access** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A tamper-evident, append-only ledger with a verifier.

## Ready when (definition of ready)
- Phases 05, 13, 15 done

## Architecture delta (what this phase changes in the system)
- Adds the append-only hash-chained audit ledger with a serialised writer (a deliberate exception to the module kit: no list or object cache).

## Features delivered
- Record auth and later events, verify chain, search ledger.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /admin/audit`, `GET /admin/audit/verify`. Queue: `audit-write`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `audit_ledger`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/audit/
  domain/          entities/{audit-entry.entity.ts}  value-objects/  events/  interfaces/{audit-entry-repository.interface.ts}  enums/
  application/     use-cases/{record-audit.use-case.ts,verify-audit-chain.use-case.ts,search-audit.use-case.ts}  services/  dto/  mappers/{audit-entry.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{audit-entry.repository.ts}  schemas/{audit-entry.schema.ts}  cache/{audit-object-cache.service,audit-list-cache.service,audit-cache.keys,audit-cache.module}.ts  messaging/{publishers/audit.publisher.ts,processors/{audit.processor.ts},contracts/}  audit-queue.module.ts
  presentation/    controllers/{audit.controller.ts}  guards/  decorators/  dto/
  audit.module.ts  audit.tokens.ts
```

## Task summary (each task ends with one commit)
1. AuditEntry schema (seq unique, type, actorId, subjectType, subjectId, small payload, ts, prevHash, hash); the repository exposes no update or delete.
   - Commit: `feat(audit): ledger schema`
2. LedgerHasher computing SHA256(prevHash || canonical JSON || ts) with sorted keys and a fixed genesis hash.
   - Commit: `feat(audit): hash chain hasher`
3. AuditService.record() only enqueues to audit-write; the processor runs with concurrency 1, assigns seq, computes the hash and inserts, with a unique seq index preventing forks.
   - Commit: `feat(audit): serialized ledger writer`
4. AuditListener subscribing to auth and user domain events with no sensitive payloads; typed AuditEventType catalogue reused by later phases.
   - Commit: `feat(audit): listener and event catalogue`
5. AuditVerifier streaming the chain and reporting {ok, checked, firstBadSeq}; GET /admin/audit (filters, pagination) and GET /admin/audit/verify.
   - Commit: `feat(audit): verifier and endpoints`

## Detailed instructions (do these in order)
**Task 1: Schema and repository**
1. Create the `AuditEntry` schema and a migration with the four indexes. Define `IAuditRepository` with only `append`, `last`, `stream`, `search` and implement `AuditRepository` (it does not extend a base that offers update or delete).
2. Commit.

**Task 2: Hasher**
1. `LedgerHasher.hash(prevHash, entryFields)` builds the canonical JSON (recursively sorted keys, no whitespace) and returns `sha256(prevHash|json|ts)` in hex; genesis prevHash is 64 zeros.
2. Test determinism and key-order independence. Commit.

**Task 3: Writer**
1. `AuditService.record(input)` only enqueues to `audit-write`.
2. `AuditProcessor extends BaseProcessor` with concurrency 1: read last entry, compute `seq`, hash, insert. If the unique `seq` index rejects, retry. Commit.

**Task 4: Listener and catalogue**
1. `AuditListener` subscribes to auth and user events and records minimal payloads. Add `AuditEventType` as the single catalogue. Commit.

**Task 5: Verifier and endpoints**
1. `AuditVerifier` streams entries in order and checks seq continuity, prevHash and hash; returns `VerifyResult`.
2. Add the admin routes with permission `audit:read`. Test tampering by editing and deleting a row. Commit and report.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IAuditRepository`, `IAuditWriter`, `ILedgerHasher`. Base classes: `BaseProcessor` (queue). Implements: `AuditRepository`, `LedgerHasher`.
- Injected: repository, hasher, queue. Polymorphism: another hasher version can be introduced with a `hashVersion` field. Inheritance vs composition: the repository deliberately does not extend `BaseRepository`, because that exposes update and delete, which would violate append-only; this is why composition and a narrow interface are used here.

## Database responsibility (which store and why)
MongoDB: the ledger (authoritative, append-only, never purged). Redis: queue for serialised writes only.

## Implementation notes
- Canonical JSON: keys sorted recursively, no whitespace, dates as ISO strings. Hash input is exactly `prevHash + '|' + canonicalJson + '|' + ts`.
- Writer must be the only code path to the collection; enforce by exposing no `update/delete` in `IAuditRepository`.
- Payloads are small and non-sensitive: ids and enum values only.

## Data schema
```ts
@Schema({ timestamps: false })
export class AuditEntry {
  @Prop({ required: true, unique: true }) seq: number;
  @Prop({ required: true, index: true }) type: AuditEventType;
  @Prop() actorId?: string; @Prop() subjectType?: string; @Prop() subjectId?: string;
  @Prop({ type: Object, default: {} }) payload: Record<string, unknown>;
  @Prop({ required: true }) ts: Date;
  @Prop({ required: true }) prevHash: string; @Prop({ required: true }) hash: string;
}
// indexes: { seq: 1 } unique; { type: 1, ts: -1 }; { actorId: 1, ts: -1 }; { subjectType: 1, subjectId: 1, ts: -1 }
```

## Types and contracts
```ts
export enum AuditEventType { UserRegistered = 'user.registered', LoginSucceeded = 'auth.login.succeeded', LoginFailed = 'auth.login.failed', RefreshReuse = 'auth.refresh.reuse',
  RoleChanged = 'user.role.changed', CameraCreated = 'camera.created', CaseStatusChanged = 'case.status.changed', EvidenceAccessed = 'evidence.accessed' /* extend per phase */ }
export interface AuditRecordInput { type: AuditEventType; actorId?: Id; subjectType?: string; subjectId?: string; payload?: Record<string, unknown> }
export interface VerifyResult { ok: boolean; checked: number; firstBadSeq?: number; reason?: 'hash' | 'prev' | 'gap' }
export interface IAuditRepository { append(e: AuditEntry): Promise<void>; last(): Promise<AuditEntry | null>; stream(from?: number, to?: number): AsyncIterable<AuditEntry>; search(q: AuditQuery): Promise<Paginated<AuditEntry>> }
```

## Server changes
- `audit/{audit.module,audit.service,audit.processor,ledger.hasher,audit.verifier,audit.listener,audit.controller}.ts`; routes `GET /admin/audit`, `GET /admin/audit/verify`.

## Client changes
None yet (viewer in Phase 53).

## UI specification
None.

## SOLID and design patterns
- Observer (`AuditListener`), Repository (append-only interface, ISP), Template Method (processor), SRP (hasher, verifier, writer), OCP (new event types without touching the writer).

## Acceptance criteria (all must be shown with real output)
- 200 concurrent writes leave no gaps or forks
- editing or deleting a Mongo row is detected at the exact seq
- auth actions produce entries

## Rollback
revert code; keep the collection (append-only evidence)

## Docs to update
DATA_MODEL, SECURITY, EVENTS, API, CODEMAP, FEATURES, RUNBOOK (on verify failure), PROGRESS, CHANGELOG, TESTING

## Do NOT
add update or delete paths to the ledger

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
