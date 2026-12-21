import { NextResponse } from "next/server";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const FALLBACK_BY_MUSCLE = {
  Chest: [
    { name: "Flat Barbell / Floor Press", muscle: "Chest", sets: 4, reps: "6-10", xp: 20, rpe: 8, tempo: "3-1-1", restSeconds: 120, caloriesBurned: 95, tip: "Retract shoulder blades and drive evenly." },
    { name: "Incline Press", muscle: "Chest", sets: 3, reps: "8-12", xp: 18, rpe: 8, tempo: "3-0-1", restSeconds: 90, caloriesBurned: 80, tip: "Target upper clavicular fibers with controlled descent." },
    { name: "Chest Fly / Pec Deck", muscle: "Chest", sets: 3, reps: "12-15", xp: 15, rpe: 8, tempo: "3-1-1", restSeconds: 75, caloriesBurned: 65, tip: "Keep a soft elbow bend and squeeze at peak contraction." },
    { name: "Deficit Push-Up Burnout", muscle: "Chest", sets: 3, reps: "AMRAP (-1 RIR)", xp: 16, rpe: 9, tempo: "2-0-1", restSeconds: 60, caloriesBurned: 70, tip: "Maintain a rigid plank line through the final reps." },
  ],
  Back: [
    { name: "Weighted Row / Pendlay Row", muscle: "Back", sets: 4, reps: "6-10", xp: 20, rpe: 8, tempo: "2-1-1", restSeconds: 120, caloriesBurned: 95, tip: "Lead with elbows and avoid jerking the torso." },
    { name: "Lat Pulldown / Pull-Up", muscle: "Back", sets: 3, reps: "8-12", xp: 18, rpe: 8, tempo: "3-1-1", restSeconds: 90, caloriesBurned: 85, tip: "Depress scapulae before pulling to upper chest." },
    { name: "Chest-Supported / Cable Row", muscle: "Back", sets: 3, reps: "10-15", xp: 16, rpe: 8, tempo: "2-1-2", restSeconds: 75, caloriesBurned: 70, tip: "Pause 1 second on mid-back retraction." },
    { name: "Rear Delt / Straight-Arm Pulldown", muscle: "Back", sets: 3, reps: "12-15", xp: 14, rpe: 8, tempo: "2-0-2", restSeconds: 60, caloriesBurned: 55, tip: "Keep lats engaged without shrugging." },
  ],
  Shoulders: [
    { name: "Overhead Press", muscle: "Shoulders", sets: 4, reps: "6-10", xp: 20, rpe: 8, tempo: "2-0-1", restSeconds: 120, caloriesBurned: 85, tip: "Brace glutes and core; press slightly back." },
    { name: "Cable / Dumbbell Lateral Raise", muscle: "Shoulders", sets: 4, reps: "12-15", xp: 16, rpe: 9, tempo: "2-1-2", restSeconds: 60, caloriesBurned: 60, tip: "Lead with wrists/elbows out to hit medial delts." },
    { name: "Reverse Pec Deck / Face Pull", muscle: "Shoulders", sets: 3, reps: "15-20", xp: 14, rpe: 8, tempo: "2-1-2", restSeconds: 60, caloriesBurned: 50, tip: "Externally rotate at the finish." },
    { name: "Pike Push-Up Finisher", muscle: "Shoulders", sets: 2, reps: "10-15", xp: 12, rpe: 8, tempo: "3-0-1", restSeconds: 60, caloriesBurned: 55, tip: "Keep hips stacked over shoulders." },
  ],
  Arms: [
    { name: "Close-Grip Bench / Dip", muscle: "Arms", sets: 3, reps: "8-12", xp: 18, rpe: 8, tempo: "3-0-1", restSeconds: 90, caloriesBurned: 75, tip: "Tuck elbows to keep tension on triceps." },
    { name: "EZ / Barbell Curl", muscle: "Arms", sets: 3, reps: "8-12", xp: 16, rpe: 8, tempo: "3-0-1", restSeconds: 75, caloriesBurned: 60, tip: "Pin elbows to ribs without swinging." },
    { name: "Overhead Cable Triceps Extension", muscle: "Arms", sets: 3, reps: "12-15", xp: 15, rpe: 8, tempo: "3-1-1", restSeconds: 75, caloriesBurned: 55, tip: "Full stretch on the long head at the bottom." },
    { name: "Incline Hammer Curl", muscle: "Arms", sets: 3, reps: "10-15", xp: 15, rpe: 8, tempo: "2-1-1", restSeconds: 60, caloriesBurned: 55, tip: "Targets brachialis and forearm thickness." },
  ],
  "Legs & Glutes": [
    { name: "Back Squat / Bulgarian Split Squat", muscle: "Legs & Glutes", sets: 4, reps: "6-10", xp: 22, rpe: 8, tempo: "3-1-1", restSeconds: 150, caloriesBurned: 120, tip: "Control depth with braced midfoot pressure." },
    { name: "Romanian Deadlift", muscle: "Legs & Glutes", sets: 3, reps: "8-12", xp: 20, rpe: 8, tempo: "3-1-1", restSeconds: 120, caloriesBurned: 105, tip: "Push hips back until hamstrings tension." },
    { name: "Leg Press / Hip Thrust", muscle: "Legs & Glutes", sets: 3, reps: "10-15", xp: 18, rpe: 8, tempo: "2-1-1", restSeconds: 90, caloriesBurned: 95, tip: "Lock out glutes without hyperextending lower back." },
    { name: "Seated Leg Curl", muscle: "Legs & Glutes", sets: 3, reps: "12-15", xp: 15, rpe: 8, tempo: "2-1-2", restSeconds: 75, caloriesBurned: 65, tip: "Avoid lifting hips off the pad." },
  ],
  "Core & Abs": [
    { name: "Hanging Leg Raise / Captain's Chair", muscle: "Core & Abs", sets: 3, reps: "10-15", xp: 16, rpe: 8, tempo: "2-1-2", restSeconds: 60, caloriesBurned: 55, tip: "Curl pelvis up rather than swinging legs." },
    { name: "Cable Crunch / Weighted Crunch", muscle: "Core & Abs", sets: 3, reps: "12-15", xp: 15, rpe: 8, tempo: "2-1-1", restSeconds: 60, caloriesBurned: 50, tip: "Flex ribs toward pelvis." },
    { name: "Ab Wheel Rollout", muscle: "Core & Abs", sets: 3, reps: "8-12", xp: 16, rpe: 8, tempo: "3-1-1", restSeconds: 75, caloriesBurned: 60, tip: "Stop before lower back sags." },
    { name: "RKC Plank / Pallof Press", muscle: "Core & Abs", sets: 3, reps: "45-60s", xp: 14, rpe: 8, tempo: "ISO", restSeconds: 60, caloriesBurned: 45, tip: "Squeeze glutes and quads for max tension." },
  ],
};

