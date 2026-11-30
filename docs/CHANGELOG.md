# Changelog

One entry per phase, newest first. Format: Added, Changed, Removed, Docs updated.

## Unreleased

### Phase 60: Full rehearsal, demo and delivery (2026-11-30)
- Added: `scripts/rehearsal/{run,steps}.ts` (`RehearsalStep` interface + `BaseRehearsalStep` Template Method + 11 concrete steps, `RehearsalRunner` with JSONL log), `tsconfig.scripts.json` (root-level TypeScript config for rehearsal scripts), `scripts/export-paper-tables.{ts,mjs}` (`ITableParser` / `BaseTableParser` / `TestingMdParser` / `ResultsMdParser` / `PaperTableExporter`; `pnpm export-tables` → `docs/paper-tables.json` with 11 tables, 231 measured, 125 BLOCKED cells), `docs/DEMO.md` (10-scene demo script with screen-capture plan, best-path and failure-case scripts, rehearsal checklist), `docs/RESULTS.md` (paper tables with BLOCKED placeholders and re-run commands), `docs/LIMITATIONS.md` (6 ML + 4 system + 3 ops + 4 privacy/ethics sections, all from observed test evidence), `docs/HANDOVER.md` (credentials checklist, start instructions, how-to guides for camera/case/user/model, runbook summary, known gaps).
- Docs updated: `DEMO.md`, `RESULTS.md`, `LIMITATIONS.md`, `HANDOVER.md`, `API.md` (Phase 60 CLI drift fix), `CODEMAP.md` (Phase 60 file list), `README.md` (index), `FEATURES.md`, `PROGRESS.md` (Phase 60 ticked, audit log entry), `CHANGELOG.md`, `TESTING.md`.

