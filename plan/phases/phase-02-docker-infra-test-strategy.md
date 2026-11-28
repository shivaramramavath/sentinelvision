# Phase 02: Docker infra (Redis, Kafka) and test-data strategy

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Local Redis and Kafka with all topics, plus a clear strategy so tests use real services without polluting real data.

## Ready when (definition of ready)
- Phase 01 done
- Docker and Compose installed

## Architecture delta (what this phase changes in the system)
- Adds Redis and Kafka as infrastructure and the test isolation scheme (separate Mongo db, Redis prefix, Kafka prefix, Pinecone namespace, Cloudinary folder).

## Features delivered
- One-command local infra, Kafka topics with retention and DLQs, isolated tests, CI with real services.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None (infrastructure). Kafka topics: frames.raw, detections.person, tracks.updated, matches.candidate, candidates.emitted, camera.events, audit.events and three DLQs.

## Entities and data (Mongo, Redis, Pinecone, files)
- Kafka topics (see list). Redis: none yet.

## Folder structure (files created or changed in this phase)
```text
infra/docker-compose.yml
infra/scripts/create-topics.sh
backend/test/support/namespace.ts
ml-service/tests/conftest.py
tests/data/README.md
```

## Task summary (each task ends with one commit)
1. Compose file. infra/docker-compose.yml with redis:7-alpine (appendonly, volume, healthcheck) and apache/kafka single-node KRaft (internal and host listeners, volume, healthcheck), one network sentinel-net.
   - Commit: `chore(infra): add redis and kafka compose`
2. Topic script. Idempotent infra/scripts/create-topics.sh: frames.raw (6 partitions, 10 min retention), detections.person (6), tracks.updated (6), matches.candidate (3), candidates.emitted (3), camera.events (3), audit.events (1), and DLQs frames.raw.dlq, tracks.updated.dlq, matches.candidate.dlq (1 each); 7 days retention elsewhere.
   - Commit: `chore(infra): add kafka topic script`
3. Infra scripts. infra:up, infra:down, infra:topics, infra:reset (confirmation required).
   - Commit: `chore(infra): add infra scripts`
4. Test isolation rules. Tests use a separate Mongo database (sentinel_test), Redis DB index 15, Kafka topics prefixed test., Pinecone namespace test, Cloudinary folder sentinel/test. Add global setup and teardown helpers that clean only those.
   - Commit: `test(infra): isolation helpers`
5. Test data convention. tests/data folders hold real files only; large or sensitive files stay outside git (document the external location). Add .gitignore rules.
   - Commit: `docs: test data convention`
6. CI services. Add Redis and Kafka service containers to the CI integration job.
   - Commit: `ci: add redis and kafka services`

## Detailed instructions (do these in order)
**Task 1: Compose file**
1. In `infra/docker-compose.yml` define network `sentinel-net`. Add `redis` from `redis:7-alpine` with command `redis-server --appendonly yes`, a named volume, port `6379:6379` and a healthcheck `redis-cli ping`.
2. Add `kafka` from `apache/kafka` in single-node KRaft mode. Configure two listeners: `PLAINTEXT://kafka:9092` for containers and `EXTERNAL://localhost:9094` for host apps; set `KAFKA_ADVERTISED_LISTENERS` accordingly and a named volume. Healthcheck runs `kafka-topics.sh --bootstrap-server localhost:9092 --list`.
3. `docker compose up -d`, wait for `healthy`, and verify with `docker compose ps`. Commit.

**Task 2: Topic script**
1. Write `infra/scripts/create-topics.sh` using `kafka-topics.sh --create --if-not-exists` with the partition counts and retention from the phase table. Set `retention.ms=600000` for `frames.raw` and `604800000` for 7 day topics.
2. Create DLQ topics with 30 day retention. Run the script twice and confirm there is no error.
3. List topics and compare with the table. Commit.

**Task 3: Infra scripts**
1. Add package scripts `infra:up`, `infra:down`, `infra:topics`, `infra:reset`. `infra:reset` must ask for typed confirmation before `docker compose down -v`.
2. Document each command in RUNBOOK. Commit.

**Task 4: Test isolation**
1. In the API test support folder create `withTestNamespace()` that generates a run id and returns Mongo database name `sentinel_test_{run}`, Redis key prefix and Kafka topic prefix `test.{run}.`; teardown deletes only those.
2. Add the Python equivalent as a pytest fixture in `conftest.py`.
3. Prove isolation: write a test that creates data under one namespace and checks another namespace cannot see it. Commit.

**Task 5: Test data convention**
1. Create `tests/data/README.md` stating that data files must be real, that large or sensitive files stay outside git, and where the external location is.
2. Add `.gitignore` rules for `tests/data/**` except the README. Commit.

**Task 6: CI services**
1. Add Redis and Kafka as service containers (or a compose step) to the integration job in CI; wait for health before tests.
2. Push and confirm the job can connect to both. Commit.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `TestNamespace` (shape only). Base classes: none. Polymorphism: not applicable.
- Why: isolation is data and scripts here. The namespace helper is a plain factory so every test creates its own scope.

## Database responsibility (which store and why)
No application database. Redis and Kafka are started as infrastructure; Redis will hold cache, sessions, locks, queues; Kafka will carry pipeline events (justified by frame streaming in later phases).

## Implementation notes
- Kafka listeners: one internal (`kafka:9092` for containers) and one external (`localhost:9094` for host apps); document which URL each app uses.
- Retention for `frames.raw` is 10 minutes because it only holds pointers; keep the Redis frame TTL (600 s) equal to it.
- Test isolation helper API: `withTestNamespace()` returns prefixed Mongo db name, Redis key prefix `t:{runId}:`, Kafka topic prefix; teardown removes only that prefix.

## Data schema
None (infrastructure). Topic definitions are the schema of this phase:
```text
frames.raw           6 partitions  retention 10m   key=cameraId
detections.person    6             7d              key=cameraId
tracks.updated       6             7d              key=cameraId
matches.candidate    3             7d              key=caseId
candidates.emitted   3             7d              key=caseId
camera.events        3             7d              key=cameraId
audit.events         1             7d              key=none
*.dlq                1             30d
```

## Types and contracts
```ts
// shared by api test helpers
export interface TestNamespace { runId: string; mongoDb: string; redisPrefix: string; topicPrefix: string }
```

## Server changes
- `infra/docker-compose.yml`, `infra/scripts/*.sh`, `tests/support/namespace.ts` (api) and `tests/conftest.py` (ml).

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- SRP: one script per task (up, topics, reset). Infrastructure is declarative; tests receive a namespace object (DIP) instead of reading global env.

## Acceptance criteria (all must be shown with real output)
- both containers healthy
- topic script runs twice without error
- a test message round-trips on a scratch topic
- CI integration job reaches Redis and Kafka

## Rollback
infra:down and remove volumes; no application data exists yet

## Docs to update
ENVIRONMENT, RUNBOOK, EVENTS (topic table), ARCHITECTURE (mark Redis, Kafka built), TESTING (isolation rules), PROGRESS, CHANGELOG

## Do NOT
add MediaMTX or application code that uses Redis or Kafka

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
