# Phase 45: Review and feedback loop

**Part 7: Review and results** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Humans confirm or reject every candidate; each decision improves the system.

## Ready when (definition of ready)
- Phases 15, 40, 42, 43 done

## Updated in this version (latest decisions)
- Review now acts on sightings: the queue holds items the system is unsure about (needs-human) plus a spot-check queue for a sample of auto-verified ones.
- Only human-confirmed sightings promote references; auto-verified sightings never do (prevents reference poisoning).
- A side-by-side compare view (reference vs sighting, sighting vs previous sighting) with ML similarity numbers.
- Humans can override any automatic decision.

## Architecture delta (what this phase changes in the system)
- Adds reviews and feedback modules with commands and background feedback jobs.

## Features delivered
- Confirm, reject, second approval, hard negatives, promotion, calibration labels, queue with claims.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /candidates/:id/{confirm,reject,approve,claim}`. Queue: `feedback`. Socket: `candidate.updated`, `review.completed`. Web: `/review`, `/review/[candidateId]` (and quick-view modal).

- API: `POST /sightings/:id/{confirm,reject,approve}`, `GET /sightings/needs-human`, `GET /sightings/spot-checks`, `POST /compare` (proxy to ML). Candidate decision routes remain for candidates that are not yet merged.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `reviews`, `calibration_labels`, new `reference_images` (promoted). Redis `reviewclaim:{id}`. Pinecone `hardneg`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/reviews/
  domain/          entities/{review.entity.ts}  value-objects/  events/  interfaces/{review-repository.interface.ts}  enums/
  application/     use-cases/{confirm-sighting.use-case.ts,reject-sighting.use-case.ts,approve-sighting.use-case.ts,claim-review.use-case.ts}  services/  dto/  mappers/{review.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{review.repository.ts}  schemas/{review.schema.ts}  cache/{reviews-object-cache.service,reviews-list-cache.service,reviews-cache.keys,reviews-cache.module}.ts  messaging/{publishers/reviews.publisher.ts,contracts/}  reviews-queue.module.ts
                   websocket/{reviews.gateway,reviews.socket.service,reviews.socket.publisher,reviews.socket.events,reviews.socket.module}.ts
  presentation/    controllers/{reviews.controller.ts}  guards/  decorators/  dto/
  reviews.module.ts  reviews.tokens.ts

backend/modules/feedback/
  domain/          entities/{calibration-label.entity.ts}  value-objects/  events/  interfaces/{calibration-label-repository.interface.ts}  enums/
  application/     use-cases/{process-hard-negative.use-case.ts,process-promotion.use-case.ts}  services/  dto/  mappers/{calibration-label.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{calibration-label.repository.ts}  schemas/{calibration-label.schema.ts}  cache/{feedback-object-cache.service,feedback-list-cache.service,feedback-cache.keys,feedback-cache.module}.ts  messaging/{publishers/feedback.publisher.ts,processors/{feedback.processor.ts},contracts/}  feedback-queue.module.ts
  presentation/    controllers/{feedback.controller.ts}  guards/  decorators/  dto/
  feedback.module.ts  feedback.tokens.ts
frontend/src/app/(dashboard)/review/{page,[candidateId]/page,@modal/(.)[candidateId]/page,@modal/default}.tsx  frontend/src/features/reviews/components/*
```

## Task summary (each task ends with one commit)
1. Review schema and Command-pattern ConfirmCandidateCommand and RejectCandidateCommand with audit entries; POST /candidates/:id/reject and /confirm.
   - Commit: `feat(reviews): review commands`
2. Four-eyes: critical cases move to awaiting_second_approval; POST /candidates/:id/approve by a different user with candidates:approve finalises it through FourEyesGuard.
   - Commit: `feat(reviews): second approval`
3. Hard-negative job: embed the rejected crop (Re-ID), upsert to hardneg namespace, store a negative calibration label with the feature snapshot, publish a Redis message so ML caches refresh.
   - Commit: `feat(feedback): hard negative job`
