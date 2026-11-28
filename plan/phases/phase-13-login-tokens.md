# Phase 13: Login, access token and refresh token

**Part 3: Auth and access** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Secure login with short-lived access tokens and rotating refresh tokens kept as Redis sessions.

## Ready when (definition of ready)
- Phase 12 done

## Architecture delta (what this phase changes in the system)
- Adds login, JWT access tokens, rotating refresh sessions in Redis and the global auth guard.

## Features delivered
- Login with throttling, refresh rotation, logout, me, immediate session invalidation.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `session:{userId}:{sid}`, `sessions:{userId}`, `login:fail:email:{hash}`, `login:fail:ip:{ip}`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{login.use-case.ts,refresh-token.use-case.ts,logout.use-case.ts,get-current-user.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (infrastructure/security/{token.service,redis-session.store,login-throttle}.ts, presentation/guards/jwt-auth.guard.ts)
```

## Task summary (each task ends with one commit)
1. ITokenService signing and verifying access JWTs (15 min; claims sub, role, sid, aud web) with separate secrets.
   - Commit: `feat(auth): access token service`
2. ISessionStore in Redis (session:{userId}:{sid} with hashed refresh token, ip, userAgent, createdAt, lastUsedAt, family; TTL 7 days).
   - Commit: `feat(auth): redis session store`
3. POST /auth/login for active users with constant-time behaviour for unknown emails; access token in the body, refresh token in an httpOnly, Secure, SameSite=Lax cookie scoped to /api/v1/auth. Throttle: 5 failures per email and per IP locks for 15 minutes with a generic error.
   - Commit: `feat(auth): login and throttling`
4. POST /auth/refresh rotating the refresh token and keeping sid; POST /auth/logout deleting the session and clearing the cookie; GET /auth/me.
   - Commit: `feat(auth): refresh logout me`
5. Global JwtAuthGuard with @Public() opt-out; the guard also confirms the session still exists in Redis so logout takes effect immediately.
   - Commit: `feat(auth): global jwt guard`
6. Domain events LoginSucceeded, LoginFailed, LoggedOut.
   - Commit: `feat(auth): login events`

## Detailed instructions (do these in order)
**Task 1: Token service**
1. Define `ITokenService`; implement `JwtTokenService` using `jsonwebtoken` with separate secrets and 15 minute expiry; claims `{sub, role, sid, aud}`.
2. Unit test expiry and tampering. Commit.

**Task 2: Session store**
1. Define `ISessionStore`; implement `RedisSessionStore` with key `session:{userId}:{sid}` storing the record with the hashed refresh token, ip, userAgent, `family`; set TTL 7 days.
2. Provide `listByUser` using a per-user set `sessions:{userId}`. Commit.

**Task 3: Login and throttling**
1. `AuthService.login`: find the user; run `hasher.verify` against a dummy hash when the user is missing (constant time); require `status=active`.
2. Generate a 48-byte refresh token, store its SHA-256 in a new session, issue the access token, set cookie `sv_rt` (httpOnly, Secure outside local http, SameSite=Lax, Path `/api/v1/auth`).
3. `LoginThrottle` increments `login:fail:email:{hash}` and `login:fail:ip:{ip}`; at 5 failures set a 15 minute lock; always return the generic `AUTH_INVALID_CREDENTIALS`. Commit.

**Task 4: Refresh, logout, me**
1. `refresh`: read the cookie, find the session by hashing it, rotate (new refresh token, store new hash plus `prevRefreshHash`), issue a new access token.
2. `logout`: delete the session and clear the cookie. `me`: return the `UserDto` mapped without hashes. Commit.

**Task 5: Global guard**
1. `JwtAuthGuard` registered globally: skip when `@Public()`; verify the access token; check the session still exists; attach `request.user`.
2. Mark register, login, verify, reset, refresh, health and docs routes public. Commit.

**Task 6: Events**
1. Emit `LoginSucceeded`, `LoginFailed` (with reason code, never the password) and `LoggedOut`. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ITokenService`, `ISessionStore`, `ILoginThrottle`. Base classes: `BaseService`.
- Extends/implements: `JwtTokenService implements ITokenService`, `RedisSessionStore implements ISessionStore`. Injected: hasher, users service, token service, session store, throttle, event emitter.
- Polymorphism: throttle strategy swappable per environment. Inheritance vs composition: composition, because login coordinates several collaborators and shares no algorithm with other services.

## Database responsibility (which store and why)
Redis: sessions (state with TTL), throttle counters. MongoDB: user lookup and `lastLoginAt` (written through the write-behind buffer). No Pinecone.

## Implementation notes
- Access token payload: `{ sub, role, sid, aud: 'web', iat, exp }`. Never put email or permissions in it; load permissions from the role map.
- Refresh token is a random 48-byte value; store only its SHA-256 in the session. The cookie is `sv_rt`, `Path=/api/v1/auth`, httpOnly, Secure (except local http), SameSite=Lax.
- Throttle keys: `login:fail:email:{hash}` and `login:fail:ip:{ip}`; reset on success.

## Data schema
Redis session (JSON, TTL 7 d):
```ts
export interface SessionRecord { userId: Id; sid: string; family: string; refreshHash: string; prevRefreshHash?: string;
  ip: string; userAgent: string; createdAt: number; lastUsedAt: number; aud: 'web' | 'mobile' }
// key: session:{userId}:{sid}
```

## Types and contracts
```ts
export interface AccessClaims { sub: Id; role: Role; sid: string; aud: 'web' | 'mobile' }
export class LoginDto { @IsEmail() email: string; @IsString() password: string }
export interface LoginResponse { accessToken: string; expiresIn: number; user: UserDto }
export interface ITokenService { signAccess(c: AccessClaims): string; verifyAccess(t: string): AccessClaims }
export interface ISessionStore { create(r: SessionRecord): Promise<void>; get(userId: Id, sid: string): Promise<SessionRecord | null>; rotate(userId: Id, sid: string, newHash: string): Promise<void>; delete(userId: Id, sid: string): Promise<void>; listByUser(userId: Id): Promise<SessionRecord[]> }
```

## Server changes
- `auth/` adds `auth.controller`, `auth.service`, `token.service`, `session.store`, `login-throttle.service`, `guards/jwt-auth.guard.ts`, `decorators/public.decorator.ts`, `decorators/current-user.decorator.ts`.
- Routes: `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me`.
- Events: `LoginSucceeded`, `LoginFailed`, `LoggedOut`.

## Client changes
None in this phase.

## UI specification
None.

## SOLID and design patterns
- Strategy (token service, throttle policy), Repository-like store (`ISessionStore`), Guard + Decorator (`JwtAuthGuard`, `@Public`), SRP (login, throttle, session store separate), Observer (auth events).

## Acceptance criteria (all must be shown with real output)
- login, expiry then refresh, rotation (old refresh rejected), logout invalidating the access token at once, lockout and cookie flags all verified with real Redis
- login p95 under 300 ms

## Rollback
revert; flush session keys

## Docs to update
API, SECURITY (token and cookie design), DATA_MODEL, EVENTS, DECISIONS (sessions in Redis), CODEMAP, FEATURES, ENVIRONMENT, PROGRESS, CHANGELOG, TESTING

## Do NOT
add roles beyond reading role, OAuth or any frontend

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
