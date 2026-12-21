export const MUSCLES = ["Chest", "Back", "Legs", "Shoulders", "Core", "Cardio"];

export const LIBRARY = {
  home: {
    Chest: ["Push-Ups", "Wide Push-Ups", "Diamond Push-Ups", "Decline Push-Ups", "Resistance Band Chest Press"],
    Back: ["Superman Hold", "Resistance Band Rows", "Towel Rows", "Pull-Ups (Doorway Bar)", "Reverse Snow Angels"],
    Legs: ["Bodyweight Squats", "Lunges", "Bulgarian Split Squats", "Glute Bridges", "Wall Sit", "Jump Squats", "Calf Raises"],
    Shoulders: ["Pike Push-Ups", "Shoulder Taps", "Resistance Band Lateral Raises", "Wall Handstand Hold", "Arm Circles"],
    Core: ["Plank", "Crunches", "Leg Raises", "Russian Twists", "Mountain Climbers", "Bicycle Crunches"],
    Cardio: ["Jumping Jacks", "Burpees", "High Knees", "Jump Rope", "Outdoor Run", "Shadow Boxing"],
  },
  gym: {
    Chest: ["Barbell Bench Press", "Incline Dumbbell Press", "Cable Fly", "Chest Dips", "Machine Chest Press"],
    Back: ["Pull-Ups", "Lat Pulldown", "Barbell Row", "Seated Cable Row", "Deadlift", "Dumbbell Row"],
    Legs: ["Barbell Squat", "Leg Press", "Romanian Deadlift", "Walking Lunges", "Leg Extension", "Leg Curl", "Standing Calf Raises"],
    Shoulders: ["Overhead Press", "Dumbbell Lateral Raises", "Face Pulls", "Arnold Press", "Rear Delt Fly"],
    Core: ["Cable Crunch", "Hanging Leg Raise", "Plank", "Ab Wheel Rollout", "Russian Twists"],
    Cardio: ["Treadmill Run", "Rowing Machine", "Stationary Bike", "Stair Climber", "Elliptical", "Jump Rope"],
  },
};

// All exercises allowed for an environment, minus banned and excluded ones.
export function allowedList(env, banned = [], exclude = []) {
  const blocked = new Set([...banned, ...exclude].map((x) => String(x).toLowerCase()));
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

// Volume scales with the player's starting conditioning (Beginner / Casual / Athletic).
function prescription(name, muscle, conditioning) {
  const sets = { Beginner: 2, Casual: 3, Athletic: 4 }[conditioning] || 2;
  let reps;
  if (/plank|hold|wall sit/i.test(name)) reps = { Beginner: "20 sec", Casual: "40 sec", Athletic: "60 sec" }[conditioning];
  else if (muscle === "Cardio") reps = { Beginner: "5 min", Casual: "10 min", Athletic: "15 min" }[conditioning];
  else reps = { Beginner: "8", Casual: "12", Athletic: "15" }[conditioning];
  return { sets, reps: reps || "10" };
}

export function makeItem(e, conditioning, xp = 30, tip = "Execute with controlled form. The System is watching.") {
  const p = prescription(e.name, e.muscle, conditioning);
  return {
    id: Math.random().toString(36).slice(2, 10),
    name: e.name,
    muscle: e.muscle,
    sets: p.sets,
    reps: p.reps,
    xp,
    tip,
  };
}

const PLANS = {
  "Fat Loss": [["Legs", "Cardio", "Core", "Chest"], ["Back", "Cardio", "Legs", "Shoulders"]],
  "Muscle Gain": [["Chest", "Shoulders", "Core", "Legs"], ["Back", "Legs", "Core", "Shoulders"]],
  "Endurance/Stamina": [["Cardio", "Legs", "Core", "Back"], ["Cardio", "Chest", "Core", "Legs"]],
};

// Offline backup used when Gemini is unavailable.
export function fallbackQuest(profile, banned) {
  const plans = PLANS[profile.goal] || PLANS["Fat Loss"];
  const day = Math.floor(Date.now() / 86400000);
  const groups = plans[day % plans.length];
  const chosen = [];
  for (const g of groups) {
    const pool = allowedList(profile.env, banned, chosen.map((c) => c.name)).filter((e) => e.muscle === g);
    if (pool.length) chosen.push(pick(pool));
  }
  while (chosen.length < 4) {
    const pool = allowedList(profile.env, banned, chosen.map((c) => c.name));
    if (!pool.length) break;
    chosen.push(pick(pool));
  }
  return chosen.map((e) => makeItem(e, profile.conditioning));
}

// Same muscle group replacement, same XP.
export function fallbackReplacement(profile, banned, exclude, target) {
  const pool = allowedList(profile.env, banned, [...exclude, target.name]).filter(
    (e) => e.muscle === target.muscle
  );
  if (!pool.length) return null;
  return makeItem(pick(pool), profile.conditioning, target.xp);
}
