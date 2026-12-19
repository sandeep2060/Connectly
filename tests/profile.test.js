import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../api/_lib/app.js';
import { loadEnv } from '../api/_lib/config/env.js';
import { createPhotoStorage } from '../api/_lib/services/photoStorageService.js';
import { calculateAgeYears, parseStrictIsoDate } from '../api/_lib/utils/date.js';

function createSamplePngBuffer(width = 320, height = 320) {
  const buf = Buffer.alloc(32, 0);
  // PNG signature
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  // IHDR chunk length & type
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8;
  buf[25] = 6;
  return buf;
}

function createInMemoryStores() {
  const users = new Map();
  const refreshTokens = new Map();
  const profiles = new Map();
  const photos = new Map();
  const userInterests = new Map();
  const userIntentions = new Map();
  const preferencesMap = new Map();
  const privacyMap = new Map();
  const storedAssets = new Set();

  const interestsCatalog = [
    { id: 1, name: 'Music', slug: 'music' },
    { id: 2, name: 'Travel', slug: 'travel' },
    { id: 3, name: 'Photography', slug: 'photography' },
  ];

  const intentionsCatalog = [
    { id: 1, name: 'Friendship', slug: 'friendship' },
    { id: 2, name: 'Meaningful connections', slug: 'meaningful-connections' },
    { id: 3, name: 'Dating', slug: 'dating' },
  ];

  function buildBundle(userId) {
    const user = users.get(userId);
    if (!user) return null;
    const profile = profiles.get(userId) || null;
    const parsedDob = parseStrictIsoDate(user.date_of_birth);
    const userPhotos = Array.from(photos.values())
      .filter((p) => p.user_id === userId)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order)
      .map((p) => ({
        id: p.id,
        imageUrl: p.image_url,
        isPrimary: p.is_primary,
        displayOrder: p.display_order,
        createdAt: p.created_at,
      }));
    const intIds = userInterests.get(userId) || [];
    const intentEntries = userIntentions.get(userId) || [];
    const prefs = preferencesMap.get(userId) || {
      minAge: 18,
      maxAge: 45,
      preferredGenders: ['everyone'],
      preferredDistance: 25,
      preferredIntentions: [],
    };
    const priv = privacyMap.get(userId) || {
      profileVisibility: 'members',
      showOnlineStatus: true,
      showLastActive: false,
      friendRequestPermission: 'everyone',
      messagePermission: 'connections',
      showIntentionsOnProfile: true,
    };

    return {
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        dateOfBirth: user.date_of_birth,
        age: parsedDob ? calculateAgeYears(parsedDob) : null,
        accountStatus: user.account_status,
        emailVerified: user.email_verified,
        createdAt: user.created_at,
        lastLoginAt: user.last_login_at,
        onboardingCompleted: Boolean(profile?.onboarding_completed),
      },
      profile: profile
        ? {
            id: profile.id,
            gender: profile.gender,
            city: profile.city,
            bio: profile.bio,
            onboardingCompleted: profile.onboarding_completed,
            ageAssuranceTier: 'self_declared_dob',
          }
        : null,
      photos: userPhotos,
      interests: interestsCatalog.filter((i) => intIds.includes(i.id)),
      intentions: intentEntries
        .map((entry) => {
          const meta = intentionsCatalog.find((i) => i.id === entry.intentionId);
          return meta ? { ...meta, isVisible: entry.isVisible } : null;
        })
        .filter(Boolean),
      preferences: prefs,
      privacy: priv,
    };
  }

  const authRepo = {
    async findUserByEmail(email) {
      const target = email.toLowerCase();
      for (const user of users.values()) {
        if (user.email.toLowerCase() === target) {
          const profile = profiles.get(user.id);
          return { ...user, onboarding_completed: Boolean(profile?.onboarding_completed) };
        }
      }
      return null;
    },
    async findUserById(userId) {
      const user = users.get(userId);
      if (!user) return null;
      const profile = profiles.get(user.id);
      const { password_hash: _omitted, ...safe } = user;
      return { ...safe, onboarding_completed: Boolean(profile?.onboarding_completed) };
    },
    async createUser({ fullName, email, passwordHash, dateOfBirth }) {
      const user = {
        id: crypto.randomUUID(),
        full_name: fullName,
        email: email.toLowerCase(),
        password_hash: passwordHash,
        date_of_birth: dateOfBirth,
        account_status: 'active',
        email_verified: false,
        created_at: new Date(),
        updated_at: new Date(),
        last_login_at: null,
      };
      users.set(user.id, user);
      const { password_hash: _omitted, ...safe } = user;
      return { ...safe, onboarding_completed: false };
    },
    async updateLastLoginAt(userId) {
      const user = users.get(userId);
      if (!user) return null;
      user.last_login_at = new Date();
      const profile = profiles.get(user.id);
      const { password_hash: _omitted, ...safe } = user;
      return { ...safe, onboarding_completed: Boolean(profile?.onboarding_completed) };
    },
    async createRefreshToken({ userId, tokenHash, expiresAt }) {
      const token = {
        id: crypto.randomUUID(),
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
        revoked_at: null,
        created_at: new Date(),
      };
      refreshTokens.set(token.id, token);
      return token;
    },
    async findRefreshTokenWithUser() {
      return null;
    },
    async revokeRefreshTokenByHash() {},
    async revokeAllUserRefreshTokens() {},
    async rotateRefreshToken() {
      return false;
    },
    // Helper for underage test
    insertDirectUser(user) {
      users.set(user.id, user);
    },
  };

  const profileRepo = {
    async listInterests() {
      return interestsCatalog;
    },
    async listIntentions() {
      return intentionsCatalog;
    },
    async getValidInterestIds(ids) {
      return ids.filter((id) => interestsCatalog.some((i) => i.id === id));
    },
    async getValidIntentionIds(ids) {
      return ids.filter((id) => intentionsCatalog.some((i) => i.id === id));
    },
    async getFullProfileByUserId(userId) {
      return buildBundle(userId);
    },
    async completeOnboarding(userId, data) {
      profiles.set(userId, {
        id: crypto.randomUUID(),
        user_id: userId,
        gender: data.gender,
        city: data.city,
        bio: data.bio,
        onboarding_completed: true,
      });
      userInterests.set(userId, data.interestIds);
      userIntentions.set(userId, data.intentions);
      preferencesMap.set(userId, data.preferences);
      privacyMap.set(userId, data.privacy);
      return buildBundle(userId);
    },
    async updateProfile(userId, data) {
      const user = users.get(userId);
      if (data.fullName !== undefined) user.full_name = data.fullName;
      const existing = profiles.get(userId) || {
        id: crypto.randomUUID(),
        user_id: userId,
        gender: 'prefer-not-to-say',
        city: '',
        bio: '',
        onboarding_completed: false,
      };
      if (data.gender !== undefined) existing.gender = data.gender;
      if (data.city !== undefined) existing.city = data.city;
      if (data.bio !== undefined) existing.bio = data.bio;
      profiles.set(userId, existing);
      if (data.interestIds !== undefined) userInterests.set(userId, data.interestIds);
      if (data.intentions !== undefined) userIntentions.set(userId, data.intentions);
      return buildBundle(userId);
    },
    async getPreferences(userId) {
      return buildBundle(userId).preferences;
    },
    async updatePreferences(userId, prefs) {
      preferencesMap.set(userId, prefs);
      return prefs;
    },
    async getPrivacySettings(userId) {
      return buildBundle(userId).privacy;
    },
    async updatePrivacySettings(userId, privacy) {
      privacyMap.set(userId, privacy);
      return privacy;
    },
    async listUserPhotos(userId) {
      return Array.from(photos.values())
        .filter((p) => p.user_id === userId)
        .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order);
    },
    async addPhoto(userId, { imageUrl, providerAssetId }) {
      const existing = Array.from(photos.values()).filter((p) => p.user_id === userId);
      const photo = {
        id: crypto.randomUUID(),
        user_id: userId,
        image_url: imageUrl,
        provider_asset_id: providerAssetId,
        is_primary: existing.length === 0,
        display_order: existing.length,
        created_at: new Date(),
      };
      photos.set(photo.id, photo);
      return {
        id: photo.id,
        imageUrl: photo.image_url,
        isPrimary: photo.is_primary,
        displayOrder: photo.display_order,
        createdAt: photo.created_at,
      };
    },
    async findPhotoById(photoId) {
      return photos.get(photoId) || null;
    },
    async deletePhoto(userId, photoId) {
      const target = photos.get(photoId);
      if (!target || target.user_id !== userId) return null;
      photos.delete(photoId);
      const remaining = Array.from(photos.values())
        .filter((p) => p.user_id === userId)
        .sort((a, b) => a.display_order - b.display_order);
      if (target.is_primary && remaining.length > 0) {
        remaining[0].is_primary = true;
      }
      remaining.forEach((p, idx) => {
        p.display_order = idx;
      });
      return { deletedId: target.id, providerAssetId: target.provider_asset_id };
    },
    async setPrimaryPhoto(userId, photoId) {
      const target = photos.get(photoId);
      if (!target || target.user_id !== userId) return null;
      for (const p of photos.values()) {
        if (p.user_id === userId) {
          p.is_primary = p.id === photoId;
        }
      }
      return this.listUserPhotos(userId).then((rows) =>
        rows.map((p) => ({
          id: p.id,
          imageUrl: p.image_url,
          isPrimary: p.is_primary,
          displayOrder: p.display_order,
          createdAt: p.created_at,
        }))
      );
    },
    async reorderPhotos(userId, orderedIds) {
      const owned = Array.from(photos.values()).filter((p) => p.user_id === userId);
      if (owned.length !== orderedIds.length || orderedIds.some((id) => !owned.some((o) => o.id === id))) {
        return { invalid: true };
      }
      orderedIds.forEach((id, idx) => {
        photos.get(id).display_order = idx;
      });
      return {
        photos: orderedIds.map((id) => {
          const p = photos.get(id);
          return {
            id: p.id,
            imageUrl: p.image_url,
            isPrimary: p.is_primary,
            displayOrder: p.display_order,
            createdAt: p.created_at,
          };
        }),
      };
    },
  };

  const photoStorage = {
    async uploadProfilePhoto({ userId }) {
      const assetId = `connectly/profiles/${userId}/photo_${crypto.randomUUID()}`;
      storedAssets.add(assetId);
      return {
        imageUrl: `https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/${assetId}.png`,
        providerAssetId: assetId,
      };
    },
    async deleteProfilePhoto(assetId) {
      storedAssets.delete(assetId);
    },
  };

  return { authRepo, profileRepo, photoStorage };
}

