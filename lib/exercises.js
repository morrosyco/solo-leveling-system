export const FULL = "Full Body";
export const MUSCLES = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio"];

export const FOCUS_LIST = [
  { id: "Chest", label: "Chest", sub: "Pecs" },
  { id: "Back", label: "Back", sub: "Lats & Traps" },
  { id: "Shoulders", label: "Shoulders", sub: "Delts" },
  { id: "Arms", label: "Arms", sub: "Biceps & Triceps" },
  { id: "Legs", label: "Legs & Glutes", sub: "Quads, Hams, Glutes" },
  { id: "Core", label: "Core & Abs", sub: "Abs & Obliques" },
];

export const INJURY_LIST = ["Shoulder", "Elbow", "Wrist", "Lower Back", "Neck", "Hip", "Knee", "Ankle"];

// Each group is ordered heavy compound first, isolation / burnout last.
export const LIBRARY = {
  home: {
    Chest: ["Push-Ups", "Decline Push-Ups", "Incline Push-Ups", "Wide Push-Ups", "Diamond Push-Ups", "Resistance Band Chest Press", "Resistance Band Chest Fly"],
    Back: ["Pull-Ups (Doorway Bar)", "Resistance Band Rows", "Towel Rows", "Superman Hold", "Reverse Snow Angels", "Resistance Band Pull-Aparts"],
    Legs: ["Bodyweight Squats", "Bulgarian Split Squats", "Lunges", "Single-Leg Romanian Deadlift", "Glute Bridges", "Jump Squats", "Wall Sit", "Calf Raises"],
    Shoulders: ["Pike Push-Ups", "Wall Handstand Hold", "Resistance Band Lateral Raises", "Resistance Band Face Pulls", "Shoulder Taps", "Arm Circles"],
    Arms: ["Chin-Ups (Doorway Bar)", "Close-Grip Push-Ups", "Bench Dips (Chair)", "Resistance Band Curls", "Backpack Hammer Curls", "Resistance Band Triceps Extensions"],
    Core: ["Plank", "Leg Raises", "Mountain Climbers", "Bicycle Crunches", "Dead Bug", "Russian Twists", "Crunches"],
    Cardio: ["Burpees", "Jumping Jacks", "High Knees", "Jump Rope", "Outdoor Run", "Shadow Boxing"],
  },
  gym: {
    Chest: ["Barbell Bench Press", "Incline Dumbbell Press", "Decline Dumbbell Press", "Machine Chest Press", "Chest Dips", "Cable Fly", "Pec Deck Fly"],
    Back: ["Pull-Ups", "Barbell Row", "Lat Pulldown", "Seated Cable Row", "Dumbbell Row", "Deadlift", "Straight-Arm Pulldown"],
    Legs: ["Barbell Squat", "Romanian Deadlift", "Leg Press", "Walking Lunges", "Hip Thrust", "Leg Curl", "Leg Extension", "Standing Calf Raises"],
    Shoulders: ["Overhead Press", "Arnold Press", "Dumbbell Lateral Raises", "Cable Lateral Raises", "Face Pulls", "Rear Delt Fly"],
    Arms: ["Close-Grip Bench Press", "Barbell Curl", "Skull Crushers", "Incline Dumbbell Curl", "Cable Triceps Pushdown", "Hammer Curls", "Overhead Triceps Extension"],
    Core: ["Hanging Leg Raise", "Ab Wheel Rollout", "Cable Crunch", "Plank", "Russian Twists"],
    Cardio: ["Treadmill Run", "Rowing Machine", "Stationary Bike", "Stair Climber", "Elliptical", "Jump Rope"],
  },
};

const INJURY_RULES = {
  Shoulder: /overhead|arnold|pike|handstand|dips|shoulder taps|lateral raise|rear delt|decline|bench press/i,
  Elbow: /dips|diamond|close-grip|curl|extension|pushdown|skull|chin-up|pull-ups/i,
  Wrist: /push-ups|plank|mountain|burpee|handstand|shoulder taps|dips|pike|skull|barbell curl|ab wheel/i,
  "Lower Back": /deadlift|romanian|barbell row|superman|barbell squat|ab wheel|russian|hip thrust/i,
  Neck: /handstand|crunch|overhead|bicycle|superman|snow angel/i,
  Hip: /lunge|split squat|bulgarian|leg raise|hanging|russian|jump|hip thrust|glute bridge|romanian/i,
  Knee: /squat|lunge|jump|burpee|high knees|rope|leg extension|leg press|wall sit|run|stair|elliptical|bike|treadmill|bulgarian/i,
  Ankle: /jump|burpee|run|rope|high knees|calf|stair|mountain|lunge|treadmill|elliptical/i,
};

