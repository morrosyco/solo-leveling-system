
import { NextResponse } from "next/server";
import {
  MUSCLES,
  allowedList,
  fallbackQuest,
  fallbackReplacement,
  makeItem,
} from "../../../lib/exercises";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const CONDITIONING = ["Beginner", "Casual", "Athletic"];

const SYSTEM_PROMPT =
  "You are 'The System' from Solo Leveling. You are cold, robotic, dramatic and concise. " +
  "You output ONLY valid JSON. No markdown, no commentary.";

const clamp = (n, lo, hi) =>
  Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));

async function askSystem(prompt, temperature = 0.8) {
  const key = process.env.GEMINI_API_KEY;

  if (!key) throw new Error("GEMINI_API_KEY missing");

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature,
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error("Gemini error " + res.status);
  }

  const data = await res.json();

  const text =
    data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

  if (!text) throw new Error("EMPTY GEMINI RESPONSE.");

  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

function playerLine(p, banned) {
  return (
    `PLAYER: gender ${p.gender}, weight ${p.weight} kg, height ${p.height} cm, BMI ${p.bmi}, ` +
    `starting conditioning ${p.conditioning}, hunter level ${p.level || 1} ` +
    `(${p.hunterRank || "E"}-Rank), ` +
    `training environment ${p.env === "gym" ? "GYM (full equipment)" : "HOME (bodyweight / minimal gear)"}, ` +
    `${p.days} training days per week, primary goal ${p.goal}.\n` +
    `BANNED EXERCISES (never use): ${banned.length ? banned.join(", ") : "none"}.`
  );
}

function listText(allowed) {
  return MUSCLES.map((m) => {
    const names = allowed
      .filter((a) => a.muscle === m)
      .map((a) => a.name);

    return names.length ? `${m}: ${names.join(" | ")}` : null;
  })
    .filter(Boolean)
    .join("\n");
}

function buildItem(hit, raw, conditioning, xp, weight = 70) {
  const base = makeItem(hit, conditioning, xp);

  const sets = clamp(parseInt(raw.sets, 10) || base.sets, 1, 6);

  const reps = String(raw.reps || base.reps).slice(0, 20);

  const minutes = Math.max(
    1,
    sets * (Number.parseInt(reps, 10) || 10) * 0.04
  );

  const estimatedBurn =
    Math.round(weight * minutes * 0.06);

  const caloriesBurned = clamp(
    parseInt(raw.caloriesBurned, 10) || estimatedBurn,
    1,
    1000
  );

  return {
    ...base,
    sets,
    reps,
    tip: String(raw.tip || base.tip).slice(0, 140),
    caloriesBurned,
  };
}

// Injury avoidance rules.
// Gemini receives both the injury and the permitted exercise list.
function injuryInstructions(injury) {
  if (!injury) return "";

  const area = String(injury.area || injury).slice(0, 100);
  const note = String(injury.note || "").slice(0, 200);

  return (
    `\n\nACTIVE PLAYER INJURY / PHYSICAL RESTRICTION:\n` +
    `Affected area: ${area}.\n` +
    `Additional information: ${note || "None"}.\n` +
    `CRITICAL SAFETY RULES:\n` +
    `1. Do not prescribe exercises that load, move, stretch, or aggravate the affected area.\n` +
    `2. Do not prescribe exercises requiring the injured area for stabilization.\n` +
    `3. Do not assume an exercise is safe merely because it targets another muscle.\n` +
    `4. Prefer exercises that completely avoid stressing the affected area.\n` +
    `5. If no safe exercise exists, do not invent one.`
  );
}

function safeAllowedList(allowed, injury) {
  if (!injury) return allowed;

  const area = String(injury.area || injury).toLowerCase();

  const restrictions = {
    knee: [
      "squat",
      "lunge",
      "leg press",
      "leg extension",
      "leg curl",
      "step-up",
      "jump",
      "burpee",
      "running",
      "cycling",
      "calf raise",
    ],

    "lower back": [
      "deadlift",
      "bent-over",
      "good morning",
      "hyperextension",
      "back extension",
      "rowing",
      "squat",
      "sit-up",
      "crunch",
      "plank",
      "russian twist",
    ],

    shoulder: [
      "shoulder press",
      "overhead",
      "lateral raise",
      "front raise",
      "bench press",
      "push-up",
      "dip",
      "pull-up",
      "push press",
      "upright row",
    ],

    "wrist/elbow": [
      "push-up",
      "bench press",
      "curl",
      "triceps",
      "dip",
      "plank",
      "pull-up",
    ],

    ankle: [
      "running",
      "jump",
      "lunge",
      "squat",
      "calf raise",
      "step-up",
      "burpee",
    ],
  };

  const matchedArea = Object.keys(restrictions).find((key) =>
    area.includes(key)
  );

  if (!matchedArea) return [];

  return allowed.filter((exercise) => {
    const name = exercise.name.toLowerCase();

    return !restrictions[matchedArea].some((word) =>
      name.includes(word)
    );
  });
}

