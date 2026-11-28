import { Module } from '@nestjs/common';
import { ROOM_POLICY } from '../../libs/infrastructure/websocket/index.js';
import { AuthModule } from '../auth/auth.module.js';
import { RbacModule } from '../rbac/rbac.module.js';
import { DevicesSocketListener } from './application/listeners/devices-socket.listener.js';
import { SessionRevocationListener } from './application/listeners/session-revocation.listener.js';
import { PermissionRoomPolicy } from './application/policies/permission-room.policy.js';
import { RoomManagerService } from './application/services/room-manager.service.js';
import { RealtimeGateway } from './presentation/gateways/realtime.gateway.js';
import { SocketAuthMiddleware } from './presentation/middleware/socket-auth.middleware.js';

@Module({
  imports: [AuthModule, RbacModule],
  providers: [
    {
      provide: ROOM_POLICY,
      useClass: PermissionRoomPolicy,
    },
    RoomManagerService,
    SocketAuthMiddleware,
    RealtimeGateway,
    SessionRevocationListener,
    DevicesSocketListener,
  ],
  exports: [RealtimeGateway, RoomManagerService],
})
export class RealtimeModule {}
