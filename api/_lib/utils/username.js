export const USERNAME_CHANGE_COOLDOWN_DAYS = 45;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;

export function normalizeUsername(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function formatUsernameHandle(username, fullName = '', email = '') {
  if (username) {
    const clean = normalizeUsername(username);
    if (clean) return `@${clean}`;
  }
  return `@${buildBaseUsernameSlug(fullName, email)}`;
}

export function buildBaseUsernameSlug(fullName, email = '') {
  let base = String(fullName || String(email).split('@')[0] || 'member')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (base.length < 3) {
    base = (base || 'user').padEnd(3, '0');
  }
  return base.slice(0, 24);
}

export function getUsernameChangeStatus(usernameChangedAt, nowMs = Date.now()) {
  if (!usernameChangedAt) {
    return {
      canChange: true,
      daysRemaining: 0,
      nextChangeAt: null,
    };
  }

  const lastMs = new Date(usernameChangedAt).getTime();
  if (Number.isNaN(lastMs)) {
    return {
      canChange: true,
      daysRemaining: 0,
      nextChangeAt: null,
    };
  }

  const cooldownMs = USERNAME_CHANGE_COOLDOWN_DAYS * MS_PER_DAY;
  const unlockMs = lastMs + cooldownMs;
  if (nowMs >= unlockMs) {
    return {
      canChange: true,
      daysRemaining: 0,
      nextChangeAt: null,
    };
  }

  const daysRemaining = Math.ceil((unlockMs - nowMs) / MS_PER_DAY);
  return {
    canChange: false,
    daysRemaining,
    nextChangeAt: new Date(unlockMs).toISOString(),
  };
}
