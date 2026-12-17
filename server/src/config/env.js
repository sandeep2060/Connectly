import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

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

export function loadEnv(overrides = {}) {
  const source = { ...process.env, ...overrides };
  const nodeEnv = source.NODE_ENV || 'development';
  const port = Number(source.PORT || 5000);
  const clientOrigins = String(source.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: Number.isFinite(port) && port > 0 ? port : 5000,
    databaseUrl: source.DATABASE_URL || '',
    jwtAccessSecret: source.JWT_ACCESS_SECRET || '',
    jwtAccessExpiresIn: source.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshTokenExpiresIn: source.REFRESH_TOKEN_EXPIRES_IN || '7d',
    refreshTokenTtlMs: parseDurationToMs(
      source.REFRESH_TOKEN_EXPIRES_IN || '7d',
      7 * 24 * 60 * 60 * 1000
    ),
    clientOrigins,
    requireEmailVerification:
      String(source.REQUIRE_EMAIL_VERIFICATION || 'false').toLowerCase() === 'true',
  };
}

export function validateRequiredEnv(config) {
  const missing = [];
  if (!config.databaseUrl) missing.push('DATABASE_URL');
  if (!config.jwtAccessSecret) missing.push('JWT_ACCESS_SECRET');

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. Configure server/.env using server/.env.example.`
    );
  }

  if (config.isProduction && config.jwtAccessSecret.length < 32) {
    throw new Error(
      'JWT_ACCESS_SECRET must be at least 32 characters in production.'
    );
  }
}
