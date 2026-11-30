# Compliance

Status: in progress (started in Phase 32; extended in phases 51c and 54).

Working pack mapping DPDP Act 2023 and GDPR principles to features, a DPIA template, privacy notice, camera signage checklist, retention per data class, training-data permission and withdrawal. Needs review by the institution's legal or data-protection officer; not legal advice.

## Camera Consent & Purpose Registry (Phase 32)

- **Purpose restriction**: Every `ConsentRecord` is bound to `purpose: 'missing-person-search'`. Secondary or general surveillance purposes are not permitted.
- **Required fields**: `authorisationRef`, `owner`, `legalBasis`, `validFrom`, `validTo`, and `signageConfirmed`.
- **AI eligibility rule** (`DefaultConsentPolicy.isAiEligible`): A camera is eligible for AI substream provisioning (`cam_{id}_ai`) and sampler discovery (`GET /internal/cameras/active`) **only if** it has an unrevoked `ConsentRecord` with `validFrom <= now <= validTo` and `signageConfirmed === true`.
- **14-day expiry warning**: Cameras within 14 days of `validTo` enter `expiring` state, display an amber badge/ring, and trigger admin notifications (`ConsentExpiryJob` every 60 s).
- **Revocation & step-up**: Creating, renewing, or revoking consent requires `cameras:manage` and step-up authentication (`@RequireStepUp()`), writes immutable audit entries (`consent.created`, `consent.renewed`, `consent.revoked`), immediately removes `cam_{id}_ai` from MediaMTX, and publishes `camera.events` (`OFFLINE`, `reason: 'consent_revoked'`) to Kafka.

## Training Data Permission, Gold-Label Policy & Withdrawal (Phase 51c)

- **Opt-in per case (`allowTraining`)**: Cases default to `allowTraining: false`. Enabling or withdrawing training permission requires `learning:manage` + `@RequireStepUp()` (`PATCH /cases/:id/allow-training`) with a `trainingConsentRef`.
- **Gold-label restriction (`GoldLabelPolicy`)**: Datasets include only human-checked labels (`human_confirmed`, `human_rejected`, `spot_check`). Auto-verified sightings without human review are excluded from weight training.
- **No non-match data**: `DatasetBuilderService` reads exclusively from stored `evidence` of allowed cases (`allowTraining: true`). It has no read path to Redis frame/track memory or non-match embeddings.
- **Case-disjoint splits & retention**: Splits (`train`/`val`/`test`) are assigned per case so the same person never appears in both training and evaluation. `TrainingDataset` documents carry `expiresAt`; withdrawing a case (`allowTraining: false`) records `trainingWithdrawnAt` and soft-deletes any datasets referencing that case.

## DPDP Act 2023 & GDPR Mapping, DPIA & Signage Pack (Phase 54 — Pending Legal/DPO Review)

> **Notice**: Working compliance pack only; must be reviewed and approved by the institution's qualified legal or data-protection officer before production deployment.

| Principle | DPDP Act 2023 / GDPR Ref | SentinelVision Implementation |
|---|---|---|
| Purpose Limitation | DPDP §4–6 / GDPR Art. 5(1)(b) | `ConsentRecord.purpose = 'missing-person-search'`; `DefaultConsentPolicy.isAiEligible` gates AI substreams |
| Data Minimisation | DPDP §6 / GDPR Art. 5(1)(c) | Non-matching frames/vectors stay in RAM/Redis (`max_unseen_ms`) and are never persisted |
| Storage Limitation | DPDP §8(7) / GDPR Art. 5(1)(e) | `ConfigRetentionPolicy` + `RetentionPurgeService` purge expired candidates, sightings, evidence, notifications, reports, training datasets (`legalHold` exempt) |
| Data-Subject Rights | DPDP §11–13 / GDPR Art. 15–17 | `DataRequest` (`access`, `erasure`) workflow via `GET/POST /admin/data-requests`, `PATCH /admin/data-requests/:id` |
| Security & Audit | DPDP §8(5) / GDPR Art. 32 | Step-up auth (`@RequireStepUp`), RBAC deny-by-default, SHA-256 hash-chained `audit_ledger`, authenticated signed URLs |

### DPIA Template (System Facts)
- **Processing**: Automated facial & Re-ID matching against an enrolled missing-person watchlist on consented campus CCTV/mobile streams.
- **Mitigations**: No non-match biometric persistence; `GoldLabelPolicy` excludes unreviewed auto-verified sightings from weight training; `ReadinessGate` + `AutoPauseService` halt auto-verification on drift or >5% override rate.

### Camera Signage Checklist
- [ ] Visible notice at every monitored zone entry stating `missing-person-search` purpose, data fiduciary contact, and retention window.
- [ ] `ConsentRecord.signageConfirmed = true` verified before enabling `cam_{id}_ai`.
