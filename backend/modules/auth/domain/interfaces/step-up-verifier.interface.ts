export type StepUpMethod = 'password' | 'otp';

export interface IStepUpVerifier {
  readonly method: StepUpMethod;
  verify(userId: string, credential: string): Promise<boolean>;
}
