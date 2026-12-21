import { NextResponse } from "next/server";
import { allowedList, fallbackQuest, fallbackReplacement, makeItem } from "../../../lib/exercises";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const LANG_NAMES = { en: "English", ar: "Arabic", fr: "French", es: "Spanish" };

function cleanStr(v, fallback = "") {
  return typeof v === "string" && v.trim() ? v.trim() : fallback;
}

function safeNum(v, fallback = 0, min = 0, max = 100000) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function normalizeProfile(input = {}) {
  const p = input && typeof input === "object" ? input : {};
  const envRaw = cleanStr(p.env, "home").toLowerCase();
  return {
    name: cleanStr(p.name, "Hunter"),
    gender: cleanStr(p.gender, "Male"),
    age: safeNum(p.age, 25, 13, 100),
    weight: safeNum(p.weight, 70, 20, 350),
    height: safeNum(p.height, 175, 100, 250),
    days: safeNum(p.days, 3, 1, 7),
    level: safeNum(p.level, 1, 1, 1000),
    rank: cleanStr(p.hunterRank || p.rank, "E"),
    bmi: safeNum(p.bmi, 0, 0, 100),
    goal: cleanStr(p.goal, "Fat Loss"),
    env: envRaw === "gym" ? "gym" : "home",
    conditioning: cleanStr(p.conditioning, "Beginner"),
    language: cleanStr(p.language, "en").toLowerCase(),
  };
}

async function askGemini(prompt, temperature = 0.6, maxOutputTokens = 4096) {
  if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not configured");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature, maxOutputTokens, responseMimeType: "application/json" },
      }),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text) throw new Error("Empty Gemini response");
  try {
    return JSON.parse(text);
  } catch {
    return JSON.parse(text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim());
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const mode = cleanStr(body.mode, "quest").toLowerCase();
    const profile = normalizeProfile(body.profile);
    const banned = Array.isArray(body.banned) ? body.banned.map((x) => String(x).trim()).filter(Boolean) : [];
    const targets = Array.isArray(body.targetMuscles) && body.targetMuscles.length ? body.targetMuscles : ["Full Body"];
    const lang = LANG_NAMES[profile.language] || "English";

    if (mode === "food") {
      const meal = cleanStr(body.food || body.meal || body.description);
      if (!meal) return NextResponse.json({ error: "Enter a food or meal." }, { status: 400 });
      try {
        const result = await askGemini(
          `Estimate nutrition in ${lang} for: "${meal}". Return JSON: {"name":"...","calories":0,"protein":0,"carbs":0,"fats":0,"items":[{"name":"","portion":"","calories":0}]}`,
          0.25,
          2048
        );
        const items = Array.isArray(result?.items) ? result.items : [];
        const calories = safeNum(result?.calories, items.reduce((s, i) => s + safeNum(i.calories), 0));
        return NextResponse.json({
          success: true,
          mode: "food",
          name: cleanStr(result?.name, meal),
          calories,
          protein: safeNum(result?.protein),
          carbs: safeNum(result?.carbs),
          fats: safeNum(result?.fats),
          items,
        });
      } catch {
        return NextResponse.json({ error: "Food analysis unavailable. Use manual entry." }, { status: 503 });
      }
    }

    const candidates = allowedList(profile.env, banned);
    if (!candidates.length) {
      return NextResponse.json({ error: "No approved exercises left for this environment." }, { status: 422 });
    }

    if (mode === "replace") {
      const targetObj = typeof body.target === "object" && body.target ? body.target : { name: cleanStr(body.target), muscle: "Chest", xp: 30 };
      const excludeList = Array.isArray(body.exclude) ? body.exclude : [body.exclude].filter(Boolean);
      const fallback = fallbackReplacement(profile, banned, excludeList, targetObj);
      if (!fallback) return NextResponse.json({ error: "No replacement available." }, { status: 404 });
      return NextResponse.json({ success: true, mode: "replace", source: "fallback", exercise: fallback, item: fallback });
    }

    try {
      const result = await askGemini(
        `Create a 4-exercise Solo Leveling daily quest in ${lang} for ${profile.env} training, goal: ${profile.goal}, targets: ${targets.join(", ")}. Approved names: ${candidates.slice(0, 60).map((c) => `${c.name} (${c.muscle})`).join(", ")}. Return JSON: {"exercises":[{"name":"","muscle":"","sets":3,"reps":"10-12","rpe":8,"tempo":"2-0-1","restSeconds":90,"xp":30,"tip":""}]}`,
        0.6,
        2048
      );
      const raw = Array.isArray(result?.exercises) ? result.exercises : Array.isArray(result?.items) ? result.items : [];
      const exercises = raw.slice(0, 5).map((r) => {
        const match = candidates.find((c) => c.name.toLowerCase() === cleanStr(r?.name).toLowerCase()) || candidates[0];
        const base = makeItem(match, profile.conditioning, safeNum(r?.xp, 30, 10, 80), cleanStr(r?.tip), profile.goal);
        return {
          ...base,
          sets: safeNum(r?.sets, base.sets, 1, 6),
          reps: cleanStr(r?.reps, base.reps),
          rpe: safeNum(r?.rpe, base.rpe, 4, 10),
          tempo: cleanStr(r?.tempo, base.tempo),
          restSeconds: safeNum(r?.restSeconds, base.restSeconds, 30, 300),
        };
      });
      if (!exercises.length) throw new Error("Empty exercise list");
      return NextResponse.json({ success: true, mode: "quest", source: "gemini", exercises, items: exercises });
    } catch {
      const exercises = fallbackQuest(profile, banned);
      return NextResponse.json({ success: true, mode: "quest", source: "fallback", exercises, items: exercises });
    }
  } catch (err) {
    console.error("Quest API error:", err);
    return NextResponse.json({ error: "Quest request failed." }, { status: 500 });
  }
}