describe('Connectly Onboarding & Profile Management API', () => {
  const config = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/connectly_test',
    JWT_ACCESS_SECRET: 'profile-test-access-secret-minimum-32-characters-long',
    CLIENT_ORIGIN: 'http://localhost:5173',
  });

  const { authRepo, profileRepo, photoStorage } = createInMemoryStores();
  const app = createApp({ config, authRepo, profileRepo, photoStorage });
  let server;
  let baseUrl;
  let tokenUserA;
  let idUserA;
  let tokenUserB;

  async function registerAndLogin(fullName, email, dob = '1997-04-12') {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName,
        email,
        password: 'Connectly1!',
        dateOfBirth: dob,
      }),
    });
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Connectly1!' }),
    });
    return loginRes.json();
  }

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    const userA = await registerAndLogin('Maya Lin', 'maya@example.com');
    tokenUserA = userA.accessToken;
    idUserA = userA.user.id;
    assert.equal(userA.user.onboardingCompleted, false);

    const userB = await registerAndLogin('Arjun Rao', 'arjun@example.com', '1995-08-22');
    tokenUserB = userB.accessToken;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('serves interests and intentions catalogs and protects /api/profile/me', async () => {
    const [intRes, intentRes, unauthRes] = await Promise.all([
      fetch(`${baseUrl}/api/interests`),
      fetch(`${baseUrl}/api/intentions`),
      fetch(`${baseUrl}/api/profile/me`),
    ]);

    assert.equal(intRes.status, 200);
    assert.equal(intentRes.status, 200);
    assert.equal(unauthRes.status, 401);
  });

  it('rejects invalid onboarding data and keeps onboarding incomplete', async () => {
    const res = await fetch(`${baseUrl}/api/profile/onboarding`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUserA}`,
      },
      body: JSON.stringify({
        gender: 'woman',
        city: 'A',
        bio: 'Too short',
        interestIds: [999],
        intentions: [{ intentionId: 1, isVisible: true }],
        preferences: {
          minAge: 16,
          maxAge: 30,
          preferredGenders: ['everyone'],
          preferredDistance: 25,
          preferredIntentions: [],
        },
        privacy: {
          profileVisibility: 'members',
          showOnlineStatus: true,
          showLastActive: false,
          friendRequestPermission: 'everyone',
          messagePermission: 'connections',
          showIntentionsOnProfile: true,
        },
      }),
    });

    assert.equal(res.status, 400);
    const meRes = await fetch(`${baseUrl}/api/profile/me`, {
      headers: { Authorization: `Bearer ${tokenUserA}` },
    });
    const me = await meRes.json();
    assert.equal(me.user.onboardingCompleted, false);
  });

  it('blocks underage user records from completing onboarding', async () => {
    const today = new Date();
    const underageYear = today.getUTCFullYear() - 16;
    const underageId = crypto.randomUUID();
    authRepo.insertDirectUser({
      id: underageId,
      full_name: 'Underage Test',
      email: 'minor@example.com',
      password_hash: 'unused',
      date_of_birth: `${underageYear}-01-10`,
      account_status: 'active',
      email_verified: false,
      created_at: new Date(),
      updated_at: new Date(),
      last_login_at: null,
    });

    const { createTokenService } = await import('../api/_lib/services/tokenService.js');
    const minorToken = createTokenService(config).signAccessToken({
      id: underageId,
      email: 'minor@example.com',
      accountStatus: 'active',
    });

    const res = await fetch(`${baseUrl}/api/profile/onboarding`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${minorToken}`,
      },
      body: JSON.stringify({
        gender: 'woman',
        city: 'Austin',
        bio: 'Testing underage server guard on onboarding.',
        interestIds: [1],
        intentions: [{ intentionId: 1, isVisible: true }],
        preferences: {
          minAge: 18,
          maxAge: 25,
          preferredGenders: ['everyone'],
          preferredDistance: 25,
          preferredIntentions: [],
        },
        privacy: {
          profileVisibility: 'members',
          showOnlineStatus: true,
          showLastActive: false,
          friendRequestPermission: 'everyone',
          messagePermission: 'connections',
          showIntentionsOnProfile: true,
        },
      }),
    });

    assert.equal(res.status, 403);
    const body = await res.json();
    assert.equal(body.code, 'UNDERAGE_RESTRICTED');
  });

  it('validates uploaded photos, prevents executable fakes, and enforces ownership on primary/reorder/delete', async () => {
    // Reject disguised executable payload
    const fakeForm = new FormData();
    fakeForm.append(
      'photo',
      new Blob([Buffer.from('MZ executable fake payload')], { type: 'image/jpeg' }),
      'evil.jpg'
    );
    const fakeRes = await fetch(`${baseUrl}/api/profile/photos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenUserA}` },
      body: fakeForm,
    });
    assert.equal(fakeRes.status, 400);

    // Reject undersized 100x100 PNG
    const tinyForm = new FormData();
    tinyForm.append(
      'photo',
      new Blob([createSamplePngBuffer(100, 100)], { type: 'image/png' }),
      'tiny.png'
    );
    const tinyRes = await fetch(`${baseUrl}/api/profile/photos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenUserA}` },
      body: tinyForm,
    });
    assert.equal(tinyRes.status, 400);

    // Upload 2 valid PNGs for User A
    const uploadValid = async () => {
      const form = new FormData();
      form.append(
        'photo',
        new Blob([createSamplePngBuffer(400, 500)], { type: 'image/png' }),
        'portrait.png'
      );
      return fetch(`${baseUrl}/api/profile/photos/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenUserA}` },
        body: form,
      });
    };

    const up1 = await (await uploadValid()).json();
    const up2 = await (await uploadValid()).json();
    assert.equal(up2.photos.length, 2);
    assert.equal(up1.photo.isPrimary, true);

    // User B cannot modify or delete User A's photo
    const forbiddenPrimary = await fetch(
      `${baseUrl}/api/profile/photos/${up2.photo.id}/primary`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${tokenUserB}` },
      }
    );
    assert.equal(forbiddenPrimary.status, 403);

    const forbiddenDelete = await fetch(
      `${baseUrl}/api/profile/photos/${up2.photo.id}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenUserB}` },
      }
    );
    assert.equal(forbiddenDelete.status, 403);

    // User A sets second photo as primary & reorders
    const setPrimaryRes = await fetch(
      `${baseUrl}/api/profile/photos/${up2.photo.id}/primary`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${tokenUserA}` },
      }
    );
    assert.equal(setPrimaryRes.status, 200);
    const primaryBody = await setPrimaryRes.json();
    assert.equal(primaryBody.photos.find((p) => p.id === up2.photo.id).isPrimary, true);

    const reorderRes = await fetch(`${baseUrl}/api/profile/photos/reorder`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUserA}`,
      },
      body: JSON.stringify({ photoIds: [up2.photo.id, up1.photo.id] }),
    });
    assert.equal(reorderRes.status, 200);

    const delRes = await fetch(`${baseUrl}/api/profile/photos/${up1.photo.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenUserA}` },
    });
    assert.equal(delRes.status, 200);
    const delBody = await delRes.json();
    assert.equal(delBody.photos.length, 1);
  });

  it('completes onboarding, updates profile/preferences/privacy, and enforces privacy on public profile reads', async () => {
    const completeRes = await fetch(`${baseUrl}/api/profile/onboarding`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUserA}`,
      },
      body: JSON.stringify({
        gender: 'woman',
        city: 'Toronto',
        bio: 'Coffee walks, analog photography, and weekend markets.',
        interestIds: [1, 3],
        intentions: [
          { intentionId: 1, isVisible: true },
          { intentionId: 3, isVisible: false },
        ],
        preferences: {
          minAge: 23,
          maxAge: 36,
          preferredGenders: ['everyone'],
          preferredDistance: 30,
          preferredIntentions: ['friendship'],
        },
        privacy: {
          profileVisibility: 'members',
          showOnlineStatus: true,
          showLastActive: false,
          friendRequestPermission: 'shared_interests',
          messagePermission: 'connections',
          showIntentionsOnProfile: true,
        },
      }),
    });

    assert.equal(completeRes.status, 200);
    const completed = await completeRes.json();
    assert.equal(completed.user.onboardingCompleted, true);
    assert.equal(completed.completion.percentage, 100);

    // Public profile view from User B hides email, DOB, and hidden intentions
    const publicRes = await fetch(`${baseUrl}/api/profile/${idUserA}`, {
      headers: { Authorization: `Bearer ${tokenUserB}` },
    });
    assert.equal(publicRes.status, 200);
    const publicBody = await publicRes.json();
    assert.equal(publicBody.profile.email, undefined);
    assert.equal(publicBody.profile.dateOfBirth, undefined);
    assert.equal(publicBody.profile.lastActiveAt, null);
    assert.equal(publicBody.profile.intentions.length, 1);
    assert.equal(publicBody.profile.intentions[0].slug, 'friendship');

    // Update privacy to hidden -> User B gets 404
    const hideRes = await fetch(`${baseUrl}/api/profile/privacy`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUserA}`,
      },
      body: JSON.stringify({
        profileVisibility: 'hidden',
        showOnlineStatus: false,
        showLastActive: false,
        friendRequestPermission: 'nobody',
        messagePermission: 'nobody',
        showIntentionsOnProfile: false,
      }),
    });
    assert.equal(hideRes.status, 200);

    const hiddenReadRes = await fetch(`${baseUrl}/api/profile/${idUserA}`, {
      headers: { Authorization: `Bearer ${tokenUserB}` },
    });
    assert.equal(hiddenReadRes.status, 404);
  });

  it('stores photos inline in Neon-compatible data URIs when Cloudinary is not configured', async () => {
    const storage = createPhotoStorage({});
    const pngBuffer = createSamplePngBuffer(320, 320);
    const saved = await storage.uploadProfilePhoto({
      buffer: pngBuffer,
      mimeType: 'image/png',
      userId: 'user-free-tier',
    });

    assert.ok(saved.imageUrl.startsWith('data:image/png;base64,'));
    assert.ok(saved.providerAssetId.startsWith('neon-inline:'));
    await storage.deleteProfilePhoto(saved.providerAssetId);
  });
});
