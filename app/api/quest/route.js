import { NextResponse } from "next/server";
import {
  LIBRARY,
  allowedList,
  fallbackReplacement,
  makeItem,
} from "../../../lib/exercises";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const LANGUAGE_NAMES = {
  en: "English",
  ar: "Arabic",
  fr: "French",
  es: "Spanish",
};

const MUSCLE_ALIASES = {
  Chest: ["chest", "pec", "pector"],
  Back: ["back", "lat", "rhomboid", "trap"],
  Shoulders: ["shoulder", "delt"],
  Arms: [
    "arm",
    "bicep",
    "tricep",
    "curl",
    "pushdown",
    "push down",
    "extension",
  ],
  "Legs & Glutes": [
    "leg",
    "quad",
    "hamstring",
    "glute",
    "calf",
    "squat",
    "lunge",
    "deadlift",
    "hinge",
  ],
  "Core & Abs": ["core", "ab", "oblique", "plank"],
  "Full Body": [],
};

function cleanString(value, fallback = "") {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : fallback;
}

function safeNumber(value, fallback = 0, min = 0, max = 100000) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function safeInteger(value, fallback, min, max) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}

function normalizeEnv(value) {
  return String(value || "home").toLowerCase() === "gym" ? "gym" : "home";
}

function normalizeProfile(input = {}) {
  const profile = input && typeof input === "object" ? input : {};

  return {
    name: cleanString(profile.name, "Hunter"),
    gender: cleanString(profile.gender, "male").toLowerCase(),
    age: safeNumber(profile.age, 25, 13, 100),
    weight: safeNumber(profile.weight, 70, 20, 350),
    height: safeNumber(profile.height, 175, 100, 250),
    days: safeNumber(profile.days, 3, 0, 7),
    level: safeNumber(profile.level, 1, 1, 1000),
    rank: cleanString(profile.rank || profile.hunterRank, "E"),
    bmi: safeNumber(profile.bmi, 0, 0, 100),
    goal: cleanString(profile.goal, "Recomposition"),
    env: normalizeEnv(profile.env),
    conditioning: cleanString(profile.conditioning, "Beginner"),
    injuries: Array.isArray(profile.injuries)
      ? profile.injuries.map((item) => String(item))
      : [],
    language: cleanString(profile.language, "en").toLowerCase(),
  };
}

