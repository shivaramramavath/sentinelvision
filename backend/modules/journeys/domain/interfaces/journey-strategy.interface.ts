export type JourneyStepStatus = 'confirmed' | 'ml_verified' | 'unverified';

export interface SightingNode {
  sightingId: string;
  candidateId: string;
  cameraId: string;
  cameraName: string;
  lat: number;
  lng: number;
  ts: Date;
  band: string;
  status: JourneyStepStatus;
  method?: 'auto' | 'human';
  probability: number;
  thumbUrl?: string;
}

export interface JourneyStep {
  sightingId: string;
  candidateId: string;
  cameraId: string;
  cameraName: string;
  lat: number;
  lng: number;
  ts: Date;
  band: string;
  status: JourneyStepStatus;
  method?: 'auto' | 'human';
  legNote?: string;
  gapHours?: number;
  thumbUrl?: string;
}

export interface JourneySegment {
  start: Date;
  end: Date;
  sightingIds: string[];
  dayLabel: string;
}

export interface JourneyPath {
  score: number;
  steps: JourneyStep[];
  segments: JourneySegment[];
}

export interface IJourneyStrategy {
  compute(
    nodes: SightingNode[],
    edgeScore: (a: SightingNode, b: SightingNode) => number,
    k: number,
  ): JourneyPath[];
}
