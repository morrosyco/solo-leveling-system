import { NextResponse } from "next/server";
import {
  MUSCLES,
  LIBRARY,
  allowedList,
  fallbackQuest,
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
    rank: cleanString(profile.rank, "E"),
    bmi: safeNumber(profile.bmi, 0, 0, 100),
    goal: cleanString(profile.goal, "Recomposition"),
    env: cleanString(profile.env, "Gym"),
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
the injured area. Avoid painful ranges of motion and high-impact movements
when they may aggravate the reported limitation.

Choose safer alternatives that train the requested muscle groups without
unnecessarily stressing the injured area.

Never tell the player to train through pain. If no safe exercise can be
selected for a requested muscle group, return an error rather than inventing
an unsafe substitute.
`;
}

function goalInstructions(profile) {
  const goal = profile.goal.toLowerCase();

  if (
    goal.includes("fat") ||
    goal.includes("loss") ||
    goal.includes("cut")
  ) {
    return `
GOAL: FAT LOSS
- Prioritize full-range resistance training and sustainable progression.
- Generally use 8–15 repetitions.
- Combine resistance training with suitable low-impact cardio when appropriate.
- Scale cardio intensity to the player's conditioning, BMI, and joint limitations.
- Do not prescribe extreme conditioning or excessive training volume.
`;
  }

  if (
    goal.includes("muscle") ||
    goal.includes("gain") ||
    goal.includes("hypertrophy")
  ) {
    return `
GOAL: MUSCLE GAIN / HYPERTROPHY
- Put demanding compound exercises before isolation exercises.
- Generally use 3–4 working sets.
- Generally use 6–12 repetitions for compound lifts.
- Use 8–15 repetitions for many isolation exercises.
- Target approximately RPE 8–9 when appropriate for the player's experience.
- Use progressive overload while maintaining good technique.
`;
  }

  if (goal.includes("endurance")) {
    return `
GOAL: ENDURANCE
- Combine suitable resistance training with aerobic conditioning.
- Use manageable resistance-training volume.
- Include sustainable cardio appropriate to the player's level.
- Avoid excessive high-intensity intervals for beginners.
`;
  }

  return `
GOAL: RECOMPOSITION / GENERAL FITNESS
- Combine resistance training with appropriate conditioning.
- Use controlled technique and sustainable volume.
- Progress gradually while maintaining recovery.
`;
}

function trainingInstructions(profile) {
  const level = profile.conditioning.toLowerCase();

  let experience;

  if (
    level.includes("beginner") ||
    level.includes("new") ||
    level.includes("low")
  ) {
    experience = `
BEGINNER:
- Start conservatively.
- Prefer 2–3 working sets.
- Use controlled repetitions and manageable loads.
- Usually target RPE 6–7.
- Avoid unnecessary advanced techniques.
`;
  } else if (
    level.includes("athletic") ||
    level.includes("advanced")
  ) {
    experience = `
ADVANCED:
- Use approximately 3–4 working sets where appropriate.
- Target RPE 8–9 on suitable working sets.
- Use progressive overload and appropriate exercise variation.
- Maintain adequate recovery.
`;
  } else {
    experience = `
INTERMEDIATE:
- Usually use 3 working sets.
- Target approximately RPE 7–8, progressing toward 8–9 when appropriate.
- Prioritize consistent technique and progressive overload.
`;
  }

  return `
TRAINING SCIENCE:
${experience}

GENERAL PROGRAMMING:
- Put demanding compound exercises before isolation exercises.
- Use approximately 90–120 seconds of rest for demanding compound lifts.
- Use approximately 60–90 seconds for many isolation exercises.
- Provide an appropriate tempo for every exercise.
- Use a controlled eccentric phase.
- Do not prescribe maximal lifts or one-repetition-max testing.
- Adjust volume to the player's experience and recovery capacity.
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
    candidates = allowedList(profile, banned);
  } catch {
    try {
      candidates = allowedList(banned);
    } catch {
      candidates = Array.isArray(LIBRARY) ? LIBRARY : [];
    }
  }

  if (!Array.isArray(candidates)) {
    candidates = Array.isArray(LIBRARY) ? LIBRARY : [];
  }

  const bannedLower = banned.map((item) => item.toLowerCase());

  return candidates.filter((exercise) => {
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

  if (
    injuries.includes("knee") ||
    injuries.includes("knees")
  ) {
    forbidden.push(
      "jump squat",
      "jump lunge",
      "box jump",
      "sprint",
      "deep jump",
      "pistol squat"
    );
  }

  if (
    injuries.includes("back") ||
    injuries.includes("spine") ||
    injuries.includes("disc")
  ) {
    forbidden.push(
      "deadlift",
      "good morning",
      "bent over row",
      "barbell row",
      "back extension",
      "heavy squat",
      "superman"
    );
  }

  if (
    injuries.includes("shoulder") ||
    injuries.includes("rotator cuff")
  ) {
    forbidden.push(
      "overhead press",
      "behind neck",
      "upright row",
      "dips",
      "handstand",
      "pike push up"
    );
  }

  if (
    injuries.includes("wrist") ||
    injuries.includes("elbow")
  ) {
    forbidden.push(
      "push up",
      "burpee",
      "plank",
      "heavy curl",
      "skull crusher",
      "dip"
    );
  }

  if (
    injuries.includes("ankle") ||
    injuries.includes("foot")
  ) {
    forbidden.push(
      "jump",
      "sprint",
      "jump rope",
      "high knees",
      "running"
    );
  }

  return candidates.filter((exercise) => {
    const name = getExerciseText(exercise);

    return !forbidden.some((term) => name.includes(term));
  });
}

function getTargetAllocation(targetMuscles) {
  if (targetMuscles.includes("Full Body")) {
    return `
TARGET MUSCLE DISTRIBUTION — FULL BODY:
Return exactly 4 exercises:
1. One squat or hinge lower-body compound.
2. One upper-body push exercise.
3. One upper-body pull exercise.
4. One core or conditioning finisher.

Do not return four exercises for the same body region.
`;
  }

  if (targetMuscles.length === 1) {
    return `
TARGET MUSCLE DISTRIBUTION — ONE MUSCLE:
The player selected ${targetMuscles[0]}.
Return 4–5 exercises, all targeting this muscle group.
Use different angles, heads, movement patterns, or resistance profiles.
Where suitable, combine a demanding compound movement with isolation
and a controlled finishing movement.
Do not fill the workout with unrelated muscle groups.
`;
  }

  if (targetMuscles.length === 2) {
    return `
TARGET MUSCLE DISTRIBUTION — TWO MUSCLES:
The player selected ${targetMuscles.join(" and ")}.
Return 4–5 exercises total.
Allocate 2–3 exercises to the first selected muscle and 2 exercises
to the second selected muscle.
Put demanding compound exercises before isolation exercises.
Do not allow one selected muscle to dominate the workout.
`;
  }

  return `
TARGET MUSCLE DISTRIBUTION — THREE MUSCLES:
The player selected ${targetMuscles.join(", ")}.
Return 3–6 exercises total.
Provide 1–2 high-value exercises for each selected muscle group.
Keep the allocation balanced and avoid unrelated muscle groups.
Put demanding compound exercises before isolation exercises.
`;
}

function targetDescription(targetMuscles) {
  return targetMuscles.includes("Full Body")
    ? "Full Body"
    : targetMuscles.join(", ");
}

function safeInteger(value, fallback, min, max) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}