function normalizeBanned(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function normalizeTargetMuscles(value) {
  if (!Array.isArray(value) || value.length === 0) {
    return ["Full Body"];
  }

  const valid = [
    "Chest",
    "Back",
    "Shoulders",
    "Arms",
    "Legs & Glutes",
    "Core & Abs",
    "Full Body",
  ];

  const unique = [];

  for (const item of value) {
    const match = valid.find(
      (name) => name.toLowerCase() === String(item).trim().toLowerCase()
    );
    if (match && !unique.includes(match)) {
      unique.push(match);
    }
  }

  if (unique.includes("Full Body")) return ["Full Body"];
  return unique.slice(0, 3).length ? unique.slice(0, 3) : ["Full Body"];
}

function languageInstruction(profile) {
  const language = LANGUAGE_NAMES[profile.language] || "English";
  return `
LANGUAGE REQUIREMENT:
Write all user-facing text, exercise tips, explanations, food names,
and descriptions in ${language}.
Keep JSON property names in English.
Exercise names may retain their commonly recognized names, but explain
them in ${language}.
`;
}

function playerDescription(profile, banned) {
  return `
PLAYER PROFILE:
- Name: ${profile.name}
- Gender: ${profile.gender}
- Age: ${profile.age}
- Weight: ${profile.weight} kg
- Height: ${profile.height} cm
- BMI: ${profile.bmi || "Not provided"}
- Training level: ${profile.conditioning}
- Current level: ${profile.level}
- Rank: ${profile.rank}
- Training environment: ${profile.env}
- Training days per week: ${profile.days}
- Main goal: ${profile.goal}
- Injuries or limitations: ${
    profile.injuries.length ? profile.injuries.join(", ") : "None reported"
  }
- Banned exercises: ${banned.length ? banned.join(", ") : "None"}
`;
}

function injuryInstructions(profile) {
  if (!profile.injuries.length) {
    return "No injuries were reported. Still use sound exercise technique and safe progressions.";
  }

  return `
IMPORTANT INJURY SAFETY:
The player reported these injuries or limitations:
${profile.injuries.map((item) => `- ${item}`).join("\n")}

Do not prescribe exercises that directly load, aggravate, or depend on
the injured area. Avoid painful ranges of motion and high-impact movements.
Never tell the player to train through pain.
`;
}

function goalInstructions(profile) {
  const goal = profile.goal.toLowerCase();

  if (goal.includes("fat") || goal.includes("loss") || goal.includes("cut")) {
    return `
GOAL: FAT LOSS
- Prioritize full-range resistance training and sustainable progression.
- Generally use 8–15 repetitions.
- Combine with low-impact cardio when appropriate.
`;
  }

  if (goal.includes("muscle") || goal.includes("gain") || goal.includes("hypertrophy")) {
    return `
GOAL: MUSCLE GAIN / HYPERTROPHY
- Put demanding compound exercises before isolation exercises.
- Generally use 3–4 working sets and 6–12 reps on compounds.
- Target RPE 8–9 when appropriate.
`;
  }

  if (goal.includes("endurance")) {
    return `
GOAL: ENDURANCE
- Combine resistance training with aerobic conditioning.
- Keep volume sustainable for recovery.
`;
  }

  return `
GOAL: RECOMPOSITION / GENERAL FITNESS
- Use controlled technique, balanced volume, and progressive overload.
`;
}

function trainingInstructions(profile) {
  const level = profile.conditioning.toLowerCase();
  const experience =
    level.includes("beginner") || level.includes("new") || level.includes("low")
      ? "BEGINNER: 2–3 working sets, RPE 6–7, controlled reps."
      : level.includes("athletic") || level.includes("advanced")
        ? "ADVANCED: 3–4 working sets, RPE 8–9, progressive overload."
        : "INTERMEDIATE: 3 working sets, RPE 7–8, consistent technique.";

  return `
TRAINING SCIENCE:
${experience}
- Put demanding compound exercises before isolation exercises.
- Use 90–120s rest for compounds, 60–90s for isolation.
- Provide tempo (e.g. "2-0-1") and no 1RM testing.
`;
}

function muscleKeywords(target) {
  return MUSCLE_ALIASES[target] || [];
}

function getExerciseText(exercise) {
  return [
    exercise?.name,
    exercise?.muscle,
    exercise?.target,
    exercise?.category,
    exercise?.description,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function matchesTarget(exercise, target) {
  if (target === "Full Body") return true;
  const text = getExerciseText(exercise);
  const keywords = muscleKeywords(target);
  return keywords.some((keyword) => text.includes(keyword));
}

function getExerciseMuscle(exercise) {
  return cleanString(
    exercise?.muscle || exercise?.target || exercise?.category,
    "General"
  );
}

function getLibraryCandidates(profile, banned) {
  let candidates = [];
  try {
    candidates = allowedList(profile.env, banned);
  } catch {
    const envLib = LIBRARY?.[profile.env] || LIBRARY?.home || {};
    candidates = Object.entries(envLib).flatMap(([muscle, names]) =>
      (Array.isArray(names) ? names : []).map((name) => ({ name, muscle }))
    );
  }

  const bannedLower = banned.map((item) => item.toLowerCase());
  return (Array.isArray(candidates) ? candidates : []).filter((exercise) => {
    const name = cleanString(exercise?.name).toLowerCase();
    if (!name) return false;
    return !bannedLower.some(
      (item) => item === name || name.includes(item) || item.includes(name)
    );
  });
}

function injurySafeCandidates(candidates, profile) {
  if (!profile.injuries.length) return candidates;
  const injuries = profile.injuries.join(" ").toLowerCase();
  const forbidden = [];

  if (injuries.includes("knee")) {
    forbidden.push("jump squat", "jump lunge", "box jump", "sprint", "pistol squat");
  }
  if (injuries.includes("back") || injuries.includes("spine") || injuries.includes("disc")) {
    forbidden.push("deadlift", "good morning", "bent over row", "barbell row", "back extension");
  }
  if (injuries.includes("shoulder") || injuries.includes("rotator cuff")) {
    forbidden.push("overhead press", "behind neck", "upright row", "dips", "handstand");
  }
  if (injuries.includes("wrist") || injuries.includes("elbow")) {
    forbidden.push("push up", "burpee", "plank", "skull crusher", "dip");
  }
  if (injuries.includes("ankle") || injuries.includes("foot")) {
    forbidden.push("jump", "sprint", "jump rope", "high knees", "running");
  }

  return candidates.filter((exercise) => {
    const text = getExerciseText(exercise);
    return !forbidden.some((term) => text.includes(term));
  });
}

function getTargetAllocation(targetMuscles) {
  if (targetMuscles.includes("Full Body")) {
    return "Return exactly 4 exercises: 1 lower compound, 1 upper push, 1 upper pull, 1 core/conditioning finisher.";
  }
  if (targetMuscles.length === 1) {
    return `Return 4–5 exercises targeting ${targetMuscles[0]}.`;
  }
  if (targetMuscles.length === 2) {
    return `Return 4–5 exercises balanced across ${targetMuscles.join(" and ")}.`;
  }
  return `Return 3–6 exercises balanced across ${targetMuscles.join(", ")}.`;
}

function targetDescription(targetMuscles) {
  return targetMuscles.includes("Full Body")
    ? "Full Body"
    : targetMuscles.join(", ");
}

function buildItem(raw, profile, index = 0) {
  const name = cleanString(raw?.name || raw?.exercise, `Exercise ${index + 1}`);
  const muscle = cleanString(raw?.muscle || raw?.target, "General");
  const sets = safeInteger(raw?.sets, 3, 1, 6);
  const reps = cleanString(raw?.reps, "8–12");
  const tip = cleanString(
    raw?.tip || raw?.instructions,
    "Use controlled technique and stop if you experience pain."
  );
  const rpe = safeInteger(
    raw?.rpe,
    profile.conditioning.toLowerCase().includes("beginner") ? 7 : 8,
    5,
    10
  );
  const tempo = cleanString(raw?.tempo, "2-0-1");
  const restSeconds = safeInteger(
    raw?.restSeconds || raw?.rest_seconds,
    90,
    30,
    300
  );
  const xp = safeInteger(raw?.xp, 30, 5, 100);
  const caloriesBurned = safeInteger(
    raw?.caloriesBurned || raw?.calories_burned,
    0,
    0,
    1000
  );

  let base = null;
  try {
    base = makeItem({ name, muscle }, profile.conditioning, xp, tip, profile.goal);
  } catch {
    base = null;
  }

  return {
    ...(base && typeof base === "object" ? base : {}),
    id: cleanString(raw?.id, `quest-${Date.now()}-${index}`),
    name,
    muscle,
    sets,
    reps,
    tip,
    xp,
    caloriesBurned,
    rpe,
    tempo,
    restSeconds,
  };
}

function distributeFallback(candidates, targetMuscles, profile) {
  const available = candidates.filter(Boolean);
  if (!available.length) return [];

  const selected = [];
  const usedNames = new Set();

  function addCandidate(exercise) {
    if (!exercise) return;
    const name = cleanString(exercise.name).toLowerCase();
    if (!name || usedNames.has(name)) return;
    usedNames.add(name);
    selected.push(exercise);
  }

  function chooseForTarget(target, count) {
    const matches = available.filter((exercise) => matchesTarget(exercise, target));
    let added = 0;
    for (const exercise of matches) {
      if (added >= count) break;
      const before = selected.length;
      addCandidate(exercise);
      if (selected.length > before) added += 1;
    }
  }

  if (targetMuscles.includes("Full Body")) {
    addCandidate(available.find((e) => /leg|squat|hinge|deadlift|glute/i.test(getExerciseText(e))));
    addCandidate(available.find((e) => /chest|push|press/i.test(getExerciseText(e))));
    addCandidate(available.find((e) => /back|row|pull|lat/i.test(getExerciseText(e))));
    addCandidate(available.find((e) => /core|ab|plank|cardio/i.test(getExerciseText(e))));
  } else if (targetMuscles.length === 1) {
    chooseForTarget(targetMuscles[0], 5);
  } else if (targetMuscles.length === 2) {
    chooseForTarget(targetMuscles[0], 3);
    chooseForTarget(targetMuscles[1], 2);
  } else {
    for (const target of targetMuscles) {
      chooseForTarget(target, 2);
    }
  }

  for (const exercise of available) {
    if (selected.length >= 4) break;
    addCandidate(exercise);
  }

  return selected.map((exercise, index) =>
    buildItem(
      {
        name: exercise.name,
        muscle: getExerciseMuscle(exercise),
        sets: 3,
        reps: profile.goal.toLowerCase().includes("fat") ? "10–15" : "8–12",
        tip: "Maintain controlled form and progress gradually.",
        rpe: profile.conditioning.toLowerCase().includes("beginner") ? 7 : 8,
        tempo: "2-0-1",
        restSeconds: 90,
        xp: 30,
      },
      profile,
      index
    )
  );
}

function validateTargetDistribution(items, targetMuscles) {
  if (!Array.isArray(items) || items.length === 0) return false;

  if (targetMuscles.includes("Full Body")) {
    return items.length >= 1 && items.length <= 6;
  }

  if (targetMuscles.length === 1) return items.length >= 1 && items.length <= 6;
  if (targetMuscles.length === 2) return items.length >= 2 && items.length <= 6;
  return items.length >= 2 && items.length <= 7;
}

async function askGemini(prompt, options = {}) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: options.temperature ?? 0.65,
          responseMimeType: "application/json",
          maxOutputTokens: options.maxOutputTokens ?? 8192,
        },
      }),
      cache: "no-store",
    }
  );

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error?.message || `Gemini failed (${response.status}).`);
  }

  const text = data?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("");
  if (!text) throw new Error("Gemini returned an empty response.");

  try {
    return JSON.parse(text);
  } catch {
    const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    return JSON.parse(cleaned);
  }
}

