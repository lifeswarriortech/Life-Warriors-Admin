'use strict';

const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config();

const boolFromEnv = (defaultValue = false) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultValue;
      return val.toLowerCase() === 'true' || val === '1';
    });

const intFromEnv = (defaultValue) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultValue;
      const parsed = Number.parseInt(val, 10);
      return Number.isNaN(parsed) ? defaultValue : parsed;
    });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: intFromEnv(3000),
  APP_URL: z.string().url().default('http://localhost:3000'),
  TRUST_PROXY: intFromEnv(0),

  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/life_warriors_corp'),

  SESSION_SECRET: z
    .string()
    .min(16, 'SESSION_SECRET must be at least 16 characters')
    .default('dev-only-session-secret-change-before-production'),
  SESSION_NAME: z.string().min(1).default('lw.sid'),
  SESSION_MAX_AGE_MS: intFromEnv(8 * 60 * 60 * 1000),

  SEED_FOUNDER_EMAIL: z.string().email().optional(),
  SEED_FOUNDER_PASSWORD: z.string().min(8).optional(),
  SEED_CEO_EMAIL: z.string().email().optional(),
  SEED_CEO_PASSWORD: z.string().min(8).optional(),
  SEED_MANAGER_EMAIL: z.string().email().optional(),
  SEED_MANAGER_PASSWORD: z.string().min(8).optional(),

  SEED_SUPER_ADMIN_EMAIL: z.string().email().default('admin@lifewarriorslimited.com'),
  SEED_SUPER_ADMIN_PASSWORD: z.string().min(8).default('ChangeMe!2026Strong'),
  SEED_IR_MANAGER_EMAIL: z.string().email().default('ceo@lifewarriorslimited.com'),
  SEED_IR_MANAGER_PASSWORD: z.string().min(8).default('ChangeMe!2026IrMgr'),
  SEED_CS_EMAIL: z.string().email().default('manager@lifewarriorslimited.com'),
  SEED_CS_PASSWORD: z.string().min(8).default('ChangeMe!2026CompSec'),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  CLOUDINARY_ROOT_FOLDER: z.string().default('life-warriors-corporate'),

  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: intFromEnv(587),
  SMTP_SECURE: boolFromEnv(false),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('Life Warriors Limited <noreply@lifewarriorslimited.com>'),
  IR_NOTIFICATION_EMAIL: z.string().email().default('lifewarriorsoffical@gmail.com'),
  COMPANY_SECRETARY_EMAIL: z.string().email().default('lifewarriorsoffical@gmail.com'),

  TURNSTILE_SITE_KEY: z.string().optional().default(''),
  TURNSTILE_SECRET_KEY: z.string().optional().default(''),
  CAPTCHA_HMAC_SECRET: z
    .string()
    .min(16, 'CAPTCHA_HMAC_SECRET must be at least 16 characters')
    .default('dev-only-captcha-hmac-secret-change-before-prod'),

  REMINDER_CRON_ENABLED: boolFromEnv(true),
  REMINDER_CRON_EXPRESSION: z.string().default('*/5 * * * *'),

  ANALYTICS_PROVIDER: z.string().optional().default(''),
  ANALYTICS_DOMAIN: z.string().optional().default(''),
  ANALYTICS_SCRIPT_URL: z.string().optional().default(''),

  // Search Engine Verification & Analytics Hooks
  GOOGLE_SITE_VERIFICATION: z.string().optional().default(''),
  BING_SITE_VERIFICATION: z.string().optional().default(''),

  // Meta Business Verification & Developer App Settings
  META_DOMAIN_VERIFICATION_TOKEN: z.string().optional().default(''),
  META_APP_ID: z.string().optional().default(''),
  META_APP_SECRET: z.string().optional().default(''),
  FACEBOOK_URL: z.string().optional().default(''),
  INSTAGRAM_URL: z.string().optional().default(''),
  LINKEDIN_URL: z.string().optional().default(''),

  FORCE_SECURE_COOKIES: boolFromEnv(false),
  ENABLE_HSTS: boolFromEnv(false),
});

const parsed = envSchema.safeParse(process.env);

const isServerless = Boolean(process.env.VERCEL);

if (!parsed.success) {
  const details = JSON.stringify(parsed.error.flatten().fieldErrors);
  console.error('Invalid environment configuration:', details);
  if (isServerless) {
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  process.exit(1);
}

const raw = parsed.data;

if (raw.NODE_ENV === 'production') {
  if (raw.SESSION_SECRET.startsWith('dev-only-')) {
    const msg = 'SESSION_SECRET must be explicitly set in production Environment Variables.';
    console.error('FATAL:', msg);
    if (isServerless) throw new Error(msg);
    process.exit(1);
  }
  if (raw.CAPTCHA_HMAC_SECRET.startsWith('dev-only-')) {
    const msg = 'CAPTCHA_HMAC_SECRET must be explicitly set in production Environment Variables.';
    console.error('FATAL:', msg);
    if (isServerless) throw new Error(msg);
    process.exit(1);
  }
}

// Guard against accidental localhost APP_URL leaking into production canonicals/sitemaps/OG tags.
const rawOrigin = raw.APP_URL.replace(/\/+$/, '');
const isLocalhostOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawOrigin);
const effectiveAppOrigin =
  (raw.NODE_ENV === 'production' || isServerless) && isLocalhostOrigin
    ? 'https://lifewarriorslimited.com'
    : rawOrigin;

const env = Object.freeze({
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  isDev: raw.NODE_ENV === 'development',
  isTest: raw.NODE_ENV === 'test',
  isServerless,
  appOrigin: effectiveAppOrigin,
  cloudinaryConfigured: Boolean(
    raw.CLOUDINARY_CLOUD_NAME && raw.CLOUDINARY_API_KEY && raw.CLOUDINARY_API_SECRET
  ),
  smtpConfigured: Boolean(raw.SMTP_HOST),
  turnstileConfigured: Boolean(raw.TURNSTILE_SITE_KEY && raw.TURNSTILE_SECRET_KEY),
});

module.exports = env;
