# Phase 56: Security hardening and threat model

**Part 9: Operations and compliance** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Find and fix security weaknesses before deployment.

## Ready when (definition of ready)
- Phases 53 and 55 done

## Architecture delta (what this phase changes in the system)
- Adds security controls and the threat model.

## Features delivered
- Throttling, CSP, authorisation tests, scans.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None new.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis throttler keys.

## Folder structure (files created or changed in this phase)
```text
docs/THREAT_MODEL.md  backend/libs/common/security/{helmet.config,cors.config,throttle.config}.ts  ml-service/src/core/url_allowlist.py  tests/security/*.spec.ts  .github/workflows/security.yml
```

## Task summary (each task ends with one commit)
1. docs/THREAT_MODEL.md using STRIDE for the web app, API, ML service, streams, queues and storage, with mitigations and residual risks.
   - Commit: `docs: threat model`
2. Throttling (Redis-backed, stricter on auth), CORS allowlist, CSP and security headers in Next.js, request size limits, ML service timeouts and token rotation notes.
   - Commit: `chore(security): throttling headers and limits`
3. Authorisation tests for every id-based route (IDOR), role bypass, JWT tampering, token replay, upload attacks, SSRF through URLs the ML service fetches (allowlist signed Cloudinary hosts only).
   - Commit: `test(security): authorisation and abuse tests`
4. CI security scans: dependency audit, static analysis and secret scanning; fix or document findings.
   - Commit: `ci: security scans`
5. Review logs and responses for secret or biometric leakage; verify no tokens in browser storage.
   - Commit: `test(security): leakage review`

## Detailed instructions (do these in order)
**Task 1: Threat model**
1. Fill the STRIDE table for web, API, ML, streams, queues and storage; list mitigations and residual risks with test references. Commit.

**Task 2: Controls**
1. Redis-backed throttling, CORS allowlist, CSP with nonce, security headers, size limits, ML timeouts. Commit.

**Task 3: Tests**
1. Authorisation (IDOR, role bypass), JWT tampering, token replay, upload abuse, SSRF allowlist tests. Commit.

**Task 4: Scans**
1. Add dependency audit, static analysis and secret scanning to CI; fix or document findings. Commit.

**Task 5: Leakage review**
1. Verify no secret, server-only module or token reaches the browser bundle or storage and no logs contain secrets or biometrics. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IUrlAllowlist`. Base classes: none. Implements: `CloudinaryAllowlist`.

## Database responsibility (which store and why)
No new data; verifies Redis, Mongo, Cloudinary access controls.

## Frontend rendering and component boundaries
- CSP and headers apply to all routes; Permissions-Policy allows camera and geolocation only on `/mobile/*`.

## Implementation notes
- STRIDE table per component: asset, threat, mitigation, residual risk, test reference. Keep it in `docs/THREAT_MODEL.md` and link tests.
- IDOR tests: for each `:id` route, call with another user's or another case's id and expect 403 or 404 (never data).
- SSRF: the ML service only fetches `https://res.cloudinary.com/{cloud}/...` URLs; reject IPs, other hosts and redirects.

## Data schema
None.

## Types and contracts
```ts
export interface SecurityTestCase { route: string; method: string; actor: Role | 'anonymous'; expectedStatus: number }
```

## Server changes
- `@nestjs/throttler` with Redis storage; stricter limits on `/auth/*`; `common/security/{helmet.config,cors.config}.ts`; ML `app/core/url_allowlist.py`; CI workflows for dependency audit, static analysis and secret scanning.

## Client changes
- Next.js headers (CSP with nonce, X-Frame-Options, Referrer-Policy, Permissions-Policy for camera and geolocation limited to `/mobile/*`).

## UI specification
- Rate-limit responses show a friendly message with retry time ("Too many attempts. Try again in 1 minute.") and the button is disabled with a countdown.

## SOLID and design patterns
- Chain (guards and throttler), Strategy (limit policy per route group), Decorator (`@Throttle`), SRP.

## Acceptance criteria (all must be shown with real output)
- no high-severity open findings
- every route is covered by an authorisation test
- the threat model lists residual risks honestly

## Rollback
revert individual hardening commits

## Docs to update
THREAT_MODEL (new), SECURITY (checklist ticked), TESTING, PROGRESS, CHANGELOG

## Do NOT
ignore failing security tests

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