4. Promotion job: only a human-confirmed sighting promotes its crop; enroll it as a reference with source promoted, add a positive calibration label (source human_confirmed or spot_check), update lastsighting and emit SightingConfirmed. Auto-verified sightings never promote.
   - Commit: `feat(feedback): human-only promotion job`
5. Realtime candidate.updated and review.completed; /review queue sorted by band then time, with claim indicator.
   - Commit: `feat(web): review queue and realtime`
6. Review screens: the needs-human queue and spot-check queue, and the detail view with the compare panel (reference vs sighting and sighting vs previous sighting with face and Re-ID similarity), reason chips, decision bar, shortcuts and an intercepting quick view.
   - Commit: `feat(web): verify screens and compare view`

## Detailed instructions (do these in order)
**Task 1: Commands**
1. `BaseReviewCommand` (validate status, permission, record audit, emit event) with abstract `apply`. Implement Confirm, Reject, Approve. Commit.

**Task 2: Four-eyes**
1. For critical cases Confirm sets `awaiting_second_approval`; Approve passes `FourEyesGuard` and finalises. Commit.

**Task 3: Hard-negative job**
1. `FeedbackProcessor` handles `hard_negative`: embed, upsert to `hardneg`, create a negative `CalibrationLabel`, publish `hardneg:invalidate`. Commit.

**Task 4: Promotion job**
1. `promotion` handler downloads the crop, calls enroll with `source=promoted`, creates a `ReferenceImage`, adds a positive label, updates `lastsighting`, emits `CandidateConfirmed`. Commit.

**Task 5: Realtime and queue page**
1. Emit `candidate.updated`, `review.completed`; build the queue with claim indicator. Commit.

**Task 6: Review detail and modal**
1. Build the detail page, decision bar and shortcuts. Add an intercepting route `review/@modal/(.)[candidateId]` for quick view from lists, with the full page at `review/[candidateId]`; add `default.tsx`. Commit and report.

