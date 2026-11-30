# Disaster Recovery & Backup Runbook

## 1. RPO and RTO Targets
| System | RPO | RTO | Recovery Method |
|---|---|---|---|
| MongoDB | 60 min | 30 min | Atlas continuous/hourly snapshot restore to clean cluster |
| Pinecone | 60 min | 45 min | Resumable `backend/scripts/rebuild-vectors.ts` from Mongo + Cloudinary |
| Cloudinary | 0 min | 15 min | Provider-replicated object store + SHA-256 verification |
| Redis | 1 min | 5 min | Disposable cache/sessions; restarts empty and warms automatically |
| Kafka | 5 min | 15 min | MongoDB outbox relay replays uncommitted domain events |

## 2. Loss Tolerance & Secrets Backup
- **Safe to lose**: Redis sessions, active cache entries, and in-memory sampler frames (`frames.raw` within TTL).
- **Zero-loss / Outbox-backed**: Cases, sightings, evidence hashes, audit ledger, and pending domain events (stored in MongoDB outbox).
- **Kafka retention**: `frames.raw` short TTL (minutes); `matches.candidate` & domain topics 7 days.
- **Secrets backup**: Store `.env` / KMS secrets in an encrypted vault (e.g. 1Password / AWS Secrets Manager / age-encrypted offline backup) outside the cluster; rotate `JWT_*` and service tokens after any host compromise.

## 3. Clean-Machine Recovery Steps
1. Provision clean host with Docker Compose / MongoDB / Redis / Kafka / MediaMTX and restore encrypted `.env` secrets.
2. Restore latest MongoDB Atlas snapshot (`RPO <= 60m`, `RTO <= 30m`) and verify `audit_ledger` integrity (`GET /admin/audit/verify`).
3. Run `pnpm --filter backend migrate` (idempotent index check).
4. Start `api`, `worker`, `ml-service`, and `frontend`; verify `/api/v1/health`.
5. Run `rebuild-vectors.ts` against a new versioned Pinecone index, verify top-K parity, and swap `ACTIVE_VECTOR_INDEX`.

## 4. Drill Log
- **Scratch Atlas restore drill & live Pinecone vector rebuild**: `BLOCKED` (requires live MongoDB Atlas & Pinecone API credentials; never run drills against production data).
