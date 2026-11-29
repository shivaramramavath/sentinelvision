import type { Band } from '../../../candidates/domain/enums/candidate.enums.js';

export type SearchModeType = 'by_image' | 'multi_angle' | 'by_case';

export interface SearchResultDto {
  caseId: string;
  caseNumber: string;
  personName: string;
  band: Band;
  modalities: Array<'face' | 'reid'>;
  probability?: never;
  matchedReferenceIds: string[];
}

export interface SearchModeInput {
  images?: Buffer[];
  caseId?: string;
  limit?: number;
}

export interface ISearchMode {
  readonly mode: SearchModeType;
  execute(input: SearchModeInput): Promise<SearchResultDto[]>;
}
