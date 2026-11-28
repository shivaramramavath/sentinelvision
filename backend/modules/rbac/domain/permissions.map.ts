import { Permission } from './enums/permissions.enum.js';
import { Role } from './enums/roles.enum.js';

export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  [Role.SuperAdmin]: Object.values(Permission),
  [Role.Investigator]: [
    Permission.CamerasRead,
    Permission.CamerasManage,
    Permission.CasesRead,
    Permission.CasesWrite,
    Permission.CasesClose,
    Permission.ReferencesWrite,
    Permission.SearchRun,
    Permission.CandidatesRead,
    Permission.CandidatesReview,
    Permission.CandidatesApprove,
    Permission.SightingsRead,
    Permission.EvidenceRead,
    Permission.EvidenceVerify,
    Permission.ReportsCreate,
    Permission.AlertsRead,
    Permission.VerificationManage,
  ],
  [Role.Reviewer]: [
    Permission.CamerasRead,
    Permission.CasesRead,
    Permission.CandidatesRead,
    Permission.CandidatesReview,
    Permission.SightingsRead,
    Permission.EvidenceRead,
    Permission.AlertsRead,
  ],
  [Role.Viewer]: [
    Permission.CamerasRead,
    Permission.CasesRead,
    Permission.CandidatesRead,
    Permission.SightingsRead,
    Permission.EvidenceRead,
    Permission.AlertsRead,
  ],
  [Role.MobileOperator]: [Permission.StreamPublish],
};
