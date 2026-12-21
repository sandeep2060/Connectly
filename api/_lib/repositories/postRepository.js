function mapCommentRow(row) {
  return {
    id: row.id,
    postId: row.post_id,
    body: row.body,
    createdAt: row.created_at,
    author: {
      userId: row.user_id,
      fullName: row.full_name,
      avatarUrl: row.avatar_url || null,
    },
  };
}

export function createPostRepository(pool) {
  async function attachComments(postRows) {
    if (!postRows || postRows.length === 0) return [];
    const postIds = postRows.map((p) => p.id);

    const { rows: commentRows } = await pool.query(
      `SELECT c.id,
              c.post_id,
              c.user_id,
              c.body,
              c.created_at,
              u.full_name,
              (
                SELECT pp.image_url
                FROM profile_photos pp
                WHERE pp.user_id = u.id
                ORDER BY pp.is_primary DESC, pp.display_order ASC, pp.created_at ASC
                LIMIT 1
              ) AS avatar_url
       FROM post_comments c
       INNER JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ANY($1::uuid[])
       ORDER BY c.created_at ASC`,
      [postIds]
    );

    const commentsByPost = new Map();
    for (const row of commentRows) {
      const list = commentsByPost.get(row.post_id) || [];
      list.push(mapCommentRow(row));
      commentsByPost.set(row.post_id, list);
    }

    return postRows.map((row) => ({
      id: row.id,
      caption: row.caption || '',
      imageUrl: row.image_url || null,
      location: row.location || '',
      createdAt: row.created_at,
      author: {
        userId: row.user_id,
        fullName: row.full_name,
        city: row.author_city || '',
        avatarUrl: row.avatar_url || null,
      },
      likeCount: Number(row.like_count || 0),
      commentCount: Number(row.comment_count || 0),
      saveCount: Number(row.save_count || 0),
      likedByMe: Boolean(row.liked_by_me),
      savedByMe: Boolean(row.saved_by_me),
      comments: commentsByPost.get(row.id) || [],
    }));
  }

  return {
    async listFeed(viewerUserId, { filter = 'all' } = {}) {
      const filterClauses = [
        `u.account_status = 'active'`,
        `(
          p.user_id = $1
          OR COALESCE(ups.profile_visibility, up.profile_visibility, 'members') IN ('public', 'members')
        )`,
      ];

      if (filter === 'saved') {
        filterClauses.push(
          `EXISTS (SELECT 1 FROM post_saves ps_filter WHERE ps_filter.post_id = p.id AND ps_filter.user_id = $1)`
        );
      } else if (filter === 'mine') {
        filterClauses.push(`p.user_id = $1`);
      }

      const { rows } = await pool.query(
        `SELECT p.id,
                p.user_id,
                p.caption,
                p.image_url,
                p.location,
                p.created_at,
                u.full_name,
                up.city AS author_city,
                (
                  SELECT pp.image_url
                  FROM profile_photos pp
                  WHERE pp.user_id = u.id
                  ORDER BY pp.is_primary DESC, pp.display_order ASC, pp.created_at ASC
                  LIMIT 1
                ) AS avatar_url,
                (SELECT COUNT(*)::int FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
                (SELECT COUNT(*)::int FROM post_comments pc WHERE pc.post_id = p.id) AS comment_count,
                (SELECT COUNT(*)::int FROM post_saves ps WHERE ps.post_id = p.id) AS save_count,
                EXISTS (
                  SELECT 1 FROM post_likes pl_me
                  WHERE pl_me.post_id = p.id AND pl_me.user_id = $1
                ) AS liked_by_me,
                EXISTS (
                  SELECT 1 FROM post_saves ps_me
                  WHERE ps_me.post_id = p.id AND ps_me.user_id = $1
                ) AS saved_by_me
         FROM posts p
         INNER JOIN users u ON u.id = p.user_id
         LEFT JOIN user_profiles up ON up.user_id = u.id
         LEFT JOIN user_privacy_settings ups ON ups.user_id = u.id
         WHERE ${filterClauses.join(' AND ')}
         ORDER BY p.created_at DESC
         LIMIT 60`,
        [viewerUserId]
      );

      return attachComments(rows);
    },

    async findPostById(postId) {
      const { rows } = await pool.query(
        `SELECT id, user_id, caption, image_url, provider_asset_id, location, created_at
         FROM posts
         WHERE id = $1
         LIMIT 1`,
        [postId]
      );
      return rows[0] || null;
    },

    async getHydratedPostById(postId, viewerUserId) {
      const { rows } = await pool.query(
        `SELECT p.id,
                p.user_id,
                p.caption,
                p.image_url,
                p.location,
                p.created_at,
                u.full_name,
                up.city AS author_city,
                (
                  SELECT pp.image_url
                  FROM profile_photos pp
                  WHERE pp.user_id = u.id
                  ORDER BY pp.is_primary DESC, pp.display_order ASC, pp.created_at ASC
                  LIMIT 1
                ) AS avatar_url,
                (SELECT COUNT(*)::int FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
                (SELECT COUNT(*)::int FROM post_comments pc WHERE pc.post_id = p.id) AS comment_count,
                (SELECT COUNT(*)::int FROM post_saves ps WHERE ps.post_id = p.id) AS save_count,
                EXISTS (
                  SELECT 1 FROM post_likes pl_me
                  WHERE pl_me.post_id = p.id AND pl_me.user_id = $2
                ) AS liked_by_me,
                EXISTS (
                  SELECT 1 FROM post_saves ps_me
                  WHERE ps_me.post_id = p.id AND ps_me.user_id = $2
                ) AS saved_by_me
         FROM posts p
         INNER JOIN users u ON u.id = p.user_id
         LEFT JOIN user_profiles up ON up.user_id = u.id
         WHERE p.id = $1
         LIMIT 1`,
        [postId, viewerUserId]
      );
      if (rows.length === 0) return null;
      const hydrated = await attachComments(rows);
      return hydrated[0] || null;
    },

    async createPost({ userId, caption, imageUrl, providerAssetId, location }) {
      const { rows } = await pool.query(
        `INSERT INTO posts (user_id, caption, image_url, provider_asset_id, location)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [userId, caption, imageUrl || null, providerAssetId || null, location || '']
      );
      return this.getHydratedPostById(rows[0].id, userId);
    },

    async deletePost(postId, userId) {
      const { rows } = await pool.query(
        `DELETE FROM posts
         WHERE id = $1 AND user_id = $2
         RETURNING id, provider_asset_id`,
        [postId, userId]
      );
      return rows[0] || null;
    },

    async toggleLike(postId, userId) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const existsRes = await client.query('SELECT id FROM posts WHERE id = $1 LIMIT 1', [
          postId,
        ]);
        if (existsRes.rowCount === 0) {
          await client.query('ROLLBACK');
          return null;
        }

        const delRes = await client.query(
          'DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2',
          [postId, userId]
        );
        let liked = false;
        if (delRes.rowCount === 0) {
          await client.query(
            'INSERT INTO post_likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [postId, userId]
          );
          liked = true;
        }

        const countRes = await client.query(
          'SELECT COUNT(*)::int AS total FROM post_likes WHERE post_id = $1',
          [postId]
        );
        await client.query('COMMIT');
        return {
          postId,
          liked,
          likeCount: Number(countRes.rows[0]?.total || 0),
        };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async toggleSave(postId, userId) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const existsRes = await client.query('SELECT id FROM posts WHERE id = $1 LIMIT 1', [
          postId,
        ]);
        if (existsRes.rowCount === 0) {
          await client.query('ROLLBACK');
          return null;
        }

        const delRes = await client.query(
          'DELETE FROM post_saves WHERE post_id = $1 AND user_id = $2',
          [postId, userId]
        );
        let saved = false;
        if (delRes.rowCount === 0) {
          await client.query(
            'INSERT INTO post_saves (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [postId, userId]
          );
          saved = true;
        }

        const countRes = await client.query(
          'SELECT COUNT(*)::int AS total FROM post_saves WHERE post_id = $1',
          [postId]
        );
        await client.query('COMMIT');
        return {
          postId,
          saved,
          saveCount: Number(countRes.rows[0]?.total || 0),
        };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async addComment({ postId, userId, body }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const existsRes = await client.query('SELECT id FROM posts WHERE id = $1 LIMIT 1', [
          postId,
        ]);
        if (existsRes.rowCount === 0) {
          await client.query('ROLLBACK');
          return null;
        }

        const insertRes = await client.query(
          `INSERT INTO post_comments (post_id, user_id, body)
           VALUES ($1, $2, $3)
           RETURNING id, post_id, user_id, body, created_at`,
          [postId, userId, body]
        );

        const [authorRes, countRes] = await Promise.all([
          client.query(
            `SELECT u.full_name,
                    (
                      SELECT pp.image_url
                      FROM profile_photos pp
                      WHERE pp.user_id = u.id
                      ORDER BY pp.is_primary DESC, pp.display_order ASC, pp.created_at ASC
                      LIMIT 1
                    ) AS avatar_url
             FROM users u
             WHERE u.id = $1
             LIMIT 1`,
            [userId]
          ),
          client.query(
            'SELECT COUNT(*)::int AS total FROM post_comments WHERE post_id = $1',
            [postId]
          ),
        ]);

        await client.query('COMMIT');
        const inserted = insertRes.rows[0];
        const author = authorRes.rows[0] || {};
        return {
          comment: mapCommentRow({
            ...inserted,
            full_name: author.full_name || 'Member',
            avatar_url: author.avatar_url || null,
          }),
          commentCount: Number(countRes.rows[0]?.total || 0),
        };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
