import type { Band } from '@/features/candidates/types/candidate.types';

export interface SearchResultDto {
  caseId: string;
  caseNumber: string;
  personName: string;
  band: Band;
  modalities: Array<'face' | 'reid'>;
  matchedReferenceIds: string[];
}
