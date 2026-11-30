# Threat Model (STRIDE)

Status: built (Phase 56).

## 1. Web Application (`frontend/`)
| Asset | STRIDE | Threat | Mitigation | Residual Risk | Test Reference |
|---|---|---|---|---|---|
| Access JWT & session | Information Disclosure / Spoofing | XSS stealing tokens from `localStorage`/`sessionStorage` | Access JWT stored in memory only (Zustand `auth.store`); refresh token in `httpOnly`, `Secure`, `SameSite=Lax` cookie (`sv_rt`); CSP + `X-Frame-Options` | Compromised browser extension can read DOM/memory | `tests/security/security-hardening.spec.ts` |
| Camera & Geolocation APIs | Elevation of Privilege | Unauthorized sensor access on non-mobile pages | `Permissions-Policy: camera=(self), geolocation=(self)` scoped via `next.config.ts` headers on `/mobile/*` | Browser must support `Permissions-Policy` | `frontend/next.config.ts` |
| UI Error & Toast Outputs | Information Disclosure | Stack traces or PII leaked to user | `SegmentError` / `ErrorBoundary` show safe reference ID only; `messages/en.ts` maps error codes | Misconfigured dev `NODE_ENV` | `frontend/tests/unit/a11y-resilience.test.tsx` |

## 2. API (`backend/apps/api`)
| Asset | STRIDE | Threat | Mitigation | Residual Risk | Test Reference |
|---|---|---|---|---|---|
| ID-scoped REST routes (`/cases/:id`, `/evidence/:id`, `/reports/:id`) | Elevation / Info Disclosure | IDOR / cross-case or role bypass | Global `JwtAuthGuard`, `DenyByDefaultGuard`, `RolesGuard`, `PermissionsGuard`, `@RequireStepUp()` | New route missing `@Permissions` fails closed (`DenyByDefaultGuard`) | `tests/security/security-hardening.spec.ts` |
| Auth endpoints (`/auth/login`, `/auth/refresh`) | DoS / Spoofing | Brute-force & token replay | Redis-backed throttling (`throttle.config.ts`), rotating `sv_rt` sessions revoking all on reuse | Distributed botnet across IPs | `tests/security/security-hardening.spec.ts` |
| HTTP origins & headers | Tampering / Info Disclosure | Cross-origin abuse & MIME sniffing | `cors.config.ts` allowlist + `helmet.config.ts` + body size limits | Misconfigured `CORS_ORIGINS` env | `backend/libs/common/security/` |

## 3. Worker, Queues & Outbox (`backend/apps/worker`)
| Asset | STRIDE | Threat | Mitigation | Residual Risk | Test Reference |
|---|---|---|---|---|---|
| BullMQ jobs & cron | Tampering / DoS | Duplicate execution or poison jobs | Redis distributed locks (`lock:job:*`), `BaseProcessor` 3-retry DLQ, `WriteBehindBuffer` atomic `RENAME` | Redis outage pauses queues until reconnect | `backend/test/unit/jobs-framework.spec.ts` |
| Audit Ledger (`audit_ledger`) | Repudiation / Tampering | Log truncation or alteration | Append-only SHA-256 hash-chained ledger + `GET /admin/audit/verify` + hourly `AuditVerifyJob` | Compromised DB admin key could rewrite history if unverified | `backend/test/unit/jobs-framework.spec.ts` |

## 4. ML Service (`ml-service/`)
| Asset | STRIDE | Threat | Mitigation | Residual Risk | Test Reference |
|---|---|---|---|---|---|
| Image fetchers | Tampering / Info Disclosure | SSRF to internal metadata IPs or arbitrary hosts | `CloudinaryAllowlist` (`ml-service/src/core/url_allowlist.py`) permits `https://res.cloudinary.com/{cloud}/...` only, rejecting IPs, non-HTTPS, and redirects | Compromised Cloudinary account | `ml-service/tests/unit/test_url_allowlist.py` |
| Model artifacts & `/match` | Tampering / Info Disclosure | Unverified weights or biometric persistence | `VerifiedArtifactLoader` SHA-256 check; `MatchService` zero vector/image persistence | Malicious host root access | `ml-service/tests/unit/test_match_privacy.py` |

## 5. Streams, Storage, Verification & Learning Pipelines
| Asset | STRIDE | Threat | Mitigation | Residual Risk | Test Reference |
|---|---|---|---|---|---|
| RTSP / MediaMTX & Evidence | Spoofing / Info Disclosure | Unauthorized stream publish or unauthenticated crop access | MediaMTX HTTP auth (`POST /internal/mediamtx/auth`), 5-min single-path publish tokens, EXIF/GPS strip, 300s signed URLs + SHA-256 verification | Leaked signed URL valid for <= 300 s | `backend/test/unit/evidence-reports-admin.spec.ts` |
| Verification & Learning | Tampering / Elevation | Reference poisoning or training on passers-by | `GoldLabelPolicy` (`human_confirmed`, `human_rejected`, `spot_check` only), `allowTraining` default `false`, `ReadinessGate` + `AutoPauseService` | Colluding malicious reviewers (mitigated by 4-eyes) | `backend/test/unit/learning-privacy.spec.ts` |
