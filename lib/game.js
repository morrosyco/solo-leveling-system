export const RANKS = ["E", "D", "C", "B", "A", "S"];
export const RANK_LEVELS = [1, 10, 20, 35, 50, 75];

const num = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function rankForLevel(level) {
  const lv = Math.max(1, num(level, 1));
  let idx = 0;
  RANK_LEVELS.forEach((req, i) => {
    if (lv >= req) idx = i;
  });
  return RANKS[idx];
}

export function nextRank(level) {
  const lv = Math.max(1, num(level, 1));
  const idx = RANK_LEVELS.findIndex((req) => req > lv);
  return idx === -1 ? null : { rank: RANKS[idx], at: RANK_LEVELS[idx] };
}

export const xpNeeded = (level) => 100 + (Math.max(1, num(level, 1)) - 1) * 15;

export function calcBMI(weight, height) {
  const w = num(weight, 0);
  const h = num(height, 0);
  if (w <= 0 || h <= 0) return 0;
  const bmi = w / (h / 100) ** 2;
  return Number.isFinite(bmi) ? Math.round(bmi * 10) / 10 : 0;
}

export function bmiCategory(bmi) {
  const v = num(bmi, 0);
  if (v <= 0) return { label: "Unavailable", status: "INSUFFICIENT BODY DATA" };
  if (v < 18.5) return { label: "Underweight", status: "DEFICIENT MASS DETECTED" };
  if (v < 25) return { label: "Normal", status: "OPTIMAL PARAMETERS CONFIRMED" };
  if (v < 30) return { label: "Overweight", status: "EXCESS MASS DETECTED" };
  return { label: "Obese", status: "CRITICAL EXCESS MASS DETECTED" };
}

export function activityFactor(days) {
  const d = Math.min(7, Math.max(0, Math.round(num(days, 3))));
  if (d <= 1) return 1.2;
  if (d <= 3) return 1.375;
  if (d <= 5) return 1.55;
  return 1.725;
}

export function calculateBMR({ weight, height, age, gender }) {
  const w = num(weight, 0);
  const h = num(height, 0);
  const a = num(age, 0);
  if (w <= 0 || h <= 0 || a < 13 || a > 100) return 0;
  const base = 10 * w + 6.25 * h - 5 * a;
  const g = String(gender || "").toLowerCase();
  if (g === "male" || g === "man") return Math.max(0, Math.round(base + 5));
  if (g === "female" || g === "woman") return Math.max(0, Math.round(base - 161));
  return 0;
}

export function calculateTDEE(profile = {}) {
  const bmr = calculateBMR(profile);
  if (!bmr) return 0;
  return Math.round(bmr * activityFactor(profile.days));
}

export function calculateNutrition(profile = {}) {
  const weight = num(profile.weight, 0);
  const goal = String(profile.goal || "Fat Loss");
  const isFemale = ["female", "woman"].includes(String(profile.gender || "").toLowerCase());
  const bmr = calculateBMR(profile);
  const activity = activityFactor(profile.days);
  const tdee = bmr > 0 ? Math.round(bmr * activity) : 0;

  let calories = 0;
  if (tdee > 0) {
    if (goal === "Fat Loss") calories = Math.max(isFemale ? 1200 : 1500, tdee - 500);
    else if (goal === "Muscle Gain") calories = tdee + 300;
    else calories = tdee;
  }

  const protein = weight > 0 ? Math.round(weight * (goal === "Muscle Gain" ? 2 : 1.6)) : 0;
  const fats = calories > 0 ? Math.round((calories * 0.25) / 9) : 0;
  const carbs = calories > 0 ? Math.max(0, Math.round((calories - protein * 4 - fats * 9) / 4)) : 0;

  return {
    bmr,
    tdee,
    activityFactor: activity,
    calories,
    target: calories,
    protein,
    carbs,
    fats,
    valid: bmr > 0 && tdee > 0,
  };
}

export function splitFor(days) {
  const map = {
    2: "Full Body A / Full Body B",
    3: "Full Body A / Full Body B / Full Body C",
    4: "Upper / Lower / Upper / Lower",
    5: "Push / Pull / Legs / Upper / Lower",
    6: "Push / Pull / Legs / Push / Pull / Legs",
  };
  return map[Math.round(num(days, 3))] || map[3];
}

export function todayKey() {
  const d = new Date();
  const pad = (v) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function msToMidnight(now) {
  const d = new Date(num(now, Date.now()));
  if (Number.isNaN(d.getTime())) return 0;
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return Math.max(0, midnight.getTime() - d.getTime());
}

export function fmt(ms) {
  const total = Math.floor(Math.max(0, num(ms, 0)) / 1000);
  const pad = (v) => String(v).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

export function penaltyItems(level) {
  const lv = Math.max(1, num(level, 1));
  const reps = Math.min(100, 20 + lv * 3);
  const km = Math.min(10, 1 + Math.floor(lv / 5));
  return [`${reps} Push-Ups`, `${reps} Sit-Ups`, `${reps} Squats`, `${km} km Run`];
}
