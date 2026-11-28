# Phase 42c: Verification policy, readiness gate and re-evaluation

**Part 7: Review and results** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Verification is automatic when the evidence is confident and falls back to a human when there is any doubt, with a readiness gate, kill switches and automatic pausing.

## Ready when (definition of ready)
- Phases 39, 40b and 42b done
- the target precision agreed with the user (drift monitoring from phase 51b and the review queue from phase 45 arrive later
- until then auto-verification stays paused)

## New phase in this version
- This phase was added to implement the latest decisions (multi-day route, automated verification, stored sighting images, self-learning).

## Architecture delta (what this phase changes in the system)
- Adds the verification module (policy, readiness gate, auto-pause, re-evaluation, spot checks) that decides automatically or asks a human.

## Features delivered
- Auto-verification on by default per case, reason codes, pause banner, re-evaluation, spot-check queue, escalation.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET/PATCH /admin/verification/settings`, `GET /verification/status`, `GET /sightings/spot-checks`, `PATCH /cases/:id/auto-verify`, `PATCH /cameras/:id/auto-verify`. Socket: `sighting.trail.changed`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `verification_settings`; `cases.autoVerify`, `cameras.autoVerifyEnabled`, decision record in `sightings.decision`. Redis `verif:paused`, `verif:overrides`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/verification/
  domain/          entities/{verification-settings.entity.ts}  value-objects/  events/  interfaces/{verification-settings-repository.interface.ts}  enums/
  application/     use-cases/{decide-verification.use-case.ts,reevaluate-trail.use-case.ts,sample-spot-checks.use-case.ts,update-verification-settings.use-case.ts,get-verification-status.use-case.ts}  services/  dto/  mappers/{verification-settings.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{verification-settings.repository.ts}  schemas/{verification-settings.schema.ts}  cache/{verification-object-cache.service,verification-list-cache.service,verification-cache.keys,verification-cache.module}.ts  messaging/{publishers/verification.publisher.ts,contracts/}  verification-queue.module.ts
  presentation/    controllers/{verification.controller.ts}  guards/  decorators/  dto/
  verification.module.ts  verification.tokens.ts
  (application/services/{verification.policy,readiness.gate,auto-pause}.ts)
frontend/src/features/verification/components/{auto-verify-toggle,paused-banner,reason-chips}.tsx
```

## Task summary (each task ends with one commit)
1. Create the verification module with settings (global switch, per-case autoVerify default on, per-camera override, thresholds, spot-check percentage, segment gap) and the IVerificationPolicy contract.
   - Commit: `feat(verification): module and settings`
2. Implement DefaultVerificationPolicy (Strategy) returning AUTO_ACCEPT, NEEDS_HUMAN or DISCARD with reason codes, using the ML evidence and business state; face and Re-ID must agree, or a very strong face-only match is used when the body cannot help.
   - Commit: `feat(verification): decision policy`
3. Implement the readiness gate (calibrated artifact active, measured precision lower bound meets the target, no drift alert, model not stale, consent valid, camera past warm-up) and automatic pausing when humans overturn too many auto-accepts; each pause states its reason.
   - Commit: `feat(verification): readiness gate and auto pause`
4. Apply decisions: AUTO_ACCEPT makes the sighting ml_verified and sends an informational alert; NEEDS_HUMAN keeps it unverified and sends an action-required alert; on critical cases an auto-accept never counts as a confirmation and never promotes a reference; every decision stores a decision record.
   - Commit: `feat(verification): apply and record decisions`
5. Implement re-evaluation: a late or out-of-order sighting, a confirmation or a rejection re-runs the policy for neighbouring sightings, demotes contradictions to needs-human and emits one debounced trail-changed event.
   - Commit: `feat(verification): re-evaluation`
6. Implement spot-check sampling (a configurable share of ml_verified sightings is queued for a human check) and the reminder and escalation schedule for unanswered needs-human items.
   - Commit: `feat(verification): spot checks and escalation`

