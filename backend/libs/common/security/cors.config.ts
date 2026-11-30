export interface CorsOptionsConfig {
  origin: (
    requestOrigin: string | undefined,
    cb: (err: Error | null, allow?: boolean) => void,
  ) => void;
  credentials: boolean;
  methods: string[];
  allowedHeaders: string[];
  maxAge: number;
}

export function createCorsOptions(allowedOrigins: string[]): CorsOptionsConfig {
  const allowSet = new Set(allowedOrigins.map((o) => o.trim()).filter(Boolean));

  return {
    origin: (requestOrigin, cb) => {
      if (!requestOrigin || allowSet.has(requestOrigin)) {
        cb(null, true);
        return;
      }
      cb(new Error(`Origin ${requestOrigin} not allowed by CORS`), false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Authorization',
      'Content-Type',
      'If-None-Match',
      'X-Request-Id',
      'X-Step-Up-Token',
    ],
    maxAge: 600,
  };
}
