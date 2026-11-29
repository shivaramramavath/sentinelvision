export type SightingStatus = 'unverified' | 'ml_verified' | 'confirmed' | 'rejected';

export interface SightingImageRef {
  id: string;
  kind: string;
  thumbUrl: string;
}

export interface SightingDto {
  id: string;
  caseId: string;
  cameraId: string;
  cameraName: string;
  location: { lat: number; lng: number };
  firstSeenUtc: string;
  lastSeenUtc: string;
  localDate: string;
  frameCount: number;
  candidateCount: number;
  bestProbability: number;
  band: string;
  status: SightingStatus;
  method?: 'auto' | 'human';
  reasons: string[];
  images: SightingImageRef[];
}

export interface SightingImageSignedUrlDto {
  id: string;
  sightingId: string;
  url: string;
  sha256: string;
  expiresInSec: number;
}