function getProfile(body) {
  const profile = { ...(body.profile || {}) };

  profile.env = profile.env === "gym" ? "gym" : "home";

  if (!CONDITIONING.includes(profile.conditioning)) {
    profile.conditioning = "Beginner";
  }

  profile.weight = clamp(Number(profile.weight) || 70, 30, 300);

  return profile;
}

function getBanned(body) {
  return Array.isArray(body.banned)
    ? body.banned.map(String)
    : [];
}

// --------------------------------------------------
// FOOD / NUTRITION ANALYSIS
// --------------------------------------------------

async function analyzeFood(body, profile) {
  const food = String(body.food || body.description || "")
    .trim()
    .slice(0, 2000);

  if (!food) {
    return NextResponse.json(
      { error: "NO FOOD DESCRIPTION PROVIDED." },
      { status: 400 }
    );
  }

  try {
    const prompt =
      `Analyze the following food intake and estimate its nutritional values.\n\n` +
      `PLAYER WEIGHT: ${profile.weight} kg\n` +
      `PLAYER HEIGHT: ${profile.height || "Unknown"} cm\n` +
      `PLAYER CONDITIONING: ${profile.conditioning}\n` +
      `PLAYER GOAL: ${profile.goal || "General fitness"}\n\n` +
      `FOOD DESCRIPTION:\n${food}\n\n` +
      `Estimate the TOTAL nutritional content of the complete meal.\n` +
      `Use realistic food quantities and standard nutritional references.\n` +
      `Do not invent precision when quantities are unclear.\n\n` +
      `Return ONLY this JSON structure:\n` +
      `{"calories":500,"protein":40,"carbs":55,"fats":15,"mealName":"Meal description","assessment":"One short System-style sentence","confidence":"medium"}`;

    const result = await askSystem(prompt, 0.2);

    return NextResponse.json({
      meal: {
        id: crypto.randomUUID(),
        description: food,
        mealName: String(result.mealName || "Unclassified Meal").slice(0, 100),
        calories: clamp(Number(result.calories) || 0, 0, 10000),
        protein: clamp(Number(result.protein) || 0, 0, 1000),
        carbs: clamp(Number(result.carbs) || 0, 0, 1000),
        fats: clamp(Number(result.fats) || 0, 0, 1000),
        assessment: String(
          result.assessment || "NUTRITION DATA ACQUIRED."
        ).slice(0, 200),
        confidence: ["low", "medium", "high"].includes(
          String(result.confidence).toLowerCase()
        )
          ? String(result.confidence).toLowerCase()
          : "medium",
        timestamp: new Date().toISOString(),
      },
      source: "gemini",
    });
  } catch (error) {
    console.error("Food analysis failed:", error);

    return NextResponse.json(
      { error: "NUTRITION ANALYSIS FAILED. RETRY THE SCAN." },
      { status: 503 }
    );
  }
}

