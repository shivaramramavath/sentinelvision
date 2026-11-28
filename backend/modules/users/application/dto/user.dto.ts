import type { Role, UserStatus } from '../../domain/enums/user.enums.js';

export interface UserDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  emailVerified: boolean;
}
