export interface EmailJob {
  to: string;
  template: 'verify' | 'reset' | 'stepup-otp';
  url?: string;
  code?: string;
  requestId?: string;
}
