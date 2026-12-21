import { AppError } from '../utils/appError.js';

function normalizeCity(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function computeProximity(viewerCity, candidateCity) {
  const a = normalizeCity(viewerCity);
  const b = normalizeCity(candidateCity);
  if (!a || !b) {
    return {
      isSameCity: false,
      proximityScore: 0,
      distanceLabel: candidateCity || 'Nearby',
    };
  }
  if (a === b) {
    return {
      isSameCity: true,
      proximityScore: 100,
      distanceLabel: `${candidateCity} · Nearest match`,
    };
  }
  if (a.includes(b) || b.includes(a)) {
    return {
      isSameCity: false,
      proximityScore: 60,
      distanceLabel: `${candidateCity} · Nearby area`,
    };
  }
  return {
    isSameCity: false,
    proximityScore: 10,
    distanceLabel: candidateCity,
  };
}

function toPublicCandidate(candidate, viewerContext) {
  const viewerInterests = new Set(viewerContext.interestIds || []);
  const sharedInterests = (candidate.interests || []).filter((item) =>
    viewerInterests.has(item.id)
  );
  const preferredIntentions = new Set(
    viewerContext.preferences?.preferredIntentions || []
  );
  const visibleIntentions = candidate.showIntentionsOnProfile
    ? (candidate.intentions || [])
        .filter((item) => item.isVisible)
        .map(({ id, name, slug }) => ({ id, name, slug }))
    : [];

  const intentionOverlap = visibleIntentions.filter((item) =>
    preferredIntentions.has(item.slug)
  ).length;

  const proximity = computeProximity(viewerContext.city, candidate.city);
  const photoBonus = candidate.photos?.length > 0 ? 15 : 0;
  const matchScore =
    proximity.proximityScore +
    sharedInterests.length * 12 +
    intentionOverlap * 18 +
    photoBonus;

  return {
    userId: candidate.userId,
    fullName: candidate.fullName,
    age: candidate.age,
    gender: candidate.gender,
    city: candidate.city,
    distanceLabel: proximity.distanceLabel,
    isSameCity: proximity.isSameCity,
    bio: candidate.bio,
    photos: candidate.photos || [],
    interests: candidate.interests || [],
    sharedInterests,
    intentions: visibleIntentions,
    onlineStatusVisible: Boolean(candidate.showOnlineStatus),
    matched: Boolean(candidate.matched),
    likedAt: candidate.likedAt || null,
    matchScore,
  };
}

export function createDiscoverService({ discoverRepo }) {
  return {
    async getDiscoverFeed(viewerUserId) {
      const viewerContext = await discoverRepo.getViewerContext(viewerUserId);
      if (!viewerContext) {
        throw new AppError('User account not found.', 404, { code: 'USER_NOT_FOUND' });
      }

      const prefs = viewerContext.preferences;
      const preferredGenders = new Set(prefs.preferredGenders || ['everyone']);
      const matchAllGenders =
        preferredGenders.size === 0 || preferredGenders.has('everyone');

      const candidates = await discoverRepo.listEligibleCandidates(viewerUserId);

      const filtered = candidates
        .filter((candidate) => {
          if (candidate.age === null || candidate.age < 18) return false;
          if (candidate.age < prefs.minAge || candidate.age > prefs.maxAge) return false;
          if (!matchAllGenders && !preferredGenders.has(candidate.gender)) return false;
          return true;
        })
        .map((candidate) => toPublicCandidate(candidate, viewerContext))
        .sort((a, b) => b.matchScore - a.matchScore);

      return {
        preferences: prefs,
        viewerCity: viewerContext.city,
        candidates: filtered,
      };
    },

    async actOnCandidate(viewerUserId, { targetUserId, action }) {
      if (viewerUserId === targetUserId) {
        throw new AppError('You cannot like or remove yourself.', 400, {
          code: 'INVALID_TARGET_USER',
        });
      }

      const result = await discoverRepo.recordAction({
        actorUserId: viewerUserId,
        targetUserId,
        action,
      });

      if (!result) {
        throw new AppError('Profile not found.', 404, { code: 'PROFILE_NOT_FOUND' });
      }

      return result;
    },

    async listMatchesAndLikes(viewerUserId) {
      const viewerContext = await discoverRepo.getViewerContext(viewerUserId);
      if (!viewerContext) {
        throw new AppError('User account not found.', 404, { code: 'USER_NOT_FOUND' });
      }

      const rows = await discoverRepo.listMatchesAndLikes(viewerUserId);
      const items = rows.map((row) => toPublicCandidate(row, viewerContext));
      return {
        matches: items.filter((item) => item.matched),
        liked: items.filter((item) => !item.matched),
      };
    },

    async resetPassedProfiles(viewerUserId) {
      const resetCount = await discoverRepo.clearPassedActions(viewerUserId);
      return { resetCount };
    },
  };
}