function buildItem(raw, profile, index = 0) {
  const name = cleanString(
    raw?.name || raw?.exercise,
    `Exercise ${index + 1}`
  );

  const muscle = cleanString(
    raw?.muscle || raw?.target,
    "General"
  );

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

  const libraryExercise = (Array.isArray(LIBRARY) ? LIBRARY : []).find(
    (exercise) =>
      cleanString(exercise?.name).toLowerCase() === name.toLowerCase()
  );

  let item;

  if (libraryExercise) {
    try {
      item = makeItem(
        libraryExercise,
        profile.conditioning,
        xp,
        tip,
        profile.goal
      );
    } catch {
      item = null;
    }
  }

  return {
    ...(item && typeof item === "object" ? item : {}),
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
    const matches = available.filter((exercise) =>
      matchesTarget(exercise, target)
    );

    let added = 0;

    for (const exercise of matches) {
      if (added >= count) break;

      const before = selected.length;
      addCandidate(exercise);

      if (selected.length > before) added += 1;
    }
  }

  if (targetMuscles.includes("Full Body")) {
    const lower = available.filter((exercise) => {
      const text = getExerciseText(exercise);

      return (
        text.includes("leg") ||
        text.includes("squat") ||
        text.includes("hinge") ||
        text.includes("deadlift") ||
        text.includes("glute")
      );
    });

    const push = available.filter((exercise) => {
      const text = getExerciseText(exercise);

      return (
        text.includes("chest") ||
        text.includes("push") ||
        text.includes("press")
      );
    });

    const pull = available.filter((exercise) => {
      const text = getExerciseText(exercise);

      return (
        text.includes("back") ||
        text.includes("row") ||
        text.includes("pull") ||
        text.includes("lat")
      );
    });

    const core = available.filter((exercise) => {
      const text = getExerciseText(exercise);

      return (
        text.includes("core") ||
        text.includes("ab") ||
        text.includes("plank") ||
        text.includes("cardio")
      );
    });

    addCandidate(lower[0]);
    addCandidate(push[0]);
    addCandidate(pull[0]);
    addCandidate(core[0]);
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

  if (selected.length === 0) {
    for (const exercise of available) {
      if (selected.length >= 4) break;
      addCandidate(exercise);
    }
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
    if (items.length !== 4) return false;

    const allText = items.map(getExerciseText).join(" ");

    const hasLower =
      /leg|squat|hinge|deadlift|glute|hamstring|quad/.test(allText);

    const hasPush =
      /chest|push|press|shoulder/.test(allText);

    const hasPull =
      /back|row|pull|lat/.test(allText);

    const hasCore =
      /core|ab|plank|cardio|conditioning/.test(allText);

    return hasLower && hasPush && hasPull && hasCore;
  }

  for (const item of items) {
    const matchesAtLeastOne = targetMuscles.some((target) =>
      matchesTarget(item, target)
    );

    if (!matchesAtLeastOne) return false;
  }

  if (targetMuscles.length === 1) {
    return items.length >= 4 && items.length <= 5;
  }

  if (targetMuscles.length === 2) {
    if (items.length < 4 || items.length > 5) return false;

    const firstCount = items.filter((item) =>
      matchesTarget(item, targetMuscles[0])
    ).length;

    const secondCount = items.filter((item) =>
      matchesTarget(item, targetMuscles[1])
    ).length;

    return (
      firstCount >= 2 &&
      firstCount <= 3 &&
      secondCount >= 2
    );
  }

  if (targetMuscles.length === 3) {
    if (items.length < 3 || items.length > 6) return false;

    return targetMuscles.every(
      (target) =>
        items.filter((item) => matchesTarget(item, target)).length >= 1
    );
  }

  return false;
}

async function askGemini(prompt, options = {}) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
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
    const message =
      data?.error?.message ||
      `Gemini request failed with status ${response.status}.`;

    throw new Error(message);
  }

  const text = data?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("");

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  try {
    return JSON.parse(text);
  } catch {
    const cleaned = text
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/i, "")
      .trim();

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
Create a scientifically sensible workout for the player.