### Phase 59: System and ablation evaluation (2026-11-30)
- Added: `eval/configs.py` (`Config`, `CONFIGURATIONS` `A_face`/`B_reid`/`C_fusion`/`D_full`), `eval/run_system.py` (`SystemEvaluator`, calibration-only threshold selection, 15-bin ECE, auto-verification tier with Clopper-Pearson CI), `eval/ablation.py`, `eval/tracking_metrics.py` (`IDF1`, `MOTA`, p50/p95 time-to-alert, false alerts/camera-hour, reviewer minutes), `eval/replay/replay_tool.py`, `eval/scenarios.py` (6 scenarios), `eval/stats.py` (5-seed summary, 1000-resample bootstrap CI, Clopper-Pearson CI, McNemar + Holm-Bonferroni), and `ml-service/tests/unit/test_phase59_eval.py`.
- Docs updated: `TESTING.md`, `PERFORMANCE.md`, `DECISIONS.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 58: Face and Re-ID model evaluation (2026-11-30)
- Added: `eval/common/{types,metrics,loaders}.py` (`EvalResult`, `BaseEvaluator`, `LfwPairsLoader`, `IjbcLoader`, `ReidSplitLoader`, `CampusSplitLoader`, `compute_verification_accuracy`, `compute_roc_auc_tar_far`, `compute_cmc_map`, `compute_pair_similarity_summary`), `eval/face.py` (`FaceEvaluator`), `eval/reid.py` (`ReidEvaluator`), `eval/campus.py` (`CampusEvaluator`), and `ml-service/tests/unit/test_phase58_eval.py`.
- Docs updated: `TESTING.md`, `DECISIONS.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 57: Staging deployment and CD (2026-11-30)
- Added: Multi-stage non-root production Dockerfiles (`Dockerfile.web`, `Dockerfile.api`, `Dockerfile.ml`, `Dockerfile.ml.cuda`), `infra/caddy/Caddyfile`, `infra/coturn/turnserver.conf`, `infra/docker-compose.staging.yml`, `.env.staging.example`, `CoturnIceServerProvider` (`GET /api/v1/stream/ice-servers`) & `ice-servers.service.spec.ts`, frontend WHIP/WHEP ICE server fetch + `"Using relay (TURN)"` chip in `StreamStatus` + build version/SHA footer in `/admin/system`, `scripts/release.sh`, `scripts/smoke.sh`, `scripts/rollback.sh`, and `.github/workflows/deploy-staging.yml`.
- Docs updated: `RUNBOOK.md`, `ENVIRONMENT.md`, `ARCHITECTURE.md`, `SECURITY.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 56: Security hardening and threat model (2026-11-30)
- Added: STRIDE threat model (`docs/THREAT_MODEL.md`), `backend/libs/common/security/{helmet,cors,throttle}.config.ts` (`RedisRateLimiter`, `THROTTLE_POLICIES`, `createCorsOptions`, `createHelmetConfig`), Next.js security & `Permissions-Policy` headers in `frontend/next.config.ts`, ML `CloudinaryAllowlist` (`ml-service/src/core/url_allowlist.py`), `.github/workflows/security.yml`, `ml-service/tests/unit/test_url_allowlist.py`, and `backend/test/unit/security-hardening.spec.ts`.
- Docs updated: `THREAT_MODEL.md`, `SECURITY.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 55: Backups and disaster recovery (2026-11-30)
- Added: `backend/scripts/ops/backup-check.ts` (`RECOVERY_TARGETS`, `checkBackupAge`), `backend/scripts/rebuild-vectors.ts` (`BaseRebuildStep`, `LoadReferencesStep`, `ReenrollVectorsStep`, `ParityVerifyStep`, `runRebuildPipeline`), `frontend/src/features/admin/components/backup-health-card.tsx`, `docs/RECOVERY.md` (RPO/RTO, loss tolerance, secrets backup, clean-machine recovery runbook), and `backend/test/unit/backup-rebuild.spec.ts`.
- Docs updated: `RECOVERY.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 54: Retention and data-protection workflows (2026-11-30)
- Added: 4-layer `ComplianceModule` & `ComplianceQueueModule` (`DataRequest` schema + `20261130-0400-create-data-requests` migration, `ConfigRetentionPolicy`, `RetentionPurgeService` skipping `legalHold` cases with SHA-256 batch hashes, `AccessReviewService`, `CreateDataRequestUseCase`, `UpdateDataRequestUseCase`, `SetLegalHoldUseCase`, `RunRetentionUseCase`, `ComplianceController` `GET/POST /admin/data-requests`, `PATCH /admin/data-requests/:id`, `PATCH /cases/:id/legal-hold`, `GET /admin/compliance/access-review`), frontend `/admin/compliance` (`RetentionForm`, `DataRequestTable`, `AccessReviewCard`, `LegalHoldToggle`), DPDP/GDPR/DPIA pack in `COMPLIANCE.md`, and `backend/test/unit/compliance-retention.spec.ts`.
- Docs updated: `COMPLIANCE.md`, `EVENTS.md`, `DATA_MODEL.md`, `API.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 53: Evidence, reports and admin (2026-11-30)
- Added: `EvidenceVerifyService` (`GET /evidence`, `POST /evidence/:id/verify`) & `/evidence` `EvidenceBrowser`; 4-layer `ReportsModule` & `ReportsQueueModule` (`Report` schema, `PdfReportBuilder`, `ReportProcessor`, `ReportsController` `POST /reports/case/:id`, `GET /reports/:id`, `ReportList`); `AdminThresholdsController` (`GET/PATCH /admin/thresholds` with `validateThresholdBands`, `@RequireStepUp()`, `thresholds:changed` pub/sub) & `/admin/thresholds`; `/admin/users` & `/admin/audit` (with chain verify); `ModelCard`; 4-layer `SettingsModule` (`SystemSetting` schema, `SettingsService`, `SettingsController` `GET/PATCH /admin/settings`, `SettingsForm` on `/admin/settings`); and `backend/test/unit/evidence-reports-admin.spec.ts`.
- Docs updated: `API.md`, `DATA_MODEL.md`, `CODEMAP.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 52: Background jobs and cron (2026-11-30)
- Added: 4-layer `JobsModule` & `JobsQueueModule` (`ScheduledJob` interface, `JobRegistryService` with Redis lock & `jobstatus:{name}`, `ListJobsUseCase`, `RunJobUseCase`, `JobsController` `GET /admin/jobs` & `POST /admin/jobs/:name/run`, 7 concrete jobs `DbFlushJob`, `AuditVerifyJob`, `DeviceExpiryJob`, `RemindersEscalationJob`, `ReconcileJob`, `StatsIntegrityJob`, `RecalibrationExportJob`), frontend `/admin/jobs` (`JobsPanel`), and `backend/test/unit/jobs-framework.spec.ts`.
- Docs updated: `EVENTS.md`, `RUNBOOK.md`, `API.md`, `CODEMAP.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 51e: Shadow mode and promotion (2026-11-30)
- Added: ML `inference/shadow/{runner,recorder}.py` (`ShadowRunner` zero-emit, `ShadowRecorder`), `ShadowReport` schema + `20261130-0300-create-shadow-reports` migration, `ShadowService`, `PromotionService` (shadow-day & regression gates, optional `autoActivateCalibration` excluding `reid`), `ReindexProcessor` (`ModelsQueueModule` in `WorkerModule`) with `ACTIVE_VECTOR_INDEX`/`PREVIOUS_VECTOR_INDEX` swap, `ModelsController` `GET /admin/models/shadow`, `POST /admin/models/:name/:version/promote`, `POST /admin/models/:name/:version/reject`, frontend `ShadowTab`/`ShadowChart`/`PromotionGates`/`PromoteDialog` on `/admin/models`, `test_shadow_runner.py`, and `shadow-promotion.spec.ts`.
- Docs updated: `ARCHITECTURE.md`, `RUNBOOK.md`, `API.md`, `DATA_MODEL.md`, `TESTING.md`, `CODEMAP.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 51d: Continuous training with gates (2026-11-30)
- Added: ML `workers/training/{scheduler,fusion_job,reid_job,gates,gpu_lease,pending_registry}.py` (`TrainingScheduler`, `FusionRetrainer` with replay, `ReidFineTuner` + `GpuLease` live-latency pause, `GateRunner`, `register_pending_artifact`), backend `TrainingRun` schema, `TrainingSchedulerJob` & `GET /admin/training/runs`, frontend `TrainingRuns` on `/admin/models`, and `ml-service/tests/unit/test_training_scheduler_gates.py`.
- Docs updated: `ARCHITECTURE.md`, `EVENTS.md`, `RUNBOOK.md`, `TESTING.md`, `DECISIONS.md`, `CODEMAP.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 51c: Learning data policy and dataset builder (2026-11-30)
- Added: 4-layer `LearningModule` & `LearningQueueModule` (`TrainingDataset` schema + `20261130-0200-create-learning-indexes` migration, `Case.trainingConsentRef`/`trainingWithdrawnAt`, `CalibrationLabel.quality`, `GoldLabelPolicy`, `TrainingPermissionService` with withdrawal purge, `DatasetBuilderService` with case-disjoint splits & SHA-256 manifest, `DatasetBuildProcessor`, `LearningController` `GET /admin/learning/summary`, `POST /admin/learning/datasets`, `PATCH /cases/:id/allow-training`), frontend `/admin/learning` (`LabelCounts`, `TrainingPermissionToggle`, `DatasetTable`), and `backend/test/unit/learning-privacy.spec.ts`.
- Docs updated: `COMPLIANCE.md`, `DATA_MODEL.md`, `DECISIONS.md`, `API.md`, `CODEMAP.md`, `FEATURES.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 51b: ML monitoring and drift detection (2026-11-30)
- Added: ML `monitoring/{metrics,baseline,drift,reviewer_metrics,retraining_policy}.py` (`PredictionMetricsRecorder` + `EmitStage` instrumentation, `BaselineStore`, `PsiKsDriftDetector`, `compute_reviewer_metrics` with bias note, `RetrainingTriggerPolicy`), `ModelMetricDaily` schema + `20261130-0100-create-model-metrics-daily` migration, `ModelMetricsJob`, `ModelMonitoringService` & `GET /admin/models/metrics`, `/admin/models` Monitoring tab with dynamically loaded Recharts (`DriftChart`, `PrecisionChart`, `VolumeChart`), `test_monitoring_drift.py`, and `model-monitoring.spec.ts`.
- Docs updated: `ARCHITECTURE.md`, `DATA_MODEL.md`, `EVENTS.md`, `RUNBOOK.md`, `CODEMAP.md`, `FEATURES.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 51: Realtime resilience and chaos tests (2026-11-30)
- Added: `tests/chaos/{scenarios,runner,backpressure,reconnect-storm,soak}.ts` (`BaseChaosScenario` + 6 fault scenarios), jittered reconnect refetch in `SocketClientManager`, `"Live updates paused"` banner & admin `PipelineDegradedChip`, `infra/grafana/dashboards/slo.json`, `infra/prometheus/slo-alerts.yml`, and `backend/test/unit/chaos-resilience.spec.ts`.
- Docs updated: `RUNBOOK.md`, `PERFORMANCE.md`, `TESTING.md`, `ARCHITECTURE.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 50: Accessibility, responsive QA and resilient states (2026-11-30)
- Added: `SkipLink`, `LiveRegion` (`announcePolite`), `OfflineBanner` (auto-hide on reconnect), `ViewStateRenderer` (`loading`/`empty`/`error`/`ready` + exponential-backoff retry), `ErrorBoundary` + `SegmentError` safe reference ID + `frontend/src/app/forbidden.tsx`, responsive `< md` card layout in `CameraTable` + 44 px touch targets, `frontend/src/messages/en.ts` & `frontend/src/lib/i18n.ts` (`t`, `translateErrorCode`), `@axe-core/playwright` suite (`frontend/tests/e2e/a11y-responsive.spec.ts`), and `frontend/tests/unit/a11y-resilience.test.tsx`.
- Docs updated: `CODEMAP.md`, `TESTING.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 49: Web performance and responsiveness (2026-11-30)
- Added: `LazyCameraMap` & `LazyJourneyMap` (`next/dynamic` `ssr: false`), `VirtualList` (`@tanstack/react-virtual`, 44px rows, >50 row threshold on `CandidateTable`, `CameraTable`, `DataTable`), `usePrefetchOnIntent` & `PrefetchLink`, `useOptimisticAction` & `qk` factory (optimistic alert read/read-all with rollback), `toCloudinaryThumbUrl` + `OptimizedImage` (150ms fade-in, lazy load) + `CloudinaryAdapter.thumbUrl`, `MarkerLayer` rAF throttling, `lighthouserc.json` + `.github/workflows/ci.yml` `lighthouse-budgets` job, and `frontend/tests/unit/web-perf.test.ts`.
- Docs updated: `PERFORMANCE.md`, `TESTING.md`, `CODEMAP.md`, `DECISIONS.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 48: API performance (2026-11-29)
- Added: `20261129-1000-perf-indexes` migration eliminating `COLLSCAN` on `candidates`, `notifications`, `audit_ledger`, `cases`, `sightings`, `cameras`, and `camera_devices`; `KeysetPaginator` + `cursor.ts` (`MAX_PAGE_SIZE=100`) & `BaseRepository.findPage`; global `ETagInterceptor` (`W/"<count>-<maxUpdatedAt>"` + `304`); k6 load scripts in `tests/load/{config,login,list,map,candidate-review}.js`; Mongo/Redis/Kafka pool tuning; and `backend/test/unit/api-perf.spec.ts`.
- Docs updated: `PERFORMANCE.md`, `DATA_MODEL.md`, `API.md`, `FEATURES.md`, `TESTING.md`, `DECISIONS.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 47: Command Center and target lock (2026-11-29)
- Added: 4-layer `AnalyticsModule` (`OverviewService` with 15s `cache:analytics:overview`, `AnalyticsCacheListener` invalidation on case/sighting/candidate/review/camera/device events, `GetOverviewUseCase`, `GetPriorityCasesUseCase`, `GetActionQueueUseCase`, `AnalyticsController` `GET /analytics/overview`, `GET /cases/priority`, `GET /actions/queue`), frontend Command Center parallel-route dashboard (`/` with `@map`, `@stats`, `@actions` slots, `CommandMap` with 250ms batched socket marker updates & day-filtered route layer, `MapFilters`, `LayerToggles`, `StatsGrid`, `PriorityCases`, `ActionQueue`, `TargetLock`), and `backend/test/unit/analytics.spec.ts`.
- Docs updated: `API.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 46: Journey reconstruction (2026-11-29)
- Added: 4-layer `JourneysModule` & `JourneysQueueModule` (`JourneySchema`, `20261129-0900-create-journeys-indexes` migration, `ViterbiJourney` k-best + `gapAwarePlausibility` + `segmentJourneySteps`, `ComputeJourneyUseCase` keeping unverified tentative, `GetJourneyUseCase`, `JourneyProcessor`, debounced `JourneyRecomputeListener`, `JourneysController` `GET /cases/:id/journey`), frontend `/tracking/[caseId]` (`TrackingWorkspace`, `JourneyMap`, `JourneyTimeline`, `RouteSwitcher`, `PlaybackControls`), and `backend/test/unit/journeys.spec.ts`.
- Docs updated: `API.md`, `DATA_MODEL.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 45: Review and feedback loop (2026-11-29)
- Added: 4-layer `ReviewsModule` (`ReviewSchema`, `20261129-0800-create-reviews-and-labels` migration, `BaseReviewCommand`, `Confirm/Reject/Approve` commands for candidates & sightings, `FourEyesGuard`, `ReviewClaimService`, `ReviewsController`), 4-layer `FeedbackModule` & `FeedbackQueueModule` (`CalibrationLabelSchema`, `ProcessHardNegativeUseCase`, `ProcessPromotionUseCase`, `FeedbackProcessor`), frontend `/review` split workspace + `@modal` intercepting quick-view + `ComparePanel`, and `backend/test/unit/reviews-feedback.spec.ts`.
- Docs updated: `API.md`, `DATA_MODEL.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 44: Watchlist search (2026-11-29)
- Added: ML `MatchService` (`ml-service/src/prediction/services/match_service.py`) + `POST /match` (`ml-service/src/api/routes/match.py`), NestJS `SearchModule` (`ByImageSearchMode`, `MultiAngleSearchMode`, `ByCaseSearchMode`, `SearchService`, `SearchController` `POST /search/by-image`, `/search/multi-angle`, `/search/by-case`), frontend `/search` (`SearchTabs`, `ImageDropzone`, `SearchResults`, `ResultCard`), and privacy tests (`test_match_privacy.py`, `search-privacy.spec.ts`).
- Docs updated: `API.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 43: Alerts and notifications (2026-11-29)
- Added: 4-layer `AlertsModule` & `AlertsQueueModule` (`NotificationSchema` with 180d TTL & `20261129-0700-create-notifications-indexes` migration, `DefaultRecipientPolicy`, `InAppChannel` emitting `alert.new`/`candidate.created`/`camera.sighting`, `EmailChannel` with 600s `mailthrottle:{caseId}:{userId}` & zero-PII `renderCandidateAlertTemplate`, `FanoutAlertUseCase`, `FanoutProcessor`, `CandidateAlertListener`, `ListAlertsUseCase`, `MarkAlertReadUseCase`, `MarkAllAlertsReadUseCase`, `AlertsController`), frontend `/alerts` page, `AlertList`, `AlertItem`, `NotificationBell`, and `backend/test/unit/alerts-fanout.spec.ts`.
- Docs updated: `API.md`, `DATA_MODEL.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 42c: Verification policy, readiness gate and re-evaluation (2026-11-29)
- Added: 4-layer `VerificationModule` (`VerificationSettingsSchema`, `20261129-0600-create-verification-settings` migration, `Camera.autoVerifyEnabled`, `DefaultVerificationPolicy` & `ReasonCode`, `ReadinessGate`, `AutoPauseService`, `DecideVerificationUseCase`, `ReevaluateTrailUseCase` with debounced `sighting.trail.changed`, `SpotCheckService` with seeded PRNG & 10m/30m escalation, `SampleSpotChecksUseCase`, `UpdateVerificationSettingsUseCase`, `GetVerificationStatusUseCase`, `VerificationController`), frontend `AutoVerifyToggle` / `PausedBanner` / `ReasonChips`, and `backend/test/unit/verification-policy.spec.ts`.
- Docs updated: `API.md`, `DATA_MODEL.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 42b: Sightings, dwell merging and stored images (2026-11-29)
- Added: 4-layer `SightingsModule` & `SightingsQueueModule` (`SightingSchema`, `SightingImageSchema`, `20261129-0500-create-sightings-and-images` migration, `FiveMinuteDwellMergePolicy`, `DwellMergeService`, `SightingService` location snapshot, `SightingImageService` 160px thumbnails + SHA-256 + ledger, `MergeIntoSightingUseCase`, `ListSightingsUseCase`, `GetSightingUseCase`, `GetSightingImageUrlUseCase`, `SightingsController`, `TrailSyncProcessor` on `trail-sync`, `SightingTrailListener`, `IMlClient.trailUpsert`/`trailDelete`), frontend `SightingsList` / `SightingCard` / `SightingStatusBadge` / `ImageStrip`, and `backend/test/unit/sightings.spec.ts`.
- Docs updated: `DATA_MODEL.md`, `API.md`, `FEATURES.md`, `PROGRESS.md`, `TESTING.md`, `CHANGELOG.md`.

