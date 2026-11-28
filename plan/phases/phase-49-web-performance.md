# Phase 49: Web performance and responsiveness

**Part 8: Speed and UX quality** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A UI that feels instant on laptops and on mid-range phones.

## Ready when (definition of ready)
- Phase 47 done

## Architecture delta (what this phase changes in the system)
- Adds client performance layer: code splitting, virtualised lists, optimistic updates, image optimisation, budgets in CI.

## Features delivered
- Faster loads, smooth long lists, instant-feeling actions.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None.

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
frontend/src/shared/components/virtual-list.tsx  frontend/src/shared/components/map/lazy-map.tsx  hooks/use-prefetch-on-intent.ts  lighthouserc.json
```

## Task summary (each task ends with one commit)
1. Bundle analysis, route-level code splitting, and dynamic imports for the map and video player so they never block other pages.
   - Commit: `perf(web): code splitting`
2. Virtualised long lists and tables (TanStack Virtual) for candidates, audit and cameras.
   - Commit: `perf(web): list virtualisation`
3. Perceived speed: skeletons everywhere data loads, optimistic updates for read and dismiss actions, prefetch on hover and route intent, Suspense and streaming where useful.
   - Commit: `perf(web): skeletons optimistic prefetch`
4. Images: Cloudinary transforms for thumbnails, correct sizes, lazy loading and blur placeholders; fonts preloaded.
   - Commit: `perf(web): image and font optimisation`
5. Map tuning: batched and throttled realtime updates, marker clustering thresholds, layer cleanup on unmount.
   - Commit: `perf(web): map tuning`
6. Lighthouse CI budgets enforced in CI for the main pages on a mobile profile.
   - Commit: `ci: lighthouse budgets`

## Detailed instructions (do these in order)
**Task 1: Code splitting**
1. Analyse bundles; dynamic-import the map and player; verify route chunks. Commit.

**Task 2: Virtualised lists**
1. Introduce `VirtualList` and apply to candidates, audit and cameras. Commit.

**Task 3: Perceived speed**
1. Make skeletons mirror layouts; optimistic updates for read and dismiss with rollback; hover prefetch. Commit.

**Task 4: Images and fonts**
1. Cloudinary transformations for thumbnails, lazy loading, reserved space. Commit.

**Task 5: Map tuning and memoisation**
1. Batch realtime updates; profile with React DevTools and add `memo`, `useMemo` or `useCallback` only where the profile shows benefit; use Zustand selectors. Audit for unnecessary client components and move them to the server. Commit.

**Task 6: CI budgets**
1. Add Lighthouse CI with thresholds. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `OptimisticMutation`. Base classes: none (functional). Polymorphism: not needed.

## Database responsibility (which store and why)
No database change. Client caching with TanStack Query; document staleTime per query.

## Frontend rendering and component boundaries
- Audit result: list each page with its rendering strategy and the client islands it contains; remove any "use client" that is not needed.

## Implementation notes
- Budgets enforced in CI: JS per route under 200 KB gzip excluding map and player chunks; LCP under 2.5 s and TBT under 200 ms on the mobile profile; map chunk loads only on map pages.
- Use `next/dynamic` with `ssr: false` for MapLibre and WebRTC code; prefetch on pointer intent.
- Optimistic updates only for reversible actions (mark read, dismiss); roll back on error with a toast.

## Data schema
None.

## Types and contracts
```ts
export interface OptimisticMutation<TVars, TData> { key: QueryKey; apply(old: TData, vars: TVars): TData }
export const qk = { alerts: { list: (f: AlertFilters) => ['alerts', f] as const, unread: ['alerts', 'unread'] as const } /* ... */ };
```

## Server changes
Cloudinary delivery URLs gain transformation parameters (width, format `auto`, quality `auto`); API returns `thumbUrl` and `url` separately.

## Client changes
- `frontend/src/shared/components/virtual-list.tsx` (TanStack Virtual), `frontend/src/shared/components/map/lazy-map.tsx`, `hooks/use-prefetch-on-intent.ts`, `lighthouserc.json`, route-level `loading.tsx` skeletons.

## UI specification
- Skeletons mirror the final layout (same row height and column widths) to avoid layout shift; images reserve space (aspect ratio) and fade in over 150 ms.
- Tables with more than 50 rows are virtualised; row height fixed at 44px. Hover-prefetch for detail pages.

## SOLID and design patterns
- Decorator (higher-order optimistic helper), SRP (virtual list as one reusable component), OCP.

## Acceptance criteria (all must be shown with real output)
- LCP under 2.5 s and interaction under 200 ms on a throttled mobile profile for the main pages
- scrolling 10k rows stays smooth
- CI fails on budget regressions

## Rollback
revert; functional behaviour is unchanged

## Docs to update
PERFORMANCE, TESTING, CODEMAP, DECISIONS, PROGRESS, CHANGELOG

## Do NOT
change features

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
