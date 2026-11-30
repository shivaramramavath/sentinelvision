# Events, Queues and Cron

Status: contracts defined & validated (`contracts/events/*.v1.json`, `AjvEventValidator`, `ml-service/src/core/types/events.py`); policy in `docs/CONTRACTS.md`. Every integration event carries `schemaVersion`, `eventId`, `ts`. For each event define: name, version, producer, consumer, schema, delivery guarantee, retry, dead-letter handling, idempotency, ordering. Delivery is **at-least-once** (transactional outbox); consumers are idempotent (Redis `SET NX evt:{id}` plus unique indexes). Never assume exactly-once.

## Transactional outbox
A use case writes its data and an `outbox` row in one Mongo transaction. The relay (worker) claims pending rows, dispatches by type (queue, Kafka, domain event bus), marks them sent, retries with backoff and marks failed after N attempts with an alert.

## Socket events (`/realtime`, Redis adapter, JWT handshake)
Rooms: `user:{id}`, `sid:{sid}`, `role:{role}`, `case:{id}` (`cases:read`), `camera:{id}` (`cameras:read`).
Client subscriptions: `subscribe.case` (`{ caseId }`), `subscribe.camera` (`{ cameraId }`), `unsubscribe` (`{ room }`).
| Event | Phase |
|---|---|
| candidate.created, candidate.updated | 42, 45 |
| sighting.created, sighting.updated, sighting.trail.changed | 42b, 42c |
| camera.status, camera.sighting | 27 (implemented), 42 |
| journey.updated | 46 |
| alert.new | 43 |
| review.completed | 45 |
| device.pending, device.updated | 22 (implemented) |
| case.updated, reference.updated | 30, 34 |

## Kafka topics
| Topic | Partitions | Key | Producer | Consumer | Retention |
|---|---|---|---|---|---|
| frames.raw | 6 | cameraId | sampler (Phase 35 built) | ML pipeline | 10 min (600000 ms) |
| detections.person | 6 | cameraId | ML | ML | 7 d (604800000 ms) |
| tracks.updated | 6 | cameraId | ML (Phase 36 built) | ML | 7 d (604800000 ms) |
| matches.candidate (with optional evidence & verification blocks, version 1) | 3 | caseId | ML (Phase 40/40b built) | worker | 7 d (604800000 ms) |
| candidates.emitted | 3 | caseId | worker (Phase 42 built) | worker | 7 d (604800000 ms) |
| camera.events | 3 | cameraId | worker | sampler | 7 d (604800000 ms) |
| audit.events | 1 | none | all | worker | 7 d (604800000 ms) |
| frames.raw.dlq, tracks.updated.dlq, matches.candidate.dlq | 1 each | - | consumers | operations | 30 d (2592000000 ms) |

## BullMQ queues (processors run in the worker)
email, enroll-reference, evidence-store, audit-write (concurrency 1), feedback, report-pdf, notification-fanout, watchlist-sync, db-flush, cleanup, stream-provision, trail-sync, journey, dataset-build, reindex. Each extends `BaseProcessor`, is idempotent and retries with backoff.

## Redis pub/sub
`hardneg:invalidate`, `models:changed`, `thresholds:changed`.

## Internal Domain Events (Phase 51b)
`model.retraining.requested`, `verification.override.high`.

## Internal Domain Events (Phase 51d)
`training.run.pending_approval`.

## Internal Domain Events (Phase 52)
`jobs.executed`, `jobs.audit.verified`, `jobs.needs_human.reminder`, `jobs.case.stale_reminder`, `jobs.reconcile.enqueue_missing`, `jobs.recalibration.exported`.

## Internal Domain Events (Phase 54)
`compliance.retention.purged`, `compliance.consent.expired`, `compliance.data_request.created`, `compliance.data_request.updated`, `compliance.legal_hold.changed`.

## Cron jobs (extend `BaseScheduledJob`, Redis lock per job, run in the worker)
| Schedule | Job |
|---|---|
| 15 s / 30 s | CCTV readiness poller / offline sweeper |
| 1 min | db-flush; outbox relay loop |
| 10 min | needs-human reminders and escalation |
| hourly | audit verify; device and token expiry |
| daily | stale and long-open case reminders; reconcile; stats integrity; retention purge; consent expiry; model metrics; shadow report |
| weekly | training scheduler (fusion and calibration; Re-ID when allowed) |
| monthly | access review report |