${languageInstruction(profile)}

${playerDescription(profile, banned)}

${injuryInstructions(profile)}

${goalInstructions(profile)}

${trainingInstructions(profile)}

TRAINING ENVIRONMENT:
${profile.env}

Only prescribe exercises suitable for this environment.
For Home workouts, do not require gym machines or equipment the player
does not have. Prefer bodyweight or common home equipment when needed.
For Gym workouts, suitable gym equipment is allowed.

${getTargetAllocation(targetMuscles)}

SELECTED TARGET MUSCLES:
${targetDescription(targetMuscles)}

APPROVED EXERCISE LIBRARY:
${JSON.stringify(candidateNames)}

STRICT EXERCISE RULES:
- Prefer names from the approved exercise library.
- Never prescribe an exercise from the banned list.
- Respect every reported injury and limitation.
- Do not invent equipment.
- Every exercise must have a clear target muscle.
- Do not add unrelated exercises to inflate workout length.
- Each exercise must include sets, reps, RPE, tempo, restSeconds, tip,
  xp, and caloriesBurned.
- RPE must be an integer from 5 to 10.
- restSeconds must be between 30 and 300.
- Use a tempo such as "2-0-1" or "3-1-1".
- Sets must be between 1 and 6.
- Keep tips concise and practical.
- Exercise calories are estimates, not promises.
- Use 4 exercises for Full Body.
- Use 4–5 exercises for one selected muscle.
- Use 4–5 exercises for two selected muscles.
- Use 3–6 exercises for three selected muscles.

