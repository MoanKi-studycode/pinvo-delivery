import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_ENV_PATH = path.resolve(__dirname, '../../../../.env');

if (fs.existsSync(ROOT_ENV_PATH)) {
  dotenv.config({ path: ROOT_ENV_PATH, override: false });
}

const commaSeparatedListSchema = z
  .string()
  .min(1)
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length > 0),
  )
  .refine((items) => items.length > 0, {
    message: 'Must contain at least one non-empty value',
  });

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),

  // Database (runtime app_user without BYPASSRLS + admin URL for migrations/seeds)
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid PostgreSQL connection URL'),
  DATABASE_ADMIN_URL: z
    .string()
    .url('DATABASE_ADMIN_URL must be a valid PostgreSQL connection URL')
    .optional(),
  DB_POOL_MIN: z.coerce.number().int().min(0).max(20).default(2),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),

  // Redis
  REDIS_URL: z.string().url('REDIS_URL must be a valid Redis connection URL'),

  // JWT Authentication
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().min(1).default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().min(1).default('30d'),

  // Security: SSRF Guard & Rate Limiting
  ALLOWED_REDIRECT_DOMAINS: commaSeparatedListSchema,
  SSRF_MAX_REDIRECTS: z.coerce.number().int().min(1).max(5).default(3),
  SSRF_TIMEOUT_MS: z.coerce.number().int().min(500).max(10000).default(3000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),

  // Object Storage (Cloudflare R2 / AWS S3)
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().min(1).default('auto'),
  S3_BUCKET: z.string().min(1).default('sme-delivery-media'),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  S3_PRESIGNED_EXPIRES_IN: z.coerce.number().int().min(30).max(3600).default(300),
  S3_MAX_UPLOAD_BYTES: z.coerce.number().int().min(1024).max(512000).default(512000),

  // Geo & Routing Providers
  GEO_PRIMARY_PROVIDER: z.enum(['goong', 'vietmap']).default('goong'),
  GOONG_API_KEY: z.string().optional(),
  GOONG_BASE_URL: z.string().url().default('https://rsapi.goong.io'),
  VIETMAP_API_KEY: z.string().optional(),
  VIETMAP_BASE_URL: z.string().url().default('https://maps.vietmap.vn/api'),
  ORS_API_KEY: z.string().optional(),
  ORS_BASE_URL: z.string().url().default('https://api.openrouteservice.org'),
  ORS_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),

  // Firebase Cloud Messaging
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),

  // Domain Defaults
  HAZARD_DEFAULT_TTL_MINUTES: z.coerce.number().int().min(15).max(720).default(150),
  HAZARD_DEFAULT_RADIUS_METERS: z.coerce.number().int().min(10).max(500).default(80),
  PII_MASK_AFTER_HOURS: z.coerce.number().int().min(1).max(168).default(24),
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): AppEnv {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }
  return result.data;
}

export const env: AppEnv = parseEnv(process.env);