### Phase 42: Candidates and evidence (2026-11-29)
- Added: 4-layer `CandidatesModule` & `CandidatesQueueModule` (`CandidateEventHandler`, `CandidateKafkaConsumer`, `CandidateSchema`, `20261129-0400-create-candidates-and-evidence` migration, `IngestCandidateUseCase`, `ListCandidatesUseCase`, `GetCandidateUseCase`, `CandidatesController` `GET /candidates` & `GET /candidates/:id`), 4-layer `EvidenceModule` & `EvidenceQueueModule` (`EvidenceSchema`, `StoreEvidenceUseCase`, `GetEvidenceUrlUseCase`, `EvidenceProcessor` on `evidence-store`, `EvidenceController` `GET /evidence/:id/signed-url`), frontend `SightingsTab` & `features/candidates/*`, and `backend/test/unit/candidates-evidence.spec.ts`.
- Docs updated: `API.md`, `DATA_MODEL.md`, `EVENTS.md`, `DATA_FLOW.md`, `SECURITY.md`, `CODEMAP.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 41: ML performance and capacity (2026-11-29)
- Added: `StageProfiler` & `StageBudget` (`ml-service/src/inference/perf/profiler.py`) wired into `PipelineRunner` (`PIPELINE_STAGE_DURATION`), `DynamicBatcher` (`batcher.py`), `IInferenceBackend` / `BaseBackendPredictor` with `TorchBackend`, `OnnxBackend`, `TensorRtBackend` (`backends/`), `export_to_onnx` (`onnx_export.py`), `check_embedding_parity` (`parity_check.py`), `MemoryLeakChecker` & `configure_gpu_memory_fraction` (`memory.py`) + `TrackStateStore` `max_tracks` cap, `StreamLoadTester` & `write_benchmark_csv` (`loadtest.py`), `EMBEDDER_BACKEND` setting (`settings.py`), and `test_perf_and_capacity.py`.
- Docs updated: `PERFORMANCE.md`, `TESTING.md`, `RUNBOOK.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 40b: ML verification evidence and trail vectors (2026-11-29)
- Added: optional `verification` block (`runnerUpMargin`, `framesAboveThreshold`, `conflicts`, `trail`, `quality`) in `matches.candidate.v1.json` and `ml-service/src/core/types/events.py`, `TrailStore` (`ml-service/src/infrastructure/trail_store.py`) + `POST /trail/upsert` & `DELETE /trail` (`ml-service/src/api/routes/trail.py`), `TrailEvidenceScorer` (`trail_evidence.py` with 12h clothing window), `MarginScorer` (`margin.py`), `ConflictDetector` (`conflicts.py`), `POST /compare` (`ml-service/src/api/routes/compare.py`), and `test_verification_evidence.py` + `test_trail_and_compare.py`.
- Docs updated: `EVENTS.md`, `DATA_MODEL.md`, `API.md`, `FEATURES.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 40: Hard negatives, corroboration and candidate emission (2026-11-29)
- Added: 4-layer `ThresholdsModule` (`ThresholdProfileDocument`, `20261129-0300-create-threshold-profiles` migration, `ThresholdsController` `GET /internal/thresholds`, `backend/test/e2e/thresholds.e2e-spec.ts`), `ProfileThresholdStrategy` (`ml-service/src/inference/matching/thresholds.py`), `HardNegativeFilter` / `PineconeHardNegativeStore` & `HardNegativeStage` (`hard_negatives.py`, `stages/hardneg.py`), `FrameCorroboration` & `CorroborationStage` (`corroboration.py`, `stages/corroborate.py`), `CandidateEmitter` & `EmitStage` (`emitter.py`, `stages/emit.py`, `matches.candidate.v1.json` optional `explanation`/`cropKeys`/`evidence`), and privacy cleanup test (`test_privacy_cleanup.py`).
- Docs updated: `DATA_FLOW.md`, `EVENTS.md`, `SECURITY.md`, `DATA_MODEL.md`, `FEATURES.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 39b: Model registry and artifact integrity (2026-11-29)
- Added: `IModelRegistry` / `MlflowModelRegistry` (`ml-service/src/models/registry/registry.py`, `mlflow_registry.py`), `ArtifactManifest` / `VerifiedArtifactLoader` (`manifest.py`, `loader.py`), `startup.py` startup verification + `POST /internal/models/reload` + `models:changed` Redis pub/sub reload (`app.py`, `models.py`, `health.py`), full 4-layer NestJS `ModelsModule` (`GET /admin/models`, step-up `POST /admin/models/:name/:version/activate` & `/rollback`, `AuditEventType.ModelActivated`/`ModelRolledBack`), `IMlClient.reloadModels()`, `ml-service/scripts/rebuild_vectors.py` (`ResumableVectorRebuilder`, `VectorIndexSwapManager`), `test_registry_and_integrity.py`, and `backend/test/e2e/models.e2e-spec.ts`.
- Docs updated: `ARCHITECTURE.md`, `DATA_MODEL.md`, `API.md`, `DECISIONS.md`, `FEATURES.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 39: Fusion training and calibration (2026-11-29)
- Added: `FusionFeatures` / `FusionDatasetBuilder` (`ml-service/src/models/classical/fusion/features.py`), `FusionModel` / `LogisticFusion` / `GbtFusion` (`fusion_model.py`, `logistic.py`, `gbt.py`), `FusionTrainer` / `FusionEvaluator` (`fusion_trainer.py`), `Calibrator` / `IsotonicCalibrator` / `PlattCalibrator` + 15-bin ECE/Brier + Clopper-Pearson threshold selector (`calibrator.py`, `isotonic.py`, `platt.py`), `FusionArtifactLoader` / `save_fusion_artifact` (`artifact_loader.py`), `POST /fuse` (`FUSION_NOT_READY` 503 refusal without active artifact) & `GET /models` fusion status (`ml-service/src/api/routes/{fuse,models}.py`), backend `ModelsModule` (`model_versions` schema + `GET /api/v1/models`), `scripts/train_fusion.py`, and tests (`test_fusion_features.py`, `test_fusion_trainer.py`, `test_fusion_calibration.py`, `test_fuse.py`).
- Docs updated: `DECISIONS.md`, `DATA_MODEL.md`, `ARCHITECTURE.md`, `FEATURES.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 38b: Re-ID training pipeline (2026-11-29)
- Added: `BaseModelTrainer`, `BaseEvaluator`, `BasePreprocessor`, `BasePipeline` (`ml-service/src/core/base_*.py`), `Market1501Dataset`/`Msmt17Dataset`/`CampusDataset`, `PKSampler`, `ReidAugmenter` (`ml-service/src/training/reid/{datasets,samplers,augment}.py`), `OsnetReidModel` (`ml-service/src/models/deep_learning/reid.py`), `ReidTrainer` (`trainer.py`), `ReidEvaluator` (`evaluator.py`), `TrainingPipeline` + `ModelEvaluationFailed` (`training_pipeline.py`), `configs/reid_osnet.yaml`, `export_reid_artifact` (`export.py`), CLI `python -m src.training.reid.train`, and 6 unit test suites.
- Docs updated: `ARCHITECTURE.md`, `DECISIONS.md`, `ENVIRONMENT.md`, `TESTING.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 38: Temporal consistency and camera plausibility (2026-11-29)
- Added: `TemporalScorer` / `temporal_score` (`ml-service/src/inference/matching/temporal.py`), `ContextModule` (`ContextService`, `BuildContextUseCase`, `GetContextUseCase`, `ContextRebuildListener`, `ContextController` `GET /internal/context` with `x-service-token`, `backend/test/e2e/context.e2e-spec.ts`), ML `ContextCache` (`ml-service/src/inference/matching/context_cache.py`), `HardLogNormalPlausibility` / `PlausibilityScorer` (`plausibility.py`) with clock-offset correction, hard `d/3.0` speed bound, log-normal walking score, reporter prior, and long-gap neutral prior, plus unit/walk tests (`test_temporal.py`, `test_plausibility.py`).
- Docs updated: `DATA_FLOW.md`, `DATA_MODEL.md`, `API.md`, `TESTING.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 37: Matcher, pose weighting and per-camera normalisation (2026-11-29)
- Added: `BaseScorer` / `ScoreResult` (`ml-service/src/inference/matching/base_scorer.py`), `IMatcher` / `PineconeMatcher` & `group_top_two_by_case` (`matcher.py`), `PoseWeightTable` (`pose_weights.py`), `CaseScore` / `CaseScorer` (`case_score.py`), `ICameraStats` / `RedisCameraStats` with Welford running mean/std & 200-sample warmup (`camera_stats.py`), `ScoreExplanation` / `ModalityExplanation` (`explain.py`), `MatchStage` (`ml-service/src/inference/pipeline/stages/match.py`), offline harness (`ml-service/scripts/match_harness.py`), and unit tests (`test_matcher.py`, `test_pose_and_case_score.py`, `test_camera_stats.py`, `test_explain_and_match_stage.py`, `test_match_harness.py`).
- Docs updated: `DATA_FLOW.md`, `DATA_MODEL.md`, `DECISIONS.md`, `TESTING.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 36: Detection, tracking and the consumer (2026-11-29)
- Added: `IdempotencyService` (`SET evt:{eventId} 1 NX EX 86400`), `RetryDlqHandler` (3 retries + `.dlq` routing), `BaseEventHandler` / `FrameEventHandler`, `KafkaConsumerAdapter` (manual commit, `ml-pipeline` group, rebalance hooks), `ByteTrackTracker` + `TrackerRegistry` (LRU eviction, gap reset), in-memory `TrackState` / `TrackStateStore` (top 3 crops per modality, 2-min unseen sweeper), `TimedEmbedSchedule` + `DynamicBatcher` (16 crops / 20 ms), `PipelineFactory` + 6 stages (`FrameLoadStage`, `PersonDetectStage`, `TrackStage`, `GateStage` setting `mf`, `EmbedStage`, `PublishStage` emitting `tracks.updated` with optional `hasFace` & `quality`), `python -m src.workers.pipeline` entrypoint, unit tests, and live Redis/Kafka integration test (`test_pipeline_consumer.py`).
- Docs updated: `EVENTS.md`, `DATA_FLOW.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `CODEMAP.md`, `FEATURES.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 35: Frame sampler and Kafka (2026-11-29)
- Added: `IEventPublisher` / `KafkaProducerAdapter` (`confluent-kafka` idempotent `acks=all`, bounded queue, `FramesRawV1` validation) in `ml-service/src/infrastructure/kafka_producer.py`, `BaseWorker` in `ml-service/src/core/base_worker.py`, `CameraDiscoveryClient` / `CameraRegistry` / `CameraEventsConsumer` in `ml-service/src/workers/sampler/camera_registry.py`, `StreamReader` (RTSP/TCP with exponential backoff) in `ml-service/src/workers/sampler/stream_reader.py`, `SamplingPolicy` / `AdaptiveSamplingPolicy` (2–8 fps) & `MotionGate` (64x64 grayscale MAD >= 12 + keepalive) in `ml-service/src/workers/sampler/{sampling_policy,motion_gate}.py`, `IFrameStore` / `RedisFrameStore` (`ml-service/src/infrastructure/redis_frame_store.py`) & `CameraWorker` (`ml-service/src/workers/sampler/frame_store.py`) with JPEG 85 encoding, `SETEX 600` and drop-oldest backpressure, `src.workers.sampler` entrypoint (`main.py`, `__main__.py`), `sampler` service in `infra/docker-compose.yml`, unit tests, and live Redis/Kafka integration tests (`tests/integration/test_sampler_redis_kafka.py`).
- Docs updated: `EVENTS.md`, `DATA_FLOW.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `RUNBOOK.md`, `CODEMAP.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 34: Embeddings and enrollment (2026-11-29)
- Added: `IFaceEmbedder`/`ArcFaceEmbedder` & `IBodyEmbedder`/`OsnetEmbedder` (`ml-service/src/models/{arcface,osnet}.py`) + `pose_binner.py` (`frontal`, `profile`, `back`), `IVectorStore`/`PineconeStore` (`ml-service/src/infrastructure/pinecone_store.py`), `POST /embed/face` & `POST /embed/reid` (`ml-service/src/api/routes/embed.py`), `EnrollService` (SSRF `ALLOWED_IMAGE_HOSTS` check, unified `analyse()`/`enroll()`) + `POST /enroll`, `POST /enroll/check`, `POST /vectors/delete-by-case`, `POST /vectors/delete-by-reference` (`ml-service/src/api/routes/enroll.py`), `MlClientModule` / `FastApiMlClient` (`backend/libs/infrastructure/ml/`), `EnrollReferenceProcessor` & `RetryReferenceEnrollmentUseCase` (`POST /cases/:id/references/:refId/retry`, `AuditEventType.ReferenceEnrolled`/`ReferenceRejected`/`ReferenceFailed`), `WatchlistModule` & `WatchlistQueueModule` (`cache:watchlist` Redis sync + Pinecone cleanup on reference delete & case close), frontend `ReferenceCard` status/modality chips/pose bin/retry, `useReferences` `reference.updated` listener + `useRetryReference`, `CaseHeader` watchlist badge, ML tests (`test_embedders_and_pose_binner.py`, `test_embed.py`, `test_enroll.py`), and `backend/test/e2e/watchlist.e2e-spec.ts`.
- Docs updated: `PROGRESS.md`, `CHANGELOG.md`.

### Phase 33: ML detection and quality gate service (2026-11-29)
- Added: Pinned ML dependencies (`torch==2.15.0`, `ultralytics==8.4.220`, `insightface==2.1`, `onnxruntime==1.32.0`, `opencv-python-headless==5.1.0.95`), `YoloPersonDetector`, `ScrfdFaceDetector`, `PoseEstimator` (`BaseModelPredictor` + `BaseMLModel` with `warmup()` and lazy `ModelRegistry` registration in `lifespan`), `config/gate.yaml` + `GateConfig`, `GatePredicate` + `GateChain` (`GateResult`), face predicates (`FaceBlurPredicate`, `FaceSizePredicate`, `FaceYawPredicate`, `FaceOcclusionPredicate`, `FaceScorePredicate`), body predicates (`BodyHeightPredicate`, `BodyKeypointsPredicate`, `BodyBlurPredicate`, `BodyOcclusionPredicate`, `BodyScorePredicate`) + `score_face_quality`/`score_body_quality`, `POST /detect` & `POST /quality`, `ml-service/scripts/gate_report.py`, `tests/unit/test_gate_predicates.py`, and `tests/api/test_detect_quality.py`.
- Docs updated: `PROGRESS.md`, `CHANGELOG.md`.

### Phase 32: Camera consent and purpose registry (2026-11-29)
- Added: `ConsentModule` (`ConsentRecord` schema + `20261129-0200-create-consent-records-indexes` migration, `ConsentRecordRepository`, `ConsentObjectCacheService` + `ConsentListCacheService` + `ConsentCacheListener`, `IConsentPolicy` / `DefaultConsentPolicy` + `default-consent.policy.spec.ts`, `ConsentService`, `CreateConsentUseCase`, `RenewConsentUseCase`, `RevokeConsentUseCase`, `GetConsentUseCase`, `ListActiveCamerasUseCase`, `ConsentController` `GET/POST /cameras/:id/consent` & `PATCH /cameras/:id/consent/revoke` with `@RequireStepUp()`, `InternalCamerasController` `GET /internal/cameras/active`, `ConsentEnforcementListener` + `ConsentExpiryJob` in `ConsentQueueModule` / `WorkerModule`), `MediaMtxAdapter.disableAiPath` & `ProvisionPathsUseCase` AI-eligibility gating, `AuditEventType.ConsentCreated`/`ConsentRenewed`/`ConsentRevoked`, `GetCameraMapUseCase` consent state enrichment, frontend `ConsentCard`, `ConsentFormSheet`, `ConsentBadge`, `CameraTable` consent column, `MarkerLayer` consent ring, `docs/COMPLIANCE.md`, and `backend/test/e2e/consent.e2e-spec.ts`.
- Docs updated: `COMPLIANCE.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 31: Reference photo upload and storage (2026-11-29)
- Added: `ReferencesModule` (`ReferenceImage` schema + `20261129-0100-create-reference-images-indexes` migration, `ReferenceImageRepository`, `ReferencesObjectCacheService` + `ReferencesListCacheService` + `ReferencesCacheListener`, Chain of Responsibility validators `FileTypeValidator` (`file-type` magic bytes), `SizeValidator` (8 MB), `DimensionValidator` (160 px), `CountValidator` (max 5), `SharpImageSanitizer` stripping EXIF/GPS and hashing JPEG <=2048 px, `HttpMlEnrollCheckClient` + ML `POST /enroll/check`, `ReferencesController` `POST /cases/:id/references/check` (10/min rate limit), `POST/GET /cases/:id/references` (300s signed URLs), `DELETE /cases/:id/references/:refId` blocking last accepted ref on active case with `REFERENCE_LAST_ACTIVE`), `AuditEventType.ReferenceUploaded`/`ReferenceDeleted`/`ReferencesRead`, frontend `ReferenceUploader` (dropzone + instant check verdicts), `ReferenceGrid`, `ReferenceCard`, `ReferenceViewer`, `ReferencesTabWorkspace`, `upload-validator.spec.ts`, `sharp-image.sanitizer.spec.ts`, and `backend/test/e2e/references.e2e-spec.ts`.
- Docs updated: `PROGRESS.md`, `CHANGELOG.md`.

