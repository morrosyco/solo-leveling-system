export const RANKS = ["E", "D", "C", "B", "A", "S"];

export function calcBMI(weight, height) {
  const v = weight / ((height / 100) ** 2);
  return Math.round(v * 10) / 10;
}

export function bmiCategory(bmi) {
  if (bmi < 18.5) return { label: "Underweight", status: "DEFICIENT MASS DETECTED" };
  if (bmi < 25) return { label: "Normal", status: "OPTIMAL PARAMETERS CONFIRMED" };
  if (bmi < 30) return { label: "Overweight", status: "EXCESS MASS DETECTED" };
  return { label: "Obese", status: "CRITICAL EXCESS MASS DETECTED" };
}

export function splitFor(days) {
  const map = {
    2: "Full Body A / Full Body B",
    3: "Full Body A / Full Body B / Full Body C",
    4: "Upper / Lower / Upper / Lower",
    5: "Push / Pull / Legs / Upper / Lower",
    6: "Push / Pull / Legs / Push / Pull / Legs",
  };
  return map[days] || map[3];
}

export function rankForLevel(level) {
  if (level >= 40) return "S";
  if (level >= 25) return "A";
  if (level >= 15) return "B";
  if (level >= 10) return "C";
  if (level >= 5) return "D";
  return "E";
}

export const startLevel = (rank) => ({ E: 1, D: 5, C: 10, B: 15 }[rank] || 1);
export const xpNeeded = (level) => 100 + (level - 1) * 25;

export function todayKey() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function msToMidnight(now) {
  const d = new Date(now);
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return midnight.getTime() - d.getTime();
}

export function fmt(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

export function penaltyItems(level) {
  const reps = Math.min(100, 20 + level * 3);
  const km = Math.min(10, 1 + Math.floor(level / 5));
  return [`${reps} Push-Ups`, `${reps} Sit-Ups`, `${reps} Squats`, `${km} km Run`];
}
