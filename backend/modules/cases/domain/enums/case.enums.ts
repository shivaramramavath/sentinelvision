export enum CaseStatus {
  Draft = 'draft',
  Active = 'active',
  Found = 'found',
  Closed = 'closed',
}

export enum CasePriority {
  Normal = 'normal',
  High = 'high',
  Critical = 'critical',
}

export enum CaseGender {
  Male = 'male',
  Female = 'female',
  Other = 'other',
  Unknown = 'unknown',
}

export const TRACKING_STATUSES = [CaseStatus.Active, CaseStatus.Found] as const;
