# Frontend Rendering Conventions

SentinelVision uses Next.js App Router with Server Components by default and client islands only for interactive controls, browser state, forms, maps, charts, and authenticated client queries.

## 1. Segment File Conventions

### Major Route Segments
Every major route segment under `frontend/src/app/` must include:
- `page.tsx` — Server Component shell (or wrapper around a client island)
- `loading.tsx` — Server Component rendering a matching skeleton from `@/shared/components/feedback/skeletons`
- `error.tsx` — Client Component delegating to `<SegmentError error={error} reset={reset} />`
- `not-found.tsx` — Server Component delegating to `<NotFoundView />`

### Parallel Route Slots (`@slot`)
Every parallel route slot directory (`@system`, `@modal`, etc.) must include:
- `page.tsx` — Slot content (Server Component by default)
- `loading.tsx` — Slot-specific skeleton reserving the exact dimensions of `page.tsx`
- `error.tsx` — Client Component delegating to `<SegmentError />` so a failure in one slot never breaks sibling slots or the parent layout
- `default.tsx` — Fallback rendered when Next.js cannot match the slot's active route on a hard refresh; must return `null` or a neutral placeholder, never throw or render an error

## 2. Segment Generator
Generate boilerplate files for a new route segment or parallel slot:

```bash
pnpm --filter frontend new-segment src/app/(dashboard)/example
pnpm --filter frontend new-segment src/app/(dashboard)/admin/system/@metrics --slot
```

## 3. Rendering Strategy Decision Table

| Strategy | Where used | Caching / Data Source | Auth Boundary |
|---|---|---|---|
| `static` | Layouts, shells, public pages (`/privacy`), skeleton fallbacks | Static / build-time | None |
| `cached-public` | Public read-only data with non-sensitive content | `revalidate` allowed in `src/server/fetch.ts` | No `Authorization` or cookies |
| `dynamic-server` | Live server status slots (`/admin/system` `@system` readiness probes) | `cache: 'no-store'` | Server-only (`import 'server-only'`) |
| `client-query` | Authenticated user data (cases, cameras, alerts, review, profile) | TanStack Query (`apiClient`, in-memory access token) | Client-side only (ADR-013) |
| `realtime` | Live camera streams, socket updates, command center target lock | Socket.IO / WebRTC client islands | Client-side token auth |
