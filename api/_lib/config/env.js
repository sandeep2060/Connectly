import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local .env.local / .env when running locally (Vercel injects environment variables directly).
const candidateEnvPaths = [
  path.resolve(__dirname, '../../../.env.local'),
  path.resolve(__dirname, '../../../.env'),
  path.resolve(process.cwd(), '.env.local'),
  path.resolve(process.cwd(), '.env'),
];

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

export function parseDurationToMs(raw, fallbackMs) {
  if (!raw) return fallbackMs;
  const trimmed = String(raw).trim();
  const match = /^(\d+)\s*(ms|s|m|h|d)?$/i.exec(trimmed);
  if (!match) return fallbackMs;

  const amount = Number(match[1]);
  const unit = (match[2] || 's').toLowerCase();
  const multipliers = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * (multipliers[unit] || 1000);
}

function buildAllowedOrigins(source, isProduction) {
  const origins = new Set(
    String(source.CLIENT_ORIGIN || '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/$/, ''))
      .filter(Boolean)
  );

  if (source.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${source.VERCEL_PROJECT_PRODUCTION_URL.trim()}`);
  }
  if (source.VERCEL_URL) {
    origins.add(`https://${source.VERCEL_URL.trim()}`);
  }

  if (!isProduction && origins.size === 0) {
    origins.add('http://localhost:5173');
  }

  return Array.from(origins);
}

export function loadEnv(overrides = {}) {
  const source = { ...process.env, ...overrides };
  const isVercel = Boolean(source.VERCEL);
  const nodeEnv =
    source.NODE_ENV ||
    (source.VERCEL_ENV === 'production' ? 'production' : 'development');
  const isProduction = nodeEnv === 'production' || source.VERCEL_ENV === 'production';
  const useSecureCookies = isProduction || isVercel;

  return {
    nodeEnv,
    isVercel,
    isProduction,
    useSecureCookies,
    databaseUrl: source.DATABASE_URL || source.POSTGRES_URL || '',
    jwtAccessSecret: source.JWT_ACCESS_SECRET || '',
    jwtAccessExpiresIn: source.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshTokenExpiresIn: source.REFRESH_TOKEN_EXPIRES_IN || '7d',
    refreshTokenTtlMs: parseDurationToMs(
      source.REFRESH_TOKEN_EXPIRES_IN || '7d',
      7 * 24 * 60 * 60 * 1000
    ),
    clientOrigins: buildAllowedOrigins(source, isProduction),
    requireEmailVerification:
      String(source.REQUIRE_EMAIL_VERIFICATION || 'false').toLowerCase() === 'true',
    cloudinary: {
      cloudName: String(source.CLOUDINARY_CLOUD_NAME || '').trim(),
      apiKey: String(source.CLOUDINARY_API_KEY || '').trim(),
      apiSecret: String(source.CLOUDINARY_API_SECRET || '').trim(),
      folder: String(source.CLOUDINARY_FOLDER || 'connectly/profiles').trim(),
    },
  };
}

export function validateRequiredEnv(config) {
  const missing = [];
  if (!config.databaseUrl) missing.push('DATABASE_URL');
  if (!config.jwtAccessSecret) missing.push('JWT_ACCESS_SECRET');

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. Configure Vercel Environment Variables or local .env using .env.example.`
    );
  }

  if (config.isProduction && config.jwtAccessSecret.length < 32) {
    throw new Error(
      'JWT_ACCESS_SECRET must be at least 32 characters in production.'
    );
  }
}
