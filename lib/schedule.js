export const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const DEFAULTS = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 4, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
export const defaultSchedule = (days) => DEFAULTS[days] || DEFAULTS[3];

export function scheduleOf(profile) {
  return profile && Array.isArray(profile.schedule) && profile.schedule.length
    ? profile.schedule
    : defaultSchedule(profile ? profile.days : 3);
}

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseDay(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(key, n) {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export const isTrainingDay = (profile, key) => scheduleOf(profile).includes(parseDay(key).getDay());

export function weekKey(key) {
  const d = parseDay(key);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d);
}

// Consecutive scheduled training days completed. Rest days never break the streak.
export function computeStreak(doneDays, profile, today) {
  const done = new Set(doneDays);
  let streak = 0;
  let k = today;
  for (let i = 0; i < 400; i++) {
    if (done.has(k)) streak++;
    else if (isTrainingDay(profile, k) && k !== today) break;
    k = addDays(k, -1);
  }
  return streak;
}

// Scheduled training days skipped between fromKey (inclusive) and toKey (exclusive)
export function missedDays(profile, doneDays, fromKey, toKey) {
  const done = new Set(doneDays);
  const out = [];
  let k = fromKey;
  for (let i = 0; i < 60 && k < toKey; i++) {
    if (isTrainingDay(profile, k) && !done.has(k)) out.push(k);
    k = addDays(k, 1);
  }
  return out;
}

export const missedTraining = (profile, doneDays, fromKey, toKey) => missedDays(profile, doneDays, fromKey, toKey).length > 0;
