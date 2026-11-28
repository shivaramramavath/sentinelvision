# Phase 14: Session management and reuse detection

**Part 3: Auth and access** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Users see and control their sessions, and stolen refresh tokens are detected.

## Ready when (definition of ready)
- Phase 13 done

## Architecture delta (what this phase changes in the system)
- Adds session management and refresh reuse detection.

## Features delivered
- List and revoke sessions, per-role limits, theft detection, revoke on password change or disable.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /auth/sessions`, `DELETE /auth/sessions/:sid`, `DELETE /auth/sessions`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis session fields `family`, `prevRefreshHash`, `deviceLabel`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{list-sessions.use-case.ts,revoke-session.use-case.ts,revoke-all-sessions.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (application/services/session-limit.strategy.ts, listeners in infrastructure/messaging)
```

## Task summary (each task ends with one commit)
1. Session metadata: readable device label from User-Agent, IP, lastUsedAt; GET /auth/sessions with a current flag and no hashes.
   - Commit: `feat(auth): session metadata and list`
2. DELETE /auth/sessions/:sid and DELETE /auth/sessions (others, or all with includeCurrent); owner only.
   - Commit: `feat(auth): revoke sessions`
3. ISessionLimitStrategy per role (super_admin 3, investigator 3, reviewer 3, viewer 5, mobile_operator 1); evict the oldest and emit SessionEvicted.
   - Commit: `feat(auth): session limit strategies`
4. Reuse detection with a family id: presenting an already-rotated refresh token revokes all sessions of that user, emits RefreshReuseDetected and returns 401.
   - Commit: `feat(auth): refresh reuse detection`
5. Listeners: PasswordChanged and UserDisabled revoke all sessions.
   - Commit: `feat(auth): revoke on password change and disable`

## Detailed instructions (do these in order)
**Task 1: Metadata and list**
1. Parse the User-Agent with a small parser into a label; store it in the session. Update `lastUsedAt` on refresh through a lightweight write.
2. `GET /auth/sessions` lists the caller's sessions with `current` flagged by comparing `sid`. Commit.

**Task 2: Revoke**
1. `DELETE /auth/sessions/:sid` verifies ownership (the session key contains the caller's user id) and deletes it.
2. `DELETE /auth/sessions` removes all except current unless `includeCurrent=true`. Commit.

**Task 3: Limits**
1. `ISessionLimitStrategy` and `RoleSessionLimitStrategy`. On login, if the count reaches the limit evict the oldest session and emit `SessionEvicted`.
2. Test limits per role. Commit.

**Task 4: Reuse detection**
1. In `refresh`, compare the presented hash with `refreshHash` and `prevRefreshHash`. If it matches the previous one, call `revokeAll(userId)`, emit `RefreshReuseDetected` and return 401.
2. Test replay of an old token. Commit.

**Task 5: Listeners**
1. `RevokeSessionsOnPasswordChange` and `RevokeSessionsOnUserDisabled` call `revokeAll` (keeping the current session only for a password change by the user). Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ISessionLimitStrategy`. Base classes: none new. Implements: `RoleSessionLimitStrategy`. Injected: strategy and session store into `SessionService`.
- Polymorphism: another strategy (per-plan limits) can replace it. Inheritance vs composition: composition; the listeners are small observers.

## Database responsibility (which store and why)
Redis only for sessions and families. MongoDB is not touched except reading the user's role.

## Implementation notes
- Rotation record keeps `prevRefreshHash`; if a request presents `prevRefreshHash` it is reuse. Reuse means revoke every session of that user and emit `RefreshReuseDetected`.
- Device label parsing: use a small UA parser; show "Chrome on Windows". Do not store raw fingerprints.

## Data schema
Extend `SessionRecord` with `deviceLabel: string`, `evictedAt?: number`. No new collections.

## Types and contracts
```ts
export interface SessionDto { sid: string; deviceLabel: string; ip: string; createdAt: IsoDate; lastUsedAt: IsoDate; current: boolean }
export interface ISessionLimitStrategy { limitFor(role: Role): number }
export class RoleSessionLimitStrategy implements ISessionLimitStrategy { /* super_admin 3, investigator 3, reviewer 3, viewer 5, mobile_operator 1 */ }
```

## Server changes
- `auth/sessions.controller.ts` (`GET /auth/sessions`, `DELETE /auth/sessions/:sid`, `DELETE /auth/sessions`), `auth/session-limit.strategy.ts`, listeners `RevokeSessionsOnPasswordChange`, `RevokeSessionsOnUserDisabled`.

## Client changes
None (UI in Phase 18).

## UI specification
None.

## SOLID and design patterns
- Strategy (`ISessionLimitStrategy`, swap per environment), Observer (listeners), OCP (change limits without editing login), SRP.

## Acceptance criteria (all must be shown with real output)
- exceeding the limit evicts the oldest
- replaying an old token kills every session
- revoking one session leaves others working

## Rollback
revert; users keep their existing sessions

## Docs to update
API, SECURITY (limits table, reuse detection), DATA_MODEL, EVENTS, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
build UI

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
