export interface HelmetConfig {
  contentSecurityPolicy: boolean;
  crossOriginEmbedderPolicy: boolean;
  frameguard: { action: 'deny' };
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' };
  noSniff: boolean;
  hidePoweredBy: boolean;
}

export function createHelmetConfig(): HelmetConfig {
  return {
    contentSecurityPolicy: true,
    crossOriginEmbedderPolicy: false,
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    noSniff: true,
    hidePoweredBy: true,
  };
}
