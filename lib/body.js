export const DAY = 86400000;
export const AUTO_DAYS = 7;
export const MANUAL_DAYS = 3;

export const BODY_GROUPS = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core"];
export const GROUP_LABEL = {
  Chest: "CHEST", Back: "BACK", Shoulders: "SHOULDERS", Arms: "ARMS", Legs: "LEGS & GLUTES", Core: "CORE & ABS",
};

// grey -> yellow -> green -> purple -> crimson
export const TIERS = [
  { name: "DORMANT", color: "#9ca3af" },
  { name: "AWAKENED", color: "#facc15" },
  { name: "DEVELOPING", color: "#22c55e" },
  { name: "ADVANCED", color: "#a855f7" },
  { name: "ELITE", color: "#dc143c" },
];

export const GATES = [
  null,
  { sessionsAll: 2, setsAll: 6, sessions28: 0 },
  { sessionsAll: 8, setsAll: 30, sessions28: 4 },
  { sessionsAll: 20, setsAll: 80, sessions28: 8 },
  { sessionsAll: 45, setsAll: 180, sessions28: 12 },
];

export const OVER0 = { sets: 0, reps: 0 };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function muscleStats(log, totals, group, nowMs) {
  const all = (log || []).filter((x) => x.group === group);
  const r28 = all.filter((x) => x.t >= nowMs - 28 * DAY);
  const r14 = all.filter((x) => x.t >= nowMs - 14 * DAY);
  const p14 = all.filter((x) => x.t < nowMs - 14 * DAY && x.t >= nowMs - 28 * DAY);
  const sum = (a) => a.reduce((t, x) => t + (Number(x.sets) || 0), 0);
  const days = (a) => new Set(a.map((x) => x.day)).size;
  const last = all.length ? Math.max(...all.map((x) => x.t)) : null;
  const tot = (totals && totals[group]) || { sets: 0, sessions: 0 };
  const fb = r28.map((x) => x.fb || "good");
  const reps = all.map((x) => parseInt(x.reps) || 0).filter((n) => n > 0);
  return {
    sessionsAll: tot.sessions || 0,
    setsAll: tot.sets || 0,
    sessions28: days(r28),
    sets28: sum(r28),
    sets14: sum(r14),
    setsPrev14: sum(p14),
    daysSinceLast: last === null ? null : Math.floor((nowMs - last) / DAY),
    avgReps: reps.length ? Math.round(reps.reduce((a, b) => a + b, 0) / reps.length) : 0,
    easy: fb.filter((f) => f === "easy").length,
    hard: fb.filter((f) => f === "hard").length,
    fbTotal: fb.length,
  };
}

export function gateTier(st) {
  let t = 0;
  for (let i = 1; i < GATES.length; i++) {
    const g = GATES[i];
    if (st.sessionsAll >= g.sessionsAll && st.setsAll >= g.setsAll && st.sessions28 >= g.sessions28) t = i;
    else break;
  }
  return t;
}

export function analysisState(st, nowMs) {
  const at = st.analysisAt || nowMs;
  const log = st.log || [];
  const fresh = log.filter((x) => x.t > at);
  const newDays = new Set(fresh.map((x) => x.day)).size;
  const decay = BODY_GROUPS.some((g) => {
    const tier = (st.body && st.body[g] && st.body[g].tier) || 0;
    if (!tier) return false;
    const m = muscleStats(log, st.totals || {}, g, nowMs);
    return m.daysSinceLast !== null && m.daysSinceLast >= 21;
  });
  const since = nowMs - at;
  return {
    newDays,
    decay,
    autoDue: since >= AUTO_DAYS * DAY && (newDays >= 2 || decay),
    manualOk: since >= MANUAL_DAYS * DAY && (newDays >= 1 || decay),
    daysToAuto: Math.max(0, Math.ceil((AUTO_DAYS * DAY - since) / DAY)),
    daysToManual: Math.max(0, Math.ceil((MANUAL_DAYS * DAY - since) / DAY)),
  };
}

/* ---------- Safety rules the AI can never break ---------- */
export function finalTier(cur, st, proposed) {
  const gate = gateTier(st);
  let t = clamp(Number.isInteger(proposed) ? proposed : cur, cur - 1, cur + 1);
  if (t > cur) t = gate > cur ? cur + 1 : cur;
  if (t < cur) {
    const inactive = st.daysSinceLast !== null && st.daysSinceLast >= 21;
    if (!(inactive && gate < cur)) t = cur;
  }
  if (st.setsAll === 0) t = 0;
  return clamp(t, 0, 4);
}

export function fallbackProposal(cur, st) {
  const gate = gateTier(st);
  if (st.setsAll === 0) return 0;
  if (gate > cur) return cur + 1;
  if (gate < cur && st.daysSinceLast !== null && st.daysSinceLast >= 21) return cur - 1;
  return cur;
}

export function fallbackVerdict(cur, t, st) {
  if (st.setsAll === 0) return "NO DATA. THIS MUSCLE HAS NOT BEEN TRAINED.";
  if (t > cur) return "EVOLUTION CONFIRMED. CONSISTENT TRAINING DETECTED.";
  if (t < cur) return "REGRESSION DETECTED. PROLONGED INACTIVITY.";
  return "PROGRESS RECORDED. KEEP TRAINING TO EVOLVE.";
}

// Progressive overload: at most 1 set / 2 reps of change per analysis, and only with enough feedback data.
export function clampOverload(cur, prop, st) {
  const c = cur || OVER0;
  if (!prop || st.fbTotal < 3) return c;
  const s = Math.round(Number(prop.sets));
  const r = Math.round(Number(prop.reps));
  return {
    sets: Number.isFinite(s) ? clamp(s, Math.max(-1, c.sets - 1), Math.min(2, c.sets + 1)) : c.sets,
    reps: Number.isFinite(r) ? clamp(r, Math.max(-2, c.reps - 2), Math.min(6, c.reps + 2)) : c.reps,
  };
}

export function fallbackOverload(cur, st) {
  const c = cur || OVER0;
  if (st.fbTotal < 3) return c;
  const e = st.easy / st.fbTotal;
  const h = st.hard / st.fbTotal;
  let { sets, reps } = c;
  if (e >= 0.6) {
    if (reps < 4) reps += 2;
    else { sets += 1; reps = 0; }
  } else if (h >= 0.5) {
    if (reps > 0) reps -= 2;
    else sets -= 1;
  }
  return { sets: clamp(sets, -1, 2), reps: clamp(reps, -2, 6) };
}

// Full analysis without the AI (used by the server backup and by offline mode).
export function localAnalysis(muscles) {
  const out = {};
  const over = {};
  let ups = 0;
  for (const g of BODY_GROUPS) {
    const st = muscles[g];
    const cur = st.tier || 0;
    const t = finalTier(cur, st, fallbackProposal(cur, st));
    if (t > cur) ups++;
    out[g] = { tier: t, verdict: fallbackVerdict(cur, t, st) };
    over[g] = fallbackOverload(st.overload, st);
  }
  return {
    muscles: out,
    overload: over,
    summary: ups
      ? `PHYSIQUE ANALYSIS COMPLETE. EVOLUTION DETECTED IN ${ups} MUSCLE GROUP(S). CONTINUE.`
      : "PHYSIQUE ANALYSIS COMPLETE. NO EVOLUTION DETECTED. EFFORT MUST INCREASE.",
    source: "offline",
  };
}
