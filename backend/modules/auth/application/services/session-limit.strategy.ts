import { Injectable } from '@nestjs/common';
import { Role } from '../../../users/domain/enums/user.enums.js';

export interface ISessionLimitStrategy {
  limitFor(role: Role): number;
}

const ROLE_LIMITS: Record<Role, number> = {
  [Role.SuperAdmin]: 3,
  [Role.Investigator]: 3,
  [Role.Reviewer]: 3,
  [Role.Viewer]: 5,
  [Role.MobileOperator]: 1,
};

@Injectable()
export class RoleSessionLimitStrategy implements ISessionLimitStrategy {
  limitFor(role: Role): number {
    return ROLE_LIMITS[role] ?? 3;
  }
}