### Phase 30: Case entity and CRUD (2026-11-28)
- Added: `CasesModule` (`Case` & `Counter` Mongoose schemas, `20261128-2200-create-cases-indexes` migration, `CaseStateMachine` + `ICaseTransitionPolicy` / `DefaultCaseTransitionPolicy`, `CaseNumberService` atomic `SV-{year}-{000000}` counter with concurrent upsert retry, `CaseRepository` cursor search, `CasesObjectCacheService` + `CasesListCacheService` + `CasesCacheListener`, `CasesService`, 9 `BaseUseCase` actions, `CasesController` `GET/POST /cases`, `GET/PATCH/DELETE /cases/:id`, `POST /cases/:id/activate`, `PATCH /cases/:id/status`, `POST /cases/:id/close` with `@RequireStepUp`, `PATCH /cases/:id/reopen`, reporter contact hidden without `cases:write`), `AuditEventType.CaseCreated`/`CaseUpdated`/`CaseActivated`/`CaseClosed`/`CaseDeleted`/`CaseReporterViewed` + `CasesSocketListener` (`case.updated`), frontend `/cases` (`CaseTable`, `CaseFilters`, cursor pagination), `/cases/new` (`NewCaseWizard`, `CaseForm` with `@mapcn/map` location picker), `/cases/[id]` shell (`CaseHeader`, `CaseTabs`, `CaseOverviewView`, `CaseActivityView`), `case.aggregate.spec.ts`, and `backend/test/e2e/cases.e2e-spec.ts`.
- Docs updated: `PROGRESS.md`, `CHANGELOG.md`.

