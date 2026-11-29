export enum EnrollmentStatus {
  Pending = 'pending',
  Enrolled = 'enrolled',
  Rejected = 'rejected',
  Failed = 'failed',
}

export enum ReferenceSource {
  Uploaded = 'uploaded',
  Promoted = 'promoted',
}

export type ReferenceModality = 'face' | 'reid';

export type PhotoCheckVerdict = 'good' | 'limited' | 'unusable';
