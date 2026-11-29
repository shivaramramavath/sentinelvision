export interface EmailJob {
  to: string;
  template: 'verify' | 'reset' | 'stepup-otp' | 'candidate-alert';
  url?: string;
  code?: string;
  requestId?: string;
  alert?: {
    caseNumber: string;
    cameraName: string;
    time: string;
    band: string;
    actionRequired: boolean;
  };
}