## Detailed instructions (do these in order)
**Task 1: Module and settings**
1. Create the module kit files and the `VerificationSettings` singleton document with defaults; migration creates the document if missing (configuration, not sample data).
2. Add `Case.autoVerify` (default true) and `Camera.autoVerifyEnabled` (default true) with migrations; routes to toggle (permission `verification:manage`, audited). Commit.

**Task 2: Policy**
1. `DefaultVerificationPolicy.decide(input)` evaluates in order: discard below the alert threshold; collect doubt reasons; if none and the auto rules hold return AUTO_ACCEPT.
2. Auto rules: (face probability above `auto` and Re-ID agreement with a trusted body, or face-only above `faceOnlyStrict` when the body is untrusted or occluded) and at least 2 independent frames and margin above `margin` and plausible travel and no conflicts.
3. Return all reasons for NEEDS_HUMAN, not just the first. Unit test every reason code. Commit.

**Task 3: Readiness and pausing**
1. `ReadinessGate.check()` verifies: active artifact has `precisionLowerBound >= target` in its metrics, no drift alert flag in Redis, artifact age under limit, consent valid (from the consent module), camera not warming up.
2. `AutoPauseService` tracks the override rate over the last N auto-accepted sightings (Redis list); when above the limit set `verif:paused` with a reason and notify admins; resume only after an admin action. Commit.

**Task 4: Apply**
1. `VerificationService.handle(candidate)` merges into a sighting (phase 42b), runs readiness then policy, writes the decision record and status.
2. AUTO_ACCEPT: status `ml_verified`, informational alert. NEEDS_HUMAN: status `unverified`, action-required alert.
3. On critical cases never set `confirmed` and never trigger promotion. Commit.

**Task 5: Re-evaluation**
1. On `SightingChanged`, `ReviewCompleted` or a late candidate, load neighbouring sightings (within the segment gap) and re-run the policy against the updated trail.
2. Demote contradictions to `unverified` with `CONFLICTING_SIGHTING`, then emit one `sighting.trail.changed` event through a debounced job so the UI does not flicker. Commit.

**Task 6: Spot checks and escalation**
1. When a sighting becomes `ml_verified`, flag `spotCheck` with probability `spotCheckRate` (use a seeded RNG for reproducibility in tests).
2. Reminder schedule for needs-human items: remind reviewers after 10 minutes, escalate to the investigator after 30 minutes (settings). Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IVerificationPolicy`, `IReadinessGate`, `IAutoPauseService`. Base classes: `BaseService`, `BaseEventHandler`, `BaseRepository`, `BaseProcessor`.
- Extends/implements: `DefaultVerificationPolicy implements IVerificationPolicy`; listeners extend `BaseEventHandler`.
- Injected: settings, consent, model versions, sightings, alerts, cache. Abstract: `handle` in listeners. Polymorphism: alternative policies per jurisdiction or per case type.
- Inheritance vs composition: policy and gate are composed strategies; listeners inherit event-handler lifecycle.
- **Layers and kit:** Verification follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: settings, decisions inside sightings, case and camera flags. Redis: paused state, override window, debounce keys. Pinecone: none (ML supplies evidence).

## Frontend rendering and component boundaries
- Case header toggle and paused banner are client islands inside the case layout; admin settings is a server shell with a client form. Files: `loading.tsx`, `error.tsx`.

## Implementation notes
- ML provides evidence only. Business state (switches, per-case flag, consent, previous sightings, readiness) lives here.
- Reason codes (stable strings): `BODY_ONLY`, `FACE_REID_DISAGREE`, `BELOW_AUTO_THRESHOLD`, `IMPOSSIBLE_TRAVEL`, `BORDERLINE_TRAVEL`, `NEW_DAY_NO_FACE`, `MULTIPLE_CASES`, `NEAR_HARD_NEGATIVE`, `LOW_QUALITY`, `CAMERA_WARMING_UP`, `DRIFT_ALERT`, `CONFLICTING_SIGHTING`, `CRITICAL_CASE_REQUIRES_HUMAN`, `AUTO_PAUSED`.
- Never auto-accept after a timeout. Unanswered items stay tentative.
- Readiness uses the measured precision lower bound stored with the active artifact; if absent the gate stays closed.
- Dependency order: drift monitoring (phase 51b) and the review screens (phase 45) are built later. Until the drift signal exists the readiness gate reports `DRIFT_MONITORING_UNAVAILABLE` and auto-verification stays paused, so every sighting goes to a human. This is intentional and safe.

## Data schema
```ts
@Schema({ timestamps: true })
export class VerificationSettings { @Prop({ default: true }) globalEnabled: boolean; @Prop({ default: 0.1 }) spotCheckRate: number;
  @Prop({ type: Object }) thresholds: { auto: number; faceOnlyStrict: number; margin: number }; @Prop({ default: 6 }) segmentGapHours: number;
  @Prop({ default: 5 }) dwellMergeMinutes: number; @Prop({ default: 0.15 }) overrideRateLimit: number; @Prop({ default: 50 }) overrideWindow: number }
