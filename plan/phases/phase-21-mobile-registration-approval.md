# Phase 21: Mobile registration and admin approval

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A phone user registers and logs in on their own, registers a device, and an admin approves it before it may stream.

## Ready when (definition of ready)
- Phases 15, 17, 20 done

## Architecture delta (what this phase changes in the system)
- Adds the mobile auth realm and device approval commands.

## Features delivered
- Mobile register and login, device request, admin approve, reject, revoke.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /auth/mobile/register`, `/auth/mobile/login`, `POST /devices/register`, `GET /devices/mine`, `GET /devices`, `PATCH /devices/:id/{approve,reject,revoke}`. Web: `/mobile/register`, `/mobile/login`, `/mobile/device`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `camera_devices`. Redis `cache:devices:*`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/devices/
  domain/          entities/{camera-device.entity.ts}  value-objects/  events/  interfaces/{camera-device-repository.interface.ts}  enums/
  application/     use-cases/{register-device.use-case.ts,approve-device.use-case.ts,reject-device.use-case.ts,revoke-device.use-case.ts,get-my-device.use-case.ts,list-devices.use-case.ts}  services/  dto/  mappers/{camera-device.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{camera-device.repository.ts}  schemas/{camera-device.schema.ts}  cache/{devices-object-cache.service,devices-list-cache.service,devices-cache.keys,devices-cache.module}.ts  messaging/{publishers/devices.publisher.ts,contracts/}  devices-queue.module.ts
                   websocket/{devices.gateway,devices.socket.service,devices.socket.publisher,devices.socket.events,devices.socket.module}.ts
  presentation/    controllers/{devices.controller.ts}  guards/  decorators/  dto/
  devices.module.ts  devices.tokens.ts

backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{mobile-register.use-case.ts,mobile-login.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
frontend/src/app/mobile/{login,register,device}/  frontend/src/features/mobile/components/{device-status-card,register-device-form}.tsx  frontend/src/features/cameras/components/devices-tab.tsx
```

## Task summary (each task ends with one commit)
1. Mobile realm: POST /auth/mobile/register (role mobile_operator, pending until email verified) and POST /auth/mobile/login issuing aud mobile tokens with a 1-session limit; web and mobile audiences cannot cross.
   - Commit: `feat(auth): mobile realm`
2. CameraDevice schema (ownerId, name, fingerprint, userAgent, approvalStatus pending|approved|rejected|revoked, approvedBy, cameraId) and POST /devices/register (one active device per operator) emitting DevicePending.
   - Commit: `feat(devices): device entity and registration`
3. Approve, reject, revoke as Command-pattern actions with audit entries; approval creates a linked mobile Camera; revoke ends the operator's sessions; GET /devices/mine.
   - Commit: `feat(devices): approval commands`
4. Mobile pages /mobile/register, /mobile/login, /mobile/device (state display, polling until approved); large touch targets; the operator can do nothing else.
   - Commit: `feat(web): mobile operator pages`
5. Admin Devices tab listing pending devices with approve and reject and a confirm dialog.
   - Commit: `feat(web): admin device approvals`

## Detailed instructions (do these in order)
**Task 1: Mobile realm**
1. Add `aud` to access tokens and an `@Audience('web'|'mobile')` decorator checked by the guard.
2. `POST /auth/mobile/register` reuses the registration flow but forces role `mobile_operator`; `POST /auth/mobile/login` issues `aud: 'mobile'` tokens with session limit 1. Commit.

**Task 2: Device entity and registration**
1. Create the `CameraDevice` schema and migration. `POST /devices/register` creates a pending device (reject if the operator already has an active one) and emits `DevicePending`. Commit.

**Task 3: Approval commands**
1. `DeviceCommand` interface; `ApproveDeviceCommand` creates the linked mobile camera and sets approved; `RejectDeviceCommand`; `RevokeDeviceCommand` also revokes the operator's sessions.
2. Each command records an audit entry. Commit.

**Task 4: Status endpoint**
1. `GET /devices/mine` returns the caller's device. Commit.

**Task 5: Mobile pages**
1. Build `/mobile/register`, `/mobile/login`, `/mobile/device`. The device page polls `useMyDevice` every 5 seconds until approved. Commit.

