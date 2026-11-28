# Phase 15: Roles, permissions and four-eyes guard

**Part 3: Auth and access** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Five roles with fine-grained permissions enforced on the server, deny by default.

## Ready when (definition of ready)
- Phases 13 and 14 done

## Updated in this version (latest decisions)
- New permissions: `cases:close`, `sightings:read`, `verification:manage`, `learning:manage`.
- Closing a case needs `cases:close` (investigator, super_admin) plus step-up.

## Architecture delta (what this phase changes in the system)
- Adds the RBAC layer: roles, permissions, guards, deny-by-default, four-eyes guard, user admin and the create-admin CLI.

## Features delivered
- Five roles, permission map, user admin API, permission endpoint.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /users`, `GET /users/:id`, `PATCH /users/:id/role`, `PATCH /users/:id/status`, `DELETE /users/:id`, `GET /auth/permissions`. CLI: `create-admin`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `users.role`, `users.status`. Redis optional `cache:rbac:role:{role}`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/rbac/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{get-permissions.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{rbac-object-cache.service,rbac-list-cache.service,rbac-cache.keys,rbac-cache.module}.ts  messaging/{publishers/rbac.publisher.ts,contracts/}  rbac-queue.module.ts
  presentation/    controllers/{rbac.controller.ts}  guards/  decorators/  dto/
  rbac.module.ts  rbac.tokens.ts
  (domain/enums/{roles,permissions}.enum.ts, application/services/role-permissions.resolver.ts, presentation/guards/{roles,permissions,deny-by-default,four-eyes}.guard.ts)

backend/modules/users/
  domain/          entities/{user.entity.ts}  value-objects/  events/  interfaces/{user-repository.interface.ts}  enums/
  application/     use-cases/{update-user-role.use-case.ts,update-user-status.use-case.ts,delete-user.use-case.ts}  services/  dto/  mappers/{user.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{user.repository.ts}  schemas/{user.schema.ts}  cache/{users-object-cache.service,users-list-cache.service,users-cache.keys,users-cache.module}.ts  messaging/{publishers/users.publisher.ts,contracts/}  users-queue.module.ts
  presentation/    controllers/{users.controller.ts}  guards/  decorators/  dto/
  users.module.ts  users.tokens.ts
```

## Task summary (each task ends with one commit)
1. Role enum (super_admin, investigator, reviewer, viewer, mobile_operator) and Permission enum (users:manage, cameras:read, cameras:manage, devices:approve, cases:read, cases:write, references:write, search:run, candidates:read, candidates:review, candidates:approve, evidence:read, evidence:verify, reports:create, alerts:read, audit:read, thresholds:manage, models:read, stream:publish) with permissions.map.ts and a RolePermissionsResolver (Strategy). mobile_operator gets only stream:publish.
   - Commit: `feat(rbac): roles and permission map`
2. @Roles and @Permissions decorators with RolesGuard and PermissionsGuard registered after the JWT guard; routes without metadata are denied unless @Public().
   - Commit: `feat(rbac): guards and decorators`
3. FourEyesGuard with @RequireSecondApprover(): approver present, different from requester, holds candidates:approve, active. Unit tested now, wired later.
   - Commit: `feat(rbac): four-eyes guard`
4. User admin API: GET /users (search, filters, pagination), GET /users/:id, PATCH /users/:id/role, PATCH /users/:id/status, DELETE /users/:id (soft). super_admin only; no self-demotion; the last super_admin cannot be removed.
   - Commit: `feat(users): admin user management`
5. Nest CLI create-admin that creates a verified super_admin. It is the only way to create the first admin; no default accounts.
   - Commit: `feat(users): create-admin cli`
6. GET /auth/permissions returning the caller's permissions for the web app.
   - Commit: `feat(rbac): permissions endpoint`

## Detailed instructions (do these in order)
**Task 1: Roles and permissions**
1. Create the enums and `permissions.map.ts` as a readonly record `Role -> Permission[]` following the SECURITY role table; `mobile_operator` has only `stream:publish`.
2. `IRolePermissionsResolver` and `StaticRolePermissionsResolver implements` it. Commit.

**Task 2: Guards**
1. Decorators `@Roles(...)` and `@Permissions(...)` set metadata. `PermissionsGuard` loads the caller's permissions from the resolver and denies if missing.
2. Add a global `DenyByDefaultGuard` that rejects any route lacking `@Public()`, `@Roles()` or `@Permissions()`. Commit.

