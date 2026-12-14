require('dotenv').config();
const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
  LOG_LEVEL: z.enum(['info', 'warn', 'error']).default('info'),
});

const rawEnv =
  process.env.NODE_ENV === 'test'
    ? {
        DATABASE_URL: 'mysql://test:test@localhost:3306/rms_test',
        JWT_ACCESS_SECRET: 'test_access_secret_key_for_jest_suite',
        JWT_REFRESH_SECRET: 'test_refresh_secret_key_for_jest_suite',
        ...process.env,
      }
    : process.env;

const parsed = envSchema.safeParse(rawEnv);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const config = parsed.data;

if (config.NODE_ENV === 'production') {
  if (
    config.JWT_ACCESS_SECRET.length < 32 ||
    config.JWT_REFRESH_SECRET.length < 32 ||
    /change_this|placeholder|secret_key/i.test(config.JWT_ACCESS_SECRET) ||
    /change_this|placeholder|secret_key/i.test(config.JWT_REFRESH_SECRET)
  ) {
    console.error('FATAL: Production JWT secrets must be unique random strings of at least 32 characters.');
    process.exit(1);
  }
  if (config.CORS_ORIGIN.includes('*')) {
    console.error('FATAL: Wildcard (*) CORS_ORIGIN is not permitted in production.');
    process.exit(1);
  }
}

module.exports = config;
