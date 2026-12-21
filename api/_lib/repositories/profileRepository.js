import { calculateAgeYears, parseStrictIsoDate } from '../utils/date.js';
import {
  buildBaseUsernameSlug,
  getUsernameChangeStatus,
} from '../utils/username.js';

function computeAgeFromDbDate(dbDate) {
  if (!dbDate) return null;
  const iso =
    dbDate instanceof Date ? dbDate.toISOString().slice(0, 10) : String(dbDate).slice(0, 10);
  const parsed = parseStrictIsoDate(iso);
  if (!parsed) return null;
  return calculateAgeYears(parsed);
}

function mapPhotoRow(row) {
  return {
    id: row.id,
    imageUrl: row.image_url,
    isPrimary: Boolean(row.is_primary),
    displayOrder: Number(row.display_order),
    createdAt: row.created_at,
  };
}

function mapPreferencesRow(row) {
  if (!row) {
    return {
      minAge: 18,
      maxAge: 45,
      preferredGenders: ['everyone'],
      preferredDistance: 25,
      preferredIntentions: [],
    };
  }
  return {
    minAge: Number(row.min_age),
    maxAge: Number(row.max_age),
    preferredGenders: Array.isArray(row.preferred_genders) ? row.preferred_genders : ['everyone'],
    preferredDistance: Number(row.preferred_distance),
    preferredIntentions: Array.isArray(row.preferred_intentions) ? row.preferred_intentions : [],
  };
}

function mapPrivacyRow(row, profileRow) {
  if (!row) {
    return {
      profileVisibility: profileRow?.profile_visibility || 'members',
      showOnlineStatus:
        profileRow?.show_online_status !== undefined
          ? Boolean(profileRow.show_online_status)
          : true,
      showLastActive:
        profileRow?.show_last_active !== undefined
          ? Boolean(profileRow.show_last_active)
          : false,
      friendRequestPermission: 'everyone',
      messagePermission: 'connections',
      showIntentionsOnProfile: true,
    };
  }

  return {
    profileVisibility: row.profile_visibility,
    showOnlineStatus: Boolean(row.show_online_status),
    showLastActive: Boolean(row.show_last_active),
    friendRequestPermission: row.friend_request_permission,
    messagePermission: row.message_permission,
    showIntentionsOnProfile: Boolean(row.show_intentions_on_profile),
  };
}

