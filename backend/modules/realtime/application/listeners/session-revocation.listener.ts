import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  AUTH_EVENTS,
  LoggedOut,
  PasswordChanged,
  RefreshReuseDetected,
  SessionEvicted,
  UserDisabled,
} from '../../../auth/domain/events/auth.events.js';
import { RealtimeGateway } from '../../presentation/gateways/realtime.gateway.js';

@Injectable()
export class SessionRevocationListener {
  private readonly logger = new Logger(SessionRevocationListener.name);

  constructor(private readonly gateway: RealtimeGateway) {}

  @OnEvent(AUTH_EVENTS.LoggedOut)
  async onLoggedOut(event: LoggedOut): Promise<void> {
    this.logger.debug(
      `Disconnecting sockets for logged-out session ${event.sid}`,
    );
    await this.gateway.disconnectSession(event.sid);
  }

  @OnEvent(AUTH_EVENTS.SessionEvicted)
  async onSessionEvicted(event: SessionEvicted): Promise<void> {
    this.logger.debug(`Disconnecting sockets for evicted session ${event.sid}`);
    await this.gateway.disconnectSession(event.sid);
  }

  @OnEvent(AUTH_EVENTS.RefreshReuseDetected)
  async onRefreshReuseDetected(event: RefreshReuseDetected): Promise<void> {
    this.logger.warn(
      `Disconnecting all sockets for user ${event.userId} due to refresh reuse`,
    );
    await this.gateway.disconnectUser(event.userId);
  }

  @OnEvent(AUTH_EVENTS.PasswordChanged)
  async onPasswordChanged(event: PasswordChanged): Promise<void> {
    this.logger.debug(
      `Disconnecting sockets for user ${event.userId} on password change`,
    );
    await this.gateway.disconnectUser(event.userId, event.keepSid);
  }

  @OnEvent(AUTH_EVENTS.UserDisabled)
  async onUserDisabled(event: UserDisabled): Promise<void> {
    this.logger.warn(`Disconnecting sockets for disabled user ${event.userId}`);
    await this.gateway.disconnectUser(event.userId);
  }
}
