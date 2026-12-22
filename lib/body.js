export const DAY = 86400000;
export const AUTO_DAYS = 7;   // automatic AI analysis every 7 days
export const MANUAL_DAYS = 3; // manual analysis allowed every 3 days

export const BODY_GROUPS = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core"];
export const GROUP_LABEL = {
  Chest: "CHEST",
  Back: "BACK",
  Shoulders: "SHOULDERS",
  Arms: "ARMS",
  Legs: "LEGS & GLUTES",
  Core: "CORE & ABS",
};

// grey -> yellow -> green -> purple -> crimson
export const TIERS = [
  { name: "DORMANT", color: "#9ca3af" },
  { name: "AWAKENED", color: "#facc15" },
  { name: "DEVELOPING", color: "#22c55e" },
  { name: "ADVANCED", color: "#a855f7" },
  { name: "ELITE", color: "#dc143c" },
];

// Minimum proof of work needed to REACH each tier (index = tier). The AI can never skip these.
export const GATES = [
  null,
  { sessionsAll: 2, setsAll: 6, sessions28: 0 },
  { sessionsAll: 8, setsAll: 30, sessions28: 4 },
  { sessionsAll: 20, setsAll: 80, sessions28: 8 },
  { sessionsAll: 45, setsAll: 180, sessions28: 12 },
];

// Training statistics of one muscle group, computed from the workout log.
export function muscleStats(log, totals, group, nowMs) {
  const all = (log || []).filter((x) => x.group === group);
  const r28 = all.filter((x) => x.t >= nowMs - 28 * DAY);
  const r14 = all.filter((x) => x.t >= nowMs - 14 * DAY);
  const p14 = all.filter((x) => x.t < nowMs - 14 * DAY && x.t >= nowMs - 28 * DAY);
  const sum = (arr) => arr.reduce((a, x) => a + (Number(x.sets) || 0), 0);
  const days = (arr) => new Set(arr.map((x) => x.day)).size;
  const last = all.length ? Math.max(...all.map((x) => x.t)) : null;
  const tot = (totals && totals[group]) || { sets: 0, sessions: 0 };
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
  };
}

// Highest tier the player's training data can justify.
export function gateTier(st) {
  let t = 0;
  for (let i = 1; i < GATES.length; i++) {
    const g = GATES[i];
    if (st.sessionsAll >= g.sessionsAll && st.setsAll >= g.setsAll && st.sessions28 >= g.sessions28) t = i;
    else break;
  }
  return t;
}

// When may the System analyse the body?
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
