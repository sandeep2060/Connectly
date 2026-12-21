import { AppError } from '../utils/appError.js';

function normalizeCity(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function buildUsername(fullName, emailLocalPart, storedUsername) {
  if (storedUsername) {
    const clean = String(storedUsername).trim().replace(/^@+/, '').toLowerCase();
    if (clean) return `@${clean}`;
  }
  const base = String(fullName || emailLocalPart || 'member')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `@${base || 'connectly_member'}`;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }
  return prev[b.length];
}

function bigramSimilarity(a, b) {
  if (a.length < 2 || b.length < 2) return 0;
  const setA = new Set();
  for (let i = 0; i < a.length - 1; i += 1) setA.add(a.slice(i, i + 2));
  const setB = new Set();
  for (let i = 0; i < b.length - 1; i += 1) setB.add(b.slice(i, i + 2));

  let overlap = 0;
  for (const bg of setA) {
    if (setB.has(bg)) overlap += 1;
  }
  return (2 * overlap) / (setA.size + setB.size);
}

function isOrderedSubsequence(needle, haystack) {
  if (!needle || needle.length < 2 || needle.length > haystack.length) return false;
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j += 1) {
    if (needle[i] === haystack[j]) i += 1;
  }
  return i === needle.length;
}

function scoreNameMatch(rawQuery, candidate) {
  const cleanQuery = String(rawQuery || '').trim().toLowerCase();
  if (!cleanQuery) return null;

  const bareQuery = cleanQuery.replace(/^@+/, '').trim();
  const compactQuery = bareQuery.replace(/[^a-z0-9]/g, '');
  if (!compactQuery) return null;

  const fullNameLower = String(candidate.fullName || '').trim().toLowerCase();
  const usernameLower = String(candidate.username || '').toLowerCase();
  const usernameBare = usernameLower.replace(/^@+/, '');
  const emailHandle = String(candidate.emailLocalPart || '').toLowerCase();
  const nameTokens = fullNameLower.split(/[^a-z0-9]+/).filter(Boolean);
  const queryTokens = bareQuery.split(/[^a-z0-9]+/).filter(Boolean);

  // 1. Direct exact or prefix match on full name / @username
  if (
    fullNameLower === bareQuery ||
    usernameLower === cleanQuery ||
    usernameBare === bareQuery ||
    emailHandle === bareQuery
  ) {
    return { score: 100, matchType: 'exact' };
  }

  if (
    fullNameLower.startsWith(bareQuery) ||
    usernameBare.startsWith(compactQuery) ||
    nameTokens.some((tok) => tok.startsWith(bareQuery))
  ) {
    return { score: 85, matchType: 'direct' };
  }

  // 2. Substring match on full name, @username, or email handle
  if (
    fullNameLower.includes(bareQuery) ||
    usernameBare.includes(compactQuery) ||
    (emailHandle && emailHandle.includes(bareQuery))
  ) {
    return { score: 70, matchType: 'direct' };
  }

  // 3. Multi-word token prefix/substring overlap or fuzzy/related name match
  let bestRelatedScore = 0;
  const compareTargets = [...nameTokens, usernameBare.replace(/_/g, ''), emailHandle].filter(
    Boolean
  );

  for (const qTok of queryTokens.length > 0 ? queryTokens : [compactQuery]) {
    if (qTok.length < 2) continue;
    for (const target of compareTargets) {
      if (target.includes(qTok)) {
        bestRelatedScore = Math.max(bestRelatedScore, 62);
        continue;
      }

      const maxDist = qTok.length >= 4 ? 2 : 1;
      const prefixTarget = target.slice(0, Math.max(qTok.length, Math.min(target.length, qTok.length + 1)));
      const dist = levenshtein(qTok, prefixTarget);
      const fullDist = levenshtein(qTok, target);
      const minDist = Math.min(dist, fullDist);
      if (minDist <= maxDist) {
        bestRelatedScore = Math.max(bestRelatedScore, 55 - minDist * 8);
      }

      if (isOrderedSubsequence(qTok, target)) {
        bestRelatedScore = Math.max(bestRelatedScore, 48);
      }

      const sim = bigramSimilarity(qTok, target);
      if (sim >= 0.3) {
        bestRelatedScore = Math.max(bestRelatedScore, Math.round(35 + sim * 25));
      }
    }
  }

  if (bestRelatedScore > 0) {
    return { score: bestRelatedScore, matchType: 'related' };
  }

  return null;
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
    username: buildUsername(
      candidate.fullName,
      candidate.emailLocalPart,
      candidate.username
    ),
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
    viewerAction: candidate.viewerAction || null,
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

    async searchProfiles(viewerUserId, rawQuery) {
      const query = String(rawQuery || '').trim();
      if (!query) {
        return {
          query: '',
          directMatches: [],
          relatedMatches: [],
          results: [],
        };
      }

      const viewerContext = await discoverRepo.getViewerContext(viewerUserId);
      if (!viewerContext) {
        throw new AppError('User account not found.', 404, { code: 'USER_NOT_FOUND' });
      }

      const searchable = await discoverRepo.listSearchableProfiles(viewerUserId);
      const scored = [];

      for (const candidate of searchable) {
        if (candidate.age === null || candidate.age < 18) continue;
        const publicProfile = toPublicCandidate(candidate, viewerContext);
        const match = scoreNameMatch(query, {
          ...publicProfile,
          emailLocalPart: candidate.emailLocalPart,
        });
        if (!match) continue;

        scored.push({
          ...publicProfile,
          matchType: match.matchType,
          searchScore: match.score + (publicProfile.isSameCity ? 6 : 0),
        });
      }

      // If direct matches exist, also include other users who share the first token/prefix as related names
      scored.sort((a, b) => b.searchScore - a.searchScore || b.matchScore - a.matchScore);

      const directMatches = scored.filter((item) => item.matchType !== 'related');
      const relatedMatches = scored.filter((item) => item.matchType === 'related');

      // Also surface related-by-city or shared-first-letter profiles if relatedMatches is empty and directMatches has items
      if (relatedMatches.length === 0 && directMatches.length > 0) {
        const directIds = new Set(directMatches.map((d) => d.userId));
        const seedFirstWord = String(directMatches[0].fullName || '')
          .toLowerCase()
          .split(/\s+/)[0];
        const seedPrefix = seedFirstWord.slice(0, 2);

        for (const candidate of searchable) {
          if (directIds.has(candidate.userId)) continue;
          if (candidate.age === null || candidate.age < 18) continue;
          const lowerName = String(candidate.fullName || '').toLowerCase();
          if (
            seedPrefix.length >= 2 &&
            (lowerName.includes(seedPrefix) ||
              bigramSimilarity(seedFirstWord, lowerName.split(/\s+/)[0] || '') >= 0.35)
          ) {
            relatedMatches.push({
              ...toPublicCandidate(candidate, viewerContext),
              matchType: 'related',
              searchScore: 30,
            });
            if (relatedMatches.length >= 5) break;
          }
        }
      }

      return {
        query,
        directMatches,
        relatedMatches,
        results: [...directMatches, ...relatedMatches],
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
