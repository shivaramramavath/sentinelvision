# Phase 57: Staging deployment and CD

**Part 9: Operations and compliance** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A repeatable deployment to a staging environment with smoke tests and rollback.

## Ready when (definition of ready)
- Phase 56 done
- a server or cloud account, a domain

## Architecture delta (what this phase changes in the system)
- Adds production images, proxy, TURN and CD to staging.

## Features delivered
- Repeatable deploy, smoke tests, rollback.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /stream/ice-servers`.

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
Dockerfile.web  Dockerfile.api  Dockerfile.ml  Dockerfile.ml.cuda  infra/caddy/Caddyfile  infra/coturn/turnserver.conf  .github/workflows/deploy-staging.yml  scripts/smoke.sh
backend/modules/stream/services/ice-servers.service.ts
```

## Task summary (each task ends with one commit)
1. Production Dockerfiles (multi-stage, non-root, healthchecks) for web, api and ml with CPU and CUDA variants.
   - Commit: `chore(infra): production images`
2. Reverse proxy with TLS (Caddy or Nginx) in front of web and api, WebRTC and TURN port notes and configuration for phones on mobile data.
   - Commit: `chore(infra): proxy tls and webrtc ports`
3. Environment and secret management (no secrets in images or git); release steps run index scripts and migrations.
   - Commit: `chore(infra): secrets and release steps`
4. CD pipeline deploying to staging on merge to main, then running smoke tests (health, login, camera status, test candidate path).
   - Commit: `ci: staging deploy and smoke tests`
5. Rollback procedure and a tested rollback to the previous image.
   - Commit: `docs: rollback procedure`

## Detailed instructions (do these in order)
**Task 1: Images**
1. Multi-stage Dockerfiles, non-root, healthchecks, pinned bases; CUDA variant for ML. Commit.

**Task 2: Proxy and TURN**
1. Caddy or Nginx with TLS; coturn for WebRTC on mobile networks; `GET /stream/ice-servers` returns short-lived credentials. Commit.

**Task 3: Secrets and release**
1. Secret management outside git; release steps run migrations then deploy ML, API, web. Commit.

**Task 4: CD and smoke**
1. Deploy to staging on merge; smoke test health, login, camera status and the candidate path. Commit.

**Task 5: Rollback**
1. Document and test rolling back to the previous image. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IIceServerProvider`. Implements: `CoturnIceServerProvider`.

## Database responsibility (which store and why)
Managed MongoDB, Pinecone, Cloudinary, Redis; migrations as release step.

## Frontend rendering and component boundaries
- Footer shows build version on the admin health page.

## Implementation notes
- Images: multi-stage, non-root user, pinned base digests, `HEALTHCHECK` for each service. CUDA variant for ML.
- WebRTC from phones on mobile data usually needs a TURN server; document and configure one (coturn) with credentials from the API (time-limited).
- Release order: run migrations and index scripts, deploy ML and API, then web; smoke tests gate promotion.

## Data schema
None.

## Types and contracts
```ts
export interface IceServersResponse { iceServers: { urls: string[]; username?: string; credential?: string }[]; ttlSec: number }
```

## Server changes
- `GET /stream/ice-servers` (authenticated) returning TURN credentials; `Dockerfile.*`, `infra/caddy/Caddyfile`, `.github/workflows/deploy-staging.yml`, `scripts/smoke.sh`.

## Client changes
- WHIP and WHEP clients fetch ICE servers before connecting.

## UI specification
- Admin health page shows build version and commit SHA in the footer; mobile stream page shows a "Using relay (TURN)" chip when relayed.

## SOLID and design patterns
- Adapter (deployment targets), Strategy (ICE server selection), SRP, OCP.

## Acceptance criteria (all must be shown with real output)
- a merge deploys automatically and passes smoke tests
- a deliberate bad release is rolled back in minutes
- a phone on mobile data can stream to staging

## Rollback
redeploy the previous image tag

## Docs to update
RUNBOOK, ENVIRONMENT, ARCHITECTURE, SECURITY, PROGRESS, CHANGELOG, TESTING

## Do NOT
expose internal ports (MediaMTX API, Kafka, Redis)

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
