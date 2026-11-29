export type ConsentState = 'valid' | 'expiring' | 'expired' | 'revoked' | 'missing';

export interface ConsentRecordDto {
  id: string;
  cameraId: string;
  authorisationRef: string;
  owner: string;
  purpose: string;
  legalBasis: string;
  validFrom: string;
  validTo: string;
  signageConfirmed: boolean;
  notes?: string;
  revokedAt?: string;
  revokedBy?: string;
  state: ConsentState;
  aiEligible: boolean;
  daysRemaining?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CameraConsentStatusDto {
  cameraId: string;
  state: ConsentState;
  aiEligible: boolean;
  daysRemaining?: number;
  record: ConsentRecordDto | null;
}

export interface CreateConsentInput {
  authorisationRef: string;
  owner: string;
  legalBasis: string;
  validFrom: string;
  validTo: string;
  signageConfirmed: boolean;
  notes?: string;
}
