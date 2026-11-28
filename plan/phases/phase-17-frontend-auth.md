# Phase 17: Frontend auth and protected routes

**Part 3: Auth and access** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Working auth UI against the real API with silent refresh and role-based protection.

## Ready when (definition of ready)
- Phases 12 to 16 done

## Architecture delta (what this phase changes in the system)
- Adds the web auth layer: proxy rewrites, auth store, silent refresh, route access map, guards.

## Features delivered
- Auth pages, role-aware navigation, 403 page, per-role e2e tests.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- Web: `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/oauth/callback`, `/403`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Client: `auth.store` (token in memory, user, permissions).

## Folder structure (files created or changed in this phase)
```text
frontend/src/app/(auth)/{layout.tsx,login,register,forgot-password,reset-password,verify-otp,oauth/callback}/  (each with page, loading, error, not-found)
frontend/src/features/auth/{components/{login-form,register-form,forgot-password-form,otp-verification-form,auth-provider,role-guard,can}.tsx,hooks/{use-login,use-register,use-auth}.ts,services/auth.service.ts,api/auth.api.ts,schemas/auth.schema.ts,frontend/src/features/auth/stores/auth.store.ts,types/auth.types.ts,index.ts}
frontend/src/features/users/{api,services,hooks,stores,types}/  frontend/src/shared/config/route-access.ts  frontend/src/middleware.ts  frontend/next.config.ts (rewrites)
```

