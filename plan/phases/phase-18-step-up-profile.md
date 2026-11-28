# Phase 18: Step-up authentication and profile

**Part 3: Auth and access** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Sensitive actions need recent re-authentication; users manage their own account.

## Ready when (definition of ready)
- Phase 17 done

## Architecture delta (what this phase changes in the system)
- Adds step-up re-authentication and the profile area.

## Features delivered
- Password or emailed OTP step-up, protected sensitive actions, profile and sessions UI.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /auth/step-up`, `POST /auth/step-up/otp`, `PATCH /users/me`, `POST /users/me/password`. Web: `/profile`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `stepup:{sid}`, `otp:{userId}`, `otp:send:{userId}`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{step-up.use-case.ts,send-step-up-otp.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (presentation/guards/step-up.guard.ts)

backend/modules/users/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{change-password.use-case.ts,update-profile.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{users-object-cache.service,users-list-cache.service,users-cache.keys,users-cache.module}.ts  messaging/{publishers/users.publisher.ts,contracts/}  users-queue.module.ts
  presentation/    controllers/{users.controller.ts}  guards/  decorators/  dto/
  users.module.ts  users.tokens.ts
frontend/src/app/(dashboard)/profile/  frontend/src/features/profile/components/{profile-form,password-form,sessions-table}.tsx  frontend/src/features/auth/components/step-up-dialog.tsx  hooks/use-step-up.ts
```

## Task summary (each task ends with one commit)
1. POST /auth/step-up (password) and POST /auth/step-up/otp (6-digit emailed code stored hashed in otp:{userId}, 5 min, 5 attempts, 3 sends per 15 min); success sets stepup:{sid} for 5 minutes.
   - Commit: `feat(auth): step-up and otp`
2. @RequireStepUp() and StepUpGuard returning 403 STEP_UP_REQUIRED; apply to role change, user disable or delete, and password change.
   - Commit: `feat(auth): step-up guard`
3. PATCH /users/me and POST /users/me/password (revokes other sessions).
   - Commit: `feat(users): profile endpoints`
4. /profile page: details, change password, active sessions table with revoke, and a StepUpDialog that the Axios layer opens on STEP_UP_REQUIRED then retries the original request.
   - Commit: `feat(web): profile and step-up dialog`

## Detailed instructions (do these in order)
**Task 1: Step-up and OTP**
1. `POST /auth/step-up`: verify the password (or OTP), set `stepup:{sid}` for 300 s.
2. `POST /auth/step-up/otp`: generate 6 digits with a CSPRNG, store `sha256(code)` in `otp:{userId}` for 5 minutes with an attempts counter, enqueue the email, limit to 3 sends per 15 minutes and a 60 second cooldown. Commit.

**Task 2: Guard**
1. `@RequireStepUp()` metadata and `StepUpGuard` that checks the Redis flag and throws `AppException('AUTH_STEP_UP_REQUIRED', 403)`.
2. Apply to role change, user disable and delete, password change. Commit.

**Task 3: Profile API**
1. `PATCH /users/me` updates the name; `POST /users/me/password` checks the current password, applies the policy, updates and emits `PasswordChanged`. Commit.

**Task 4: Profile UI**
1. Build the profile page as a server shell with client cards.
2. Implement `StepUpDialog` and `useStepUp()`; register an Axios error interceptor that opens the dialog on `AUTH_STEP_UP_REQUIRED`, waits for success and replays the failed request; Esc cancels and rejects. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IStepUpVerifier` (password, otp). Base classes: none. Implements: `PasswordStepUpVerifier`, `OtpStepUpVerifier`.
- Injected: verifiers into `StepUpService`. Polymorphism: `StepUpService` picks the verifier by method. Inheritance vs composition: composition (two small strategies).

## Database responsibility (which store and why)
Redis: step-up flag and OTP (temporary). MongoDB: user profile fields.

## Frontend rendering and component boundaries
- Server shell for `/profile` with client islands: profile form, password form, sessions table, `StepUpDialog`.
- Files: `loading.tsx` (three card skeletons), `error.tsx`, `not-found.tsx` unused (no dynamic resource).

## Implementation notes
- Step-up flag key `stepup:{sid}` TTL 300 s; the guard checks it. The StepUpDialog is triggered centrally by the Axios error interceptor on `AUTH_STEP_UP_REQUIRED`, then replays the failed request.
- OTP: 6 digits, stored as `sha256(code)`, max 5 attempts, resend cooldown 60 s.

## Data schema
Redis: `stepup:{sid}` (flag), `otp:{userId}` `{ hash, attempts }` TTL 300 s, `otp:send:{userId}` counter 15 min.

## Types and contracts
```ts
export class StepUpDto { @IsOptional() @IsString() password?: string; @IsOptional() @Matches(/^\d{6}$/) otp?: string }
export class UpdateProfileDto { @IsString() @Length(2, 80) name: string }
export class ChangePasswordDto { @IsString() currentPassword: string; @IsString() @MinLength(10) newPassword: string }
```

## Server changes
- `auth/step-up/{step-up.controller,step-up.service,step-up.guard}.ts`, decorator `@RequireStepUp()`, `users/me.controller.ts` (`PATCH /users/me`, `POST /users/me/password`).

## Client changes
- `app/(dashboard)/profile/page.tsx`, `frontend/src/features/profile/components/{profile-form,password-form,sessions-table}.tsx`, `frontend/src/features/auth/components/step-up-dialog.tsx`, hook `useStepUp()`.

## UI specification
- Profile page: three stacked cards (Details, Password, Sessions) in a 720px column.
- Sessions table: device label, IP, last used (relative time), badge "This device", row action Revoke; footer button "Sign out other devices" (confirm dialog).
- StepUpDialog: title "Confirm it is you", segmented control Password | Email code, field, primary "Confirm"; "Send code" button with 60 s countdown; error text inline; Esc cancels and rejects the pending request.
- Password change shows a toast "Other sessions were signed out".

## SOLID and design patterns
- Guard/Decorator (`@RequireStepUp`), Command-like flow in the dialog (retry original request), SRP (OTP vs password verification inside `StepUpService` via two private strategies).

## Acceptance criteria (all must be shown with real output)
- sensitive routes blocked without step-up, allowed within 5 minutes, blocked after
- OTP limits hold
- the UI retry flow works with a real OTP email

## Rollback
revert; routes become unguarded only by removing the decorator

## Docs to update
API, SECURITY, DATA_MODEL (stepup, otp keys), CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
add other 2FA methods

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