function createQuestPrompt(profile, banned, targetMuscles, candidates) {
  const candidateNames = candidates
    .map((exercise) => ({
      name: exercise.name,
      muscle: getExerciseMuscle(exercise),
      equipment: exercise.equipment || profile.env,
    }))
    .slice(0, 150);

  return `
You are the official training system of a Solo Leveling-inspired fitness app.
${languageInstruction(profile)}
${playerDescription(profile, banned)}
${injuryInstructions(profile)}
${goalInstructions(profile)}
${trainingInstructions(profile)}
TRAINING ENVIRONMENT: ${profile.env}
${getTargetAllocation(targetMuscles)}
SELECTED TARGET MUSCLES: ${targetDescription(targetMuscles)}
APPROVED EXERCISE LIBRARY: ${JSON.stringify(candidateNames)}

Return ONLY valid JSON:
{
  "title": "Workout title",
  "description": "Short workout description",
  "items": [
    {
      "name": "Exercise name",
      "muscle": "Target muscle",
      "sets": 3,
      "reps": "8-12",
      "rpe": 8,
      "tempo": "2-0-1",
      "restSeconds": 90,
      "tip": "Practical form instruction",
      "xp": 30,
      "caloriesBurned": 20
    }
  ]
}
`;
}

async function generateQuest(body, profile, banned) {
  const targetMuscles = normalizeTargetMuscles(body.targetMuscles);
  let candidates = injurySafeCandidates(getLibraryCandidates(profile, banned), profile);

  if (!candidates.length) {
    return NextResponse.json(
      { error: "No suitable exercises are available for your settings." },
      { status: 422 }
    );
  }

  try {
    const result = await askGemini(
      createQuestPrompt(profile, banned, targetMuscles, candidates)
    );
    const rawItems = Array.isArray(result?.items)
      ? result.items
      : Array.isArray(result?.exercises)
        ? result.exercises
        : [];

    const bannedLower = banned.map((x) => x.toLowerCase());
    const items = rawItems
      .filter((raw) => {
        const name = cleanString(raw?.name || raw?.exercise);
        if (!name) return false;
        const lower = name.toLowerCase();
        if (bannedLower.some((b) => b === lower || lower.includes(b) || b.includes(lower))) {
          return false;
        }
        return candidates.some((e) => cleanString(e?.name).toLowerCase() === lower);
      })
      .map((raw, index) => buildItem(raw, profile, index));

    if (!validateTargetDistribution(items, targetMuscles)) {
      throw new Error("Invalid target distribution.");
    }

    return NextResponse.json({
      success: true,
      mode: "generate",
      source: "gemini",
      title: cleanString(result?.title, "Daily Hunter Quest"),
      description: cleanString(result?.description, "Complete your assigned training session."),
      targetMuscles,
      items,
      exercises: items,
    });
  } catch (error) {
    console.error("Quest generation error:", error);
    const fallbackItems = distributeFallback(candidates, targetMuscles, profile);

    if (!fallbackItems.length) {
      return NextResponse.json(
        { error: "Could not build a safe workout for your restrictions." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      mode: "generate",
      source: "fallback",
      fallback: true,
      title: "Daily Hunter Quest",
      description: "Created from the approved local exercise library.",
      targetMuscles,
      items: fallbackItems,
      exercises: fallbackItems,
    });
  }
}

async function replaceExercise(body, profile, banned) {
  const excludeList = Array.isArray(body.exclude)
    ? body.exclude.map((x) => String(x).trim()).filter(Boolean)
    : [cleanString(body.exclude || body.excludeName)].filter(Boolean);
  const excludeLower = new Set(excludeList.map((x) => x.toLowerCase()));

  const targetObj =
    body.target && typeof body.target === "object"
      ? body.target
      : { name: excludeList[0] || "", muscle: cleanString(body.muscle || body.target), xp: 30 };

  const targetMuscle = cleanString(targetObj.muscle);
  const targetMuscles = normalizeTargetMuscles(body.targetMuscles);

  let candidates = injurySafeCandidates(getLibraryCandidates(profile, banned), profile)
    .filter((exercise) => !excludeLower.has(cleanString(exercise?.name).toLowerCase()));

  const muscleFiltered = targetMuscle
    ? candidates.filter(
        (exercise) =>
          getExerciseMuscle(exercise).toLowerCase().includes(targetMuscle.toLowerCase()) ||
          matchesTarget(exercise, targetMuscle)
      )
    : candidates;

  const pool = muscleFiltered.length ? muscleFiltered : candidates;
  if (!pool.length) {
    return NextResponse.json(
      { error: "No safe replacement exercise was found." },
      { status: 404 }
    );
  }

  try {
    const prompt = `
Replace ONE exercise in a workout.
${languageInstruction(profile)}
${playerDescription(profile, banned)}
${injuryInstructions(profile)}
${goalInstructions(profile)}
Excluded exercises: ${excludeList.join(", ") || "None"}
Target muscle: ${targetMuscle || "Same group"}
Approved candidates: ${JSON.stringify(pool.slice(0, 40))}

Return ONLY JSON:
{
  "name": "Exercise name",
  "muscle": "Target muscle",
  "sets": 3,
  "reps": "8-12",
  "rpe": 8,
  "tempo": "2-0-1",
  "restSeconds": 90,
  "tip": "Short form tip",
  "xp": 30,
  "caloriesBurned": 20
}
`;
    const result = await askGemini(prompt, { temperature: 0.5, maxOutputTokens: 2048 });
    const name = cleanString(result?.name || result?.exercise);
    const approved = pool.find((e) => cleanString(e?.name).toLowerCase() === name.toLowerCase());
    if (!approved) throw new Error("Unapproved replacement.");

    const replacement = buildItem(
      { ...result, name: approved.name, muscle: getExerciseMuscle(approved), xp: targetObj.xp || 30 },
      profile
    );

    return NextResponse.json({
      success: true,
      mode: "replace",
      item: replacement,
      exercise: replacement,
    });
  } catch (error) {
    console.error("Exercise replacement error:", error);
    let replacement = null;
    try {
      replacement = fallbackReplacement(profile, banned, excludeList, targetObj);
    } catch {
      replacement = null;
    }

    if (!replacement) {
      const alt = pool[0];
      replacement = buildItem(
        { name: alt.name, muscle: getExerciseMuscle(alt), xp: targetObj.xp || 30 },
        profile
      );
    } else {
      replacement = buildItem(replacement, profile);
    }

    return NextResponse.json({
      success: true,
      mode: "replace",
      fallback: true,
      item: replacement,
      exercise: replacement,
    });
  }
}

function normalizeFoodItem(raw, index) {
  const name = cleanString(raw?.name || raw?.food || raw?.dish, `Food item ${index + 1}`);
  return {
    id: cleanString(raw?.id, `food-${Date.now()}-${index}`),
    name,
    portion: cleanString(raw?.portion || raw?.serving, "1 estimated serving"),
    calories: safeNumber(raw?.calories ?? raw?.kcal, 0, 0, 10000),
    protein: safeNumber(raw?.protein ?? raw?.protein_g, 0, 0, 1000),
    carbs: safeNumber(raw?.carbs ?? raw?.carbohydrates ?? raw?.carbs_g, 0, 0, 1000),
    fats: safeNumber(raw?.fats ?? raw?.fat ?? raw?.fat_g, 0, 0, 1000),
  };
}

function sumFoodItems(items) {
  return items.reduce(
    (total, item) => ({
      calories: total.calories + item.calories,
      protein: total.protein + item.protein,
      carbs: total.carbs + item.carbs,
      fats: total.fats + item.fats,
    }),
    { calories: 0, protein: 0, carbs: 0, fats: 0 }
  );
}

async function analyzeFood(body, profile) {
  const meal = cleanString(body.meal || body.food || body.text || body.description);
  if (!meal) {
    return NextResponse.json({ error: "Please enter a food or meal to analyze." }, { status: 400 });
  }

  const prompt = `
Estimate nutrition for this meal in ${LANGUAGE_NAMES[profile.language] || "English"}.
FOOD DESCRIPTION: ${meal}
Split multi-item meals into separate items and include estimated portions.
Return ONLY JSON:
{
  "items": [
    {
      "name": "Food item",
      "portion": "Estimated serving",
      "calories": 250,
      "protein": 15,
      "carbs": 30,
      "fats": 8
    }
  ],
  "notes": "Short estimation note"
}
`;

  try {
    const result = await askGemini(prompt, { temperature: 0.25, maxOutputTokens: 4096 });
    const rawItems = Array.isArray(result?.items)
      ? result.items
      : Array.isArray(result?.foods)
        ? result.foods
        : [];
    const items = rawItems.filter((x) => x && typeof x === "object").map(normalizeFoodItem);
    if (!items.length) throw new Error("No food items returned.");

    const totals = sumFoodItems(items);
    return NextResponse.json({
      success: true,
      mode: "food",
      meal,
      items,
      ...totals,
      notes: cleanString(result?.notes),
    });
  } catch (error) {
    console.error("Food analysis error:", error);
    return NextResponse.json(
      { error: "Food analysis is temporarily unavailable. Check your Gemini API key." },
      { status: 503 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const mode = cleanString(body.mode, "generate").toLowerCase();
    const profile = normalizeProfile(body.profile || {});
    const banned = normalizeBanned(body.banned || body.exclude);

    if (mode === "food") return await analyzeFood(body, profile);
    if (mode === "generate" || mode === "quest") return await generateQuest(body, profile, banned);
    if (mode === "replace") return await replaceExercise(body, profile, banned);

    return NextResponse.json({ error: `Unsupported quest mode: ${mode}` }, { status: 400 });
  } catch (error) {
    console.error("Quest API error:", error);
    return NextResponse.json({ error: "The quest request could not be completed." }, { status: 500 });
  }
}