```
`Case.autoVerify` (default true) and `Camera.autoVerifyEnabled` (default true). Redis `verif:paused` (reason JSON), `verif:overrides:{window}`.

## Types and contracts
```ts
export type VerificationOutcome = 'AUTO_ACCEPT' | 'NEEDS_HUMAN' | 'DISCARD';
export interface VerificationResult { outcome: VerificationOutcome; reasons: string[]; method: 'auto'; policyVersion: string }
export interface IVerificationPolicy { decide(input: VerificationInput): VerificationResult }
export interface IReadinessGate { check(): Promise<{ ready: boolean; reason?: string }> }
export interface VerificationInput { candidate: CandidateDto; evidence: VerificationEvidence; caseState: CaseSummary; previous?: SightingDto; camera: CameraSummary; settings: VerificationSettings }
```

## Server changes
- `modules/verification/{contracts,entities/verification-settings.schema.ts,repositories,cache,publishers/verification.publisher.ts,listeners/{candidate-created,review-completed,sighting-changed}.listener.ts,policy/{verification.policy,reason-codes}.ts,readiness/readiness.gate.ts,services/{verification,reevaluation,spot-check}.service.ts,controllers}`.
- Routes: `GET/PATCH /admin/verification/settings`, `GET /verification/status`, `GET /sightings/spot-checks`, `PATCH /cases/:id/auto-verify`, `PATCH /cameras/:id/auto-verify`.

## Client changes
`frontend/src/features/verification/components/{auto-verify-toggle,paused-banner,reason-chips}.tsx`, admin settings form.

## UI specification
- Case header toggle "Auto-verification: On" with a tooltip; when paused a banner "Auto-verification paused: {reason}. All sightings need a check."
- Reason chips on needs-check items in plain words ("Only the body matched", "Travel time too short").

## SOLID and design patterns
- Strategy (`IVerificationPolicy`, `IReadinessGate`), Observer (listeners), Command (settings changes audited), State (sighting status), SRP (policy vs readiness vs re-evaluation).

## Acceptance criteria (all must be shown with real output)
- a confident multi-camera walk is auto-verified without a human
- each doubt case (body only, disagreement, impossible travel, new day without a face, near a rejected look-alike, two cases for one track) goes to a human with the right reason code
- with auto-verification paused every sighting goes to a human and the UI says why
- a late sighting triggers one re-evaluation and no flicker
- spot checks and escalation fire on schedule

## Rollback
set the global switch off; all sightings go to humans

## Docs to update
ARCHITECTURE, DATA_MODEL, API, EVENTS, SECURITY, DECISIONS (ADR-009 updated), CODEMAP, FEATURES, TESTING, PROGRESS, CHANGELOG

## Do NOT
put verification logic in the ML service, auto-accept after a timeout, or promote references from auto-verified sightings

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
