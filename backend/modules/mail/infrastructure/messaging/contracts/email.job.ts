export interface EmailJob {
  to: string;
  template: 'verify' | 'reset';
  url: string;
  requestId?: string;
}
