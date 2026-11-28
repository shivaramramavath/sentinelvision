import { ApiError } from '@/infrastructure/api/errors/api-error';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  EMAIL_NOT_VERIFIED: 'Verify your email before signing in.',
  ACCOUNT_DISABLED: 'Your account has been disabled. Contact an administrator.',
  EMAIL_ALREADY_EXISTS: 'An account with this email already exists.',
  EMAIL_ALREADY_IN_USE: 'An account with this email already exists.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a moment and try again.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  TOKEN_INVALID: 'This link is invalid or has already been used.',
  TOKEN_EXPIRED: 'This link has expired. Request a new one.',
  OAUTH_EMAIL_UNVERIFIED: 'Your OAuth provider email must be verified.',
  OAUTH_STATE_INVALID: 'Sign-in session expired. Please try again.',
  OAUTH_CODE_INVALID: 'Sign-in code is invalid or expired.',
  AUTH_STEP_UP_REQUIRED: 'Please confirm your identity to continue.',
  AUTH_STEP_UP_FAILED: 'Verification failed. Check your password or code.',
  AUTH_OTP_INVALID: 'Verification code is invalid or has expired.',
  AUTH_OTP_ATTEMPTS_EXCEEDED: 'Too many invalid codes. Request a new code.',
  AUTH_OTP_COOLDOWN: 'Please wait 60 seconds before requesting another code.',
  AUTH_OTP_RATE_LIMITED: 'Too many code requests. Try again later.',
  WEAK_PASSWORD: 'Password does not meet security requirements.',
  NETWORK_ERROR: 'Unable to reach the server. Check your connection.',
};

export function mapAuthErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return AUTH_ERROR_MESSAGES[error.code] ?? error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}
