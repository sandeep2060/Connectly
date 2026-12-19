export function toSafeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    dateOfBirth:
      row.date_of_birth instanceof Date
        ? row.date_of_birth.toISOString().slice(0, 10)
        : String(row.date_of_birth).slice(0, 10),
    accountStatus: row.account_status,
    emailVerified: Boolean(row.email_verified),
    onboardingCompleted: Boolean(row.onboarding_completed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLoginAt: row.last_login_at,
  };
}

export function createAuthRepository(pool) {
  return {
    async findUserByEmail(normalizedEmail) {
      const { rows } = await pool.query(
        `SELECT u.id, u.full_name, u.email, u.password_hash, u.date_of_birth,
                u.account_status, u.email_verified, u.created_at, u.updated_at, u.last_login_at,
                COALESCE(up.onboarding_completed, FALSE) AS onboarding_completed
         FROM users u
         LEFT JOIN user_profiles up ON up.user_id = u.id
         WHERE LOWER(u.email) = LOWER($1)
         LIMIT 1`,
        [normalizedEmail]
      );
      return rows[0] || null;
    },

    async findUserById(userId) {
      const { rows } = await pool.query(
        `SELECT u.id, u.full_name, u.email, u.date_of_birth,
                u.account_status, u.email_verified, u.created_at, u.updated_at, u.last_login_at,
                COALESCE(up.onboarding_completed, FALSE) AS onboarding_completed
         FROM users u
         LEFT JOIN user_profiles up ON up.user_id = u.id
         WHERE u.id = $1
         LIMIT 1`,
        [userId]
      );
      return rows[0] || null;
    },

    async createUser({ fullName, email, passwordHash, dateOfBirth }) {
      const { rows } = await pool.query(
        `INSERT INTO users (full_name, email, password_hash, date_of_birth, account_status, email_verified)
         VALUES ($1, $2, $3, $4, 'active', FALSE)
         RETURNING id, full_name, email, date_of_birth,
                   account_status, email_verified, created_at, updated_at, last_login_at,
                   FALSE AS onboarding_completed`,
        [fullName, email, passwordHash, dateOfBirth]
      );
      return rows[0];
    },

    async updateLastLoginAt(userId) {
      const { rows } = await pool.query(
        `UPDATE users u
         SET last_login_at = NOW()
         FROM (SELECT $1::uuid AS target_id) q
         LEFT JOIN user_profiles up ON up.user_id = q.target_id
         WHERE u.id = q.target_id
         RETURNING u.id, u.full_name, u.email, u.date_of_birth,
                   u.account_status, u.email_verified, u.created_at, u.updated_at, u.last_login_at,
                   COALESCE(up.onboarding_completed, FALSE) AS onboarding_completed`,
        [userId]
      );
      return rows[0] || null;
    },

    async createRefreshToken({ userId, tokenHash, expiresAt }) {
      const { rows } = await pool.query(
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)
         RETURNING id, user_id, expires_at, revoked_at, created_at`,
        [userId, tokenHash, expiresAt]
      );
      return rows[0];
    },

    async findRefreshTokenWithUser(tokenHash) {
      const { rows } = await pool.query(
        `SELECT rt.id AS token_id,
                rt.user_id,
                rt.token_hash,
                rt.expires_at,
                rt.revoked_at,
                u.id,
                u.full_name,
                u.email,
                u.date_of_birth,
                u.account_status,
                u.email_verified,
                u.created_at,
                u.updated_at,
                u.last_login_at,
                COALESCE(up.onboarding_completed, FALSE) AS onboarding_completed
         FROM refresh_tokens rt
         INNER JOIN users u ON u.id = rt.user_id
         LEFT JOIN user_profiles up ON up.user_id = u.id
         WHERE rt.token_hash = $1
         LIMIT 1`,
        [tokenHash]
      );
      return rows[0] || null;
    },

    async revokeRefreshTokenByHash(tokenHash) {
      await pool.query(
        `UPDATE refresh_tokens
         SET revoked_at = NOW()
         WHERE token_hash = $1 AND revoked_at IS NULL`,
        [tokenHash]
      );
    },

    async revokeAllUserRefreshTokens(userId) {
      await pool.query(
        `UPDATE refresh_tokens
         SET revoked_at = NOW()
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId]
      );
    },

    async rotateRefreshToken({ oldTokenId, userId, newTokenHash, newExpiresAt }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const revokeResult = await client.query(
          `UPDATE refresh_tokens
           SET revoked_at = NOW()
           WHERE id = $1 AND revoked_at IS NULL
           RETURNING id`,
          [oldTokenId]
        );

        if (revokeResult.rowCount === 0) {
          await client.query('ROLLBACK');
          return false;
        }

        await client.query(
          `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
           VALUES ($1, $2, $3)`,
          [userId, newTokenHash, newExpiresAt]
        );

        await client.query('COMMIT');
        return true;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
