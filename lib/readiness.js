const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function bump(reps, d) {
  if (!d) return reps;
  const m = String(reps).match(/^(\d+)\s*(.*)$/);
  if (!m) return reps;
  let n = Number(m[1]);
  const unit = m[2];
  if (/sec/i.test(unit)) n += d * 5;
  else if (/min/i.test(unit)) n += Math.round(d / 2);
  else n += d;
  n = Math.max(1, n);
  return unit ? `${n} ${unit}` : String(n);
}

export function applyMod(it, mod) {
  if (!mod || (!mod.sets && !mod.reps)) return it;
  return { ...it, sets: clamp(it.sets + (mod.sets || 0), 1, 6), reps: bump(it.reps, mod.reps || 0) };
}

// sleep 1-5 (5 best), soreness 1-5 (5 worst), energy 1-5 (5 best)
export function readiness(sleep, soreness, energy) {
  const avg = (sleep + energy + (6 - soreness)) / 3;
  const score = Math.round(((avg - 1) / 4) * 100);
  if (avg >= 4.3) return { score, label: "PEAK", mod: { sets: 1, reps: 0 }, msg: "PEAK READINESS DETECTED. TRAINING INTENSITY RAISED." };
  if (avg >= 3.3) return { score, label: "OPTIMAL", mod: { sets: 0, reps: 0 }, msg: "OPTIMAL CONDITION. STANDARD INTENSITY." };
  if (avg >= 2.4) return { score, label: "REDUCED", mod: { sets: 0, reps: -2 }, msg: "FATIGUE DETECTED. TRAINING INTENSITY REDUCED." };
  return { score, label: "RECOVERY", mod: { sets: -1, reps: -3 }, msg: "CRITICAL FATIGUE. RECOVERY MODE ENGAGED. LIGHT VOLUME ONLY." };
}
