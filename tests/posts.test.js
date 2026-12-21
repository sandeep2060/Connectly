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

function createInMemoryPostStores() {
  const users = new Map();
  const posts = new Map();
  const likes = new Map(); // postId -> Set(userId)
  const saves = new Map(); // postId -> Set(userId)
  const comments = new Map(); // postId -> Array(comment)

  const userAId = crypto.randomUUID();
  const userBId = crypto.randomUUID();

  users.set(userAId, {
    id: userAId,
    fullName: 'Maya Lin',
    email: 'maya@example.com',
    city: 'Toronto',
    accountStatus: 'active',
    emailVerified: true,
    visibility: 'members',
  });

  users.set(userBId, {
    id: userBId,
    fullName: 'Arjun Rao',
    email: 'arjun@example.com',
    city: 'Vancouver',
    accountStatus: 'active',
    emailVerified: true,
    visibility: 'members',
  });

  function hydratePost(post, viewerId) {
    const author = users.get(post.user_id);
    const postLikes = likes.get(post.id) || new Set();
    const postSaves = saves.get(post.id) || new Set();
    const postComments = comments.get(post.id) || [];

    return {
      id: post.id,
      caption: post.caption,
      imageUrl: post.image_url,
      location: post.location,
      createdAt: post.created_at,
      author: {
        userId: author.id,
        fullName: author.fullName,
        city: author.city,
        avatarUrl: null,
      },
      likeCount: postLikes.size,
      commentCount: postComments.length,
      saveCount: postSaves.size,
      likedByMe: postLikes.has(viewerId),
      savedByMe: postSaves.has(viewerId),
      comments: postComments,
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

  const postRepo = {
    async listFeed(viewerUserId, { filter = 'all' } = {}) {
      const list = Array.from(posts.values())
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .filter((post) => {
          if (filter === 'mine') return post.user_id === viewerUserId;
          if (filter === 'saved') {
            return (saves.get(post.id) || new Set()).has(viewerUserId);
          }
          return true;
        });
      return list.map((p) => hydratePost(p, viewerUserId));
    },

    async findPostById(postId) {
      return posts.get(postId) || null;
    },

    async createPost({ userId, caption, imageUrl, providerAssetId, location }) {
      const post = {
        id: crypto.randomUUID(),
        user_id: userId,
        caption,
        image_url: imageUrl,
        provider_asset_id: providerAssetId,
        location,
        created_at: new Date().toISOString(),
      };
      posts.set(post.id, post);
      return hydratePost(post, userId);
    },

    async deletePost(postId, userId) {
      const existing = posts.get(postId);
      if (!existing || existing.user_id !== userId) return null;
      posts.delete(postId);
      likes.delete(postId);
      saves.delete(postId);
      comments.delete(postId);
      return { id: postId, provider_asset_id: existing.provider_asset_id };
    },

    async toggleLike(postId, userId) {
      if (!posts.has(postId)) return null;
      const set = likes.get(postId) || new Set();
      let liked = false;
      if (set.has(userId)) {
        set.delete(userId);
      } else {
        set.add(userId);
        liked = true;
      }
      likes.set(postId, set);
      return { postId, liked, likeCount: set.size };
    },

    async toggleSave(postId, userId) {
      if (!posts.has(postId)) return null;
      const set = saves.get(postId) || new Set();
      let saved = false;
      if (set.has(userId)) {
        set.delete(userId);
      } else {
        set.add(userId);
        saved = true;
      }
      saves.set(postId, set);
      return { postId, saved, saveCount: set.size };
    },

    async addComment({ postId, userId, body }) {
      if (!posts.has(postId)) return null;
      const author = users.get(userId);
      const list = comments.get(postId) || [];
      const comment = {
        id: crypto.randomUUID(),
        postId,
        body,
        createdAt: new Date().toISOString(),
        author: {
          userId: author.id,
          fullName: author.fullName,
          avatarUrl: null,
        },
      };
      list.push(comment);
      comments.set(postId, list);
      return { comment, commentCount: list.length };
    },
  };

  return { authRepo, postRepo, ids: { userAId, userBId } };
}

describe('Connectly Home Pic Notes API', () => {
  const config = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/connectly_test',
    JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-characters-long',
    CLIENT_ORIGIN: 'http://localhost:5173',
  });

  const { authRepo, postRepo, ids } = createInMemoryPostStores();
  const app = createApp({
    config,
    authRepo,
    postRepo,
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

  it('creates pic note with uploaded photo and text-only note, rejecting empty posts', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ caption: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    const form = new FormData();
    form.append('caption', 'Golden hour coffee walk in Toronto');
    form.append('location', 'Toronto');
    form.append(
      'photo',
      new Blob([createSamplePngBuffer(320, 320)], { type: 'image/png' }),
      'walk.png'
    );

    const picRes = await fetch(`${baseUrl}/api/posts`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: form,
    });
    assert.equal(picRes.status, 201);
    const picBody = await picRes.json();
    assert.ok(picBody.post.imageUrl.startsWith('data:image/png;base64,'));
    assert.equal(picBody.post.caption, 'Golden hour coffee walk in Toronto');
    assert.equal(picBody.post.location, 'Toronto');

    const noteRes = await fetch(`${baseUrl}/api/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({ caption: 'Anyone up for weekend hikes?' }),
    });
    assert.equal(noteRes.status, 201);
    const noteBody = await noteRes.json();
    assert.equal(noteBody.post.imageUrl, null);
    assert.equal(noteBody.post.caption, 'Anyone up for weekend hikes?');
  });

  it('supports like, comment, save, saved/mine filtering, and owner-only delete', async () => {
    const feedRes = await fetch(`${baseUrl}/api/posts`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(feedRes.status, 200);
    const feedBody = await feedRes.json();
    assert.equal(feedBody.posts.length, 2);

    const mayaPost = feedBody.posts.find((p) => p.author.userId === ids.userAId);
    assert.ok(mayaPost);

    // User B likes, saves, and comments on Maya's post
    const likeRes = await fetch(`${baseUrl}/api/posts/${mayaPost.id}/like`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(likeRes.status, 200);
    assert.equal((await likeRes.json()).liked, true);

    const saveRes = await fetch(`${baseUrl}/api/posts/${mayaPost.id}/save`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(saveRes.status, 200);
    assert.equal((await saveRes.json()).saved, true);

    const commentRes = await fetch(`${baseUrl}/api/posts/${mayaPost.id}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({ body: 'Love this spot!' }),
    });
    assert.equal(commentRes.status, 201);
    const commentBody = await commentRes.json();
    assert.equal(commentBody.commentCount, 1);
    assert.equal(commentBody.comment.body, 'Love this spot!');

    // Saved filter returns Maya's post for User B
    const savedRes = await fetch(`${baseUrl}/api/posts?filter=saved`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    const savedBody = await savedRes.json();
    assert.equal(savedBody.posts.length, 1);
    assert.equal(savedBody.posts[0].id, mayaPost.id);
    assert.equal(savedBody.posts[0].likedByMe, true);
    assert.equal(savedBody.posts[0].savedByMe, true);

    // User B cannot delete Maya's post
    const forbiddenDel = await fetch(`${baseUrl}/api/posts/${mayaPost.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(forbiddenDel.status, 403);

    // Maya can delete her own post
    const ownerDel = await fetch(`${baseUrl}/api/posts/${mayaPost.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(ownerDel.status, 200);
  });
});
