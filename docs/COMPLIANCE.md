# Compliance

Status: in progress (started in Phase 32; extended in phases 51c and 54).

Working pack mapping DPDP Act 2023 and GDPR principles to features, a DPIA template, privacy notice, camera signage checklist, retention per data class, training-data permission and withdrawal. Needs review by the institution's legal or data-protection officer; not legal advice.

## Camera Consent & Purpose Registry (Phase 32)

- **Purpose restriction**: Every `ConsentRecord` is bound to `purpose: 'missing-person-search'`. Secondary or general surveillance purposes are not permitted.
- **Required fields**: `authorisationRef`, `owner`, `legalBasis`, `validFrom`, `validTo`, and `signageConfirmed`.
- **AI eligibility rule** (`DefaultConsentPolicy.isAiEligible`): A camera is eligible for AI substream provisioning (`cam_{id}_ai`) and sampler discovery (`GET /internal/cameras/active`) **only if** it has an unrevoked `ConsentRecord` with `validFrom <= now <= validTo` and `signageConfirmed === true`.
- **14-day expiry warning**: Cameras within 14 days of `validTo` enter `expiring` state, display an amber badge/ring, and trigger admin notifications (`ConsentExpiryJob` every 60 s).
- **Revocation & step-up**: Creating, renewing, or revoking consent requires `cameras:manage` and step-up authentication (`@RequireStepUp()`), writes immutable audit entries (`consent.created`, `consent.renewed`, `consent.revoked`), immediately removes `cam_{id}_ai` from MediaMTX, and publishes `camera.events` (`OFFLINE`, `reason: 'consent_revoked'`) to Kafka.
