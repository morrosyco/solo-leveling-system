export const MUSCLES = [
  "Chest",
  "Back",
  "Legs",
  "Shoulders",
  "Core",
  "Cardio",
];

export const LIBRARY = {
  home: {
    Chest: [
      "Push-Ups",
      "Wide Push-Ups",
      "Diamond Push-Ups",
      "Decline Push-Ups",
      "Resistance Band Chest Press",
    ],
    Back: [
      "Superman Hold",
      "Resistance Band Rows",
      "Towel Rows",
      "Pull-Ups (Doorway Bar)",
      "Reverse Snow Angels",
    ],
    Legs: [
      "Bodyweight Squats",
      "Lunges",
      "Bulgarian Split Squats",
      "Glute Bridges",
      "Wall Sit",
      "Jump Squats",
      "Calf Raises",
    ],
    Shoulders: [
      "Pike Push-Ups",
      "Shoulder Taps",
      "Resistance Band Lateral Raises",
      "Wall Handstand Hold",
      "Arm Circles",
    ],
    Core: [
      "Plank",
      "Crunches",
      "Leg Raises",
      "Russian Twists",
      "Mountain Climbers",
      "Bicycle Crunches",
    ],
    Cardio: [
      "Jumping Jacks",
      "Burpees",
      "High Knees",
      "Jump Rope",
      "Outdoor Run",
      "Shadow Boxing",
    ],
  },
  gym: {
    Chest: [
      "Barbell Bench Press",
      "Incline Dumbbell Press",
      "Cable Fly",
      "Chest Dips",
      "Machine Chest Press",
    ],
    Back: [
      "Pull-Ups",
      "Lat Pulldown",
      "Barbell Row",
      "Seated Cable Row",
      "Deadlift",
      "Dumbbell Row",
    ],
    Legs: [
      "Barbell Squat",
      "Leg Press",
      "Romanian Deadlift",
      "Walking Lunges",
      "Leg Extension",
      "Leg Curl",
      "Standing Calf Raises",
    ],
    Shoulders: [
      "Overhead Press",
      "Dumbbell Lateral Raises",
      "Face Pulls",
      "Arnold Press",
      "Rear Delt Fly",
    ],
    Core: [
      "Cable Crunch",
      "Hanging Leg Raise",
      "Plank",
      "Ab Wheel Rollout",
      "Russian Twists",
    ],
    Cardio: [
      "Treadmill Run",
      "Rowing Machine",
      "Stationary Bike",
      "Stair Climber",
      "Elliptical",
      "Jump Rope",
    ],
  },
};

function normalizeEnv(env) {
  if (env && typeof env === "object") {
    return String(env.env || "home").toLowerCase() === "gym" ? "gym" : "home";
  }
  return String(env || "home").toLowerCase() === "gym" ? "gym" : "home";
}

function normalizeMuscleKey(muscle) {
  const m = String(muscle || "").toLowerCase();
  if (m.includes("leg") || m.includes("glute")) return "Legs";
  if (m.includes("core") || m.includes("ab")) return "Core";
  if (m.includes("chest") || m.includes("pec")) return "Chest";
  if (m.includes("back") || m.includes("lat")) return "Back";
  if (m.includes("shoulder") || m.includes("delt")) return "Shoulders";
  if (m.includes("cardio")) return "Cardio";
  return null;
}

