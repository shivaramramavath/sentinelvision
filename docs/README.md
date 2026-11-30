# SentinelVision AI: Documentation

Evidence-gated, human-verified (and automatically verified when confident) cross-camera missing-person search: face and Re-ID fusion, calibrated confidence, multi-day route on a map, tamper-evident custody and a full ML lifecycle (data, training, registry, shadow mode, monitoring).

> **Rule:** docs describe what is built. Everything is `planned` until its phase is finished and verified. Update docs in the same phase as the code. Source of truth for tasks: the 73 phase files.

| File | Purpose |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Components, layers (backend, frontend, ML), worker and outbox, patterns |
| [FEATURES.md](FEATURES.md) | Feature list with phase and status |
| [CODEMAP.md](CODEMAP.md) | Repository structure and files created per phase |
| [DATA_FLOW.md](DATA_FLOW.md) | Flows: onboarding, case, live pipeline, verification, route, learning |
| [DATA_MODEL.md](DATA_MODEL.md) | Mongo, Redis, Pinecone, file entities per phase, cache table |
| [API.md](API.md) | Routes, sockets, ML endpoints per phase |
| [EVENTS.md](EVENTS.md) | Sockets, Kafka, outbox, queues, cron, event rules |
| [SECURITY.md](SECURITY.md) | Auth, RBAC, privacy, verification safeguards |
| [DECISIONS.md](DECISIONS.md) | Architecture decision records |
| [ENVIRONMENT.md](ENVIRONMENT.md) | Environment variables and setup |
| [RUNBOOK.md](RUNBOOK.md) | Run, debug, recover |
| [TESTING.md](TESTING.md) | Test strategy, datasets, ML and verification metrics |
| [PROGRESS.md](PROGRESS.md) | Phase tracker |
| [CHANGELOG.md](CHANGELOG.md) | Changes per phase |
| [GLOSSARY.md](GLOSSARY.md) | Terms |
| [PERFORMANCE.md](PERFORMANCE.md), [CONTRACTS.md](CONTRACTS.md), [MIGRATIONS.md](MIGRATIONS.md), [FRONTEND_RENDERING.md](FRONTEND_RENDERING.md), [DATA_PLAN.md](DATA_PLAN.md), [COMPLIANCE.md](COMPLIANCE.md), [THREAT_MODEL.md](THREAT_MODEL.md) | Created by later phases |
| [RECOVERY.md](RECOVERY.md) | RPO / RTO, backup restore, Pinecone rebuild |
| [DEMO.md](DEMO.md) | Demo script and rehearsal runbook (Phase 60) |
| [RESULTS.md](RESULTS.md) | Evaluation results tables — BLOCKED pending Phase 10 data (Phase 60) |
| [LIMITATIONS.md](LIMITATIONS.md) | Observed limitations, failure modes and ethics (Phase 60) |
| [HANDOVER.md](HANDOVER.md) | Credentials checklist, operator guide, runbook summary (Phase 60) |

## Doc update rules
| Change | Update |
|---|---|
| New module, class, folder | CODEMAP |
| New route, socket event, ML endpoint | API |
| New entity, field, index, Redis key, vector namespace | DATA_MODEL |
| New topic, queue, cron job, event, outbox type | EVENTS |
| Changed flow or component | ARCHITECTURE, DATA_FLOW |
| Feature status change | FEATURES |
| New env var | ENVIRONMENT |
| Design choice | DECISIONS |
| Every phase | PROGRESS, CHANGELOG, TESTING |