Return ONLY valid JSON using this exact structure:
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

  let candidates = getLibraryCandidates(profile, banned);
  candidates = injurySafeCandidates(candidates, profile);

  if (profile.injuries.length && candidates.length < 4) {
    return NextResponse.json(
      {
        error:
          "There are not enough approved exercises that safely match your injury restrictions. Please adjust your selected targets or consult a qualified professional for suitable alternatives.",
      },
      { status: 422 }
    );
  }

  if (!candidates.length) {
    return NextResponse.json(
      {
        error:
          "No suitable exercises are available for this workout. Check your banned exercises and training environment.",
      },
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

    const items = rawItems
      .filter((raw) => {
        const name = cleanString(raw?.name || raw?.exercise);
        if (!name) return false;

        const bannedMatch = banned.some((entry) => {
          const a = entry.toLowerCase();
          const b = name.toLowerCase();

          return a === b || b.includes(a) || a.includes(b);
        });

        if (bannedMatch) return false;

        const candidateMatch = candidates.some(
          (exercise) =>
            cleanString(exercise?.name).toLowerCase() ===
            name.toLowerCase()
        );

        if (!candidateMatch) return false;

        return targetMuscles.some((target) =>
          matchesTarget(
            {
              name,
              muscle: raw?.muscle || raw?.target,
            },
            target
          )
        );
      })
      .map((raw, index) => buildItem(raw, profile, index));

    if (!validateTargetDistribution(items, targetMuscles)) {
      throw new Error(
        "The generated workout did not satisfy the selected muscle distribution."
      );
    }

    return NextResponse.json({
      success: true,
      mode: "generate",
      title: cleanString(result?.title, "Daily Hunter Quest"),
      description: cleanString(
        result?.description,
        "Complete your assigned training session."
      ),
      targetMuscles,
      items,
    });
  } catch (error) {
    console.error("Quest generation error:", error);

    const fallbackItems = distributeFallback(
      candidates,
      targetMuscles,
      profile
    );

    if (!validateTargetDistribution(fallbackItems, targetMuscles)) {
      return NextResponse.json(
        {
          error:
            profile.injuries.length
              ? "The system could not create a safe workout for all selected muscle groups. Please change your targets or injury restrictions."
              : "The system could not create a balanced workout for the selected muscle groups. Please try again.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      mode: "generate",
      fallback: true,
      title: "Daily Hunter Quest",
      description:
        "Your workout was created using the approved local exercise library.",
      targetMuscles,
      items: fallbackItems,
    });
  }
}

async function replaceExercise(body, profile, banned) {
  const exclude = cleanString(body.exclude || body.excludeName);
  const target = cleanString(body.target || body.muscle);
  const targetMuscles = normalizeTargetMuscles(body.targetMuscles);

  let candidates = getLibraryCandidates(profile, banned);
  candidates = injurySafeCandidates(candidates, profile);

  candidates = candidates.filter((exercise) => {
    const name = cleanString(exercise?.name).toLowerCase();

    return (
      name !== exclude.toLowerCase() &&
      (!target ||
        getExerciseMuscle(exercise)
          .toLowerCase()
          .includes(target.toLowerCase()) ||
        matchesTarget(exercise, target))
    );
  });

  if (targetMuscles.length && !targetMuscles.includes("Full Body")) {
    candidates = candidates.filter((exercise) =>
      targetMuscles.some((muscle) => matchesTarget(exercise, muscle))
    );
  }

  if (!candidates.length) {
    return NextResponse.json(
      {
        error:
          "No safe replacement exercise was found for this muscle group.",
      },
      { status: 404 }
    );
  }

  try {
    const prompt = `
You are replacing ONE exercise in a workout.

${languageInstruction(profile)}

${playerDescription(profile, banned)}

${injuryInstructions(profile)}

${goalInstructions(profile)}

Training environment: ${profile.env}
Selected workout targets: ${targetDescription(targetMuscles)}
Exercise to replace: ${exclude || "Not specified"}
Required muscle: ${target || "Keep the same muscle group"}

Choose one exercise from this approved list:
${JSON.stringify(
  candidates.map((exercise) => ({
    name: exercise.name,
    muscle: getExerciseMuscle(exercise),
    equipment: exercise.equipment || profile.env,
  }))
)}

Rules:
- Replace only one exercise.
- Keep the replacement in the same muscle group.
- Respect the training environment.
- Respect all injuries and banned exercises.
- Do not return the exercise being replaced.
- Include sets, reps, rpe, tempo, restSeconds, tip, xp, caloriesBurned.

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

    const result = await askGemini(prompt, {
      temperature: 0.5,
      maxOutputTokens: 2048,
    });

    const name = cleanString(result?.name || result?.exercise);

    const approved = candidates.find(
      (exercise) =>
        cleanString(exercise?.name).toLowerCase() === name.toLowerCase()
    );

    if (!approved || name.toLowerCase() === exclude.toLowerCase()) {
      throw new Error("Gemini returned an unapproved replacement.");
    }

    const replacement = buildItem(
      {
        ...result,
        name: approved.name,
        muscle: getExerciseMuscle(approved),
      },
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
      replacement = fallbackReplacement(
        profile,
        banned,
        exclude,
        target
      );
    } catch {
      replacement = null;
    }

    if (
      !replacement ||
      !replacement.name ||
      replacement.name.toLowerCase() === exclude.toLowerCase() ||
      banned.some(
        (item) =>
          item.toLowerCase() === replacement.name.toLowerCase()
      )
    ) {
      const alternative = candidates.find(
        (exercise) =>
          cleanString(exercise?.name).toLowerCase() !==
          exclude.toLowerCase()
      );

      if (alternative) {
        replacement = buildItem(
          {
            name: alternative.name,
            muscle: getExerciseMuscle(alternative),
            sets: 3,
            reps: "8-12",
            rpe: 8,
            tempo: "2-0-1",
            restSeconds: 90,
            tip: "Use controlled technique and a comfortable range of motion.",
            xp: 30,
          },
          profile
        );
      }
    } else {
      replacement = buildItem(replacement, profile);
    }

    if (!replacement) {
      return NextResponse.json(
        { error: "No suitable replacement exercise is available." },
        { status: 404 }
      );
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
  const name = cleanString(
    raw?.name || raw?.food || raw?.dish,
    `Food item ${index + 1}`
  );

  return {
    id: cleanString(raw?.id, `food-${Date.now()}-${index}`),
    name,
    portion: cleanString(
      raw?.portion || raw?.serving,
      "1 estimated serving"
    ),
    calories: safeNumber(
      raw?.calories || raw?.kcal,
      0,
      0,
      10000
    ),
    protein: safeNumber(
      raw?.protein || raw?.protein_g,
      0,
      0,
      1000
    ),
    carbs: safeNumber(
      raw?.carbs || raw?.carbohydrates || raw?.carbs_g,
      0,
      0,
      1000
    ),
    fats: safeNumber(
      raw?.fats || raw?.fat || raw?.fat_g,
      0,
      0,
      1000
    ),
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
    {
      calories: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
    }
  );
}

async function analyzeFood(body, profile) {
  const meal = cleanString(
    body.meal || body.food || body.description
  );

  if (!meal) {
    return NextResponse.json(
      { error: "Please enter a food or meal to analyze." },
      { status: 400 }
    );
  }

  const prompt = `
You are a careful food nutrition estimation assistant.

${languageInstruction(profile)}

Estimate the nutritional content of the food described below.

FOOD DESCRIPTION:
${meal}

IMPORTANT ESTIMATION RULES:
- Recognize foods, dishes, ingredients, restaurant meals, packaged brands,
  street foods, regional meals, and traditional dishes from any country.
- Understand food descriptions written in any language.
- If the user describes a meal containing multiple distinct foods,
  split it into separate food items.
- Do not combine an entire multi-item meal into one item.
- Estimate realistic portions when quantities are missing.
- State the estimated portion for every item.
- Use plausible calories, protein, carbohydrates, and fats.
- Do not invent exact brand nutrition facts when the product is unclear.
- If a brand or product has uncertain serving size, state the assumed serving.
- Values are estimates and should not be presented as laboratory measurements.
- Keep all descriptions in ${LANGUAGE_NAMES[profile.language] || "English"}.

Return ONLY valid JSON:
{
  "items": [
    {
      "name": "Individual food or dish",
      "portion": "Estimated serving size",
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
    const result = await askGemini(prompt, {
      temperature: 0.25,
      maxOutputTokens: 4096,
    });

    let rawItems = Array.isArray(result?.items)
      ? result.items
      : Array.isArray(result?.foods)
        ? result.foods
        : [];

    if (!rawItems.length && result && typeof result === "object") {
      if (
        result.calories !== undefined ||
        result.kcal !== undefined
      ) {
        rawItems = [result];
      }
    }

    const items = rawItems
      .filter((item) => item && typeof item === "object")
      .map(normalizeFoodItem);

    if (!items.length) {
      throw new Error("No food items were returned.");
    }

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
      {
        error:
          "Food analysis is temporarily unavailable. Check your Gemini API configuration and try again.",
      },
      { status: 503 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const mode = cleanString(
      body.mode,
      "generate"
    ).toLowerCase();

    const profile = normalizeProfile(body.profile || {});
    const banned = normalizeBanned(body.banned || body.exclude);

    if (mode === "food") {
      return await analyzeFood(body, profile);
    }

    if (mode === "generate" || mode === "quest") {
      return await generateQuest(body, profile, banned);
    }

    if (mode === "replace") {
      return await replaceExercise(body, profile, banned);
    }

    return NextResponse.json(
      {
        error: `Unsupported quest mode: ${mode}`,
        supportedModes: ["generate", "quest", "replace", "food"],
      },
      { status: 400 }
    );
  } catch (error) {
    console.error("Quest API error:", error);

    return NextResponse.json(
      {
        error:
          "The quest request could not be completed. Please try again.",
      },
      { status: 500 }
    );
  }
}
