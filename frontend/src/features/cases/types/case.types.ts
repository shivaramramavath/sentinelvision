export type CaseStatus = 'draft' | 'active' | 'found' | 'closed';
export type CasePriority = 'normal' | 'high' | 'critical';
export type CaseGender = 'male' | 'female' | 'other' | 'unknown';

export interface CaseLastSeen {
  placeText: string;
  lat: number;
  lng: number;
  time: string;
}

export interface CaseReporter {
  name: string;
  phone: string;
  relation: string;
}

export interface CaseDto {
  id: string;
  caseNumber: string;
  personName: string;
  age?: number;
  gender?: CaseGender;
  heightCm?: number;
  clothing?: string;
  bag?: string;
  distinguishingMarks?: string;
  lastSeen?: CaseLastSeen;
  reporter?: CaseReporter;
  status: CaseStatus;
  priority: CasePriority;
  createdBy: string;
  activatedAt?: string;
  closedBy?: string;
  closedAt?: string;
  closeReason?: string;
  autoVerify: boolean;
  allowTraining: boolean;
  legalHold: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedCasesDto {
  items: CaseDto[];
  nextCursor: string | null;
}

export interface ListCasesParams {
  q?: string;
  status?: CaseStatus;
  priority?: CasePriority;
  cursor?: string;
  limit?: number;
}

export interface CreateCaseInput {
  personName: string;
  age?: number;
  gender?: CaseGender;
  heightCm?: number;
  clothing?: string;
  bag?: string;
  distinguishingMarks?: string;
  lastSeen?: CaseLastSeen;
  reporter?: CaseReporter;
  priority: CasePriority;
  autoVerify?: boolean;
  allowTraining?: boolean;
}

export type UpdateCaseInput = Partial<CreateCaseInput> & {
  legalHold?: boolean;
};
