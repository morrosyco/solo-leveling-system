import { NextResponse } from "next/server";
import { MUSCLES, allowedList, fallbackQuest, fallbackReplacement, makeItem } from "../../../lib/exercises";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const SYSTEM_PROMPT =
  "You are 'The System' from Solo Leveling. You are cold, robotic and concise. " +
  "You output ONLY valid JSON. No markdown, no commentary.";

async function askSystem(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY missing");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.8 },
      }),
    }
  );
  if (!res.ok) throw new Error("Gemini error " + res.status);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

function playerLine(p, banned) {
  return (
    `PLAYER: gender ${p.gender}, weight ${p.weight} kg, height ${p.height} cm, BMI ${p.bmi}, ` +
    `fitness rank ${p.rank}-Rank, training environment ${
      p.env === "gym" ? "GYM (full equipment)" : "HOME (bodyweight / minimal gear)"
    }, ${p.days} training days per week, primary goal ${p.goal}.\n` +
    `BANNED EXERCISES (never use): ${banned.length ? banned.join(", ") : "none"}.`
  );
}

function listText(allowed) {
  return MUSCLES.map((m) => {
    const names = allowed.filter((a) => a.muscle === m).map((a) => a.name);
    return names.length ? `${m}: ${names.join(" | ")}` : null;
  })
    .filter(Boolean)
    .join("\n");
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function buildItem(hit, raw, rank, xp) {
  const base = makeItem(hit, rank, xp);
  return {
    ...base,
    sets: clamp(parseInt(raw.sets) || base.sets, 1, 6),
    reps: String(raw.reps || base.reps).slice(0, 20),
    tip: String(raw.tip || base.tip).slice(0, 140),
  };
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const profile = body.profile || {};
  profile.env = profile.env === "gym" ? "gym" : "home";
  const banned = Array.isArray(body.banned) ? body.banned.map(String) : [];
  const mode = body.mode;

  if (mode === "generate") {
    const allowed = allowedList(profile.env, banned);
    if (allowed.length < 4) {
      return NextResponse.json(
        { error: "Too many exercises are banned. Un-ban some in the System tab." },
        { status: 409 }
      );
    }
    let items = [];
    let source = "gemini";
    try {
      const prompt =
        `${playerLine(profile, banned)}\n\n` +
        `Generate today's DAILY QUEST: exactly 4 tailored exercises targeting different muscle groups ` +
        `when possible, suited to the goal and fitness rank. Use ONLY exercises from this allowed list, ` +
        `copying names EXACTLY:\n${listText(allowed)}\n\n` +
        `Return JSON: {"exercises":[{"name":"","muscle":"","sets":3,"reps":"12","xp":30,"tip":"one cold robotic sentence"}]}`;
      const out = await askSystem(prompt);
      const seen = new Set();
      for (const e of out.exercises || []) {
        const hit = allowed.find((a) => a.name.toLowerCase() === String(e.name).toLowerCase());
        if (!hit || seen.has(hit.name)) continue;
        seen.add(hit.name);
        items.push(buildItem(hit, e, profile.rank, clamp(parseInt(e.xp) || 30, 10, 60)));
      }
      items = items.slice(0, 4);
    } catch (e) {
      items = [];
    }
    if (items.length < 4) {
      source = items.length ? "gemini+backup" : "backup";
      const have = new Set(items.map((i) => i.name));
      for (const fb of fallbackQuest(profile, banned)) {
        if (items.length >= 4) break;
        if (!have.has(fb.name)) items.push(fb);
      }
    }
    return NextResponse.json({ exercises: items, source });
  }

  if (mode === "replace") {
    const target = body.target || {};
    const exclude = Array.isArray(body.exclude) ? body.exclude.map(String) : [];
    const reason = String(body.reason || "Unspecified").slice(0, 60);
    const pool = allowedList(profile.env, banned, [...exclude, target.name]).filter(
      (e) => e.muscle === target.muscle
    );
    if (!pool.length) {
      return NextResponse.json(
        { error: "No allowed replacement remains for this muscle group. Un-ban an exercise in the System tab." },
        { status: 409 }
      );
    }
    let item = null;
    let source = "gemini";
    try {
      const prompt =
        `${playerLine(profile, banned)}\n\n` +
        `The player cannot perform "${target.name}" (muscle group: ${target.muscle}). Reason: ${reason}.\n` +
        `Replace it with ONE biomechanically similar exercise targeting the exact same muscle group ` +
        `(${target.muscle}) and, where possible, the same movement pattern. ` +
        `If the reason is "Too hard", choose an easier regression. If "Joint pain", choose lower joint stress. ` +
        `Use ONLY a name from this list, copied EXACTLY:\n${pool.map((p) => p.name).join(" | ")}\n\n` +
        `Return JSON: {"exercise":{"name":"","sets":3,"reps":"12","tip":"one cold robotic sentence"}}`;
      const out = await askSystem(prompt);
      const raw = out.exercise || {};
      const hit = pool.find((a) => a.name.toLowerCase() === String(raw.name).toLowerCase());
      if (hit) item = buildItem(hit, raw, profile.rank, target.xp || 30);
    } catch (e) {
      item = null;
    }
    if (!item) {
      source = "backup";
      item = fallbackReplacement(profile, banned, exclude, target);
    }
    return NextResponse.json({ exercise: item, source });
  }

  return NextResponse.json({ error: "Unknown mode." }, { status: 400 });
}
