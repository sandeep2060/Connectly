function buildHandle(fullName, email, storedUsername) {
  if (storedUsername) {
    const clean = String(storedUsername).trim().replace(/^@+/, '').toLowerCase();
    if (clean) return `@${clean}`;
  }
  const base = String(fullName || email?.split('@')[0] || 'member')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `@${base || 'connectly_member'}`;
}

function computeMessageStatus(row) {
  if (row.read_at) return 'read';
  if (row.delivered_at) return 'delivered';
  return 'sent';
}

export function createMessageRepository(pool) {
  async function attachReactionsAndReplies(messageRows) {
    if (!messageRows || messageRows.length === 0) return [];
    const messageIds = messageRows.map((m) => m.id);
    const replyIds = Array.from(
      new Set(messageRows.map((m) => m.reply_to_id).filter(Boolean))
    );

    const [reactionsRes, repliesRes] = await Promise.all([
      pool.query(
        `SELECT mr.message_id, mr.user_id, mr.emoji, u.full_name
         FROM message_reactions mr
         INNER JOIN users u ON u.id = mr.user_id
         WHERE mr.message_id = ANY($1::uuid[])
         ORDER BY mr.created_at ASC`,
        [messageIds]
      ),
      replyIds.length > 0
        ? pool.query(
            `SELECT m.id, m.sender_id, m.message_type, m.body, u.full_name
             FROM messages m
             INNER JOIN users u ON u.id = m.sender_id
             WHERE m.id = ANY($1::uuid[])`,
            [replyIds]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    const reactionsByMessage = new Map();
    for (const r of reactionsRes.rows) {
      const list = reactionsByMessage.get(r.message_id) || [];
      list.push({
        userId: r.user_id,
        fullName: r.full_name,
        emoji: r.emoji,
      });
      reactionsByMessage.set(r.message_id, list);
    }

    const replyById = new Map();
    for (const rep of repliesRes.rows) {
      replyById.set(rep.id, {
        id: rep.id,
        senderId: rep.sender_id,
        senderName: rep.full_name,
        messageType: rep.message_type,
        body: rep.body,
      });
    }

    return messageRows.map((row) => ({
      id: row.id,
      senderId: row.sender_id,
      recipientId: row.recipient_id,
      clientTempId: row.client_temp_id || null,
      messageType: row.message_type,
      body: row.body || '',
      mediaUrl: row.media_url || null,
      mediaMime: row.media_mime || null,
      mediaDurationSec:
        row.media_duration_sec !== null && row.media_duration_sec !== undefined
          ? Number(row.media_duration_sec)
          : null,
      replyTo: row.reply_to_id ? replyById.get(row.reply_to_id) || null : null,
      deliveredAt: row.delivered_at,
      readAt: row.read_at,
      status: computeMessageStatus(row),
      createdAt: row.created_at,
      reactions: reactionsByMessage.get(row.id) || [],
    }));
  }

  async function getPartnerSummary(viewerUserId, partnerUserId) {
    const { rows } = await pool.query(
      `SELECT u.id,
              u.full_name,
              u.username,
              u.email,
              u.account_status,
              up.city,
              COALESCE(ups.show_online_status, up.show_online_status, TRUE) AS show_online_status,
              COALESCE(ups.message_permission, 'connections') AS message_permission,
              (
                SELECT pp.image_url
                FROM profile_photos pp
                WHERE pp.user_id = u.id
                ORDER BY pp.is_primary DESC, pp.display_order ASC, pp.created_at ASC
                LIMIT 1
              ) AS avatar_url,
              EXISTS (
                SELECT 1 FROM discovery_actions da1
                INNER JOIN discovery_actions da2
                  ON da2.actor_user_id = da1.target_user_id
                 AND da2.target_user_id = da1.actor_user_id
                WHERE da1.actor_user_id = $1
                  AND da1.target_user_id = u.id
                  AND da1.action = 'like'
                  AND da2.action = 'like'
              ) AS is_mutual_match,
              EXISTS (
                SELECT 1 FROM messages m
                WHERE (m.sender_id = $1 AND m.recipient_id = u.id)
                   OR (m.sender_id = u.id AND m.recipient_id = $1)
              ) AS has_history
       FROM users u
       LEFT JOIN user_profiles up ON up.user_id = u.id
       LEFT JOIN user_privacy_settings ups ON ups.user_id = u.id
       WHERE u.id = $2
       LIMIT 1`,
      [viewerUserId, partnerUserId]
    );

    const row = rows[0];
    if (!row || row.account_status !== 'active') return null;

    const isSelf = viewerUserId === partnerUserId;
    const messagePermission = row.message_permission || 'connections';
    const isMutualMatch = Boolean(row.is_mutual_match);
    const hasHistory = Boolean(row.has_history);

    let canMessage = true;
    let blockedReason = null;

    if (!isSelf) {
      if (messagePermission === 'nobody') {
        canMessage = false;
        blockedReason = 'This member has disabled direct messages in privacy settings.';
      } else if (
        (messagePermission === 'connections' || messagePermission === 'friends_only') &&
        !isMutualMatch &&
        !hasHistory
      ) {
        canMessage = false;
        blockedReason =
          'Mutual connection required. Like each other in Discover to unlock messaging.';
      }
    }

    return {
      userId: row.id,
      isSelf,
      fullName: isSelf ? `${row.full_name} (My Notes)` : row.full_name,
      rawName: row.full_name,
      username: buildHandle(row.full_name, row.email, row.username),
      city: row.city || '',
      avatarUrl: row.avatar_url || null,
      onlineStatusVisible: Boolean(row.show_online_status),
      isMutualMatch,
      messagePermission,
      canMessage,
      blockedReason,
    };
  }

  return {
    getPartnerSummary,

    async markAllIncomingDelivered(viewerUserId) {
      await pool.query(
        `UPDATE messages
         SET delivered_at = COALESCE(delivered_at, NOW())
         WHERE recipient_id = $1 AND delivered_at IS NULL`,
        [viewerUserId]
      );
    },

    async listThreads(viewerUserId) {
      // Any message waiting for this viewer is now delivered to their device.
      await this.markAllIncomingDelivered(viewerUserId);

      const { rows } = await pool.query(
        `WITH partner_messages AS (
           SELECT CASE
                    WHEN m.sender_id = $1 THEN m.recipient_id
                    ELSE m.sender_id
                  END AS partner_id,
                  m.*
           FROM messages m
           WHERE (m.sender_id = $1 AND m.deleted_by_sender = FALSE)
              OR (m.recipient_id = $1 AND m.deleted_by_recipient = FALSE)
         ),
         latest_per_partner AS (
           SELECT DISTINCT ON (partner_id)
                  partner_id,
                  id AS last_message_id,
                  sender_id AS last_sender_id,
                  message_type AS last_message_type,
                  body AS last_body,
                  media_duration_sec AS last_duration_sec,
                  delivered_at AS last_delivered_at,
                  read_at AS last_read_at,
                  created_at AS last_created_at
           FROM partner_messages
           ORDER BY partner_id, created_at DESC
         ),
         unread_counts AS (
           SELECT sender_id AS partner_id,
                  COUNT(*)::int AS unread_count
           FROM messages
           WHERE recipient_id = $1
             AND sender_id <> $1
             AND read_at IS NULL
             AND deleted_by_recipient = FALSE
           GROUP BY sender_id
         )
         SELECT u.id AS partner_id,
                u.full_name,
                u.username,
                u.email,
                up.city,
                COALESCE(ups.show_online_status, up.show_online_status, TRUE) AS show_online_status,
                (
                  SELECT pp.image_url
                  FROM profile_photos pp
                  WHERE pp.user_id = u.id
                  ORDER BY pp.is_primary DESC, pp.display_order ASC, pp.created_at ASC
                  LIMIT 1
                ) AS avatar_url,
                l.last_message_id,
                l.last_sender_id,
                l.last_message_type,
                l.last_body,
                l.last_duration_sec,
                l.last_delivered_at,
                l.last_read_at,
                l.last_created_at,
                COALESCE(uc.unread_count, 0) AS unread_count,
                EXISTS (
                  SELECT 1 FROM conversation_typing ct
                  WHERE ct.user_id = u.id
                    AND ct.partner_id = $1
                    AND ct.updated_at > NOW() - INTERVAL '6 seconds'
                ) AS is_typing,
                EXISTS (
                  SELECT 1 FROM discovery_actions da1
                  INNER JOIN discovery_actions da2
                    ON da2.actor_user_id = da1.target_user_id
                   AND da2.target_user_id = da1.actor_user_id
                  WHERE da1.actor_user_id = $1
                    AND da1.target_user_id = u.id
                    AND da1.action = 'like'
                    AND da2.action = 'like'
                ) AS is_mutual_match
         FROM users u
         LEFT JOIN latest_per_partner l ON l.partner_id = u.id
         LEFT JOIN unread_counts uc ON uc.partner_id = u.id
         LEFT JOIN user_profiles up ON up.user_id = u.id
         LEFT JOIN user_privacy_settings ups ON ups.user_id = u.id
         WHERE u.account_status = 'active'
           AND (
             u.id = $1
             OR l.last_message_id IS NOT NULL
             OR EXISTS (
               SELECT 1 FROM discovery_actions da1
               INNER JOIN discovery_actions da2
                 ON da2.actor_user_id = da1.target_user_id
                AND da2.target_user_id = da1.actor_user_id
               WHERE da1.actor_user_id = $1
                 AND da1.target_user_id = u.id
                 AND da1.action = 'like'
                 AND da2.action = 'like'
             )
           )
         ORDER BY (l.last_created_at IS NULL) ASC,
                  l.last_created_at DESC NULLS LAST,
                  (u.id = $1) DESC,
                  u.full_name ASC
         LIMIT 60`,
        [viewerUserId]
      );

      const { rows: contactsRows } = await pool.query(
        `SELECT u.id,
                u.full_name,
                u.username,
                u.email,
                up.city,
                COALESCE(ups.show_online_status, up.show_online_status, TRUE) AS show_online_status,
                COALESCE(ups.message_permission, 'connections') AS message_permission,
                (
                  SELECT pp.image_url
                  FROM profile_photos pp
                  WHERE pp.user_id = u.id
                  ORDER BY pp.is_primary DESC, pp.display_order ASC, pp.created_at ASC
                  LIMIT 1
                ) AS avatar_url,
                EXISTS (
                  SELECT 1 FROM discovery_actions da1
                  INNER JOIN discovery_actions da2
                    ON da2.actor_user_id = da1.target_user_id
                   AND da2.target_user_id = da1.actor_user_id
                  WHERE da1.actor_user_id = $1
                    AND da1.target_user_id = u.id
                    AND da1.action = 'like'
                    AND da2.action = 'like'
                ) AS is_mutual_match
         FROM users u
         INNER JOIN user_profiles up ON up.user_id = u.id
         LEFT JOIN user_privacy_settings ups ON ups.user_id = u.id
         WHERE u.id <> $1
           AND u.account_status = 'active'
           AND up.onboarding_completed = TRUE
           AND COALESCE(ups.profile_visibility, up.profile_visibility, 'members') IN ('public', 'members')
         ORDER BY is_mutual_match DESC, u.full_name ASC
         LIMIT 80`,
        [viewerUserId]
      );

      const threads = rows.map((row) => {
        const isSelf = row.partner_id === viewerUserId;
        const lastMsg = row.last_message_id
          ? {
              id: row.last_message_id,
              senderId: row.last_sender_id,
              messageType: row.last_message_type,
              body: row.last_body || '',
              mediaDurationSec: row.last_duration_sec,
              status: computeMessageStatus({
                delivered_at: row.last_delivered_at,
                read_at: row.last_read_at,
              }),
              createdAt: row.last_created_at,
            }
          : null;

        return {
          partnerId: row.partner_id,
          isSelf,
          name: isSelf ? `${row.full_name} (My Notes)` : row.full_name,
          username: buildHandle(row.full_name, row.email, row.username),
          city: row.city || '',
          avatarUrl: row.avatar_url || null,
          online: Boolean(row.show_online_status),
          isMutualMatch: Boolean(row.is_mutual_match),
          isTyping: Boolean(row.is_typing),
          unreadCount: Number(row.unread_count || 0),
          lastMessage: lastMsg,
        };
      });

      const contacts = contactsRows.map((c) => {
        const perm = c.message_permission || 'connections';
        const isMutual = Boolean(c.is_mutual_match);
        return {
          userId: c.id,
          fullName: c.full_name,
          username: buildHandle(c.full_name, c.email, c.username),
          city: c.city || '',
          avatarUrl: c.avatar_url || null,
          online: Boolean(c.show_online_status),
          isMutualMatch: isMutual,
          canMessage:
            perm === 'public' ||
            perm === 'everyone' ||
            ((perm === 'connections' || perm === 'friends_only') && isMutual),
          messagePermission: perm,
        };
      });

      const totalUnread = threads.reduce((acc, t) => acc + t.unreadCount, 0);
      return { threads, contacts, totalUnread };
    },

    async getThreadMessages(viewerUserId, partnerUserId, { markRead = true } = {}) {
      const partner = await getPartnerSummary(viewerUserId, partnerUserId);
      if (!partner) return null;

      if (markRead) {
        await pool.query(
          `UPDATE messages
           SET delivered_at = COALESCE(delivered_at, NOW()),
               read_at = COALESCE(read_at, NOW())
           WHERE sender_id = $1
             AND recipient_id = $2
             AND read_at IS NULL`,
          [partnerUserId, viewerUserId]
        );
      } else {
        await pool.query(
          `UPDATE messages
           SET delivered_at = COALESCE(delivered_at, NOW())
           WHERE sender_id = $1
             AND recipient_id = $2
             AND delivered_at IS NULL`,
          [partnerUserId, viewerUserId]
        );
      }

      const [messagesRes, typingRes] = await Promise.all([
        pool.query(
          `SELECT id,
                  sender_id,
                  recipient_id,
                  client_temp_id,
                  message_type,
                  body,
                  media_url,
                  media_mime,
                  media_duration_sec,
                  reply_to_id,
                  delivered_at,
                  read_at,
                  created_at
           FROM messages
           WHERE (
             (sender_id = $1 AND recipient_id = $2 AND deleted_by_sender = FALSE)
             OR
             (sender_id = $2 AND recipient_id = $1 AND deleted_by_recipient = FALSE)
           )
           ORDER BY created_at ASC
           LIMIT 200`,
          [viewerUserId, partnerUserId]
        ),
        pool.query(
          `SELECT 1 FROM conversation_typing
           WHERE user_id = $1
             AND partner_id = $2
             AND updated_at > NOW() - INTERVAL '6 seconds'
           LIMIT 1`,
          [partnerUserId, viewerUserId]
        ),
      ]);

      const messages = await attachReactionsAndReplies(messagesRes.rows);
      return {
        partner,
        partnerTyping: viewerUserId !== partnerUserId && typingRes.rowCount > 0,
        messages,
      };
    },

    async markThreadRead(viewerUserId, partnerUserId) {
      const { rowCount } = await pool.query(
        `UPDATE messages
         SET delivered_at = COALESCE(delivered_at, NOW()),
             read_at = COALESCE(read_at, NOW())
         WHERE sender_id = $1
           AND recipient_id = $2
           AND read_at IS NULL`,
        [partnerUserId, viewerUserId]
      );
      return { updatedCount: rowCount || 0, readAt: new Date().toISOString() };
    },

    async createMessage({
      senderId,
      recipientId,
      messageType,
      body,
      mediaUrl,
      mediaMime,
      mediaDurationSec,
      clientTempId,
      replyToId,
    }) {
      if (clientTempId) {
        const existingRes = await pool.query(
          `SELECT id, sender_id, recipient_id, client_temp_id, message_type, body,
                  media_url, media_mime, media_duration_sec, reply_to_id,
                  delivered_at, read_at, created_at
           FROM messages
           WHERE sender_id = $1 AND client_temp_id = $2
           LIMIT 1`,
          [senderId, clientTempId]
        );
        if (existingRes.rowCount > 0) {
          const hydrated = await attachReactionsAndReplies(existingRes.rows);
          return hydrated[0];
        }
      }

      const isSelf = senderId === recipientId;
      const { rows } = await pool.query(
        `INSERT INTO messages (
           sender_id, recipient_id, client_temp_id, message_type, body,
           media_url, media_mime, media_duration_sec, reply_to_id,
           delivered_at, read_at
         )
         VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, $8, $9,
           CASE WHEN $10::boolean THEN NOW() ELSE NULL END,
           CASE WHEN $10::boolean THEN NOW() ELSE NULL END
         )
         RETURNING id, sender_id, recipient_id, client_temp_id, message_type, body,
                   media_url, media_mime, media_duration_sec, reply_to_id,
                   delivered_at, read_at, created_at`,
        [
          senderId,
          recipientId,
          clientTempId || null,
          messageType,
          body || '',
          mediaUrl || null,
          mediaMime || null,
          mediaDurationSec ?? null,
          replyToId || null,
          isSelf,
        ]
      );

      // Clear sender's typing indicator immediately on send.
      await pool.query(
        'DELETE FROM conversation_typing WHERE user_id = $1 AND partner_id = $2',
        [senderId, recipientId]
      );

      const hydrated = await attachReactionsAndReplies(rows);
      return hydrated[0];
    },

    async setTyping(userId, partnerId, isTyping) {
      if (!isTyping) {
        await pool.query(
          'DELETE FROM conversation_typing WHERE user_id = $1 AND partner_id = $2',
          [userId, partnerId]
        );
        return;
      }

      await pool.query(
        `INSERT INTO conversation_typing (user_id, partner_id, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (user_id, partner_id) DO UPDATE SET updated_at = NOW()`,
        [userId, partnerId]
      );
    },

    async findMessageById(messageId) {
      const { rows } = await pool.query(
        `SELECT id, sender_id, recipient_id
         FROM messages
         WHERE id = $1
         LIMIT 1`,
        [messageId]
      );
      return rows[0] || null;
    },

    async toggleReaction({ messageId, userId, emoji }) {
      const existing = await pool.query(
        'SELECT emoji FROM message_reactions WHERE message_id = $1 AND user_id = $2 LIMIT 1',
        [messageId, userId]
      );

      if (existing.rowCount > 0 && existing.rows[0].emoji === emoji) {
        await pool.query(
          'DELETE FROM message_reactions WHERE message_id = $1 AND user_id = $2',
          [messageId, userId]
        );
      } else {
        await pool.query(
          `INSERT INTO message_reactions (message_id, user_id, emoji)
           VALUES ($1, $2, $3)
           ON CONFLICT (message_id, user_id) DO UPDATE SET emoji = EXCLUDED.emoji`,
          [messageId, userId, emoji]
        );
      }

      const { rows } = await pool.query(
        `SELECT mr.user_id, mr.emoji, u.full_name
         FROM message_reactions mr
         INNER JOIN users u ON u.id = mr.user_id
         WHERE mr.message_id = $1
         ORDER BY mr.created_at ASC`,
        [messageId]
      );

      return rows.map((r) => ({
        userId: r.user_id,
        fullName: r.full_name,
        emoji: r.emoji,
      }));
    },

    async deleteMessage(messageId, userId) {
      const msg = await this.findMessageById(messageId);
      if (!msg) return null;
      if (msg.sender_id !== userId && msg.recipient_id !== userId) {
        return { forbidden: true };
      }

      if (msg.sender_id === userId) {
        await pool.query('DELETE FROM messages WHERE id = $1 AND sender_id = $2', [
          messageId,
          userId,
        ]);
        return { deletedId: messageId, unsent: true };
      }

      await pool.query(
        'UPDATE messages SET deleted_by_recipient = TRUE WHERE id = $1 AND recipient_id = $2',
        [messageId, userId]
      );
      return { deletedId: messageId, unsent: false };
    },
  };
}
