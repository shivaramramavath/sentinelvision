# Phase 12: Registration, email verification and password reset

**Part 3: Auth and access** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Real users register, verify their email through Brevo and can reset a forgotten password. No login yet.

## Ready when (definition of ready)
- Phases 03, 04, 05 done
- real Brevo API key and verified sender

## Architecture delta (what this phase changes in the system)
- First feature modules: `users` and `auth` (registration part) and `mail`. Establishes the module kit (repository, mapper, object cache, list cache, publisher, processor, listener).

## Features delivered
- Register, verify email, resend, forgot and reset password via Brevo; password policy; domain events.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /auth/register`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/forgot-password`, `/auth/reset-password`.
- Queue: `email`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `users`. Redis `verify:{hash}`, `reset:{hash}`, `rl:resend:{emailHash}`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/users/
  domain/          entities/{user.entity.ts}  value-objects/  events/  interfaces/{user-repository.interface.ts}  enums/
  application/     use-cases/{get-user.use-case.ts,list-users.use-case.ts,update-profile.use-case.ts}  services/  dto/  mappers/{user.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{user.repository.ts}  schemas/{user.schema.ts}  cache/{users-object-cache.service,users-list-cache.service,users-cache.keys,users-cache.module}.ts  messaging/{publishers/users.publisher.ts,contracts/}  users-queue.module.ts
  presentation/    controllers/{users.controller.ts}  guards/  decorators/  dto/
  users.module.ts  users.tokens.ts

backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{register-user.use-case.ts,verify-email.use-case.ts,resend-verification.use-case.ts,forgot-password.use-case.ts,reset-password.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (auth also holds infrastructure/security/{password-hasher,token}.ts)

backend/modules/mail/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{send-email.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{mail-object-cache.service,mail-list-cache.service,mail-cache.keys,mail-cache.module}.ts  messaging/{publishers/mail.publisher.ts,processors/{email.processor.ts},contracts/}  mail-queue.module.ts
  presentation/    controllers/{mail.controller.ts}  guards/  decorators/  dto/
  mail.module.ts  mail.tokens.ts
  (infrastructure/adapters/brevo.adapter.ts, templates/)
```

## Task summary (each task ends with one commit)
1. User schema (email unique lowercase, passwordHash, name, role default viewer, status pending|active|disabled, emailVerified, providers[], lastLoginAt) with IUserRepository, Mongo implementation and UsersService.
   - Commit: `feat(users): user entity and repository`
2. IPasswordHasher with argon2id (Strategy) and a password policy (min 10 chars, common-password list, not containing the email).
   - Commit: `feat(auth): password hasher and policy`
3. IMailer and BrevoAdapter, minimal black-and-white HTML templates, and an email queue processor with retries. The request path only enqueues.
   - Commit: `feat(mail): brevo adapter and email queue`
4. POST /auth/register creates a pending user, stores the SHA-256 of a random 32-byte token in Redis verify:{hash} for 24 h and emails a link; the response is identical whether or not the email exists. POST /auth/verify-email (single use) activates the user; POST /auth/resend-verification limited to 3 per hour per email.
   - Commit: `feat(auth): register and verify email`
5. POST /auth/forgot-password (always 200) and POST /auth/reset-password with a hashed, single-use 30-minute token.
   - Commit: `feat(auth): forgot and reset password`
6. Domain events UserRegistered, EmailVerified, PasswordChanged through @nestjs/event-emitter (Observer).
   - Commit: `feat(auth): auth domain events`

## Detailed instructions (do these in order)
**Task 1: User entity and repository**
1. Create `users/entities/user.schema.ts` from the schema; add the migration that creates the unique email index and `{role,status}` index.
2. Define `IUserRepository` (`findByEmail`, `findById`, `create`, `update`, `markVerified`) and `UserRepository extends BaseRepository<User>` implementing it; email is always lowercased before queries.
3. `UsersService extends BaseService` exposes domain methods; it never uses Mongoose. Unit test the service with a real test database. Commit.

**Task 2: Hasher and policy**
1. Define `IPasswordHasher`; implement `Argon2Hasher` (argon2id). Provide `PasswordPolicy.validate(password, email)` returning a list of violated rules.
2. Reject the 10,000 most common passwords using a bundled list file. Commit.

**Task 3: Mailer and queue**
1. Define `IMailer`; implement `BrevoAdapter` using the Brevo transactional API; map vendor errors to `InfraError`.
2. Create `EmailProcessor extends BaseProcessor<EmailJob>` calling `IMailer.send`; render HTML templates (verify, reset) with a tiny template function.
3. Test by sending a real email to an address the user controls. Commit.

**Task 4: Register, verify, resend**
1. `POST /auth/register`: validate DTO, check password policy, create the user with status `pending` (if the email exists, do nothing but still respond identically), create a 32-byte random token, store `verify:{sha256(token)} -> userId` for 24 h, enqueue the email.
2. `POST /auth/verify-email`: hash the token, look it up, set `emailVerified` and `status=active`, delete the key, emit `EmailVerified`.
3. `POST /auth/resend-verification`: rate limit with `incr` on `rl:resend:{emailHash}` (3 per hour). Commit.

**Task 5: Forgot and reset**
1. `POST /auth/forgot-password` always returns 202; if the user exists create `reset:{hash}` for 30 minutes and enqueue the email.
2. `POST /auth/reset-password`: validate the new password, update the hash, delete the key, emit `PasswordChanged`. Commit.

**Task 6: Domain events**
1. Install `@nestjs/event-emitter`. Define `UserRegistered`, `EmailVerified`, `PasswordChanged` as immutable classes. Emit from services after the database write succeeds. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IUserRepository`, `IPasswordHasher`, `IMailer`. Base classes: `BaseRepository<User>`, `BaseService`, `BaseProcessor<EmailJob>`, `BaseEntity`.
- Extends/implements: `UserRepository extends BaseRepository<User> implements IUserRepository`; `Argon2Hasher implements IPasswordHasher`; `BrevoAdapter implements IMailer`; `EmailProcessor extends BaseProcessor`.
- Injected: repository, hasher, mailer, cache, queue into the auth services via tokens. Abstract: `BaseProcessor.handle`. Overridden: `EmailProcessor.handle`.
- Polymorphism: swap the mailer (Brevo or another) or the hasher without touching `AuthRegistrationService`. Inheritance vs composition: repository and processor inherit shared behaviour; services compose hasher, mailer and cache.
- **Layers and kit:** User follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: user documents (authoritative). Redis: verification and reset tokens with TTL (temporary data) and resend rate limits. No Pinecone.

## Implementation notes
- Verification link format: `{WEB_URL}/verify-email?token={rawToken}`; only `sha256(rawToken)` is stored in Redis (`verify:{hash} -> userId`, TTL 24 h). Same pattern for reset (`reset:{hash}`, 30 min).
- Never reveal whether an email exists: register, resend, forgot always answer 202/200 with the same body.
- Hash passwords with argon2id (memory 19 MiB, time 2, parallelism 1 as a baseline; tune on your server).

## Data schema
```ts
@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true }) email: string;
  @Prop() passwordHash?: string;                       // absent for OAuth-only users
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ enum: Role, default: Role.Viewer }) role: Role;
  @Prop({ enum: UserStatus, default: UserStatus.Pending }) status: UserStatus;
  @Prop({ default: false }) emailVerified: boolean;
  @Prop({ type: [{ provider: String, providerId: String }], default: [] }) providers: { provider: string; providerId: string }[];
  @Prop() lastLoginAt?: Date;
  @Prop({ default: null }) deletedAt: Date | null;
}
// indexes: { email: 1 } unique; { role: 1, status: 1 }
```

## Types and contracts
```ts
export enum UserStatus { Pending = 'pending', Active = 'active', Disabled = 'disabled' }
export class RegisterDto { @IsEmail() email: string; @IsString() @MinLength(10) password: string; @IsString() @Length(2, 80) name: string }
export class VerifyEmailDto { @IsString() token: string }
export class ForgotPasswordDto { @IsEmail() email: string }
export class ResetPasswordDto { @IsString() token: string; @IsString() @MinLength(10) password: string }
export interface UserDto { id: Id; email: string; name: string; role: Role; status: UserStatus; emailVerified: boolean }
export interface IPasswordHasher { hash(p: string): Promise<string>; verify(hash: string, p: string): Promise<boolean> }
export interface IMailer { send(msg: { to: string; subject: string; html: string; text: string }): Promise<void> }
```

## Server changes
- Modules `users/` and `auth/`; `mail/` (IMailer, BrevoAdapter, templates). Routes: `POST /auth/register`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/forgot-password`, `/auth/reset-password`.
- Services: `AuthRegistrationService`, `PasswordResetService`, `PasswordPolicy`; processor `EmailProcessor`.
- Events: `UserRegistered`, `EmailVerified`, `PasswordChanged`.

## Client changes
None in this phase (pages come in Phase 17). Verify with API tests and Swagger.

## UI specification
Email templates (plain, black on white, 480px wide, one button): subject "Verify your email", heading, one sentence, a black button "Verify email", a muted line "This link expires in 24 hours".

## SOLID and design patterns
- Repository (`IUserRepository`), Strategy (`IPasswordHasher`), Adapter (`BrevoAdapter`), Template Method (`EmailProcessor`), Observer (domain events), SRP (registration vs reset services), DIP (tokens for hasher, mailer, repo).

## Acceptance criteria (all must be shown with real output)
- a real email arrives at a real address
- verify works once and fails on reuse or expiry
- resend limit enforced
- reset works
- responses do not reveal whether an email exists
- registration p95 under 300 ms (email is queued)

## Rollback
revert; delete test users and Redis keys

## Docs to update
API, DATA_MODEL (users, verify keys), SECURITY, EVENTS, CODEMAP, FEATURES, ENVIRONMENT, PROGRESS, CHANGELOG, TESTING

## Do NOT
issue JWTs or build pages

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
