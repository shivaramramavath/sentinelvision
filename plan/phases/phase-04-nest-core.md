# Phase 04: NestJS core skeleton

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Cross-cutting API foundation: versioning, logging, errors, response format, validation, health and docs.

## Ready when (definition of ready)
- Phase 03 done

## Architecture delta (what this phase changes in the system)
- Adds cross-cutting layer: request context, logging, error envelope, validation, health, Swagger, shutdown. Adds `BaseService`.

## Features delivered
- Versioned `/api/v1`, structured logs, consistent errors, readiness checks, API docs.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /api/v1/health`, `GET /api/v1/health/ready`, `GET /api/docs` (non-production).

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
backend/apps/api/src/{main.ts,api.module.ts,bootstrap/{app,swagger,validation,security}.bootstrap.ts}
backend/libs/common/{filters/all-exceptions.filter.ts,interceptors/response.interceptor.ts,pipes/,middleware/request-id.middleware.ts,decorators/raw-response.decorator.ts}
backend/libs/observability/{logging/,health/{health.module.ts,health.controller.ts,probes/}}
```

## Task summary (each task ends with one commit)
1. Global prefix /api with URI versioning v1, Helmet, CORS from config.
   - Commit: `feat(api): prefix versioning helmet cors`
2. nestjs-pino JSON logs, request-id middleware (reads x-request-id or generates), redaction of authorization, cookie, password, token.
   - Commit: `feat(api): structured logging with request id`
3. AllExceptionsFilter and ResponseInterceptor producing the envelope { data, error:{code,message,details}, meta:{requestId} }; AppException with error codes; @RawResponse() opt-out for streams.
   - Commit: `feat(api): error filter and response envelope`
4. Global ValidationPipe (whitelist, forbidNonWhitelisted, transform).
   - Commit: `feat(api): global validation`
5. Terminus health: /health (liveness) and /health/ready (Mongo, Redis ping, Kafka admin ping, Pinecone, Cloudinary) through small health providers behind interfaces.
   - Commit: `feat(api): health endpoints`
6. Swagger at /api/docs (off in production), bearer scheme defined, enableShutdownHooks closing Mongo and Kafka cleanly.
   - Commit: `feat(api): swagger and graceful shutdown`

## Detailed instructions (do these in order)
**Task 1: Prefix, versioning, helmet, CORS**
1. In `main.ts` call `app.setGlobalPrefix('api')` and `app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })`.
2. Register `helmet()`; configure CORS with the allowlist from `AppConfig.CORS_ORIGINS` and `credentials: true`.
3. Verify `GET /api/v1/health` works and that a disallowed origin gets no CORS headers. Commit.

**Task 2: Logging and request id**
1. Install `nestjs-pino`; configure JSON logs with `redact` for `req.headers.authorization`, `req.headers.cookie`, and body fields `password`, `token`, `refreshToken`.
2. Write `RequestIdMiddleware` (use incoming `x-request-id` if it looks like a UUID, else generate) that stores the id in an AsyncLocalStorage `RequestContext` and sets the response header.
3. Verify the same id appears in the log line and the response header. Commit.

**Task 3: Error filter and envelope**
1. Extend `BaseException` into `AppException(code, message, status, details)`. Write `AllExceptionsFilter` mapping `AppException`, `HttpException`, Mongoose validation or duplicate-key errors and `InfraError` to the standard envelope; unknown errors become `INTERNAL_ERROR` with the details hidden.
2. Write `ResponseInterceptor` wrapping success values into `{data, error:null, meta}`; add `@RawResponse()` to skip it.
3. Test an unknown route, a thrown `AppException`, and a Mongo duplicate key. Commit.

**Task 4: Validation**
1. Register `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` globally; map validation errors into `details.fields`.
2. Add a test DTO and verify extra fields are rejected. Commit.

**Task 5: Health**
1. Install `@nestjs/terminus`. Create `HealthIndicator` classes for Mongo, Redis, Kafka, Pinecone and Cloudinary; each implements a common `IHealthProbe`.
2. `/health` returns liveness only; `/health/ready` aggregates probes and returns 503 if any critical probe fails. Cache the result 2 seconds.
3. Test by stopping Redis. Commit.

**Task 6: Swagger and shutdown**
1. Add `@nestjs/swagger`; serve `/api/docs` only when `NODE_ENV !== 'production'`; define a bearer auth scheme.
2. Call `app.enableShutdownHooks()` and close Mongo and Kafka in `onApplicationShutdown`. Verify with SIGTERM. Commit and report.

**Structure update**
1. `main.ts` and `api.module.ts` live in `backend/apps/api/src`; split bootstrap into `app`, `swagger`, `validation` and `security` bootstrap files called from `main.ts`.
2. Filters, interceptors, pipes and middleware live in `backend/libs/common`; health and logging in `backend/libs/observability`.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IHealthProbe`. Base classes: `BaseException`, `BaseService` (shared logger and request-context access), abstract `BaseController` is not needed (controllers stay thin).
- Extends/implements: `AppException extends BaseException`; each `*HealthIndicator implements IHealthProbe`. Injected: logger, config, probes. Abstract: `BaseService.serviceName`. Overridden: services set the name.
- Polymorphism: the readiness aggregator iterates probes without knowing their type. Inheritance vs composition: `BaseService` holds genuinely shared logging and context; probes compose clients.

## Database responsibility (which store and why)
No new data. Reads Mongo, Redis, Kafka, Pinecone, Cloudinary status for readiness.

## Implementation notes
- Order of global pieces: request-id middleware, pino logger, helmet, CORS, validation pipe, guards (added later), interceptor (envelope), exception filter.
- Health: liveness must not call dependencies; readiness may. Cache readiness results for 2 s to avoid hammering dependencies.

## Data schema
None.

## Types and contracts
```ts
export class AppException extends HttpException { constructor(public code: string, message: string, status = 400, public details?: Record<string, unknown>) { super({ code, message, details }, status); } }
export interface ReadinessReport { status: 'ok' | 'degraded'; checks: Record<'mongo'|'redis'|'kafka'|'pinecone'|'cloudinary', { ok: boolean; latencyMs: number; error?: string }> }
```

## Server changes
- `common/{filters,interceptors,pipes,decorators,middleware}`, `health/health.controller.ts` plus `HealthIndicator` classes (one per dependency), `main.ts` bootstrap (prefix, versioning, swagger, shutdown hooks).

## Client changes
None.

## UI specification
None (Swagger page only).

## SOLID and design patterns
- Chain of responsibility (middleware, guards, pipes, interceptors in order), SRP (one HealthIndicator per dependency), OCP (new dependency means a new indicator, no edits to controller), Decorator (`@RawResponse`).

## Acceptance criteria (all must be shown with real output)
- unknown route returns the envelope
- invalid DTO returns 400 with details
- ready returns 503 when Redis is stopped
- logs never contain an Authorization value
- health p95 under 50 ms

## Rollback
revert branch

## Docs to update
API, CODEMAP, ARCHITECTURE, ENVIRONMENT, RUNBOOK, PROGRESS, CHANGELOG, TESTING

## Do NOT
add auth or entities

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
