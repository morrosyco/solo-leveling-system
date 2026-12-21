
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
  Math.min(hi, Math.max(lo, Number.isFinite(Number(n)) ? Number(n) : lo));

const safeString = (value, fallback = "") =>
  String(value ?? fallback).trim();

const LANGUAGE_NAMES = {
  en: "English",
  english: "English",
  ar: "Arabic",
  arabic: "Arabic",
  fr: "French",
  french: "French",
  es: "Spanish",
  spanish: "Spanish",
};

function languageInstruction(profile) {
  const selected = safeString(profile.language || "en").toLowerCase();
  const language = LANGUAGE_NAMES[selected] || "English";

  return (
    `\n\nLANGUAGE REQUIREMENT:\n` +
    `Write every human-readable response field in ${language}. ` +
    `This includes exercise tips, food names, meal descriptions, assessments, ` +
    `and explanations. Keep JSON keys, exercise library names, and required ` +
    `technical values unchanged. Do not mix languages.`
  );
}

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
    const details = await res.text().catch(() => "");
    console.error("Gemini API error:", res.status, details.slice(0, 500));
    throw new Error("Gemini error " + res.status);
  }

  const data = await res.json();

  const text =
    data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

  if (!text) throw new Error("EMPTY GEMINI RESPONSE.");

  const cleaned = text.replace(/```json|```/gi, "").trim();

  return JSON.parse(cleaned);
}

