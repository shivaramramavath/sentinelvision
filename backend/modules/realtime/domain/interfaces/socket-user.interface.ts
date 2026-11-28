import type { Role } from '../../../users/domain/enums/user.enums.js';

export interface SocketAuthUser {
  userId: string;
  role: Role;
  sid: string;
  aud: 'web' | 'mobile';
}

export interface AuthenticatedSocketData {
  user?: SocketAuthUser;
}
