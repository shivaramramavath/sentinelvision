export interface PublishTokenClaims {
  sub: string;
  deviceId: string;
  camId: string;
  scope: 'publish';
  path: string;
}

export interface PublishTokenResult {
  token: string;
  whipUrl: string;
  expiresAt: string;
  path: string;
}

export interface IPublishTokenService {
  issue(userId: string, deviceId: string, cameraId: string): PublishTokenResult;
  verify(token: string, expectedPath: string): PublishTokenClaims | null;
}
