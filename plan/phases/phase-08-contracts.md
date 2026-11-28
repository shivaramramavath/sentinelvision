# Phase 08: API and event contracts

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Web, API and ML cannot drift apart: typed API client and validated event schemas.

## Ready when (definition of ready)
- Phases 04, 06, 07 done

## Architecture delta (what this phase changes in the system)
- Adds contracts: OpenAPI export, generated web client, event JSON Schemas, validators on both sides, `BaseEventHandler`.

## Features delivered
- Typed client that cannot drift, validated events, versioning policy.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None.

## Entities and data (Mongo, Redis, Pinecone, files)
- Files: `contracts/openapi.json`, `contracts/events/*.v1.json`.

## Folder structure (files created or changed in this phase)
```text
contracts/openapi.json  contracts/events/{frames.raw,tracks.updated,matches.candidate,candidates.emitted,camera.events,audit.events}.v1.json
backend/scripts/export-openapi.ts  backend/libs/infrastructure/messaging/events/base-event.handler.ts  backend/libs/common/events/event-validator.ts
frontend/src/infrastructure/api/generated/schema.d.ts  frontend/src/lib/api/http.ts
ml-service/src/core/types/events.py
docs/CONTRACTS.md
```

## Task summary (each task ends with one commit)
1. Export the NestJS OpenAPI document to contracts/openapi.json with a script.
   - Commit: `feat(contracts): export openapi`
2. Generate a typed TypeScript client for the web app (openapi-typescript plus a thin typed fetch wrapper) with a script; CI fails if the generated files differ from committed ones.
   - Commit: `feat(web): generated api client`
3. JSON Schemas in contracts/events/ for frames.raw, tracks.updated, matches.candidate, candidates.emitted, camera.events, audit.events; every schema has schemaVersion and eventId.
   - Commit: `feat(contracts): event json schemas`
4. Validators: pydantic models in ML and ajv validators in Nest generated from or checked against the schemas.
   - Commit: `feat(contracts): event validators`
5. Contract tests: sample payloads round-trip through both validators in CI; breaking changes require a version bump.
   - Commit: `test(contracts): round-trip tests`
6. Versioning policy in docs/CONTRACTS.md (additive changes, deprecation window, consumer-first rollout).
   - Commit: `docs: contracts policy`

## Detailed instructions (do these in order)
**Task 1: Export OpenAPI**
1. Write `scripts/export-openapi.ts` that boots the Nest app without listening, builds the Swagger document and writes `contracts/openapi.json` with sorted keys.
2. Commit the generated file and add a script `contracts:export`.

**Task 2: Generated web client**
1. Install `openapi-typescript`. Add `contracts:gen` that writes `frontend/src/infrastructure/api/generated/schema.d.ts`.
2. Write `lib/api/http.ts` as the only wrapper that uses the generated types with Axios; services import from here.
3. Add a CI step that runs export and gen, then `git diff --exit-code` so drift fails the build.

**Task 3: Event schemas**
1. Create `contracts/events/*.v1.json` for `frames.raw`, `tracks.updated`, `matches.candidate`, `candidates.emitted`, `camera.events`, `audit.events`; each has `schemaVersion`, `eventId` (uuid), `ts`.
2. Commit.

**Task 4: Validators**
1. API: an ajv-based `EventValidator.validate(topic, payload)` loading the schemas. ML: pydantic models matching each schema.
2. Commit.

**Task 5: Contract tests**
1. For each schema keep a `valid.json` and `invalid-*.json` sample; test that both validators accept the valid and reject every invalid sample.
2. Run in CI. Commit.

**Task 6: Versioning policy**
1. Write `docs/CONTRACTS.md`: additive changes keep the version; breaking changes create `v2` and require consumers to support both for one release; consumers deploy before producers.
2. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IEventValidator`. Base classes: `BaseEventHandler` (declared here: validates, extracts headers and calls abstract `handle`). Implements: `AjvEventValidator implements IEventValidator`.
- Injected: validator into every handler. Abstract: `BaseEventHandler.handle`. Overridden: each consumer's `handle`.
- Polymorphism: any validator (ajv, zod) satisfies the interface. Inheritance vs composition: handlers share validation and error handling, so a base class is justified; the validator is composed.

## Database responsibility (which store and why)
No database. Contracts are files in the repository. Reason: contracts must be versioned with code.

## Implementation notes
- Treat `contracts/` as the source of truth for integration shapes. Never edit generated client files.
- Event version bump rule: adding an optional field is additive (same version); removing or changing a field requires a new `schemaVersion` and a dual-read period.

## Data schema
Event JSON Schema example (`contracts/events/matches.candidate.v1.json`):
```json
{ "$id": "matches.candidate.v1", "type": "object", "required": ["schemaVersion","eventId","caseId","trackId","cameraId","ts","scores","probability","band","modalities","modelVersion"],
  "properties": { "schemaVersion": {"const": 1}, "eventId": {"type":"string","format":"uuid"}, "caseId": {"type":"string"}, "trackId": {"type":"string"}, "cameraId": {"type":"string"},
    "ts": {"type":"integer"}, "scores": {"type":"object","required":["face","reid","temporal","camera"]},
    "probability": {"type":"number","minimum":0,"maximum":1}, "band": {"enum":["low","medium","high"]},
    "modalities": {"type":"array","items":{"enum":["face","reid"]}}, "modelVersion": {"type":"string"} } }
```

## Types and contracts
```ts
export interface EventEnvelope { schemaVersion: number; eventId: string; ts: number }
export type FramesRawV1 = EventEnvelope & { cameraId: string; seq: number; redisKey: string; width: number; height: number }
```
```python
class FramesRawV1(BaseModel):
    schemaVersion: Literal[1]; eventId: UUID4; cameraId: str; ts: int; seq: int; redisKey: str; width: int; height: int
```

## Server changes
- `backend/scripts/export-openapi.ts`, `contracts/openapi.json`, `contracts/events/*.json`, `backend/libs/common/events/event-validator.ts` (ajv), `ml-service/src/core/types/events.py`.

## Client changes
- `frontend/src/scripts/gen-client.ts` produces `lib/api/generated/*`; `lib/api/http.ts` is the only wrapper around the generated client.

## UI specification
None.

## SOLID and design patterns
- Adapter (thin typed wrapper over generated client), OCP (new route regenerates client, callers untouched), SRP (validation separate from transport).

## Acceptance criteria (all must be shown with real output)
- changing a DTO without regenerating the client fails CI
- an invalid event is rejected by both sides
- docs/CONTRACTS.md exists

## Rollback
revert branch; no runtime impact

## Docs to update
CONTRACTS (new), EVENTS, API, CODEMAP, DECISIONS, PROGRESS, CHANGELOG, TESTING

## Do NOT
add routes beyond health

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
