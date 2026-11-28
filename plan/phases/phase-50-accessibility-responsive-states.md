# Phase 50: Accessibility, responsive QA and resilient states

**Part 8: Speed and UX quality** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Every screen works with a keyboard, on small screens and when things go wrong.

## Ready when (definition of ready)
- Phase 49 done

## Architecture delta (what this phase changes in the system)
- Adds accessibility, responsive and state-handling layer plus string catalogue.

## Features delivered
- Keyboard use, 360 px layouts, consistent four states, offline banner.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- Web: error, not-found, forbidden pages.

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
frontend/src/shared/components/{view-state,error-boundary,offline-banner,skip-link,live-region}.tsx  messages/en.ts  lib/i18n.ts  playwright.config.ts (desktop, mobile projects)
```

## Task summary (each task ends with one commit)
1. Accessibility pass: focus order and visible focus, labels and aria, contrast in both themes, status not shown by colour alone; automated axe checks in Playwright.
   - Commit: `feat(web): accessibility pass`
2. Responsive audit at 360, 768 and 1280 px; 44 px touch targets; tables become cards on small screens; no horizontal scroll.
   - Commit: `feat(web): responsive audit`
3. Consistent loading, empty, error and retry states for every data view; offline banner and request retry with backoff; toasts used consistently.
   - Commit: `feat(web): resilient states`
4. Error boundaries per route, friendly 404, 403 and 500 pages, and a safe error id the user can quote.
   - Commit: `feat(web): error boundaries and pages`
5. Externalise all UI strings (English now) so another language can be added later.
   - Commit: `refactor(web): externalise strings`

## Detailed instructions (do these in order)
**Task 1: Accessibility**
1. Run axe on every route in both themes; fix focus order, labels, contrast; ensure status is not colour only. Commit.

**Task 2: Responsive**
1. Audit at 360, 768, 1280; tables to cards; 44 px targets. Commit.

**Task 3: States**
1. Implement the shared `ViewState` renderer for loading, empty, error and ready everywhere; offline banner and retry with backoff. Commit.

**Task 4: Error pages**
1. Verify `error.tsx`, `not-found.tsx` per segment and slot `default.tsx`; add the error reference id. Commit.

**Task 5: Strings**
1. Externalise strings into `messages/en.ts`. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ViewState<T>`. Base classes: none. Polymorphism: `ViewStateRenderer` chooses a view by status.

## Database responsibility (which store and why)
None.

## Frontend rendering and component boundaries
- Checklist per route: loading, error, not-found, slot default, skeleton matches layout, retry works.

## Implementation notes
- Run axe in Playwright on every main route in both themes. Fix serious and critical violations; document moderate ones.
- Test widths 360, 768, 1280. No horizontal scroll at 360 (except inside tables that convert to cards).
- All user-facing strings go through `t('key')` from a simple typed message catalogue (`messages/en.ts`).

## Data schema
None.

## Types and contracts
```ts
export type MessageKey = keyof typeof en;           // en.ts is the source of truth
export interface ViewState<T> { status: 'loading' | 'empty' | 'error' | 'ready'; data?: T; error?: ApiError; retry?: () => void }
```

## Server changes
Error responses include a stable `error.code` so the client maps codes to messages in the catalogue.

## Client changes
- `frontend/src/shared/components/{view-state,error-boundary,offline-banner,skip-link,live-region}.tsx`, `app/{not-found,error,forbidden}.tsx`, `messages/en.ts`, `lib/i18n.ts`, Playwright projects `desktop`, `mobile`.

## UI specification
- Skip-to-content link, visible focus ring, landmarks (nav, main), headings in order, form errors linked with `aria-describedby`, toast and alerts announced through a polite live region.
- Offline banner at the top "You are offline. Changes will not be saved." with auto-hide on reconnect; Retry buttons use exponential backoff.
- Error pages show a friendly sentence, an error reference id and two actions: Retry and Go home.

## SOLID and design patterns
- Strategy (`ViewState` renderer per status), Decorator (ErrorBoundary wraps routes), SRP, OCP.

## Acceptance criteria (all must be shown with real output)
- axe reports no serious violations on main pages
- Playwright passes on mobile and desktop projects
- every data view shows each of its four states in tests

## Rollback
revert; no data impact

## Docs to update
CODEMAP, TESTING, FEATURES, PROGRESS, CHANGELOG

## Do NOT
translate to other languages yet

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
