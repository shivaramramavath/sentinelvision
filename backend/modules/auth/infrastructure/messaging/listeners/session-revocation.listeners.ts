import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SESSION_STORE } from '../../../auth.tokens.js';
import {
  AUTH_EVENTS,
  PasswordChanged,
  UserDisabled,
} from '../../../domain/events/auth.events.js';
import type { ISessionStore } from '../../../domain/interfaces/session-store.interface.js';

@Injectable()
export class SessionRevocationListeners {
  constructor(
    @Inject(SESSION_STORE) private readonly sessionStore: ISessionStore,
  ) {}

  @OnEvent(AUTH_EVENTS.PasswordChanged)
  async onPasswordChanged(event: PasswordChanged): Promise<void> {
    await this.sessionStore.revokeAll(event.userId, event.keepSid);
  }

  @OnEvent(AUTH_EVENTS.UserDisabled)
  async onUserDisabled(event: UserDisabled): Promise<void> {
    await this.sessionStore.revokeAll(event.userId);
  }
}
