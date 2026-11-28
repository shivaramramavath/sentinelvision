# Features

Status: `planned`, `in progress`, `done`, `BLOCKED` (missing data, licensed dataset, trained model or credential).

| Phase | Area | Features delivered | Status |
|---|---|---|---|
| 01 | Monorepo and CI pipeline | Monorepo, health routes, lint, format, commit hooks, CI pipeline. | planned |
| 02 | Docker infra (Redis, Kafka) and test-data strategy | One-command local infra, Kafka topics with retention and DLQs, isolated tests, CI with real services. | planned |
| 03 | MongoDB, Pinecone and Cloudinary adapters | Typed config with fail-fast validation, Mongo connection, Pinecone and Cloudinary adapters, startup connection check. | planned |
| 03b | Migrations and index management | migrate up/down/status, drift check, migration lock, CI verification. | planned |
| 04 | NestJS core skeleton | Versioned `/api/v1`, structured logs, consistent errors, readiness checks, API docs. | planned |
| 05 | Redis cache and BullMQ foundation | Cache-aside with stampede protection, O(1) list invalidation by version counter, distributed lock, queue factory with retries, template-method processors and publishers, write-behind buffer. | planned |
| 05b | Worker app, unit of work and transactional outbox | Reliable event publishing after commit; background work isolated from the API. | planned |
| 06 | FastAPI skeleton | ML health and readiness, service token auth, lazy model registry, stage runner with timings. | planned |
| 07 | Next.js shell and design system | Black-and-white design system, light and dark, icon-rail sidebar, bottom tabs on mobile, command palette, route stubs. | planned |
| 07b | Frontend rendering foundation | Skeletons for every view type, per-slot error isolation, admin System status slot with real readiness data, ESLint boundary rule. | planned |
| 08 | API and event contracts | Typed client that cannot drift, validated events, versioning policy. | planned |
| 09 | Observability baseline | Trace ids across web, API, ML and Kafka headers; Prometheus metrics; Grafana dashboards; slow request logs; alert rules. | planned |
| 10 | Data collection, consent and annotation | Data plan, consent forms, recording protocol, annotation protocol, dataset splits, storage rules. | planned |
| 11 | Offline ML feasibility spike | Gate pass-rate analysis, separability (AUC, EER), latency benchmarks, go/no-go decision. | planned |
| 11b | Experiment tracking and dataset versioning | Every run logged with params, metrics, artifacts, dataset hash, git sha, seed. | planned |
| 12 | Registration, email verification and password reset | Register, verify email, resend, forgot and reset password via Brevo; password policy; domain events. | planned |
| 13 | Login, access token and refresh token | Login with throttling, refresh rotation, logout, me, immediate session invalidation. | planned |
| 14 | Session management and reuse detection | List and revoke sessions, per-role limits, theft detection, revoke on password change or disable. | planned |
| 15 | Roles, permissions and four-eyes guard | Five roles, permission map, user admin API, permission endpoint. | planned |
| 16 | OAuth sign-in (Google and GitHub) | Google and GitHub sign-in, safe account linking, one-time code handoff. | planned |
| 17 | Frontend auth and protected routes | Auth pages, role-aware navigation, 403 page, per-role e2e tests. | planned |
| 18 | Step-up authentication and profile | Password or emailed OTP step-up, protected sensitive actions, profile and sessions UI. | planned |
| 19 | Audit ledger (hash chain) | Record auth and later events, verify chain, search ledger. | planned |
| 20 | Camera entity and CRUD | Camera CRUD, map list, audited RTSP reveal. | planned |
| 21 | Mobile registration and admin approval | Mobile register and login, device request, admin approve, reject, revoke. | planned |
| 22 | Socket gateway | Authenticated sockets, rooms with permission checks, live device updates, connection indicator. | planned |
| 23 | MediaMTX infra and path provisioning | Provisioned paths, MediaMTX auth hook skeleton, ffmpeg test runbook. | planned |
| 24 | CCTV ingest and live preview | RTSP pull with AI substream, authenticated live preview in the browser. | planned |
| 25 | Mobile WebRTC publishing | Approved devices stream their camera; revoke stops the stream. | planned |
| 26 | Mobile resilience | Survives network switches, adapts quality, warns on background and low battery. | planned |
| 27 | Heartbeat and camera status | Accurate online/offline status with live UI. | planned |
| 28 | Clock synchronisation | NTP-style sync, median offsets, manual CCTV override. | planned |
| 29 | Cameras page, map and topology | Map markers, FOV cones, click-to-place, topology editor, camera detail modal. | planned |
| 30 | Case entity and CRUD | Case CRUD, lifecycle with reasons, list and form UI, detail shell. | planned |
| 31 | Reference photo upload and storage | Upload 1-5 photos, sanitise, hash, store, signed reads. | planned |
| 32 | Camera consent and purpose registry | Consent records, enforcement, badges and warnings. | planned |
| 33 | ML detection and quality gate service | Person and face detection, pose, gate predicates, quality score, gate report. | planned |
| 34 | Embeddings and enrollment | Face and body vectors in Pinecone with `embeddingVersion`; automatic enrollment; cleanup when a case is no longer active. | planned |
| 35 | Frame sampler and Kafka | RTSP stream reading, adaptive fps, motion gate, drop policy, metrics. | planned |
| 36 | Detection, tracking and the consumer | Per-camera tracks, gated crops, scheduled batched embeddings, DLQ. | planned |
| 37 | Matcher, pose weighting and per-camera normalisation | Pinecone matching, pose weights, case scores, per-camera statistics, score explanation. | planned |
| 38 | Temporal consistency and camera plausibility | Temporal consistency, camera plausibility with clock offsets and topology. | planned |
| 38b | Re-ID training pipeline | Re-ID training and evaluation with MLflow logging, cross-domain protocol, hashed artifact export. | planned |
| 39 | Fusion training and calibration | Logistic and GBT fusion, isotonic or Platt calibration, ECE reports. | planned |
| 39b | Model registry and artifact integrity | Verified loading, activation and rollback, blue and green index swap. | planned |
| 40 | Hard negatives, corroboration and candidate emission | Band mapping, suppression of look-alikes, 2-frame corroboration, candidate events with crops in Redis. | planned |
| 40b | ML verification evidence and trail vectors | Similarity to the previous sighting (face always, body inside the clothing window), runner-up margin, conflict flags, compare endpoint. | planned |
| 41 | ML performance and capacity | Capacity report, parity-checked exports, memory limits. | planned |
| 42 | Candidates and evidence | Idempotent candidate ingestion, evidence storage with hashes and ledger entries, prediction history. | planned |
| 42b | Sightings, dwell merging and stored images | Sightings per case with images for comparison, grouped by local date. | planned |
| 42c | Verification policy, readiness gate and re-evaluation | Auto-verification on by default per case, reason codes, pause banner, re-evaluation, spot-check queue, escalation. | planned |
| 43 | Alerts and notifications | In-app and email alerts with throttling, unread counts, live bell. | planned |
| 44 | Watchlist search | Search by photo, multiple photos and similar cases. | planned |
| 45 | Review and feedback loop | Confirm, reject, second approval, hard negatives, promotion, calibration labels, queue with claims. | planned |
| 46 | Journey reconstruction | Best path and alternatives per case, tracking page with playback. | planned |
| 47 | Command Center and target lock | Overview counts, priority cases, action queue, map layers, target-lock modal. | planned |
| 48 | API performance | Faster list endpoints and documented measurements. | planned |
| 49 | Web performance and responsiveness | Faster loads, smooth long lists, instant-feeling actions. | planned |
| 50 | Accessibility, responsive QA and resilient states | Keyboard use, 360 px layouts, consistent four states, offline banner. | planned |
| 51 | Realtime resilience and chaos tests | Proven recovery from component failures. | planned |
| 51b | ML monitoring and drift detection | Per-version prediction metrics, PSI and KS drift alerts, reviewer precision, retraining trigger. | planned |
| 51c | Learning data policy and dataset builder | Per-case training permission, versioned datasets from human-checked labels only. | planned |
| 51d | Continuous training with gates | Weekly fusion and calibration retraining, conditional Re-ID fine-tuning, gate reports, pending artifacts. | planned |
| 51e | Shadow mode and promotion | Candidate model runs next to the active one; reports, gates, approval, rollback. | planned |
| 52 | Background jobs and cron | db-flush, audit verify, expiry, reconcile, stats integrity, recalibration export, jobs panel. | planned |
| 53 | Evidence, reports and admin | Hash verification, case reports, threshold editor, model activation, system settings. | planned |
| 54 | Retention and data-protection workflows | Retention purge with ledger entries, data-subject workflow, access review. | planned |
| 55 | Backups and disaster recovery | Restore drills, RPO and RTO, backup age on health page. | planned |
| 56 | Security hardening and threat model | Throttling, CSP, authorisation tests, scans. | planned |
| 57 | Staging deployment and CD | Repeatable deploy, smoke tests, rollback. | planned |
| 58 | Face and Re-ID model evaluation | Reproducible face and Re-ID metrics on public data and your split. | planned |
| 59 | System and ablation evaluation | Configurations A-D, ablations, live metrics, scenario breakdown, statistics. | planned |
| 60 | Full rehearsal, demo and delivery | Scripted end-to-end run, demo plan, paper tables generated from results. | planned |

## Product rules (always true)
- A case is a draft until at least one reference photo passes the instant check; tracking continues while it is active or found; only an admin or investigator closes it (needs `cases:close` and step-up).
- Output is always "Possible match" with a band. Sightings are confirmed by a human, or ML-verified automatically only when evidence is confident and the readiness gate passes; any doubt goes to a human; unanswered items are never auto-accepted.
- Auto-verification is on by default per case but runs only when a calibrated model with measured precision is active, no drift alert exists and consent is valid. A kill switch and automatic pause exist.
- Only human-confirmed sightings promote references. Auto-verified sightings never do.
- Stored times are UTC; local dates are derived at read time from the site time zone.
- Non-matching people's biometrics are never persisted (memory only, at most 2 minutes). Per-case hard negatives and trail vectors are deleted with the case.
- A camera is processed only with valid consent. Every candidate, decision and evidence access is in the hash-chained ledger.
- Models change only through verified, hash-checked, audited activation after gates (shadow mode and approval). Training uses gold labels from cases that allow training.