function playerLine(p, banned) {
  return (
    `PLAYER: gender ${p.gender}, age ${p.age || "unknown"}, ` +
    `weight ${p.weight} kg, height ${p.height} cm, BMI ${p.bmi || "unknown"}, ` +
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

function isCompound(name) {
  return /bench press|squat|deadlift|row|pull-up|pulldown|dip|overhead press|leg press|lunge|push-up/i.test(
    name
  );
}

function buildItem(hit, raw, conditioning, xp, weight = 70, goal = "Muscle Gain") {
  const base = makeItem(hit, conditioning, xp, "Execute with controlled form. The System is watching.", goal);

  const compound = isCompound(hit.name);

  const defaultSets = base.sets;
  const sets = clamp(parseInt(raw.sets, 10) || defaultSets, 1, 6);

  const reps = String(raw.reps || base.reps).slice(0, 20);

  const rpe = clamp(
    Number(raw.rpe) || base.rpe || (conditioning === "Beginner" ? 7 : 8),
    4,
    10
  );

  const tempo = safeString(
    raw.tempo,
    base.tempo || (compound ? "2-0-1" : "2-1-2")
  ).slice(0, 12);

  const restSeconds = clamp(
    parseInt(raw.restSeconds, 10) ||
      base.restSeconds ||
      (compound ? 120 : 90),
    30,
    300
  );

  const numericReps = Number.parseInt(reps, 10);
  const durationMinutes = /min/i.test(reps)
    ? Math.max(1, numericReps || 10)
    : /sec/i.test(reps)
      ? Math.max(1, (numericReps || 30) / 60)
      : Math.max(1, sets * (numericReps || 10) * 0.04);

  const estimatedBurn = Math.round(
    weight * durationMinutes * (hit.muscle === "Cardio" ? 0.09 : 0.06)
  );

  const caloriesBurned = clamp(
    parseInt(raw.caloriesBurned, 10) || estimatedBurn,
    1,
    1000
  );

  return {
    ...base,
    sets,
    reps,
    rpe,
    tempo,
    restSeconds,
    tip: safeString(raw.tip, base.tip).slice(0, 180),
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
    `5. If no safe exercise exists, do not invent one.\n` +
    `6. Do not diagnose the injury or promise that an exercise is medically safe.`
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
  profile.days = clamp(parseInt(profile.days, 10) || 1, 1, 7);

  profile.goal = safeString(profile.goal, "Fat Loss");
  profile.gender = safeString(profile.gender, "male");
  profile.language = safeString(profile.language, "en");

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

function normalizeFoodItem(raw, index) {
  const calories = clamp(Number(raw.calories) || 0, 0, 10000);
  const protein = clamp(Number(raw.protein) || 0, 0, 1000);
  const carbs = clamp(Number(raw.carbs) || 0, 0, 1000);
  const fats = clamp(Number(raw.fats) || 0, 0, 1000);

  return {
    id: crypto.randomUUID(),
    name: safeString(raw.name, `Food item ${index + 1}`).slice(0, 120),
    portion: safeString(raw.portion, "Estimated serving").slice(0, 120),
    calories,
    protein,
    carbs,
    fats,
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
      `FOOD ANALYSIS RULES:\n` +
      `1. Recognize foods, dishes, packaged brands, restaurant meals, street food, and regional/local dishes from any country and language.\n` +
      `2. Do not restrict analysis to Western foods. Recognize North African, Middle Eastern, Asian, African, European, and Latin American dishes too.\n` +
      `3. If the description contains multiple foods or a mixed meal, split it into separate food items. Never hide all ingredients inside one combined item.\n` +
      `4. For a dish with identifiable components, estimate each component separately when practical. For example, a sandwich can contain bread, meat, cheese, sauce, and vegetables as separate entries.\n` +
      `5. Estimate realistic serving sizes and show the estimated portion for every item. If the user gives a quantity, use it. Otherwise use a plausible ordinary serving and state the assumption.\n` +
      `6. Estimate calories, protein, carbohydrates, and fats for EACH item.\n` +
      `7. The total meal macros must equal the sum of the item estimates, rounded to sensible whole numbers.\n` +
      `8. Never claim exact laboratory precision. Use reasonable nutritional estimates and set confidence to low, medium, or high.\n` +
      `9. Recognize local dish names as written; do not translate a food into a different dish.\n\n` +
      `Return ONLY this JSON structure:\n` +
      `{"mealName":"Meal description","items":[{"name":"Food item","portion":"1 medium serving (estimated 150 g)","calories":250,"protein":20,"carbs":30,"fats":8}],"calories":250,"protein":20,"carbs":30,"fats":8,"assessment":"One short System-style sentence","confidence":"medium"}` +
      languageInstruction(profile);

    const result = await askSystem(prompt, 0.2);

    const rawItems = Array.isArray(result.items) ? result.items : [];

    let items = rawItems
      .slice(0, 30)
      .map(normalizeFoodItem);

    // Compatibility with older Gemini responses that returned totals only.
    if (!items.length) {
      items = [
        normalizeFoodItem(
          {
            name: result.mealName || food,
            portion: "Estimated complete meal",
            calories: result.calories,
            protein: result.protein,
            carbs: result.carbs,
            fats: result.fats,
          },
          0
        ),
      ];
    }

    const totals = sumFoodItems(items);

    const meal = {
      id: crypto.randomUUID(),
      description: food,
      mealName: safeString(result.mealName, "Unclassified Meal").slice(0, 120),
      items,
      calories: totals.calories,
      protein: totals.protein,
      carbs: totals.carbs,
      fats: totals.fats,
      assessment: safeString(
        result.assessment,
        "NUTRITION DATA ACQUIRED."
      ).slice(0, 200),
      confidence: ["low", "medium", "high"].includes(
        String(result.confidence).toLowerCase()
      )
        ? String(result.confidence).toLowerCase()
        : "medium",
      timestamp: new Date().toISOString(),
    };

    return NextResponse.json({
      meal,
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
// EXERCISE SCIENCE INSTRUCTIONS
// --------------------------------------------------

function trainingInstructions(profile) {
  const goal = String(profile.goal || "").toLowerCase();

  if (goal.includes("fat")) {
    return (
      `FAT LOSS PROGRAMMING:\n` +
      `- Prioritize full-body resistance training and sustainable progression.\n` +
      `- Use approximately 8–15 controlled repetitions for resistance exercises.\n` +
      `- Use 2–4 working sets according to conditioning and recovery.\n` +
      `- Include suitable low-impact cardio where possible.\n` +
      `- Prefer walking, stationary cycling, or elliptical work over high-impact jumping when appropriate.\n` +
      `- Scale cardio intensity to conditioning, BMI, and joint tolerance. Never assume BMI alone determines ability.\n` +
      `- Use conversational Zone 2 effort for steady cardio where appropriate. Intervals are optional and should be suitable for the player's conditioning.\n` +
      `- Do not prescribe extreme cardio volume or unsafe calorie-burning targets.\n`
    );
  }

  if (goal.includes("muscle")) {
    return (
      `MUSCLE GAIN / HYPERTROPHY PROGRAMMING:\n` +
      `- Prioritize compound movements before isolation exercises.\n` +
      `- Use 3–4 working sets for most suitable exercises, adjusted down for beginners.\n` +
      `- Use 6–12 repetitions for most compound and hypertrophy exercises where appropriate.\n` +
      `- Target RPE 8–9 for experienced lifters, but avoid failure on every set.\n` +
      `- Use approximately 120 seconds rest for demanding compound movements and 90 seconds for isolation work.\n` +
      `- Include controlled tempo and progressive overload.\n` +
      `- Never prescribe loads or volumes beyond the player's stated conditioning.\n`
    );
  }

  return (
    `ENDURANCE / RECOMPOSITION PROGRAMMING:\n` +
    `- Balance resistance training with aerobic conditioning.\n` +
    `- Use controlled resistance sets, usually 8–15 repetitions.\n` +
    `- Include sustainable low-impact Zone 2 cardio when suitable.\n` +
    `- Use intervals only when appropriate for conditioning and joint tolerance.\n` +
    `- Progress duration or workload gradually.\n`
  );
}

function exerciseOutputRules() {
  return (
    `FOR EVERY EXERCISE, RETURN:\n` +
    `- sets: integer\n` +
    `- reps: string such as "10", "8-12", "30 sec", or "10 min"\n` +
    `- rpe: integer from 4 to 10\n` +
    `- tempo: string such as "2-0-1" or "2-1-2"\n` +
    `- restSeconds: integer, normally 90 or 120 for strength work\n` +
    `- caloriesBurned: conservative realistic estimate\n` +
    `- tip: short actionable coaching instruction\n` +
    `RPE means perceived effort from 1 to 10. Tempo means eccentric-pause-concentric seconds.\n` +
    `Do not use strength-training rest prescriptions for continuous cardio.`
  );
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
  // "quest" is supported as an alias for compatibility with V4 clients.
  if (mode === "generate" || mode === "quest") {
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
        `${languageInstruction(profile)}` +
        `${injuryInstructions(injury)}\n\n` +
        `${trainingInstructions(profile)}\n` +
        `Generate today's DAILY QUEST: exactly 4 tailored exercises ` +
        `targeting different muscle groups when possible.\n` +
        `Exercises must suit the player's goal, conditioning, equipment, ` +
        `body weight and physical limitations.\n` +
        `For resistance training, put demanding compound movements before isolation movements.\n` +
        `Avoid prescribing four exercises that all train the same movement pattern.\n\n` +
        `${exerciseOutputRules()}\n\n` +
        `For EVERY exercise, estimate realistic calories burned ` +
        `based on the player's body weight, sets, repetitions and expected effort.\n` +
        `Do not exaggerate calorie expenditure.\n\n` +
        `Use ONLY exercises from this allowed list, copying names EXACTLY:\n` +
        `${listText(allowed)}\n\n` +
        `Return JSON:\n` +
        `{"exercises":[` +
        `{"name":"","muscle":"","sets":3,"reps":"12","rpe":8,` +
        `"tempo":"2-0-1","restSeconds":120,"xp":30,` +
        `"caloriesBurned":45,` +
        `"tip":"one short, actionable System coaching sentence"}` +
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
            profile.weight,
            profile.goal
          )
        );
      }

      // Keep compound movements before isolation work.
      items.sort((a, b) => Number(isCompound(b.name)) - Number(isCompound(a.name)));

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
        `${languageInstruction(profile)}` +
        `${injuryInstructions(injury)}\n\n` +
        `${trainingInstructions(profile)}\n` +
        `The player cannot perform "${target.name}" ` +
        `(muscle group: ${target.muscle}). Reason: ${reason}.\n\n` +
        `Replace it with ONE biomechanically similar exercise targeting ` +
        `the exact same muscle group (${target.muscle}) and, where possible, ` +
        `the same movement pattern.\n\n` +
        `If the reason is "Too hard", choose an easier regression.\n` +
        `If the reason is "Joint pain", choose lower joint stress.\n` +
        `If the reason is "No equipment", choose an equipment-free alternative.\n\n` +
        `${exerciseOutputRules()}\n` +
        `Estimate realistic calories burned based on player weight.\n` +
        `Use ONLY a name from this list, copied EXACTLY:\n` +
        `${pool.map((p) => p.name).join(" | ")}\n\n` +
        `Return JSON:\n` +
        `{"exercise":{"name":"","sets":3,"reps":"12","rpe":8,` +
        `"tempo":"2-0-1","restSeconds":120,` +
        `"caloriesBurned":35,` +
        `"tip":"one short, actionable System coaching sentence"}}`;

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
          profile.weight,
          profile.goal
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
