# Phase 07: Next.js shell and design system

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Black-and-white minimal UI shell with navigation and data plumbing. Pages are honest empty states.

## Ready when (definition of ready)
- Phases 01 and 04 done

## Updated in this version (latest decisions)
- Frontend uses `features/`, `shared/`, `infrastructure/`; route groups `(public)`, `(auth)`, `(dashboard)`, `(mobile)`.

## Architecture delta (what this phase changes in the system)
- Adds the web shell: Server Component layout with client islands, nav config, Axios and TanStack Query plumbing, shared components.

## Features delivered
- Black-and-white design system, light and dark, icon-rail sidebar, bottom tabs on mobile, command palette, route stubs.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- Web stubs: `/`, `/cases`, `/cases/new`, `/cases/[id]`, `/search`, `/review`, `/review/[candidateId]`, `/tracking/[caseId]`, `/cameras`, `/cameras/[id]`, `/cameras/topology`, `/alerts`, `/evidence`, `/admin/*`, `/profile`, auth pages, `/mobile/*`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Client only: `ui.store` (sidebar, palette).

## Folder structure (files created or changed in this phase)
```text
frontend/src/app/{(public),(auth),(dashboard),(mobile)}/...  app/layout.tsx  app/providers.tsx  app/loading.tsx  app/error.tsx  app/not-found.tsx  app/globals.css  app/api/health/route.ts
frontend/src/shared/components/{ui,layout/{sidebar,topbar,bottom-tabs,command-palette}.tsx,navigation,feedback,data-display,forms}
frontend/src/shared/{providers/{query,theme}-provider.tsx,stores/{ui,sidebar}.store.ts,config/nav.ts,hooks,utils,constants}
frontend/src/infrastructure/{api/{base/base-api.service.ts,client/{axios.client,axios.interceptors,axios.config}.ts,errors/},state/{query/{query-client,query-keys}.ts,zustand/}}
frontend/src/middleware.ts  frontend/components.json  frontend/next.config.ts
```

## Task summary (each task ends with one commit)
1. shadcn/ui with components (button, input, label, card, badge, table, dialog, sheet, tabs, dropdown-menu, tooltip, skeleton, separator, command, sonner, avatar, scroll-area, select, switch); tokens: background #ffffff, foreground #0a0a0a, border #e5e5e5, muted #737373, dark inverted, radius 8px, no shadows or gradients; Geist font; next-themes toggle.
   - Commit: `feat(web): shadcn theme and typography`
2. App shell. 56px icon-rail sidebar (expands on hover), topbar (breadcrumb, Cmd+K command palette, bell, theme toggle, avatar menu), bottom tab bar on mobile.
   - Commit: `feat(web): app shell`
3. Route stubs for every planned route as a one-line empty state naming the phase that delivers it.
   - Commit: `feat(web): route stubs`
4. Data plumbing. QueryClientProvider, Axios client reading the API envelope into a typed ApiError, Zustand ui.store. Rule: every API call goes through lib/api/<module>.service.ts with hooks in hooks/<module>/.
   - Commit: `feat(web): query client axios ui store`
5. Shared pieces: PageHeader, EmptyState, StatusDot, DataTable wrapper, ConfirmDialog, loading skeleton patterns.
   - Commit: `feat(web): shared ui components`
6. Playwright smoke tests (desktop and a 390 px mobile project) wired into CI.
   - Commit: `test(web): playwright smoke`

## Detailed instructions (do these in order)
**Task 1: shadcn, tokens, typography**
1. Run `shadcn init` (neutral). Add the listed components. Replace the default CSS variables with the Phase 07 tokens for both themes and set radius 0.5rem; remove shadows.
2. Load Geist with `next/font`, set base size 14px. Add `next-themes` with a three-way toggle (light, dark, system).
3. Verify contrast ratios meet WCAG AA in both themes. Commit.

**Task 2: App shell**
1. Create `app/(dashboard)/layout.tsx` as a Server Component that renders `Sidebar`, `Topbar` and `{children}`; make only the interactive pieces (hover expand, palette trigger, theme toggle, avatar menu) client islands.
2. Navigation comes from `config/nav.ts`; the sidebar is a 56px rail that expands on hover or focus; mobile uses `BottomTabs` below 768px.
3. Add `skip-to-content`. Commit.

**Task 3: Route stubs**
1. Create each route as a Server Component page rendering `EmptyState` with "Available after phase N". Do not add any fake content.
2. Commit.

