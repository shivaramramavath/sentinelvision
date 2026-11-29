import type { MatchesCandidateV1 } from '../../../../libs/common/events/event-validator.js';

export interface ICandidateIngestor {
  ingest(msg: MatchesCandidateV1): Promise<void>;
}