**Additions for sightings**
1. Commands operate on sightings: `ConfirmSightingCommand` sets `confirmed` (method `human`), `RejectSightingCommand` sets `rejected`, removes it from the route, deletes its trail vectors and creates the hard negative and negative label, `ApproveSightingCommand` is the second approval on critical cases.
2. Overriding an `ml_verified` sighting counts toward the override-rate metric used by the auto-pause (phase 42c).
3. A spot-check result writes a gold label with source `spot_check` (confirm or reject).
4. After any decision emit `ReviewCompleted` so the verification module re-evaluates neighbouring sightings.
5. Compare view calls `POST /compare` (ML) with the two sighting ids; show the numbers and the note, and a warning when the gap exceeds the clothing window.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ReviewCommand`, `IFeedbackHandler`. Base classes: `BaseReviewCommand`, `BaseProcessor`. Extends: three commands extend the base. Abstract: `apply`. Overridden: `apply`.
- Injected: candidate service, audit, queue. Polymorphism: controller executes any command; processor dispatches handlers by job type.
- Inheritance: commands share a fixed validation and audit skeleton.
- **Layers and kit:** Review and Feedback follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: reviews, labels, reference images, candidates. Pinecone: `hardneg` and promoted vectors. Redis: claims, pub/sub, queue.

## Frontend rendering and component boundaries
- Queue and detail are server shells with client islands (decision bar, viewer). Intercepting route for quick view; slot files page, loading, error, default.

## Implementation notes
- Review lock: soft claim in Redis `reviewclaim:{candidateId}` (userId, TTL 120 s) to avoid duplicate work; it never blocks a different reviewer who explicitly overrides.
- Commands are the only entry point that changes candidate status. Each command: validate state, permission, write status, record audit, emit domain event.
- Promotion and hard-negative work happen in the `feedback` queue, not in the request.

## Data schema
```ts
@Schema({ timestamps: true })
export class Review { @Prop({ index: true }) candidateId: string; @Prop() reviewerId: string; @Prop({ enum: ['confirmed','rejected'] }) decision: string; @Prop() note?: string; @Prop() secondApproverId?: string }
@Schema({ timestamps: true })
export class CalibrationLabel { @Prop() caseId: string; @Prop() candidateId: string; @Prop({ type: Object }) features: Record<string, number>; @Prop({ enum: [0, 1] }) label: number; @Prop() source: string }
```

## Types and contracts
```ts
export class RejectCandidateDto { @IsOptional() @IsString() @MaxLength(500) note?: string }
export class ConfirmCandidateDto { @IsOptional() @IsString() @MaxLength(500) note?: string }
export class ApproveCandidateDto { @IsOptional() @IsString() note?: string }
export interface ReviewCommand { execute(ctx: ReviewContext): Promise<CandidateDto> }
export interface ReviewContext { candidateId: Id; actor: UserContext; note?: string }
export interface FeedbackJob { type: 'hard_negative' | 'promotion'; candidateId: Id }
```

## Server changes
- `reviews/{reviews.module,controller,service,commands/{confirm,reject,approve}.command.ts,review-claim.service}.ts`, `feedback/{feedback.processor,hard-negative.handler,promotion.handler,calibration-label.repository}.ts`; routes `POST /candidates/:id/{confirm,reject,approve}`, `POST /candidates/:id/claim`.

## Client changes
- `app/(dashboard)/review/{page,[candidateId]/page}.tsx`, `frontend/src/features/reviews/components/{review-queue,review-queue-item,review-panel,reference-strip,sighting-viewer,decision-bar,reject-dialog,second-approval-banner}.tsx`, hooks `useReviewQueue`, `useReviewActions`, `useReviewShortcuts`.

## UI specification
- Queue page: left list (sorted by band then time) with filters; desktop shows split view (list 360px, detail panel right); mobile shows list then full-screen detail.
- Detail panel top to bottom: header (case name and number, camera, time, band badge, label "Possible match"), two columns (Reference strip with up to 4 signed thumbnails; Sighting viewer with crop and context frame and a toggle for the box), "Why this was flagged" (1-3 bullet lines from `explanationText`), decision bar fixed at the bottom.
- Decision bar: `Reject` (outline) left, `Confirm` (solid black) right; keyboard `R` and `C`; for critical cases Confirm reads "Confirm (needs second approval)". Reject dialog asks for an optional note (required for critical cases).
- Second approval banner for the approver: "Awaiting your approval; requested by {name}" with Approve and Decline.
- After a decision the next item opens automatically with a toast and Undo for 5 s (undo only before the feedback job starts; otherwise disabled).

- Needs-human item: coral 'Needs your decision', reason chips, buttons Confirm and Reject; spot-check item: neutral 'Spot check' label with the same buttons.
- Compare panel: two image columns with labels (Reference / New sighting, or Previous / New), similarity values as plain words and numbers, and the note.

## SOLID and design patterns
- Command (confirm, reject, approve), Guard (`FourEyesGuard`), Observer (events to realtime, journey, feedback), Template Method (feedback processor with two handlers), State (candidate status transitions), SRP.

## Acceptance criteria (all must be shown with real output)
- rejecting a real look-alike suppresses or penalises it in later real footage
- confirming promotes the crop with vectors in Pinecone
- a critical case cannot be finalised by the same person
- every action is in the ledger
- review page LCP under 2.5 s
- an auto-verified sighting never creates a reference
- confirming a spot-checked sighting writes a gold label
- rejecting any sighting removes it from the route and its vectors
- overriding auto-verified sightings raises the override-rate metric

## Rollback
revert jobs; decisions stay recorded

## Docs to update
API, DATA_MODEL, EVENTS, DATA_FLOW (flow D), SECURITY, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
retrain automatically

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