**Task 4: Data plumbing**
1. Create `frontend/src/infrastructure/state/query/query-client.ts` (defaults: `staleTime` 30 s, `retry` 1 on network errors only), `frontend/src/infrastructure/state/query/query-keys.ts`, `frontend/src/infrastructure/api/client/axios.client.ts` (Axios with base URL, timeout, envelope unwrap, `ApiError`).
2. Add `stores/ui.store.ts` with selectors only (`useUiStore(s => s.sidebarExpanded)`).
3. Commit.

**Task 5: Shared components**
1. Build `PageHeader`, `EmptyState`, `StatusDot`, `DataTable` (TanStack Table wrapper), `ConfirmDialog` and the skeleton patterns used by tables and cards.
2. Commit.

**Task 6: Playwright**
1. Install Playwright with projects `desktop` (1280) and `mobile` (390). Write smoke tests for navigation, theme toggle and bottom tabs; add to CI.
2. Run Lighthouse on the shell. Commit and report.

**Structure update**
1. Use `frontend/src/{app,features,shared,infrastructure,server}`. Route groups: `(public)`, `(auth)`, `(dashboard)` (replaces `(app)`) and `(mobile)`.
2. Shared UI lives in `shared/components`; per-feature code in `features/<f>/{components,hooks,services,api,schemas,stores,types}`; the Axios client, query client and socket client in `infrastructure`.
3. Decision A: no `server/auth` and no `server-api.client`; `src/server` holds server-only helpers only.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `NavItem`, `UiState`. Base classes: `ApiError extends Error`. Class use on the frontend is limited to errors and services; components stay functional.
- Injected: services get the Axios instance by constructor. Polymorphism: not needed. Inheritance vs composition: only `ApiError` inherits (a genuine IS-A of Error).

## Database responsibility (which store and why)
No database. The client holds only UI preferences in Zustand (not server data).

## Frontend rendering and component boundaries
- Rendering: layout and route stubs are static Server Components; interactive islands are the sidebar hover, command palette, theme toggle and avatar menu.
- Files per major route: `loading.tsx` (page skeleton), `error.tsx` (client, uses the shared error view), `not-found.tsx` where a missing resource is possible. Parallel slots arrive in Phase 07b.

## Implementation notes
- Build the design system first, then the shell; never style with ad-hoc colours, only tokens.
- Route stubs are real routes returning an `EmptyState` naming the delivering phase; remove each stub when its phase ships.
- Query keys factory example: `qk.cameras.list(filters)`, `qk.cameras.detail(id)`.

## Data schema
Navigation config (typed, single source for sidebar, palette, bottom tabs):
```ts
export interface NavItem { key: string; label: string; href: string; icon: LucideIcon; permission?: Permission; mobile?: boolean }
```

## Types and contracts
```ts
export class ApiError extends Error { constructor(public status: number, public code: string, message: string, public details?: Record<string, unknown>, public requestId?: string) { super(message) } }
export interface UiState { sidebarExpanded: boolean; commandOpen: boolean }
```

## Server changes
None.

## Client changes
- Files: `app/(dashboard)/layout.tsx`, `components/layout/{sidebar,topbar,bottom-tabs,command-palette,breadcrumbs}.tsx`, `frontend/src/shared/components/{page-header,empty-state,status-dot,data-table,confirm-dialog,skeletons}.tsx`, `frontend/src/infrastructure/api/client/axios.client.ts`, `frontend/src/infrastructure/state/query/query-client.ts`, `frontend/src/infrastructure/state/query/query-keys.ts`, `stores/ui.store.ts`, `config/nav.ts`.

## UI specification
- Desktop shell: left icon rail 56px (expands to 220px on hover or focus with labels), topbar 48px (breadcrumb left; search button showing Cmd+K, bell, theme toggle, avatar menu right), content area with 24px padding and 1280px max width.
- Mobile shell (under 768 px): no rail; bottom tab bar with 5 items (Home, Cases, Review, Cameras, More); topbar shows page title and bell; "More" opens a sheet with the remaining nav and the theme toggle.
- Command palette: centred dialog, input at top, grouped results (Navigate, Actions), arrow keys and Enter.
- Empty-state stub: icon (24px, muted), title, one muted sentence "Available after phase N", no buttons.

## SOLID and design patterns
- SRP (layout parts separate), OCP (nav items are config), DIP (components call services, not fetch), Observer (query cache invalidation later).

## Acceptance criteria (all must be shown with real output)
- next build and lint pass
- every nav link opens its route
- light and dark both render
- mobile shows the tab bar
- Lighthouse performance 90+ on the shell

## Rollback
revert branch

## Docs to update
CODEMAP, ARCHITECTURE (frontend), DECISIONS (UI ADR), ENVIRONMENT, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
add mock lists or fake cards

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
