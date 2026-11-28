# API and Event Contracts Policy

`contracts/` is the single source of truth for REST shapes (`contracts/openapi.json`) and Kafka/integration event schemas (`contracts/events/*.v1.json`). Never edit generated client files (`frontend/src/infrastructure/api/generated/schema.d.ts`) by hand.

## 1. OpenAPI & Typed Web Client
- **Export**: `pnpm contracts:export` boots `ApiModule` without listening, builds the Swagger document with deterministic sorted keys, and writes `contracts/openapi.json`.
- **Generate**: `pnpm contracts:gen` runs `openapi-typescript` to generate `frontend/src/infrastructure/api/generated/schema.d.ts`.
- **Usage**: Web services call the backend exclusively through `frontend/src/lib/api/http.ts`, which binds Axios to the generated `paths` type.
- **Drift Gate**: CI runs `pnpm contracts:export`, `pnpm contracts:gen`, and `git diff --exit-code`. Any DTO or controller change without regenerating and committing the contract fails the build.

## 2. Event Envelope & Validators
Every integration event includes:
- `schemaVersion`: integer (`1` for `.v1.json`)
- `eventId`: UUID v4 string
- `ts`: UTC epoch milliseconds (integer `>= 0`)

Validation is enforced on both sides:
- **Backend (NestJS)**: `AjvEventValidator` (`IEventValidator`) compiles `contracts/events/*.json` with JSON Schema Draft 2020-12 + `ajv-formats`; `BaseEventHandler` validates payloads before invoking `handle()`.
- **ML Service (FastAPI / Python)**: Pydantic v2 models in `ml-service/src/core/types/events.py` mirror every schema (`extra="forbid"`).
- **Contract Tests**: `contracts/events/samples/<topic>/{valid.json,invalid-*.json}` are verified in both Vitest (`backend/test/unit/event-contracts.spec.ts`) and pytest (`ml-service/tests/unit/test_event_contracts.py`).

## 3. Versioning & Rollout Policy
1. **Additive changes (non-breaking)**:
   - Adding an optional property (or a new optional enum/metadata field that consumers safely ignore) keeps the current `schemaVersion` (e.g. `v1`).
   - Update the `.v1.json` schema, add/update sample fixtures, and regenerate validators.
2. **Breaking changes (require a version bump)**:
   - Removing a required field, renaming a field, narrowing a type, or changing enum semantics requires creating a new schema version (`*.v2.json`, `schemaVersion: 2`).
3. **Consumer-first rollout & dual-read deprecation window**:
   - **Step 1**: Deploy consumers supporting both `v1` and `v2` (dual-read) for at least one full release window.
   - **Step 2**: Deploy producers emitting `v2`.
   - **Step 3**: Once `v1` traffic and DLQs drain to zero after the deprecation window, remove `v1` support from consumers and archive the old schema.
