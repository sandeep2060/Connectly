import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../api/_lib/app.js';
import { loadEnv } from '../api/_lib/config/env.js';
import { createTokenService } from '../api/_lib/services/tokenService.js';

function createInMemoryDiscoverStores() {
  const users = new Map();
  const actions = new Map(); // key: `${actor}:${target}`

  const viewerId = crypto.randomUUID();
  const nearMatchId = crypto.randomUUID();
  const farMatchId = crypto.randomUUID();
  const wrongGenderId = crypto.randomUUID();
  const outOfAgeId = crypto.randomUUID();
  const hiddenUserId = crypto.randomUUID();

  users.set(viewerId, {
    id: viewerId,
    fullName: 'Alex Viewer',
    email: 'alex@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Toronto',
    gender: 'man',
    age: 27,
    bio: 'Looking for local friends.',
    onboardingCompleted: true,
    profileVisibility: 'members',
    showOnlineStatus: true,
    showIntentionsOnProfile: true,
    interestIds: [1, 2],
    interests: [
      { id: 1, name: 'Music', slug: 'music' },
      { id: 2, name: 'Travel', slug: 'travel' },
    ],
    intentions: [{ id: 1, name: 'Friendship', slug: 'friendship', isVisible: true }],
    preferences: {
      minAge: 22,
      maxAge: 32,
      preferredGenders: ['woman'],
      preferredDistance: 25,
      preferredIntentions: ['friendship'],
    },
    photos: [],
  });

  users.set(nearMatchId, {
    id: nearMatchId,
    fullName: 'Maya Near',
    email: 'maya.near@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Toronto',
    gender: 'woman',
    age: 26,
    bio: 'Toronto coffee and music.',
    onboardingCompleted: true,
    profileVisibility: 'members',
    showOnlineStatus: true,
    showIntentionsOnProfile: true,
    interestIds: [1, 2],
    interests: [
      { id: 1, name: 'Music', slug: 'music' },
      { id: 2, name: 'Travel', slug: 'travel' },
    ],
    intentions: [{ id: 1, name: 'Friendship', slug: 'friendship', isVisible: true }],
    photos: [{ id: crypto.randomUUID(), imageUrl: 'https://example.com/maya.jpg', isPrimary: true, displayOrder: 0 }],
  });

  users.set(farMatchId, {
    id: farMatchId,
    fullName: 'Elena Far',
    email: 'elena.far@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Vancouver',
    gender: 'woman',
    age: 25,
    bio: 'Vancouver hikes.',
    onboardingCompleted: true,
    profileVisibility: 'public',
    showOnlineStatus: true,
    showIntentionsOnProfile: true,
    interestIds: [2],
    interests: [{ id: 2, name: 'Travel', slug: 'travel' }],
    intentions: [{ id: 1, name: 'Friendship', slug: 'friendship', isVisible: true }],
    photos: [],
  });

  users.set(wrongGenderId, {
    id: wrongGenderId,
    fullName: 'Arjun Man',
    email: 'arjun@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Toronto',
    gender: 'man',
    age: 26,
    bio: 'Should be filtered out by gender preference.',
    onboardingCompleted: true,
    profileVisibility: 'members',
    showOnlineStatus: true,
    showIntentionsOnProfile: true,
    interestIds: [1],
    interests: [{ id: 1, name: 'Music', slug: 'music' }],
    intentions: [],
    photos: [],
  });

  users.set(outOfAgeId, {
    id: outOfAgeId,
    fullName: 'Older User',
    email: 'older@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Toronto',
    gender: 'woman',
    age: 45,
    bio: 'Should be filtered out by maxAge.',
    onboardingCompleted: true,
    profileVisibility: 'members',
    showOnlineStatus: true,
    showIntentionsOnProfile: true,
    interestIds: [1],
    interests: [],
    intentions: [],
    photos: [],
  });

  users.set(hiddenUserId, {
    id: hiddenUserId,
    fullName: 'Hidden User',
    email: 'hidden@example.com',
    accountStatus: 'active',
    emailVerified: true,
    city: 'Toronto',
    gender: 'woman',
    age: 26,
    bio: 'Hidden profile.',
    onboardingCompleted: true,
    profileVisibility: 'hidden',
    showOnlineStatus: false,
    showIntentionsOnProfile: true,
    interestIds: [1],
    interests: [],
    intentions: [],
    photos: [],
  });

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

  const discoverRepo = {
    async getViewerContext(userId) {
      const u = users.get(userId);
      if (!u) return null;
      return {
        userId: u.id,
        city: u.city,
        gender: u.gender,
        onboardingCompleted: u.onboardingCompleted,
        interestIds: u.interestIds,
        preferences: u.preferences,
      };
    },

    async listEligibleCandidates(userId) {
      const out = [];
      for (const candidate of users.values()) {
        if (candidate.id === userId) continue;
        if (candidate.accountStatus !== 'active' || !candidate.onboardingCompleted) continue;
        if (!['public', 'members'].includes(candidate.profileVisibility)) continue;
        if (actions.has(`${userId}:${candidate.id}`)) continue;
        out.push({
          userId: candidate.id,
          fullName: candidate.fullName,
          emailLocalPart: candidate.email.split('@')[0],
          age: candidate.age,
          gender: candidate.gender,
          city: candidate.city,
          bio: candidate.bio,
          profileVisibility: candidate.profileVisibility,
          showOnlineStatus: candidate.showOnlineStatus,
          showIntentionsOnProfile: candidate.showIntentionsOnProfile,
          photos: candidate.photos,
          interests: candidate.interests,
          intentions: candidate.intentions,
        });
      }
      return out;
    },

    async listSearchableProfiles(userId) {
      const out = [];
      for (const candidate of users.values()) {
        if (candidate.id === userId) continue;
        if (candidate.accountStatus !== 'active' || !candidate.onboardingCompleted) continue;
        if (!['public', 'members'].includes(candidate.profileVisibility)) continue;
        const entry = actions.get(`${userId}:${candidate.id}`);
        const reverse = actions.get(`${candidate.id}:${userId}`);
        out.push({
          userId: candidate.id,
          fullName: candidate.fullName,
          emailLocalPart: candidate.email.split('@')[0],
          age: candidate.age,
          gender: candidate.gender,
          city: candidate.city,
          bio: candidate.bio,
          profileVisibility: candidate.profileVisibility,
          showOnlineStatus: candidate.showOnlineStatus,
          showIntentionsOnProfile: candidate.showIntentionsOnProfile,
          photos: candidate.photos,
          interests: candidate.interests,
          intentions: candidate.intentions,
          viewerAction: entry?.action || null,
          matched: entry?.action === 'like' && reverse?.action === 'like',
        });
      }
      return out;
    },

    async recordAction({ actorUserId, targetUserId, action }) {
      const target = users.get(targetUserId);
      if (!target || target.accountStatus !== 'active' || !target.onboardingCompleted) {
        return null;
      }
      actions.set(`${actorUserId}:${targetUserId}`, {
        actorUserId,
        targetUserId,
        action,
        updatedAt: new Date().toISOString(),
      });
      const reverse = actions.get(`${targetUserId}:${actorUserId}`);
      const matched = action === 'like' && reverse?.action === 'like';
      return { targetUserId, action, matched };
    },

    async listMatchesAndLikes(userId) {
      const results = [];
      for (const entry of actions.values()) {
        if (entry.actorUserId !== userId || entry.action !== 'like') continue;
        const target = users.get(entry.targetUserId);
        if (!target) continue;
        const reverse = actions.get(`${target.id}:${userId}`);
        results.push({
          userId: target.id,
          fullName: target.fullName,
          age: target.age,
          gender: target.gender,
          city: target.city,
          bio: target.bio,
          profileVisibility: target.profileVisibility,
          showOnlineStatus: target.showOnlineStatus,
          showIntentionsOnProfile: target.showIntentionsOnProfile,
          photos: target.photos,
          interests: target.interests,
          intentions: target.intentions,
          matched: reverse?.action === 'like',
          likedAt: entry.updatedAt,
        });
      }
      return results;
    },

    async clearPassedActions(userId) {
      let count = 0;
      for (const [key, entry] of actions.entries()) {
        if (entry.actorUserId === userId && entry.action === 'pass') {
          actions.delete(key);
          count += 1;
        }
      }
      return count;
    },
  };

  return {
    authRepo,
    discoverRepo,
    ids: { viewerId, nearMatchId, farMatchId, wrongGenderId, outOfAgeId, hiddenUserId },
  };
}

