import { Module } from '@nestjs/common';
import { RealtimeGateway } from './presentation/gateways/realtime.gateway.js';

@Module({
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
