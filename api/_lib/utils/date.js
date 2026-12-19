/**
 * Strictly parses an ISO date string (YYYY-MM-DD) without JS Date rollover.
 * Returns { year, month, day, iso } or null if invalid.
 */
export function parseStrictIsoDate(input) {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day, iso: trimmed };
}

/**
 * Calculates exact age in full years on the server using UTC calendar dates.
 */
export function calculateAgeYears(parsedDob, now = new Date()) {
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const currentDay = now.getUTCDate();

  let age = currentYear - parsedDob.year;
  if (
    currentMonth < parsedDob.month ||
    (currentMonth === parsedDob.month && currentDay < parsedDob.day)
  ) {
    age -= 1;
  }
  return age;
}

export function isFutureIsoDate(parsedDob, now = new Date()) {
  const dobUtc = Date.UTC(parsedDob.year, parsedDob.month - 1, parsedDob.day);
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return dobUtc > todayUtc;
}