### Phase 29: Cameras page, map and topology (2026-11-28)
- Added: `TopologyModule` (`TopologyEdge` schema with unique `{ fromCamera, toCamera }` index, `TopologyEdgeRepository`, `TopologyListCacheService` + `TopologyCacheListener` syncing Redis `ctx:topology`, `ListEdgesUseCase`, `UpsertEdgeUseCase`, `UpdateEdgeUseCase`, `DeleteEdgeUseCase`, `TopologyController` `GET/POST /topology/edges` & `PATCH/DELETE /topology/edges/:id`, audited via `AuditEventType.TopologyEdgeUpserted`/`TopologyEdgeDeleted`), `maplibre-gl` `CameraMap` (`FovLayer` + `fovPolygon` unit tests, `MarkerLayer` clustering, `TopologyLayer` edges & midpoint travel labels, `MapLegend`), `CameraFormSheet` (click-to-place, draggable marker, compass dial, FOV/range sliders, live cone preview), `CamerasWorkspace` (`Map`, `Table`, `Devices`, `Topology` tabs), `CameraTable`, `TopologyEditor`, `@modal` intercepting route (`cameras/layout.tsx`, `cameras/@modal/(.)[id]/page.tsx`, `cameras/@modal/default.tsx`), and `backend/test/e2e/topology.e2e-spec.ts`.
- Docs updated: `PROGRESS.md`, `CHANGELOG.md`.

### Phase 28: Clock synchronisation (2026-11-28)
- Added: `TimeModule` (`TimeController` `POST /time/sync` returning `{ t1, t2 }`, `SyncTimeUseCase`), `IClockEstimator` / `MedianClockEstimator` (discards `rtt > 800` ms, keeps 5 samples, stores median), `ClockOffsetService` (syncing Mongo `clockOffsetMs`/`clockSamples`/`clockSyncedAt`/`clockOffsetSource` and Redis `ctx:cameras`), `POST /cameras/:id/clock-offset` (`RecordClockOffsetUseCase`, mobile owner), `PATCH /cameras/:id/clock-offset` (`SetManualClockOffsetUseCase`, `@RequireStepUp`, audited via `AuditEventType.CameraClockOffsetSet`), frontend `useClockSync` (start + 5m interval) and `ClockCard` (with >15m stale badge & manual override dialog) on `/cameras/[id]`, and `backend/test/e2e/clock-sync.e2e-spec.ts`.
- Docs updated: `PROGRESS.md`, `CHANGELOG.md`.

