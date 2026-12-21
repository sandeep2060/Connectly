import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../api/_lib/app.js';
import { loadEnv } from '../api/_lib/config/env.js';
import { createPhotoStorage } from '../api/_lib/services/photoStorageService.js';
import { createTokenService } from '../api/_lib/services/tokenService.js';

function createSamplePngBuffer(width = 320, height = 320) {
  const buf = Buffer.alloc(32, 0);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8;
  buf[25] = 6;
  return buf;
}

function createSampleMp4Buffer() {
  const buf = Buffer.alloc(24, 0);
  buf.writeUInt32BE(24, 0);
  buf.write('ftyp', 4, 'ascii');
  buf.write('isom', 8, 'ascii');
  return buf;
}

function createSampleWebmAudioBuffer() {
  const buf = Buffer.alloc(24, 0);
  buf[0] = 0x1a;
  buf[1] = 0x45;
  buf[2] = 0xdf;
  buf[3] = 0xa3;
  return buf;
}

function createInMemoryMessageStores() {
  const users = new Map();
  const messages = [];
  const reactions = new Map(); // msgId -> Array<{userId, fullName, emoji}>
  const typingMap = new Map(); // `${userId}:${partnerId}` -> timestamp
  const mutualPairs = new Set();

  const userAId = crypto.randomUUID();
  const userBId = crypto.randomUUID();
  const userCId = crypto.randomUUID();

  users.set(userAId, {
    id: userAId,
    fullName: 'Maya Lin',
    email: 'maya@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Toronto',
    messagePermission: 'connections',
  });

  users.set(userBId, {
    id: userBId,
    fullName: 'Arjun Rao',
    email: 'arjun@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Toronto',
    messagePermission: 'connections',
  });

  users.set(userCId, {
    id: userCId,
    fullName: 'Stranger User',
    email: 'stranger@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Montreal',
    messagePermission: 'connections',
  });

  mutualPairs.add(`${userAId}:${userBId}`);
  mutualPairs.add(`${userBId}:${userAId}`);

  function statusOf(m) {
    if (m.read_at) return 'read';
    if (m.delivered_at) return 'delivered';
    return 'sent';
  }

  function hydrateMessage(m) {
    const replyTarget = m.reply_to_id
      ? messages.find((item) => item.id === m.reply_to_id)
      : null;
    return {
      id: m.id,
      senderId: m.sender_id,
      recipientId: m.recipient_id,
      clientTempId: m.client_temp_id,
      messageType: m.message_type,
      body: m.body,
      mediaUrl: m.media_url,
      mediaMime: m.media_mime,
      mediaDurationSec: m.media_duration_sec,
      replyTo: replyTarget
        ? {
            id: replyTarget.id,
            senderId: replyTarget.sender_id,
            senderName: users.get(replyTarget.sender_id)?.fullName || 'Member',
            messageType: replyTarget.message_type,
            body: replyTarget.body,
          }
        : null,
      deliveredAt: m.delivered_at,
      readAt: m.read_at,
      status: statusOf(m),
      createdAt: m.created_at,
      reactions: reactions.get(m.id) || [],
    };
  }

  const authRepo = {
    async findUserById(userId) {
      const u = users.get(userId);
      if (!u) return null;
      return {
        id: u.id,
        email: u.email,
        account_status: u.accountStatus,
        email_verified: u.emailVerified,
      };
    },
  };

  const messageRepo = {
    async getPartnerSummary(viewerUserId, partnerUserId) {
      const u = users.get(partnerUserId);
      if (!u) return null;
      const isSelf = viewerUserId === partnerUserId;
      const isMutualMatch = mutualPairs.has(`${viewerUserId}:${partnerUserId}`);
      const canMessage = isSelf || isMutualMatch;
      return {
        userId: u.id,
        isSelf,
        fullName: isSelf ? `${u.fullName} (My Notes)` : u.fullName,
        rawName: u.fullName,
        username: `@${u.fullName.toLowerCase().replace(/\s+/g, '_')}`,
        city: u.city,
        avatarUrl: null,
        onlineStatusVisible: true,
        isMutualMatch,
        messagePermission: u.messagePermission,
        canMessage,
        blockedReason: canMessage
          ? null
          : 'Mutual connection required. Like each other in Discover to unlock messaging.',
      };
    },

    async listThreads(viewerUserId) {
      const now = new Date().toISOString();
      for (const m of messages) {
        if (m.recipient_id === viewerUserId && !m.delivered_at) {
          m.delivered_at = now;
        }
      }
      return { threads: [], contacts: [], totalUnread: 0 };
    },

    async getThreadMessages(viewerUserId, partnerUserId, { markRead = true } = {}) {
      const partner = await this.getPartnerSummary(viewerUserId, partnerUserId);
      if (!partner) return null;
      const now = new Date().toISOString();

      for (const m of messages) {
        if (m.sender_id === partnerUserId && m.recipient_id === viewerUserId) {
          if (!m.delivered_at) m.delivered_at = now;
          if (markRead && !m.read_at) m.read_at = now;
        }
      }

      const pairMessages = messages
        .filter(
          (m) =>
            (m.sender_id === viewerUserId &&
              m.recipient_id === partnerUserId &&
              !m.deleted_by_sender) ||
            (m.sender_id === partnerUserId &&
              m.recipient_id === viewerUserId &&
              !m.deleted_by_recipient)
        )
        .map(hydrateMessage);

      const typingAt = typingMap.get(`${partnerUserId}:${viewerUserId}`);
      const partnerTyping = Boolean(typingAt && Date.now() - typingAt < 6000);

      return { partner, partnerTyping, messages: pairMessages };
    },

    async markThreadRead(viewerUserId, partnerUserId) {
      const now = new Date().toISOString();
      let updatedCount = 0;
      for (const m of messages) {
        if (m.sender_id === partnerUserId && m.recipient_id === viewerUserId && !m.read_at) {
          m.delivered_at = m.delivered_at || now;
          m.read_at = now;
          updatedCount += 1;
        }
      }
      return { updatedCount, readAt: now };
    },

    async createMessage(payload) {
      if (payload.clientTempId) {
        const existing = messages.find(
          (m) =>
            m.sender_id === payload.senderId &&
            m.client_temp_id === payload.clientTempId
        );
        if (existing) return hydrateMessage(existing);
      }

      const isSelf = payload.senderId === payload.recipientId;
      const now = new Date().toISOString();
      const row = {
        id: crypto.randomUUID(),
        sender_id: payload.senderId,
        recipient_id: payload.recipientId,
        client_temp_id: payload.clientTempId || null,
        message_type: payload.messageType,
        body: payload.body || '',
        media_url: payload.mediaUrl || null,
        media_mime: payload.mediaMime || null,
        media_duration_sec: payload.mediaDurationSec ?? null,
        reply_to_id: payload.replyToId || null,
        delivered_at: isSelf ? now : null,
        read_at: isSelf ? now : null,
        deleted_by_sender: false,
        deleted_by_recipient: false,
        created_at: now,
      };
      messages.push(row);
      typingMap.delete(`${payload.senderId}:${payload.recipientId}`);
      return hydrateMessage(row);
    },

    async setTyping(userId, partnerId, isTyping) {
      if (isTyping) {
        typingMap.set(`${userId}:${partnerId}`, Date.now());
      } else {
        typingMap.delete(`${userId}:${partnerId}`);
      }
    },

    async findMessageById(messageId) {
      return messages.find((m) => m.id === messageId) || null;
    },

    async toggleReaction({ messageId, userId, emoji }) {
      const list = reactions.get(messageId) || [];
      const idx = list.findIndex((r) => r.userId === userId);
      if (idx >= 0 && list[idx].emoji === emoji) {
        list.splice(idx, 1);
      } else if (idx >= 0) {
        list[idx] = { userId, fullName: users.get(userId)?.fullName || 'Member', emoji };
      } else {
        list.push({ userId, fullName: users.get(userId)?.fullName || 'Member', emoji });
      }
      reactions.set(messageId, list);
      return list;
    },

    async deleteMessage(messageId, userId) {
      const idx = messages.findIndex((m) => m.id === messageId);
      if (idx === -1) return null;
      const msg = messages[idx];
      if (msg.sender_id !== userId && msg.recipient_id !== userId) {
        return { forbidden: true };
      }
      if (msg.sender_id === userId) {
        messages.splice(idx, 1);
        return { deletedId: messageId, unsent: true };
      }
      msg.deleted_by_recipient = true;
      return { deletedId: messageId, unsent: false };
    },
  };

  return { authRepo, messageRepo, ids: { userAId, userBId, userCId } };
}

