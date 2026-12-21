import { calculateAgeYears, parseStrictIsoDate } from '../utils/date.js';

function computeAgeFromDbDate(dbDate) {
  if (!dbDate) return null;
  const iso =
    dbDate instanceof Date ? dbDate.toISOString().slice(0, 10) : String(dbDate).slice(0, 10);
  const parsed = parseStrictIsoDate(iso);
  if (!parsed) return null;
  return calculateAgeYears(parsed);
}

function groupByUserId(rows, mapper) {
  const map = new Map();
  for (const row of rows) {
    const list = map.get(row.user_id) || [];
    list.push(mapper(row));
    map.set(row.user_id, list);
  }
  return map;
}

export function createDiscoverRepository(pool) {
  async function hydrateUsers(userRows) {
    if (!userRows || userRows.length === 0) return [];
    const userIds = userRows.map((row) => row.id);

    const [photosRes, interestsRes, intentionsRes] = await Promise.all([
      pool.query(
        `SELECT id, user_id, image_url, is_primary, display_order
         FROM profile_photos
         WHERE user_id = ANY($1::uuid[])
         ORDER BY is_primary DESC, display_order ASC, created_at ASC`,
        [userIds]
      ),
      pool.query(
        `SELECT ui.user_id, i.id, i.name, i.slug
         FROM user_interests ui
         INNER JOIN interests i ON i.id = ui.interest_id
         WHERE ui.user_id = ANY($1::uuid[])
         ORDER BY i.name ASC`,
        [userIds]
      ),
      pool.query(
        `SELECT uci.user_id, ci.id, ci.name, ci.slug, uci.is_visible
         FROM user_connection_intentions uci
         INNER JOIN connection_intentions ci ON ci.id = uci.intention_id
         WHERE uci.user_id = ANY($1::uuid[])
         ORDER BY ci.id ASC`,
        [userIds]
      ),
    ]);

    const photosByUser = groupByUserId(photosRes.rows, (r) => ({
      id: r.id,
      imageUrl: r.image_url,
      isPrimary: Boolean(r.is_primary),
      displayOrder: Number(r.display_order),
    }));

    const interestsByUser = groupByUserId(interestsRes.rows, (r) => ({
      id: Number(r.id),
      name: r.name,
      slug: r.slug,
    }));

    const intentionsByUser = groupByUserId(intentionsRes.rows, (r) => ({
      id: Number(r.id),
      name: r.name,
      slug: r.slug,
      isVisible: Boolean(r.is_visible),
    }));

    return userRows.map((row) => ({
      userId: row.id,
      fullName: row.full_name,
      username: row.username || null,
      emailLocalPart: row.email ? String(row.email).split('@')[0] : '',
      age: computeAgeFromDbDate(row.date_of_birth),
      gender: row.gender,
      city: row.city,
      bio: row.bio,
      profileVisibility: row.profile_visibility,
      showOnlineStatus: Boolean(row.show_online_status),
      showIntentionsOnProfile:
        row.show_intentions_on_profile !== undefined
          ? Boolean(row.show_intentions_on_profile)
          : true,
      photos: photosByUser.get(row.id) || [],
      interests: interestsByUser.get(row.id) || [],
      intentions: intentionsByUser.get(row.id) || [],
      matched: Boolean(row.is_mutual_match),
      viewerAction: row.viewer_action || null,
      likedAt: row.liked_at || null,
    }));
  }

  return {
    async getViewerContext(userId) {
      const [profileRes, prefsRes, interestsRes] = await Promise.all([
        pool.query(
          `SELECT u.id, up.city, up.gender, up.onboarding_completed
           FROM users u
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE u.id = $1
           LIMIT 1`,
          [userId]
        ),
        pool.query(
          `SELECT min_age, max_age, preferred_genders, preferred_distance, preferred_intentions
           FROM user_discovery_preferences
           WHERE user_id = $1
           LIMIT 1`,
          [userId]
        ),
        pool.query(
          `SELECT interest_id FROM user_interests WHERE user_id = $1`,
          [userId]
        ),
      ]);

      const profileRow = profileRes.rows[0];
      if (!profileRow) return null;

      const prefsRow = prefsRes.rows[0];
      return {
        userId: profileRow.id,
        city: profileRow.city || '',
        gender: profileRow.gender || '',
        onboardingCompleted: Boolean(profileRow.onboarding_completed),
        interestIds: interestsRes.rows.map((r) => Number(r.interest_id)),
        preferences: prefsRow
          ? {
              minAge: Number(prefsRow.min_age),
              maxAge: Number(prefsRow.max_age),
              preferredGenders: Array.isArray(prefsRow.preferred_genders)
                ? prefsRow.preferred_genders
                : ['everyone'],
              preferredDistance: Number(prefsRow.preferred_distance),
              preferredIntentions: Array.isArray(prefsRow.preferred_intentions)
                ? prefsRow.preferred_intentions
                : [],
            }
          : {
              minAge: 18,
              maxAge: 45,
              preferredGenders: ['everyone'],
              preferredDistance: 25,
              preferredIntentions: [],
            },
      };
    },

    async listEligibleCandidates(viewerUserId) {
      const { rows } = await pool.query(
        `SELECT u.id,
                u.full_name,
                u.username,
                u.email,
                u.date_of_birth,
                up.gender,
                up.city,
                up.bio,
                COALESCE(ups.profile_visibility, up.profile_visibility, 'members') AS profile_visibility,
                COALESCE(ups.show_online_status, up.show_online_status, TRUE) AS show_online_status,
                COALESCE(ups.show_intentions_on_profile, TRUE) AS show_intentions_on_profile
         FROM users u
         INNER JOIN user_profiles up ON up.user_id = u.id
         LEFT JOIN user_privacy_settings ups ON ups.user_id = u.id
         LEFT JOIN discovery_actions da
           ON da.actor_user_id = $1 AND da.target_user_id = u.id
         WHERE u.id <> $1
           AND u.account_status = 'active'
           AND up.onboarding_completed = TRUE
           AND COALESCE(ups.profile_visibility, up.profile_visibility, 'members') IN ('public', 'members')
           AND da.id IS NULL
         ORDER BY u.last_login_at DESC NULLS LAST, up.updated_at DESC
         LIMIT 120`,
        [viewerUserId]
      );

      return hydrateUsers(rows);
    },

    async listSearchableProfiles(viewerUserId) {
      const { rows } = await pool.query(
        `SELECT u.id,
                u.full_name,
                u.username,
                u.email,
                u.date_of_birth,
                up.gender,
                up.city,
                up.bio,
                COALESCE(ups.profile_visibility, up.profile_visibility, 'members') AS profile_visibility,
                COALESCE(ups.show_online_status, up.show_online_status, TRUE) AS show_online_status,
                COALESCE(ups.show_intentions_on_profile, TRUE) AS show_intentions_on_profile,
                da.action AS viewer_action,
                EXISTS (
                  SELECT 1 FROM discovery_actions reverse_da
                  WHERE reverse_da.actor_user_id = u.id
                    AND reverse_da.target_user_id = $1
                    AND reverse_da.action = 'like'
                ) AS is_mutual_match
         FROM users u
         INNER JOIN user_profiles up ON up.user_id = u.id
         LEFT JOIN user_privacy_settings ups ON ups.user_id = u.id
         LEFT JOIN discovery_actions da
           ON da.actor_user_id = $1 AND da.target_user_id = u.id
         WHERE u.id <> $1
           AND u.account_status = 'active'
           AND up.onboarding_completed = TRUE
           AND COALESCE(ups.profile_visibility, up.profile_visibility, 'members') IN ('public', 'members')
         ORDER BY u.last_login_at DESC NULLS LAST, up.updated_at DESC
         LIMIT 200`,
        [viewerUserId]
      );

      return hydrateUsers(rows);
    },

    async recordAction({ actorUserId, targetUserId, action }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const targetRes = await client.query(
          `SELECT u.id, u.account_status
           FROM users u
           INNER JOIN user_profiles up ON up.user_id = u.id
           WHERE u.id = $1 AND u.account_status = 'active' AND up.onboarding_completed = TRUE
           LIMIT 1`,
          [targetUserId]
        );
        if (targetRes.rowCount === 0) {
          await client.query('ROLLBACK');
          return null;
        }

        await client.query(
          `INSERT INTO discovery_actions (actor_user_id, target_user_id, action)
           VALUES ($1, $2, $3)
           ON CONFLICT (actor_user_id, target_user_id) DO UPDATE SET
             action = EXCLUDED.action,
             updated_at = NOW()`,
          [actorUserId, targetUserId, action]
        );

        let matched = false;
        if (action === 'like') {
          const mutualRes = await client.query(
            `SELECT 1 FROM discovery_actions
             WHERE actor_user_id = $1 AND target_user_id = $2 AND action = 'like'
             LIMIT 1`,
            [targetUserId, actorUserId]
          );
          matched = mutualRes.rowCount > 0;
        }

        await client.query('COMMIT');
        return {
          targetUserId,
          action,
          matched,
        };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async listMatchesAndLikes(viewerUserId) {
      const { rows } = await pool.query(
        `SELECT u.id,
                u.full_name,
                u.username,
                u.date_of_birth,
                up.gender,
                up.city,
                up.bio,
                COALESCE(ups.profile_visibility, up.profile_visibility, 'members') AS profile_visibility,
                COALESCE(ups.show_online_status, up.show_online_status, TRUE) AS show_online_status,
                COALESCE(ups.show_intentions_on_profile, TRUE) AS show_intentions_on_profile,
                da.updated_at AS liked_at,
                EXISTS (
                  SELECT 1 FROM discovery_actions reverse_da
                  WHERE reverse_da.actor_user_id = u.id
                    AND reverse_da.target_user_id = $1
                    AND reverse_da.action = 'like'
                ) AS is_mutual_match
         FROM discovery_actions da
         INNER JOIN users u ON u.id = da.target_user_id
         INNER JOIN user_profiles up ON up.user_id = u.id
         LEFT JOIN user_privacy_settings ups ON ups.user_id = u.id
         WHERE da.actor_user_id = $1
           AND da.action = 'like'
           AND u.account_status = 'active'
           AND COALESCE(ups.profile_visibility, up.profile_visibility, 'members') IN ('public', 'members')
         ORDER BY is_mutual_match DESC, da.updated_at DESC
         LIMIT 100`,
        [viewerUserId]
      );

      return hydrateUsers(rows);
    },

    async clearPassedActions(viewerUserId) {
      const result = await pool.query(
        `DELETE FROM discovery_actions
         WHERE actor_user_id = $1 AND action = 'pass'`,
        [viewerUserId]
      );
      return result.rowCount || 0;
    },
  };
}
