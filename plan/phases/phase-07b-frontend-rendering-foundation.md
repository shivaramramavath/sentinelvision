# Phase 07b: Frontend rendering foundation

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Establish the Server Components first rendering rules, the skeleton library, the error and not-found conventions and the parallel and intercepting route conventions before any feature page is built.

## Ready when (definition of ready)
- Phases 07 and 04 done
- the API readiness endpoint available

## Architecture delta (what this phase changes in the system)
- Adds the rendering rules: skeleton library, shared error and not-found views, parallel and intercepting route conventions, server-only boundaries.

## Features delivered
- Skeletons for every view type, per-slot error isolation, admin System status slot with real readiness data, ESLint boundary rule.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- Web: `/admin/system` with slot `@system`.

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
frontend/src/shared/components/feedback/skeletons/{page,dashboard,table,card,chart,form,detail}-skeleton.tsx
frontend/src/shared/components/feedback/{segment-error,not-found-view}.tsx
frontend/src/app/(dashboard)/admin/system/{layout,page}.tsx  @system/{page,loading,error,default}.tsx
frontend/src/server/{fetch,env}.ts  frontend/scripts/new-segment.ts
docs/FRONTEND_RENDERING.md
```

## Task summary (each task ends with one commit)
1. Build the reusable skeleton library (page, dashboard, table, card, chart, form, detail skeletons) on the shadcn Skeleton, matching real layouts, with no fake data.
   - Commit: `feat(web): skeleton library`
2. Create the shared error boundary UI (a client component with reset, a friendly message, an error reference id and a Retry button) and the shared not-found view; every segment file reuses them.
   - Commit: `feat(web): shared error and not-found views`
3. Document and implement the segment convention: loading.tsx, error.tsx and not-found.tsx for every major route, and page, loading, error and default for every parallel slot; add a generator script that creates the files for a new segment.
   - Commit: `feat(web): segment conventions and generator`
4. Build the first real parallel route: an admin System layout with a slot @system that shows the real readiness checks from /health/ready, with its own loading, error and default files, proving that one slot failing does not break the layout.
   - Commit: `feat(web): system status parallel slot`
5. Enforce server and client boundaries: the server-only package for privileged modules, an ESLint rule that blocks importing them from client components, NEXT_PUBLIC only for public values, and a server fetch helper that never caches authenticated responses. Write the rendering decision table in docs.
   - Commit: `feat(web): server only boundaries and fetch helper`
6. Playwright tests: skeleton appears during a real slow API call (network throttling), the System slot shows its error state when Redis is stopped while the rest of the page still renders, retry recovers.
   - Commit: `test(web): rendering foundation tests`

## Detailed instructions (do these in order)
**Task 1: Skeleton library**
1. Create `frontend/src/shared/components/feedback/skeletons/{page,dashboard,table,card,chart,form,detail}-skeleton.tsx`, each accepting size props (rows, columns, cards) and built only from `Skeleton`.
2. Ensure each skeleton reserves the same height and width as its final component so layout shift is zero (verify with the browser layout-shift observer).
3. Commit.

**Task 2: Shared error and not-found views**
1. Create `frontend/src/shared/components/segment-error.tsx` as a client component receiving `{error, reset}`; show a friendly message, the `error.digest` as a reference id, a Retry button calling `reset()` and a Go home link; report the error to the logging endpoint if one exists.
2. Create `not-found-view.tsx`. Do not show stack traces anywhere. Commit.

**Task 3: Segment conventions and generator**
1. Write the convention in `docs/FRONTEND_RENDERING.md`: which segments need which files, and the meaning of `default.tsx` for slots.
2. Write `scripts/new-segment.ts <path> [--slot]` that creates `loading.tsx`, `error.tsx`, `not-found.tsx` (or `default.tsx` for slots) from templates. Commit.

**Task 4: First parallel route**
1. Create `app/(dashboard)/admin/system/layout.tsx` that receives `{children, system}` props and renders both.
2. Create `@system/page.tsx` as a Server Component that fetches `/health/ready` through the server fetch helper with `cache: 'no-store'`; add `@system/loading.tsx`, `@system/error.tsx` (client) and `@system/default.tsx` (returns null).
3. Show each probe with a `StatusDot` and latency. Commit.

**Task 5: Boundaries**
1. Install `server-only`; add it to `lib/server/*`. Add an ESLint rule (`no-restricted-imports`) that forbids importing `lib/server/*` in files with `"use client"`.
2. Write `lib/server/fetch.ts` that sets `cache: 'no-store'` whenever an Authorization header or cookie is attached, and allows `revalidate` only for public data.
3. Write the rendering decision table into the docs. Commit.

**Task 6: Tests**
1. Playwright test: throttle the readiness API, confirm the slot skeleton shows, then content.
2. Stop Redis, reload: the System slot shows its error with Retry while the layout renders; start Redis, press Retry, the slot recovers.
3. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `SegmentErrorProps`, skeleton prop types. Base classes: none (functional components). Services (`HealthService`) implement `IHealthClient`.
- Injected: fetch helper into the health service. Polymorphism: skeleton variants share the same props shape. Inheritance vs composition: composition of small skeleton parts; no component inheritance.

## Database responsibility (which store and why)
No new data. Reads the API readiness endpoint, which reflects Mongo, Redis, Kafka, Pinecone and Cloudinary. No caching of authenticated data.

## Frontend rendering and component boundaries
- Strategy: `dynamic-server` for the System slot (live status); layout is static.
- Server tree: System layout (server) with slot `@system/page` (server). Client tree: only the error boundary and any Retry button.
- Slot files: page, loading (table-like skeleton), error (shared view), default (null). Unmatched state returns null.

## Implementation notes
- Static by default means layouts, page shells and skeleton files are Server Components. Authenticated data is fetched by client islands with TanStack Query because the access token lives only in browser memory.
- A slot's `default.tsx` renders when the slot has no match for the current URL on a hard refresh; return `null` or a neutral placeholder, never an error.

## Data schema
None.

## Types and contracts
```ts
export interface SegmentErrorProps { error: Error & { digest?: string }; reset: () => void }
export type RenderingStrategy = 'static' | 'cached-public' | 'dynamic-server' | 'client-query' | 'realtime';
```

## Server changes
Server-only helper `lib/server/fetch.ts` using `cache: 'no-store'` for anything carrying credentials; `lib/server/env.ts` with the `server-only` import.

## Client changes
`frontend/src/shared/components/feedback/skeletons/*`, `frontend/src/shared/components/{segment-error,not-found-view}.tsx`, `app/(dashboard)/admin/system/{layout,page}.tsx` and `@system/{page,loading,error,default}.tsx`, `scripts/new-segment.ts`.

## UI specification
- Skeletons keep the exact outer dimensions of the final component; table skeleton shows a header bar and 8 rows; card skeleton shows a title bar and three text lines.
- Error view: centered, 480px max, a muted icon, "Something went wrong", one sentence, the error reference, buttons Retry (primary) and Go home (outline).

## SOLID and design patterns
- Template (shared error view reused by every segment), SRP (skeletons separate from data), OCP (new segment uses the generator), DIP (pages depend on the fetch helper).

## Acceptance criteria (all must be shown with real output)
- every convention file exists for the example route
- stopping Redis breaks only the System slot
- an ESLint error appears when a client file imports a server-only module
- no layout shift between skeleton and content

## Rollback
revert; the Phase 07 shell is unaffected

## Docs to update
ARCHITECTURE (frontend rendering), CODEMAP, DECISIONS (rendering strategy and why authenticated data is fetched on the client), FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
fetch authenticated user data on the server with an in-memory token, or place hardcoded data in skeletons

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
