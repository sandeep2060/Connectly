import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../api/_lib/app.js';
import { loadEnv } from '../api/_lib/config/env.js';
import { ensureDatabaseSchema } from '../api/_lib/config/ensureSchema.js';
import { createVercelHandler } from '../api/_lib/serverless.js';

function createInMemoryAuthRepo() {
  const users = new Map();
  const refreshTokens = new Map();
  let forceDbFailure = false;

  const checkFailure = () => {
    if (forceDbFailure) {
      const err = new Error('connect ECONNREFUSED 127.0.0.1:5432');
      err.code = 'ECONNREFUSED';
      throw err;
    }
  };

  return {
    setForceDbFailure(value) {
      forceDbFailure = value;
    },

    async findUserByEmail(email) {
      checkFailure();
      const target = email.toLowerCase();
      for (const user of users.values()) {
        if (user.email.toLowerCase() === target) {
          return { ...user };
        }
      }
      return null;
    },

    async findUserById(userId) {
      checkFailure();
      const user = users.get(userId);
      if (!user) return null;
      const { password_hash: _omitted, ...safeFields } = user;
      return { ...safeFields };
    },

    async createUser({ fullName, email, passwordHash, dateOfBirth }) {
      checkFailure();
      for (const existing of users.values()) {
        if (existing.email.toLowerCase() === email.toLowerCase()) {
          const err = new Error('duplicate key value violates unique constraint');
          err.code = '23505';
          throw err;
        }
      }

      const now = new Date();
      const user = {
        id: crypto.randomUUID(),
        full_name: fullName,
        email: email.toLowerCase(),
        password_hash: passwordHash,
        date_of_birth: dateOfBirth,
        account_status: 'active',
        email_verified: false,
        created_at: now,
        updated_at: now,
        last_login_at: null,
      };
      users.set(user.id, user);
      const { password_hash: _omitted, ...safeFields } = user;
      return { ...safeFields };
    },

    async updateLastLoginAt(userId) {
      checkFailure();
      const user = users.get(userId);
      if (!user) return null;
      user.last_login_at = new Date();
      user.updated_at = new Date();
      const { password_hash: _omitted, ...safeFields } = user;
      return { ...safeFields };
    },

    async createRefreshToken({ userId, tokenHash, expiresAt }) {
      checkFailure();
      const token = {
        id: crypto.randomUUID(),
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
        revoked_at: null,
        created_at: new Date(),
      };
      refreshTokens.set(token.id, token);
      return { ...token };
    },

    async findRefreshTokenWithUser(tokenHash) {
      checkFailure();
      for (const token of refreshTokens.values()) {
        if (token.token_hash === tokenHash) {
          const user = users.get(token.user_id);
          if (!user) return null;
          return {
            token_id: token.id,
            user_id: token.user_id,
            token_hash: token.token_hash,
            expires_at: token.expires_at,
            revoked_at: token.revoked_at,
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            date_of_birth: user.date_of_birth,
            account_status: user.account_status,
            email_verified: user.email_verified,
            created_at: user.created_at,
            updated_at: user.updated_at,
            last_login_at: user.last_login_at,
          };
        }
      }
      return null;
    },

    async revokeRefreshTokenByHash(tokenHash) {
      checkFailure();
      for (const token of refreshTokens.values()) {
        if (token.token_hash === tokenHash && !token.revoked_at) {
          token.revoked_at = new Date();
        }
      }
    },

    async revokeAllUserRefreshTokens(userId) {
      checkFailure();
      for (const token of refreshTokens.values()) {
        if (token.user_id === userId && !token.revoked_at) {
          token.revoked_at = new Date();
        }
      }
    },

    async rotateRefreshToken({ oldTokenId, userId, newTokenHash, newExpiresAt }) {
      checkFailure();
      const old = refreshTokens.get(oldTokenId);
      if (!old || old.revoked_at) return false;
      old.revoked_at = new Date();
      const next = {
        id: crypto.randomUUID(),
        user_id: userId,
        token_hash: newTokenHash,
        expires_at: newExpiresAt,
        revoked_at: null,
        created_at: new Date(),
      };
      refreshTokens.set(next.id, next);
      return true;
    },
  };
}

function extractRefreshCookie(setCookieHeader) {
  if (!setCookieHeader) return '';
  const match = /connectly_refresh_token=([^;]+)/.exec(setCookieHeader);
  return match ? `connectly_refresh_token=${match[1]}` : '';
}