describe('Connectly Discover & Match API', () => {
  const config = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/connectly_test',
    JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-characters-long',
    CLIENT_ORIGIN: 'http://localhost:5173',
  });

  const { authRepo, discoverRepo, ids } = createInMemoryDiscoverStores();
  const app = createApp({ config, authRepo, discoverRepo });
  const tokenService = createTokenService(config);

  let server;
  let baseUrl;
  let viewerToken;
  let nearUserToken;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    viewerToken = tokenService.signAccessToken({
      id: ids.viewerId,
      email: 'alex@example.com',
      accountStatus: 'active',
    });
    nearUserToken = tokenService.signAccessToken({
      id: ids.nearMatchId,
      email: 'maya.near@example.com',
      accountStatus: 'active',
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('filters by gender/age/visibility and ranks nearest city matches first', async () => {
    const res = await fetch(`${baseUrl}/api/discover`, {
      headers: { Authorization: `Bearer ${viewerToken}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.candidates.length, 2);
    assert.equal(body.candidates[0].userId, ids.nearMatchId);
    assert.equal(body.candidates[0].isSameCity, true);
    assert.equal(body.candidates[1].userId, ids.farMatchId);
    assert.equal(body.candidates[1].isSameCity, false);
    assert.equal(body.candidates[0].email, undefined);
  });

  it('records like, detects mutual matches, removes passed users, and resets passes', async () => {
    // Maya Near likes Alex Viewer first
    const preLikeRes = await fetch(`${baseUrl}/api/discover/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nearUserToken}`,
      },
      body: JSON.stringify({ targetUserId: ids.viewerId, action: 'like' }),
    });
    assert.equal(preLikeRes.status, 200);
    assert.equal((await preLikeRes.json()).matched, false);

    // Alex likes Maya -> mutual match!
    const likeRes = await fetch(`${baseUrl}/api/discover/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerToken}`,
      },
      body: JSON.stringify({ targetUserId: ids.nearMatchId, action: 'like' }),
    });
    assert.equal(likeRes.status, 200);
    assert.equal((await likeRes.json()).matched, true);

    // Alex removes (passes) Elena
    const passRes = await fetch(`${baseUrl}/api/discover/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerToken}`,
      },
      body: JSON.stringify({ targetUserId: ids.farMatchId, action: 'pass' }),
    });
    assert.equal(passRes.status, 200);

    // Discover feed is now empty; Matches shows Maya
    const [feedAfterRes, matchesRes] = await Promise.all([
      fetch(`${baseUrl}/api/discover`, {
        headers: { Authorization: `Bearer ${viewerToken}` },
      }),
      fetch(`${baseUrl}/api/discover/matches`, {
        headers: { Authorization: `Bearer ${viewerToken}` },
      }),
    ]);
    assert.equal((await feedAfterRes.json()).candidates.length, 0);
    const matchesBody = await matchesRes.json();
    assert.equal(matchesBody.matches.length, 1);
    assert.equal(matchesBody.matches[0].userId, ids.nearMatchId);

    // Reset skipped profiles brings Elena back into Discover
    const resetRes = await fetch(`${baseUrl}/api/discover/passes`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${viewerToken}` },
    });
    assert.equal(resetRes.status, 200);
    assert.equal((await resetRes.json()).resetCount, 1);

    const feedRestoredRes = await fetch(`${baseUrl}/api/discover`, {
      headers: { Authorization: `Bearer ${viewerToken}` },
    });
    const feedRestored = await feedRestoredRes.json();
    assert.equal(feedRestored.candidates.length, 1);
    assert.equal(feedRestored.candidates[0].userId, ids.farMatchId);
  });

  it('searches by name or @username and surfaces related names without exposing email', async () => {
    const byUsernameRes = await fetch(
      `${baseUrl}/api/discover/search?q=${encodeURIComponent('@maya_near')}`,
      { headers: { Authorization: `Bearer ${viewerToken}` } }
    );
    assert.equal(byUsernameRes.status, 200);
    const byUsername = await byUsernameRes.json();
    assert.equal(byUsername.directMatches.length, 1);
    assert.equal(byUsername.directMatches[0].userId, ids.nearMatchId);
    assert.equal(byUsername.directMatches[0].username, '@maya_near');
    assert.equal(byUsername.directMatches[0].email, undefined);

    // Fuzzy/related name search ("myaa" finds "Maya Near" as a related name)
    const relatedRes = await fetch(
      `${baseUrl}/api/discover/search?q=${encodeURIComponent('myaa')}`,
      { headers: { Authorization: `Bearer ${viewerToken}` } }
    );
    assert.equal(relatedRes.status, 200);
    const relatedBody = await relatedRes.json();
    assert.ok(
      relatedBody.relatedMatches.some((person) => person.userId === ids.nearMatchId)
    );
  });
});
