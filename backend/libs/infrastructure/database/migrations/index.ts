import type { Migration } from '../migration.types.js';
import { baselineMigration } from './0001-baseline.js';
import { createOutboxIndexesMigration } from './20261128-1200-create-outbox-indexes.js';
import { createUsersIndexesMigration } from './20261128-1400-create-users-indexes.js';
import { createAuditLedgerIndexesMigration } from './20261128-1900-create-audit-ledger-indexes.js';
import { createCamerasIndexesMigration } from './20261128-2000-create-cameras-indexes.js';
import { createCameraDevicesIndexesMigration } from './20261128-2100-create-camera-devices-indexes.js';
import { createCasesIndexesMigration } from './20261128-2200-create-cases-indexes.js';
import { createReferenceImagesIndexesMigration } from './20261129-0100-create-reference-images-indexes.js';
import { createConsentRecordsIndexesMigration } from './20261129-0200-create-consent-records-indexes.js';
import { createThresholdProfilesMigration } from './20261129-0300-create-threshold-profiles.js';
import { createCandidatesAndEvidenceMigration } from './20261129-0400-create-candidates-and-evidence.js';
import { createSightingsAndImagesMigration } from './20261129-0500-create-sightings-and-images.js';
import { createVerificationSettingsMigration } from './20261129-0600-create-verification-settings.js';
import { createNotificationsIndexesMigration } from './20261129-0700-create-notifications-indexes.js';
import { createReviewsAndLabelsMigration } from './20261129-0800-create-reviews-and-labels.js';
import { createJourneysIndexesMigration } from './20261129-0900-create-journeys-indexes.js';
import { createPerfIndexesMigration } from './20261129-1000-perf-indexes.js';
import { createModelMetricsDailyMigration } from './20261130-0100-create-model-metrics-daily.js';
import { createLearningIndexesMigration } from './20261130-0200-create-learning-indexes.js';
import { createShadowReportsMigration } from './20261130-0300-create-shadow-reports.js';
import { createDataRequestsMigration } from './20261130-0400-create-data-requests.js';

export const migrations: Migration[] = [
  baselineMigration,
  createOutboxIndexesMigration,
  createUsersIndexesMigration,
  createAuditLedgerIndexesMigration,
  createCamerasIndexesMigration,
  createCameraDevicesIndexesMigration,
  createCasesIndexesMigration,
  createReferenceImagesIndexesMigration,
  createConsentRecordsIndexesMigration,
  createThresholdProfilesMigration,
  createCandidatesAndEvidenceMigration,
  createSightingsAndImagesMigration,
  createVerificationSettingsMigration,
  createNotificationsIndexesMigration,
  createReviewsAndLabelsMigration,
  createJourneysIndexesMigration,
  createPerfIndexesMigration,
  createModelMetricsDailyMigration,
  createLearningIndexesMigration,
  createShadowReportsMigration,
  createDataRequestsMigration,
];
