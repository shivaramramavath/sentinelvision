export type JourneyStepStatus = 'confirmed' | 'ml_verified' | 'unverified';

export interface JourneyStepDto {
  sightingId: string;
  candidateId: string;
  cameraId: string;
  cameraName: string;
  lat: number;
  lng: number;
  ts: string;
  band: string;
  status: JourneyStepStatus;
  method?: 'auto' | 'human';
  legNote?: string;
  gapHours?: number;
  thumbUrl?: string;
}

export interface JourneySegmentDto {
  start: string;
  end: string;
  sightingIds: string[];
  dayLabel: string;
}

export interface JourneyPathDto {
  score: number;
  steps: JourneyStepDto[];
  segments: JourneySegmentDto[];
}

export interface JourneyDto {
  caseId: string;
  best: JourneyPathDto;
  alternatives: JourneyPathDto[];
  tentative: JourneyStepDto[];
  computedAt: string;
}