**Task 3: Four-eyes guard**
1. `FourEyesGuard` reads `approverId` from the request, loads the approver, and checks: exists, active, not the requester, holds `candidates:approve`.
2. Unit test every failure. Commit.

**Task 4: User admin API**
1. `UsersAdminController` with the listed routes; role change and disable are `@RequireStepUp()` later (Phase 18).
2. Rules: no self-demotion or self-disable; the last `super_admin` cannot change; deleting is soft. Commit.

**Task 5: create-admin CLI**
1. Use `nest-commander` to build `create-admin` with prompts; it hashes the password, sets `emailVerified` and `status=active`.
2. Document in RUNBOOK; no default accounts exist. Commit.

**Task 6: Permissions endpoint**
1. `GET /auth/permissions` returns the caller's permission strings. Write the matrix test using real users per role. Commit and report.

**Addition (Task 1):** include the four new permissions in the enum and map, add them to the matrix test, and expose them through `/auth/permissions`.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IRolePermissionsResolver`. Base classes: abstract `BaseGuard` is not created (guards are small and differ). Implements: `StaticRolePermissionsResolver`.
- Injected: resolver into guards via token. Overridden: none. Polymorphism: a database-backed resolver can replace the static one. Inheritance vs composition: composition; guards share no behaviour beyond the Nest `CanActivate` contract.
- **Layers and kit:** Role (rbac keeps a small cache only) follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: the role lives on the user document. Redis: optional short cache of the resolved permission set per role (TTL 60 s, invalidated on role change).

## Implementation notes
- Role to permission map is data, not branching logic. Guards read `@Permissions()` metadata; do not write `if (role === ...)` in services.
- Deny by default: a global guard rejects routes with no `@Public()` and no `@Permissions()/@Roles()` metadata (fail closed so new routes cannot be forgotten).

## Data schema
No new collection. Extend `User` with nothing; role stays on the user.

## Types and contracts
```ts
export enum Role { SuperAdmin = 'super_admin', Investigator = 'investigator', Reviewer = 'reviewer', Viewer = 'viewer', MobileOperator = 'mobile_operator' }
export enum Permission { UsersManage = 'users:manage', CamerasRead = 'cameras:read', CamerasManage = 'cameras:manage', DevicesApprove = 'devices:approve',
  CasesRead = 'cases:read', CasesWrite = 'cases:write', ReferencesWrite = 'references:write', SearchRun = 'search:run',
  CandidatesRead = 'candidates:read', CandidatesReview = 'candidates:review', CandidatesApprove = 'candidates:approve',
  EvidenceRead = 'evidence:read', EvidenceVerify = 'evidence:verify', ReportsCreate = 'reports:create', AlertsRead = 'alerts:read',
  AuditRead = 'audit:read', ThresholdsManage = 'thresholds:manage', ModelsRead = 'models:read', StreamPublish = 'stream:publish' }
export interface IRolePermissionsResolver { permissionsFor(role: Role): ReadonlySet<Permission> }
export class UpdateUserRoleDto { @IsEnum(Role) role: Role }
```

```ts
// added to Permission
CasesClose = 'cases:close', SightingsRead = 'sightings:read', VerificationManage = 'verification:manage', LearningManage = 'learning:manage'
```
Role map: investigator and super_admin get `cases:close`; reviewer gets `sightings:read`; super_admin gets `verification:manage` and `learning:manage`; investigator gets `verification:manage` for per-case toggles only.

## Server changes
- `rbac/{roles.enum,permissions.enum,permissions.map,role-permissions.resolver,roles.guard,permissions.guard,four-eyes.guard}.ts`; `users/users.admin.controller.ts`; CLI `cli/create-admin.command.ts`; `GET /auth/permissions`.

## Client changes
None yet (Phase 17 consumes `/auth/permissions`).

## UI specification
None.

## SOLID and design patterns
- Strategy (`IRolePermissionsResolver`: swap map for DB-backed), Guard/Decorator, OCP (add a role by editing data only), Command (CLI), LSP (any resolver returns a set).

## Acceptance criteria (all must be shown with real output)
- a matrix test (every role against every protected route) passes against real users
- last-admin and self-demotion rules hold
- four-eyes cases unit tested

## Rollback
revert; roles on existing users stay valid

## Docs to update
SECURITY (role matrix), API (roles column), CODEMAP, DECISIONS, FEATURES, RUNBOOK (create-admin), PROGRESS, CHANGELOG, TESTING

## Do NOT
build UI

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
