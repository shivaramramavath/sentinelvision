import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  SITE_TIMEZONE: z.string().default('UTC').refine(isValidTimeZone, {
    message: 'Invalid IANA timezone in SITE_TIMEZONE',
  }),

  MONGODB_URI: z
    .string()
    .url({ message: 'MONGODB_URI must be a valid connection URL' }),
  REDIS_HOST: z.string().min(1).default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  KAFKA_BROKERS: z.string().min(1).default('localhost:9094'),

  PINECONE_API_KEY: z.string().min(10, 'PINECONE_API_KEY is required'),
  PINECONE_INDEX_FACE: z.string().min(1, 'PINECONE_INDEX_FACE is required'),
  PINECONE_INDEX_REID: z.string().min(1, 'PINECONE_INDEX_REID is required'),
  PINECONE_FACE_DIM: z.coerce.number().int().positive().default(512),
  PINECONE_REID_DIM: z.coerce.number().int().positive().default(512),
  PINECONE_METRIC: z
    .enum(['cosine', 'euclidean', 'dotproduct'])
    .default('cosine'),

  CLOUDINARY_CLOUD_NAME: z.string().min(1, 'CLOUDINARY_CLOUD_NAME is required'),
  CLOUDINARY_API_KEY: z.string().min(1, 'CLOUDINARY_API_KEY is required'),
  CLOUDINARY_API_SECRET: z.string().min(1, 'CLOUDINARY_API_SECRET is required'),
  CLOUDINARY_ROOT_FOLDER: z.string().min(1).default('sentinel/dev'),

  WEB_URL: z.string().url().default('http://localhost:3000'),
  BREVO_API_KEY: z.string().optional(),
  BREVO_SENDER_EMAIL: z.string().email().optional(),
  BREVO_SENDER_NAME: z.string().min(1).optional(),
  MAIL_FROM: z.string().min(1).default('noreply@sentinelvision.local'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev-only-jwt-secret-change-me-32chars'),
  JWT_ACCESS_TTL_SEC: z.coerce.number().int().positive().default(900),
  JWT_ISSUER: z.string().min(1).default('sentinel-vision-ai'),
  REFRESH_TTL_SEC: z.coerce.number().int().positive().default(604800),
  COOKIE_DOMAIN: z.string().optional(),

  OAUTH_REDIRECT_BASE: z
    .string()
    .url()
    .default('http://localhost:4000/api/v1/auth'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().url().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  GITHUB_CALLBACK_URL: z.string().url().optional(),

  SECRET_BOX_KEY: z
    .string()
    .min(1)
    .default('BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc='),

  MEDIAMTX_API_URL: z.string().url().default('http://mediamtx:9997'),
  MEDIAMTX_RTSP_INTERNAL_URL: z.string().url().default('rtsp://127.0.0.1:8554'),
  MEDIAMTX_WEBRTC_PUBLIC_URL: z.string().url().default('http://localhost:8889'),
  STREAM_VIEW_SECRET: z
    .string()
    .min(16)
    .default('dev-only-stream-view-secret-32c'),
  STREAM_PUBLISH_SECRET: z
    .string()
    .min(16)
    .default('dev-only-stream-publish-secret-32'),
  STREAM_SERVICE_TOKEN: z
    .string()
    .min(16)
    .default('dev-only-stream-service-token-32c'),

  ML_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
  ML_SERVICE_TOKEN: z
    .string()
    .min(16)
    .default('dev-only-ml-service-token-32char'),

  TURN_URLS: z.string().default('stun:stun.l.google.com:19302'),
  TURN_STATIC_SECRET: z.string().optional(),
  TURN_TTL_SEC: z.coerce.number().int().positive().default(3600),
});

export type AppConfig = z.infer<typeof EnvSchema>;

export function parseEnv(raw: NodeJS.ProcessEnv): AppConfig {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'ENV'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return parsed.data;
}

export function loadEnv(
  envFilePath = path.resolve(process.cwd(), '.env'),
): AppConfig {
  dotenv.config({ path: envFilePath, quiet: true });
  return parseEnv(process.env);
}