export function injuryBlocked(env, injuries = []) {
  const lib = LIBRARY[env] || LIBRARY.home;
  const out = [];
  for (const area of injuries) {
    const re = INJURY_RULES[area];
    if (!re) continue;
    for (const m of MUSCLES) for (const n of lib[m]) if (re.test(n)) out.push(n);
  }
  return out;
}

export function allowedList(env, banned = [], exclude = [], injuries = []) {
  const blocked = new Set(
    [...banned, ...exclude, ...injuryBlocked(env, injuries)].map((x) => String(x).toLowerCase())
  );
  const lib = LIBRARY[env] || LIBRARY.home;
  const out = [];
  for (const muscle of MUSCLES) {
    for (const name of lib[muscle]) {
      if (!blocked.has(name.toLowerCase())) out.push({ name, muscle });
    }
  }
  return out;
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Adds the progressive-overload offset to a rep string ("12", "40 sec", "10 min").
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

// Volume = conditioning + age + the weekly AI overload adjustment for that muscle.
function prescription(name, muscle, profile) {
  const c = profile.conditioning;
  let sets = { Beginner: 2, Casual: 3, Athletic: 4 }[c] || 2;
  const age = Number(profile.age) || 25;
  if (age >= 50) sets = Math.max(2, sets - 1);
  if (age < 18) sets = Math.min(3, sets);
  let reps;
  if (/plank|hold|wall sit/i.test(name)) reps = { Beginner: "20 sec", Casual: "40 sec", Athletic: "60 sec" }[c];
  else if (muscle === "Cardio") reps = { Beginner: "5 min", Casual: "10 min", Athletic: "15 min" }[c];
  else reps = { Beginner: "8", Casual: "12", Athletic: "15" }[c];
  const ov = (profile.overload && profile.overload[muscle]) || {};
  return { sets: clamp(sets + (ov.sets || 0), 1, 6), reps: bump(reps || "10", ov.reps || 0) };
}

export function makeItem(e, profile, xp = 30, tip = "Execute with controlled form. The System is watching.") {
  const p = prescription(e.name, e.muscle, profile);
  return { id: Math.random().toString(36).slice(2, 10), name: e.name, muscle: e.muscle, sets: p.sets, reps: p.reps, xp, tip };
}

const ADJ = {
  Chest: ["Shoulders", "Arms"], Back: ["Arms", "Core"], Shoulders: ["Chest", "Arms"],
  Arms: ["Chest", "Back", "Shoulders"], Legs: ["Core", "Cardio"], Core: ["Legs", "Cardio"],
};

export function planSlots(targets) {
  if (targets[0] === FULL) return [["Legs"], ["Chest", "Shoulders"], ["Back"], ["Core", "Cardio"]];
  const [A, B, C] = targets;
  if (targets.length === 1) return [[A], [A], [A], [A], [A]];
  if (targets.length === 2) return [[A], [A], [B], [B], [A, B]];
  return [[A], [B], [C], [A], [B]];
}

export function buildPlan(profile, banned, targets, picks = []) {
  const allowed = allowedList(profile.env, banned, [], profile.injuries);
  const used = new Set();
  const out = [];
  for (const groups of planSlots(targets)) {
    const p = picks.find((x) => !used.has(x.hit.name) && groups.includes(x.hit.muscle));
    if (p) { used.add(p.hit.name); out.push(p); continue; }
    const pool = allowed.filter((a) => groups.includes(a.muscle) && !used.has(a.name));
    if (pool.length) {
      const e = pick(pool);
      used.add(e.name);
      out.push({ hit: e, raw: {} });
    }
  }
  if (out.length < 4) {
    const related = targets[0] === FULL ? MUSCLES : targets.flatMap((t) => [t, ...(ADJ[t] || [])]);
    for (const g of [...related, ...MUSCLES]) {
      for (const a of allowed) {
        if (out.length >= 4) break;
        if (a.muscle === g && !used.has(a.name)) { used.add(a.name); out.push({ hit: a, raw: {} }); }
      }
      if (out.length >= 4) break;
    }
  }
  if (targets[0] !== FULL) {
    const lib = LIBRARY[profile.env] || LIBRARY.home;
    const key = (x) => {
      const gi = targets.indexOf(x.hit.muscle);
      return (gi === -1 ? 9 : gi) * 100 + lib[x.hit.muscle].indexOf(x.hit.name);
    };
    out.sort((a, b) => key(a) - key(b));
  }
  return out;
}

export function fallbackQuest(profile, banned, targets = [FULL]) {
  return buildPlan(profile, banned, targets).map(({ hit }) => makeItem(hit, profile, 30));
}

export function fallbackReplacement(profile, banned, exclude, target) {
  const pool = allowedList(profile.env, banned, [...exclude, target.name], profile.injuries).filter(
    (e) => e.muscle === target.muscle
  );
  if (!pool.length) return null;
  return makeItem(pick(pool), profile, target.xp);
}
