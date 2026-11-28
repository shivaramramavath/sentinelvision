# Global Rules (paste at the top of EVERY phase prompt)

## How to work
1. Do ONLY the current phase. Do not start, stub or scaffold anything from later phases.
2. A phase has at most 6 tasks. Finish one task completely (code, run, test, commit) before the next.
3. **Real data only.** No mock data, hardcoded business data, fake API responses, fake statistics, fake ML predictions or placeholder functions. Use the real database, Redis, Kafka, Pinecone, Cloudinary, MediaMTX and models. Empty states are fine; fake content is not. Allowed: design tokens, navigation labels, enums, configuration constants, explicit seed or migration scripts, and test fixtures isolated from production.
4. If a dependency is missing (data, trained model, credential, device), mark the dependent work **BLOCKED** and ask the user. Never invent it.
5. Before a task, read the "Ready when" list. If unclear, ask one precise question.
6. Never push to a remote and never merge without the user's explicit permission. Never amend existing commits without authorisation.
7. Verify library APIs and installed versions before using them. Do not install unnecessary dependencies.
8. Measure before optimising. Never write a number into docs that was not measured.

## Object-oriented rules (every task spec must state them)
9. For each task explain: which interfaces, which base classes, which classes extend or implement what, what is injected, which methods are abstract, which are overridden, where polymorphism is used, and why inheritance is appropriate instead of composition. Add a class diagram where it helps.
10. Use interfaces for contracts, abstract base classes only for genuinely shared behaviour, inheritance only for real IS-A relations, composition for HAS-A. Avoid deep hierarchies, god classes, global mutable state and unnecessary statics.
11. TypeScript base classes: BaseRepository, BaseService, BaseEntity, BaseException, BaseEventHandler, BaseProcessor, BaseMLClient. Python ABCs: BaseModelTrainer, BaseModelPredictor, BasePreprocessor, BaseEvaluator, BasePipeline. Use Protocol only for small structural types and Pydantic models for schemas.
12. Use dependency injection (tokens for interfaces). Do not instantiate services with `new` where DI should manage them. A fake in-memory service may exist only for isolated unit tests, never as a production fallback.
13. Controllers are thin; business logic lives in services; database operations stay out of the frontend; ML algorithms stay out of API handlers. FastAPI must not duplicate NestJS business logic.

## Structure rules (backend, frontend, ml-service)
- Follow `01-CONVENTIONS.md`: backend modules have domain, application, infrastructure and presentation layers; one use case per action extending `BaseUseCase`; schemas separate from domain entities; DI tokens per feature; import boundaries checked in CI.
- Processors, cron jobs, Kafka consumers and the outbox relay run in `backend/apps/worker`; the API app hosts HTTP and sockets. Events are published through the transactional outbox.
- Frontend uses `features/`, `shared/`, `infrastructure/`; authenticated data is fetched on the client (decision A); no server-side session or authenticated server fetching.
- ML service uses the layered `ml-service/src` structure; models implement `BaseMLModel`; training runs as a queued job in a worker, never in the HTTP loop.
- Test helpers live in `test/support` or `tests/support`; there is no `mocks` folder. Real fixtures only.
- Wherever an older phase text says "service", implement it as a use case; wherever it uses a short path such as `components/cameras`, use the matching location from the conventions.

## Module kit rule
- Every NestJS module has its own repository, object cache service, list cache service, publisher, processor (when it has background work), mapper, cache listener and use cases, each extending the shared base class in `backend/libs` (see `01-CONVENTIONS.md` section 2). Do not put cache, publishing or queue logic inside use cases.

## Product and ML safety rules
- Tracking continues while a case is active or found; only an admin or investigator closes it. A case stays a draft until at least one reference photo is accepted by the instant check.
- Stored times are UTC only; local dates are derived at read time from the site time zone.
- ML supplies evidence; the NestJS verification module decides (auto-accept, needs human, discard). Auto-verification is on by default per case but runs only when the readiness gate passes; any doubt goes to a human; unanswered items are never auto-accepted.
- Only human-confirmed sightings may be promoted to references. Auto-verified sightings never promote and never count as a confirmation.
- Training uses gold labels only (human confirmed, human rejected, spot check) from cases that allow training. Never train on non-match passers-by data. Training never competes with live inference and never activates a model without gates (shadow mode and approval).