### Phase 27: Heartbeat and camera status (2026-11-28)
- Added: `IHeartbeatSource` / `HeartbeatService` (`hb:{cameraId}` 45s TTL + `buf:camera:lastHeartbeat` write-behind buffer), `RecordHeartbeatUseCase` + `POST /cameras/:id/heartbeat` (`@Audience('mobile')`), `CameraStatusService` (immediate Mongo status transition + cache invalidation + `ctx:cameras` Redis hash for ML), `BaseScheduledJob` + `CctvPollerJob` (15s) + `OfflineSweeperJob` (30s with `ILock`) in `CamerasQueueModule` / `WorkerModule`, `IEventPublisher` / `KafkaEventPublisher` + `CameraStatusEventsListener` emitting `camera.status` socket + `camera.events` (`ONLINE`/`OFFLINE`) on Kafka, frontend `useCameraStatus` + `StatusDot` + 10s mobile heartbeat & `"Heartbeat OK"` chip, and `backend/test/e2e/camera-heartbeat.e2e-spec.ts`.
- Docs updated: `EVENTS.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 26: Mobile resilience (2026-11-28)
- Added: PWA shell (`public/manifest.webmanifest`, `public/icons/icon.svg`, static-only `public/sw.js` excluding `/api/`, `/whip`, `/whep`, and `Authorization` headers, `InstallPrompt`), `WhipClient.restartIce` + `applyQuality`, `usePublisher` online/offline + ICE restart + exponential backoff reconnect, `IQualityPolicy` / `LadderQualityPolicy` + `useNetworkQuality` (2s `getStats()`, 3-sample step-down, 20s clean step-up, `localStorage` Data Saver toggle), `useWakeLock` + background warning, `useBattery` (<15% low-battery chip), `ConnectionBanner`, `quality-policy.test.ts`, and `mobile-resilience.spec.ts`.
- Docs updated: `RUNBOOK.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 25: Mobile WebRTC publishing (2026-11-28)
- Added: `IPublishTokenService` / `PublishTokenService` (300s JWT `{ sub, deviceId, camId, scope: 'publish', path }` signed with `STREAM_PUBLISH_SECRET`), `IssuePublishTokenUseCase`, `POST /devices/:id/publish-token` (`@Audience('mobile')`, `stream:publish`), `AuthorizeStreamAccessUseCase` validating `publish` on `cam_{id}` with path-bound JWT and active approved device check, `UpdateMobileCameraLocationUseCase` + `PATCH /cameras/:id/location` (owner-only mobile camera location update + `CameraRepository.update` GeoJSON mapping), `IStreamServer.kickPublisher` + `StreamProvisioningListener.onDeviceRevoked` (`devices.revoked`), frontend `IWhipClient` / `WhipClient`, `usePublisher` (60%-lifetime token renewal, geolocation sync, `device.updated` revoke handling), `MobileStreamView` + `CameraPreview` + `StreamStatus` + `StreamControls` on `/mobile/stream`, and `backend/test/e2e/mobile-publish.e2e-spec.ts`.
- Docs updated: `PROGRESS.md`, `CHANGELOG.md`.

### Phase 24: CCTV ingest and live preview (2026-11-28)
- Added: `IViewTokenService` / `ViewTokenService` (120s JWT `{ sub, camId, scope: 'view' }` signed with `STREAM_VIEW_SECRET`), `IssueViewTokenUseCase`, `StreamController` (`POST /cameras/:id/view-token` with `cameras:read` + `@Audience('web')`), `AuthorizeStreamAccessUseCase` validating `cam_{id}_preview` view tokens and `cam_{id}_ai` / internal `STREAM_SERVICE_TOKEN`, `BasePeerClient` / `IWhepClient` / `WhepClient`, `useWhepPlayer` (auto-reconnect backoff, token refresh, unmount + >60s hidden-tab cleanup), `LivePreview` (16:9, `LIVE` badge, offline/error/spinner states, mute/snapshot/fullscreen controls), lazy-loaded `CameraDetailView` on `/cameras/[id]`, and `backend/test/e2e/stream-auth.e2e-spec.ts`.
- Docs updated: `PROGRESS.md`, `CHANGELOG.md`.