describe('Connectly Advanced Inbox Messaging API', () => {
  const config = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/connectly_test',
    JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-characters-long',
    CLIENT_ORIGIN: 'http://localhost:5173',
  });

  const { authRepo, messageRepo, ids } = createInMemoryMessageStores();
  const app = createApp({
    config,
    authRepo,
    messageRepo,
    photoStorage: createPhotoStorage({}),
  });
  const tokenService = createTokenService(config);

  let server;
  let baseUrl;
  let tokenA;
  let tokenB;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    tokenA = tokenService.signAccessToken({
      id: ids.userAId,
      email: 'maya@example.com',
      accountStatus: 'active',
    });
    tokenB = tokenService.signAccessToken({
      id: ids.userBId,
      email: 'arjun@example.com',
      accountStatus: 'active',
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('tracks accurate sent -> delivered -> read lifecycle and deduplicates clientTempId', async () => {
    const tempId = 'tmp-hello-1';
    const sendRes = await fetch(`${baseUrl}/api/messages/threads/${ids.userBId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ body: 'Hey Arjun!', clientTempId: tempId }),
    });
    assert.equal(sendRes.status, 201);
    const sendBody = await sendRes.json();
    assert.equal(sendBody.message.status, 'sent');
    assert.equal(sendBody.message.deliveredAt, null);
    assert.equal(sendBody.message.readAt, null);

    // Retry with same clientTempId returns same message without duplicating
    const retryRes = await fetch(`${baseUrl}/api/messages/threads/${ids.userBId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ body: 'Hey Arjun!', clientTempId: tempId }),
    });
    assert.equal(retryRes.status, 201);
    assert.equal((await retryRes.json()).message.id, sendBody.message.id);

    // Recipient polls Inbox -> status becomes 'delivered'
    const threadsRes = await fetch(`${baseUrl}/api/messages/threads`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(threadsRes.status, 200);

    const checkDeliveredRes = await fetch(
      `${baseUrl}/api/messages/threads/${ids.userBId}?markRead=false`,
      { headers: { Authorization: `Bearer ${tokenA}` } }
    );
    const deliveredBody = await checkDeliveredRes.json();
    assert.equal(deliveredBody.messages[0].status, 'delivered');
    assert.ok(deliveredBody.messages[0].deliveredAt);
    assert.equal(deliveredBody.messages[0].readAt, null);

    // Recipient opens thread -> status becomes 'read'
    const openThreadRes = await fetch(`${baseUrl}/api/messages/threads/${ids.userAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(openThreadRes.status, 200);

    const checkReadRes = await fetch(
      `${baseUrl}/api/messages/threads/${ids.userBId}?markRead=false`,
      { headers: { Authorization: `Bearer ${tokenA}` } }
    );
    const readBody = await checkReadRes.json();
    assert.equal(readBody.messages[0].status, 'read');
    assert.ok(readBody.messages[0].readAt);
  });

  it('sends gallery photos, gallery videos, voice notes, replies, reactions, and blocks unconnected strangers', async () => {
    // Blocked if not mutually connected when messagePermission is connections
    const blockedRes = await fetch(`${baseUrl}/api/messages/threads/${ids.userCId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ body: 'Hi stranger' }),
    });
    assert.equal(blockedRes.status, 403);

    // Send gallery photo
    const imgForm = new FormData();
    imgForm.append('messageType', 'image');
    imgForm.append('body', 'Look at this view');
    imgForm.append(
      'media',
      new Blob([createSamplePngBuffer(320, 320)], { type: 'image/png' }),
      'view.png'
    );
    const imgRes = await fetch(`${baseUrl}/api/messages/threads/${ids.userBId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: imgForm,
    });
    assert.equal(imgRes.status, 201);
    const imgMsg = (await imgRes.json()).message;
    assert.equal(imgMsg.messageType, 'image');
    assert.ok(imgMsg.mediaUrl.startsWith('data:image/png;base64,'));

    // Send gallery video
    const vidForm = new FormData();
    vidForm.append('messageType', 'video');
    vidForm.append('mediaDurationSec', '8');
    vidForm.append(
      'media',
      new Blob([createSampleMp4Buffer()], { type: 'video/mp4' }),
      'clip.mp4'
    );
    const vidRes = await fetch(`${baseUrl}/api/messages/threads/${ids.userBId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: vidForm,
    });
    assert.equal(vidRes.status, 201);
    const vidMsg = (await vidRes.json()).message;
    assert.equal(vidMsg.messageType, 'video');
    assert.ok(vidMsg.mediaUrl.startsWith('data:video/mp4;base64,'));

    // Send voice note as reply to image (Arjun -> Maya)
    const voiceForm = new FormData();
    voiceForm.append('messageType', 'voice');
    voiceForm.append('mediaDurationSec', '5');
    voiceForm.append('replyToId', imgMsg.id);
    voiceForm.append(
      'media',
      new Blob([createSampleWebmAudioBuffer()], { type: 'audio/webm' }),
      'voice.webm'
    );
    const voiceRes = await fetch(`${baseUrl}/api/messages/threads/${ids.userAId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: voiceForm,
    });
    assert.equal(voiceRes.status, 201);
    const voiceMsg = (await voiceRes.json()).message;
    assert.equal(voiceMsg.messageType, 'voice');
    assert.equal(voiceMsg.mediaDurationSec, 5);
    assert.equal(voiceMsg.replyTo.id, imgMsg.id);

    // Toggle emoji reaction + typing indicator
    const reactRes = await fetch(`${baseUrl}/api/messages/${voiceMsg.id}/reactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ emoji: '🔥' }),
    });
    assert.equal(reactRes.status, 200);
    assert.equal((await reactRes.json()).reactions[0].emoji, '🔥');

    const typingRes = await fetch(
      `${baseUrl}/api/messages/threads/${ids.userBId}/typing`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`,
        },
        body: JSON.stringify({ typing: true }),
      }
    );
    assert.equal(typingRes.status, 200);
    const threadBView = await fetch(`${baseUrl}/api/messages/threads/${ids.userAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal((await threadBView.json()).partnerTyping, true);

    // Sender unsends message
    const delRes = await fetch(`${baseUrl}/api/messages/${vidMsg.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal((await delRes.json()).unsent, true);
  });
});
