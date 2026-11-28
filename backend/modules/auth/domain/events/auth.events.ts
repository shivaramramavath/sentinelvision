export const AUTH_EVENTS = {
  UserRegistered: 'auth.user.registered',
  EmailVerified: 'auth.email.verified',
  PasswordChanged: 'auth.password.changed',
  LoginSucceeded: 'auth.login.succeeded',
  LoginFailed: 'auth.login.failed',
  LoggedOut: 'auth.logged_out',
} as const;

export class UserRegistered {
  readonly occurredAt: Date;

  constructor(
    public readonly userId: string,
    public readonly email: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class EmailVerified {
  readonly occurredAt: Date;

  constructor(
    public readonly userId: string,
    public readonly email: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class PasswordChanged {
  readonly occurredAt: Date;

  constructor(
    public readonly userId: string,
    public readonly email: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class LoginSucceeded {
  readonly occurredAt: Date;

  constructor(
    public readonly userId: string,
    public readonly sid: string,
    public readonly ip: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class LoginFailed {
  readonly occurredAt: Date;

  constructor(
    public readonly email: string,
    public readonly ip: string,
    public readonly reason:
      'THROTTLED' | 'BAD_CREDENTIALS' | 'ACCOUNT_NOT_ACTIVE',
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class LoggedOut {
  readonly occurredAt: Date;

  constructor(
    public readonly userId: string,
    public readonly sid: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}