### Phase 23: MediaMTX infra and path provisioning (2026-11-28)
- Added: `mediamtx` service (`bluenviron/mediamtx:1.12.2-ffmpeg`) in `infra/docker-compose.yml` + `infra/mediamtx/mediamtx.yml` (RTSP `8554`, WebRTC `8889`/`8189/udp`, internal-only API `9997`, HLS/record off, HTTP auth hook), `MEDIAMTX_API_URL` / `MEDIAMTX_RTSP_INTERNAL_URL` in `env.schema.ts`, `modules/stream` (`IStreamServer`, `MediaMtxAdapter`, `buildCameraStreamPaths` 3-path layout `cam_{id}` / `cam_{id}_preview` / `cam_{id}_ai` with ffmpeg substream `runOnReady`, `ProvisionPathsUseCase`, `RemovePathsUseCase`, `BaseEventHandler` + `StreamProvisioningListener`, `StreamProvisionProcessor` + `StreamQueueModule` on `stream-provision` queue, `AuthorizeStreamAccessUseCase` + `MediaMtxAuthController` `POST /internal/mediamtx/auth` 401 skeleton), `Camera.streamPaths` schema/entity/DTO/mapper field, and `backend/test/e2e/stream-provisioning.e2e-spec.ts`.
- Docs updated: `RUNBOOK.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 22: Socket gateway (2026-11-28)
- Added: `backend/libs/infrastructure/websocket` (`RedisIoAdapter`, `BaseGateway`, `BaseSocketService`, `BaseSocketPublisher`, `WebSocketPublisher` via `@socket.io/redis-emitter`, `WebsocketExceptionFilter`, `WebsocketLoggingInterceptor`, `REALTIME_EVENTS`), `backend/modules/realtime` (`RealtimeGateway` on `/realtime`, `SocketAuthMiddleware` verifying JWT + live `ISessionStore` + audience, `SessionRevocationListener`, `PermissionRoomPolicy` + `RoomManagerService` for `user:{id}`, `sid:{sid}`, `role:{role}`, `subscribe.case`, `subscribe.camera`, `unsubscribe`, and `DevicesSocketListener` emitting `device.pending`/`device.updated`), `WebsocketModule` in `ApiModule` and `WorkerModule`, frontend `socketClient` singleton (`frontend/src/infrastructure/websocket/`), `useSocketEvent`, `RealtimeBridge` + `REALTIME_INVALIDATION_MAP` (with reconnect active-query refetch), `ConnectionIndicator` in `Topbar`, `ReconnectBanner` (>10s disconnect), and `backend/test/e2e/realtime.e2e-spec.ts`.
- Docs updated: `EVENTS.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 21: Mobile registration and admin approval (2026-11-28)
- Added: `@Audience('web'|'mobile')` + `JwtAuthGuard` audience enforcement, `MobileAuthController` (`POST /auth/mobile/{register,login}`), `CameraDevice` schema + migration `20261128-2100-create-camera-devices-indexes`, `CameraDeviceRepository`, `BaseDeviceCommand` (`ApproveDeviceCommand`, `RejectDeviceCommand`, `RevokeDeviceCommand`), `DevicesController` (`/devices/register`, `/devices/mine`, `/devices`, `/devices/:id/{approve,reject,revoke}`), mobile pages (`/mobile/register`, `/mobile/login`, `/mobile/device` 5s polling), admin `/cameras` `DevicesTab`, `devices.e2e-spec.ts`, and `mobile-devices.spec.ts`.
- Docs updated: `API.md`, `DATA_MODEL.md`, `CODEMAP.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 20: Camera entity and CRUD (2026-11-28)
- Added: `Camera` schema + migration `20261128-2000-create-cameras-indexes` (`2dsphere`, `{ status, type }`, unique `name`), `CameraMapper` (GeoJSON `[lng, lat]` ↔ `{ lat, lng }`), `ISecretBox` / `AesGcmSecretBox` (AES-256-GCM with `SECRET_BOX_KEY`), `CameraRepository` (`findInBbox`, `findByStatus`, `listCursor`, `softDelete`), `CameraIngestFactory` (`rtsp-pull` / `webrtc-publish`), `CamerasService`, 7 `BaseUseCase` classes, `CamerasController` (`/cameras*`, `/cameras/map`, step-up `/cameras/:id/reveal-rtsp`), `CamerasObjectCacheService` / `CamerasListCacheService`, `AuditListener` camera event handlers, `secret-box.spec.ts`, and `cameras.e2e-spec.ts`.
- Docs updated: `API.md`, `DATA_MODEL.md`, `SECURITY.md`, `EVENTS.md`, `CODEMAP.md`, `FEATURES.md`, `ENVIRONMENT.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 19: Audit ledger (hash chain) (2026-11-28)
- Added: append-only `AuditEntry` schema + migration `20261128-1900-create-audit-ledger-indexes` + `AuditRepository` (no update/delete), `LedgerHasher` (`SHA256(prevHash|canonicalJson|ts)` with 64-zero genesis), `AuditService` (`audit-write` enqueue) + `AuditProcessor` (`concurrency: 1` in `AuditQueueModule` / `WorkerModule`), `AuditListener` + `AuditEventType` catalogue, `AuditVerifier`, `AuditController` (`GET /admin/audit`, `GET /admin/audit/verify` with `audit:read`), `ledger-hasher.spec.ts`, and `audit-ledger.e2e-spec.ts`.
- Docs updated: `DATA_MODEL.md`, `EVENTS.md`, `API.md`, `CODEMAP.md`, `FEATURES.md`, `RUNBOOK.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 18: Step-up authentication and profile (2026-11-28)
- Added: `IStepUpVerifier` / `PasswordStepUpVerifier` / `OtpStepUpVerifier`, `StepUpService` (`stepup:{sid}` 300s, `otp:{userId}` hashed + 5 attempts, 60s cooldown, 3/15m send limit), `StepUpController` (`POST /auth/step-up`, `POST /auth/step-up/otp`), `@RequireStepUp()` + `StepUpGuard` (`403 AUTH_STEP_UP_REQUIRED`), `UsersController` (`PATCH /users/me`, `POST /users/me/password` keeping current `sid`), `step-up-otp` mail template, `/profile` UI (`ProfileForm`, `PasswordForm`, `SessionsTable`), `StepUpDialog` + Axios `AUTH_STEP_UP_REQUIRED` retry, and `auth-step-up.e2e-spec.ts` + `profile-stepup.spec.ts`.
- Docs updated: `API.md`, `SECURITY.md`, `DATA_MODEL.md`, `CODEMAP.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 17: Frontend auth and protected routes (2026-11-28)
- Added: `next.config.ts` `/api/:path*` rewrites, `AuthService`/`UserService` (`BaseApiService` + `IAuthService`/`IUserService`), memory-only `auth.store` + `user.store`, single-flight 401 Axios refresh interceptor, `AuthProvider`, auth pages (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/oauth/callback`, `/403`), `route-access.ts`, `middleware.ts`, `RoleGuard`/`Can`, permission-filtered `Sidebar`/`CommandPalette`/`BottomTabs`/`Topbar` sign-out, `auth-refresh.test.ts`, and 5-role Playwright `auth.spec.ts`.
- Docs updated: `CODEMAP.md`, `SECURITY.md`, `FEATURES.md`, `ARCHITECTURE.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 16: OAuth sign-in (Google and GitHub) (2026-11-28)
- Added: `IOAuthProvider` / `BaseOAuthProvider` / `GoogleProvider` / `GithubProvider` / `OAuthProviderRegistry`, `OAuthStateService` (`oauthstate:{state}` 5m, `oauthcode:{code}` 60s single-use), `OAuthService` (verified-email safe linking, never auto-elevating roles, disabled-user blocking, `LoginSucceeded` with `provider`), `OAuthController` (`GET /auth/google*`, `GET /auth/github*`, `POST /auth/oauth/exchange`), regenerated OpenAPI/client, and `auth-oauth.e2e-spec.ts`.
- Docs updated: `API.md`, `FEATURES.md`, `ENVIRONMENT.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 15: Roles, permissions and four-eyes guard (2026-11-28)
- Added: `modules/rbac` (`Role` 5 roles, `Permission` 23 permissions including `cases:close`, `sightings:read`, `verification:manage`, `learning:manage`, `ROLE_PERMISSIONS`, `StaticRolePermissionsResolver`, `@Roles`, `@Permissions`, `@RequireSecondApprover`, `DenyByDefaultGuard`, `RolesGuard`, `PermissionsGuard`, `FourEyesGuard`, `GET /api/v1/auth/permissions`), `UsersAdminController` (`/api/v1/users*` with self/last-admin guards), `backend/scripts/create-admin.ts` (`create-admin` CLI), regenerated OpenAPI/client, and unit/E2E matrix tests.
- Docs updated: `API.md`, `FEATURES.md`, `RUNBOOK.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 14: Session management and reuse detection (2026-11-28)
- Added: `parseDeviceLabel`, `ISessionLimitStrategy` / `RoleSessionLimitStrategy` (`super_admin: 3`, `investigator: 3`, `reviewer: 3`, `viewer: 5`, `mobile_operator: 1`), `SessionsController` (`GET /auth/sessions`, `DELETE /auth/sessions/:sid`, `DELETE /auth/sessions`), refresh reuse detection (`rt_prev:{hash}` -> `revokeAll` + `401 AUTH_REFRESH_REUSE`), `SessionEvicted` / `RefreshReuseDetected` / `UserDisabled` events, `SessionRevocationListeners`, regenerated OpenAPI/client, and `auth-sessions.e2e-spec.ts`.
- Docs updated: `API.md`, `FEATURES.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 13: Login, access token and refresh token (2026-11-28)
- Added: `ITokenService` / `JwtTokenService` (15m JWT access tokens), `ISessionStore` / `RedisSessionStore` (`session:{userId}:{sid}` + `sessions:{userId}` + `rt:{hash}`), `ILoginThrottle` / `LoginThrottleService` (5-failure/15m lock), `AuthService` (`login`, `refresh`, `logout`, `me`), `JwtAuthGuard` (global `APP_GUARD` with `@Public()` and `@CurrentUser()`), `cookie-parser`, `LoginSucceeded`/`LoginFailed`/`LoggedOut` events, regenerated OpenAPI/client, and unit/integration/E2E tests.
- Docs updated: `API.md`, `FEATURES.md`, `ENVIRONMENT.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 12: Registration, email verification and password reset (2026-11-28)
- Added: `modules/users` (`UserEntity`, `IUserRepository`, `UserMapper`, `UsersService`, `UserSchema`, `UserRepository`, `UsersObjectCacheService`, migration `20261128-1400-create-users-indexes`), `modules/mail` (`IMailer`, `BrevoAdapter`, `EmailProcessor`, `MailQueueService`, minimal B&W HTML templates), `modules/auth` (`Argon2Hasher`, `PasswordPolicy` + common password list, `AuthRegistrationService`, `PasswordResetService`, `AuthController` 5 endpoints, `@nestjs/event-emitter` immutable events `UserRegistered`, `EmailVerified`, `PasswordChanged`), regenerated `contracts/openapi.json` + `schema.d.ts`, and unit/integration/E2E tests.
- Docs updated: `API.md`, `FEATURES.md`, `ENVIRONMENT.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 11b: Experiment tracking and dataset versioning (2026-11-28)
- Added: internal `mlflow` service in `infra/docker-compose.yml` (`expose: ['5000']` only, SQLite backend + `mlflow_data` volume), `IExperimentTracker` / `NullExperimentTracker` / `MlflowTracker` with `task/model/dataset/YYYYMMDD-n` naming and required tag enforcement, `DatasetManifest` / `DatasetRegistry` with SHA-256 tamper detection, `log_spike_run` in `research/pipeline.py`, and `ml-service/tests/unit/test_experiment_tracking.py`.
- Docs updated: `RUNBOOK.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `ENVIRONMENT.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 11: Offline ML feasibility spike (2026-11-28)
- Added: isolated `research/{pipeline,gate_rates,separability,benchmark}.py`, `research/requirements.txt`, `research/tests/test_feasibility_harness.py`, `research/reports/spike-20261128.md`, and `docs/decisions/ml-feasibility.md` (`BLOCKED` pending Phase 10 footage & pinned weights).
- Docs updated: `decisions/ml-feasibility.md`, `DECISIONS.md`, `TESTING.md`, `DATA_PLAN.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 10: Data collection, consent and annotation (2026-11-28)
- Added: `docs/DATA_PLAN.md` (multi-day, midnight-crossing, clothing-change, and look-alike recording/annotation/split/storage plan), `docs/consent/{participant-consent-template,site-authorisation-template}.md`, `research/verify_manifest.py` (`ManifestVerifier`, `Annotation`) + `research/tests/test_verify_manifest.py`, and `data/` in `.gitignore`. Real footage capture, signed consent, and CVAT annotations marked `BLOCKED`.
- Docs updated: `DATA_PLAN.md`, `SECURITY.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 09: Observability baseline (2026-11-28)
- Added: `RequestContext` (`AsyncLocalStorage` with `x-request-id` + W3C `traceparent`), Axios trace header injection, ML `RequestIdMiddleware` trace propagation & slow-request warnings, OpenTelemetry `NodeSDK` (`initTracing`, `OtelTracer`) & FastAPI `init_otel`, `PrometheusMetricsRegistry` + internal-only `GET /api/metrics` + `MetricsInterceptor` (>300ms slow-request warning) and ML `GET /metrics`, Prometheus + Grafana + OTel Collector services and provisioned dashboards/alerts in `infra/`, unit/API tests (`trace-propagation.spec.ts`, `metrics.spec.ts`, `slow-log.spec.ts`, `test_metrics.py`), and `docs/PERFORMANCE.md`.
- Docs updated: `PERFORMANCE.md`, `RUNBOOK.md`, `ARCHITECTURE.md`, `ENVIRONMENT.md`, `CODEMAP.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 08: API and event contracts (2026-11-28)
- Added: `backend/scripts/export-openapi.ts` + `contracts/openapi.json` (`pnpm contracts:export`), `openapi-typescript` generated `frontend/src/infrastructure/api/generated/schema.d.ts` + `frontend/src/lib/api/http.ts` (`pnpm contracts:gen`), 6 event JSON Schemas in `contracts/events/*.v1.json` + sample fixtures in `contracts/events/samples/`, `AjvEventValidator` (`IEventValidator`) + `BaseEventHandler` in `backend/`, Pydantic v2 event models in `ml-service/src/core/types/events.py`, round-trip contract tests (`backend/test/unit/event-contracts.spec.ts`, `ml-service/tests/unit/test_event_contracts.py`), CI `contracts` drift & test job, and `docs/CONTRACTS.md`.
- Docs updated: `CONTRACTS.md`, `EVENTS.md`, `API.md`, `CODEMAP.md`, `DECISIONS.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 07b: Frontend rendering foundation (2026-11-28)
- Added: 7 reusable skeleton components (`PageSkeleton`, `DashboardSkeleton`, `TableSkeleton`, `CardSkeleton`, `ChartSkeleton`, `FormSkeleton`, `DetailSkeleton`), `SegmentError` + `NotFoundView`, `docs/FRONTEND_RENDERING.md` + `scripts/new-segment.ts` generator, `/admin/system` parallel route (`@system/{page,loading,error,default}.tsx`), `server-only` helpers (`src/server/{env,fetch,health.service}.ts`) with ESLint `no-restricted-imports` boundary rule, 8 new Vitest unit tests (17 total), and Playwright rendering foundation tests.
- Docs updated: `FRONTEND_RENDERING.md`, `ARCHITECTURE.md`, `CODEMAP.md`, `DECISIONS.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 07: Next.js shell and design system (2026-11-28)
- Added: shadcn/ui black-and-white design system (`globals.css` tokens, light/dark `ThemeProvider`, `ThemeToggle`, 19 UI primitives), Server Component app shell (`Sidebar`, `Topbar`, `Breadcrumbs`, `BottomTabs`, `CommandPalette`, `EmptyState`), route stubs across `(dashboard)`, `(auth)`, `(mobile)`, `(public)` plus `/api/health`, `createQueryClient` + `qk` + `QueryProvider`, Axios envelope client (`apiClient`, `ApiError`, `BaseApiService`), `useUiStore`, shared UI components (`PageHeader`, `StatusDot`, `DataTable`, `ConfirmDialog`, `TableSkeleton`, `CardGridSkeleton`, `PageSkeleton`), 9 Vitest unit tests, and 6 Playwright E2E smoke tests (1280px desktop & 390px mobile) wired into CI.
- Docs updated: `CODEMAP.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `ENVIRONMENT.md`, `FEATURES.md`, `PROGRESS.md`, `CHANGELOG.md`, `TESTING.md`.

### Phase 06: FastAPI skeleton (2026-11-28)
- Added: layered `ml-service/src/` layout + ABCs (`BaseMLModel`, `BaseModelTrainer`, `BaseModelPredictor`, `BaseModelLoader`, `BaseEvaluator`, `BasePreprocessor`, `BasePipeline`, `Stage`), `pydantic-settings` `Settings`, JSON logging + `RequestIdMiddleware` + envelope exception handlers, lifespan Redis/Pinecone clients + `/ready` probe (Redis, Kafka, Pinecone), `require_service_token` (`hmac.compare_digest`), lazy `ModelRegistry` + `GET /models`, `PipelineRunner`, `Dockerfile`, and 11 pytest tests.
- Changed: anchored `/models/` in `.gitignore` so `ml-service/src/models/` is tracked.
- Docs updated: `API.md`, `ARCHITECTURE.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 05b: Worker app, unit of work and transactional outbox (2026-11-28)
- Added: `WorkerModule` + `configureWorker` + `docker/worker.Dockerfile` + `worker:dev`/`worker:start`, `IUnitOfWork`/`MongoUnitOfWork` + session-aware `BaseRepository`, `OutboxMessage` + migration `20261128-1200-create-outbox-indexes` + `OutboxRepository` + `OutboxPublisher`, `OutboxRelay` + `QueueDispatcher`/`KafkaDispatcher`/`DomainEventDispatcher`, `BaseUseCase`, outbox-aware `BasePublisher`, and real Atlas+Redis delivery tests.
- Docs updated: `ARCHITECTURE.md`, `DATA_MODEL.md`, `RUNBOOK.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 05: Redis cache and BullMQ foundation (2026-11-28)
- Added: `RedisModule` (`ioredis`, `REDIS_CLIENT`, `RedisService`, `RedisHealthIndicatorService`), `ICache`/`RedisCache`/`CacheKeys`/`BaseCacheService`/`BaseObjectCacheService`/`BaseListCacheService`/`CacheModule`, `ILock`/`RedisLock`, `QUEUE_NAMES`/`QueueFactory`/`MessagingModule` (10 BullMQ queues with 5 attempts + exponential backoff), `BaseProcessor`, `BasePublisher`, `WriteBehindBuffer`, and real Redis contract tests.
- Docs updated: `DATA_MODEL.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 04: NestJS core skeleton (2026-11-28)
- Added: `/api` global prefix + URI versioning `v1`, `helmet` + CORS allowlist, `nestjs-pino` structured logging with secret redaction + `RequestIdMiddleware` + `RequestContext`, `AppException` + `AllExceptionsFilter` + `ResponseInterceptor` + `@RawResponse()`, global `ValidationPipe` (`details.fields`), `@nestjs/terminus` `/api/v1/health` and `/api/v1/health/ready` (5 probes + 2s cache), `KafkaAdminService`, `@nestjs/swagger` at `/api/docs` (non-prod), `enableShutdownHooks()`, and 18 e2e tests.
- Docs updated: `API.md`, `ENVIRONMENT.md`, `RUNBOOK.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 03b: Migrations and index management (2026-11-28)
- Added: `umzug`-based `MongoMigrationRunner` (`IMigrationRunner`, `Migration`), `0001-baseline` migration, `createIndexSafe`/`createTtlIndex`/`ensureValidator` helpers, `checkIndexDrift` (`migrate:drift`), `RedisMigrationLock` (`lock:migrate`, 10m TTL), `migrate:{up,down,status,drift}` scripts, CI `migrations` job, and integration tests against real Atlas + Redis.
- Docs updated: `MIGRATIONS.md`, `DATA_MODEL.md`, `RUNBOOK.md`, `DECISIONS.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 03: MongoDB, Pinecone and Cloudinary adapters (2026-11-28)
- Added: typed `EnvSchema` + `ConfigurationModule` + `TimeService`, `BaseEntity`/`IRepository`/`BaseException`/`InfraError`/`BaseMapper`/`BaseService`, `DatabaseModule` + `BaseRepository`, `IVectorStore`/`PineconeAdapter`/`VectorModule`, `IMediaStorage`/`CloudinaryAdapter`/`StorageModule`, `backend/scripts/pinecone-setup.ts` (`infra:pinecone`), `ConnectionsStatusService`, and vendor-SDK boundary rule in `.dependency-cruiser.cjs`.
- Docs updated: `ENVIRONMENT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 02: Docker infra (Redis, Kafka) and test-data strategy (2026-11-28)
- Added: `infra/docker-compose.yml` (`redis:7-alpine`, `apache/kafka:3.9.0` KRaft, `sentinel-net`), `infra/scripts/create-topics.sh`, `scripts/infra-topics.mjs`, `scripts/infra-reset.mjs`, `infra:{up,down,topics,reset}` scripts, `backend/test/support/{namespace,redis-test-client}.ts`, `backend/test/integration/namespace-isolation.spec.ts`, `ml-service/tests/{conftest,test_namespace_isolation}.py`, `tests/data/README.md`, and CI `integration` job.
- Changed: `.gitignore` to ignore `tests/data/**` except `README.md`.
- Docs updated: `ENVIRONMENT.md`, `RUNBOOK.md`, `EVENTS.md`, `ARCHITECTURE.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

### Phase 01: Monorepo and CI pipeline (2026-11-28)
- Added: root pnpm workspace (`backend`, `backend/apps/*`, `frontend`), `.nvmrc`, `.editorconfig`, `.gitignore`, `.prettierrc.json`, `.prettierignore`, `.dependency-cruiser.cjs`, `commitlint.config.cjs`, `.husky/` hooks, `.github/workflows/ci.yml`, `scripts/run-ml.mjs`, `frontend` (Next.js App Router + Vitest), `backend` (NestJS monorepo `api` + `worker` + `health` module + Vitest + ESLint), `ml-service` (FastAPI + `GET /health` + Ruff + pytest), `contracts/.gitkeep`, `infra/README.md`, and `.env.example` in all three apps.
- Changed: `backend` restructured from single-app CLI output to `apps/api`, `apps/worker`, `libs/`, `modules/`, `test/`.
- Removed: default Next.js demo content and `@nestjs/observe` starter boilerplate.
- Docs updated: `ENVIRONMENT.md`, `RUNBOOK.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

<!-- Template
### Phase N: Name (commit abc1234, YYYY-MM-DD)
- Added:
- Changed:
- Removed:
- Docs updated:
-->