// --------------------------------------------------
// MAIN POST HANDLER
// --------------------------------------------------

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "INVALID REQUEST." },
      { status: 400 }
    );
  }

  const profile = getProfile(body);
  const banned = getBanned(body);
  const mode = body.mode;

  // FOOD ANALYSIS
  if (mode === "food") {
    return analyzeFood(body, profile);
  }

  // GENERATE DAILY QUEST
  if (mode === "generate") {
    const injury = body.injury || null;

    const originalAllowed = allowedList(profile.env, banned);

    const allowed = injury
      ? safeAllowedList(originalAllowed, injury)
      : originalAllowed;

    if (allowed.length < 4) {
      return NextResponse.json(
        {
          error: injury
            ? "INSUFFICIENT SAFE EXERCISES. ACTIVATE SYSTEM RECOVERY MODE OR CONSULT A QUALIFIED PROFESSIONAL."
            : "TOO MANY EXERCISES ARE RESTRICTED. LIFT SOME RESTRICTIONS.",
        },
        { status: 409 }
      );
    }

    let items = [];
    let source = "gemini";

    try {
      const prompt =
        `${playerLine(profile, banned)}` +
        `${injuryInstructions(injury)}\n\n` +
        `Generate today's DAILY QUEST: exactly 4 tailored exercises ` +
        `targeting different muscle groups when possible.\n` +
        `Exercises must suit the player's goal, conditioning, equipment, ` +
        `body weight and physical limitations.\n\n` +
        `For EVERY exercise, estimate realistic calories burned ` +
        `based on the player's body weight, sets, repetitions and expected effort.\n` +
        `Do not exaggerate calorie expenditure.\n\n` +
        `Use ONLY exercises from this allowed list, copying names EXACTLY:\n` +
        `${listText(allowed)}\n\n` +
        `Return JSON:\n` +
        `{"exercises":[` +
        `{"name":"","muscle":"","sets":3,"reps":"12","xp":30,` +
        `"caloriesBurned":45,` +
        `"tip":"one short, cold, dramatic System sentence"}` +
        `]}`;

      const out = await askSystem(prompt);

      const seen = new Set();

      for (const e of out.exercises || []) {
        const hit = allowed.find(
          (a) =>
            a.name.toLowerCase() === String(e.name).toLowerCase()
        );

        if (!hit || seen.has(hit.name)) continue;

        seen.add(hit.name);

        items.push(
          buildItem(
            hit,
            e,
            profile.conditioning,
            clamp(parseInt(e.xp, 10) || 30, 10, 60),
            profile.weight
          )
        );
      }

      items = items.slice(0, 4);
    } catch (error) {
      console.error("Quest generation failed:", error);
      items = [];
    }

    // BACKUP QUEST
    // Never use the ordinary fallback list for an active injury.
    if (items.length < 4 && !injury) {
      source = items.length ? "gemini+backup" : "backup";

      const have = new Set(items.map((i) => i.name));

      for (const fb of fallbackQuest(profile, banned)) {
        if (items.length >= 4) break;

        if (!have.has(fb.name)) {
          items.push({
            ...fb,
            caloriesBurned: Math.round(
              profile.weight * 0.06 * 15
            ),
          });
        }
      }
    }

    if (items.length < 4) {
      return NextResponse.json(
        {
          error: "INSUFFICIENT SAFE EXERCISES. QUEST GENERATION ABORTED.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      exercises: items,
      source,
    });
  }

  // REPLACE QUEST EXERCISE
  if (mode === "replace") {
    const target = body.target || {};

    const exclude = Array.isArray(body.exclude)
      ? body.exclude.map(String)
      : [];

    const reason = String(
      body.reason || "Unspecified"
    ).slice(0, 60);

    const injury = body.injury || null;

    const originalPool = allowedList(
      profile.env,
      banned,
      [...exclude, target.name]
    ).filter((e) => e.muscle === target.muscle);

    const pool = injury
      ? safeAllowedList(originalPool, injury)
      : originalPool;

    if (!pool.length) {
      return NextResponse.json(
        {
          error: injury
            ? "NO SAFE REPLACEMENT AVAILABLE. ACTIVATE SYSTEM RECOVERY MODE."
            : "NO REPLACEMENT AVAILABLE FOR THIS MUSCLE GROUP. LIFT A RESTRICTION.",
        },
        { status: 409 }
      );
    }

    let item = null;
    let source = "gemini";

    try {
      const prompt =
        `${playerLine(profile, banned)}` +
        `${injuryInstructions(injury)}\n\n` +
        `The player cannot perform "${target.name}" ` +
        `(muscle group: ${target.muscle}). Reason: ${reason}.\n\n` +
        `Replace it with ONE biomechanically similar exercise targeting ` +
        `the exact same muscle group (${target.muscle}) and, where possible, ` +
        `the same movement pattern.\n\n` +
        `If the reason is "Too hard", choose an easier regression.\n` +
        `If the reason is "Joint pain", choose lower joint stress.\n` +
        `If the reason is "No equipment", choose an equipment-free alternative.\n\n` +
        `Estimate realistic calories burned based on player weight.\n` +
        `Use ONLY a name from this list, copied EXACTLY:\n` +
        `${pool.map((p) => p.name).join(" | ")}\n\n` +
        `Return JSON:\n` +
        `{"exercise":{"name":"","sets":3,"reps":"12",` +
        `"caloriesBurned":35,` +
        `"tip":"one short, cold, dramatic System sentence"}}`;

      const out = await askSystem(prompt);

      const raw = out.exercise || {};

      const hit = pool.find(
        (a) =>
          a.name.toLowerCase() === String(raw.name).toLowerCase()
      );

      if (hit) {
        item = buildItem(
          hit,
          raw,
          profile.conditioning,
          target.xp || 30,
          profile.weight
        );
      }
    } catch (error) {
      console.error("Exercise replacement failed:", error);
      item = null;
    }

    if (!item) {
      if (injury) {
        return NextResponse.json(
          {
            error: "SAFE REPLACEMENT COULD NOT BE GENERATED. QUEST CANCELLED FOR SAFETY.",
          },
          { status: 503 }
        );
      }

      source = "backup";

      item = fallbackReplacement(
        profile,
        banned,
        exclude,
        target
      );

      if (item) {
        item.caloriesBurned = Math.round(
          profile.weight * 0.06 * 15
        );
      }
    }

    if (!item) {
      return NextResponse.json(
        { error: "REPLACEMENT FAILED." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      exercise: item,
      source,
    });
  }

  return NextResponse.json(
    { error: "UNKNOWN COMMAND." },
    { status: 400 }
  );
}
