import { isTrainingDay } from "./schedule";

const hash = (str) => {
  let h = 2166136261;
  for (const c of str) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

const EMERGENCY = [
  { name: "Bodyweight Squats", n: 50, min: 10, avoid: ["Knee", "Hip", "Ankle"] },
  { name: "Push-Ups", n: 40, min: 10, avoid: ["Wrist", "Shoulder", "Elbow"] },
  { name: "Sit-Ups", n: 50, min: 10, avoid: ["Neck", "Lower Back"] },
  { name: "Jumping Jacks", n: 100, min: 8, avoid: ["Knee", "Ankle"] },
  { name: "Glute Bridges", n: 60, min: 10, avoid: ["Hip", "Lower Back"] },
];

const HIDDEN = [
  { name: "Plank Hold", n: 90, unit: "sec", avoid: ["Wrist", "Shoulder"] },
  { name: "Wall Sit", n: 75, unit: "sec", avoid: ["Knee"] },
  { name: "Dead Bug", n: 40, unit: "reps", avoid: ["Neck"] },
  { name: "Mountain Climbers", n: 60, unit: "reps", avoid: ["Wrist", "Knee"] },
];

export const EVENT_REWARD = { emergency: { xp: 60, gold: 40 }, hidden: { xp: 80, gold: 60 } };

// Same day = same event (no server needed). Only on training days.
export function eventFor(day, profile) {
  const none = { day, type: "none" };
  if (!isTrainingDay(profile, day)) return none;
  const h = hash(day + profile.name);
  const r = h % 100;
  const mult = { Beginner: 0.6, Casual: 1, Athletic: 1.4 }[profile.conditioning] || 1;
  const inj = profile.injuries || [];
  const pickFrom = (arr) => {
    const safe = arr.filter((t) => !t.avoid.some((a) => inj.includes(a)));
    return safe.length ? safe[Math.floor(h / 100) % safe.length] : null;
  };
  const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  if (r < 14) {
    const t = pickFrom(EMERGENCY);
    if (t) return { day, type: "emergency", name: t.name, n: round5(t.n * mult), min: t.min, done: false };
  }
  if (r < 28) return { day, type: "double" };
  if (r < 42) {
    const t = pickFrom(HIDDEN);
    if (t) return { day, type: "hidden", name: t.name, n: round5(t.n * mult), unit: t.unit, done: false, revealed: false };
  }
  return none;
}