**Task 6: Admin tab**
1. Add the Devices tab with pending list, confirm dialog and actions. Test on a real phone. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IDeviceRepository`, `DeviceCommand`. Base classes: abstract `BaseDeviceCommand` (audit, permission check, state validation) with abstract `apply()`.
- Extends: Approve, Reject and Revoke extend it. Overridden: `apply()`. Injected: repository, camera service, session store, audit service.
- Polymorphism: the controller executes any command through the same interface. Inheritance: commands share a fixed validation and audit skeleton; the repository is composed.
- **Layers and kit:** Device follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: devices and linked cameras. Redis: session revocation. No Pinecone.

## Frontend rendering and component boundaries
- Mobile pages: server shells with client islands (forms, status polling). Admin tab: client island inside the cameras page.
- Files: `app/mobile/loading.tsx`, `error.tsx`; device status uses an inline card skeleton while the first poll loads.

## Implementation notes
- Mobile realm tokens carry `aud: 'mobile'`; the JWT guard rejects `aud` mismatches per route group (`@Audience('mobile')`).
- Device fingerprint: hash of stable client hints (UA, platform, screen size) salted per user; used only to detect a changed device, never for tracking.

## Data schema
```ts
@Schema({ timestamps: true })
export class CameraDevice {
  @Prop({ required: true, index: true }) ownerId: string;
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) fingerprint: string;
  @Prop() userAgent: string;
  @Prop({ enum: ApprovalStatus, default: ApprovalStatus.Pending, index: true }) approvalStatus: ApprovalStatus;
  @Prop() approvedBy?: string; @Prop() approvedAt?: Date; @Prop() cameraId?: string;
}
// indexes: { ownerId: 1, approvalStatus: 1 }
```

## Types and contracts
```ts
export enum ApprovalStatus { Pending = 'pending', Approved = 'approved', Rejected = 'rejected', Revoked = 'revoked' }
export class RegisterDeviceDto { @IsString() @Length(2, 60) name: string }
export interface DeviceDto { id: Id; name: string; approvalStatus: ApprovalStatus; cameraId?: Id; createdAt: IsoDate; ownerName?: string }
export interface DeviceCommand { execute(actor: UserContext, deviceId: Id): Promise<DeviceDto> }  // Approve | Reject | Revoke
```

## Server changes
- `devices/{devices.module,controller,service,repository,commands/{approve,reject,revoke}.command.ts}`; `auth/mobile-auth.controller.ts`; routes `POST /auth/mobile/register|login`, `POST /devices/register`, `GET /devices/mine`, `GET /devices?status=pending`, `PATCH /devices/:id/approve|reject|revoke`.
- Events `DevicePending`, `DeviceApproved`, `DeviceRevoked` (revoke also revokes sessions via listener).

## Client changes
- Mobile: `app/mobile/{login,register,device}/page.tsx`, `frontend/src/features/mobile/components/{device-status-card,register-device-form}.tsx`, `frontend/src/features/devices/hooks/use-my-device.ts`.
- Admin: `frontend/src/features/cameras/components/devices-tab.tsx`, `frontend/src/features/devices/hooks/use-pending-devices.ts`, `frontend/src/features/device/services/device.service.ts`.

## UI specification
- Mobile pages use a full-height single column, 16px padding, 48px inputs and buttons, no sidebar or topbar, only a small wordmark.
- Device status card: large status word (Pending, Approved, Rejected, Revoked) with a dot and one sentence of guidance ("An administrator must approve this device"); pending shows an indeterminate thin progress bar; approved shows a primary button "Start streaming".
- Admin Devices tab: table (device name, operator, requested time, status) with row actions Approve (primary) and Reject (outline); confirm dialog shows operator and device; on mobile width rows become cards with the buttons at the bottom.

## SOLID and design patterns
- Command (approve, reject, revoke each a class with audit), Observer (listeners revoke sessions and publish events), Repository, SRP (auth realm vs device lifecycle).

## Acceptance criteria (all must be shown with real output)
- on a real phone: register, verify, log in, request, approve, status flips
- unapproved devices cannot proceed
- a second device is refused
- revoke logs the operator out

## Rollback
revert; pending devices can be rejected in bulk

## Docs to update
API, DATA_MODEL, SECURITY, EVENTS, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
stream video

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