## Data rules
14. MongoDB is the source of truth. Pinecone holds vectors only. Redis holds cache, sessions, locks, queues and temporary state, never the only copy of important data. For each feature state which store is used and why. Keep a cache table: what, why, TTL, invalidation.
15. Redis and queues: cache hot reads with explicit invalidation. Writes not needed immediately (counters, last-seen, stats, notifications, emails, analytics) go through a BullMQ job or write-behind buffer. Important state (status changes, candidates, reviews, audit) is written directly.
16. Schema changes and indexes are made only by versioned migrations. Pinecone dimension comes from the real model config and is asserted; every vector has an embeddingVersion.
17. Events: for each event define name, version, producer, consumer, schema, delivery guarantee, retry, dead-letter handling, idempotency and ordering. Kafka does not give exactly-once business processing; consumers are idempotent.

## Frontend rules
18. Next.js App Router, Server Components by default. Use client components only for interactivity (forms, filters, dialogs, charts, maps, sockets, Zustand). Never mark a whole page "use client"; isolate small client islands. Authenticated data is fetched on the client with TanStack Query because the access token lives only in memory; never put authenticated data in a shared static cache.
19. Every major route has `loading.tsx` (a skeleton matching the layout), `error.tsx` (client, with Retry and an error reference) and `not-found.tsx` where a resource can be missing. Every parallel slot has `page`, `loading`, `error` and `default`. Slots fail independently. Use intercepting routes for detail modals while keeping direct links working.
20. Skeletons never contain fake data. Server-only code stays in server-only modules; never expose secrets or internal service credentials to the browser.
21. Memoisation (`memo`, `useMemo`, `useCallback`) only with profiling evidence; use Zustand selectors; TanStack Query for server state; Zustand for client UI state; one central Axios client.
22. Every UI phase documents: route structure, rendering strategy, server and client component hierarchy, slots, data fetching, endpoints, loading/error/not-found/default behaviour, skeletons, interactions, state, responsive behaviour, accessibility and tests.

## Code and quality rules
23. Strict TypeScript and Python typing. Validate every external input. Use the standard error envelope; structured logs with request and trace ids; never log passwords, tokens, embeddings or image bytes; never leak stack traces or infrastructure details to clients.
24. Typed config only; no `process.env` outside the config module; never commit secrets or `.env`. Reuse existing code; do not rewrite working functionality unnecessarily.
25. Budgets (docs/PERFORMANCE.md): API p95 under 300 ms, web LCP under 2.5 s and interaction under 200 ms, capture-to-alert p95 at most 5 s, map smooth with 500 markers. Show measurements for budgeted paths.
26. Follow `01-CONVENTIONS.md` for module layout, schema conventions, shared types and UI rules. Implement the schema, types, server, client and UI sections of the phase as written or explain any deviation.

## Testing rules
27. Unit tests for logic; integration tests against real services in Docker using the isolation rules from Phase 02. Do not mock our own code. Frontend: Vitest and Testing Library plus Playwright; NestJS: Jest and Supertest; FastAPI: pytest and HTTPX.
28. Run the tests and a real manual run. Paste actual output. A phase is not done if tests, lint, type-check or CI fail or the app does not start.

## Git rules
29. One completed task is one commit, Conventional Commits (`feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `perf`, `ci`, `ops`, `research`). Before each commit run relevant tests, type check and lint, inspect the diff, check for secrets, stage only relevant files, commit, record the hash. Never commit an incomplete task or unrelated changes. Work on branch `phase/NN-name`.

## Docs rules
30. Docs are part of the phase. Update every doc listed in the phase; always PROGRESS, CHANGELOG, TESTING. Docs must match the code. Mark features done only when they work.

## End of every phase, output this
- Tasks completed (checklist)
- Commands run and real output
- Acceptance criteria with measured results
- Commit list (hash and message)
- Docs updated
- Rollback tested or described
- BLOCKED items and why
- Known gaps and risks
- What you need from the user before the next phase