function sanitizeTargets(raw) {
  const arr = Array.isArray(raw) ? raw.filter(Boolean) : [];
  if (arr.includes("Full Body") || arr.length === 0) return ["Full Body"];
  return arr.slice(0, 3);
}

function buildAllocationRule(targets) {
  if (targets.includes("Full Body")) {
    return "FULL BODY CHOSEN: Program exactly 4 exercises: (1) 1 Squat or Hinge lower-body compound, (2) 1 Upper Push, (3) 1 Upper Pull, (4) 1 Core/Conditioning finisher.";
  }
  if (targets.length === 1) {
    const m = targets[0];
    return `1 MUSCLE CHOSEN (${m}): Program 4-5 exercises all targeting ${m} across different angles/heads (flat compound, incline/leverage variation, isolation, and finisher/burnout) using hypertrophy science.`;
  }
  if (targets.length === 2) {
    const [a, b] = targets;
    return `2 MUSCLES CHOSEN (${a} + ${b}): Program 4-5 exercises split evenly (2-3 for ${a} + 2 for ${b}), putting heavy compounds first before isolation work.`;
  }
  return `3 MUSCLES CHOSEN (${targets.join(" + ")}): Program 4-6 exercises with 1-2 high-value compound/isolation exercises per chosen muscle so all 3 receive effective stimulus in one session.`;
}

function fallbackQuest(targets, banned = [], env = "home", exclude = []) {
  const blocked = new Set([...banned, ...exclude].map(x => String(x).toLowerCase()));
  const pick = (muscle, idx = 0) => {
    const pool = (FALLBACK_BY_MUSCLE[muscle] || FALLBACK_BY_MUSCLE.Chest).filter(
      e => !blocked.has(e.name.toLowerCase())
    );
    const base = pool[idx % Math.max(1, pool.length)] || FALLBACK_BY_MUSCLE.Chest[0];
    const envNote = env === "home" ? " (Bodyweight/Band/DB adaptation)" : "";
    return {
      ...base,
      id: `fb-${muscle.replace(/\s+/g, "-").toLowerCase()}-${idx}-${Date.now()}`,
      name: `${base.name}${envNote}`,
    };
  };

  if (targets.includes("Full Body")) {
    return [
      pick("Legs & Glutes", 0),
      pick("Chest", 0),
      pick("Back", 0),
      pick("Core & Abs", 0),
    ];
  }
  if (targets.length === 1) {
    const m = targets[0];
    return [0, 1, 2, 3].map(i => pick(m, i));
  }
  if (targets.length === 2) {
    const [a, b] = targets;
    return [pick(a, 0), pick(b, 0), pick(a, 1), pick(b, 1), pick(a, 2)];
  }
  const [a, b, c] = targets;
  return [pick(a, 0), pick(b, 0), pick(c, 0), pick(a, 1), pick(b, 1)];
}