export function createProfileRepository(pool) {
  async function loadProfileBundle(clientOrPool, userId) {
    const userRes = await clientOrPool.query(
      `SELECT id, full_name, username, username_changed_at, email, date_of_birth,
              account_status, email_verified, created_at, last_login_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [userId]
    );
    const userRow = userRes.rows[0];
    if (!userRow) return null;

    const [profileRes, photosRes, interestsRes, intentionsRes, prefsRes, privacyRes] =
      await Promise.all([
        clientOrPool.query(
          `SELECT id, user_id, gender, city, bio, profile_visibility,
                  show_online_status, show_last_active, onboarding_completed,
                  age_assurance_tier, created_at, updated_at
           FROM user_profiles
           WHERE user_id = $1
           LIMIT 1`,
          [userId]
        ),
        clientOrPool.query(
          `SELECT id, image_url, provider_asset_id, is_primary, display_order, created_at
           FROM profile_photos
           WHERE user_id = $1
           ORDER BY is_primary DESC, display_order ASC, created_at ASC`,
          [userId]
        ),
        clientOrPool.query(
          `SELECT i.id, i.name, i.slug
           FROM user_interests ui
           INNER JOIN interests i ON i.id = ui.interest_id
           WHERE ui.user_id = $1
           ORDER BY i.name ASC`,
          [userId]
        ),
        clientOrPool.query(
          `SELECT ci.id, ci.name, ci.slug, uci.is_visible
           FROM user_connection_intentions uci
           INNER JOIN connection_intentions ci ON ci.id = uci.intention_id
           WHERE uci.user_id = $1
           ORDER BY ci.id ASC`,
          [userId]
        ),
        clientOrPool.query(
          `SELECT min_age, max_age, preferred_genders, preferred_distance, preferred_intentions
           FROM user_discovery_preferences
           WHERE user_id = $1
           LIMIT 1`,
          [userId]
        ),
        clientOrPool.query(
          `SELECT show_online_status, show_last_active, profile_visibility,
                  friend_request_permission, message_permission, show_intentions_on_profile
           FROM user_privacy_settings
           WHERE user_id = $1
           LIMIT 1`,
          [userId]
        ),
      ]);

    const profileRow = profileRes.rows[0] || null;
    const dobIso =
      userRow.date_of_birth instanceof Date
        ? userRow.date_of_birth.toISOString().slice(0, 10)
        : String(userRow.date_of_birth).slice(0, 10);

    const username =
      userRow.username || buildBaseUsernameSlug(userRow.full_name, userRow.email);
    const usernameStatus = getUsernameChangeStatus(userRow.username_changed_at);

    return {
      user: {
        id: userRow.id,
        fullName: userRow.full_name,
        username,
        usernameChangedAt: userRow.username_changed_at || null,
        canChangeUsername: usernameStatus.canChange,
        usernameDaysRemaining: usernameStatus.daysRemaining,
        nextUsernameChangeAt: usernameStatus.nextChangeAt,
        email: userRow.email,
        dateOfBirth: dobIso,
        age: computeAgeFromDbDate(dobIso),
        accountStatus: userRow.account_status,
        emailVerified: Boolean(userRow.email_verified),
        createdAt: userRow.created_at,
        lastLoginAt: userRow.last_login_at,
        onboardingCompleted: Boolean(profileRow?.onboarding_completed),
      },
      profile: profileRow
        ? {
            id: profileRow.id,
            gender: profileRow.gender,
            city: profileRow.city,
            bio: profileRow.bio,
            onboardingCompleted: Boolean(profileRow.onboarding_completed),
            ageAssuranceTier: profileRow.age_assurance_tier,
            createdAt: profileRow.created_at,
            updatedAt: profileRow.updated_at,
          }
        : null,
      photos: photosRes.rows.map(mapPhotoRow),
      interests: interestsRes.rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        slug: row.slug,
      })),
      intentions: intentionsRes.rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        slug: row.slug,
        isVisible: Boolean(row.is_visible),
      })),
      preferences: mapPreferencesRow(prefsRes.rows[0]),
      privacy: mapPrivacyRow(privacyRes.rows[0], profileRow),
    };
  }

  return {
    async listInterests() {
      const { rows } = await pool.query(
        'SELECT id, name, slug FROM interests ORDER BY id ASC'
      );
      return rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        slug: row.slug,
      }));
    },

    async listIntentions() {
      const { rows } = await pool.query(
        'SELECT id, name, slug FROM connection_intentions ORDER BY id ASC'
      );
      return rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        slug: row.slug,
      }));
    },

    async getValidInterestIds(ids) {
      if (!ids || ids.length === 0) return [];
      const { rows } = await pool.query(
        'SELECT id FROM interests WHERE id = ANY($1::int[])',
        [ids]
      );
      return rows.map((r) => Number(r.id));
    },

    async getValidIntentionIds(ids) {
      if (!ids || ids.length === 0) return [];
      const { rows } = await pool.query(
        'SELECT id FROM connection_intentions WHERE id = ANY($1::int[])',
        [ids]
      );
      return rows.map((r) => Number(r.id));
    },

    async findUserByUsername(username) {
      const { rows } = await pool.query(
        `SELECT id, username
         FROM users
         WHERE LOWER(username) = LOWER($1)
         LIMIT 1`,
        [username]
      );
      return rows[0] || null;
    },

    async getFullProfileByUserId(userId) {
      return loadProfileBundle(pool, userId);
    },

    async completeOnboarding(userId, data) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        await client.query(
          `INSERT INTO user_profiles (
             user_id, gender, city, bio,
             profile_visibility, show_online_status, show_last_active,
             onboarding_completed
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
           ON CONFLICT (user_id) DO UPDATE SET
             gender = EXCLUDED.gender,
             city = EXCLUDED.city,
             bio = EXCLUDED.bio,
             profile_visibility = EXCLUDED.profile_visibility,
             show_online_status = EXCLUDED.show_online_status,
             show_last_active = EXCLUDED.show_last_active,
             onboarding_completed = TRUE`,
          [
            userId,
            data.gender,
            data.city,
            data.bio,
            data.privacy.profileVisibility,
            data.privacy.showOnlineStatus,
            data.privacy.showLastActive,
          ]
        );

        await client.query('DELETE FROM user_interests WHERE user_id = $1', [userId]);
        for (const interestId of data.interestIds) {
          await client.query(
            'INSERT INTO user_interests (user_id, interest_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [userId, interestId]
          );
        }

        await client.query('DELETE FROM user_connection_intentions WHERE user_id = $1', [userId]);
        for (const item of data.intentions) {
          await client.query(
            `INSERT INTO user_connection_intentions (user_id, intention_id, is_visible)
             VALUES ($1, $2, $3)
             ON CONFLICT (user_id, intention_id) DO UPDATE SET is_visible = EXCLUDED.is_visible`,
            [userId, item.intentionId, item.isVisible]
          );
        }

        await client.query(
          `INSERT INTO user_discovery_preferences (
             user_id, min_age, max_age, preferred_genders, preferred_distance, preferred_intentions
           )
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (user_id) DO UPDATE SET
             min_age = EXCLUDED.min_age,
             max_age = EXCLUDED.max_age,
             preferred_genders = EXCLUDED.preferred_genders,
             preferred_distance = EXCLUDED.preferred_distance,
             preferred_intentions = EXCLUDED.preferred_intentions`,
          [
            userId,
            data.preferences.minAge,
            data.preferences.maxAge,
            data.preferences.preferredGenders,
            data.preferences.preferredDistance,
            data.preferences.preferredIntentions,
          ]
        );

        await client.query(
          `INSERT INTO user_privacy_settings (
             user_id, show_online_status, show_last_active, profile_visibility,
             friend_request_permission, message_permission, show_intentions_on_profile
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (user_id) DO UPDATE SET
             show_online_status = EXCLUDED.show_online_status,
             show_last_active = EXCLUDED.show_last_active,
             profile_visibility = EXCLUDED.profile_visibility,
             friend_request_permission = EXCLUDED.friend_request_permission,
             message_permission = EXCLUDED.message_permission,
             show_intentions_on_profile = EXCLUDED.show_intentions_on_profile`,
          [
            userId,
            data.privacy.showOnlineStatus,
            data.privacy.showLastActive,
            data.privacy.profileVisibility,
            data.privacy.friendRequestPermission,
            data.privacy.messagePermission,
            data.privacy.showIntentionsOnProfile,
          ]
        );

        await client.query('COMMIT');
        return loadProfileBundle(pool, userId);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async updateProfile(userId, data) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        if (data.fullName !== undefined) {
          await client.query('UPDATE users SET full_name = $1 WHERE id = $2', [
            data.fullName,
            userId,
          ]);
        }

        if (data.username !== undefined) {
          await client.query(
            `UPDATE users
             SET username = $1,
                 username_changed_at = CASE WHEN $3::boolean THEN NOW() ELSE username_changed_at END
             WHERE id = $2`,
            [data.username, userId, Boolean(data.updateUsernameChangedAt)]
          );
        }

        const existingRes = await client.query(
          'SELECT gender, city, bio FROM user_profiles WHERE user_id = $1 LIMIT 1',
          [userId]
        );
        const existing = existingRes.rows[0];

        if (existing) {
          await client.query(
            `UPDATE user_profiles
             SET gender = COALESCE($2, gender),
                 city = COALESCE($3, city),
                 bio = COALESCE($4, bio)
             WHERE user_id = $1`,
            [userId, data.gender ?? null, data.city ?? null, data.bio ?? null]
          );
        } else {
          await client.query(
            `INSERT INTO user_profiles (user_id, gender, city, bio, onboarding_completed)
             VALUES ($1, $2, $3, $4, FALSE)`,
            [
              userId,
              data.gender || 'prefer-not-to-say',
              data.city || '',
              data.bio || '',
            ]
          );
        }

        if (data.interestIds !== undefined) {
          await client.query('DELETE FROM user_interests WHERE user_id = $1', [userId]);
          for (const interestId of data.interestIds) {
            await client.query(
              'INSERT INTO user_interests (user_id, interest_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
              [userId, interestId]
            );
          }
        }

        if (data.intentions !== undefined) {
          await client.query('DELETE FROM user_connection_intentions WHERE user_id = $1', [
            userId,
          ]);
          for (const item of data.intentions) {
            await client.query(
              `INSERT INTO user_connection_intentions (user_id, intention_id, is_visible)
               VALUES ($1, $2, $3)
               ON CONFLICT (user_id, intention_id) DO UPDATE SET is_visible = EXCLUDED.is_visible`,
              [userId, item.intentionId, item.isVisible]
            );
          }
        }

        await client.query('COMMIT');
        return loadProfileBundle(pool, userId);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async getPreferences(userId) {
      const { rows } = await pool.query(
        `SELECT min_age, max_age, preferred_genders, preferred_distance, preferred_intentions
         FROM user_discovery_preferences
         WHERE user_id = $1
         LIMIT 1`,
        [userId]
      );
      return mapPreferencesRow(rows[0]);
    },

    async updatePreferences(userId, prefs) {
      const { rows } = await pool.query(
        `INSERT INTO user_discovery_preferences (
           user_id, min_age, max_age, preferred_genders, preferred_distance, preferred_intentions
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO UPDATE SET
           min_age = EXCLUDED.min_age,
           max_age = EXCLUDED.max_age,
           preferred_genders = EXCLUDED.preferred_genders,
           preferred_distance = EXCLUDED.preferred_distance,
           preferred_intentions = EXCLUDED.preferred_intentions
         RETURNING min_age, max_age, preferred_genders, preferred_distance, preferred_intentions`,
        [
          userId,
          prefs.minAge,
          prefs.maxAge,
          prefs.preferredGenders,
          prefs.preferredDistance,
          prefs.preferredIntentions,
        ]
      );
      return mapPreferencesRow(rows[0]);
    },

    async getPrivacySettings(userId) {
      const [privacyRes, profileRes] = await Promise.all([
        pool.query(
          `SELECT show_online_status, show_last_active, profile_visibility,
                  friend_request_permission, message_permission, show_intentions_on_profile
           FROM user_privacy_settings
           WHERE user_id = $1
           LIMIT 1`,
          [userId]
        ),
        pool.query(
          `SELECT profile_visibility, show_online_status, show_last_active
           FROM user_profiles
           WHERE user_id = $1
           LIMIT 1`,
          [userId]
        ),
      ]);
      return mapPrivacyRow(privacyRes.rows[0], profileRes.rows[0]);
    },

    async updatePrivacySettings(userId, privacy) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          `INSERT INTO user_privacy_settings (
             user_id, show_online_status, show_last_active, profile_visibility,
             friend_request_permission, message_permission, show_intentions_on_profile
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (user_id) DO UPDATE SET
             show_online_status = EXCLUDED.show_online_status,
             show_last_active = EXCLUDED.show_last_active,
             profile_visibility = EXCLUDED.profile_visibility,
             friend_request_permission = EXCLUDED.friend_request_permission,
             message_permission = EXCLUDED.message_permission,
             show_intentions_on_profile = EXCLUDED.show_intentions_on_profile
           RETURNING show_online_status, show_last_active, profile_visibility,
                     friend_request_permission, message_permission, show_intentions_on_profile`,
          [
            userId,
            privacy.showOnlineStatus,
            privacy.showLastActive,
            privacy.profileVisibility,
            privacy.friendRequestPermission,
            privacy.messagePermission,
            privacy.showIntentionsOnProfile,
          ]
        );

        await client.query(
          `UPDATE user_profiles
           SET profile_visibility = $2,
               show_online_status = $3,
               show_last_active = $4
           WHERE user_id = $1`,
          [
            userId,
            privacy.profileVisibility,
            privacy.showOnlineStatus,
            privacy.showLastActive,
          ]
        );

        await client.query('COMMIT');
        return mapPrivacyRow(rows[0], null);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async listUserPhotos(userId) {
      const { rows } = await pool.query(
        `SELECT id, image_url, provider_asset_id, is_primary, display_order, created_at
         FROM profile_photos
         WHERE user_id = $1
         ORDER BY is_primary DESC, display_order ASC, created_at ASC`,
        [userId]
      );
      return rows;
    },

    async addPhoto(userId, { imageUrl, providerAssetId }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const countRes = await client.query(
          `SELECT COUNT(*)::int AS total,
                  COALESCE(MAX(display_order), -1)::int AS max_order
           FROM profile_photos
           WHERE user_id = $1`,
          [userId]
        );
        const total = countRes.rows[0]?.total || 0;
        const nextOrder = (countRes.rows[0]?.max_order ?? -1) + 1;
        const isPrimary = total === 0;

        const { rows } = await client.query(
          `INSERT INTO profile_photos (user_id, image_url, provider_asset_id, is_primary, display_order)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, image_url, provider_asset_id, is_primary, display_order, created_at`,
          [userId, imageUrl, providerAssetId, isPrimary, nextOrder]
        );
        await client.query('COMMIT');
        return mapPhotoRow(rows[0]);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async findPhotoById(photoId) {
      const { rows } = await pool.query(
        `SELECT id, user_id, image_url, provider_asset_id, is_primary, display_order, created_at
         FROM profile_photos
         WHERE id = $1
         LIMIT 1`,
        [photoId]
      );
      return rows[0] || null;
    },

    async deletePhoto(userId, photoId) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const existingRes = await client.query(
          `SELECT id, provider_asset_id, is_primary
           FROM profile_photos
           WHERE id = $1 AND user_id = $2
           LIMIT 1`,
          [photoId, userId]
        );
        const deleted = existingRes.rows[0];
        if (!deleted) {
          await client.query('ROLLBACK');
          return null;
        }

        await client.query('DELETE FROM profile_photos WHERE id = $1 AND user_id = $2', [
          photoId,
          userId,
        ]);

        const remainingRes = await client.query(
          `SELECT id
           FROM profile_photos
           WHERE user_id = $1
           ORDER BY is_primary DESC, display_order ASC, created_at ASC`,
          [userId]
        );

        const remainingIds = remainingRes.rows.map((r) => r.id);
        if (deleted.is_primary && remainingIds.length > 0) {
          await client.query(
            'UPDATE profile_photos SET is_primary = TRUE WHERE id = $1 AND user_id = $2',
            [remainingIds[0], userId]
          );
        }

        for (let idx = 0; idx < remainingIds.length; idx += 1) {
          await client.query(
            'UPDATE profile_photos SET display_order = $1 WHERE id = $2 AND user_id = $3',
            [idx, remainingIds[idx], userId]
          );
        }

        await client.query('COMMIT');
        return {
          deletedId: deleted.id,
          providerAssetId: deleted.provider_asset_id,
        };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async setPrimaryPhoto(userId, photoId) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const checkRes = await client.query(
          'SELECT id FROM profile_photos WHERE id = $1 AND user_id = $2 LIMIT 1',
          [photoId, userId]
        );
        if (checkRes.rowCount === 0) {
          await client.query('ROLLBACK');
          return null;
        }

        await client.query(
          'UPDATE profile_photos SET is_primary = FALSE WHERE user_id = $1 AND is_primary = TRUE',
          [userId]
        );
        await client.query(
          'UPDATE profile_photos SET is_primary = TRUE WHERE id = $1 AND user_id = $2',
          [photoId, userId]
        );

        const { rows } = await client.query(
          `SELECT id, image_url, is_primary, display_order, created_at
           FROM profile_photos
           WHERE user_id = $1
           ORDER BY is_primary DESC, display_order ASC, created_at ASC`,
          [userId]
        );

        await client.query('COMMIT');
        return rows.map(mapPhotoRow);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async reorderPhotos(userId, orderedIds) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const currentRes = await client.query(
          'SELECT id FROM profile_photos WHERE user_id = $1',
          [userId]
        );
        const ownedIds = new Set(currentRes.rows.map((r) => r.id));

        if (ownedIds.size !== orderedIds.length) {
          await client.query('ROLLBACK');
          return { invalid: true };
        }
        for (const id of orderedIds) {
          if (!ownedIds.has(id)) {
            await client.query('ROLLBACK');
            return { invalid: true };
          }
        }

        for (let idx = 0; idx < orderedIds.length; idx += 1) {
          await client.query(
            'UPDATE profile_photos SET display_order = $1 WHERE id = $2 AND user_id = $3',
            [idx, orderedIds[idx], userId]
          );
        }

        const { rows } = await client.query(
          `SELECT id, image_url, is_primary, display_order, created_at
           FROM profile_photos
           WHERE user_id = $1
           ORDER BY is_primary DESC, display_order ASC, created_at ASC`,
          [userId]
        );

        await client.query('COMMIT');
        return { photos: rows.map(mapPhotoRow) };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