## Task summary (each task ends with one commit)
1. Next.js rewrites proxying /api/* to NestJS (same-origin cookies), plus auth.service.ts and user.service.ts built on the generated client.
   - Commit: `feat(web): api proxy and auth services`
2. Zustand auth.store (accessToken in memory only, user, permissions, status) and user.store; Axios interceptor that refreshes once on 401 with a single-flight promise; AuthProvider bootstrapping through refresh, /auth/me and /auth/permissions.
   - Commit: `feat(web): auth store and silent refresh`
3. Pages /login, /register, /verify-email, /forgot-password, /reset-password, /oauth/callback with react-hook-form and zod, Google and GitHub buttons, API errors shown from the envelope.
   - Commit: `feat(web): auth pages`
4. lib/auth/route-access.ts as the single route-to-permission map; middleware.ts redirecting anonymous users (login?next=) and signed-in users away from auth pages.
   - Commit: `feat(web): route access and middleware`
5. RoleGuard and Can components, 403 page, permission-filtered sidebar, command palette and tab bar; mobile_operator confined to /mobile/*.
   - Commit: `feat(web): role guard and filtered navigation`
6. Logout and Playwright tests for each of the five roles using real users.
   - Commit: `test(web): auth e2e per role`

## Detailed instructions (do these in order)
**Task 1: Proxy and services**
1. In `next.config.ts` add `rewrites` mapping `/api/:path*` to `API_ORIGIN/api/:path*`.
2. Write `auth.service.ts` and `user.service.ts` as classes taking the shared `HttpClient`; each method returns typed results from the generated client. Commit.

**Task 2: Store and silent refresh**
1. `auth.store.ts` (Zustand) with `status`, `accessToken`, `user`, `permissions`; export selectors, never the whole store.
2. Axios request interceptor attaches the bearer token; the response interceptor on 401 calls `refresh()` through a single shared promise, then retries the request once; on failure clears the store.
3. `AuthProvider` (client island) bootstraps by calling refresh, `/auth/me` and `/auth/permissions`. Commit.

**Task 3: Pages**
1. Build the auth pages as Server Component shells with small client forms (react-hook-form, zod). Add the UI details from the UI specification.
2. Add `loading.tsx` (form skeleton), `error.tsx` and `not-found.tsx` for the `(auth)` group. Commit.

**Task 4: Route access and middleware**
1. `route-access.ts` lists patterns with required permissions; export `canAccess(pathname, permissions)`.
2. `middleware.ts` redirects when there is no `sv_rt` cookie to `/login?next=`, and redirects authenticated users away from auth pages. Commit.

**Task 5: Role guard and navigation**
1. `RoleGuard` (client) shows the 403 view when `canAccess` is false; `Can` hides children by permission.
2. Filter nav items through the same function; confine `mobile_operator` to `/mobile/*`. Commit.

**Task 6: Logout and e2e**
1. Logout calls the API, clears the store and redirects. Write Playwright tests for all five roles using real accounts. Commit and report.

**Structure update**
1. Auth code lives in `frontend/src/features/auth` (components, hooks, services, api, schemas, stores, types) and the pages in `src/app/(auth)`.
2. `AuthProvider`, `RoleGuard` and `Can` live in `features/auth/components`; the route access map in `shared/config/route-access.ts`.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IAuthService`, `IUserService` (frontend service contracts). Base classes: `BaseApiService` holding the shared `HttpClient` and error mapping.
- Extends: `AuthService extends BaseApiService implements IAuthService`. Injected: `HttpClient` constructed once in `lib/api/index.ts` and passed in. Abstract: none. Polymorphism: tests can pass another `HttpClient`.
- Inheritance vs composition: the base service shares a single concern (HTTP and error mapping); components stay functional.

## Database responsibility (which store and why)
No direct database access from the browser. Data flows through the NestJS API. Access token only in memory (Zustand); no browser storage.

## Frontend rendering and component boundaries
- Strategy: auth pages are static shells; forms are client islands; authenticated data is client-side with TanStack Query.
- Route files: `(auth)/layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`; app group has the same for each major route.
- Client islands: login form, register form, strength meter, OAuth buttons, AuthProvider, RoleGuard.

## Implementation notes
- Silent refresh must be single-flight: keep one in-flight `refreshPromise`; all 401 retries await it.
- Middleware only checks presence of the refresh cookie for redirects; real authorisation is the API plus the client `RoleGuard`.
- Never persist the access token: it lives in the Zustand store memory only.

## Data schema
Client route-access config:
```ts
export interface RouteRule { pattern: RegExp; permissions?: Permission[]; roles?: Role[]; public?: boolean }
```

## Types and contracts
```ts
export interface AuthState { status: 'loading' | 'authenticated' | 'anonymous'; accessToken: string | null; user: UserDto | null; permissions: Permission[] }
export interface AuthActions { setSession(t: string, u: UserDto): void; clear(): void; can(p: Permission): boolean }
export const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
export const registerSchema = z.object({ name: z.string().min(2).max(80), email: z.string().email(), password: z.string().min(10) });
```

## Server changes
Only the Next.js rewrite: `/api/:path* -> {API_ORIGIN}/api/:path*`.

## Client changes
- `lib/api/{auth,user}.service.ts`, `stores/{auth,user}.store.ts`, `lib/api/interceptors.ts`, `frontend/src/features/auth/components/{auth-provider,role-guard,can}.tsx`, `lib/auth/route-access.ts`, `middleware.ts`, pages under `app/(auth)/`.

## UI specification
- Auth layout: centred 400px card on a white page, product wordmark above, no sidebar. Fields: label above, 40px inputs, primary black button full width, text links below.
- Login: email, password, "Forgot password?" link right-aligned above the button, divider "or", two outline buttons "Continue with Google" and "Continue with GitHub".
- Register: name, email, password with a live strength line (4 segments, text "Too short / Okay / Strong"), terms line. After submit show a confirmation card "Check your email" with a Resend button (disabled with countdown).
- Verify-email: three states (verifying spinner, success with "Continue to sign in", failure with "Resend link").
- Forgot and reset: single field forms with the same card style; reset shows a strength line.
- 403 page: "You do not have access to this page" with a button to the user's home route. Loading: full-page skeleton of the shell, not a spinner.
- Errors from the API appear as a muted red text line under the field (code mapped to a friendly message) and a banner for form-level errors.

## SOLID and design patterns
- Adapter (generated client wrapper), Observer (store subscriptions), Decorator (`Can` component), SRP (services vs stores vs components), DIP (components depend on hooks, hooks on services).

## Acceptance criteria (all must be shown with real output)
- every role reaches only its allowed routes
- refresh happens silently after access expiry
- tokens are never in localStorage or sessionStorage
- login page LCP under 2.5 s

## Rollback
revert; API unaffected

## Docs to update
CODEMAP, SECURITY (token storage), FEATURES, ARCHITECTURE, PROGRESS, CHANGELOG, TESTING

## Do NOT
store tokens in browser storage

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
