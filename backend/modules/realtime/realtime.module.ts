import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SessionRevocationListener } from './application/listeners/session-revocation.listener.js';
import { RealtimeGateway } from './presentation/gateways/realtime.gateway.js';
import { SocketAuthMiddleware } from './presentation/middleware/socket-auth.middleware.js';

@Module({
  imports: [AuthModule],
  providers: [SocketAuthMiddleware, RealtimeGateway, SessionRevocationListener],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
