import type { SocketAuthUser } from './socket-user.interface.js';

export interface RoomJoinRequest {
  room: string;
  user: SocketAuthUser;
}

export interface IRoomPolicy {
  canJoin(request: RoomJoinRequest): Promise<boolean> | boolean;
}
