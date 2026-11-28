# SentinelVision AI: Phase Prompts (73 phases)

How to use with Antigravity:
1. Keep `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md` in the repo and give both with every phase.
2. Give ONE phase file at a time, in the order listed (phases with a letter, such as 03b, come right after the phase with the same number). Paths follow the backend / frontend / ml-service structure in 01-CONVENTIONS.md; where a phase mentions a short or older path, use the matching location from the conventions.
3. Each file has: goal, what changed in this version (structure and features), architecture delta, features, routes and events, entities, folder structure, definition of ready, task summary with commits, detailed step-by-step instructions, OOP design, database responsibility, frontend rendering (UI phases), schema, types, server and client changes, UI specification, patterns, acceptance criteria, rollback and docs.
4. Wait for the end-of-phase report, check the acceptance criteria, then continue. If a session ends early say "continue from task N".
5. Phases that need data or a trained model are marked BLOCKED until it exists. Nothing is faked.

| Phase | Title | Part |
|---|---|---|
| 01 | Monorepo and CI pipeline | Part 1 |
| 02 | Docker infra (Redis, Kafka) and test-data strategy | Part 1 |
| 03 | MongoDB, Pinecone and Cloudinary adapters | Part 1 |
| 03b | Migrations and index management | Part 1 |
| 04 | NestJS core skeleton | Part 1 |
| 05 | Redis cache and BullMQ foundation | Part 1 |
| 05b | Worker app, unit of work and transactional outbox | Part 1 |
| 06 | FastAPI skeleton | Part 1 |
| 07 | Next.js shell and design system | Part 1 |
| 07b | Frontend rendering foundation | Part 1 |
| 08 | API and event contracts | Part 1 |
| 09 | Observability baseline | Part 1 |
| 10 | Data collection, consent and annotation | Part 2 |
| 11 | Offline ML feasibility spike | Part 2 |
| 11b | Experiment tracking and dataset versioning | Part 2 |
| 12 | Registration, email verification and password reset | Part 3 |
| 13 | Login, access token and refresh token | Part 3 |
| 14 | Session management and reuse detection | Part 3 |
| 15 | Roles, permissions and four-eyes guard | Part 3 |
| 16 | OAuth sign-in (Google and GitHub) | Part 3 |
| 17 | Frontend auth and protected routes | Part 3 |
| 18 | Step-up authentication and profile | Part 3 |
| 19 | Audit ledger (hash chain) | Part 3 |
| 20 | Camera entity and CRUD | Part 4 |
| 21 | Mobile registration and admin approval | Part 4 |
| 22 | Socket gateway | Part 4 |
| 23 | MediaMTX infra and path provisioning | Part 4 |
| 24 | CCTV ingest and live preview | Part 4 |
| 25 | Mobile WebRTC publishing | Part 4 |
| 26 | Mobile resilience | Part 4 |
| 27 | Heartbeat and camera status | Part 4 |
| 28 | Clock synchronisation | Part 4 |
| 29 | Cameras page, map and topology | Part 4 |
| 30 | Case entity and CRUD | Part 5 |
| 31 | Reference photo upload and storage | Part 5 |
| 32 | Camera consent and purpose registry | Part 5 |
| 33 | ML detection and quality gate service | Part 6 |
| 34 | Embeddings and enrollment | Part 6 |
| 35 | Frame sampler and Kafka | Part 6 |
| 36 | Detection, tracking and the consumer | Part 6 |
| 37 | Matcher, pose weighting and per-camera normalisation | Part 6 |
| 38 | Temporal consistency and camera plausibility | Part 6 |
| 38b | Re-ID training pipeline | Part 6 |
| 39 | Fusion training and calibration | Part 6 |
| 39b | Model registry and artifact integrity | Part 6 |
| 40 | Hard negatives, corroboration and candidate emission | Part 6 |
| 40b | ML verification evidence and trail vectors | Part 6 |
| 41 | ML performance and capacity | Part 6 |
| 42 | Candidates and evidence | Part 7 |
| 42b | Sightings, dwell merging and stored images | Part 7 |
| 42c | Verification policy, readiness gate and re-evaluation | Part 7 |
| 43 | Alerts and notifications | Part 7 |
| 44 | Watchlist search | Part 7 |
| 45 | Review and feedback loop | Part 7 |
| 46 | Journey reconstruction | Part 7 |
| 47 | Command Center and target lock | Part 7 |
| 48 | API performance | Part 8 |
| 49 | Web performance and responsiveness | Part 8 |
| 50 | Accessibility, responsive QA and resilient states | Part 8 |
| 51 | Realtime resilience and chaos tests | Part 8 |
| 51b | ML monitoring and drift detection | Part 8 |
| 51c | Learning data policy and dataset builder | Part 8 |
| 51d | Continuous training with gates | Part 8 |
| 51e | Shadow mode and promotion | Part 8 |
| 52 | Background jobs and cron | Part 9 |
| 53 | Evidence, reports and admin | Part 9 |
| 54 | Retention and data-protection workflows | Part 9 |
| 55 | Backups and disaster recovery | Part 9 |
| 56 | Security hardening and threat model | Part 9 |
| 57 | Staging deployment and CD | Part 9 |
| 58 | Face and Re-ID model evaluation | Part 10 |
| 59 | System and ablation evaluation | Part 10 |
| 60 | Full rehearsal, demo and delivery | Part 10 |