export function allowedList(env, banned = [], exclude = []) {
  const envKey = normalizeEnv(env);
  const blocked = new Set(
    [
      ...(Array.isArray(banned) ? banned : []),
      ...(Array.isArray(exclude) ? exclude : [exclude]),
    ]
      .filter(Boolean)
      .map((x) => String(x).toLowerCase())
  );

  const lib = LIBRARY[envKey] || LIBRARY.home;
  const out = [];

  for (const muscle of MUSCLES) {
    for (const name of lib[muscle]) {
      if (!blocked.has(name.toLowerCase())) {
        out.push({ name, muscle });
      }
    }
  }
  return out;
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function prescription(name, muscle, conditioning, goal = "Muscle Gain") {
  const isHold = /plank|hold|wall sit/i.test(name);
  const isCardio = muscle === "Cardio";
  const isBeginner = conditioning === "Beginner";

  if (isCardio) {
    return {
      sets: 1,
      reps: isBeginner ? "5 min" : conditioning === "Athletic" ? "15 min" : "10 min",
      rpe: 5,
      tempo: "Steady",
      restSeconds: 60,
    };
  }
  if (isHold) {
    return {
      sets: isBeginner ? 2 : conditioning === "Athletic" ? 4 : 3,
      reps: isBeginner ? "20 sec" : conditioning === "Athletic" ? "60 sec" : "40 sec",
      rpe: isBeginner ? 6 : 8,
      tempo: "Controlled hold",
      restSeconds: 60,
    };
  }
  const sets = isBeginner ? 2 : conditioning === "Athletic" ? 4 : 3;
  const reps =
    goal === "Fat Loss"
      ? isBeginner ? "10–12" : "12–15"
      : isBeginner ? "8–10" : "6–12";
  const compound = /squat|deadlift|bench press|pull-up|row|lunges|overhead press|leg press/i.test(name);

  return {
    sets,
    reps,
    rpe: isBeginner ? 7 : 8,
    tempo: compound ? "2-0-1" : "2-1-2",
    restSeconds: compound ? 120 : 90,
  };
}

export function makeItem(
  e,
  conditioning,
  xp = 30,
  tip = "Execute with controlled form. The System is watching.",
  goal = "Muscle Gain"
) {
  const p = prescription(e.name, e.muscle, conditioning, goal);
  return {
    id: Math.random().toString(36).slice(2, 10),
    name: e.name,
    muscle: e.muscle,
    sets: p.sets,
    reps: p.reps,
    rpe: p.rpe,
    tempo: p.tempo,
    restSeconds: p.restSeconds,
    xp,
    tip,
  };
}

const PLANS = {
  "Fat Loss": [
    ["Legs", "Cardio", "Core", "Chest"],
    ["Back", "Cardio", "Legs", "Shoulders"],
  ],
  "Muscle Gain": [
    ["Chest", "Shoulders", "Core", "Legs"],
    ["Back", "Legs", "Core", "Shoulders"],
  ],
  "Endurance/Stamina": [
    ["Cardio", "Legs", "Core", "Back"],
    ["Cardio", "Chest", "Core", "Legs"],
  ],
};

export function fallbackQuest(profile, banned = []) {
  const goal = profile?.goal || "Fat Loss";
  const plans = PLANS[goal] || PLANS["Fat Loss"];
  const day = Math.floor(Date.now() / 86400000);
  const groups = plans[day % plans.length];
  const chosen = [];

  for (const muscle of groups) {
    const pool = allowedList(profile?.env, banned, chosen.map((item) => item.name))
      .filter((exercise) => exercise.muscle === muscle);
    if (pool.length) chosen.push(pick(pool));
  }

  while (chosen.length < 4) {
    const pool = allowedList(profile?.env, banned, chosen.map((item) => item.name));
    if (!pool.length) break;
    chosen.push(pick(pool));
  }

  return chosen.map((exercise) =>
    makeItem(exercise, profile?.conditioning, 30, undefined, goal)
  );
}

export function fallbackReplacement(profile, banned = [], exclude = [], target) {
  const targetObj = typeof target === "object" && target ? target : { name: "", muscle: target, xp: 30 };
  const muscleKey = normalizeMuscleKey(targetObj.muscle);
  const pool = allowedList(profile?.env, banned, [
    ...(Array.isArray(exclude) ? exclude : [exclude]),
    targetObj.name,
  ]).filter((exercise) => (!muscleKey ? true : exercise.muscle === muscleKey));

  if (!pool.length) return null;
  return makeItem(
    pick(pool),
    profile?.conditioning,
    targetObj.xp || 30,
    undefined,
    profile?.goal || "Muscle Gain"
  );
}