describe('Connectly Auth API', () => {
  const config = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/connectly_test',
    JWT_ACCESS_SECRET: 'test-only-access-secret-minimum-32-characters-long',
    JWT_ACCESS_EXPIRES_IN: '15m',
    REFRESH_TOKEN_EXPIRES_IN: '7d',
    CLIENT_ORIGIN: 'http://localhost:5173',
  });

  const authRepo = createInMemoryAuthRepo();
  const app = createApp({ config, authRepo });
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('registers a valid 18+ user, normalizes email, and omits password hashes', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Maya Lin',
        email: '  Maya.Lin@Example.COM ',
        password: 'Connectly1!',
        dateOfBirth: '1999-05-14',
      }),
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.user.email, 'maya.lin@example.com');
    assert.equal(body.user.fullName, 'Maya Lin');
    assert.equal(body.user.emailVerified, false);
    assert.equal(body.user.passwordHash, undefined);
    assert.equal(body.user.password_hash, undefined);
  });

  it('rejects duplicate email registration (case-insensitive)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Maya Duplicate',
        email: 'maya.lin@example.com',
        password: 'Connectly1!',
        dateOfBirth: '1998-01-20',
      }),
    });

    assert.equal(res.status, 409);
    const body = await res.json();
    assert.equal(body.code, 'EMAIL_ALREADY_EXISTS');
  });

  it('rejects invalid email and weak password', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test User',
        email: 'not-an-email',
        password: 'weak',
        dateOfBirth: '1995-03-10',
      }),
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.code, 'VALIDATION_ERROR');
    assert.ok(body.fieldErrors.email);
    assert.ok(body.fieldErrors.password);
  });

  it('rejects underage registration on server', async () => {
    const today = new Date();
    const underageYear = today.getUTCFullYear() - 17;
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Too Young',
        email: 'underage@example.com',
        password: 'Connectly1!',
        dateOfBirth: `${underageYear}-01-15`,
      }),
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.fieldErrors.dateOfBirth, /18 and above/);
  });

  it('rejects invalid calendar dates such as Feb 30 or future dates', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Bad Date',
        email: 'baddate@example.com',
        password: 'Connectly1!',
        dateOfBirth: '2000-02-30',
      }),
    });
    assert.equal(invalidRes.status, 400);

    const futureRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Future Date',
        email: 'futuredate@example.com',
        password: 'Connectly1!',
        dateOfBirth: '2099-01-01',
      }),
    });
    assert.equal(futureRes.status, 400);
  });

  it('returns generic error for nonexistent account and incorrect password', async () => {
    const noUserRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nobody@example.com',
        password: 'Connectly1!',
      }),
    });
    assert.equal(noUserRes.status, 401);
    const noUserBody = await noUserRes.json();

    const wrongPassRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'maya.lin@example.com',
        password: 'WrongPassword1!',
      }),
    });
    assert.equal(wrongPassRes.status, 401);
    const wrongPassBody = await wrongPassRes.json();

    assert.equal(noUserBody.message, wrongPassBody.message);
    assert.equal(wrongPassBody.message, 'Invalid email or password.');
  });

  it('logs in, accesses /me, rotates refresh token, detects reuse, and revokes on logout', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'maya.lin@example.com',
        password: 'Connectly1!',
      }),
    });

    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.ok(loginBody.accessToken);
    assert.ok(loginBody.user.lastLoginAt);
    assert.equal(loginBody.refreshToken, undefined);

    const rawSetCookie = loginRes.headers.get('set-cookie');
    assert.ok(rawSetCookie.includes('HttpOnly'));
    const cookie1 = extractRefreshCookie(rawSetCookie);
    assert.ok(cookie1);

    // Protected route without token -> 401
    const unauthMe = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauthMe.status, 401);

    // Protected route with valid token -> 200
    const authMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.accessToken}` },
    });
    assert.equal(authMe.status, 200);
    const meBody = await authMe.json();
    assert.equal(meBody.user.email, 'maya.lin@example.com');

    // Expired access token -> 401 ACCESS_TOKEN_EXPIRED
    const expiredToken = jwt.sign(
      { sub: loginBody.user.id, email: loginBody.user.email, status: 'active' },
      config.jwtAccessSecret,
      {
        algorithm: 'HS256',
        expiresIn: '-10s',
        issuer: 'connectly-api',
        audience: 'connectly-client',
      }
    );
    const expiredMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredMe.status, 401);
    const expiredBody = await expiredMe.json();
    assert.equal(expiredBody.code, 'ACCESS_TOKEN_EXPIRED');

    // Tampered JWT signature -> 401 INVALID_ACCESS_TOKEN
    const badSigMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.accessToken}tampered` },
    });
    assert.equal(badSigMe.status, 401);
    const badSigBody = await badSigMe.json();
    assert.equal(badSigBody.code, 'INVALID_ACCESS_TOKEN');

    // Refresh token rotation -> new cookie & accessToken
    const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie1 },
    });
    assert.equal(refreshRes.status, 200);
    const refreshBody = await refreshRes.json();
    assert.ok(refreshBody.accessToken);
    const cookie2 = extractRefreshCookie(refreshRes.headers.get('set-cookie'));
    assert.ok(cookie2);
    assert.notEqual(cookie2, cookie1);

    // Reusing rotated cookie1 triggers reuse protection & revokes cookie2 too
    const reuseRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie1 },
    });
    assert.equal(reuseRes.status, 401);

    const postReuseRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie2 },
    });
    assert.equal(postReuseRes.status, 401);

    // Fresh login then logout revokes cookie
    const login2Res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'maya.lin@example.com',
        password: 'Connectly1!',
      }),
    });
    const cookie3 = extractRefreshCookie(login2Res.headers.get('set-cookie'));
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie3 },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutRefresh = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie3 },
    });
    assert.equal(afterLogoutRefresh.status, 401);
  });

  it('returns 503 without leaking secrets on database connection failure', async () => {
    authRepo.setForceDbFailure(true);
    try {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'maya.lin@example.com',
          password: 'Connectly1!',
        }),
      });
      assert.equal(res.status, 503);
      const body = await res.json();
      assert.equal(body.code, 'DATABASE_UNAVAILABLE');
      assert.ok(!JSON.stringify(body).includes('ECONNREFUSED'));
    } finally {
      authRepo.setForceDbFailure(false);
    }
  });

  it('runs via Vercel serverless handler with Vercel env origins and Secure cookies', async () => {
    const vercelConfig = loadEnv({
      NODE_ENV: 'test',
      VERCEL: '1',
      VERCEL_ENV: 'production',
      VERCEL_URL: 'connectly-preview.vercel.app',
      VERCEL_PROJECT_PRODUCTION_URL: 'connectly.vercel.app',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/connectly_test',
      JWT_ACCESS_SECRET: 'vercel-test-access-secret-at-least-32-characters-long',
    });

    assert.equal(vercelConfig.useSecureCookies, true);
    assert.ok(vercelConfig.clientOrigins.includes('https://connectly.vercel.app'));
    assert.ok(vercelConfig.clientOrigins.includes('https://connectly-preview.vercel.app'));

    const catchAllHandler = createVercelHandler(undefined, {
      config: vercelConfig,
      authRepo,
    });

    const serverlessServer = http.createServer((req, res) => {
      return catchAllHandler(req, res);
    });

    await new Promise((resolve) => serverlessServer.listen(0, '127.0.0.1', resolve));
    const port = serverlessServer.address().port;

    try {
      const healthRes = await fetch(`http://127.0.0.1:${port}/api/index?__apiPath=/health`, {
        headers: { Origin: 'https://connectly.vercel.app' },
      });
      assert.equal(healthRes.status, 200);
      assert.equal(
        healthRes.headers.get('access-control-allow-origin'),
        'https://connectly.vercel.app'
      );

      const loginRes = await fetch(`http://127.0.0.1:${port}/api/index?__apiPath=/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://connectly.vercel.app',
        },
        body: JSON.stringify({
          email: 'maya.lin@example.com',
          password: 'Connectly1!',
        }),
      });
      assert.equal(loginRes.status, 200);
      const setCookie = loginRes.headers.get('set-cookie') || '';
      assert.ok(setCookie.includes('HttpOnly'));
      assert.ok(setCookie.includes('Secure'));
      assert.ok(setCookie.includes('SameSite=Lax'));

      // Same-origin custom/preview domain POST /api/auth/register works without explicit CLIENT_ORIGIN
      const regRes = await fetch(`http://127.0.0.1:${port}/api/index?__apiPath=/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://custom-connectly.example',
          'x-forwarded-host': 'custom-connectly.example',
          'x-forwarded-proto': 'https',
        },
        body: JSON.stringify({
          fullName: 'Vercel Preview User',
          email: 'preview.user@example.com',
          password: 'Connectly1!',
          dateOfBirth: '1997-04-12',
        }),
      });
      assert.equal(regRes.status, 201);
      const regBody = await regRes.json();
      assert.equal(regBody.user.email, 'preview.user@example.com');
    } finally {
      await new Promise((resolve) => serverlessServer.close(resolve));
    }
  });

  it('auto-applies SQL migrations on fresh database via ensureDatabaseSchema', async () => {
    const executedSql = [];
    const appliedMigrations = new Set();

    const mockClient = {
      async query(sql, params) {
        executedSql.push(sql.trim());
        if (sql.includes('SELECT 1 FROM schema_migrations')) {
          return { rows: appliedMigrations.has(params[0]) ? [{ '?column?': 1 }] : [] };
        }
        if (sql.includes('INSERT INTO schema_migrations')) {
          appliedMigrations.add(params[0]);
        }
        return { rows: [] };
      },
      release() {},
    };

    const mockPool = {
      async query(sql) {
        if (sql.includes('to_regclass')) {
          return { rows: [{ users_tbl: null, profiles_tbl: null }] };
        }
        return { rows: [] };
      },
      async connect() {
        return mockClient;
      },
    };

    await ensureDatabaseSchema(mockPool, `mock-key-${Date.now()}`);
    assert.ok(appliedMigrations.has('001_init_auth.sql'));
    assert.ok(appliedMigrations.has('002_onboarding_profiles.sql'));
    assert.ok(executedSql.some((q) => q.includes('CREATE TABLE IF NOT EXISTS users')));
  });
});