async function callGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.5 },
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  return JSON.parse(text);
}

export async function POST(req) {
  try {
    const body = await req.json();
    const mode = body.mode || "quest";
    const profile = body.profile || {};
    const banned = Array.isArray(body.banned) ? body.banned : [];
    const injuries = Array.isArray(body.injuries) ? body.injuries : [];
    const exclude = Array.isArray(body.exclude) ? body.exclude : [];
    const targets = sanitizeTargets(body.targetMuscles || profile.targetMuscles);
    const env = profile.env === "gym" ? "gym" : "home";

    if (mode === "food") {
      const foodText = String(body.food || body.text || "").trim();
      const prompt = `Estimate nutrition for this meal: "${foodText}".
Return JSON only: {"name":"...","calories":0,"protein":0,"carbs":0,"fats":0,"items":[{"name":"...","portion":"...","calories":0}]}`;
      const ai = await callGemini(prompt);
      if (ai && (ai.calories || ai.protein)) {
        return NextResponse.json({ food: ai, source: "gemini" });
      }
      return NextResponse.json({ error: "Unable to analyze food right now. Use manual entry." }, { status: 503 });
    }

    if (mode === "replace") {
      const target = body.target || {};
      const reason = body.reason || "Substitution";
      const rule = buildAllocationRule(targets);
      const prompt = `You are the Solo Leveling System workout engine.
Replace ONE exercise in a ${env} workout.
Target focus: ${targets.join(", ")} (${rule})
Exercise to replace: ${target.name} (${target.muscle})
Reason: ${reason}
Banned exercises (NEVER use): ${banned.join(", ") || "none"}
Injuries / restrictions (NEVER aggravate): ${injuries.join(", ") || "none"}
Exclude names: ${exclude.join(", ") || "none"}
Return JSON only: {"exercise":{"id":"...","name":"...","muscle":"...","sets":3,"reps":"10-12","xp":16,"rpe":8,"tempo":"3-0-1","restSeconds":90,"caloriesBurned":70,"tip":"..."}}`;
      const ai = await callGemini(prompt);
      if (ai?.exercise?.name) {
        return NextResponse.json({ exercise: ai.exercise, source: "gemini" });
      }
      const fallback = fallbackQuest(targets, banned, env, [...exclude, target.name])[0];
      return NextResponse.json({ exercise: fallback, source: "fallback" });
    }

    const rule = buildAllocationRule(targets);
    const prompt = `You are the Solo Leveling System workout engine.
Generate a daily quest workout for Hunter ${profile.name || "Player"} (Age ${profile.age || 25}, ${profile.gender || "Male"}, Conditioning: ${profile.conditioning || "Beginner"}, Goal: ${profile.goal || "Fat Loss"}).
Environment: ${env === "gym" ? "Commercial Gym" : "Home (minimal/no heavy machines)"}.
Banned exercises (NEVER include): ${banned.join(", ") || "none"}.
Injuries / active limitations (NEVER include): ${injuries.join(", ") || "none"}.
STRICT DISTRIBUTION RULE: ${rule}
Return JSON only: {"exercises":[{"id":"ex-1","name":"...","muscle":"...","sets":4,"reps":"8-12","xp":18,"rpe":8,"tempo":"3-0-1","restSeconds":90,"caloriesBurned":80,"tip":"..."}]}`;

    const ai = await callGemini(prompt);
    if (Array.isArray(ai?.exercises) && ai.exercises.length >= 3) {
      return NextResponse.json({ exercises: ai.exercises, source: "gemini" });
    }
    return NextResponse.json({ exercises: fallbackQuest(targets, banned, env), source: "fallback" });
  } catch (err) {
    console.error("Quest route error:", err);
    return NextResponse.json({ error: "Failed to process quest request." }, { status: 500 });
  }
}
