# Phase 16: OAuth sign-in (Google and GitHub)

**Part 3: Auth and access** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Sign in with Google or GitHub, linking to existing accounts safely.

## Ready when (definition of ready)
- Phase 15 done
- real Google and GitHub OAuth apps with callback URLs

## Architecture delta (what this phase changes in the system)
- Adds OAuth providers behind an interface with a shared base class.

## Features delivered
- Google and GitHub sign-in, safe account linking, one-time code handoff.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /auth/google`, `/auth/google/callback`, `/auth/github`, `/auth/github/callback`, `POST /auth/oauth/exchange`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `users.providers[]`. Redis `oauthstate:{state}`, `oauthcode:{code}`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{o-auth-login.use-case.ts,exchange-o-auth-code.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (infrastructure/adapters/{base-oauth,google,github}.provider.ts)
```

## Task summary (each task ends with one commit)
1. Typed config GOOGLE_*, GITHUB_*, OAUTH_REDIRECT_BASE, WEB_URL; Passport strategies behind IOAuthProvider (Strategy) requesting email and profile scopes only.
   - Commit: `feat(auth): oauth config and strategies`
2. OAuthService: require a verified provider email; link to an existing user by email, else create an active, verified viewer; never auto-elevate roles.
   - Commit: `feat(auth): oauth account linking`
3. Signed state stored in Redis for 5 minutes and checked on callback.
   - Commit: `feat(auth): oauth state validation`
4. Token handoff without tokens in URLs: set the refresh cookie, redirect to WEB_URL/oauth/callback?code=..., and POST /auth/oauth/exchange swaps the single-use 60-second code for an access token.
   - Commit: `feat(auth): one-time code exchange`
5. Disabled users blocked; LoginSucceeded carries provider; audit-friendly events.
   - Commit: `feat(auth): oauth status checks`

## Detailed instructions (do these in order)
**Task 1: Config and strategies**
1. Add provider env variables to the schema. Install `passport-google-oauth20` and `passport-github2`, or use plain OAuth endpoints behind `IOAuthProvider`.
2. Implement `GoogleProvider` and `GithubProvider` with only email and profile scopes. Commit.

**Task 2: Account linking**
1. `OAuthService.handleProfile`: reject when the email is not verified by the provider. Find a user by email; if found add `{provider, providerId}` to `providers[]`; otherwise create an active, verified `viewer`.
2. Never change an existing role. Commit.

**Task 3: State**
1. Before redirecting to the provider create a random state, store `oauthstate:{state}` for 5 minutes; verify and delete it on callback. Commit.

**Task 4: Handoff**
1. After success create a session, set the refresh cookie, create `oauthcode:{code}` for 60 seconds, redirect to `WEB_URL/oauth/callback?code=...`.
2. `POST /auth/oauth/exchange` returns the access token and deletes the code. Commit.

**Task 5: Status checks**
1. Block disabled users; emit `LoginSucceeded` with `provider`. Test with real Google and GitHub accounts and a tampered state. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IOAuthProvider`. Base classes: abstract `BaseOAuthProvider` (shared state, URL building, error mapping) because both providers share a fixed flow. Extends: `GoogleProvider` and `GithubProvider` extend it and override `fetchProfile`.
- Injected: providers via a registry token (Factory by name). Abstract: `fetchProfile`, `authorizeBase`. Polymorphism: `OAuthService` calls any provider through the interface. Inheritance: justified by the shared flow; the registry composes providers.

## Database responsibility (which store and why)
MongoDB: `providers[]` on the user. Redis: state and one-time codes (temporary, TTL).

## Implementation notes
- OAuth callback runs on the API; after success the API sets the refresh cookie and redirects to `WEB_URL/oauth/callback?code={oneTimeCode}`. Code is stored `oauthcode:{code} -> userId+sid` for 60 s and deleted on first use.
- Only link accounts when the provider says the email is verified (Google `email_verified`, GitHub primary verified email).

## Data schema
Reuses `User.providers[]`. Redis: `oauthstate:{state}` (5 min), `oauthcode:{code}` (60 s).

## Types and contracts
```ts
export interface OAuthProfile { provider: 'google' | 'github'; providerId: string; email: string; emailVerified: boolean; name: string }
export interface IOAuthProvider { readonly name: 'google' | 'github'; authorizeUrl(state: string): string; exchange(code: string): Promise<OAuthProfile> }
export class OAuthExchangeDto { @IsString() code: string }
```

## Server changes
- `auth/oauth/{oauth.controller,oauth.service,google.provider,github.provider,oauth-state.service}.ts`; routes `GET /auth/google`, `/auth/google/callback`, `/auth/github`, `/auth/github/callback`, `POST /auth/oauth/exchange`.

## Client changes
None in this phase (button UI in Phase 17).

## UI specification
None.

## SOLID and design patterns
- Strategy (`IOAuthProvider` per provider), Factory (provider registry by name), OCP (add a provider without touching `OAuthService`), SRP (state vs linking vs exchange).

## Acceptance criteria (all must be shown with real output)
- real Google and GitHub sign-ins work
- linking to an existing email works
- a tampered state or reused code is rejected
- no token appears in any URL

## Rollback
remove provider config; password login unaffected

## Docs to update
API, SECURITY (OAuth flow), ENVIRONMENT, DATA_MODEL, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
build UI

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
