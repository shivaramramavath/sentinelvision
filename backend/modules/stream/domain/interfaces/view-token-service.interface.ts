export interface ViewTokenClaims {
  sub: string;
  camId: string;
  scope: 'view';
}

export interface ViewTokenResult {
  token: string;
  whepUrl: string;
  expiresAt: string;
}

export interface IViewTokenService {
  issue(userId: string, cameraId: string): ViewTokenResult;
  verify(token: string, expectedCameraId: string): boolean;
}
